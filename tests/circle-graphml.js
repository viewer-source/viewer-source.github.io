// The circle kept in a GraphML file (book/make-a-circle-3.html, GraphML; sbgn_edit graphmlCircles, setGraphmlCircles,
// graphmlCirclesCheck; editor/src/graphml.js circles):
//   1. a cycle of four simple chemicals on a circle of radius 150 (the SBGN-ML of tests/circle-file.js read by
//      sbgnml_read), its lines laid along it (sbgn_edit circle);
//   2. the circle written as the graph's property Circles (a key for graph, its data the graph's first child), read back
//      the same; written again unchanged; taken out: the file as before, key and data gone;
//   3. a key named Circles already there (as yEd writes it back, under another id): used, no second key;
//   4. graphmlCirclesCheck: kept as written; a member moved 3 off: let go; a line between neighbours made straight:
//      kept (the file form, book/file-form.md); a member deleted: its id left out, the circle kept; a modifier into a process on the circle: not counted;
//   8. two circles sharing m0 and m1 (forgiving.md C7, point 11): written and read back, kept on opening; put in the file
//      form and turned back (flatForm, roundForm): the line a0 between the two shared members laid along the first
//      circle, never the second.
//   5. an empty map; yEd's xml:space kept; 6. the map shifted; 7. the file as yEd saved it, nodes renumbered.
//   node tests/circle-graphml.js
var path = require('path'), here = path.join(__dirname, '..');
var se = require(path.join(here, 'renderers/converter/sbgn_edit.js')), sr = require(path.join(here, 'renderers/converter/sbgnml_read.js'));
var DP = require('@xmldom/xmldom').DOMParser, opt = { DOMParser: DP };
var fails = 0, ok = function (c, what) { console.log((c ? 'ok   ' : 'FAIL ') + what); if (!c) fails++; };
var R = 150, C = [300, 300], P = [], th = [Math.PI, -Math.PI / 2, 0, Math.PI / 2];
th.forEach(function (a) { P.push([C[0] + R * Math.cos(a), C[1] + R * Math.sin(a)]); });
var glyph = function (i) { return '<glyph id="m' + i + '" class="simple chemical"><label text="M' + i + '"/><bbox x="' + (P[i][0] - 20) + '" y="' + (P[i][1] - 20) + '" w="40" h="40"/></glyph>\n'; };
var D = 0.2, at = function (a) { return [C[0] + R * Math.cos(a), C[1] + R * Math.sin(a)]; }, arcs = '';
for (var i = 0; i < 4; i++) { var j = (i + 1) % 4, s0 = at(th[i] + D), e0 = at(th[j] - D); arcs += '<arc id="a' + i + '" class="production" source="m' + i + '" target="m' + j + '"><start x="' + s0[0].toFixed(2) + '" y="' + s0[1].toFixed(2) + '"/><end x="' + e0[0].toFixed(2) + '" y="' + e0[1].toFixed(2) + '"/></arc>\n'; }
var MAP = '<?xml version="1.0" encoding="UTF-8"?>\n<sbgn xmlns="http://sbgn.org/libsbgn/0.3">\n  <map id="cycle" language="process description">\n' +
  [0, 1, 2, 3].map(glyph).join('') + arcs + '  </map>\n</sbgn>\n';
