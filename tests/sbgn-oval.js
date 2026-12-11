// An SBGN-ML compartment's shape (book/oval-compartments.md), without a browser: sbgn_edit.shape on a compartment that
// holds another compartment changes that one alone; write() adds or takes out only its glyph's <drawing shape>, the
// rest of the file byte for byte; graphml() of a file changed elsewhere shapes only the compartment the file says;
// a single-quoted shape attribute is read as well.   node tests/sbgn-oval.js
var path = require('path'), here = path.join(__dirname, '..');
var X = require('@xmldom/xmldom'), opt = { DOMParser: X.DOMParser };
var rd = require(path.join(here, 'renderers/converter/sbgnml_read.js')), se = require(path.join(here, 'renderers/converter/sbgn_edit.js'));
var bad = 0, ok = function (what, v) { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + what); };
var file = function (outer, inner, q) {
  var d = function (on) { return on ? '<extension><drawing xmlns="https://viewer-source.github.io/ns/drawing" shape=' + (q || '"') + 'ellipse' + (q || '"') + '/></extension>' : ''; };
  return '<?xml version="1.0" encoding="UTF-8"?>\n<sbgn xmlns="http://sbgn.org/libsbgn/0.3">\n<map id="m" language="process description">\n' +
    '<glyph id="out" class="compartment">' + d(outer) + '<label text="cell"/><bbox x="0" y="0" w="600" h="400"/></glyph>\n' +
    '<glyph id="in" class="compartment" compartmentRef="out">' + d(inner) + '<label text="nucleus"/><bbox x="100" y="100" w="300" h="200"/></glyph>\n' +
    '<glyph id="a" class="macromolecule" compartmentRef="in"><label text="A"/><bbox x="200" y="180" w="60" h="40"/></glyph>\n' +
    '</map>\n</sbgn>\n';
};
var ovals = function (g) { var G = new X.DOMParser().parseFromString(g, 'application/xml'), r = {};
  ['out', 'in'].forEach(function (id) { var n = Array.prototype.filter.call(G.getElementsByTagName('node'), function (x) { return x.getAttribute('id') === id; })[0];
    r[id] = /type="ellipse"/.test(String(n).split('<graph')[0]); }); return r; };
var t0 = file(false, false), g0 = rd.graphml(t0, opt).text;
ok('the inner compartment is nested in the outer one in the GraphML', /<node id="out"[\s\S]*<node id="in"[\s\S]*<\/node>[\s\S]*<\/node>/.test(g0));
var g1 = se.shape(g0, 'out', true, opt), o1 = ovals(g1);
ok('Oval on the outer compartment: it alone an oval', o1.out && !o1.in);
var t1 = se.write(t0, g1, opt);
ok('written: the outer glyph alone gets the drawing shape', (t1.match(/shape="ellipse"/g) || []).length === 1 && /id="out"[^>]*>\s*<extension>/.test(t1));
var t2 = file(true, true), g2 = se.shape(rd.graphml(t2, opt).text, 'out', false, opt), o2 = ovals(g2);
ok('Rectangle on the outer of two ovals: the inner stays an oval', !o2.out && o2.in);
ok('written: the inner keeps its drawing, the outer loses its', (function (w) { return (w.match(/shape="ellipse"/g) || []).length === 1 && /id="in"[^>]*>\s*<extension>/.test(w); })(se.write(t2, g2, opt)));
var t3 = file(true, false), g3 = se.graphml(t3, g0, opt), o3 = ovals(g3);
ok('graphml() of a file changed elsewhere: the outer alone an oval', o3.out && !o3.in);
ok('and write(t, graphml(t, old base)) is t', se.write(t3, g3, opt) === t3);
var t4 = file(true, false, "'"), g4 = se.shape(se.graphml(t4, g0, opt), 'out', false, opt);
ok("a single-quoted shape='ellipse' read, and taken out by Rectangle", ovals(se.graphml(t4, g0, opt)).out && !/shape=/.test(se.write(t4, g4, opt)));
console.log(bad ? bad + ' wrong' : 'all ok'); process.exit(bad ? 1 : 0);
