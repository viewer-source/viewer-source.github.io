// A cardinality typed on a line whose cardinality glyph is a self-closed tag (<glyph class="cardinality" .../>, no
// label, no bbox; libsbgn and other tools may write it so): write() puts the number in a label inside the glyph, now an
// element with its end tag, with a bbox on the line, and the file stays well formed; read back, the line has the number;
// nothing else in the file changed. Also with a bbox but no label, and a label but no bbox.
//   node tests/cardinality-selfclosed.js
var path = require('path'), here = path.join(__dirname, '..');
var se = require(path.join(here, 'renderers/converter/sbgn_edit.js')), RB = require('./lib/readback.js');
var DP = require('@xmldom/xmldom').DOMParser, opt = { DOMParser: DP }, bad = 0;
var ok = function (what, v, more) { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + what + (more && !v ? '  ' + more : '')); };
var file = function (card) { return '<?xml version="1.0" encoding="UTF-8"?>\n<sbgn xmlns="http://sbgn.org/libsbgn/0.2">\n  <map language="process description">\n' +
  '    <glyph class="simple chemical" id="a"><label text="A"/><bbox x="0" y="0" w="60" h="60"/></glyph>\n' +
  '    <glyph class="simple chemical" id="b"><label text="B"/><bbox x="300" y="0" w="60" h="60"/></glyph>\n' +
  '    <glyph class="process" id="p"><bbox x="170" y="20" w="20" h="20"/><port id="p.1" x="160" y="30"/><port id="p.2" x="200" y="30"/></glyph>\n' +
  '    <arc class="consumption" id="c" source="a" target="p.1">\n      ' + card + '\n      <start x="60" y="30"/>\n      <end x="160" y="30"/>\n    </arc>\n' +
  '    <arc class="production" id="d" source="p.2" target="b">\n      <start x="200" y="30"/>\n      <end x="300" y="30"/>\n    </arc>\n  </map>\n</sbgn>\n'; };
var errs = function (t) { var e = []; try { new DP({ onError: function (l, m) { e.push(m); } }).parseFromString(t, 'text/xml'); } catch (x) { e.push(x.message); } return e; };
[['self-closed, no label, no bbox', '<glyph class="cardinality" id="c_card"/>'],
 ['self-closed with a space, no label, no bbox', '<glyph class="cardinality" id="c_card" />'],
 ['a bbox, no label', '<glyph class="cardinality" id="c_card"><bbox x="100" y="10" w="20" h="14"/></glyph>'],
 ['a label 3, no bbox', '<glyph class="cardinality" id="c_card"><label text="3"/></glyph>']].forEach(function (k) {
  var s = file(k[1]), g = RB.graphml(s), g2 = se.recount(g, 'c', '2', opt), w = se.write(s, g2, opt), e = errs(w);
  ok(k[0] + ': the file stays well formed', !e.length && !/<glyph class="cardinality"[^>]*<label/.test(w), e.join('; ') + '\n' + w);
  var arc = (/<arc class="consumption"[\s\S]*?<\/arc>/.exec(w) || [''])[0];
  ok(k[0] + ': the glyph has the label 2 and a bbox', /<glyph class="cardinality" id="c_card"\s*><label text="2"\/>/.test(arc.replace(/\s*<bbox[^>]*\/>/, '')) && /<glyph class="cardinality"[\s\S]*?<bbox [^>]*\/>[\s\S]*?<\/glyph>/.test(arc), arc);
  var back = RB.graphmlOr(w);
  ok(k[0] + ': read back, the line has 2', back && se.countOf(back, 'c', opt) === '2', back ? se.countOf(back, 'c', opt) : 'refused');
  ok(k[0] + ': the rest of the file as it was', w.replace(arc, '') === s.replace((/<arc class="consumption"[\s\S]*?<\/arc>/.exec(s))[0], ''));
});
console.log(bad ? bad + ' WRONG' : 'all ok'); process.exit(bad ? 1 : 0);
