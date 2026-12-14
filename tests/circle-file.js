// The circle kept in the SBGN-ML file (book/make-a-circle-3.html, rules 2 to 4; book/circle-in-sbgnml.html, B and L3;
// sbgn_edit circlesOf, setCircles, circlesCheck, bendsOut with pathOut; sbgnml_read beziers):
//   1. a cycle of four simple chemicals on a circle of radius 150, its lines laid along it (sbgn_edit circle): each line
//      a Curve point every 15 degrees, written into the file as points on the circle with two control points each, no
//      curve mark; libsbgn's form (next and end with point children); every point on the curve within 0.01 % of the radius;
//   2. the file read back (sbgnml_read) gives the same curves; written again from it: the file unchanged byte for byte;
//   3. the lines made sharp: plain bend points, no control point left; made rounded: the rounded mark, no control point;
//   4. setCircles: the circle written once in the map's drawing extension beside a choice already there, read back by
//      circlesOf; written again unchanged; taken out: the file as before (a drawing element made for it goes with it);
//   5. circlesCheck: the circle kept as written; a member moved 3 off: let go (book/file-form.md); a line between neighbours 1.5 off:
//      kept, 6 off or written straight: kept too (the file form); a member deleted: its id left out, the circle kept; a modifier between members is not counted;
//   6. a file from another tool with its own cubic pieces (45 degrees, not written by this editor), opened and written with no change: kept
//      byte for byte.
//   8. two circles sharing m0 and m1 (forgiving.md C7, point 11): both member lists hold them, written and read back the
//      same; laid round, checked on opening: both kept unchanged, the line a0 between m0 and m1 the first circle's.
//   7. a process at 45 degrees with its tips along the tangent on the circle: kept when its own ports (in GraphML its
//      lines' ends) run along that turn, kept too when they are level (the file form, book/file-form.md; circlesCheck and graphmlCirclesCheck).
//   node tests/circle-file.js
var path = require('path'), here = path.join(__dirname, '..');
var se = require(path.join(here, 'renderers/converter/sbgn_edit.js')), sr = require(path.join(here, 'renderers/converter/sbgnml_read.js'));
var DP = require('@xmldom/xmldom').DOMParser, opt = { DOMParser: DP };
var conv = function (t) { return sr.graphml(t, opt).text; };
var fails = 0, ok = function (c, what) { console.log((c ? 'ok   ' : 'FAIL ') + what); if (!c) fails++; };
var R = 150, C = [300, 300], P = [], th = [Math.PI, -Math.PI / 2, 0, Math.PI / 2];   // left, top, right, bottom
th.forEach(function (a) { P.push([C[0] + R * Math.cos(a), C[1] + R * Math.sin(a)]); });
var glyph = function (i) { return '<glyph id="m' + i + '" class="simple chemical"><label text="M' + i + '"/><bbox x="' + (P[i][0] - 20) + '" y="' + (P[i][1] - 20) + '" w="40" h="40"/></glyph>\n'; };
var D = 0.2;   // each line leaves its molecule where the circle is 0.2 radians round from its centre, outside its box
var at = function (a) { return [C[0] + R * Math.cos(a), C[1] + R * Math.sin(a)]; };
var arcs = '';
for (var i = 0; i < 4; i++) { var j = (i + 1) % 4, s0 = at(th[i] + D), e0 = at(th[j] - D); arcs += '<arc id="a' + i + '" class="production" source="m' + i + '" target="m' + j + '"><start x="' + s0[0].toFixed(2) + '" y="' + s0[1].toFixed(2) + '"/><end x="' + e0[0].toFixed(2) + '" y="' + e0[1].toFixed(2) + '"/></arc>\n'; }
var MAP = '<?xml version="1.0" encoding="UTF-8"?>\n<sbgn xmlns="http://sbgn.org/libsbgn/0.3">\n  <map id="cycle" language="process description">\n    <extension>\n      <drawing xmlns="https://viewer-source.github.io/ns/drawing" association="on"/>\n    </extension>\n' +
  [0, 1, 2, 3].map(glyph).join('').replace(/^/gm, '    ').replace(/ +$/, '') + arcs.replace(/^/gm, '    ').replace(/ +$/, '') + '  </map>\n</sbgn>\n';
var ids = ['a0', 'a1', 'a2', 'a3'];

