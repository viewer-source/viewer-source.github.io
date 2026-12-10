// A compartment's name on an SBGN-ML or GraphML map (yrender compName; sbgn_edit nameInk, namePlace): at each
// of its nine places its text stands half its font size in from the border line's inner edge, measured to the text
// (width by Helvetica's widths, top at the capitals, bottom at the last baseline), on the sides of its place; the
// editor's nameSpots give the box yrender draws; a file's label box is read as the place its middle's thirds give;
// yrender's and sbgn_edit's widths the same.
//   node tests/compartment-names.js
var fs = require('fs'), path = require('path'), here = path.join(__dirname, '..');
var yr = require(path.join(here, 'renderers/yrender/yrender.js')), sr = require(path.join(here, 'renderers/converter/sbgnml_read.js'));
var se = require(path.join(here, 'renderers/converter/sbgn_edit.js')), DP = require('@xmldom/xmldom').DOMParser;
var bad = 0, say = function (ok, what) { if (!ok) bad++; console.log((ok ? 'ok    ' : 'WRONG ') + what); };
var near = function (a, b) { return Math.abs(a - b) < 0.05; };
var arr = function (file, name) { var m = fs.readFileSync(path.join(here, file), 'utf8').match(new RegExp('var ' + name + ' = (\\[[^\\]]*\\])')); return m && m[1].replace(/\s+/g, ''); };
say(arr('renderers/yrender/yrender.js', 'NAME_W') && arr('renderers/yrender/yrender.js', 'NAME_W') === arr('renderers/converter/sbgn_edit.js', 'NAME_W'), 'NAME_W the same in yrender and sbgn_edit');
var W = eval(arr('renderers/yrender/yrender.js', 'NAME_W') || '[]');
var tw = function (s, z) { var t = 0; for (var ch of s) { var c = ch.codePointAt(0); t += c >= 32 && c < 127 ? W[c - 32] : 556; } return t * z / 1000; };
var file = function (glyphs) { return '<?xml version="1.0" encoding="UTF-8"?><sbgn xmlns="http://sbgn.org/libsbgn/0.3"><map language="process description">' + glyphs + '</map></sbgn>'; };
// the name's text as drawn: [left, top (capitals), right, baseline]
function drawn(g, name) {
  var s = yr.render(g, { DOMParser: DP }).svg, m = s.match(new RegExp('<text x="([-\\d.]+)" y="([-\\d.]+)" text-anchor="(\\w+)"[^>]*font-size="([\\d.]+)"[^>]*>' + name + '</text>'));
  if (!m) return null;
  var x = +m[1], by = +m[2], z = +m[4], w = tw(name, z), L = m[3] === 'middle' ? x - w / 2 : m[3] === 'start' ? x : x - w;
  return [L, by - 0.716 * z, L + w, by, z];
}
// a 400 by 200 compartment, border 4, name size 14 (pad 7, so 9 from the box's edge)
var BOX = [0, 0, 400, 200], g0 = sr.graphml(file('<glyph class="compartment" id="c"><label text="cytosol"/><bbox x="0" y="0" w="400" h="200"/></glyph>' +
  '<glyph class="macromolecule" id="p" compartmentRef="c"><label text="RAF"/><bbox x="170" y="80" w="60" h="40"/></glyph>'), { DOMParser: DP }).text;
g0 = g0.replace(/(<y:GroupNode>[\s\S]*?<y:BorderStyle [^>]*width=")[^"]*"/, '$14.0"');
var E = 4 / 2 + 7;
se.NAME_PLACES.forEach(function (q) {
  var O = { DOMParser: DP }, g = se.nameAt(g0, 'c', q, O), d = drawn(g, 'cytosol'), sp = se.nameSpots(g, 'c', O);
  if (!d) { say(false, q + ': name drawn'); return; }
  var gaps = { l: d[0] - BOX[0], r: BOX[0] + BOX[2] - d[2], t: d[1] - BOX[1], b: BOX[1] + BOX[3] - d[3] };
  var want = { l: q.slice(-1) === 'l', r: q.slice(-1) === 'r', t: q[0] === 't', b: q[0] === 'b' };
  var ok = Object.keys(want).every(function (k) { return !want[k] || near(gaps[k], E); });
  ok = ok && (q.slice(-1) === 'l' || q.slice(-1) === 'r' || near(gaps.l, gaps.r)) && (q[0] === 't' || q[0] === 'b' || near(gaps.t, gaps.b + 0));
  say(ok, q + ': text ' + E + ' in from the box on its sides (left ' + gaps.l.toFixed(2) + ', right ' + gaps.r.toFixed(2) + ', top ' + gaps.t.toFixed(2) + ', baseline ' + gaps.b.toFixed(2) + ')');
  say(sp && sp.now === q && near(sp.at[0], d[0]) && near(sp.at[1], d[1]), q + ': nameSpots at the drawn text');
});
// a file's label box read as a place: the third its middle stands in on each axis
[['tl', 10, 10], ['r', 330, 92], ['c', 170, 92], ['b', 170, 175], ['l', 10, 92]].forEach(function (c) {
  var g = sr.graphml(file('<glyph class="compartment" id="c"><label text="cytosol"><bbox x="' + c[1] + '" y="' + c[2] + '" w="50" h="16"/></label><bbox x="0" y="0" w="400" h="200"/></glyph>'), { DOMParser: DP }).text;
  var p = (g.match(/modelPosition="([a-z]+)"[^>]*>cytosol</) || [])[1];
  say(p === c[0], 'label box at ' + c[1] + ', ' + c[2] + ' read as ' + c[0] + ' (' + p + ')');
});
// the same rule on a yEd GraphML map: a group's internal name, its distance from the file ignored
var y = g0.replace(/modelPosition="t"/, 'modelPosition="tr"').replace(/borderDistance="[^"]*"/, 'borderDistance="40.0"'), d = drawn(y, 'cytosol');
say(d && near(400 - d[2], E) && near(d[1], E), 'a yEd group name at tr: ' + E + ' from the right and the top, its border distance of 40 not used');
process.exit(bad ? 1 : 0);
