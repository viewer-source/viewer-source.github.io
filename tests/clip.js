// sbgn_edit.js's copy and paste (clipOut, clipIn) on the demo's and the test set's SBGN-ML maps, as the editor does it
// (editor/src/sbcreate.js sbClipIn): a piece of a map (its first glyphs, with a compartment when it has one, and every
// arc between them) cut from the file, pasted into the same map (shifted) and into another map, and the editor's GraphML
// made again from the file with the paste (graphml(s2, g), g the reader's GraphML of the map before). Checks:
//   1. every id of s2 unique; the arcs pasted have both ends among the pasted ids; no id of the map changed;
//   2. each pasted glyph's XML is the copied one with only ids, ends, compartmentRefs, annotation subjects (rdf:about)
//      and places changed (its notes, annotation and extensions as they were); every rdf:about="#id" in the paste names a
//      pasted id where the copy's named a copied one;
//   5. the same piece pasted into a map with glyphs and no arcs keeps its arcs;
//   3. the GraphML made again has a node for each pasted top glyph the reader draws and an edge for each pasted arc
//      between drawn glyphs, and the map's own nodes and edges are drawn as before;
//   4. write(s2, graphml(s2, g)) is s2 (what the editor writes holds the paste as pasted);
//   6. curved lines (the circle maps of test-maps/circles-forgiving and kept-for-tests/circle-*: SBGN-ML's own control
//      points, or the drawing's curve mark): every top glyph copied and pasted into its own map 10 right and down, as
//      sbClipIn does it; each pasted arc's start, bend, control and end points are the original's moved by 10, its edge in
//      the editor's GraphML is a curve where the original's is (QuadCurveEdge, the same straightness), and the file
//      written from that GraphML still holds them so (a pasted curve neither bent out of shape nor made straight).
//   node tests/clip.js [SBGN-ML files or folders ...]   (default: maps/sbgn-ml, test-maps/sbgn-ml)
var fs = require('fs'), path = require('path');
var here = path.join(__dirname, '..'), se = require(path.join(here, 'renderers/converter/sbgn_edit.js'));
var RB = require('./lib/readback.js');
var X = require('@xmldom/xmldom'), DP = X.DOMParser, opt = { DOMParser: DP, XMLSerializer: X.XMLSerializer };
var args = process.argv.slice(2);
var files = [];
var unedited = require('./lib/twins.js').unedited;   // twins as the converter wrote them: left out
(args.length ? args : ['maps/sbgn-ml', 'test-maps/sbgn-ml'].map(function (p) { return path.join(here, p); })).forEach(function walk(p) {
  var st; try { st = fs.statSync(p); } catch (e) { return; }
  if (st.isDirectory()) { if (!/(^|\/)(\.git|node_modules|validation)$/.test(p)) fs.readdirSync(p).sort().forEach(function (f) { walk(path.join(p, f)); }); }
  else if (/\.(sbgn|nwt)$/.test(p) && !unedited(p)) files.push(p);
});
function conv(paths) { return RB.files(paths); }   // as the build reads them
function reread(paths) { return RB.files(paths, true); }   // what the editor wrote, read back as it reopens it
function doc(t) { return new DP().parseFromString(t.replace(/^﻿/, ''), 'application/xml'); }
function all(t, name) { return Array.prototype.slice.call(doc(t).getElementsByTagNameNS('*', name)); }
function ids(t) { var out = []; Array.prototype.forEach.call(doc(t).getElementsByTagName('*'), function (e) { if (e.getAttribute('id') && /^(glyph|arc|port)$/.test(e.localName)) out.push(e.getAttribute('id')); }); return out; }
function kidsOf(e, n) { return Array.prototype.filter.call(e.childNodes, function (c) { return c.nodeType === 1 && (!n || c.localName === n); }); }
function gNodes(g) { var o = {}; all(g, 'node').forEach(function (n) { o[n.getAttribute('id')] = 1; }); return o; }
function gEdges(g) { var o = {}; all(g, 'edge').forEach(function (n) { o[n.getAttribute('id')] = [n.getAttribute('source'), n.getAttribute('target')]; }); return o; }
// the XML with ids, ends, compartmentRefs and places taken out, and spaces between tags: what must stay as copied
function bare(x) {
  x = x.replace(/((?:<(?:[\w.-]+:)?glyph[^>]*class="terminal"[\s\S]*?<\/(?:[\w.-]+:)?glyph>\s*)+)/g, function (run) { return (run.match(/<(?:[\w.-]+:)?glyph[^>]*class="terminal"[\s\S]*?<\/(?:[\w.-]+:)?glyph>/g) || []).sort().join(''); });   // a submap's terminals in any order (the writer orders them)
  return x.replace(/\s(id|source|target|compartmentRef|[\w.-]+:about)="[^"]*"/g, '').replace(/\s(x|y)="[^"]*"/g, '').replace(/\sxmlns(:[\w.-]+)?="[^"]*"/g, '')
    .replace(/<(\/?)[\w.-]+:/g, '<$1').replace(/>\s+</g, '><').replace(/\s+(\/?)>/g, '$1>');
}
function canon(c, xml) {   // the copied XML as the serializer writes it (character references, quotes): compared with what was pasted
  var w = new DP().parseFromString('<w' + c.decl.map(function (d) { return ' ' + d[0] + '="' + d[1] + '"'; }).join('') + '>' + xml + '</w>', 'application/xml');
  return new X.XMLSerializer().serializeToString(kidsOf(w.documentElement)[0]);
}
function piece(s) {   // the glyphs copied: a compartment and what it holds where there is one, else the first five top glyphs
  var d = doc(s), map = kidsOf(d.documentElement, 'map')[0], tops = kidsOf(map, 'glyph').filter(function (g) { return kidsOf(g, 'bbox').length; });
  var comp = tops.filter(function (g) { return g.getAttribute('class') === 'compartment'; })[0];
  var pick = comp ? [comp].concat(tops.filter(function (g) { return g.getAttribute('compartmentRef') === comp.getAttribute('id'); })) : tops.slice(0, 5);
  var more = tops.filter(function (g) { return pick.indexOf(g) < 0; }).slice(0, 4);   // and a few beside it, a process among them where there is one
  return pick.concat(more).map(function (g) { return g.getAttribute('id'); });
}

