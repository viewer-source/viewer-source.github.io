// Glyphs deleted on an SBGN-ML map are taken out of the file whatever their ids (sbgn_edit drop): a map whose own id is
// also a glyph's id (the test set's urea cycle: map and glyph urea), on a small file written here:
//   1. the glyph urea deleted (sbgn_edit remove on the reader's GraphML, written by write): gone from the file, every other glyph kept;
//   2. another glyph deleted: gone, the glyph urea kept;
//   3. every glyph deleted: none left, no arc left.
//   node tests/sbgn-delete-ids.js
var fs = require('fs'), path = require('path'), os = require('os');
var here = path.join(__dirname, '..'), se = require(path.join(here, 'renderers/converter/sbgn_edit.js')), RB = require('./lib/readback.js');
var X = require('@xmldom/xmldom'), opt = { DOMParser: X.DOMParser };
var s = '<?xml version="1.0" encoding="UTF-8"?>\n<sbgn xmlns="http://sbgn.org/libsbgn/0.3">\n  <map id="urea" language="process description">\n' +
  '    <glyph id="arg" class="simple chemical">\n      <label text="arginine"/>\n      <bbox x="100" y="100" w="60" h="36"/>\n    </glyph>\n' +
  '    <glyph id="urea" class="simple chemical">\n      <label text="urea"/>\n      <bbox x="300" y="100" w="52" h="36"/>\n    </glyph>\n' +
  '    <glyph id="orn" class="simple chemical">\n      <label text="ornithine"/>\n      <bbox x="300" y="200" w="70" h="36"/>\n    </glyph>\n' +
  '    <glyph id="p1" class="process">\n      <bbox x="210" y="108" w="20" h="20"/>\n      <port id="p1.1" x="200" y="118"/>\n      <port id="p1.2" x="240" y="118"/>\n    </glyph>\n' +
  '    <arc id="a1" class="consumption" source="arg" target="p1.1">\n      <start x="160" y="118"/>\n      <end x="200" y="118"/>\n    </arc>\n' +
  '    <arc id="a2" class="production" source="p1.2" target="urea">\n      <start x="240" y="118"/>\n      <end x="300" y="118"/>\n    </arc>\n' +
  '  </map>\n</sbgn>\n';
var dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sbgn-delete-ids-')), f = path.join(dir, 'urea-map.sbgn'), bad = 0;
fs.writeFileSync(f, s);
var g = se.circlesIn(s, se.beadsIn(s, RB.files([f])[0], opt), opt);
var ok = function (w, v, m) { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + w + (v || !m ? '' : '  ' + m)); };
var ids = function (t) { return (t.match(/<glyph id="[^"]+"/g) || []).map(function (q) { return q.slice(11, -1); }); };
var del = function (which) { return se.write(s, se.remove(g, which, opt), opt); };
var w1 = del(['urea']);
ok('1. urea deleted: gone, the others kept', ids(w1).join() === 'arg,orn,p1', ids(w1).join());
var w2 = del(['orn']);
ok('2. ornithine deleted: gone, urea kept', ids(w2).join() === 'arg,urea,p1', ids(w2).join());
var w3 = del(['arg', 'urea', 'orn', 'p1']);
ok('3. every glyph deleted: none left, no arc', !ids(w3).length && !/<arc /.test(w3), ids(w3).join());
fs.rmSync(dir, { recursive: true, force: true });
console.log(bad ? bad + ' wrong' : 'all ok');
process.exit(bad ? 1 : 0);
