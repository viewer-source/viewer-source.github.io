// A circle drawn exact (notes/make-a-circle/arcs.md; yrender rings): a loop of two processes and two simple chemicals on a
// circle of radius 96 (the smallest for a process of side 20), its lines laid along it (sbgn_edit circle), drawn by yrender:
//   1. with the circle given (opt.circles), every point of its four lines lies on the circle (within 0.05), whatever
//      points the file holds; the lines still stop at the molecules' outlines and leave from the antenna tips;
//   2. each process's two antennas bent along the circle: every point on it, one end at the tip, the other on the
//      square's side;
//   3. the same drawing from the GraphML's own property Circles (a GraphML map, and the GraphML sbgn_edit.graphml makes of
//      an SBGN-ML file holding the circle); a file with no circle gets no property;
//   4. without the circle: the lines drawn through the file's points as before (off the circle by more than 0.1 somewhere),
//      the antennas straight;
//   5. a member moved 5 off the circle: its two lines and nothing else drawn as before;
//   6. ringLine (the editor's hit line) gives the same points as the drawing's arcs;
//   7. no arc for a line from a member to itself, nor for one with a bend point past an end.
//   node tests/circle-arcs.js
var path = require('path'), here = path.join(__dirname, '..');
var se = require(path.join(here, 'renderers/converter/sbgn_edit.js')), sr = require(path.join(here, 'renderers/converter/sbgnml_read.js'));
var yr = require(path.join(here, 'renderers/yrender/yrender.js'));
var DP = require('@xmldom/xmldom').DOMParser, opt = { DOMParser: DP };
var fails = 0, ok = function (what, c) { console.log((c ? 'ok   ' : 'FAIL ') + what); if (!c) fails++; };
var R = 96, CX = 300, CY = 300, S = 20, A = 10, H = S / 2 + A, D = Math.sqrt(R * R - H * H);
var CIR = [{ id: 'circle1', x: CX, y: CY, r: R, m: ['m1', 'p1', 'm2', 'p2'] }];
// top process p1 (tips on the circle), right molecule m1, bottom process p2, left molecule m2; the flow clockwise
function map(withCircle, dx) {
  var mol = function (id, x, y) { return '<glyph id="' + id + '" class="simple chemical"><label text="' + id + '"/><bbox x="' + (x - 15) + '" y="' + (y - 15) + '" w="30" h="30"/></glyph>\n'; };
  var proc = function (id, y, k) { return '<glyph id="' + id + '" class="process"><bbox x="' + (CX - S / 2) + '" y="' + (y - S / 2) + '" w="' + S + '" h="' + S + '"/>' +
    '<port id="' + id + '.1" x="' + (CX - k * H) + '" y="' + y + '"/><port id="' + id + '.2" x="' + (CX + k * H) + '" y="' + y + '"/></glyph>\n'; };
  var arc = function (id, cls, s, t, a, b) { return '<arc id="' + id + '" class="' + cls + '" source="' + s + '" target="' + t + '"><start x="' + a[0] + '" y="' + a[1] + '"/><end x="' + b[0] + '" y="' + b[1] + '"/></arc>\n'; };
  var m1 = [CX + R + (dx || 0), CY], m2 = [CX - R, CY];
  var body = proc('p1', CY - D, 1) + mol('m1', m1[0], m1[1]) + proc('p2', CY + D, -1) + mol('m2', m2[0], m2[1]) +
    arc('a1', 'consumption', 'm2', 'p1.1', m2, [CX - H, CY - D]) + arc('a2', 'production', 'p1.2', 'm1', [CX + H, CY - D], m1) +
    arc('a3', 'consumption', 'm1', 'p2.1', m1, [CX + H, CY + D]) + arc('a4', 'production', 'p2.2', 'm2', [CX - H, CY + D], m2);
  var ext = withCircle ? '<extension><drawing xmlns="https://viewer-source.github.io/ns/drawing"><circle id="circle1" cx="' + CX + '" cy="' + CY + '" r="' + R + '" members="m1 p1 m2 p2"/></drawing></extension>\n' : '';
  return '<?xml version="1.0" encoding="UTF-8"?>\n<sbgn xmlns="http://sbgn.org/libsbgn/0.3">\n<map id="loop" language="process description">\n' + ext + body + '</map>\n</sbgn>\n';
}
var LINES = ['a1', 'a2', 'a3', 'a4'];
function laid(t) { var g = sr.graphml(t, opt).text; return se.circle(g, LINES, { C: [CX, CY, R], DOMParser: DP }) || g; }
function groups(svg, attr) {   // id -> every point of its paths (M and L only, as yrender writes lines and sticks)
  var out = {}, re = new RegExp('<g ' + attr + '="([^"]*)"[^>]*>([\\s\\S]*?)</g>', 'g'), m;
  while ((m = re.exec(svg))) {
    var paths = [], pr = /<path d="([^"]*)"[^>]*fill="none"/g, q;
    while ((q = pr.exec(m[2]))) paths.push(q[1].split(/(?=[ML])/).map(function (s) { var v = s.trim().slice(1).trim().split(/\s+/).map(Number); return v.length === 2 && v.every(isFinite) ? v : null; }).filter(Boolean));
    out[m[1]] = paths;
  }
  return out;
}
var off = function (p) { return Math.abs(Math.hypot(p[0] - CX, p[1] - CY) - R); };
var maxOff = function (P) { return Math.max.apply(null, P.map(off)); };
var draw = function (g, circles) { return yr.render(g, { groups: true, sbgn: true, DOMParser: DP, circles: circles }); };
var g = laid(map(false));
var r1 = draw(g, CIR), E1 = groups(r1.svg, 'data-e'), N1 = groups(r1.svg, 'data-n');
var un = function (P) { return P; };   // the drawing is in the map's own units (its viewBox starts at the map's corner less the margin)
ok('0. drawn with no error (' + r1.errors.length + '), four lines and two processes found', !r1.errors.length && LINES.every(function (k) { return E1[k] && E1[k][0]; }) && N1.p1 && N1.p2);
var lineOffs = LINES.map(function (k) { return maxOff(un(E1[k][0])); });
ok('1. every point of the four lines on the circle (largest off ' + Math.max.apply(null, lineOffs).toFixed(4) + ')', lineOffs.every(function (v) { return v < 0.05; }));
var ends = LINES.map(function (k) { var P = un(E1[k][0]); return [P[0], P[P.length - 1]]; });
ok('1. the lines leave from the tips and stop short of the molecules (a1 ends ' + ends[0][1].map(function (v) { return v.toFixed(1); }) + ')',
  Math.hypot(ends[1][0][0] - (CX + H), ends[1][0][1] - (CY - D)) < 0.05 && Math.hypot(ends[0][0][0] - (CX - R), ends[0][0][1] - CY) > 10);