var bad = 0, n = 0, G0 = conv(files);
files.forEach(function (f, fi) {
  var s = fs.readFileSync(f, 'utf8'), g = G0[fi];
  if (!g) return;
  var name = path.relative(here, f), want = piece(s), c = se.clipOut(s, want, opt);
  if (!c) return;
  n++;
  var fail = function (m) { bad++; console.log('FAIL ' + name + ': ' + m); };
  [['itself', s, g, 20], ['another', files[(fi + 1) % files.length], G0[(fi + 1) % files.length], 300]].forEach(function (q) {
    var t = q[0] === 'itself' ? q[1] : fs.readFileSync(q[1], 'utf8'), gt = q[2];
    if (!gt) return;
    var r;
    try { r = se.clipIn(t, c, { dx: q[3], dy: q[3] }, opt); } catch (e) { return fail(q[0] + ': clipIn threw ' + (e && e.stack || e)); }
    var s2 = r.text, I = ids(s2), seen = {};
    I.forEach(function (i) { if (seen[i]) fail(q[0] + ': id ' + i + ' twice'); seen[i] = 1; });
    ids(t).forEach(function (i) { if (!seen[i]) fail(q[0] + ': id ' + i + ' of the map lost'); });
    var newIds = Object.keys(r.ids).map(function (k) { return r.ids[k]; });
    c.glyphs.forEach(function (it) {
      (it.xml.match(/:about="#([^"]*)"/g) || []).forEach(function (a) {
        var old = /#([^"]*)"/.exec(a)[1];
        if (r.ids[old] == null) return;
        var nu = new RegExp(':about="#' + r.ids[old].replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '"');
        if (!nu.test(s2)) fail(q[0] + ': the annotation about ' + old + ' not about its copy ' + r.ids[old]);
      });
    });
    all(s2, 'arc').forEach(function (a) {
      if (r.arcs.indexOf(a.getAttribute('id')) < 0) return;
      if (newIds.indexOf(a.getAttribute('source')) < 0 || newIds.indexOf(a.getAttribute('target')) < 0) fail(q[0] + ': arc ' + a.getAttribute('id') + ' ends outside the paste');
    });
    // 2. the copied XML as it was
    var byId = {}; all(s2, 'glyph').concat(all(s2, 'arc')).forEach(function (e) { byId[e.getAttribute('id')] = e; });
    c.glyphs.concat(c.arcs).forEach(function (it) {
      if (!it.id) return;
      var e = byId[r.ids[it.id]];
      if (!e) return fail(q[0] + ': ' + it.id + ' not pasted');
      var x = new X.XMLSerializer().serializeToString(e);
      if (bare(x) !== bare(canon(c, it.xml))) { var A = bare(canon(c, it.xml)), B = bare(x), j = 0; while (A[j] === B[j]) j++; fail(q[0] + ": " + it.id + " changed beyond ids and places at " + j + "\n  was " + A.slice(Math.max(0, j - 120), j + 120) + "\n  now " + B.slice(Math.max(0, j - 120), j + 120)); }
    });
    // places moved by dx, dy
    c.glyphs.forEach(function (it) {
      var e = byId[r.ids[it.id]], b = e && kidsOf(e, 'bbox')[0];
      if (b && (Math.abs(parseFloat(b.getAttribute('x')) - it.box[0] - q[3]) > 1e-3 || Math.abs(parseFloat(b.getAttribute('y')) - it.box[1] - q[3]) > 1e-3)) fail(q[0] + ': ' + it.id + ' not moved by ' + q[3]);
    });
    // 3. the GraphML made again
    var g2;
    try { g2 = se.graphml(s2, gt, opt); } catch (e) { return fail(q[0] + ': graphml threw ' + (e && e.stack || e)); }
    var N0 = gNodes(gt), N2 = gNodes(g2), E0 = gEdges(gt), E2 = gEdges(g2), Nc = gNodes(g), Ec = gEdges(g);
    Object.keys(N0).forEach(function (k) { if (!N2[k]) fail(q[0] + ': node ' + k + ' of the map lost'); });
    Object.keys(E0).forEach(function (k) { if (!E2[k]) fail(q[0] + ': edge ' + k + ' of the map lost'); });
    c.glyphs.forEach(function (it) { if (Nc[it.id] && !N2[r.ids[it.id]]) fail(q[0] + ': no node for pasted ' + it.id); });
    c.arcs.forEach(function (it) { if (it.id && Ec[it.id] && !E2[r.ids[it.id]]) fail(q[0] + ': no edge for pasted ' + it.id); });
    // 4. as the editor goes on: the pasted nodes and edges given the copied look (restyleAll, rewidth), the file written
    // from the map as opened with the paste (s2) and that GraphML; every pasted glyph still as copied, of its class, and
    // the GraphML made again from the file written is the one it was written from (a reopen shows the same)
    var M = {}, L = {}, Wd = {}, G = new DP().parseFromString(g, 'application/xml'), byG = {};
    Array.prototype.forEach.call(G.getElementsByTagNameNS('*', 'node'), function (nd) { byG[nd.getAttribute('id')] = nd; });
    Array.prototype.forEach.call(G.getElementsByTagNameNS('*', 'edge'), function (ed) { byG[ed.getAttribute('id')] = ed; });
    var real = function (nd) { var d = Array.prototype.filter.call(nd.childNodes, function (x) { return x.localName === 'data' && x.getElementsByTagNameNS('*', 'Geometry').length; })[0]; return d && Array.prototype.filter.call(d.getElementsByTagNameNS('*', '*'), function (x) { return x.getElementsByTagNameNS('*', 'Geometry').length || Array.prototype.some.call(x.childNodes, function (y) { return y.localName === 'Geometry'; }); }).filter(function (x) { return Array.prototype.some.call(x.childNodes, function (y) { return y.localName === 'Geometry'; }); })[0]; };
    c.all.forEach(function (id) { var nd = byG[id], r0 = nd && nd.localName === 'node' && real(nd); if (r0) { var lk = se.lookOf(r0); delete lk.multimer; M[r0 && r.ids[id]] = lk; } });
    c.arcs.forEach(function (it) { var ed = it.id && byG[it.id]; if (ed) { L[r.ids[it.id]] = se.lineOf(ed); var wd = se.widthOf(ed); if (wd !== 1) Wd[r.ids[it.id]] = wd; } });
    var g3 = se.restyleAll(g2, M, opt, L);
    Object.keys(Wd).forEach(function (k) { g3 = se.rewidth(g3, k, Wd[k], opt); });
    var w;
    try { g3 = se.graphml(se.write(s2, g3, opt), g3, opt); w = se.write(s2, g3, opt); } catch (e) { return fail(q[0] + ': write threw ' + (e && e.stack || e)); }   // the editor's GraphML as a reopen draws it (sbClipIn)
    var byW = {}; all(w, 'glyph').concat(all(w, 'arc')).forEach(function (e) { byW[e.getAttribute('id')] = e; });
    c.glyphs.forEach(function (it) {
      var e = byW[r.ids[it.id]];
      if (!e) return fail(q[0] + ': ' + it.id + ' lost in the file written');
      var x = new X.XMLSerializer().serializeToString(e);
      if (bare(x) !== bare(canon(c, it.xml))) { var A2 = bare(canon(c, it.xml)), B2 = bare(x), j2 = 0; while (A2[j2] === B2[j2]) j2++; fail(q[0] + ': ' + it.id + ' written otherwise at ' + j2 + '\n  was ' + A2.slice(Math.max(0, j2 - 150), j2 + 150) + '\n  now ' + B2.slice(Math.max(0, j2 - 150), j2 + 150)); }
    });
    var g4 = se.graphml(w, g3, opt);
    if (g4 !== g3) { var i = 0; while (g4[i] === g3[i]) i++; fail(q[0] + ': the GraphML of the file written differs at ' + i + ': ' + JSON.stringify(g3.slice(Math.max(0, i - 100), i + 80)) + ' / ' + JSON.stringify(g4.slice(Math.max(0, i - 100), i + 80))); }
  });
});
// 5. a map with glyphs and no arcs (the first map's arcs taken out): the pasted arcs kept
(function () {
  for (var fi = 0; fi < files.length; fi++) {
    var s = fs.readFileSync(files[fi], 'utf8'), c = se.clipOut(s, piece(s), opt);
    if (!c || !c.arcs.length) continue;
    var bare0 = s.replace(/\s*<(?:[\w.-]+:)?arc\b[\s\S]*?<\/(?:[\w.-]+:)?arc>/g, '').replace(/\s*<(?:[\w.-]+:)?arc\b[^>]*\/>/g, '');
    if (/<(?:[\w.-]+:)?arc\b/.test(bare0)) continue;
    var r = se.clipIn(bare0, c, { dx: 10, dy: 10 }, opt), got = (r.text.match(/<(?:[\w.-]+:)?arc\b/g) || []).length;
    if (got !== c.arcs.length) { bad++; console.log('FAIL ' + path.relative(here, files[fi]) + ': into a map with no arcs, ' + got + ' of ' + c.arcs.length + ' arcs pasted'); }
    else console.log('a map with no arcs: ' + got + ' arcs pasted (' + path.relative(here, files[fi]) + ')');
    return;
  }
})();
// 6. curved lines pasted as curves
(function () {
  var roots = [path.join(here, 'test-maps/circles-forgiving'), path.join(here, 'test-maps/kept-for-tests')], cf = [];
  roots.forEach(function (d, k) { try { fs.readdirSync(d).sort().forEach(function (f) { if (/\.sbgn$/.test(f) && (k === 0 || /^circle-/.test(f))) cf.push(path.join(d, f)); }); } catch (e) {} });
  if (!cf.length) { console.log('curved lines: not run (no test-maps/circles-forgiving here)'); return; }
  var YQ = 'http://www.yworks.com/xml/graphml', curved = 0, G1 = conv(cf);
  var quadOf = function (ed) { var q = ed.getElementsByTagNameNS(YQ, 'QuadCurveEdge')[0]; return q ? q.getAttribute('straightness') : null; };
  var places = function (a, d) { var o = []; Array.prototype.forEach.call(a.getElementsByTagNameNS('*', '*'), function (e) { if (/^(start|next|end|point)$/.test(e.localName) && e.getAttribute('x') != null) o.push([e.localName, parseFloat(e.getAttribute('x')) + d, parseFloat(e.getAttribute('y')) + d]); }); return o; };
  var said = function (P) { return P.map(function (q) { return q[0] + ' ' + q[1].toFixed(3) + ' ' + q[2].toFixed(3); }).join(', '); };
  var near = function (P, Q) { return P.length === Q.length && P.every(function (q, j) { return q[0] === Q[j][0] && Math.abs(q[1] - Q[j][1]) < 1e-3 && Math.abs(q[2] - Q[j][2]) < 1e-3; }); };
  cf.forEach(function (f, fi) {
    var s = fs.readFileSync(f, 'utf8'), g = G1[fi], name = path.relative(here, f);
    if (!g) return;
    var fail = function (m) { bad++; console.log('FAIL ' + name + ', curved lines: ' + m); };
    var tops = kidsOf(kidsOf(doc(s).documentElement, 'map')[0], 'glyph').map(function (e) { return e.getAttribute('id'); }), c = se.clipOut(s, tops, opt);
    if (!c || !c.arcs.length) return;
    var G = doc(g), byG = {}, M = {}, L = {};
    Array.prototype.forEach.call(G.getElementsByTagNameNS('*', 'edge'), function (ed) { byG[ed.getAttribute('id')] = ed; });
    var r = se.clipIn(s, c, { dx: 10, dy: 10 }, opt);
    c.arcs.forEach(function (it) { var ed = it.id && byG[it.id]; if (ed) L[r.ids[it.id]] = se.lineOf(ed); });
    var g2 = se.restyleAll(se.graphml(r.text, g, opt), M, opt, L), w = se.write(r.text, g2, opt), g3 = se.graphml(w, g2, opt);
    var A = {}, E = {}; all(w, 'arc').forEach(function (a) { A[a.getAttribute('id')] = a; }); all(g3, 'edge').forEach(function (ed) { E[ed.getAttribute('id')] = ed; });
    c.arcs.forEach(function (it) {
      var o = byG[it.id], nid = r.ids[it.id];
      if (!o || quadOf(o) === null) return;
      curved++;
      if (!E[nid]) return fail(nid + ' has no edge');
      if (quadOf(E[nid]) !== quadOf(o)) fail(nid + ' drawn ' + (quadOf(E[nid]) === null ? 'straight' : 'of straightness ' + quadOf(E[nid])) + ', its original a curve of straightness ' + quadOf(o));
      var want = places(A[it.id], 10), got = places(A[nid], 0);
      if (!near(want, got)) fail(nid + ' written otherwise than ' + it.id + ' moved by 10\n  want ' + said(want) + '\n  got  ' + said(got));
    });
  });
  console.log('curved lines: ' + curved + ' curved arcs pasted on ' + cf.length + ' maps');
  if (!curved) { bad++; console.log('FAIL curved lines: no curved arc found to paste'); }
})();
console.log(n + ' maps, ' + (bad ? bad + ' failed' : 'all ok'));
process.exit(bad ? 1 : 0);
