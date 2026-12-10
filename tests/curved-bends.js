// Curved bends (book/curved-bends.html): each bend point Sharp, Rounded or Curve, Curve by yEd's Quadratic curve rule
// (yrender quads, quadLine; sbgn_edit bendKinds, kindsOf, rekind, recurve, circle, bendsOut; the converter's
// Arc.curve, sbgnml_read.js its copy):
//   1. the owner's yEd file (notes/check-files/yed-quadcurve-v02.graphml) is drawn, its yEd arrow too, every line
//      through the quadratic pieces of the rule (a point halfway along each piece on the drawn line), no corner rounded;
//   2. its bend points read as Curve; one made Sharp is two points half a unit apart, read back as one Sharp point, and
//      made Curve again gives the file as it was; a whole line made Sharp is a polyline, made Curve again a curve of
//      straightness 0;
//   3. Lay along a circle: lines between nodes on a circle get Curve points at the tangents' crossings, every drawn
//      point within 0.4 % of the radius from the circle;
//   4. SBGN-ML: lines made curved are written into the file as the arc's drawing curve="0.0", the file read back gives
//      the same curves, writing it again changes nothing, and made sharp again the file is as it was.
//   node tests/curved-bends.js <the converter's repository>
var fs = require('fs'), path = require('path');
var here = path.join(__dirname, '..'), se = require(path.join(here, 'renderers/converter/sbgn_edit.js')), sr = require(path.join(here, 'renderers/converter/sbgnml_read.js'));
var yr = require(path.join(here, 'renderers/yrender/yrender.js'));
var DP = require('@xmldom/xmldom').DOMParser, opt = { DOMParser: DP };
var conv = function (t) { return sr.graphml(t, { DOMParser: DP }).text; };
var repo = process.argv[2];
if (!repo) { console.log('usage: node tests/curved-bends.js <the converter\'s repository>'); process.exit(2); }
var fails = 0, ok = function (c, what) { console.log((c ? 'ok   ' : 'FAIL ') + what); if (!c) fails++; };
var yed = fs.readFileSync(path.join(here, '..', 'notes/check-files/yed-quadcurve-v02.graphml'), 'utf8');

// 1
var r = yr.render(yed, { DOMParser: DP, groups: true });
ok(!r.errors.length, '1. drawn, the arrow standard too (' + r.errors.join('; ') + ')');
var doc = new DP().parseFromString(yed, 'application/xml'), Y = 'http://www.yworks.com/xml/graphml', G = 'http://graphml.graphdrawing.org/xmlns';
var nodes = {}; Array.prototype.forEach.call(doc.getElementsByTagNameNS(G, 'node'), function (n) { var g = n.getElementsByTagNameNS(Y, 'Geometry')[0]; nodes[n.getAttribute('id')] = ['x', 'y', 'width', 'height'].map(function (k) { return parseFloat(g.getAttribute(k)); }); });
var near = 0, all = 0;
Array.prototype.forEach.call(doc.getElementsByTagNameNS(G, 'edge'), function (e) {
  var S = nodes[e.getAttribute('source')], T = nodes[e.getAttribute('target')];
  var P = [[S[0] + S[2] / 2, S[1] + S[3] / 2]].concat(Array.prototype.map.call(e.getElementsByTagNameNS(Y, 'Point'), function (q) { return [parseFloat(q.getAttribute('x')), parseFloat(q.getAttribute('y'))]; }), [[T[0] + T[2] / 2, T[1] + T[3] / 2]]);
  var g = r.svg.match(new RegExp('<g data-e="' + e.getAttribute('id') + '">[\\s\\S]*?</g>'))[0], d = g.match(/<path d="([^"]*)" fill="none"/)[1];
  var line = d.match(/-?[\d.]+ -?[\d.]+/g).map(function (s) { return s.split(' ').map(Number); });
  yr.quads(P, 0.1).forEach(function (q) {
    var m = [0.25 * q[0][0] + 0.5 * q[1][0] + 0.25 * q[2][0], 0.25 * q[0][1] + 0.5 * q[1][1] + 0.25 * q[2][1]];
    var best = Math.min.apply(null, line.map(function (p) { return Math.hypot(p[0] - m[0], p[1] - m[1]); }));
    all++; if (best < 2) near++;
  });
  ok(!/Q/.test(d), '1. ' + e.getAttribute('id') + ' no rounded corner put on the curve');
});
ok(all > 0 && near === all, '1. every curve piece\'s middle on the drawn line (' + near + ' of ' + all + ')');