var sticks = ['p1', 'p2'].map(function (id) { return un(N1[id][0]); });
ok('2. each process\'s antennas: every point on the circle (largest off ' + Math.max.apply(null, sticks.map(maxOff)).toFixed(4) + '), more than two points each',
  sticks.every(function (P) { return maxOff(P) < 0.05 && P.length > 4; }));
var sq = function (P, y) {   // the stick's two ends: one at a tip, one on the square's left or right side
  var a = P[0], b = P[P.length - 1], tipA = Math.abs(Math.abs(a[0] - CX) - H) < 0.05, tip = tipA ? a : b, side = tipA ? b : a;
  return Math.abs(Math.abs(tip[0] - CX) - H) < 0.05 && Math.abs(Math.abs(side[0] - CX) - S / 2) < 0.05 && Math.abs(side[1] - y) < S / 2;
};
var d1 = N1.p1[0].length ? (function () { var P = un(N1.p1[0]), cut = []; var s = 0; for (var i = 1; i < P.length; i++) if (Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]) > 5) cut.push(i); return cut.length === 1 ? [P.slice(0, cut[0]), P.slice(cut[0])] : null; })() : null;
ok('2. p1\'s two antennas: each from a tip to the square\'s side', !!d1 && d1.every(function (P) { return sq(P, CY - D); }));
// 3. the same from the GraphML's property, and from sbgn_edit.graphml of a file holding the circle
var r3 = draw(se.setGraphmlCircles(g, CIR, opt));
ok('3. the GraphML\'s own property Circles: the same drawing', r3.svg === r1.svg);
var gs = se.graphml(map(true), sr.graphml(map(true), opt).text, opt), gn = se.graphml(map(false), sr.graphml(map(false), opt).text, opt);
ok('3. sbgn_edit.graphml: the file\'s circle as the GraphML\'s property, none for a file with none', JSON.stringify(se.graphmlCircles(gs, opt)) === JSON.stringify(CIR) && gn.indexOf('"Circles"') < 0);
// 4. without the circle
var r4 = draw(g, []), E4 = groups(r4.svg, 'data-e'), N4 = groups(r4.svg, 'data-n');
ok('4. without the circle: the lines through the file\'s points (off the circle by ' + Math.max.apply(null, LINES.map(function (k) { return maxOff(un(E4[k][0])); })).toFixed(2) + '), the antennas straight (' + N4.p1[0].length + ' points)',
  LINES.some(function (k) { return maxOff(un(E4[k][0])) > 0.1; }) && N4.p1[0].length === 4);
