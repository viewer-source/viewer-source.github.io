// A process on its line in a GraphML map's own file (book/process-on-line-3.html, GraphML): its two lines end where
// they meet its level box's outline (yEd draws no antennas, so no gap shows there), and the drawing still gives it its
// antennas to the turned tips. On every process of the AsthmaMap mast cell GraphML that can be put on its line:
//   1. Put on line with the GraphML ends (beadEnds 'outline'): the main consumption's and production's ends on the outline;
//   2. yrender draws its ports at the tips, centre +- (half its width + 10) along its line, and turns it;
//   3. the same map with the ends at the tips (as an SBGN-ML map's editing text holds them) draws the same ports;
//   4. its rail, its fraction after a fit, and Take off line (ends at level tips again) agree between the two;
//   5. a short antenna's tips on a slant, inside the outline's distance, stay tips where no option says outline;
//   6. one end on the outline alone (a line reconnected in yEd): the drawing leaves no port on the outline.
//   node tests/bead-outline.js <folder of the site's data repository>
var fs = require('fs'), path = require('path');
var here = path.join(__dirname, '..'), se = require(path.join(here, 'renderers/converter/sbgn_edit.js')), yr = require(path.join(here, 'renderers/yrender/yrender.js'));
var DP = require('@xmldom/xmldom').DOMParser, opt = { DOMParser: DP }, out = { DOMParser: DP, beadEnds: 'outline' };
var data = process.argv[2];
if (!data) { console.log('give the folder of the site\'s data repository (its test set)'); process.exit(2); }
var g = fs.readFileSync(path.join(data, 'test-maps/test-set/maps/asthmamap-mast-cell-graphml.graphml'), 'utf8');
var fails = 0, runs = 0;
function ok(what, c, more) { runs++; if (!c) { fails++; console.log('FAIL ' + what + (more ? ' ' + more : '')); } }
function nodeBox(t, id) { var d = new DP().parseFromString(t, 'text/xml'), b = null; Array.prototype.forEach.call(d.getElementsByTagName('node'), function (n) { if (n.getAttribute('id') === id) { var q = n.getElementsByTagNameNS('*', 'Geometry')[0]; b = ['x', 'y', 'width', 'height'].map(function (k) { return parseFloat(q.getAttribute(k)); }); } }); return b; }
function ends(t, id, kid) { var d = new DP().parseFromString(t, 'text/xml'), o = null; Array.prototype.forEach.call(d.getElementsByTagName('edge'), function (e) { if (e.getAttribute('id') !== kid) return; var p = e.getElementsByTagNameNS('*', 'Path')[0]; o = e.getAttribute('target') === id ? [+p.getAttribute('tx'), +p.getAttribute('ty')] : [+p.getAttribute('sx'), +p.getAttribute('sy')]; }); return o; }
var outline = se.outlineAt;
function ports(t, id) { var m = yr.render(t, { classes: true, groups: true, sbgn: false, DOMParser: DP }); return m && m.ports ? m.ports[id] : null; }
// the far node of line kid moved down by dy, so the line slants and the process turns on it (most lines of the map are level)
function slant(t, pid, kid, dy) {
  var d = new DP().parseFromString(t, 'text/xml'), far = null;
  Array.prototype.forEach.call(d.getElementsByTagName('edge'), function (e) { if (e.getAttribute('id') === kid) far = e.getAttribute('source') === pid ? e.getAttribute('target') : e.getAttribute('source'); });
  Array.prototype.forEach.call(d.getElementsByTagName('node'), function (n) { if (n.getAttribute('id') !== far) return; var q = n.getElementsByTagNameNS('*', 'Geometry')[0]; q.setAttribute('y', String(+q.getAttribute('y') + dy)); });
  return new (require('@xmldom/xmldom').XMLSerializer)().serializeToString(d);
}
var ids = []; Array.prototype.forEach.call(new DP().parseFromString(g, 'text/xml').getElementsByTagName('node'), function (n) { ids.push(n.getAttribute('id')); });
var tried = 0, slanted = 0;
ids.forEach(function (id) {
  var pr = se.beadPair(g, id, [], opt);
  if (!pr || tried >= 12) return;   // twelve processes: each drawn twice, the map is large
  tried++;
  var gs = slant(g, id, pr.kin, 37), a = se.beadOn(gs, id, pr.kin, pr.kout, out), b = se.beadOn(gs, id, pr.kin, pr.kout, opt);
  if (a === gs) return;
  var B = nodeBox(a, id), oi = ends(a, id, pr.kin), oo = ends(a, id, pr.kout), u = [oo[0] - oi[0], oo[1] - oi[1]], L = Math.hypot(u[0], u[1]);
  u = [u[0] / L, u[1] / L];
  if (Math.abs(u[0]) > 0.02 && Math.abs(u[1]) > 0.02) slanted++;
  var R = outline(B[2], B[3], u);
  ok(id + ': the consumption ends on the outline', Math.abs(Math.hypot(oi[0], oi[1]) - R) < 0.02, JSON.stringify([oi, R]));
  ok(id + ': the production ends on the outline', Math.abs(Math.hypot(oo[0], oo[1]) - R) < 0.02, JSON.stringify([oo, R]));
  ok(id + ': the bead mark kept', /style\.bead/.test(a) && se.beadIds(a, opt).indexOf(id) >= 0);
  var rA = se.beadRail(a, id, out), rB = se.beadRail(b, id, opt);
  ok(id + ': the same rail with either ends', rA && rB && Math.hypot(rA.a[0] - rB.a[0], rA.a[1] - rB.a[1]) < 0.05 && Math.hypot(rA.b[0] - rB.b[0], rA.b[1] - rB.b[1]) < 0.05, JSON.stringify([rA, rB]));
  ok(id + ': the same place with either ends', Math.hypot(nodeBox(a, id)[0] - nodeBox(b, id)[0], nodeBox(a, id)[1] - nodeBox(b, id)[1]) < 0.05);
  ok(id + ': a fit changes nothing', se.beadsFit(a, a, out) === a);
  var off = se.beadOff(a, id, out), oL = ends(off, id, pr.kin), oB = ends(se.beadOff(b, id, opt), id, pr.kin);
  ok(id + ': taken off, its ends at level tips as with tip ends', oL && oB && Math.hypot(oL[0] - oB[0], oL[1] - oB[1]) < 0.05 && (Math.abs(oL[0]) < 0.01 || Math.abs(oL[1]) < 0.01), JSON.stringify([oL, oB]));
  ok(id + ': taken off, no mark', !/style\.bead/.test(off));
  var PA = ports(a, id), PB = ports(b, id);
  if (!PA) return;
  var c = [B[0] + B[2] / 2, B[1] + B[3] / 2], tip = B[2] / 2 + 10;
  ok(id + ': drawn with its antennas to the tips', Math.abs(Math.hypot(PA[0][0] - c[0], PA[0][1] - c[1]) - tip) < 0.05 && Math.abs(Math.hypot(PA[1][0] - c[0], PA[1][1] - c[1]) - tip) < 0.05, JSON.stringify([PA, c, tip]));
  ok(id + ': drawn as with tip ends', PB && Math.hypot(PA[0][0] - PB[0][0], PA[0][1] - PB[0][1]) < 0.05 && Math.hypot(PA[1][0] - PB[1][0], PA[1][1] - PB[1][1]) < 0.05, JSON.stringify([PA, PB]));
});
ok('processes tried', tried > 3, String(tried));

