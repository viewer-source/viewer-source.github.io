// A process's line written and read back when its product is moved over it (sbgn_edit.js write, sbgnml_read.js):
// the product's box covers the process's centre, both ends at their centres, no bends. The start must be read back
// at the process's centre (0, 0), as the editor had it, never off it; the end likewise at the product's centre.
//   node tests/sbgn-overlap-end.js
var path = require('path'), here = path.join(__dirname, '..');
var se = require(path.join(here, 'renderers/converter/sbgn_edit.js')), RB = require('./lib/readback.js');
var X = require('@xmldom/xmldom'), DP = X.DOMParser, opt = { DOMParser: DP };
var Y = 'http://www.yworks.com/xml/graphml', G = 'http://graphml.graphdrawing.org/xmlns';

var s = '<?xml version="1.0" encoding="UTF-8"?>\n<sbgn xmlns="http://sbgn.org/libsbgn/0.3">\n  <map id="m" language="process description">\n' +
  '    <glyph class="simple chemical" id="a"><label text="A"/><bbox x="200" y="300" w="40" h="40"/></glyph>\n' +
  '    <glyph class="simple chemical" id="b"><label text="B"/><bbox x="245" y="106" w="41" h="41"/></glyph>\n' +
  '    <glyph class="process" id="p" orientation="vertical"><bbox x="259" y="165" w="13" h="13"/></glyph>\n' +
  '    <arc class="consumption" id="e1" source="a" target="p"><start x="226" y="300"/><end x="265.5" y="178"/></arc>\n' +
  '    <arc class="production" id="e2" source="p" target="b"><start x="265.5" y="165"/><end x="265.5" y="147"/></arc>\n' +
  '  </map>\n</sbgn>\n';

var fails = 0, ok = function (c, m) { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++; };
function own(t, g) { return se.backgroundIn(t, se.circlesIn(t, se.beadsIn(t, g, opt), opt), opt); }
function node(doc, id) { return Array.prototype.find.call(doc.getElementsByTagNameNS(G, 'node'), function (n) { return n.getAttribute('id') === id; }); }
function edge(doc, id) { return Array.prototype.find.call(doc.getElementsByTagNameNS(G, 'edge'), function (n) { return n.getAttribute('id') === id; }); }
function off(g, id) { var p = edge(new DP().parseFromString(g, 'application/xml'), id).getElementsByTagNameNS(Y, 'Path')[0]; return ['sx', 'sy', 'tx', 'ty'].map(function (k) { return parseFloat(p.getAttribute(k)) || 0; }); }

var g0 = own(s, RB.graphml(s));
ok(se.write(s, g0, opt) === s, '1. nothing moved: the file written as it was');
// B moved down and right (12, 33), as a drag: its box now covers the process's centre
[[12, 33], [-14, 40], [0, 45]].forEach(function (d, k) {
  var doc = new DP().parseFromString(g0, 'application/xml'), geo = node(doc, 'b').getElementsByTagNameNS(Y, 'Geometry')[0];
  geo.setAttribute('x', String(parseFloat(geo.getAttribute('x')) + d[0])); geo.setAttribute('y', String(parseFloat(geo.getAttribute('y')) + d[1]));
  var g1 = new X.XMLSerializer().serializeToString(doc), s1 = se.write(s, g1, opt), g2 = own(s1, RB.graphml(s1)), o = off(g2, 'e2');
  ok(o.every(function (v) { return Math.abs(v) < 1e-6; }), (k + 2) + '. B moved by ' + d + ' over the process: the line from the process read back at both centres (' + o.map(function (v) { return +v.toFixed(2); }) + ')');
  ok(se.write(s1, g2, opt) === s1, (k + 2) + 'b. the file written again from what was read: unchanged');
});
console.log(fails ? fails + ' failures' : 'all ok');
process.exit(fails ? 1 : 0);
