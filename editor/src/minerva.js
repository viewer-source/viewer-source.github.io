// a failure handled here noted where tests read it (self.__failures; release/empty-handlers.js)
function failed(where, e) { var l = self.__failures || (self.__failures = []); if (l.length < 500) l.push({ where: where, at: Date.now(), what: String(e && e.message ? (e.name || 'Error') + ': ' + e.message : e).slice(0, 300) }); }
    // ---------- MINERVA projects and COMBINE archives (editor/src/minerva.js) ----------
    // A MINERVA project zip or a COMBINE archive (.omex) read in the browser, with no library and no other module: the
    // zip's central directory read by hand, each entry inflated by the browser's own DecompressionStream (stored and
    // deflated entries, the two kinds the projects use), then checked as a project. With a manifest.xml (a COMBINE
    // archive): the files it lists that are maps this editor reads, the master first. Without one (a MINERVA zip): one
    // CellDesigner or SBGN-ML map at the root (the top level), any others in submaps/. Every picture a map's notes name
    // ("Glyph: glyphs/x.png") present; an SBGN-ML map's images (its render styles' hrefs) taken where found. Anything
    // else refuses the whole zip with the reason, so nothing half is added. The rest of the zip (submaps/mapping.xml,
    // config.json, images/, any other file) is kept as it came, to go back into the zip it is packed into; the manifest
    // is written anew at each pack.

    function u16(b, i) { return b[i] | (b[i + 1] << 8); }
    function u32(b, i) { return (b[i] | (b[i + 1] << 8) | (b[i + 2] << 16) | (b[i + 3] << 24)) >>> 0; }
    function hiddenPath(n) { return /^__MACOSX\//.test(n) || n.split('/').some(function (p) { return p.charAt(0) === '.'; }); }
    function inflate(data) {
      var s = new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
      return new Response(s).arrayBuffer().then(function (a) { return new Uint8Array(a); });
    }
    // every file entry of a zip: [{ name, data }] in the zip's order, folders, Mac and hidden files left out
    function unzip(buf) {
      var b = new Uint8Array(buf), e = -1;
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
        total += size;   // a zip that would unpack to more than 500 MB refused before anything is inflated
        if (total > 500 * 1048576) return Promise.reject(new Error('the zip unpacks to more than 500 MB'));
        var start = off + 30 + u16(b, off + 26) + u16(b, off + 28);
        list.push({ name: name, method: method, raw: b.subarray(start, start + csize), size: size });
      }
      return list.reduce(function (p, x) {   // one at a time: a large project never inflates all at once
        return p.then(function (out) {
          return (x.method === 0 ? Promise.resolve(x.raw) : inflate(x.raw)).then(function (d) {
            if (d.length !== x.size) throw new Error(x.name + ' is damaged in the zip');
            out.push({ name: x.name, data: d });
            return out;
          });
        });
      }, Promise.resolve([]));
    }
    // the pictures a map's notes name, as MINERVA reads them (a name may hold spaces; notes may be XHTML)
    function glyphsNamed(text) {
      var re = /Glyph:[ \t]*([^\r\n<]+?\.(?:png|svg))[ \t\r]*(?:\n|<|$)/gi, out = [], m;   // a file saved with Windows line ends: \r before \n
      while ((m = re.exec(text))) if (out.indexOf(m[1]) < 0) out.push(m[1]);
      return out;
    }
    function formatName(t) {   // what a map file is, in the person's words
      var h = t.slice(0, 3000);
      if (/<sbml[\s>]/.test(h)) return /<(?:\w+:)?modelDisplay\b/.test(t) ? 'CellDesigner' : 'SBML';
      if (/<sbgn[\s>]/.test(h)) return 'SBGN-ML';
      if (/<Pathway[\s>]/.test(h)) return 'GPML';
      if (/<graphml[\s>]/.test(h)) return 'GraphML';
      return null;
    }
    function canRead(f) { return ['CellDesigner', 'SBGN-ML', 'SBML', 'GraphML'].indexOf(f) >= 0; }   // the formats this editor opens
    function canPack(f) { return f === 'CellDesigner' || f === 'SBGN-ML'; }   // the formats a pack takes (MINERVA's converters for a project)
    function xmlEsc(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;'); }
    function reEsc(s) { return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }
    // the images an SBGN-ML map's render styles name (<image href=...>, as SBML Render keeps them): [href] in the file's order
    function sbHrefs(text) {
      var re = /<(?:\w+:)?image\b[^>]*?\s(?:xlink:)?href="([^"]*)"/g, out = [], m;
      while ((m = re.exec(text))) { var h = unesc(m[1]); if (out.indexOf(h) < 0) out.push(h); }
      return out;
    }
    function sbHrefSet(text, from, to) {   // every image href of from made to
      return text.replace(new RegExp('(<(?:\\w+:)?(?:image|background)\\b[^>]*?\\s(?:xlink:)?href=")' + reEsc(xmlEsc(from)) + '"', 'g'), function (m, a) { return a + xmlEsc(to) + '"'; });
    }
    function normPath(p) {   // a path inside the zip with . and .. worked out, null when it leaves the zip
      var out = [];
      for (var x of p.split('/')) { if (x === '' || x === '.') continue; if (x === '..') { if (!out.length) return null; out.pop(); } else out.push(x); }
      return out.join('/');
    }
    function sameBytes(a, b) { if (a === b) return true; if (a.length !== b.length) return false; for (var i = 0; i < a.length; i++) if (a[i] !== b[i]) return false; return true; }
    function dirOf(p) { var k = p.lastIndexOf('/'); return k < 0 ? '' : p.slice(0, k + 1); }
    // a COMBINE archive's manifest: [{ location, format, master }], locations without their ./
    function manifestOf(text) {
      var re = /<(?:\w+:)?content\b[^>]*>/g, out = [], m;
      while ((m = re.exec(text))) {
        var loc = attrOf(m[0], 'location');
        if (loc == null) continue;
        out.push({ location: normPath(unesc(loc)) || '.', format: unesc(attrOf(m[0], 'format') || ''), master: /^true$/i.test(attrOf(m[0], 'master') || '') });
      }
      return out;
    }
    function stem(path) { return path.split('/').pop().replace(/\.(xml|sbgn|sbml|graphml)$/i, ''); }
    // a zip's entries as a project: { maps: [{ path, text }] (the top level first, then the others by path), glyphs:
    // { path: bytes } (only those a map, mapping.xml or config.json names), kept: { path: bytes }, unused: n, omex: a
    // manifest was read }, or an Error whose message says why it is not one. An SBGN-ML image not in the zip is left
    // as the map names it: the editor draws the glyph's shape and says so (piece 1 of the images)
    function minervaProject(entries) {
      var dec = new TextDecoder('utf-8'), files = {}, maps, omex = false;
      entries.forEach(function (e) { files[e.name] = e.data; });
      var manName = Object.keys(files).filter(function (n) { return /^manifest\.xml$/i.test(n); })[0];
      if (manName) {   // a COMBINE archive: the maps its manifest lists, by their content
        omex = true;
        var listed = manifestOf(dec.decode(files[manName])), seen = {};
        maps = [];
        listed.forEach(function (c) {
          var p = c.location;
          if (p === '.' || p === manName || seen[p] || !files[p] || /^glyphs\//i.test(p) || /^submaps\/mapping\.xml$/i.test(p)) return;   // mapping.xml: MINERVA's links between maps, kept
          seen[p] = 1;
          if (!/\.(xml|sbgn|sbml|graphml|nwt)$/i.test(p) && !/sbml|sbgn|xml/i.test(c.format)) return;
          var text = dec.decode(files[p]), f = formatName(text);
          if (canRead(f)) maps.push({ path: p, text: text, master: c.master });
        });
        if (!maps.length) throw new Error('no map in it this editor reads (CellDesigner, SBGN-ML, SBML or GraphML)');
        var top = maps.filter(function (m) { return m.master; })[0] || (maps.filter(function (m) { return m.path.indexOf('/') < 0; }).length === 1 ? maps.filter(function (m) { return m.path.indexOf('/') < 0; })[0] : null);
        var rest = maps.filter(function (m) { return m !== top; }).sort(function (a, b) { return a.path.localeCompare(b.path); });
        maps = (top ? [top] : []).concat(rest).map(function (m) { return { path: m.path, text: m.text }; });
      } else {
        var tops = [], subs = [];
        Object.keys(files).forEach(function (n) {
          if (/^[^/]+\.xml$/i.test(n)) tops.push(n);
          else if (/^submaps\/[^/]+\.xml$/i.test(n) && !/^submaps\/mapping\.xml$/i.test(n)) subs.push(n);
        });
        if (!tops.length) throw new Error('not a MINERVA project: no map at its top');
        if (tops.length > 1) throw new Error('not a MINERVA project: ' + tops.length + ' maps at its top (' + tops.join(', ') + '), a project has one');
        subs.sort(function (a, b) { return a.localeCompare(b); });
        maps = tops.concat(subs).map(function (p) {
          var text = dec.decode(files[p]), f = formatName(text);
          if (!canPack(f)) throw new Error(f ? 'the map ' + stem(p) + ' is ' + f + ': only CellDesigner and SBGN-ML projects open here' : stem(p) + ' is not a map');
          return { path: p, text: text };
        });
      }
      var used = [], glyphs = {}, kept = {}, isMap = {}, moved = {};
      maps.forEach(function (m) {
        isMap[m.path] = 1;
        glyphsNamed(m.text).forEach(function (g) {
          if (!/\.png$/i.test(g)) throw new Error(g + ' is named in ' + stem(m.path) + ': only PNG images are read');
          if (!/^glyphs\/[^/]+$/.test(g)) throw new Error(g + ' is named in ' + stem(m.path) + ': only images directly in glyphs/ are read here');   // the stores keep glyphs/ as one folder
          if (!files[g]) throw new Error(g + ' is named in ' + stem(m.path) + ' but not in the zip');
          if (used.indexOf(g) < 0) used.push(g);
        });
        if (formatName(m.text) !== 'SBGN-ML') return;
        sbHrefs(m.text).forEach(function (h) {   // an image of a render style: beside the map, else from the zip's root; kept as glyphs/<name>
          if (/^[a-z][a-z0-9+.-]*:/i.test(h)) return;   // an address or a data: image, left as the file has it
          var at = [normPath(dirOf(m.path) + h), normPath(h)].filter(function (p) { return p && files[p] && /\.(png|svg)$/i.test(p); })[0];
          if (!at) return;
          var to = /^glyphs\/[^/]+$/.test(at) ? at : 'glyphs/' + at.split('/').pop();
          for (var k = 2; files[to] && to !== at && !sameBytes(files[to], files[at]); k++) to = 'glyphs/' + at.split('/').pop().replace(/(\.[^.]+)$/, '-' + k + '$1');
          if (to !== at) { files[to] = files[at]; moved[at] = 1; }
          if (h !== to) m.text = sbHrefSet(m.text, h, to);
          if (used.indexOf(to) < 0) used.push(to);
        });
      });
      var mapping = Object.keys(files).filter(function (n) { return /^submaps\/mapping\.xml$/i.test(n); })[0];
      if (mapping) glyphsNamed(dec.decode(files[mapping])).forEach(function (g) { if (files[g] && used.indexOf(g) < 0) used.push(g); });   // its pictures are link records: kept when there
      if (files['config.json']) configGlyphs(dec.decode(files['config.json'])).forEach(function (g) { if (files[g] && used.indexOf(g) < 0) used.push(g); });   // MINERVA's images by element (custom_elements): kept when there
      var unused = 0;
      Object.keys(files).forEach(function (n) {
        if (isMap[n] || n === manName) return;
        var png = n.replace(/\.svg$/i, '.png');
        if (/^glyphs\//.test(n)) { if (used.indexOf(n) >= 0 || png !== n && used.indexOf(png) >= 0) glyphs[n] = files[n]; else unused++; return; }   // an SVG beside a PNG a map names (a COMBINE archive's master): kept, drawn in its place
        if (moved[n]) return;   // an image the maps now name under glyphs/
        kept[n] = files[n];
      });
      return { maps: maps, glyphs: glyphs, kept: kept, unused: unused, omex: omex };
    }
    // the images a MINERVA config.json names (any value glyphs/<name>.png, as its custom_elements give them), none when unreadable
    function configGlyphs(text) {
      var out = [], walk = function (v) { if (typeof v === 'string') { if (/^glyphs\/[^/]+\.png$/i.test(v) && out.indexOf(v) < 0) out.push(v); } else if (v && typeof v === 'object') Object.keys(v).forEach(function (k) { walk(v[k]); }); };
      try { walk(JSON.parse(text)); } catch (e) { failed("minerva.js configGlyphs", e); }
      return out;
    }
    // a picture name in a map's notes changed (another picture of that name is kept already): every Glyph line of it
    function renameGlyph(text, from, to) {
      var esc = from.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      return sbHrefSet(text.replace(new RegExp('(Glyph:[ \\t]*)' + esc + '(?=[ \\t\\r]*(?:\\n|<|$))', 'g'), function (m, a) { return a + to; }), from, to);
    }
    // the git blob sha of bytes, so a picture already kept under its name is known to be the same file
    function bytesSha(data) {
      var head = new TextEncoder().encode('blob ' + data.length + '\0'), all = new Uint8Array(head.length + data.length);
      all.set(head); all.set(data, head.length);
      return crypto.subtle.digest('SHA-1', all).then(function (h) { return Array.prototype.map.call(new Uint8Array(h), function (x) { return (x < 16 ? '0' : '') + x.toString(16); }).join(''); });
    }
    // the project's pictures against those kept already under the same names (taken: name -> sha, or a function giving
    // the sha or null): the same file shared, another one numbered (x-2.png, ...) and the maps' notes changed to it.
    // Gives the renames made, [[from, to]]
    function settleGlyphs(p, taken) {
      var look = typeof taken === 'function' ? taken : function (n) { return Promise.resolve(taken[n] || null); };
      var renames = [], names = Object.keys(p.glyphs), out = {}, mine = {};
      return names.reduce(function (q, g) {
        return q.then(function () { return bytesSha(p.glyphs[g]); }).then(function (sha) {
          var free = function (n, k) {
            var cand = k < 2 ? n : n.replace(/(\.[^./]+)$/, '-' + k + '$1');
            if (mine[cand]) return Promise.resolve(free(n, k < 2 ? 2 : k + 1));
            return look(cand).then(function (s) { return !s || s === sha ? cand : free(n, k < 2 ? 2 : k + 1); });
          };
          return free(g, 1).then(function (to) {
            mine[to] = 1; out[to] = p.glyphs[g];
            if (to !== g) renames.push([g, to]);
          });
        });
      }, Promise.resolve()).then(function () {
        p.glyphs = out;
        if (renames.length) p.maps.forEach(function (m) { renames.forEach(function (r) { m.text = renameGlyph(m.text, r[0], r[1]); }); });
        return renames;
      });
    }
    // ---------- packing a MINERVA project (Download as MINERVA zip, and as COMBINE archive) ----------
    // The maps (the top level first), their pictures and the project's other files into one zip as MINERVA takes it: the
    // top level at the root, the others in submaps/, the pictures in glyphs/. No library: entries deflated by the
    // browser's CompressionStream, CRC-32 by a table, one date on every file (1 January 2026), so the same project always
    // packs into the same bytes.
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
    // entries [{ name, data (bytes or text) }] into a zip's bytes, in that order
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
    function unesc(s) { return s.replace(/&(lt|gt|quot|apos|amp);/g, function (m, e) { return { lt: '<', gt: '>', quot: '"', apos: "'", amp: '&' }[e]; }); }
    function attrOf(tag, a) { var m = new RegExp('\\s' + a + '="([^"]*)"').exec(tag); return m ? m[1] : null; }
    function boundsIn(seg) { var b = /<celldesigner:bounds\s[^>]*>/.exec(seg); return b ? ['x', 'y', 'w', 'h'].map(function (k) { return +attrOf(b[0], k); }) : null; }
    function glyphOf(s) { var m = /Glyph:[ \t]*([^\r\n<]+?\.(?:png|svg))[ \t\r]*(?:\n|<|$)/i.exec(unesc(s || '')); return m ? m[1] : null; }
    // a CellDesigner map's pictures and boxes: compartments and top-level species whose notes name one (with the box of
    // each alias), the layer texts that do (backgrounds), and every compartment's first box (what holds what)
    function picturesOn(text) {
      var out = [], comps = {}, spBox = {}, cBox = {}, m;
      var aRe = /<celldesigner:(speciesAlias|complexSpeciesAlias|compartmentAlias)\b([^>]*)>([\s\S]*?)<\/celldesigner:\1>/g;
      while ((m = aRe.exec(text))) {
        var b = boundsIn(m[3]); if (!b) continue;
        if (m[1] === 'compartmentAlias') { var c = attrOf(m[2], 'compartment'); if (c && !cBox[c]) cBox[c] = b; }
        else { var s = attrOf(m[2], 'species'); (spBox[s] = spBox[s] || []).push(b); }
      }
      var eRe = /<(compartment|species)\b([^>]*?)(\/>|>([\s\S]*?)<\/\1>)/g;
      while ((m = eRe.exec(text))) {
        var id = attrOf(m[2], 'id'), n = m[4] && /<notes\b[\s\S]*?<\/notes>/.exec(m[4]), g = n && glyphOf(n[0]);
        if (m[1] === 'compartment') comps[id] = { at: m.index, end: m.index + m[0].length };
        if (!g) continue;
        out.push({ kind: m[1], id: id, glyph: g, boxes: m[1] === 'compartment' ? (cBox[id] ? [cBox[id]] : []) : spBox[id] || [], at: m.index, end: m.index + m[0].length });
      }
      var lRe = /<celldesigner:layerSpeciesAlias\b[^>]*>([\s\S]*?)<\/celldesigner:layerSpeciesAlias>/g;
      while ((m = lRe.exec(text))) {
        var ln = /<celldesigner:layerNotes>([\s\S]*?)<\/celldesigner:layerNotes>/.exec(m[1]), lg = ln && glyphOf(ln[1]), lb = boundsIn(m[1]);
        if (lg) out.push({ kind: 'layer', glyph: lg, boxes: lb ? [lb] : [], at: m.index, end: m.index + m[0].length });
      }
      return { pics: out, cBox: cBox };
    }
    // a line of notes, raw or escaped (<p>Glyph: ...</p> written as &lt;p&gt;Glyph: ...&lt;/p&gt;): what may stand
    // before it and after it
    function lineAt() { return '(^|\\n|>|&gt;)[ \\t]*'; }
    function lineEnd() { return '[ \\t]*(\\r?\\n|(?=<)|(?=&lt;)|$)'; }
    function zOf(seg) { var m = new RegExp(lineAt() + 'Z-Index:[ \\t]*(-?\\d+)' + lineEnd()).exec(seg); return m ? +m[2] : null; }
    function inside(a, b) { return a !== b && a[0] >= b[0] - 0.5 && a[1] >= b[1] - 0.5 && a[0] + a[2] <= b[0] + b[2] + 0.5 && a[1] + a[3] <= b[1] + b[3] + 0.5 && (a[2] < b[2] || a[3] < b[3]); }
    // the element's segment with its Z-Index set to z: every Z-Index line of its notes taken out, one put after the Glyph line
    function zSet(seg, z) {
      var noZ = seg.replace(new RegExp(lineAt() + 'Z-Index:[^\\r\\n<&]*' + lineEnd(), 'g'), function (m, a) { return a; });
      var g = new RegExp('Glyph:[ \\t]*[^\\r\\n<]+?\\.(?:png|svg)' + lineEnd(), 'i').exec(noZ);
      if (!g) return seg;
      var at = g.index + g[0].length;
      return noZ.slice(0, at) + (g[1] ? 'Z-Index: ' + z + g[1] : '\nZ-Index: ' + z) + noZ.slice(at);   // after a line end, else on a line of its own before the tag that ends it
    }
    // the Z-Index of a map's pictured compartments reckoned from what holds what as drawn (an outer one lower; the
    // innermost -2, the Forge's rule), unless every one has a Z-Index already in that order; a background with a Z-Index
    // not under them set one below the lowest. Gives { text, changed: n }
    function reckonZ(text) {
      var on = picturesOn(text), cs = on.pics.filter(function (p) { return p.kind === 'compartment' && p.boxes.length; });
      if (!cs.length) return { text: text, changed: 0 };
      var all = Object.keys(on.cBox).map(function (k) { return on.cBox[k]; });
      cs.forEach(function (p) { p.depth = all.filter(function (b) { return inside(p.boxes[0], b); }).length; p.z = zOf(text.slice(p.at, p.end)); });
      var holds = cs.every(function (a) { return a.z != null && cs.every(function (b) { return !inside(b.boxes[0], a.boxes[0]) || (b.z != null && a.z < b.z); }); });
      var edits = [], deep = Math.max.apply(null, cs.map(function (p) { return p.depth; }));
      if (!holds) cs.forEach(function (p) { var z = -2 - (deep - p.depth); if (p.z !== z) edits.push({ at: p.at, end: p.end, z: z }); });
      var low = Math.min.apply(null, cs.map(function (p) { var e = edits.filter(function (x) { return x.at === p.at; })[0]; return e ? e.z : p.z != null ? p.z : 0; }));
      on.pics.forEach(function (p) {
        if (p.kind !== 'layer') return;
        var z = zOf(text.slice(p.at, p.end));
        if (z != null && z >= low) edits.push({ at: p.at, end: p.end, z: low - 1, layer: true });
      });
      var changed = 0;
      edits.sort(function (a, b) { return b.at - a.at; }).forEach(function (e) {
        var seg = text.slice(e.at, e.end), now = zSet(seg, e.z);
        if (now !== seg) { changed++; text = text.slice(0, e.at) + now + text.slice(e.end); }
      });
      return { text: text, changed: changed };
    }
    function bareName(p) { return p.split('/').pop().replace(/\.(xml|sbgn|sbml|graphml|nwt)$/i, ''); }
    function mapStem(s) { return s.replace(/_underscore_/g, '_'); }
    // a kept file's links to maps no longer in the project left out: config.json's entries naming them, mapping.xml's
    // reactions to their complexes. Gives { data, gone: [names] }
    function pruneLinks(path, data, missing) {
      if (!missing.length) return { data: data, gone: [] };
      var miss = missing.map(function (m) { return bareName(m); }), gone = [];
      if (/^config\.json$/i.test(path)) {
        try {
          var cfg = JSON.parse(new TextDecoder().decode(data)), touched = false;
          (cfg.maps || []).forEach(function (mp) {
            var keep = (mp.custom_elements || []).filter(function (e) { var out = miss.indexOf(e.submap) >= 0; if (out && gone.indexOf(e.submap) < 0) gone.push(e.submap); return !out; });
            if (mp.custom_elements && keep.length !== mp.custom_elements.length) { mp.custom_elements = keep; touched = true; }
          });
          var maps0 = (cfg.maps || []).length; cfg.maps = (cfg.maps || []).filter(function (mp) { var out = miss.indexOf(mp.name) >= 0; if (out && gone.indexOf(mp.name) < 0) gone.push(mp.name); return !out; });
          if (cfg.maps.length !== maps0) touched = true;
          return { data: touched ? new TextEncoder().encode(JSON.stringify(cfg, null, 1)) : data, gone: gone };
        } catch (e) { return { data: data, gone: [] }; }
      }
      if (/^submaps\/mapping\.xml$/i.test(path)) {
        var t = new TextDecoder().decode(data), cx = {}, m, sRe = /<species\b([^>]*)>/g;
        while ((m = sRe.exec(t))) { var nm = mapStem(unesc(attrOf(m[1], 'name') || '')); if (miss.indexOf(nm) >= 0) cx[attrOf(m[1], 'id')] = nm; }
        var inRe = /<celldesigner:species\b([^>]*)>([\s\S]*?)<\/celldesigner:species>/g, k;   // a link from a map starts at a species inside its complex
        while ((m = inRe.exec(t))) if ((k = /<celldesigner:complexSpecies>([^<]+)</.exec(m[2])) && cx[k[1].trim()]) cx[attrOf(m[1], 'id')] = cx[k[1].trim()];
        var t2 = t.replace(/[ \t]*<reaction\b[\s\S]*?<\/reaction>[ \t]*\r?\n?/g, function (r) {
          var hit = null, a = /<celldesigner:base(?:Reactant|Product)\s[^>]*species="([^"]+)"/g, x;
          while ((x = a.exec(r))) if (cx[x[1]]) hit = cx[x[1]];
          if (hit && gone.indexOf(hit) < 0) gone.push(hit);
          return hit ? '' : r;
        });
        return { data: t2 === t ? data : new TextEncoder().encode(t2), gone: gone };
      }
      return { data: data, gone: [] };
    }
    // a glyph's box in an SBGN-ML text, [x, y, w, h], its own bbox after its label, state, clone and the like (never
    // its label's bbox), or null
    function sbBox(text, id) {
      var m = new RegExp('<(?:\\w+:)?glyph\\b[^>]*\\sid="' + reEsc(xmlEsc(id)) + '"[^>]*?(/?)>').exec(text);
      if (!m || m[1]) return null;
      var at = m.index + m[0].length;
      for (var guard = 0; guard < 50; guard++) {
        var rest = text.slice(at), s = /^\s*<(\/?)(?:\w+:)?(\w+)\b[^>]*?(\/?)>/.exec(rest);
        if (!s || s[1]) return null;
        if (s[2] === 'bbox') { var b = s[0]; return ['x', 'y', 'w', 'h'].map(function (k) { return +attrOf(b, k); }); }
        if (s[2] === 'glyph' || s[2] === 'port' || s[2] === 'arc') return null;
        if (s[3]) { at += s[0].length; continue; }
        var close = new RegExp('</(?:\\w+:)?' + s[2] + '\\s*>').exec(rest.slice(s[0].length));
        if (!close) return null;
        at += s[0].length + close.index + close[0].length;
      }
      return null;
    }
    // the images of an SBGN-ML map as packPlan reads a CellDesigner map's pictures: [{ glyph: href, boxes }], from the
    // render styles naming them by idList (a style by class has no box: none) and the map's background image
    function sbPics(text) {
      var re = /<(?:\w+:)?style\b[^>]*?(?:\/>|>[\s\S]*?<\/(?:\w+:)?style\s*>)/g, out = {}, order = [], m;
      while ((m = re.exec(text))) {
        var hs = sbHrefs(m[0]);
        if (!hs.length) continue;
        var ids = (attrOf(m[0].slice(0, m[0].indexOf('>') + 1), 'idList') || '').split(/\s+/).filter(Boolean);
        hs.forEach(function (h) {
          var p = out[h];
          if (!p) { p = out[h] = { glyph: h, boxes: [] }; order.push(p); }
          ids.forEach(function (id) { var b = sbBox(text, unesc(id)); if (b) p.boxes.push(b); });
        });
      }
      var bre = /<(?:\w+:)?background\b[^>]*>/g;   // the map's background image (its drawing extension, sbgn_edit imagesOf), with its own box
      while ((m = bre.exec(text))) {
        var bh = attrOf(m[0], 'href'), bb = ['x', 'y', 'w', 'h'].map(function (k) { return +attrOf(m[0], k); });
        if (!bh) continue;
        bh = unesc(bh);
        if (!out[bh]) { out[bh] = { glyph: bh, boxes: [] }; order.push(out[bh]); }
        if (bb.every(isFinite)) out[bh].boxes.push(bb);
      }
      glyphsNamed(text).forEach(function (g) { if (!out[g]) { out[g] = { glyph: g, boxes: [] }; order.push(out[g]); } });   // a Glyph line in notes, as MINERVA reads it
      return order;
    }
    // a project's maps checked and planned for a zip: maps [{ path, text, title }], the top level first (an SBGN-ML
    // map's text naming an SVG image changed to name its PNG). Refused (an
    // Error, in the person's words) for a map neither CellDesigner nor SBGN-ML, maps of both, two maps of one path, a
    // picture named not as MINERVA reads it. Gives the pictures to fetch, each with the first box that names it and
    // whether others differ: [{ name, box: [w, h] | null, mixed, maps: [titles] }], with .other: the SBGN-ML images
    // named another way (an address, another folder), left as the file has them
    function packPlan(maps) {
      var paths = {}, need = {}, order = [], fmt = null, other = [];
      maps.forEach(function (m) {
        var f = formatName(m.text);
        if (!canPack(f)) throw new Error(m.title + ' is ' + (f || 'not a map') + ', and only CellDesigner and SBGN-ML maps go into it');
        if (fmt && f !== fmt) throw new Error(m.title + ' is ' + f + ' and ' + maps[0].title + ' ' + fmt + ': the maps of one zip are of one format');
        fmt = f;
        var key = m.path.toLowerCase();
        if (paths[key]) throw new Error('rename one of ' + paths[key] + ' and ' + m.title + ' first (both would be ' + m.path + ').');
        paths[key] = m.title;
        (f === 'SBGN-ML' ? sbPics(m.text) : picturesOn(m.text).pics).forEach(function (p) {
          var g = p.glyph;
          if (f === 'SBGN-ML' && /^glyphs\/[^/]+\.svg$/i.test(g)) { var png = g.replace(/\.svg$/i, '.png'); m.text = sbHrefSet(m.text, g, png); g = png; }   // an SVG named as it is: its PNG made at pack (picRead finds the SVG of the PNG's name), the zip's copy naming it
          if (f === 'SBGN-ML' && !/^glyphs\/[^/]+\.png$/i.test(g)) { if (other.indexOf(g) < 0) other.push(g); return; }
          if (!/^glyphs\/[^/]+\.png$/i.test(g)) throw new Error(g + ' in ' + m.title + ': MINERVA reads images as glyphs/<name>.png');
          var n = need[g];
          if (!n) { n = need[g] = { name: g, box: null, mixed: false, maps: [] }; order.push(n); }
          if (n.maps.indexOf(m.title) < 0) n.maps.push(m.title);
          p.boxes.forEach(function (b) {
            if (!(b[2] > 0 && b[3] > 0)) return;
            if (!n.box) n.box = [b[2], b[3]];
            else if (Math.abs((b[2] / b[3]) / (n.box[0] / n.box[1]) - 1) > 0.05) n.mixed = true;
          });
        });
      });
      order.other = other;
      return order;
    }
    // the size of a PNG, from its header
    function pngSize(d) { return d.length > 24 && d[0] === 0x89 && d[1] === 0x50 ? [(d[16] << 24 | d[17] << 16 | d[18] << 8 | d[19]) >>> 0, (d[20] << 24 | d[21] << 16 | d[22] << 8 | d[23]) >>> 0] : null; }
    // the pictures a kept mapping.xml (link records) or config.json (images by element) names, packed with it when there
    function keptGlyphs(kept) {
      var k = Object.keys(kept || {}).filter(function (n) { return /^submaps\/mapping\.xml$/i.test(n); })[0];
      var out = k ? glyphsNamed(new TextDecoder().decode(kept[k])).filter(function (g) { return /^glyphs\/[^/]+\.png$/i.test(g); }) : [];
      if (kept && kept['config.json']) configGlyphs(new TextDecoder().decode(kept['config.json'])).forEach(function (g) { if (out.indexOf(g) < 0) out.push(g); });
      return out;
    }
    // the pixels an SVG picture is drawn at: 2 a map unit of its box, at most 8000 on a side (both sides scaled together)
    function svgPixels(box) {
      var w = Math.max(1, box[0] * 2), h = Math.max(1, box[1] * 2), k = Math.min(1, 8000 / Math.max(w, h));
      return [Math.max(1, Math.round(w * k)), Math.max(1, Math.round(h * k))];
    }
    // the pixels a PNG of size [w, h] is resampled to for a box of other proportions (more than 5% apart): the box's
    // proportions, no side made smaller, at most 8000 on a side; null when it goes as it is
    function fitPixels(size, box) {
      var r = box[0] / box[1];
      if (Math.abs((size[0] / size[1]) / r - 1) <= 0.05) return null;
      var w = Math.max(size[0], size[1] * r), h = w / r, k = Math.min(1, 8000 / Math.max(w, h));
      return [Math.max(1, Math.round(w * k)), Math.max(1, Math.round(h * k))];
    }
    // the zip's entries: maps [{ path, text }] (top level first), pictures { name: bytes } (PNG), kept { path: bytes } and
    // the project's maps no longer in it (missing: their zip paths); Z-Index reckoned and the background layer made
    // visible in the maps' copies. Gives
    // { entries, z: maps whose Z-Index was written, gone: links left out }
    // the editor's own background layer (Background images, earlier Background pictures) marked visible in the zip's copy:
    // MINERVA hides a layer marked not visible and every picture on it; maps made before the writer marked it visible
    function bgVisible(text) {
      return text.replace(/<celldesigner:layer\b[^>]*\sname="Background (?:images|pictures)"[^>]*>/g, function (h) { return h.replace(/\svisible="false"/, ' visible="true"'); });
    }
    // the editor's own background layer given a negative id in the zip's copy when every image on it has a negative
    // Z-Index and it holds nothing else: MINERVA draws each layer on a plane of its own at the z its id gives, over the
    // whole network (at 0) for a positive id, whatever the images' own Z-Index; other layers are left as the file has them
    function bgUnder(text) {
      var n = 0;
      return text.replace(/(<celldesigner:layer\b[^>]*?\sid=")([^"]*)("[^>]*>)([\s\S]*?<\/celldesigner:layer>)/g, function (all, a, id, b, body) {
        if (!/\sname="Background (?:images|pictures)"/.test(all.slice(0, all.indexOf('>')))) return all;
        var items = body.match(/<celldesigner:layerSpeciesAlias\b[\s\S]*?<\/celldesigner:layerSpeciesAlias>/g) || [];
        var under = items.length && !/<celldesigner:listOf(?:Squares|FreeLines)>\s*<celldesigner:/.test(body) && items.every(function (t) {
          var ln = /<celldesigner:layerNotes>([\s\S]*?)<\/celldesigner:layerNotes>/.exec(t), z = ln && zOf(ln[1]);
          return ln && glyphOf(ln[1]) && z != null && z < 0;
        });
        return under ? a + (-(++n)) + b + body : all;
      });
    }
    // A pack is both a MINERVA project and a COMBINE archive (tools/minerva-archive/README.md): every file listed in
    // manifest.xml, which .minervaignore names so MINERVA does not take it for a second map at the root
    function combineUri(s) { return 'http://identifiers.org/combine.specifications/' + s; }
    function mediaUri(s) { return 'http://purl.org/NET/mediatypes/' + s; }
    function formatUri(name, data) {
      if (/^(submaps\/)?[^/]+\.xml$/i.test(name) && !/^submaps\/mapping\.xml$/i.test(name)) {
        var f = formatName(typeof data === 'string' ? data : new TextDecoder().decode(data));
        if (f === 'CellDesigner' || f === 'SBML') return combineUri('sbml');
        if (f === 'SBGN-ML') return combineUri('sbgn');
      }
      var ext = (/\.([^./]+)$/.exec(name) || [])[1] || '';
      ext = ext.toLowerCase();
      if (name === 'metadata.rdf') return combineUri('omex-metadata');
      return mediaUri({ png: 'image/png', svg: 'image/svg+xml', jpg: 'image/jpeg', jpeg: 'image/jpeg', json: 'application/json', xml: 'application/xml', rdf: 'application/rdf+xml', txt: 'text/plain', csv: 'text/csv', sbgn: 'application/xml' }[ext] || 'application/octet-stream');
    }
    function manifestXml(entries, top) {
      var line = function (loc, f, master) { return '  <content location="' + xmlEsc(loc) + '" format="' + f + '"' + (master ? ' master="true"' : '') + '/>\n'; };
      return '<?xml version="1.0" encoding="UTF-8"?>\n<omexManifest xmlns="' + combineUri('omex-manifest') + '">\n' + line('.', combineUri('omex')) + line('./manifest.xml', combineUri('omex-manifest')) +
        entries.map(function (e) { return line('./' + e.name, formatUri(e.name, e.data), e.name === top); }).join('') + line('./.minervaignore', mediaUri('text/plain')) + '</omexManifest>\n';
    }
    function packEntries(maps, pics, kept, missing) {
      var z = [], gone = [], entries = [];
      maps.forEach(function (m) {
        if (formatName(m.text) !== 'CellDesigner') { entries.push({ name: m.path, data: m.text }); return; }   // CellDesigner's layers and Z-Index only
        var r = reckonZ(bgUnder(bgVisible(m.text)));
        if (r.changed) z.push(bareName(m.path));
        entries.push({ name: m.path, data: r.text });
      });
      Object.keys(pics).sort().forEach(function (g) { entries.push({ name: g, data: pics[g] }); });
      Object.keys(kept || {}).sort().forEach(function (k) {
        if (/^manifest\.xml$/i.test(k) || k === '.minervaignore') return;   // written anew below
        var p = pruneLinks(k, kept[k], missing || []);
        p.gone.forEach(function (g) { if (gone.indexOf(g) < 0) gone.push(g); });
        entries.push({ name: k, data: p.data });
      });
      var man = manifestXml(entries, maps.length ? maps[0].path : null);
      entries.push({ name: 'manifest.xml', data: man }, { name: '.minervaignore', data: 'manifest.xml\n' });
      return { entries: entries, z: z, gone: gone };
    }
    // the complexes MINERVA (22.0.6) cannot export: one with a unit of information, or a multimer (a CellDesigner
    // homodimer); MINERVA opens the map, then every download and its image fail (notation matrix finding 53, its issue
    // M5). Their names, from a CellDesigner or SBGN-ML text, read by pattern (no DOM, so Node's tests read it too)
    function minervaComplexes(t) {
      t = t || '';
      var out = [], add = function (n) { if (out.indexOf(n) < 0) out.push(n); };
      var unesc = function (x) { return x.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&'); };
      if (/<celldesigner:/.test(t)) {
        var sp = {}, m, re = /<species\b([^>]*)>([\s\S]*?)<\/species>/g;
        while ((m = re.exec(t))) {
          var id = /\sid="([^"]*)"/.exec(m[1]), nm = /\sname="([^"]*)"/.exec(m[1]), hd = /<celldesigner:homodimer>\s*(\d+)/.exec(m[2]);
          if (id && /<celldesigner:class>\s*COMPLEX\s*</.test(m[2])) sp[id[1]] = { name: unesc(nm ? nm[1] : id[1]), multi: !!hd && +hd[1] > 1 };
        }
        var ra = /<celldesigner:complexSpeciesAlias\b([^>]*)>([\s\S]*?)<\/celldesigner:complexSpeciesAlias>/g;
        while ((m = ra.exec(t))) {
          var s0 = sp[(/\sspecies="([^"]*)"/.exec(m[1]) || [])[1]], inf = /<celldesigner:info\b[^>]*state="open"/.test(m[2].replace(/<celldesigner:(usualView|briefView)[\s\S]*?<\/celldesigner:\1>/g, ''));
          if (s0 && (s0.multi || inf)) add(s0.name);
        }
        Object.keys(sp).forEach(function (k) { if (sp[k].multi) add(sp[k].name); });
        return out;
      }
      var gl = /<glyph\b[^>]*\bclass="(complex(?: multimer)?)"[^>]*>/g, g;
      while ((g = gl.exec(t))) {
        var depth = 1, at = gl.lastIndex, tag = /<(\/?)glyph\b[^>]*?(\/?)>/g, unit = false;
        tag.lastIndex = at;
        for (var x; depth && (x = tag.exec(t));) {
          if (x[1]) depth--; else if (!x[2]) { if (depth === 1 && /class="unit of information"/.test(x[0])) unit = true; depth++; } else if (depth === 1 && /class="unit of information"/.test(x[0])) unit = true;
        }
        if (g[1] === 'complex' && !unit) continue;
        var body = t.slice(at, x ? x.index : t.length).replace(/<!--[\s\S]*?-->/g, '').replace(/<glyph\b[^>]*\/>/g, ''), b0;
        do { b0 = body; body = body.replace(/<glyph\b[^>]*>(?:(?!<glyph\b)[\s\S])*?<\/glyph>/g, ''); } while (body !== b0);   // its own label, not a member's
        var lb = /<label\b[^>]*\btext="([^"]*)"/.exec(body);
        add(lb ? unesc(lb[1]) : 'an unnamed complex');
      }
      return out;
    }
    export { minervaComplexes, bytesSha, crc32, fitPixels, formatName, glyphsNamed, keptGlyphs, manifestOf, minervaProject, sbHrefs, bgUnder, packEntries, packPlan, picturesOn, pngSize, reckonZ, renameGlyph, settleGlyphs, svgPixels, unzip, zip };