var g0 = sr.graphml(MAP, opt).text, g = se.circle(g0, ['a0', 'a1', 'a2', 'a3'], { C: [C[0], C[1], R], DOMParser: DP });
var nodeIds = (g.match(/<node id="[^"]*"/g) || []).map(function (s) { return s.slice(10, -1); });
ok(!!g && nodeIds.length >= 4, '1. the cycle read as GraphML and laid along the circle (' + nodeIds.length + ' nodes)');
var mem = nodeIds.slice(0, 4), circ = { id: 'circle1', x: 300, y: 300, r: 150, m: mem };
var g2 = se.setGraphmlCircles(g, [circ], opt), back = se.graphmlCircles(g2, opt);
ok(/<key attr.name="Circles" attr.type="string" for="graph" id="d\d+"\/>/.test(g2), '2. the key declared for the graph');
ok(/<graph [^>]*>\s*<data key="d\d+">circle1 300 300 150 /.test(g2), '2. the data the graph\'s first child');
ok(back.length === 1 && back[0].id === 'circle1' && back[0].r === 150 && back[0].m.join() === mem.join(), '2. read back the same');
ok(se.setGraphmlCircles(g2, [circ], opt) === g2, '2. written again: unchanged');
ok(se.setGraphmlCircles(g2, [], opt) === g, '2. taken out: the file as before');
var two = se.setGraphmlCircles(g2, [circ, { id: 'circle2', x: 10, y: 20, r: 50, m: [] }], opt);
ok(se.graphmlCircles(two, opt).length === 2 && (two.match(/attr.name="Circles"/g) || []).length === 1, '2. two circles in one property');
var kid = g2.match(/attr.name="Circles" attr.type="string" for="graph" id="(d\d+)"/)[1];
var yed = g2.split('"' + kid + '"').join('"d77"'), y2 = se.setGraphmlCircles(yed, [{ id: 'circle1', x: 301, y: 300, r: 150, m: mem }], opt);
ok((y2.match(/attr.name="Circles"/g) || []).length === 1 && /<data key="d77">circle1 301 /.test(y2), '3. a key yEd renumbered: used, no second key');
ok(se.graphmlCirclesCheck(g2, null, opt) === g2, '4. a circle that fits: kept as written');
var re = new RegExp('(<node id="' + mem[1] + '"[\\s\\S]*?<y:Geometry [^>]*?y=")([-\\d.]+)');
var moved = g2.replace(re, function (m0, a, x) { return a + (parseFloat(x) + 3); });
var kept4 = se.graphmlCircles(se.graphmlCirclesCheck(moved, null, opt), opt);
ok(moved !== g2 && kept4.length === 1 && kept4[0].m.length === 3, '4. a member moved 3 toward the centre: let go, the circle kept with the other three');
var straight = g2.replace(/(<edge id="a1"[\s\S]*?)<y:QuadCurveEdge([^>]*)>([\s\S]*?)<\/y:QuadCurveEdge>/, function (m0, a, at, inner) { return a + '<y:PolyLineEdge>' + inner.replace(/<y:Point [^>]*\/>\s*/g, '') + '</y:PolyLineEdge>'; });
ok(straight !== g2 && se.graphmlCircles(se.graphmlCirclesCheck(straight, null, opt), opt).length === 1, '4. a line between neighbours straight: kept (the file form)');
var gone = g2.replace(new RegExp('\\s*<node id="' + mem[3] + '"[\\s\\S]*?</node>'), '').replace(/\s*<edge id="a[23]"[\s\S]*?<\/edge>/g, ''), cg = se.graphmlCircles(se.graphmlCirclesCheck(gone, null, opt), opt);
ok(cg.length === 1 && cg[0].m.length === 3 && cg[0].m.indexOf(mem[3]) < 0, '4. a member deleted: its id left out, the circle kept');
var across = g2.replace('</graph>', '<edge id="x1" source="' + mem[0] + '" target="' + mem[2] + '"><data key="d9"><y:PolyLineEdge><y:Path sx="0" sy="0" tx="0" ty="0"/><y:Arrows source="none" target="standard"/></y:PolyLineEdge></data></edge>\n</graph>');
ok(se.graphmlCircles(se.graphmlCirclesCheck(across, null, opt), opt).length === 1, '4. a line across the circle between members that are not neighbours: not counted');
// 5. an empty map (<graph .../>): the circle inside the graph; yEd's xml:space on the data kept when it is written again
var empty = '<?xml version="1.0" encoding="UTF-8"?>\n<graphml xmlns="http://graphml.graphdrawing.org/xmlns" xmlns:y="http://www.yworks.com/xml/graphml">\n  <key for="node" id="d6" yfiles.type="nodegraphics"/>\n  <graph edgedefault="directed" id="G"/>\n</graphml>\n';
var e1 = se.setGraphmlCircles(empty, [{ id: 'circle1', x: 1, y: 2, r: 50, m: [] }], opt), e2 = se.setGraphmlCircles(e1, [{ id: 'circle1', x: 1, y: 2, r: 60, m: [] }], opt);
ok(se.graphmlCircles(e1, opt).length === 1 && (e2.match(/<data /g) || []).length === 1 && se.graphmlCircles(e2, opt)[0].r === 60, '5. an empty map: the circle in its graph, written again in place');
var xs = g2.replace(/<data key="(d\d+)">circle1/, '<data key="$1" xml:space="preserve">circle1'), xs2 = se.setGraphmlCircles(xs, [{ id: 'circle1', x: 300, y: 300, r: 151, m: mem }], opt);
ok(/<data key="d\d+" xml:space="preserve">circle1 300 300 151 /.test(xs2), '5. yEd\'s xml:space kept on the data written again');
// 6. the map shifted out of negative places (graphml_edit shift): the circle's centre moved with it, still fitting
var GE = require(path.join(here, 'renderers/converter/graphml_edit.js')), sh = GE.shift(g2, 40, -20), cs = se.graphmlCircles(sh, opt);
ok(cs.length === 1 && cs[0].x === 340 && cs[0].y === 280 && cs[0].r === 150 && se.graphmlCirclesCheck(sh, null, opt) === sh, '6. shifted by 40, -20: the circle at 340, 280 and still kept');
// 7. the file as yEd saved it (notes/check-files/make-a-circle-graphml-v01-saved-yed.graphml): the property kept, as CDATA
//    with xml:space; its nodes renumbered n0 to n3, so the members are found again by where they sit; read again unchanged
var fs = require('fs'), yf = path.join(here, '..', 'notes', 'check-files', 'make-a-circle-graphml-v01-saved-yed.graphml');
if (fs.existsSync(yf)) {
  var ys = fs.readFileSync(yf, 'utf8'), yc = se.graphmlCircles(ys, opt), y1 = se.graphmlCirclesCheck(ys, null, opt), yk = se.graphmlCircles(y1, opt);
  ok(yc.length === 1 && yc[0].m.join() === 'm0,m1,m2,m3', '7. yEd kept the property (CDATA): read as written');
  ok(yk.length === 1 && yk[0].m.slice().sort().join() === 'n0,n1,n2,n3' && yk[0].r === 150, '7. its renumbered nodes found again on the circle');
  ok(se.graphmlCirclesCheck(y1, null, opt) === y1 && /xml:space="preserve">circle1 300 300 150 /.test(y1), '7. checked again: unchanged, yEd\'s attribute kept');
  var gone7 = se.graphmlCirclesCheck(ys.replace(/(<node id="n1">[\s\S]*?<y:Geometry [^>]*?y=")([-\d.]+)/, function (m0, a, y) { return a + (parseFloat(y) + 10); }), null, opt);
  ok(se.graphmlCircles(gone7, opt).length === 0, '7. renumbered and one node moved off: no circle (no empty circle left)');
} else ok(false, '7. ' + yf + ' missing');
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
var onC = function (pts, c) { return pts.length > 2 && pts.every(function (p) { var d = Math.hypot(p[0] - c.x, p[1] - c.y); return d >= c.r - 1 && d <= c.r / Math.cos(Math.PI / 8) + 1; }); };   // Curve points: on it or where its tangents cross, just outside (yrender ringArc)
var gs = sr.graphml(sharedMap(), opt).text;
gs = se.circle(gs, ['a0', 'a1', 'a2', 'a3'], { C: [300, 300, R], DOMParser: DP }); gs = se.circle(gs, ['b0', 'b1', 'b2'], { C: [150, 150, R], DOMParser: DP });
var gs2 = se.setGraphmlCircles(gs, SH, opt), gb = se.graphmlCircles(gs2, opt);
ok(gb.length === 2 && gb[1].m.join() === 'm0,m1,x,y' && gb[0].m.indexOf('m0') >= 0, '8. two circles sharing m0 and m1: written and read back');
ok(se.graphmlCirclesCheck(gs2, null, opt) === gs2, '8. checked on opening: both kept unchanged');
var round = se.roundForm(se.flatForm(gs2, opt), opt);
var a0g = (function () { var m = round.match(/<edge id="a0"[\s\S]*?<\/edge>/)[0], o = []; m.replace(/<y:Point x="([-\d.e]+)" y="([-\d.e]+)"\/>/g, function (z, x, y) { o.push([+x, +y]); }); return o; })();
ok(onC(a0g, SH[0]) && !onC(a0g, SH[1]), '8. file form and back: the line a0 between the shared members along the first circle (' + a0g.length + ' points)');
ok(se.graphmlCircles(se.graphmlCirclesCheck(round, null, opt), opt).length === 2, '8. turned back: both circles kept');
console.log(fails ? fails + ' failed' : 'all passed');
process.exit(fails ? 1 : 0);
