// The bead on CellDesigner maps (notes/process-on-line/cd-hold.md): cd_edit read with holds, the edit points on the line
// round a reaction's square (its hold) left out of the GraphML and written again with the fewest points that keep the
// square where it is.
//   node tests/cd-hold.js <the data repository's clone> [<test file>]
// 1. every CellDesigner file of the data repository written back with holds and no move: the same text as without
// 2. the hold left out of the GraphML (|a ends before the run, |b starts after it)
// 3. on the test file (a straight line, the square held at 0.3 by two points): slides to 0.5, 0.8 and 0.3 + 2 units off
//    the middle, an end moved, a bend point added on the run, each written and read back
// 4. a reaction with an added product: a slide writes two points, the square where it was slid
// 5. every file's map moved whole (each node and bend point by the same step, as Select all and an arrow key): only
//    numbers change in its reactions, a hold kept as it was (rcd_ANTIOXIDANT_RESPONSE, a MINERVA file: re73's run takes in
//    its product's end, and the move wrote its hold again with one point more)
// 6. one node moved to x = -500 and the map drawn three times as the editor chains its drawings (celldesigner.js cdRedraw:
//    the file drawn made the base; drawn out of negative places, the GraphML made in the file's own places): the layers
//    (free texts, backgrounds) and the reactions the same from the first drawing to the third
var fs = require('fs'), path = require('path');
var here = path.join(__dirname, '..'), ed = require(path.join(here, 'renderers/converter/cd_edit.js'));
var DP = require('@xmldom/xmldom').DOMParser, o = { DOMParser: DP }, H = { DOMParser: DP, holds: true };
var data = process.argv[2], kept = data && path.join(data, 'test-maps/check-files/process-on-line-cd-v01.xml');   // the copy in the data clone, for the run on GitHub
var test = process.argv[3] || (kept && fs.existsSync(kept) ? kept : path.join(here, '..', 'notes/process-on-line/process-on-line-cd-v01.xml'));
if (!data) { console.error('usage: node tests/cd-hold.js <the data repository clone> [<test file>]'); process.exit(2); }
var fail = 0, pass = 0;
function ok(c, what) { if (c) pass++; else { fail++; console.log('FAIL ' + what); } }
function files(d, out) {
  fs.readdirSync(d, { withFileTypes: true }).forEach(function (e) {
    var p = path.join(d, e.name);
    if (e.isDirectory()) { if (e.name !== '.git') files(p, out); }
    else if (/\.xml$/.test(e.name)) out.push(p);
  });
  return out;
}
function rxs(t) {   // the reactions as lines() reads them, by id
  var d = ed.drawing(t, o), all = d.model.getElementsByTagName('reaction'), out = {};
  for (var i = 0; i < all.length; i++) { var r = null; try { r = ed.lines(d, all[i]); } catch (e) { r = null; } if (r) out[r.id] = r; }
  return out;
}
function setGeo(g, id, c) {   // the node id's box centred at c, marked slid
  var re = new RegExp('<node id="' + id.replace(/[|]/g, '\\|') + '">(<data key="d6"><y:GenericNode configuration="com.yworks.sbgn.Process"><y:Geometry) x="[^"]*" y="[^"]*"');
  if (!re.test(g)) throw new Error('no node ' + id);
  return g.replace(re, '<node slid="1" id="' + id + '">$1 x="' + (c[0] - 5) + '" y="' + (c[1] - 5) + '"');
}
function moveNode(g, id, dx, dy) {
  var re = new RegExp('(<node id="' + id + '"><data key="d6">(?:<y:\\w+[^>]*>)*?<y:Geometry) x="([^"]*)" y="([^"]*)"');
  var m = re.exec(g); if (!m) throw new Error('no node ' + id);
  return g.replace(re, m[1] + ' x="' + (+m[2] + dx) + '" y="' + (+m[3] + dy) + '"');
}
function addBend(g, eid, P) {   // a bend point put last on line eid
  var re = new RegExp('(<edge id="' + eid.replace(/[|]/g, '\\|') + '"[^>]*><data key="d10"><y:PolyLineEdge><y:Path [^>]*)(/>|>([\\s\\S]*?)</y:Path>)');
  var m = re.exec(g); if (!m) throw new Error('no edge ' + eid);
  var head = m[1], inner = m[2] === '/>' ? '' : m[3];
  return g.replace(re, head + '>' + inner + '<y:Point x="' + P[0] + '" y="' + P[1] + '"/></y:Path>');
}
function frac(r) {   // the square's place as a fraction of its run, and the run's length
  var A = r.line[r.run[0]], B = r.line[r.run[1]], D = [B[0] - A[0], B[1] - A[1]], L = Math.hypot(D[0], D[1]);
  return [((r.sq[0] - A[0]) * D[0] + (r.sq[1] - A[1]) * D[1]) / (L * L), L, A, B];
}
function holdsOf(r) { return r.run[1] - r.run[0] - 1; }
function slide(t, rid, f) {   // the square slid to fraction f of its run: the file written, read again
  var r = rxs(t)[rid], q = frac(r), g = ed.graphml(t, null, H), c = [q[2][0] + f * (q[3][0] - q[2][0]), q[2][1] + f * (q[3][1] - q[2][1])];
  return ed.place(t, setGeo(g, rid + '|proc', c), H)[0];
}