// 2
var K = se.bendKinds(yed, opt);
ok(K.e0 === 'CC' && K.e1 === 'CCC' && K.e2 === 'C', '2. bend points read as Curve (' + JSON.stringify(K) + ')');
var t2 = se.rekind(yed, 'e1', 1, 'S', opt), e1 = function (t) { return t.match(/<edge id="e1"[\s\S]*?<\/edge>/)[0]; };
var pts = e1(t2).match(/<y:Point x="([\d.]+)" y="([\d.]+)"/g).map(function (s) { return s.match(/[\d.]+/g).map(Number); });
ok(pts.length === 4 && Math.abs(Math.hypot(pts[2][0] - pts[1][0], pts[2][1] - pts[1][1]) - 1) < 0.01, '2. a Sharp point written as two points a unit apart');
ok(se.kindsOf(t2, 'e1', opt) === 'CSC', '2. read back as one Sharp point (' + se.kindsOf(t2, 'e1', opt) + ')');
ok(se.rekind(t2, 'e1', 1, 'C', opt) === yed, '2. made Curve again: the file as it was');
var t3 = se.recurve(yed, ['e1'], 'S', opt);
ok(/<y:PolyLineEdge>/.test(e1(t3)) && /smoothed="false"/.test(e1(t3)) && se.kindsOf(t3, 'e1', opt) === 'SSS', '2. a whole line made Sharp is a polyline');
var t4 = se.recurve(t3, ['e1'], 'C', opt);
ok(/<y:QuadCurveEdge straightness="0.0">/.test(e1(t4)) && !/BendStyle/.test(e1(t4)) && se.kindsOf(t4, 'e1', opt) === 'CCC', '2. made Curve again: a curve of straightness 0');
ok(se.rebend(yed, ['e1'], true, opt).indexOf('<y:PolyLineEdge>') > 0 && se.kindsOf(se.rebend(yed, ['e1'], true, opt), 'e1', opt) === 'RRR', '2. a curve made rounded is a rounded polyline');

// 3
var R = 150, C = [400, 400], ring = '', ids = [];
for (var i = 0; i < 6; i++) { var a = i * Math.PI / 3; ring += '<node id="n' + i + '"><data key="d6"><y:ShapeNode><y:Geometry height="20.0" width="20.0" x="' + (C[0] + R * Math.cos(a) - 10) + '" y="' + (C[1] + R * Math.sin(a) - 10) + '"/><y:Fill color="#FFFFFF" transparent="false"/><y:BorderStyle color="#000000" type="line" width="1.0"/><y:Shape type="ellipse"/></y:ShapeNode></data></node>\n'; }
for (i = 0; i < 6; i++) { ids.push('c' + i); ring += '<edge id="c' + i + '" source="n' + i + '" target="n' + (i + 1) % 6 + '"><data key="d10"><y:PolyLineEdge><y:Path sx="0.0" sy="0.0" tx="0.0" ty="0.0"/><y:LineStyle color="#000000" type="line" width="1.0"/><y:Arrows source="none" target="none"/><y:BendStyle smoothed="false"/></y:PolyLineEdge></data></edge>\n'; }
var cyc = '<?xml version="1.0" encoding="UTF-8"?>\n<graphml xmlns="http://graphml.graphdrawing.org/xmlns" xmlns:y="http://www.yworks.com/xml/graphml"><key for="node" id="d6" yfiles.type="nodegraphics"/><key for="edge" id="d10" yfiles.type="edgegraphics"/><graph edgedefault="directed" id="G">\n' + ring + '</graph></graphml>\n';
var lay = se.circle(cyc, ids, opt);
ok(lay && se.bendKinds(lay, opt).c0 === 'CC', '3. each line given two Curve points (60 degrees each, one for each eighth of the circle or less)');
var worst = 0, rr = yr.render(lay, { DOMParser: DP });
(rr.svg.match(/<path d="M[^"C]*" fill="none"/g) || []).forEach(function (p) { p.match(/-?[\d.]+ -?[\d.]+/g).map(function (s) { return s.split(' ').map(Number); }).forEach(function (q) { worst = Math.max(worst, Math.abs(Math.hypot(q[0] - C[0], q[1] - C[1]) - R) / R); }); });
ok(!rr.errors.length && worst < 0.001 && worst > 0, '3. drawn on the circle, at most ' + (worst * 100).toFixed(3) + ' % of the radius off (30-degree pieces: 0.06 %)');
ok(se.circle(cyc, ['c0'], opt) === null, '3. one straight line: no circle fits');

// 4
var s = fs.readFileSync(path.join(repo, 'tests/maps/F001-glycolysis/expected.sbgn'), 'utf8'), g = conv(s), B = se.bends(g, opt);
var sharp = Object.keys(B).filter(function (k) { return B[k] && se.kindsOf(g, k, opt).length > 0; }).slice(0, 2);   // two rounded lines with bend points
var g2 = se.recurve(g, sharp, 'C', opt), s2 = se.write(s, g2, opt);
ok(sharp.length === 2 && (s2.match(/curve="0\.0"/g) || []).length === 2, '4. two lines made curved: the file holds two drawings with curve="0.0"');
var back = conv(s2);
ok(sharp.every(function (k) { return se.kindsOf(back, k, opt) === se.kindsOf(g2, k, opt) && /QuadCurveEdge/.test(back.match(new RegExp('<edge id="' + k + '"[\\s\\S]*?</edge>'))[0]); }), '4. read back as the same curves');
ok(se.write(s2, back, opt) === s2, '4. written again: nothing changes');
ok(se.write(s2, se.rebend(back, sharp, true, opt), opt) === s, '4. made rounded again: the file as it was');
ok(!/curve=/.test(se.write(s2, se.recurve(back, sharp, 'S', opt), opt)), '4. made sharp: the curve taken out of the file');
console.log(fails ? fails + ' failed' : 'all passed');
process.exit(fails ? 1 : 0);