ok('4. the drawing with no circle given is the one with none in the file', draw(g).svg === r4.svg);
// 5. a member moved off
var g5 = laid(map(false)).replace(/(<node id="m1"[\s\S]*?<y:Geometry[^>]*?x=")([-\d.]+)/, function (m, a, x) { return a + (Number(x) + 5); });
var r5 = draw(g5, CIR), E5 = groups(r5.svg, 'data-e'), r5n = draw(g5, []), E5n = groups(r5n.svg, 'data-e');
ok('5. m1 moved 5 off: its two lines as without the circle, the other two arcs',
  ['a2', 'a3'].every(function (k) { return JSON.stringify(E5[k]) === JSON.stringify(E5n[k]); }) && ['a1', 'a4'].every(function (k) { return maxOff(un(E5[k][0])) < 0.05; }));
// 6. ringLine
var P6 = [[CX + H, CY - D], [CX + R / Math.cos(Math.PI / 24) * Math.cos(-Math.PI / 4), CY + R / Math.cos(Math.PI / 24) * Math.sin(-Math.PI / 4)], [CX + R, CY]];
var L6 = yr.ringLine(CIR, 'p1', 'm1', P6);
ok('6. ringLine: points on the circle from the tip to the molecule\'s centre, none for nodes not both members', !!L6 && maxOff(L6) < 1e-6 && Math.hypot(L6[L6.length - 1][0] - CX - R, L6[L6.length - 1][1] - CY) < 1e-6 && yr.ringLine(CIR, 'p1', 'x', P6) === null);
// 7. a line from a member to itself, a bend point past an end
var at = function (deg, k) { var a = deg * Math.PI / 180; return [CX + R * (k || 1) * Math.cos(a), CY + R * (k || 1) * Math.sin(a)]; };
ok('7. a line from a member to itself: no arc', yr.ringLine(CIR, 'm1', 'm1', [[CX + R, CY], [CX + R + 2, CY - 28], [CX + R + 2, CY + 28], [CX + R, CY]]) === null);
var tip = [CX + H, CY - D], ta = Math.atan2(tip[1] - CY, tip[0] - CX) * 180 / Math.PI;
ok('7. a bend point past the line\'s end: no arc the long way round, drawn as the file has it', yr.ringLine(CIR, 'p1', 'm1', [tip, at(ta / 2, 1.02), at(8, 1.02), [CX + R, CY]]) === null);
ok('7. its bend points in order between the ends: the arc', !!yr.ringLine(CIR, 'p1', 'm1', [tip, at(ta * 2 / 3, 1.02), at(ta / 3, 1.02), [CX + R, CY]]));
console.log(fails ? fails + ' failed' : 'all ok');
process.exit(fails ? 1 : 0);
