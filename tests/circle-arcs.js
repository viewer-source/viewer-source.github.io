// A circle drawn exact (notes/make-a-circle/arcs.md; yrender rings): a loop of two processes and two simple chemicals on a
// circle of radius 96 (the smallest for a process of side 20 until 13 Dec, now 48), its lines laid along it (sbgn_edit circle), drawn by yrender:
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
//   7. no arc for a line from a member to itself, nor for one with a bend point past an end;
//   8. a process at any angle (notes/make-a-circle/angle.md): p1 at 60 degrees before the top, its tips on the circle along
//      the tangent: its square turned with the circle (by the tangent's angle less a quarter turn, 30 degrees), its
//      antennas bent along it within 0.05, the level process p2 not turned; ringLine still the arcs;
//  10. a logic gate on the circle, its lines' ends on the circle on a slant (as Make a circle writes a molecule's):
//      never turned (only processes are), its antennas from its level tips as before;
//   9. graphmlCirclesCheck keeps that circle (a process's tips read along its turn); a turned process's tips moved 3
//      off: dropped.
//  11. the side middles on the rail (notes/make-a-circle/sides.md): each process's centre at sqrt(R^2 - 10^2), its ports
//      10 of arc past the side middles: its antennas bent along the circle from the tip to the side middle (within
//      0.05), not turned; both opening checks keep the circle (SBGN-ML and GraphML), also with p1 turned at -150 degrees
//      (rotated 30); a line leaving p1's tip away from the circle: that antenna straight, from the side middle to the tip;
//      p1's out port on its axis (a straight antenna's, 10 past its side): drawn straight along the axis, the other
//      still bent; at -150 degrees with one tip on the circle and one on the axis, still turned 30 and kept on opening.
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
// 8. a process at any angle: p1 at -150 degrees (60 before the top), turned with the tangent there
var PHI = -150 * Math.PI / 180, PC = [CX + D * Math.cos(PHI), CY + D * Math.sin(PHI)], PT = [-Math.sin(PHI), Math.cos(PHI)];
var tipIn = [PC[0] - H * PT[0], PC[1] - H * PT[1]], tipOut = [PC[0] + H * PT[0], PC[1] + H * PT[1]];
function turned(dTip) {   // the map of 1 to 7 with p1 at PHI, its ports at the tips along the tangent (moved dTip off the circle)
  var t = map(false), f = function (v) { return v.toFixed(4); }, k = 1 + (dTip || 0) / R;
  var ti = [CX + (tipIn[0] - CX) * k, CY + (tipIn[1] - CY) * k], to = [CX + (tipOut[0] - CX) * k, CY + (tipOut[1] - CY) * k];
  t = t.replace(/<glyph id="p1"[\s\S]*?<\/glyph>/, '<glyph id="p1" class="process"><bbox x="' + f(PC[0] - S / 2) + '" y="' + f(PC[1] - S / 2) + '" w="' + S + '" h="' + S + '"/>' +
    '<port id="p1.1" x="' + f(ti[0]) + '" y="' + f(ti[1]) + '"/><port id="p1.2" x="' + f(to[0]) + '" y="' + f(to[1]) + '"/></glyph>');
  t = t.replace(/(<arc id="a1"[\s\S]*?<end x=")[^"]*(" y=")[^"]*/, function (m, a, b) { return a + f(ti[0]) + b + f(ti[1]); });
  return t.replace(/(<arc id="a2"[\s\S]*?<start x=")[^"]*(" y=")[^"]*/, function (m, a, b) { return a + f(to[0]) + b + f(to[1]); });
}
var g8 = laid(turned()), r8 = draw(g8, CIR), N8 = groups(r8.svg, 'data-n'), E8 = groups(r8.svg, 'data-e');
var rot = function (svg, id) { var m = new RegExp('<g data-n="' + id + '"[^>]*>[\\s\\S]*?<g transform="rotate\\(([-\\d.]+) ').exec(svg); return m ? +m[1] : null; };
var a8 = rot(r8.svg, 'p1');
ok('8. p1 at any angle: its square turned with the circle (' + a8 + ' degrees, 30 expected)', a8 !== null && Math.abs(a8 - 30) < 0.01);
ok('8. its antennas bent along the circle (largest off ' + maxOff(N8.p1[0]).toFixed(4) + '), more than two points', !r8.errors.length && maxOff(N8.p1[0]) < 0.05 && N8.p1[0].length > 4);
ok('8. p2, level at the bottom, not turned', rot(r8.svg, 'p2') === null);
ok('8. its two lines still arcs of the circle', ['a1', 'a2'].every(function (k) { return E8[k] && maxOff(E8[k][0]) < 0.05; }));
ok('8. the same map with no circle: p1 drawn level', rot(draw(g8, []).svg, 'p1') === null);
// 8. a process 40 wide and 20 high at exactly 45 degrees: turned so its width runs along the circle (as the editor's along)
var w45 = turned().replace(/<glyph id="p1"[\s\S]*?<\/glyph>/, function () {
  var P = 135 * Math.PI / 180, h = 20 + A, d = Math.sqrt(R * R - h * h), c = [CX + d * Math.cos(P), CY + d * Math.sin(P)], T = [-Math.sin(P), Math.cos(P)], f = function (v) { return v.toFixed(4); };
  return '<glyph id="p1" class="process"><bbox x="' + f(c[0] - 20) + '" y="' + f(c[1] - 10) + '" w="40" h="20"/><port id="p1.1" x="' + f(c[0] - h * T[0]) + '" y="' + f(c[1] - h * T[1]) + '"/><port id="p1.2" x="' + f(c[0] + h * T[0]) + '" y="' + f(c[1] + h * T[1]) + '"/></glyph>'; });
var a45 = rot(draw(laid(w45), CIR).svg, 'p1');
ok('8. a 40 by 20 process at 45 degrees: its width along the circle (turned ' + a45 + ', 45 expected: the tips run up to the left)', a45 !== null && Math.abs(a45 - 45) < 0.01);
// 9. the opening check
var c9 = se.setGraphmlCircles(g8, CIR, opt);
ok('9. graphmlCirclesCheck keeps a circle holding a turned process', se.graphmlCirclesCheck(c9, null, opt) === c9);
var c9off = se.setGraphmlCircles(laid(turned(3)), CIR, opt);
ok('9. its tips 3 off the circle, its centre on its rail: kept, turned back on opening (book/file-form.md)', se.graphmlCircles(se.graphmlCirclesCheck(c9off, null, opt), opt).length === 1);
// 10. a logic gate member
var gt = map(false).replace('<glyph id="p2" class="process">', '<glyph id="p2" class="and">');
var on8 = function (dgr) { var a = dgr * Math.PI / 180; return [(CX + R * Math.cos(a)).toFixed(4), (CY + R * Math.sin(a)).toFixed(4)]; }, gA = on8(84), gB = on8(96);
gt = gt.replace(/(<arc id="a3"[\s\S]*?<end x=")[^"]*(" y=")[^"]*/, function (m, a, b) { return a + gA[0] + b + gA[1]; }).replace(/(<arc id="a4"[\s\S]*?<start x=")[^"]*(" y=")[^"]*/, function (m, a, b) { return a + gB[0] + b + gB[1]; });
var gc = [CX, CY + D], gg = sr.graphml(gt, opt).text;   // the ends written at the gate on a slant, as the editor writes a member molecule's (circles.js molEnds)
gg = gg.replace(/(<edge id="a3"[\s\S]*?<y:Path [^>]*?tx=")[^"]*(" ty=")[^"]*/, function (m, a, b) { return a + (gA[0] - gc[0]).toFixed(4) + b + (gA[1] - gc[1]).toFixed(4); })
  .replace(/(<edge id="a4"[\s\S]*?<y:Path [^>]*?sx=")[^"]*(" sy=")[^"]*/, function (m, a, b) { return a + (gB[0] - gc[0]).toFixed(4) + b + (gB[1] - gc[1]).toFixed(4); });
var gN = groups(draw(gg, CIR).svg, 'data-n').p2[0], gE = [gN[0], gN[gN.length - 1]];
ok('10. (its ends written on a slant)', /<edge id="a3"[\s\S]*?<y:Path [^>]*?tx="10\.0/.test(gg));
ok('10. a logic gate on the circle not turned, its antennas from the level tips its file does not give (' + JSON.stringify(gE) + ')', rot(draw(gg, CIR).svg, 'p2') === null && Math.abs(gE[0][1] - gE[1][1]) < 1e-6 && Math.abs(Math.abs(gE[0][0] - gE[1][0]) - 2 * H) < 1e-6);
// 11. side middles on the rail
var DM = Math.sqrt(R * R - (S / 2) * (S / 2)), BE = Math.asin(S / 2 / R) + A / R;
function sides(phiDeg, far) {   // the map of 1 to 7 in the new form, p1 at phiDeg (-90: the top); far: m1 moved 60 out, a2 left straight
  var f = function (v) { return v.toFixed(4); }, t = map(true, far ? 60 : 0);
  var put = function (t, id, ph, k, ai, ao) {
    var c = [CX + DM * Math.cos(ph), CY + DM * Math.sin(ph)], pi = [CX + R * Math.cos(ph - k * BE), CY + R * Math.sin(ph - k * BE)], po = [CX + R * Math.cos(ph + k * BE), CY + R * Math.sin(ph + k * BE)];
    t = t.replace(new RegExp('<glyph id="' + id + '"[\\s\\S]*?</glyph>'), '<glyph id="' + id + '" class="process"><bbox x="' + f(c[0] - S / 2) + '" y="' + f(c[1] - S / 2) + '" w="' + S + '" h="' + S + '"/>' +
      '<port id="' + id + '.1" x="' + f(pi[0]) + '" y="' + f(pi[1]) + '"/><port id="' + id + '.2" x="' + f(po[0]) + '" y="' + f(po[1]) + '"/></glyph>');
    t = t.replace(new RegExp('(<arc id="' + ai + '"[\\s\\S]*?<end x=")[^"]*(" y=")[^"]*'), function (m, a, b) { return a + f(pi[0]) + b + f(pi[1]); });
    return { t: t.replace(new RegExp('(<arc id="' + ao + '"[\\s\\S]*?<start x=")[^"]*(" y=")[^"]*'), function (m, a, b) { return a + f(po[0]) + b + f(po[1]); }), c: c, pi: pi, po: po };
  };
  var q1 = put(t, 'p1', phiDeg * Math.PI / 180, 1, 'a1', 'a2'), q2 = put(q1.t, 'p2', Math.PI / 2, 1, 'a3', 'a4');
  return { t: q2.t, p1: q1 };
}
var s11 = sides(-90), g11 = laid(s11.t.replace(/<extension>[\s\S]*?<\/extension>\n/, '')), r11 = draw(g11, CIR), N11 = groups(r11.svg, 'data-n'), E11 = groups(r11.svg, 'data-e');
var split = function (P) { var cut = []; for (var i = 1; i < P.length; i++) if (Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]) > 5) cut.push(i); return cut.length === 1 ? [P.slice(0, cut[0]), P.slice(cut[0])] : null; };
var endsAt = function (P, a, b) { var u = P[0], v = P[P.length - 1], d = function (p, q) { return Math.hypot(p[0] - q[0], p[1] - q[1]); }; return Math.min(Math.max(d(u, a), d(v, b)), Math.max(d(u, b), d(v, a))); };
var sm1 = [[CX - S / 2, CY - DM], [CX + S / 2, CY - DM]], st11 = split(N11.p1[0] || []);
ok('11. p1\'s antennas bent along the circle (largest off ' + maxOff(N11.p1[0]).toFixed(4) + '), each from a tip to its side middle',
  !r11.errors.length && maxOff(N11.p1[0]) < 0.05 && !!st11 && endsAt(st11[0], s11.p1.pi, sm1[0]) < 0.05 && endsAt(st11[1], s11.p1.po, sm1[1]) < 0.05);
ok('11. p1 and p2 not turned (both tips pulled inward alike)', rot(r11.svg, 'p1') === null && rot(r11.svg, 'p2') === null);
ok('11. the four lines arcs of the circle', LINES.every(function (k) { return E11[k] && maxOff(E11[k][0]) < 0.05; }));
var bare = function (t) { return t.replace(/<arc [\s\S]*?<\/arc>\n/g, ''); };   // the members alone: the file's lines here are not laid along the circle
ok('11. the SBGN-ML opening check keeps the circle', se.circlesOf(se.circlesCheck(bare(s11.t), null, opt), opt).length === 1);
var c11 = se.setGraphmlCircles(g11, CIR, opt);
ok('11. graphmlCirclesCheck keeps it', se.graphmlCirclesCheck(c11, null, opt) === c11);
var s11t = sides(-150), g11t = laid(s11t.t.replace(/<extension>[\s\S]*?<\/extension>\n/, '')), r11t = draw(g11t, CIR), a11 = rot(r11t.svg, 'p1');
ok('11. p1 turned at -150 degrees: rotated ' + a11 + ' (30 expected), antennas on the circle', a11 !== null && Math.abs(a11 - 30) < 0.01 && maxOff(groups(r11t.svg, 'data-n').p1[0]) < 0.05);
var c11t = se.setGraphmlCircles(g11t, CIR, opt);
ok('11. both opening checks keep the turned one', se.graphmlCirclesCheck(c11t, null, opt) === c11t && se.circlesOf(se.circlesCheck(bare(s11t.t), null, opt), opt).length === 1);
var s11f = sides(-90, true), r11f = draw(sr.graphml(s11f.t.replace(/<extension>[\s\S]*?<\/extension>\n/, ''), opt).text, CIR);
var P11 = groups(r11f.svg, 'data-n').p1[0] || [];   // both antennas straight (the file's lines not laid): tip, side middle, side middle, tip
ok('11. lines leaving p1 away from the circle: its antennas straight, each from its side middle to its tip (' + P11.length + ' points)', P11.length === 4 && endsAt(P11.slice(0, 2), s11f.p1.pi, sm1[0]) < 0.05 && endsAt(P11.slice(2), s11f.p1.po, sm1[1]) < 0.05);
function axisOut(phiDeg, home) {   // sides() with p1's out port moved to its axis tip (a2 left straight to m1 moved out; home: m1 left on the circle)
  var q = sides(phiDeg, !home), ph = phiDeg * Math.PI / 180, T = [-Math.sin(ph), Math.cos(ph)], f = function (v) { return v.toFixed(4); };
  var ax = [q.p1.c[0] + (S / 2 + A) * T[0], q.p1.c[1] + (S / 2 + A) * T[1]];
  var t = q.t.replace(/(<port id="p1\.2" x=")[^"]*(" y=")[^"]*/, function (m, a, b) { return a + f(ax[0]) + b + f(ax[1]); }).replace(/(<arc id="a2"[\s\S]*?<start x=")[^"]*(" y=")[^"]*/, function (m, a, b) { return a + f(ax[0]) + b + f(ax[1]); });
  return { t: t, ax: ax, p1: q.p1 };
}
var x11 = axisOut(-90), gx = laid(x11.t.replace(/<extension>[\s\S]*?<\/extension>\n/, '')), rx = draw(gx, CIR), PX = groups(rx.svg, 'data-n').p1[0] || [];
var straightR = (function () { for (var i = 1; i < PX.length; i++) if (Math.hypot(PX[i][0] - sm1[1][0], PX[i][1] - sm1[1][1]) < 0.05 && (Math.hypot(PX[i - 1][0] - x11.ax[0], PX[i - 1][1] - x11.ax[1]) < 0.05 || (PX[i + 1] && Math.hypot(PX[i + 1][0] - x11.ax[0], PX[i + 1][1] - x11.ax[1]) < 0.05))) return true; return false; })();
ok('11. p1\'s out tip on its axis: that antenna straight along the axis from the side middle, p1 not turned', straightR && rot(rx.svg, 'p1') === null && Math.abs(x11.ax[1] - sm1[1][1]) < 1e-6);
ok('11. its other antenna still bent along the circle to the side middle', PX.filter(function (p) { return off(p) < 0.05; }).length > 4);
var x11t = axisOut(-150), gxt = laid(x11t.t.replace(/<extension>[\s\S]*?<\/extension>\n/, '')), axt = rot(draw(gxt, CIR).svg, 'p1');
ok('11. at -150 degrees, one tip on the circle and one on the axis: turned ' + axt + ' (30 expected)', axt !== null && Math.abs(axt - 30) < 0.01);
var x11h = axisOut(-150, true), cxt = se.setGraphmlCircles(laid(x11h.t.replace(/<extension>[\s\S]*?<\/extension>\n/, '')), CIR, opt);
ok('11. both opening checks keep it (m1 on the circle)', se.graphmlCirclesCheck(cxt, null, opt) === cxt && se.circlesOf(se.circlesCheck(bare(x11h.t), null, opt), opt).length === 1);
console.log(fails ? fails + ' failed' : 'all ok');
process.exit(fails ? 1 : 0);
