// Turned processes in the file (book/file-form.md; sbgn_edit flatForm, roundForm, circlesCheck): what is saved holds a
// process on a circle or on its line level or upright, the circle's lines straight; the editor turns them back.
//   1. every map of the data repository's maps/ with a circle or a process on its line, read as the editor reads it
//      (SBGN-ML: sbgnml_read with its beads and circles; GraphML as it is), turned (roundForm) and saved (flatForm, written
//      into the SBGN-ML): each process of a circle and each process on its line with its consumption and production on
//      one axis, level or upright, at its antenna tips; the circle's lines with no bend point and no curve; the circle
//      record and the line's mark kept;
//   2. saved, opened and saved again: the same file byte for byte (after the first save of a map in the earlier form);
//   3. opened from the saved file: every circle kept with all its members, and turned back as the earlier form had it
//      (each end at a turned process within 0.05);
//   4. a process on its line at exactly 45 degrees saved level; at 50 degrees upright; at 40 degrees level.
//   5. a GraphML circle saved on its squares' outlines; 6. renumbered as yEd saves it, its members found again.
//   node tests/file-form.js <clone of the site's data repository>
var fs = require('fs'), path = require('path'), here = path.join(__dirname, '..');
var se = require(path.join(here, 'renderers/converter/sbgn_edit.js')), sr = require(path.join(here, 'renderers/converter/sbgnml_read.js'));
var DP = require('@xmldom/xmldom').DOMParser, opt = { DOMParser: DP };
var data = process.argv[2];
if (!data) { console.log('give the folder of the site\'s data repository'); process.exit(2); }
var fails = 0, ok = function (c, what, more) { console.log((c ? 'ok   ' : 'FAIL ') + what + (c || !more ? '' : '  ' + more)); if (!c) fails++; };
var isSbgn = function (t) { return /<([\w.-]+:)?sbgn[\s>]/.test(t.slice(0, 3000)); };
function opened(t) {   // the editor's text of a file, turned back (sbgn.js and graphml.js open)
  if (isSbgn(t)) { var s = se.circlesCheck(t, null, opt); return { s: s, g: se.roundForm(se.circlesIn(s, se.beadsIn(s, sr.graphml(s, opt).text, opt), opt), opt) }; }
  var o = { DOMParser: DP, beadEnds: 'outline' };
  return { g: se.roundForm(se.graphmlCirclesCheck(t, null, opt), o) };
}
function saved(t) {   // what the editor saves of it unchanged
  var o = opened(t);
  return o.s != null ? se.write(o.s, se.flatForm(se.circlesIn(o.s, o.g, opt), opt), opt) : se.flatForm(o.g, { DOMParser: DP, beadEnds: 'outline' });
}
function most(C) { return C.slice().sort(function (a, b) { return b.m.length - a.m.length; })[0]; }   // the circle with the most members (a circle made by Add circle may hold none yet)
function gOf(t) { return isSbgn(t) ? se.circlesIn(t, se.beadsIn(t, sr.graphml(t, opt).text, opt), opt) : t; }
function parse(g) {   // nodes { id: box }, edges { id: { s, t, off, pts, quad } }
  var d = new DP().parseFromString(g, 'application/xml'), N = {}, E = {};
  Array.prototype.forEach.call(d.getElementsByTagNameNS('*', 'node'), function (n) { var geo = n.getElementsByTagNameNS('*', 'Geometry')[0]; if (geo) N[n.getAttribute('id')] = ['x', 'y', 'width', 'height'].map(function (k) { return +geo.getAttribute(k); }); });
  Array.prototype.forEach.call(d.getElementsByTagNameNS('*', 'edge'), function (e) {
    var p = e.getElementsByTagNameNS('*', 'Path')[0];
    E[e.getAttribute('id')] = { s: e.getAttribute('source'), t: e.getAttribute('target'), off: ['sx', 'sy', 'tx', 'ty'].map(function (k) { return +(p.getAttribute(k) || 0); }), pts: p.getElementsByTagNameNS('*', 'Point').length, quad: e.getElementsByTagNameNS('*', 'QuadCurveEdge').length > 0 };
  });
  return { N: N, E: E };
}
var level = function (o) { return Math.abs(o[0]) < 0.01 || Math.abs(o[1]) < 0.01; };
var maps = fs.readdirSync(path.join(data, 'maps')).filter(function (f) { return /\.(sbgn|graphml)$/.test(f); }).map(function (f) { return path.join(data, 'maps', f); })
  .filter(function (f) { var t = fs.readFileSync(f, 'utf8'); return /<([\w.-]+:)?circle\s|"Circles"|style\.bead|\sbead="/.test(t); });
ok(maps.length >= 2, '1. maps with a circle or a process on its line: ' + maps.map(function (f) { return path.basename(f); }).join(', '));
maps.forEach(function (f) {
  var name = path.basename(f), t = fs.readFileSync(f, 'utf8'), w = saved(t), g = gOf(w), P = parse(g), turned = [], lines = [];
  var C = se.graphmlCircles(g, opt), beads = se.beadIds(g, opt);
  C.forEach(function (c) {
    c.m.forEach(function (id) { if (/Process/.test((g.match(new RegExp('<node id="' + id.replace(/[.]/g, '\\.') + '"[\\s\\S]*?configuration="([^"]*)"')) || [])[1] || '')) turned.push(id); });
    Object.keys(P.E).forEach(function (eid) { var e = P.E[eid]; if (c.m.indexOf(e.s) >= 0 && c.m.indexOf(e.t) >= 0) lines.push(eid); });
  });
  turned = turned.concat(beads);
  var flux = isSbgn(w) ? (w.match(/<arc [^>]*>/g) || []).filter(function (a) { return / class="(consumption|production)"/.test(a); }).map(function (a) { return (a.match(/ id="([^"]*)"/) || [])[1]; }) : null;   // the axis is the consumption's and production's: a modulation's end stays where its author put it
  var bad = turned.filter(function (id) {
    return Object.keys(P.E).some(function (eid) { if (flux && flux.indexOf(eid) < 0) return false; var e = P.E[eid], o = e.s === id ? [e.off[0], e.off[1]] : e.t === id ? [e.off[2], e.off[3]] : null; return o && Math.hypot(o[0], o[1]) > P.N[id][2] / 2 + 0.5 && !level(o); });
  });
  ok(!bad.length, '1. ' + name + ': ' + turned.length + ' processes saved level or upright', bad.join(' '));
  var curved = lines.filter(function (eid) { var e = P.E[eid]; return e.quad || (e.pts && C.some(function (c) { return c.m.indexOf(P.E[eid].s) >= 0 && c.m.indexOf(P.E[eid].t) >= 0; }) && false); });
  var withPts = isSbgn(w) ? (w.match(/<arc [^>]*>[\s\S]*?<\/arc>/g) || []).filter(function (a) { var id = (a.match(/ id="([^"]*)"/) || [])[1]; return lines.indexOf(id) >= 0 && /<next |<point /.test(a); }) : lines.filter(function (eid) { return P.E[eid].pts > 0; });
  ok(!curved.length && !withPts.length, '1. ' + name + ': the circle\'s lines straight (' + lines.length + ')', curved.concat(withPts.map(function (a) { return a.slice(0, 80); })).join(' '));
  var C0 = isSbgn(t) ? se.circlesOf(t, opt) : se.graphmlCircles(t, opt);
  ok(C.length === C0.length && (isSbgn(t) ? se.circlesOf(w, opt).length === C0.length : true) && se.beadIds(gOf(t), opt).length === beads.length, '1. ' + name + ': the circle record and the marks kept (' + C.length + ' circles, ' + beads.length + ' on their line)');
  ok(saved(w) === w, '2. ' + name + ': saved again unchanged, byte for byte');
  var o1 = parse(opened(t).g), o2 = parse(opened(w).g), worst = 0;
  Object.keys(o1.E).forEach(function (eid) {   // the ends at the turned processes (a line's other end may be read back aimed at its node's centre)
    var e = o1.E[eid];
    if (o2.E[eid]) [0, 1].forEach(function (end) { if (turned.indexOf(end ? e.t : e.s) >= 0) [0, 1].forEach(function (k) { worst = Math.max(worst, Math.abs(e.off[2 * end + k] - o2.E[eid].off[2 * end + k])); }); });
  });
  var C2 = isSbgn(w) ? se.circlesOf(se.circlesCheck(w, null, opt), opt) : se.graphmlCircles(se.graphmlCirclesCheck(w, null, opt), opt);
  ok(C2.length === C0.length && C2.every(function (c, k) { return c.m.join() === C0[k].m.join(); }), '3. ' + name + ': opened from the saved file, every circle with all its members');
  ok(worst <= 0.05, '3. ' + name + ': turned back as before (each end within ' + worst.toFixed(3) + ')');
});
// 4. a process on its line at a given angle (a: degrees from level), saved
function beadMap(a) {
  var u = [Math.cos(a * Math.PI / 180), Math.sin(a * Math.PI / 180)], c = [300, 300], L = 150, h = 10 + 10, f = function (v) { return v.toFixed(4); };
  var A = [c[0] - L * u[0], c[1] - L * u[1]], B = [c[0] + L * u[0], c[1] + L * u[1]];
  return '<?xml version="1.0" encoding="UTF-8"?>\n<sbgn xmlns="http://sbgn.org/libsbgn/0.3">\n  <map id="bead" language="process description">\n' +
    '<glyph id="s" class="simple chemical"><label text="S"/><bbox x="' + f(A[0] - 20) + '" y="' + f(A[1] - 20) + '" w="40" h="40"/></glyph>\n' +
    '<glyph id="e" class="simple chemical"><label text="E"/><bbox x="' + f(B[0] - 20) + '" y="' + f(B[1] - 20) + '" w="40" h="40"/></glyph>\n' +
    '<glyph id="p" class="process"><extension><drawing xmlns="https://viewer-source.github.io/ns/drawing" bead="c o 0.5"/></extension><bbox x="290" y="290" w="20" h="20"/>' +
    '<port id="p.1" x="' + f(c[0] - h * u[0]) + '" y="' + f(c[1] - h * u[1]) + '"/><port id="p.2" x="' + f(c[0] + h * u[0]) + '" y="' + f(c[1] + h * u[1]) + '"/></glyph>\n' +
    '<arc id="c" class="consumption" source="s" target="p.1"><start x="' + f(A[0]) + '" y="' + f(A[1]) + '"/><end x="' + f(c[0] - h * u[0]) + '" y="' + f(c[1] - h * u[1]) + '"/></arc>\n' +
    '<arc id="o" class="production" source="p.2" target="e"><start x="' + f(c[0] + h * u[0]) + '" y="' + f(c[1] + h * u[1]) + '"/><end x="' + f(B[0]) + '" y="' + f(B[1]) + '"/></arc>\n  </map>\n</sbgn>\n';
}
[[45, 'level'], [50, 'upright'], [40, 'level'], [-45, 'level'], [135, 'level']].forEach(function (q) {
  var w = saved(beadMap(q[0])), port = (w.match(/<port id="p\.2" x="([-\d.]+)" y="([-\d.]+)"/) || []).slice(1).map(Number), bb = (w.match(/<glyph id="p"[\s\S]*?<bbox x="([-\d.]+)" y="([-\d.]+)" w="([-\d.]+)" h="([-\d.]+)"/) || []).slice(1).map(Number);
  var d = [port[0] - bb[0] - bb[2] / 2, port[1] - bb[1] - bb[3] / 2];
  var is = Math.abs(d[1]) < 0.01 ? 'level' : Math.abs(d[0]) < 0.01 ? 'upright' : 'turned';
  ok(is === q[1] && Math.hypot(d[0], d[1]) > 10, '4. a process on its line at ' + q[0] + ' degrees saved ' + q[1], 'port out at ' + d.map(function (v) { return v.toFixed(2); }).join(', '));
});
// 5. a GraphML map (the folate cycle read into GraphML, its circle as the graph's property): saved with every consumption
//    and production on its square's outline (yEd draws no antenna), level or upright; saved again byte for byte; opened,
//    turned back as the SBGN-ML map is (each end at a process within 0.05)
var fol = maps.filter(function (f) { return /folate/.test(f) && /\.sbgn$/.test(f); })[0];
if (fol) {
  var ts = fs.readFileSync(fol, 'utf8'), tg = se.circlesIn(ts, sr.graphml(ts, opt).text, opt), wg = saved(tg), Pg = parse(wg), cg = most(se.graphmlCircles(wg, opt));
  var procs = cg.m.filter(function (id) { return Pg.N[id] && Pg.N[id][2] === 20 && /Process/.test((wg.match(new RegExp('<node id="' + id + '"[\\s\\S]*?configuration="([^"]*)"')) || [])[1] || ''); }), off = [];
  Object.keys(Pg.E).forEach(function (eid) { var e = Pg.E[eid]; [0, 1].forEach(function (end) { var id = end ? e.t : e.s, o = [e.off[2 * end], e.off[2 * end + 1]]; if (procs.indexOf(id) >= 0 && Math.hypot(o[0], o[1]) > 1 && Math.abs(Math.max(Math.abs(o[0]), Math.abs(o[1])) - Pg.N[id][2] / 2) > 0.01 && Math.abs(Math.max(Math.abs(o[0]), Math.abs(o[1])) - Pg.N[id][3] / 2) > 0.01) off.push(eid); }); });
  ok(procs.length === 3 && !off.length, '5. GraphML: the three processes\' lines end on their squares\' outlines', off.join(' '));
  ok(saved(wg) === wg, '5. GraphML: saved again unchanged, byte for byte');
  var r1 = parse(opened(ts).g), r2 = parse(opened(wg).g), w5 = 0;
  Object.keys(r1.E).forEach(function (eid) { var e = r1.E[eid]; if (r2.E[eid]) [0, 1].forEach(function (end) { if (procs.indexOf(end ? e.t : e.s) >= 0) [0, 1].forEach(function (k) { w5 = Math.max(w5, Math.abs(e.off[2 * end + k] - r2.E[eid].off[2 * end + k])); }); }); });
  ok(w5 <= 0.05, '5. GraphML: turned back as the SBGN-ML map (each end within ' + w5.toFixed(3) + ')');
  // 6. saved back by yEd, which numbers every node again (n0, n1, ...) and keeps the graph's property as it was: the
  //    members found again on the circle by their centres, the circle kept whole and turned back
  var ids = Object.keys(Pg.N), ren = wg;
  ids.forEach(function (id, k) { ren = ren.split('"' + id + '"').join('"n' + k + '"'); });
  var C6 = se.graphmlCircles(se.graphmlCirclesCheck(ren, null, opt), opt), c6 = most(C6);
  ok(C6.length === se.graphmlCircles(wg, opt).length && c6.m.length === cg.m.length && c6.m.every(function (id) { return /^n\d+$/.test(id); }), '6. GraphML renumbered as yEd saves it: the circle kept, its ' + cg.m.length + ' members found again', JSON.stringify(C6));
}
// 7. a modifier aimed at a circle process's centre (its seventh place, core.js hubSides): saved and opened again, still at
//    the centre (flatForm and roundForm put any other modifier on the side facing it)
if (fol) {
  var o7 = opened(fs.readFileSync(fol, 'utf8')), c7 = most(se.circlesOf(o7.s, opt)), mods = (o7.s.match(/<arc [^>]*>/g) || []).filter(function (a) {
    return /class="(catalysis|stimulation|modulation|inhibition|necessary stimulation)"/.test(a) && c7.m.indexOf(((a.match(/ target="([^"]*)"/) || [])[1] || '').split('.')[0]) >= 0;
  }).map(function (a) { return a.match(/ id="([^"]*)"/)[1]; });
  var g7 = o7.g;
  mods.forEach(function (eid) { g7 = g7.replace(new RegExp('(<edge id="' + eid + '"[\\s\\S]*?<y:Path )([^>]*)>'), function (m, a, b) { return a + b.replace(/\btx="[^"]*"/, 'tx="0"').replace(/\bty="[^"]*"/, 'ty="0"') + '>'; }); });
  var w7 = se.write(o7.s, se.flatForm(se.circlesIn(o7.s, g7, opt), opt), opt), back = parse(opened(w7).g), off7 = mods.filter(function (eid) { return !back.E[eid] || Math.hypot(back.E[eid].off[2], back.E[eid].off[3]) > 0.05; });
  ok(mods.length > 0 && !off7.length, '7. ' + mods.length + ' modifiers aimed at their circle process\'s centre: saved and opened, still there', off7.map(function (eid) { return eid + ' ' + back.E[eid].off.slice(2).join(','); }).join(' '));
}
// 8. the same modifiers at a corner of their turned square: saved and opened, still at that corner (the place turned to
//    level in the file and back on opening, with the process)
if (fol) {
  var P8 = parse(o7.g), g8 = o7.g, want = {};
  mods.forEach(function (eid) {
    var pid = P8.E[eid].t, io = {};
    Object.keys(P8.E).forEach(function (k) { var e = P8.E[k]; if (e.s === pid && !io.out) io.out = [e.off[0], e.off[1]]; if (e.t === pid && k !== eid && mods.indexOf(k) < 0 && !io['in']) io['in'] = [e.off[2], e.off[3]]; });
    var v = io['in'] && io.out ? [io.out[0] - io['in'][0], io.out[1] - io['in'][1]] : [1, 0], th = Math.atan2(v[1], v[0]), h = P8.N[pid][2] / 2;
    // the corner farthest off the line from the source to the centre (one on it is read back as aimed at the centre)
    var sb = P8.N[P8.E[eid].s], pb = P8.N[pid], d = [sb[0] + sb[2] / 2 - pb[0] - pb[2] / 2, sb[1] + sb[3] / 2 - pb[1] - pb[3] / 2], dl = Math.hypot(d[0], d[1]) || 1, c = null, cd = -1;
    [[h, -h], [h, h], [-h, h], [-h, -h]].forEach(function (k) {
      var r = [k[0] * Math.cos(th) - k[1] * Math.sin(th), k[0] * Math.sin(th) + k[1] * Math.cos(th)], off = Math.abs(r[0] * d[1] - r[1] * d[0]) / dl;
      if (off > cd) { cd = off; c = r; }
    });
    want[eid] = c;
    g8 = g8.replace(new RegExp('(<edge id="' + eid + '"[\\s\\S]*?<y:Path )([^>]*)>'), function (m, a, b) { return a + b.replace(/\btx="[^"]*"/, 'tx="' + c[0].toFixed(4) + '"').replace(/\bty="[^"]*"/, 'ty="' + c[1].toFixed(4) + '"') + '>'; });
  });
  var w8 = se.write(o7.s, se.flatForm(se.circlesIn(o7.s, g8, opt), opt), opt), b8 = parse(opened(w8).g), off8 = mods.filter(function (eid) { return !b8.E[eid] || Math.hypot(b8.E[eid].off[2] - want[eid][0], b8.E[eid].off[3] - want[eid][1]) > 0.05; });
  ok(mods.length > 0 && !off8.length, '8. ' + mods.length + ' modifiers at a corner of their turned process: saved and opened, still there', off8.map(function (eid) { return eid + ' ' + b8.E[eid].off.slice(2).map(function (v) { return v.toFixed(2); }).join(',') + ' want ' + want[eid].map(function (v) { return v.toFixed(2); }).join(','); }).join(' '));
}
console.log(fails ? fails + ' failed' : 'all passed');
process.exit(fails ? 1 : 0);