// 5. an SBGN-ML map's editing text (ends at the tips, no option): a process of side 40 with antennas of 3 on a line at 45
//    degrees, its tips (23 from the centre) closer than the level box's outline (28.3): taken as tips, kept by a fit, drawn there
var small = ['<?xml version="1.0" encoding="UTF-8"?>',
  '<graphml xmlns="http://graphml.graphdrawing.org/xmlns" xmlns:y="http://www.yworks.com/xml/graphml">',
  '<key for="node" id="d6" yfiles.type="nodegraphics"/><key for="edge" id="d10" yfiles.type="edgegraphics"/><graph edgedefault="directed" id="G">',
  '<node id="a"><data key="d6"><y:GenericNode configuration="com.yworks.sbgn.Macromolecule"><y:Geometry height="40" width="80" x="0" y="0"/><y:Fill color="#FFFFFF" transparent="false"/><y:BorderStyle color="#000000" type="line" width="1.0"/><y:NodeLabel>A</y:NodeLabel></y:GenericNode></data></node>',
  '<node id="b"><data key="d6"><y:GenericNode configuration="com.yworks.sbgn.Macromolecule"><y:Geometry height="40" width="80" x="300" y="300"/><y:Fill color="#FFFFFF" transparent="false"/><y:BorderStyle color="#000000" type="line" width="1.0"/><y:NodeLabel>B</y:NodeLabel></y:GenericNode></data></node>',
  '<node id="p"><data key="d6"><y:GenericNode configuration="com.yworks.sbgn.Process"><y:Geometry height="40" width="40" x="150" y="150"/><y:Fill color="#FFFFFF" transparent="false"/><y:BorderStyle color="#000000" type="line" width="1.0"/></y:GenericNode></data></node>',
  '<edge id="c" source="a" target="p"><data key="d10"><y:PolyLineEdge><y:Path sx="0" sy="0" tx="-23" ty="0"/><y:LineStyle color="#000000" type="line" width="1.0"/><y:Arrows source="none" target="none"/></y:PolyLineEdge></data></edge>',
  '<edge id="d" source="p" target="b"><data key="d10"><y:PolyLineEdge><y:Path sx="23" sy="0" tx="0" ty="0"/><y:LineStyle color="#000000" type="line" width="1.0"/><y:Arrows source="none" target="standard"/></y:PolyLineEdge></data></edge>',
  '</graph></graphml>'].join('\n');