// 1 and 2
var seen = new Set(), n = 0, held = 0;
files(data, []).forEach(function (f) {
  var t = fs.readFileSync(f, 'utf8');
  if (!/<sbml[\s>]/.test(t.slice(0, 3000)) || t.indexOf('celldesigner') < 0 || seen.has(t)) return;
  seen.add(t);
  var plain, withH, g;
  try { plain = ed.place(t, ed.graphml(t, null, o), o)[0]; } catch (e) { return; }   // a file the editor does not open
  g = ed.graphml(t, null, H); withH = ed.place(t, g, H)[0]; n++;
  ok(withH === plain, path.basename(f) + ': written back with holds the same as without');
  var R = rxs(t);
  Object.keys(R).forEach(function (id) {
    var r = R[id];
    if (!r.glyph || !holdsOf(r)) return;
    held++;
    var a = new RegExp('<edge id="' + id.replace(/[|.*+?^${}()[\]\\]/g, '\\$&') + '\\|a"[^>]*>[\\s\\S]*?</edge>').exec(g), pts = a ? (a[0].match(/<y:Point /g) || []).length : -1;
    ok(pts === r.run[0], path.basename(f) + ' ' + id + ': |a keeps ' + r.run[0] + ' points, has ' + pts);
  });
});
console.log(n + ' files, ' + held + ' held reactions');

// 3: the test file, re_p, A to B straight, the square at 0.3 by points at 0.15 and 0.45
var t0 = fs.readFileSync(test, 'utf8'), r0 = rxs(t0).re_p, q0 = frac(r0);
ok(holdsOf(r0) === 2 && q0[0] < 0.4, 'test file: two points hold the square off the middle (' + holdsOf(r0) + ', ' + q0[0].toFixed(3) + ' of the run between the outlines)');
var t5 = slide(t0, 're_p', 0.5), r5 = rxs(t5).re_p;
ok(r5.bends.length === 0 && Math.abs(frac(r5)[0] - 0.5) < 0.01, 'slid to the middle: no point (' + r5.bends.length + ')');
var t8 = slide(t0, 're_p', 0.8), r8 = rxs(t8).re_p;
ok(r8.bends.length === 1 && Math.abs(frac(r8)[0] - 0.8) < 0.01, 'slid to 0.8: one point (' + r8.bends.length + ', ' + frac(r8)[0].toFixed(3) + ')');
var t3 = slide(t0, 're_p', 0.3), r3 = rxs(t3).re_p;
ok(r3.bends.length === 1 && Math.abs(frac(r3)[0] - 0.3) < 0.01, 'slid to 0.3: one point where there were two (' + r3.bends.length + ')');
var near = 0.5 - 2 / q0[1], tn = slide(t0, 're_p', near), rn = rxs(tn).re_p;
ok(rn.bends.length === 0, 'slid to 2 units off the middle: no point (' + rn.bends.length + ')');
var tf = slide(t0, 're_p', 0.0), rf = rxs(tf).re_p;
ok(Math.abs(frac(rf)[0] * frac(rf)[1] - 15) < 0.5, 'slid past the start: held 15 from the run\'s end (' + (frac(rf)[0] * frac(rf)[1]).toFixed(1) + ')');
// the end B moved down: the hold made again with one point, the square at 0.3 of the new run
var gB = moveNode(ed.graphml(t0, null, H), 'sa_b', 0, 120), tB = ed.place(t0, gB, H)[0], rB = rxs(tB).re_p;
ok(rB.bends.length === 1 && Math.abs(frac(rB)[0] - q0[0]) < 0.01, 'an end moved: the fraction kept with one point (' + rB.bends.length + ', ' + frac(rB)[0].toFixed(3) + ')');
// the end B moved on a held file only after the hold is written once: untouched otherwise
var gU = moveNode(ed.graphml(t0, null, H), 'sa_a', 0, 0), tU = ed.place(t0, gU, H)[0];
ok(tU === t0, 'nothing moved: the file as it was');
// a bend point added on the run between the start and the square (at 0.1): the square keeps its place
var P1 = [q0[2][0] + 0.1 * (q0[3][0] - q0[2][0]), q0[2][1] + 0.1 * (q0[3][1] - q0[2][1])];
var tK = ed.place(t0, addBend(ed.graphml(t0, null, H), 're_p|a', P1), H)[0], rK = rxs(tK).re_p;
ok(Math.hypot(rK.sq[0] - r0.sq[0], rK.sq[1] - r0.sq[1]) < 0.5, 'a bend point added on the run: the square stays (' + Math.hypot(rK.sq[0] - r0.sq[0], rK.sq[1] - r0.sq[1]).toFixed(2) + ' off)');
// a point on the line is a hold to CellDesigner's file: read back as one (the editor offers no Add bend point there)
ok(rK.run[0] === 0, 'a point added on the run is read back as a hold (' + rK.run + ')');
// a bend point dragged off the run (as a drag on the line makes): the run starts there, the square at its fraction
var P2 = [P1[0] - 40 * (q0[3][1] - q0[2][1]) / q0[1], P1[1] + 40 * (q0[3][0] - q0[2][0]) / q0[1]];
var tO = ed.place(t0, addBend(ed.graphml(t0, null, H), 're_p|a', P2), H)[0], rO = rxs(tO).re_p;
ok(rO.run[0] === 1 && Math.abs(frac(rO)[0] - q0[0]) < 0.01, 'a bend point off the run: it starts the run, the fraction kept (' + rO.run + ', ' + frac(rO)[0].toFixed(3) + ')');

