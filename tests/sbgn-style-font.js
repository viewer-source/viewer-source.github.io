// Every render style the SBGN-ML writer makes carries its font size (found by the tutorials: a pasted
// PFKFB2 written with a style of its own and no font-size, so another tool drew its name at its own default, Newt's 11).
// Cases, each written by write() after the editor's steps, on a file whose glyphs have styles with font-size 14:
//   a glyph pasted (clipOut, clipIn, restyleAll with the copy's look, as sbcreate.js sbClipIn), the new glyph's style;
//   a glyph of the file with no style, given a fill (restyle); a gate with no style, given a fill (its letters' size);
//   a glyph made in the editor on a map whose only style of its look has no font-size (joins a style with one).
// Checks: every style naming a named glyph or a gate states font-size; no process or arc gets a style it had none of.
//   node tests/sbgn-style-font.js
var path = require('path'), here = path.join(__dirname, '..');
var se = require(path.join(here, 'renderers/converter/sbgn_edit.js')), XD = require('@xmldom/xmldom'), DP = XD.DOMParser, opt = { DOMParser: DP, XMLSerializer: XD.XMLSerializer };
var RB = require('./lib/readback.js');
var R = 'http://www.sbml.org/sbml/level3/version1/render/version1';
function file(styles, glyphs) {
  return '<?xml version="1.0" encoding="UTF-8"?>\n<sbgn xmlns="http://sbgn.org/libsbgn/0.3">\n  <map language="process description">\n    <extension>\n      <renderInformation xmlns="' + R + '" id="ri">\n' +
    '        <listOfColorDefinitions>\n          <colorDefinition id="c1" value="#000000"/>\n          <colorDefinition id="c2" value="#c2d4ed"/>\n        </listOfColorDefinitions>\n        <listOfStyles>' + styles +
    '\n        </listOfStyles>\n      </renderInformation>\n    </extension>' + glyphs + '\n  </map>\n</sbgn>\n';
}
function st(id, ids, font) { return '\n          <style id="' + id + '" idList="' + ids + '">\n            <g stroke="c1" fill="c2" stroke-width="1"' + (font ? ' font-size="14"' : '') + '/>\n          </style>'; }
function mm(id, label, x) { return '\n    <glyph class="macromolecule" id="' + id + '">\n      <label text="' + label + '"/>\n      <bbox x="' + x + '" y="10" w="80" h="40"/>\n    </glyph>'; }
var PROC = '\n    <glyph class="process" id="p1">\n      <bbox x="200" y="100" w="10" h="10"/>\n    </glyph>';
var GATE = '\n    <glyph class="and" id="a1">\n      <label text="AND"/>\n      <bbox x="300" y="100" w="30" h="30"/>\n    </glyph>';
var base = file(st('s1', 'g1 g2', true), mm('g1', 'PFKFB2', 10) + mm('g2', 'PRKACA', 120) + PROC + GATE + mm('g3', 'X', 400));
var bad = 0;
function styles(t) {   // [{ id, ids, font }] of the file's render styles
  var d = new DP().parseFromString(t, 'application/xml');
  return Array.prototype.map.call(d.getElementsByTagNameNS(R, 'style'), function (s) { var g = s.getElementsByTagNameNS(R, 'g')[0]; return { id: s.getAttribute('id'), ids: (s.getAttribute('idList') || '').split(/\s+/).filter(Boolean), font: g && g.getAttribute('font-size') }; });
}
function check(name, t, want, none) {   // want: the glyph ids every style naming them must give a font; none: ids no style may name
  var why = [], S = styles(t);
  want.forEach(function (id) { var on = S.filter(function (s) { return s.ids.indexOf(id) >= 0; }); if (!on.length) why.push(id + ' in no style'); on.forEach(function (s) { if (!s.font) why.push(id + "'s style " + s.id + ' has no font-size'); }); });
  (none || []).forEach(function (id) { if (S.some(function (s) { return s.ids.indexOf(id) >= 0; })) why.push(id + ' given a style it had none of'); });
  try { RB.graphml(t); } catch (e) { why.push('the reader refuses the file: ' + e.message); }
  if (why.length) { bad++; console.log('FAIL ' + name + ': ' + why.join('; ')); } else console.log('ok   ' + name);
}
// 1. a glyph pasted, as sbcreate.js sbClipIn does it
(function () {
  var g = RB.graphml(base), c = se.clipOut(base, ['g1'], opt), taken = {};
  RB.graphml(base).replace(/id="([^"]+)"/g, function (m, i) { taken[i] = 1; });
  var r = se.clipIn(base, c, { dx: 0, dy: 80, taken: function (q) { return !!taken[q]; } }, opt);
  var D = new DP().parseFromString(g, 'application/xml'), realizer = null;
  Array.prototype.forEach.call(D.getElementsByTagName('node'), function (n) { if (n.getAttribute('id') === 'g1') realizer = n.getElementsByTagName('y:ShapeNode')[0] || n.getElementsByTagName('y:GenericNode')[0]; });
  var lk = se.lookOf(realizer); delete lk.multimer;
  var M = {}; M[r.ids.g1] = lk;
  var g2 = se.restyleAll(se.graphml(r.text, g, opt), M, opt, {});
  var t2 = se.write(r.text, g2, opt);
  check('a glyph pasted', t2, ['g1', 'g2', r.ids.g1], ['p1']);
})();
// 2. a glyph of the file with no style, given a fill
(function () { var g = RB.graphml(base); var t2 = se.write(base, se.restyle(g, 'g3', { fill: '#FFCC00', line: null, width: 1 }, opt), opt); check('a glyph with no style, restyled', t2, ['g1', 'g2', 'g3'], ['p1']); })();
// 3. a gate with no style, given a fill
(function () { var g = RB.graphml(base); var t2 = se.write(base, se.restyle(g, 'a1', { fill: '#FFCC00', line: null, width: 1 }, opt), opt); check('a gate with no style, restyled', t2, ['a1'], ['p1']); })();
// 4. a glyph made on a map whose style of that look has no font-size
(function () {
  var t = file(st('s1', 'g1', false), mm('g1', 'A', 10) + PROC), g = RB.graphml(t);
  var d = se.defaults(t, opt, 'macromolecule');
  var t2 = se.write(t, se.add(g, { id: 'm1', cls: 'macromolecule', label: 'M', box: [10, 100, 80, 40], fill: '#C2D4ED', line: null, width: 1, font: d.font }, opt), opt);
  check('a glyph made beside a style with no font-size', t2, ['m1'], ['p1']);
})();
console.log(bad ? bad + ' failed' : 'all passed');
process.exit(bad ? 1 : 0);