// 1
var g = conv(MAP), g2 = se.circle(g, ids, { C: [C[0], C[1], R], DOMParser: DP }), s2 = se.write(MAP, g2, opt);
ok(se.bendKinds(g2, opt).a0 === 'CCCCC', '1. a line of 90 degrees less 0.4 radians given five Curve points (' + se.bendKinds(g2, opt).a0 + ')');
var a0 = s2.match(/<arc id="a0"[\s\S]*?<\/arc>/)[0];
ok((a0.match(/<next /g) || []).length === 4 && (a0.match(/<point /g) || []).length === 10 && /<end [^>]*>\s*<point/.test(a0), '1. written as 4 points and the end, each with two control points');
ok(!/curve=/.test(s2) && (s2.match(/<drawing /g) || []).length === 1, '1. no curve mark; the map\'s drawing element alone');
var doc = new DP().parseFromString(s2, 'application/xml'), worst = 0;
Array.prototype.forEach.call(doc.getElementsByTagName('arc'), function (a) {
  var q = function (el) { return [parseFloat(el.getAttribute('x')), parseFloat(el.getAttribute('y'))]; }, kid = function (el, n) { return Array.prototype.filter.call(el.childNodes, function (c) { return c.localName === n; }); };
  var p0 = q(kid(a, 'start')[0]);
  kid(a, 'next').concat(kid(a, 'end')).forEach(function (st) {
    var c = kid(st, 'point').map(q), p1 = q(st);
    for (var s = 0; s <= 1; s += 0.05) { var v = 1 - s, x = v * v * v * p0[0] + 3 * v * v * s * c[0][0] + 3 * v * s * s * c[1][0] + s * s * s * p1[0], y = v * v * v * p0[1] + 3 * v * v * s * c[0][1] + 3 * v * s * s * c[1][1] + s * s * s * p1[1]; worst = Math.max(worst, Math.abs(Math.hypot(x - C[0], y - C[1]) - R)); }
    p0 = p1;
  });
});
ok(worst / R < 0.0001, '1. every point of the curve on the circle within ' + (worst / R * 100).toFixed(4) + ' % of the radius');
// 2
var back = conv(s2);
ok(ids.every(function (k) { return se.kindsOf(back, k, opt) === se.kindsOf(g2, k, opt); }), '2. read back as the same curves');
ok(se.write(s2, back, opt) === s2, '2. written again from what was read: nothing changes');
ok(se.write(s2, g2, opt) === s2, '2. written again from the editor\'s own curves: nothing changes');
// 3
var sh = se.write(s2, se.recurve(back, ids, 'S', opt), opt);
ok(!/<point /.test(sh) && !/curve=/.test(sh) && (sh.match(/<next /g) || []).length === 20, '3. made sharp: plain bend points, no control point (' + (sh.match(/<next /g) || []).length + ' points)');
var rd = se.write(s2, se.rebend(back, ids, true, opt), opt);
ok(!/<point /.test(rd) && (rd.match(/rounded="true"/g) || []).length === 4, '3. made rounded: the rounded mark, no control point');
// 4
var circ = { id: 'circle1', x: 300, y: 300, r: 150, m: ['m0', 'm1', 'm2', 'm3'] };
var s4 = se.setCircles(s2, [circ], opt);
ok(/<drawing xmlns="https:\/\/viewer-source.github.io\/ns\/drawing" association="on">\s*<circle id="circle1" cx="300" cy="300" r="150" members="m0 m1 m2 m3"\/>\s*<\/drawing>/.test(s4), '4. the circle in the map\'s drawing element, beside its choice');
ok(JSON.stringify(se.circlesOf(s4, opt)) === JSON.stringify([circ]), '4. read back by circlesOf');
ok(se.setCircles(s4, [circ], opt) === s4, '4. written again: unchanged');
ok(se.setCircles(s4, [], opt) === s2, '4. taken out: the file as before');
var bare = s2.replace(/\n\s*<extension>[\s\S]*?<\/extension>/, ''), s4b = se.setCircles(bare, [circ], opt);
ok(se.circlesOf(s4b, opt).length === 1 && se.setCircles(s4b, [], opt) === bare, '4. a file with no extension: made for the circle and taken out with it');
ok(se.write(s4, back, opt) === s4, '4. the editor\'s write keeps the circle');
// 5
ok(se.circlesCheck(s4, null, opt) === s4, '5. a circle that fits: kept as written');
var moved = s4.replace(/(<glyph id="m2"[\s\S]*?<bbox x=")([\d.]+)/, function (m0, a, x) { return a + (parseFloat(x) + 3); });
var kept5 = se.circlesOf(se.circlesCheck(moved, null, opt), opt);
ok(kept5.length === 1 && kept5[0].m.length === 3, '5. a member moved 3 off: let go, the circle kept with the other three (book/file-form.md, point 6)');
var a1pts = function (s, d) { return s.replace(/<arc id="a1"[\s\S]*?<\/arc>/, function (a) { return a.replace(/(<(?:next|point)\s[^>]*?x=")([-\d.]+)"/g, function (m, p, x) { return p + (+x + d) + '"'; }); }); };
ok(se.circlesOf(se.circlesCheck(a1pts(s4, 1.5), null, opt), opt).length === 1, '5. a line between neighbours 1.5 off (the morning form of processes with antennas): the circle kept');
ok(se.circlesOf(se.circlesCheck(a1pts(s4, 6), null, opt), opt).length === 1, '5. a line between neighbours 6 off, its members on the circle: kept (the file form, turned back on opening)');
var straight = s4.replace(/(<arc id="a1"[^>]*>\s*<start[^>]*\/>)[\s\S]*?(<end [^>]*?)\s*>[\s\S]*?<\/end>/, '$1$2/>');
ok(!/<arc id="a1"[\s\S]*?<point[\s\S]*?<\/arc>\s*<arc id="a2"/.test(straight) && se.circlesOf(se.circlesCheck(straight, null, opt), opt).length === 1, '5. a line between neighbours straight: kept (the file form)');
var gone = s4.replace(/\s*<glyph id="m3"[\s\S]*?<\/glyph>/, '').replace(/\s*<arc id="a[23]"[\s\S]*?<\/arc>/g, ''), cg = se.circlesOf(se.circlesCheck(gone, null, opt), opt);
ok(cg.length === 1 && cg[0].m.join() === 'm0,m1,m2', '5. a member deleted: its id left out, the circle kept (' + JSON.stringify(cg) + ')');
var mod = s4.replace('</map>', '  <arc id="x" class="modulation" source="m0" target="m2"><start x="170" y="300"/><end x="430" y="300"/></arc>\n  </map>');
ok(se.circlesOf(se.circlesCheck(mod, null, opt), opt).length === 1, '5. a line across the circle between members that are not neighbours: not counted');
// 6
var other = MAP.replace('<end x="' + at(th[1] - D)[0].toFixed(2) + '" y="' + at(th[1] - D)[1].toFixed(2) + '"/>', '<end x="' + at(th[1] - D)[0].toFixed(2) + '" y="' + at(th[1] - D)[1].toFixed(2) + '"><point x="180" y="200"/><point x="230" y="160"/></end>');
ok(other !== MAP && se.write(other, conv(other), opt) === other, '6. another tool\'s cubic piece, opened and written with no change: kept byte for byte');
// 7
// a process at 45 degrees whose square's tips along the tangent lie on the circle: kept on it only when its own ports
// run along that turn (the editor's onIt asks tilted the same way); with level ports it is not on it, the circle dropped
var tc = function (turned) {
  var phi = Math.PI / 4, T = [-Math.sin(phi), Math.cos(phi)], h = 10 + se.ANT, d = Math.sqrt(R * R - h * h), c = [C[0] + d * Math.cos(phi), C[1] + d * Math.sin(phi)];
  var u = turned ? [h * T[0], h * T[1]] : [h, 0], f = function (v) { return Number(v.toFixed(4)); };
  var q = function (id, a) { var p = at(a); return '<glyph id="' + id + '" class="simple chemical"><label text="' + id + '"/><bbox x="' + (p[0] - 20) + '" y="' + (p[1] - 20) + '" w="40" h="40"/></glyph>\n'; };
  return '<?xml version="1.0" encoding="UTF-8"?>\n<sbgn xmlns="http://sbgn.org/libsbgn/0.3">\n  <map id="turn" language="process description">\n    <extension>\n' +
    '      <drawing xmlns="https://viewer-source.github.io/ns/drawing"><circle id="circle1" cx="300" cy="300" r="150" members="q0 p q1"/></drawing>\n    </extension>\n' +
    q('q0', 0) + '<glyph id="p" class="process"><bbox x="' + f(c[0] - 10) + '" y="' + f(c[1] - 10) + '" w="20" h="20"/><port id="p.1" x="' + f(c[0] - u[0]) + '" y="' + f(c[1] - u[1]) + '"/><port id="p.2" x="' + f(c[0] + u[0]) + '" y="' + f(c[1] + u[1]) + '"/></glyph>\n' + q('q1', Math.PI / 2) +
    '<glyph id="s" class="simple chemical"><label text="S"/><bbox x="300" y="330" w="40" h="40"/></glyph>\n<glyph id="e" class="simple chemical"><label text="E"/><bbox x="340" y="280" w="40" h="40"/></glyph>\n' +
    '<arc id="c" class="consumption" source="s" target="p.1"><start x="340" y="350"/><end x="' + f(c[0] - u[0]) + '" y="' + f(c[1] - u[1]) + '"/></arc>\n' +
    '<arc id="o" class="production" source="p.2" target="e"><start x="' + f(c[0] + u[0]) + '" y="' + f(c[1] + u[1]) + '"/><end x="360" y="320"/></arc>\n  </map>\n</sbgn>\n';
};
ok(se.circlesOf(se.circlesCheck(tc(true), null, opt), opt).length === 1, '7. a process at 45 degrees, its ports along the turn: on its circle, kept');
ok(se.circlesOf(se.circlesCheck(tc(false), null, opt), opt).length === 1, '7. the same square with level ports: the file form, kept');
ok(se.graphmlCircles(se.graphmlCirclesCheck(se.circlesIn(tc(true), conv(tc(true)), opt), null, opt), opt).length === 1, '7. its GraphML, the ends along the turn: kept');
ok(se.graphmlCircles(se.graphmlCirclesCheck(se.circlesIn(tc(false), conv(tc(false)), opt), null, opt), opt).length === 1, '7. its GraphML, the ends level: kept');
// 8. two circles sharing m0 and m1 (notes/make-a-circle/forgiving.md, C7 and point 11): the first circle the cycle, the
// second through m0 and m1 with x and y outside it; the line a0 from m0 to m1 lies between two members of both and is the
// first circle's alone
var sharedMap = function () {
  var C2 = [150, 150], g2 = function (id, p) { return '<glyph id="' + id + '" class="simple chemical"><label text="' + id + '"/><bbox x="' + (p[0] - 20) + '" y="' + (p[1] - 20) + '" w="40" h="40"/></glyph>\n'; };
  var on2 = function (a) { return [C2[0] + R * Math.cos(a), C2[1] + R * Math.sin(a)]; }, X = on2(Math.PI), Yp = on2(-Math.PI / 2);
  var arc2 = function (id, s, t, a0, a1) { var p = on2(a0), q = on2(a1); return '<arc id="' + id + '" class="production" source="' + s + '" target="' + t + '"><start x="' + p[0].toFixed(2) + '" y="' + p[1].toFixed(2) + '"/><end x="' + q[0].toFixed(2) + '" y="' + q[1].toFixed(2) + '"/></arc>\n'; };
  var extra = g2('x', X) + g2('y', Yp) + arc2('b0', 'm1', 'y', -D, -Math.PI / 2 + D) + arc2('b1', 'y', 'x', -Math.PI / 2 - D, -Math.PI + D) + arc2('b2', 'x', 'm0', Math.PI - D, Math.PI / 2 + D);
  return MAP.replace('  </map>', extra + '  </map>');
};
var SH = [{ id: 'circle1', x: 300, y: 300, r: R, m: ['m0', 'm1', 'm2', 'm3'] }, { id: 'circle2', x: 150, y: 150, r: R, m: ['m0', 'm1', 'x', 'y'] }];
var onC = function (pts, c) { return pts.every(function (p) { return Math.abs(Math.hypot(p[0] - c.x, p[1] - c.y) - c.r) <= 1; }); };
var sm = sharedMap(), sg = conv(sm);
sg = se.circle(sg, ['a0', 'a1', 'a2', 'a3'], { C: [300, 300, R], DOMParser: DP }); sg = se.circle(sg, ['b0', 'b1', 'b2'], { C: [150, 150, R], DOMParser: DP });
var ss = se.setCircles(se.write(sm, sg, opt), SH, opt), sb = se.circlesOf(ss, opt);
ok(sb.length === 2 && sb[0].m.join() === 'm0 m1 m2 m3'.split(' ').join() && sb[1].m.join() === 'm0,m1,x,y', '8. two circles sharing m0 and m1: both member lists read back');
ok(se.setCircles(ss, sb, opt) === ss, '8. written again: unchanged');
ok(se.circlesCheck(ss, null, opt) === ss, '8. checked on opening: both kept unchanged');
var a0p = (function () { var d = new DP().parseFromString(ss, 'application/xml'), a = Array.prototype.filter.call(d.getElementsByTagName('arc'), function (x) { return x.getAttribute('id') === 'a0'; })[0], o = []; Array.prototype.forEach.call(a.childNodes, function (k) { if (k.localName === 'next' || k.localName === 'end') o.push([parseFloat(k.getAttribute('x')), parseFloat(k.getAttribute('y'))]); }); return o; })();
ok(onC(a0p, SH[0]) && !onC(a0p, SH[1]), '8. the line a0 between the two shared members along the first circle, not the second');
console.log(fails ? fails + ' failed' : 'all passed');
process.exit(fails ? 1 : 0);