// 4: a reaction with an added product or reactant and a long straight run
var pick = null;
Array.from(seen).some(function (t) {
  var R = rxs(t);
  return Object.keys(R).some(function (id) {
    var r = R[id];
    if (!r.glyph || !r.links.length || !r.mods || frac(r)[1] < 200 || holdsOf(r)) return false;
    try { if (ed.place(t, ed.graphml(t, null, o), o)[0] !== t) return false; } catch (e) { return false; }
    pick = [t, id]; return true;
  });
});
ok(!!pick, 'a reaction with an added reactant or product and a run of 200 or more found');
if (pick) {
  var tL = slide(pick[0], pick[1], 0.3), rL = rxs(tL)[pick[1]];
  ok(holdsOf(rL) === 2 && Math.abs(frac(rL)[0] - 0.3) < 0.01, pick[1] + ' with an added line, slid to 0.3: two points (' + holdsOf(rL) + ', ' + frac(rL)[0].toFixed(3) + ')');
}

// 5: the whole map moved by one step: only numbers change in any reaction
var num = /-?\d+(\.\d+)?([eE]-?\d+)?/g, words = function (x) { return x.replace(num, '#'); }, moves = 0;
seen.forEach(function (t) {
  var g; try { g = ed.graphml(t, null, H); } catch (e) { return; }   // a file the editor does not open
  g = g.replace(/(<y:Geometry [^>]*?\bx=")([-\d.eE]+)("[^>]*?\by=")([-\d.eE]+)/g, function (m, a, x, b, y) { return a + (+x + 10) + b + (+y + 6); })
    .replace(/(<y:Point x=")([-\d.eE]+)(" y=")([-\d.eE]+)/g, function (m, a, x, b, y) { return a + (+x + 10) + b + (+y + 6); });
  var w; try { w = ed.place(t, g, H)[0]; } catch (e) { return; }
  moves++;
  var A = {}, B = {}, bad = [];
  t.replace(/<reaction [^>]*id="([^"]+)"[\s\S]*?<\/reaction>/g, function (m, id) { A[id] = m; });
  w.replace(/<reaction [^>]*id="([^"]+)"[\s\S]*?<\/reaction>/g, function (m, id) { B[id] = m; });
  Object.keys(A).forEach(function (id) { if (B[id] && words(A[id]) !== words(B[id])) bad.push(id); });
  var nm = (/<model [^>]*id="([^"]*)"/.exec(t) || [])[1] || '?';
  ok(!bad.length, 'moved whole (' + nm + '): only numbers change in its reactions, changed beyond: ' + bad.slice(0, 5).join(' '));
});
console.log(moves + ' maps moved whole');

// 6: drawn out of negative places, three times as cdRedraw chains them
var HF = { DOMParser: DP, holds: true, fit: true }, chained = 0, drift = [];
seen.forEach(function (t) {
  try {
    var g = ed.graphml(t, null, HF), m = /<node id="([^"|]+)"><data key="d6"><y:GenericNode[^>]*><y:Geometry x="([-\d.eE]+)"/.exec(g);
    if (!m) return;
    var base = t, text = g.replace(m[0], m[0].replace('x="' + m[2] + '"', 'x="-500"')), out = [];
    for (var k = 0; k < 3; k++) {
      var p = ed.place(base, text, HF);
      if (p[1][0] || p[1][1]) { text = ed.graphml(p[0], null, HF); p = ed.place(p[0], text, HF); }
      text = ed.graphml(p[0], p[1], HF); base = p[0]; out.push(p[0]);
    }
    chained++;
    var lay = /<celldesigner:listOfLayers>[\s\S]*?<\/celldesigner:listOfLayers>/, R0 = {}, R2 = {};
    out[0].replace(/<reaction [^>]*id="([^"]+)"[\s\S]*?<\/reaction>/g, function (x, id) { R0[id] = x; });
    out[2].replace(/<reaction [^>]*id="([^"]+)"[\s\S]*?<\/reaction>/g, function (x, id) { R2[id] = x; });
    if ((lay.exec(out[0]) || [''])[0] !== (lay.exec(out[2]) || [''])[0] || Object.keys(R0).some(function (id) { return R0[id] !== R2[id]; })) drift.push((/<model [^>]*id="([^"]*)"/.exec(t) || [])[1] || '?');
  } catch (e) { /* a file the editor does not open */ }
});
ok(!drift.length, 'drawn out of negative places three times: layers and reactions the same (' + chained + ' maps), drifting: ' + drift.slice(0, 5).join(' '));
console.log(pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
