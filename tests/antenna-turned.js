// A process's own antenna on a circle or on its line (book/circles-now.html, A process's antennas; sbgn_edit tipOf,
// antennas, fit, flatForm, roundForm), on the data repository's circle and proposal maps, read as the editor reads them:
//   1. every process of a circle and every process on its line has an antenna in antennas() (Properties' Antenna row):
//      10 as Make a circle and the line give it;
//   2. an antenna typed on one process (fit with ant): each of its consumption's and production's tips at that length
//      along its own way (bent along the circle where it was, else on its turned axis), the process's centre and the
//      other processes' tips unchanged (a process on its line kept at its place along it, as the editor's beadsFit after
//      every change); antennas() reads it back;
//   3. saved (flatForm, written into the SBGN-ML): its ports level or upright at half its side and that length; opened
//      again: turned back with that length (tips within 0.05 of where they were); saved again: the same file byte for
//      byte;
//   4. a GraphML map's file form ends its lines on the squares' outlines (yEd draws no antenna): opened again, the
//      standard 10;
//   5. tipOf on its own: a bent tip on a circle of radius 400 (within 0.5 of the level axis) read as bent, 10, and put
//      at 30 still on the circle; a straight tip of 1 on a circle of 500 at -60 degrees read as straight, put at 20
//      still on its axis; a member with one tip level and one bent (urea cycle) read as the longer, both tips at 24
//      after 24 is typed.
//   node tests/antenna-turned.js <clone of the site's data repository>
var fs = require('fs'), path = require('path'), here = path.join(__dirname, '..');
var se = require(path.join(here, 'renderers/converter/sbgn_edit.js')), sr = require(path.join(here, 'renderers/converter/sbgnml_read.js'));
var DP = require('@xmldom/xmldom').DOMParser, opt = { DOMParser: DP };
var data = process.argv[2];
if (!data) { console.log('give the folder of the site\'s data repository'); process.exit(2); }
var fails = 0, ok = function (c, what, more) { console.log((c ? 'ok   ' : 'FAIL ') + what + (c || !more ? '' : '  ' + more)); if (!c) fails++; };
function opened(s) { s = se.circlesCheck(s, null, opt); return { s: s, g: se.roundForm(se.circlesIn(s, se.beadsIn(s, sr.graphml(s, opt).text, opt), opt), opt) }; }
function saved(o) { return se.write(o.s, se.flatForm(se.circlesIn(o.s, o.g, opt), opt), opt); }
function parse(g) {
  var d = new DP().parseFromString(g, 'application/xml'), N = {}, E = {};
  Array.prototype.forEach.call(d.getElementsByTagNameNS('*', 'node'), function (n) { var geo = n.getElementsByTagNameNS('*', 'Geometry')[0]; if (geo) N[n.getAttribute('id')] = ['x', 'y', 'width', 'height'].map(function (k) { return +geo.getAttribute(k); }); });
  Array.prototype.forEach.call(d.getElementsByTagNameNS('*', 'edge'), function (e) { var p = e.getElementsByTagNameNS('*', 'Path')[0]; E[e.getAttribute('id')] = { s: e.getAttribute('source'), t: e.getAttribute('target'), off: ['sx', 'sy', 'tx', 'ty'].map(function (k) { return +(p.getAttribute(k) || 0); }) }; });
  return { N: N, E: E };
}
function tips(P, id) {   // [[edge id, end, x, y]] the ends of lines at process id that are away from its centre, as absolute points
  var b = P.N[id], c = [b[0] + b[2] / 2, b[1] + b[3] / 2], out = [];
  Object.keys(P.E).forEach(function (k) { var e = P.E[k]; [[e.s, 0], [e.t, 2]].forEach(function (q) { if (q[0] === id && Math.hypot(e.off[q[1]], e.off[q[1] + 1]) >= 0.5) out.push([k, q[1], c[0] + e.off[q[1]], c[1] + e.off[q[1] + 1]]); }); });
  return out;
}
var maps = ['circle-urea-cycle.sbgn', 'circle-folate-cycle.sbgn', 'proposal-urea-cycle.sbgn', 'proposal-citric-acid-cycle.sbgn'].filter(function (f) { return fs.existsSync(path.join(data, 'maps', f)); });
ok(maps.length >= 2, 'maps found: ' + maps.join(', '));
maps.forEach(function (f) {
  var o = opened(fs.readFileSync(path.join(data, 'maps', f), 'utf8')), ant = se.antennas(o.g, opt);
  var procs = Object.keys(ant), circ = se.graphmlCircles(o.g, opt), members = {};
  circ.forEach(function (c) { c.m.forEach(function (id) { members[id] = 1; }); });
  var beads = o.g.indexOf(se.BEAD) >= 0 ? se.beadIds(o.g, opt) : [];
  var turned = Object.keys(members).concat(beads).filter(function (id) { return procs.indexOf(id) >= 0 || /Process/.test((o.g.split('id="' + id + '"')[1] || '').slice(0, 1500).match(/configuration="[^"]*"/) || ''); });
  var want = turned.filter(function (id) { return /com\.yworks\.sbgn\.Process/.test(((o.g.split('<node id="' + id + '"')[1] || '').slice(0, 2500).match(/configuration="[^"]*"/) || [''])[0]); });
  // 1
  var none = want.filter(function (id) { return ant[id] == null; }), odd = want.filter(function (id) { return ant[id] != null && Math.abs(ant[id] - 10) > 0.05; });
  ok(want.length > 0 && !none.length && !odd.length, '1. ' + f + ': ' + want.length + ' turned processes, each with antenna 10', 'none: ' + none.join(' ') + ' not 10: ' + odd.map(function (id) { return id + '=' + ant[id]; }).join(' '));
  if (!want.length) return;
  // 2
  var pid = want[0], P0 = parse(o.g), g2 = se.fit(o.g, [{ id: pid, ant: 22 }], opt), isBead = beads.indexOf(pid) >= 0;
  if (isBead) g2 = se.beadsFit(g2, o.g, opt);   // as the editor does after every change (core.js): kept at its place along its line
  var P2 = parse(g2), a2 = se.antennas(g2, opt);
  ok(Math.abs(a2[pid] - 22) < 0.02, '2. ' + f + ': ' + pid + (isBead ? ' (on its line)' : ' (on a circle)') + ' set to 22, read back ' + a2[pid]);
  var mv = Math.hypot(P2.N[pid][0] - P0.N[pid][0], P2.N[pid][1] - P0.N[pid][1]);
  ok(isBead ? mv < 2 : mv < 1e-6, '2. ' + f + ': its box ' + (isBead ? 'kept at its place along its line (moved ' + mv.toFixed(2) + ')' : 'unchanged'));
  var others = want.slice(1).every(function (id) { return JSON.stringify(tips(P0, id)) === JSON.stringify(tips(P2, id)) || Math.abs(a2[id] - 10) < 0.05; });
  ok(others && want.slice(1).every(function (id) { return Math.abs(a2[id] - 10) < 0.05; }), '2. ' + f + ': the other processes keep 10');
  var C = (circ.filter(function (c) { return c.m.indexOf(pid) >= 0; })[0]), b = P2.N[pid], cc = [b[0] + b[2] / 2, b[1] + b[3] / 2];
  var ways = tips(P0, pid).every(function (t0) {   // each tip on its own way: on the circle again if it was, else on the same ray from the centre
    var t2 = tips(P2, pid).filter(function (q) { return q[0] === t0[0] && q[1] === t0[1]; })[0];
    if (!t2) return false;
    var on0 = C && Math.abs(Math.hypot(t0[2] - C.x, t0[3] - C.y) - C.r) <= 0.05;
    if (on0) return Math.abs(Math.hypot(t2[2] - C.x, t2[3] - C.y) - C.r) <= 0.05;
    var u0 = [t0[2] - cc[0], t0[3] - cc[1]], u2 = [t2[2] - cc[0], t2[3] - cc[1]];
    return Math.abs(u0[0] * u2[1] - u0[1] * u2[0]) / Math.hypot(u0[0], u0[1]) < 0.05;
  });
  ok(ways, '2. ' + f + ': its tips each on their own way (bent ones on the circle, straight ones on their axis)');
  // 3
  var s2 = saved({ s: o.s, g: g2 }), port = new RegExp('<glyph[^>]*id="' + pid + '"[\\s\\S]*?</glyph>'), gl = (s2.match(port) || [''])[0];
  var bb = gl.match(/<bbox[^>]*x="([^"]+)"[^>]*y="([^"]+)"[^>]*w="([^"]+)"[^>]*h="([^"]+)"/), lens = [];
  (gl.match(/<port [^>]*>/g) || []).forEach(function (p) { var x = +p.match(/x="([^"]+)"/)[1], y = +p.match(/y="([^"]+)"/)[1], dx = Math.abs(x - +bb[1] - bb[3] / 2), dy = Math.abs(y - +bb[2] - bb[4] / 2); lens.push(Math.min(dx, dy) < 0.01 ? Math.max(dx - bb[3] / 2, dy - bb[4] / 2) : -1); });
  ok(lens.length === 2 && lens.every(function (L) { return Math.abs(L - 22) < 0.02; }), '3. ' + f + ': saved with its ports level or upright at 22', lens.join(' '));
  var o3 = opened(s2), P3 = parse(o3.g), a3 = se.antennas(o3.g, opt);
  ok(Math.abs(a3[pid] - 22) < 0.02, '3. ' + f + ': opened again, antenna ' + a3[pid]);
  var back = tips(P2, pid).every(function (t) { var q = tips(P3, pid).filter(function (x) { return x[0] === t[0] && x[1] === t[1]; })[0]; return q && Math.hypot(q[2] - t[2], q[3] - t[3]) <= 0.05; });
  ok(back, '3. ' + f + ': turned back where the tips were');
  ok(saved(o3) === s2, '3. ' + f + ': saved again, the same file');
  // 4
  if (f === maps[0]) {
    var gm = se.flatForm(g2, { DOMParser: DP, beadEnds: 'outline' }), og = se.roundForm(se.graphmlCirclesCheck(gm, null, opt), { DOMParser: DP, beadEnds: 'outline' });
    var a4 = se.antennas(og, opt);
    ok(Math.abs(a4[pid] - 10) < 0.05, '4. GraphML file form, on the outlines: opened again with ' + a4[pid]);
  }
});
// 5
var place = function (r, deg, w) { var a = deg * Math.PI / 180, rr = Math.sqrt(r * r - w * w / 4); return { C: [0, 0, r], ac: a, b: [rr * Math.cos(a) - w / 2, rr * Math.sin(a) - w / 2, w, w], c: [rr * Math.cos(a), rr * Math.sin(a)] }; };
var P5 = place(400, -90, 20), sm = Math.asin(10 / 400), th = P5.ac + sm + 10 / 400, o5 = [400 * Math.cos(th) - P5.c[0], 400 * Math.sin(th) - P5.c[1]], t5 = se.tipOf(P5.b, o5, P5.C);
var on = function (P, o) { return Math.abs(Math.hypot(P.c[0] + o[0], P.c[1] + o[1]) - P.C[2]); };
ok(t5 && t5.bent && Math.abs(t5.L - 10) < 0.01 && on(P5, t5.at(30)) < 0.01, '5. radius 400: a bent tip read as bent (' + (t5 && t5.L.toFixed(2)) + '), at 30 still on the circle');
var P6 = place(500, -60, 20), T6 = [-Math.sin(P6.ac), Math.cos(P6.ac)], o6 = [11 * T6[0], 11 * T6[1]], t6 = se.tipOf(P6.b, o6, P6.C), a6 = t6 && t6.at(20);
ok(t6 && !t6.bent && Math.abs(t6.L - 1) < 0.01 && Math.abs(a6[0] * T6[1] - a6[1] * T6[0]) < 0.01 && Math.abs(Math.hypot(a6[0], a6[1]) - 30) < 0.01, '5. radius 500: a straight tip of 1 read as straight, at 20 still on its axis');
var u = fs.readFileSync(path.join(data, 'maps', maps[0]), 'utf8'), ou = opened(u), Pu = parse(ou.g), Cu = se.graphmlCircles(ou.g, opt)[0], mid = Cu.m.filter(function (id) { return /^p/.test(id); })[0];
var tu = tips(Pu, mid), bu = Pu.N[mid], cu = [bu[0] + bu[2] / 2, bu[1] + bu[3] / 2], first = tu[0], e1 = first[0], side = first[1] ? ['tx', 'ty'] : ['sx', 'sy'];
var lev = [Math.sign(first[2] - cu[0]) * (bu[2] / 2 + 10), 0];   // one tip set level, 10 past its side
if (Math.abs(first[3] - cu[1]) > Math.abs(first[2] - cu[0])) lev = [0, Math.sign(first[3] - cu[1]) * (bu[3] / 2 + 10)];
var gm = ou.g.replace(new RegExp('(<edge id="' + e1 + '"[\\s\\S]*?<y:Path )' + side[0] + '="[^"]*" ' + side[1] + '="[^"]*"'), '$1' + side[0] + '="' + lev[0] + '" ' + side[1] + '="' + lev[1] + '"');
if (gm === ou.g) gm = ou.g.replace(new RegExp('(<edge id="' + e1 + '"[\\s\\S]*?<y:Path [^>]*?)' + side[0] + '="[^"]*"([^>]*?)' + side[1] + '="[^"]*"'), '$1' + side[0] + '="' + lev[0] + '"$2' + side[1] + '="' + lev[1] + '"');
var am = se.antennas(gm, opt)[mid], gm2 = se.fit(gm, [{ id: mid, ant: 24 }], opt), Pm = parse(gm2), Cm = [Cu.x, Cu.y, Cu.r];
var Ls = tips(Pm, mid).map(function (q) { var tp = se.tipOf(Pm.N[mid], [q[2] - cu[0], q[3] - cu[1]], Cm); return tp ? Math.round(tp.L * 100) / 100 : null; });
ok(gm !== ou.g && Math.abs(am - 10) < 0.05 && Ls.length >= 2 && Ls.every(function (L) { return Math.abs(L - 24) < 0.05; }), '5. ' + mid + ' with one tip level, one bent: read ' + am + ', 24 typed: every tip ' + Ls.join(' '));
console.log(fails ? fails + ' failed' : 'all passed');
process.exit(fails ? 1 : 0);
