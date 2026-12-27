// A copy of the rebuilt editor's lib/zip-write.js at e7b0be5d, a helper of the overlay tests only.
// A zip written with no library (row 28b, Download as MINERVA zip and as COMBINE archive): PKWARE's APPNOTE as the
// current editor writes it, deflated entries by the platform's own CompressionStream('deflate-raw') (the browser's, and
// Node's from 18), CRC-32 by a table, one date on every file (1 January 2026), so the same files always pack into the
// same bytes; a name outside ASCII marked UTF-8 (bit 11). lib/zip.js reads what this writes.
// Copied from the current editor: viewer-source viewer/editor/src/minerva.js (crc32, deflate, dosDate, asBytes and zip,
// its master), at f88bee0.
//   FreshZipWrite.zip(entries [{ name, data (bytes or text) }]) -> Promise of the zip's bytes, the entries in that order
//   FreshZipWrite.crc32(bytes) -> the CRC-32
(function () {
  'use strict';
  var CRC;   // the CRC-32 table, made at the first use
  function crc32(d) {
    if (!CRC) { CRC = new Uint32Array(256); for (var n = 0; n < 256; n++) { var c = n; for (var k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; CRC[n] = c >>> 0; } }
    var x = 0xffffffff; for (var i = 0; i < d.length; i++) x = CRC[(x ^ d[i]) & 255] ^ (x >>> 8);
    return (x ^ 0xffffffff) >>> 0;
  }
  function deflate(data) {
    var s = new Blob([data]).stream().pipeThrough(new CompressionStream('deflate-raw'));
    return new Response(s).arrayBuffer().then(function (a) { return new Uint8Array(a); });
  }
  function dosDate() { return ((2026 - 1980) << 9) | (1 << 5) | 1; }   // 1 January 2026, midnight
  function asBytes(d) { return typeof d === 'string' ? new TextEncoder().encode(d) : d; }
  function zip(entries) {
    return entries.reduce(function (q, e) {
      return q.then(function (out) { var d = asBytes(e.data); return deflate(d).then(function (c) { out.push({ name: new TextEncoder().encode(e.name), utf: /[^\x20-\x7e]/.test(e.name), d: d, c: c, crc: crc32(d) }); return out; }); });
    }, Promise.resolve([])).then(function (list) {
      var parts = [], cd = [], off = 0, size = 0;
      var head = function (n, sig) { var b = new Uint8Array(n), v = new DataView(b.buffer); v.setUint32(0, sig, true); return { b: b, v: v }; };
      list.forEach(function (x) {
        var flag = x.utf ? 0x800 : 0, h = head(30, 0x04034b50), c = head(46, 0x02014b50);
        h.v.setUint16(4, 20, true); c.v.setUint16(4, 20, true); c.v.setUint16(6, 20, true);   // version made by and needed: 2.0
        var at = function (v, i) { v.setUint16(i, flag, true); v.setUint16(i + 2, 8, true); v.setUint16(i + 4, 0, true); v.setUint16(i + 6, dosDate(), true); v.setUint32(i + 8, x.crc, true); v.setUint32(i + 12, x.c.length, true); v.setUint32(i + 16, x.d.length, true); v.setUint16(i + 20, x.name.length, true); };
        at(h.v, 6); at(c.v, 8); c.v.setUint32(42, off, true);
        parts.push(h.b, x.name, x.c); cd.push(c.b, x.name);
        off += 30 + x.name.length + x.c.length;
      });
      cd.forEach(function (b) { size += b.length; });
      var end = head(22, 0x06054b50);
      end.v.setUint16(8, list.length, true); end.v.setUint16(10, list.length, true); end.v.setUint32(12, size, true); end.v.setUint32(16, off, true);
      var all = parts.concat(cd, [end.b]), n = 0; all.forEach(function (b) { n += b.length; });
      var out = new Uint8Array(n), k = 0; all.forEach(function (b) { out.set(b, k); k += b.length; });
      return out;
    });
  }
  var api = { zip: zip, crc32: crc32 };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else globalThis.FreshZipWrite = api;
})();
