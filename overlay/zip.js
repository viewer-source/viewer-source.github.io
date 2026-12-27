// A copy of the rebuilt editor's lib/zip.js at e7b0be5d (itself taken from editor/src/minerva.js, unzip): a fix goes to all.
// A zip read with no library (notes/page-design.md, Second half, MINERVA zips): the central directory read by hand, each
// entry inflated by the platform's own DecompressionStream (the browser's, and Node's from 18), stored and deflated
// entries, the two kinds MINERVA's projects use. Folders, Mac and hidden files left out; a path outside the zip, a
// password, a large-format zip or one unpacking to more than 500 MB refused with the reason.
// Copied from the current editor: viewer-source viewer/editor/src/minerva.js (unzip, its master), at e74f168.
//   FreshZip.isZip(bytes) -> true when the bytes start as a zip
//   FreshZip.unzip(bytes) -> Promise of [{ name, data }] in the zip's order
(function () {
  'use strict';
  var LIMIT = 500 * 1048576;
  function u16(b, i) { return b[i] | (b[i + 1] << 8); }
  function u32(b, i) { return (b[i] | (b[i + 1] << 8) | (b[i + 2] << 16) | (b[i + 3] << 24)) >>> 0; }
  function hiddenPath(n) { return /^__MACOSX\//.test(n) || n.split('/').some(function (p) { return p.charAt(0) === '.'; }); }
  // an entry inflated by pieces, stopped as soon as it would pass the size the zip gives it: a zip lying about its sizes
  // never fills the memory
  function inflate(data, size, name) {
    var rd = new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader(), out = new Uint8Array(size), at = 0;
    function more() {
      return rd.read().then(function (r) {
        if (r.done) { if (at !== size) throw new Error(name + ' is damaged in the zip'); return out; }
        if (at + r.value.length > size) { rd.cancel().catch(function () {}); throw new Error(name + ' is damaged in the zip'); }
        out.set(r.value, at); at += r.value.length;
        return more();
      });
    }
    return more();
  }
  function isZip(b) { b = b instanceof Uint8Array ? b : new Uint8Array(b); return b.length >= 4 && u32(b, 0) === 0x04034b50; }
  function unzip(buf) {
    var b = buf instanceof Uint8Array ? buf : new Uint8Array(buf), e = -1;
    for (var i = b.length - 22; i >= Math.max(0, b.length - 65557); i--) if (u32(b, i) === 0x06054b50) { e = i; break; }
    if (e < 0) return Promise.reject(new Error('not a zip file'));
    var count = u16(b, e + 10), at = u32(b, e + 16);
    if (count === 0xffff || at === 0xffffffff) return Promise.reject(new Error('a zip in the large format (ZIP64), not read here'));
    var list = [], total = 0, utf8 = new TextDecoder('utf-8');
    for (var k = 0; k < count; k++) {
      if (at + 46 > b.length || u32(b, at) !== 0x02014b50) return Promise.reject(new Error('a damaged zip file'));
      var flags = u16(b, at + 8), method = u16(b, at + 10), csize = u32(b, at + 20), size = u32(b, at + 24);
      var nl = u16(b, at + 28), xl = u16(b, at + 30), cl = u16(b, at + 32), off = u32(b, at + 42);
      var name = utf8.decode(b.subarray(at + 46, at + 46 + nl)).replace(/\\/g, '/');
      at += 46 + nl + xl + cl;
      if (name.charAt(0) === '/' || name.split('/').indexOf('..') >= 0) return Promise.reject(new Error('a path outside the zip: ' + name));
      if (/\/$/.test(name) || hiddenPath(name)) continue;
      if (flags & 1) return Promise.reject(new Error('a zip with a password'));
      if (method !== 0 && method !== 8) return Promise.reject(new Error(name + ' is packed in a way not read here'));
      if (off + 30 > b.length || u32(b, off) !== 0x04034b50) return Promise.reject(new Error('a damaged zip file'));
      total += size;   // refused before anything is inflated
      if (total > LIMIT) return Promise.reject(new Error('the zip unpacks to more than 500 MB'));
      var start = off + 30 + u16(b, off + 26) + u16(b, off + 28);
      list.push({ name: name, method: method, raw: b.subarray(start, start + csize), size: size });
    }
    return list.reduce(function (p, x) {   // one at a time: a large project never inflates all at once
      return p.then(function (out) {
        return (x.method === 0 ? Promise.resolve(x.raw) : inflate(x.raw, x.size, x.name)).then(function (d) {
          if (d.length !== x.size) throw new Error(x.name + ' is damaged in the zip');
          out.push({ name: x.name, data: d });
          return out;
        });
      });
    }, Promise.resolve([]));
  }
  var api = { isZip: isZip, unzip: unzip };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else globalThis.FreshZip = api;
})();
