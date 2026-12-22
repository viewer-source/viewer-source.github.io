// A cardinality typed on a line of an SBGN-ML file whose elements carry a prefix (<s:sbgn xmlns:s="...">, no default
// namespace): the label, the bbox and a new cardinality glyph that write() adds are written with the file's prefix, so
// they are SBGN-ML elements of that file; read back, the line has the number. Cases: a self-closed glyph, a glyph with a
// bbox and no label, one with a label and no bbox, no glyph at all.
//   node tests/cardinality-prefixed.js
var path = require('path'), here = path.join(__dirname, '..');
var se = require(path.join(here, 'renderers/converter/sbgn_edit.js')), RB = require('./lib/readback.js');
var DP = require('@xmldom/xmldom').DOMParser, opt = { DOMParser: DP }, bad = 0, NS = 'http://sbgn.org/libsbgn/0.2';
var ok = function (what, v, more) { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + what + (more && !v ? '  ' + more : '')); };
var file = function (card) { return '<?xml version="1.0" encoding="UTF-8"?>\n<s:sbgn xmlns:s="' + NS + '">\n  <s:map language="process description">\n' +
  '    <s:glyph class="simple chemical" id="a"><s:label text="A"/><s:bbox x="0" y="0" w="60" h="60"/></s:glyph>\n' +
  '    <s:glyph class="simple chemical" id="b"><s:label text="B"/><s:bbox x="300" y="0" w="60" h="60"/></s:glyph>\n' +
  '    <s:glyph class="process" id="p"><s:bbox x="170" y="20" w="20" h="20"/><s:port id="p.1" x="160" y="30"/><s:port id="p.2" x="200" y="30"/></s:glyph>\n' +
  '    <s:arc class="consumption" id="c" source="a" target="p.1">\n      ' + (card ? card + '\n      ' : '') + '<s:start x="60" y="30"/>\n      <s:end x="160" y="30"/>\n    </s:arc>\n' +
  '    <s:arc class="production" id="d" source="p.2" target="b">\n      <s:start x="200" y="30"/>\n      <s:end x="300" y="30"/>\n    </s:arc>\n  </s:map>\n</s:sbgn>\n'; };
[['self-closed, no label, no bbox', '<s:glyph class="cardinality" id="c_card"/>'],
 ['a bbox, no label', '<s:glyph class="cardinality" id="c_card"><s:bbox x="100" y="10" w="20" h="14"/></s:glyph>'],
 ['a label 3, no bbox', '<s:glyph class="cardinality" id="c_card"><s:label text="3"/></s:glyph>'],
 ['no cardinality glyph', '']].forEach(function (k) {
  var s = file(k[1]), g = RB.graphml(s), g2 = se.recount(g, 'c', '2', opt), w = se.write(s, g2, opt);
  var doc = new DP().parseFromString(w, 'text/xml'), arc = Array.prototype.filter.call(doc.getElementsByTagNameNS(NS, 'arc'), function (a) { return a.getAttribute('id') === 'c'; })[0];
  var out = arc ? Array.prototype.filter.call(arc.getElementsByTagName('*'), function (e) { return e.namespaceURI !== NS; }).map(function (e) { return e.tagName; }) : ['no arc'];
  ok(k[0] + ': every element in the line is SBGN-ML', !out.length, out.join(', ') + '\n' + w);
  var card = arc && Array.prototype.filter.call(arc.getElementsByTagNameNS(NS, 'glyph'), function (e) { return e.getAttribute('class') === 'cardinality'; })[0];
  ok(k[0] + ': the glyph has the label 2 and a bbox', card && card.getElementsByTagNameNS(NS, 'label')[0] && card.getElementsByTagNameNS(NS, 'label')[0].getAttribute('text') === '2' && card.getElementsByTagNameNS(NS, 'bbox').length === 1, w);
  var back = RB.graphmlOr(w);
  ok(k[0] + ': read back, the line has 2', back && se.countOf(back, 'c', opt) === '2', back ? se.countOf(back, 'c', opt) : 'refused');
});
console.log(bad ? bad + ' WRONG' : 'all ok'); process.exit(bad ? 1 : 0);
