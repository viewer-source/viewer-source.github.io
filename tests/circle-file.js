// The circle kept in the SBGN-ML file (book/make-a-circle-3.html, rules 2 to 4; book/circle-in-sbgnml.html, B and L3;
// sbgn_edit circlesOf, setCircles, circlesCheck, bendsOut with pathOut; sbgnml_read beziers):
//   1. a cycle of four simple chemicals on a circle of radius 150, its lines laid along it (sbgn_edit circle): each line
//      a Curve point every 15 degrees, written into the file as points on the circle with two control points each, no
//      curve mark; libsbgn's form (next and end with point children); every point on the curve within 0.01 % of the radius;
//   2. the file read back (sbgnml_read) gives the same curves; written again from it: the file unchanged byte for byte;
//   3. the lines made sharp: plain bend points, no control point left; made rounded: the rounded mark, no control point;
//   4. setCircles: the circle written once in the map's drawing extension beside a choice already there, read back by
//      circlesOf; written again unchanged; taken out: the file as before (a drawing element made for it goes with it);
//   5. circlesCheck: the circle kept as written; a member moved 3 off: dropped; a line between neighbours 1.5 off:
//      kept, 6 off or written straight: dropped; a member deleted: its id left out, the circle kept; a modifier between members is not counted;
//   6. a file from another tool with its own cubic pieces (45 degrees, not written by this editor), opened and written with no change: kept
//      byte for byte.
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
ok(se.circlesOf(se.circlesCheck(moved, null, opt), opt).length === 0, '5. a member moved 3 off: the circle dropped');
var a1pts = function (s, d) { return s.replace(/<arc id="a1"[\s\S]*?<\/arc>/, function (a) { return a.replace(/(<(?:next|point)\s[^>]*?x=")([-\d.]+)"/g, function (m, p, x) { return p + (+x + d) + '"'; }); }); };
ok(se.circlesOf(se.circlesCheck(a1pts(s4, 1.5), null, opt), opt).length === 1, '5. a line between neighbours 1.5 off (the morning form of processes with antennas): the circle kept');
ok(se.circlesOf(se.circlesCheck(a1pts(s4, 6), null, opt), opt).length === 0, '5. a line between neighbours 6 off: the circle dropped');
var straight = s4.replace(/(<arc id="a1"[^>]*>\s*<start[^>]*\/>)[\s\S]*?(<end [^>]*?)\s*>[\s\S]*?<\/end>/, '$1$2/>');
ok(!/<arc id="a1"[\s\S]*?<point[\s\S]*?<\/arc>\s*<arc id="a2"/.test(straight) && se.circlesOf(se.circlesCheck(straight, null, opt), opt).length === 0, '5. a line between neighbours straight: the circle dropped');
var gone = s4.replace(/\s*<glyph id="m3"[\s\S]*?<\/glyph>/, '').replace(/\s*<arc id="a[23]"[\s\S]*?<\/arc>/g, ''), cg = se.circlesOf(se.circlesCheck(gone, null, opt), opt);
ok(cg.length === 1 && cg[0].m.join() === 'm0,m1,m2', '5. a member deleted: its id left out, the circle kept (' + JSON.stringify(cg) + ')');
var mod = s4.replace('</map>', '  <arc id="x" class="modulation" source="m0" target="m2"><start x="170" y="300"/><end x="430" y="300"/></arc>\n  </map>');
ok(se.circlesOf(se.circlesCheck(mod, null, opt), opt).length === 1, '5. a line across the circle between members that are not neighbours: not counted');
// 6
var other = MAP.replace('<end x="' + at(th[1] - D)[0].toFixed(2) + '" y="' + at(th[1] - D)[1].toFixed(2) + '"/>', '<end x="' + at(th[1] - D)[0].toFixed(2) + '" y="' + at(th[1] - D)[1].toFixed(2) + '"><point x="180" y="200"/><point x="230" y="160"/></end>');
ok(other !== MAP && se.write(other, conv(other), opt) === other, '6. another tool\'s cubic piece, opened and written with no change: kept byte for byte');
console.log(fails ? fails + ' failed' : 'all passed');
process.exit(fails ? 1 : 0);