var s1 = se.beadOn(small, 'p', 'c', 'd', opt), e1 = ends(s1, 'p', 'c');
ok('short antenna at 45 degrees: put on line at its tips', e1 && Math.abs(Math.hypot(e1[0], e1[1]) - 23) < 0.05, JSON.stringify(e1));
ok('short antenna at 45 degrees: a fit keeps them', se.beadsFit(s1, s1, opt) === s1);
var Ps = yr.render(s1, { classes: true, sbgn: true, DOMParser: DP }).ports.p, Bs = nodeBox(s1, 'p'), cS = [Bs[0] + 20, Bs[1] + 20];
ok('short antenna at 45 degrees: drawn at its tips (a map made from SBGN-ML)', Ps && Math.abs(Math.hypot(Ps[0][0] - cS[0], Ps[0][1] - cS[1]) - 23) < 0.05, JSON.stringify(Ps));
// 6. a GraphML bead with one line reconnected to the centre in yEd, the other still on the outline: drawn level, not on the outline
var o1 = se.beadOn(small, 'p', 'c', 'd', out), o2 = o1.replace(/(<edge id="d"[\s\S]*?<y:Path )sx="[^"]*" sy="[^"]*"/, '$1sx="0" sy="0"'), P2 = yr.render(o2, { classes: true, DOMParser: DP }).ports.p, B2 = nodeBox(o2, 'p'), c2 = [B2[0] + 20, B2[1] + 20];
ok('one end on the outline alone: no port left on the outline', P2 && Math.hypot(P2[0][0] - c2[0], P2[0][1] - c2[1]) > outline(40, 40, [Math.SQRT1_2, Math.SQRT1_2]) + 0.5, JSON.stringify([P2, c2]));
console.log('bead-outline: ' + tried + ' processes, ' + slanted + ' on a slanted line, ' + runs + ' checks, ' + fails + ' failed');
process.exit(fails ? 1 : 0);
