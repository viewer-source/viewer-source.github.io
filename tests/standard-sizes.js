// Standard sizes (the map's right-click on empty space, SBGN-ML maps in Full editing): sbgn_edit.standardSizes on the
// demo's SBGN-ML maps and the outside PD and AF files, and the whole step with the complexes repacked
// (tools/maps/standard-sizes.js standard) on the maps holding complexes. Checks (book/standard-sizes-table.md):
//   1. the scale: the macromolecules' median height 40 (else the biological activities', else the simple chemicals');
//      a compartment's and complex's box, and every other glyph not in the table, the file's times f;
//   2. every kind at its row, its centre the file's times f: macromolecule, nucleic acid feature, unspecified entity,
//      perturbing agent, biological activity 40 high, simple chemical 40 high, phenotype 40, submap 64, tag 32, each at
//      least its standard width and its name's width at 14; process 20, AND, OR, NOT 24, empty set 32;
//   3. state variables 18 high and units of information 15 high (an activity's unit where the editor draws it: 0.3 of
//      the activity's height); a state variable of up to 8 characters one width over the map (active and inactive
//      alike), at least its text at 10 and 7 a side; on an entity's top or bottom, never touching (2 apart);
//   4. a process's or gate's ports 10 from its side, a line's end at such a port there;
//   5. widths 1 or 2 or a heavy one whole; fonts whole; as the reader takes them, every name 14 plain, every state
//      variable's and unit's text 10, AND, OR and NOT's letters 10 plain;
//   6. stable: a second run changes nothing; with the complexes repacked, a map Repack all complexes moves again on a
//      second run (its own rounding to 0.001 aside) is named, not counted as wrong (Repack's own, not this step's);
//   7. the editor's side: the new file opened as the editor opens it draws as the reader's GraphML, and is written back
//      unchanged;
//   8. a map already at the protein scale (f 1: IFN regulation, its genes 96 by 53 in the file) still at the table:
//      its genes 40 high, names 14, AND's letters 10.
//   node tests/standard-sizes.js [SBGN-ML files or folders ...]
var fs = require('fs'), path = require('path');
var here = path.join(__dirname, '..'), se = require(path.join(here, 'renderers/converter/sbgn_edit.js'));
var RB = require('./lib/readback.js'), yr = require(path.join(here, 'renderers/yrender/yrender.js')), STD = require(path.join(here, '..', 'tools/maps/standard-sizes.js'));
var DP = require('@xmldom/xmldom').DOMParser, opt = { DOMParser: DP };
var args = process.argv.slice(2), files = [];
(args.length ? args : ['maps', 'test-maps/sbgn-ml/pd', 'test-maps/sbgn-ml/af'].map(function (p) { return path.join(here, p); })).forEach(function walk(p) {
  var st; try { st = fs.statSync(p); } catch (e) { return; }
  if (st.isDirectory()) { if (!/(^|\/)(validation)$/.test(p)) fs.readdirSync(p).sort().forEach(function (f) { walk(path.join(p, f)); }); }
  else if (/\.sbgn$/.test(p)) files.push(p);
});
var bad = 0, n = 0, maps = 0, f1 = 0, packed = 0, repackMoves = [];
function ok(c, what) { n++; if (!c) { bad++; if (bad < 40) console.log('FAIL ' + what); } }
function kids(el, name) { return Array.prototype.filter.call(el.childNodes, function (c) { return c.nodeType === 1 && (!name || c.localName === name); }); }
function box(el) { var b = kids(el, 'bbox')[0]; return b ? ['x', 'y', 'w', 'h'].map(function (k) { return parseFloat(b.getAttribute(k)); }) : null; }
var ROW = { macromolecule: [80, 40], 'nucleic acid feature': [80, 40], 'unspecified entity': [80, 40], 'perturbing agent': [80, 40], 'biological activity': [80, 40], 'simple chemical': [40, 40], phenotype: [120, 40], submap: [120, 64], tag: [48, 32] };
var FIXED = { process: 20, 'omitted process': 20, 'uncertain process': 20, and: 24, or: 24, not: 24, 'source and sink': 32 };
var NAMED = /^(macromolecule|nucleic acid feature|unspecified entity|perturbing agent|biological activity|simple chemical|phenotype|submap|tag|complex|terminal)$/;
var NW = [278, 278, 355, 556, 556, 889, 667, 191, 333, 333, 389, 584, 278, 333, 278, 278, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 278, 278, 584, 584, 584, 556, 1015, 667, 667, 722, 722, 667, 611, 778,
  722, 278, 500, 667, 556, 833, 722, 778, 667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611, 278, 278, 278, 469, 556, 333, 556, 556, 500, 556, 556, 278, 556, 556, 222, 222, 500, 222, 833, 556, 556,
  556, 556, 333, 500, 278, 556, 500, 722, 500, 500, 500, 334, 260, 334, 584];
function nameW(s) { return Math.max.apply(null, String(s || '').split('\n').map(function (l) { var t = 0; for (var ch of l.trim()) { var c = ch.codePointAt(0); t += c >= 32 && c < 127 ? NW[c - 32] : 556; } return t * 14 / 1000; })); }
function read(s) {   // glyphs by id: { el, box, cls, icon, act, up }; arcs [{ el, source, target }]; ports by id; styles as sbgnml_read takes them
  var doc = new DP().parseFromString(s, 'application/xml'), G = {}, P = [], A = [], ports = {}, font = {}, bold = {};
  Array.prototype.forEach.call(doc.getElementsByTagName('*'), function (e) {
    if (e.localName === 'glyph' && e.getAttribute('id')) {
      var c = e.getAttribute('class') || '', up = e.parentNode, act = up && up.localName === 'glyph' && /^biological activity/.test(up.getAttribute('class') || '') && kids(up, 'glyph').filter(function (q) { return q.getAttribute('class') === 'unit of information'; })[0] === e;
      G[e.getAttribute('id')] = { el: e, box: box(e), cls: c.replace(/ multimer$/, ''), icon: /^(state variable|unit of information)$/.test(c), act: act, up: up };
    }
    if (e.localName === 'arc') A.push({ el: e, source: e.getAttribute('source'), target: e.getAttribute('target') });
    if (e.localName === 'port' && e.getAttribute('id')) ports[e.getAttribute('id')] = { el: e, up: e.parentNode };
    if (/^(start|end|next|port)$/.test(e.localName)) P.push([parseFloat(e.getAttribute('x')), parseFloat(e.getAttribute('y'))]);
    if (e.localName === 'style') {
      var g = kids(e, 'g')[0], ids = (e.getAttribute('idList') || Array.prototype.filter.call(e.attributes, function (a) { return a.localName === 'idList'; }).map(function (a) { return a.value; })[0] || '').split(/\s+/).filter(Boolean);
      var at = function (k) { var a = g && Array.prototype.filter.call(g.attributes, function (x) { return x.localName === k; })[0]; return a ? a.value : null; };
      if (!g) return;
      var fz = at('font-size'), fw = at('font-weight');
      ids.forEach(function (i) { if (fz != null) font[i] = parseFloat(fz); if (fw != null) bold[i] = fw.trim().toLowerCase() === 'bold'; });
    }
  });
  return { G: G, P: P, A: A, ports: ports, font: font, bold: bold };
}
function isTerm(a) { return a.cls === 'terminal' && a.up && a.up.localName === 'glyph' && a.up.getAttribute('class') === 'submap'; }
// a terminal's side of its submap (0 left, 1 right, 2 top, 3 bottom): the one its way points away from, else the nearest
function sideOf(a) {
  var w = { right: 0, left: 1, down: 2, up: 3 }[a.el.getAttribute('orientation') || ''];
  if (w != null) return w;
  var b = a.box, q = box(a.up), d = [b[0] - q[0], q[0] + q[2] - b[0] - b[2], b[1] - q[1], q[1] + q[3] - b[1] - b[3]].map(Math.abs);
  return d.indexOf(Math.min.apply(null, d));
}
function median(a) { a = a.slice().sort(function (x, y) { return x - y; }); return a.length % 2 ? a[(a.length - 1) / 2] : (a[a.length / 2 - 1] + a[a.length / 2]) / 2; }
function near(a, b, e) { return Math.abs(a - b) <= (e || 0.0002) * Math.max(1, Math.abs(a)); }
function d2(svg) { return svg.replace(/-?\d+\.\d+/g, function (v) { return String(Math.round(parseFloat(v) * 100) / 100); }); }
function draw(g) { return d2(yr.render(g, { DOMParser: DP }).svg); }
function label(el) { var l = kids(el, 'label')[0]; return l ? l.getAttribute('text') || '' : ''; }
function checkFile(s, r, name) {
  var A = read(s), Z = read(r.text), f0 = r.f;
  // 1
  var kinds = ['macromolecule', 'biological activity', 'simple chemical'], k = kinds.filter(function (c) { return Object.keys(Z.G).some(function (id) { return Z.G[id].cls === c && Z.G[id].box && Z.G[id].box[3] > 0; }); })[0];
  if (!k) ok(f0 === 1, name + ': f 1 with no protein, activity or chemical');
  var off = Object.keys(A.G).filter(function (id) { var a = A.G[id], z = Z.G[id]; return a.box && !a.icon && !ROW[a.cls] && !FIXED[a.cls] && !isTerm(a) && !(z && z.box && a.box.every(function (v, j) { return near(v * f0, z.box[j], 0.0005) || Math.abs(v * f0 - z.box[j]) < 0.001; })); });
  ok(!off.length, name + ': compartments, complexes and the rest times f (' + off.slice(0, 3).join(', ') + ')');
  // 2
  var wrong = [];
  Object.keys(A.G).forEach(function (id) {
    var a = A.G[id], z = Z.G[id], row = ROW[a.cls], fx = FIXED[a.cls];
    if (!a.box || !(a.box[2] > 0 && a.box[3] > 0) || !(row || fx)) return;
    var c0 = [(a.box[0] + a.box[2] / 2) * f0, (a.box[1] + a.box[3] / 2) * f0], c1 = [z.box[0] + z.box[2] / 2, z.box[1] + z.box[3] / 2];
    var okc = Math.abs(c0[0] - c1[0]) < 0.01 && Math.abs(c0[1] - c1[1]) < 0.01;
    var tb = a.cls === 'submap' && kids(a.el, 'glyph').some(function (c) { return c.getAttribute('class') === 'terminal'; });   // a submap grows taller for terminals on its top and bottom (standardSizes)
    var oks = row ? (tb ? z.box[3] >= row[1] : z.box[3] === row[1]) && z.box[2] >= row[0] && z.box[2] >= nameW(label(a.el)) + 14 - 0.001 : z.box[2] === fx && z.box[3] === fx;
    if (!okc || !oks) wrong.push(id + ' ' + z.box.join(','));
  });
  ok(!wrong.length, name + ': every kind at its row, its centre kept (' + wrong.slice(0, 3).join('; ') + ')');
  // 2b: a submap's terminals on the edge of its new box: inside it, touching the side they sat on (its way), at the same
  // place along that side (as a share of the side, the scaled box's), the lines at them moved with them
  var term = [];
  Object.keys(A.G).forEach(function (id) {
    var a = A.G[id], z = Z.G[id];
    if (!isTerm(a) || !a.box || !z || !z.box) return;
    var o = box(a.up), q = box(z.up), b = z.box, s = sideOf(a);
    if (!o || !q) return;
    var e = 0.01, inside = b[0] >= q[0] - e && b[1] >= q[1] - e && b[0] + b[2] <= q[0] + q[2] + e && b[1] + b[3] <= q[1] + q[3] + e;
    var touch = [Math.abs(b[0] - q[0]), Math.abs(q[0] + q[2] - b[0] - b[2]), Math.abs(b[1] - q[1]), Math.abs(q[1] + q[3] - b[1] - b[3])][s] < e;
    var ra = s < 2 ? (a.box[1] + a.box[3] / 2 - o[1]) / o[3] : (a.box[0] + a.box[2] / 2 - o[0]) / o[2];
    var lo = s < 2 ? q[1] + b[3] / 2 : q[0] + b[2] / 2, hi = s < 2 ? q[1] + q[3] - b[3] / 2 : q[0] + q[2] - b[2] / 2;
    var want = Math.max(lo, Math.min(hi, (s < 2 ? q[1] + ra * q[3] : q[0] + ra * q[2])));
    var along = Math.abs((s < 2 ? b[1] + b[3] / 2 : b[0] + b[2] / 2) - want) < 0.01;
    if (!inside || !touch || !along) term.push(id + ' ' + b.join(',') + ' in ' + q.join(','));
    var dx = b[0] + b[2] / 2 - (a.box[0] + a.box[2] / 2) * f0, dy = b[1] + b[3] / 2 - (a.box[1] + a.box[3] / 2) * f0;
    A.A.forEach(function (x, j) { [['source', 'start'], ['target', 'end']].forEach(function (k) {
      var e0 = x[k[0]] === id && kids(x.el, k[1])[0], e1 = e0 && kids(Z.A[j].el, k[1])[0];
      if (!e1) return;
      if (Math.abs(parseFloat(e1.getAttribute('x')) - parseFloat(e0.getAttribute('x')) * f0 - dx) > 0.01 || Math.abs(parseFloat(e1.getAttribute('y')) - parseFloat(e0.getAttribute('y')) * f0 - dy) > 0.01) term.push(id + ' line ' + x.el.getAttribute('id'));
    }); });
  });
  ok(!term.length, name + ': terminals on their submap\'s edge, the lines at them with them (' + term.slice(0, 3).join('; ') + ')');
  var room = [];   // a submap with terminals on its left or right: wide enough for the deepest of each and its name between them
  Object.keys(Z.G).forEach(function (id) {
    var z = Z.G[id]; if (z.cls !== 'submap' || !A.G[id]) return;
    var d = [0, 0];
    Object.keys(Z.G).forEach(function (k) { var t = Z.G[k]; if (t.up === z.el && isTerm(t) && A.G[k]) { var s = sideOf(A.G[k]); if (s < 2) d[s] = Math.max(d[s], t.box[2]); } });
    if ((d[0] || d[1]) && z.box[2] < d[0] + d[1] + nameW(label(z.el)) + 14 - 0.01) room.push(id + ' ' + z.box[2]);
  });
  ok(!room.length, name + ': a submap wide enough for its terminals and its name between them (' + room.slice(0, 3).join('; ') + ')');
  // 3
  var icons = [], touch = [];
  Object.keys(Z.G).forEach(function (id) { var z = Z.G[id]; if (z.icon && !z.act && z.box && !(z.box[3] === (z.cls === 'state variable' ? 18 : 15))) icons.push(id + ' ' + z.cls + ' ' + z.box[3]); });
  ok(!icons.length, name + ': state variables 18 high, units 15 high (' + icons.slice(0, 3).join(', ') + ')');
  var svw = {}, tight = [];   // the widths of the state variables of 3 to 8 characters; any with less than 7 a side
  Object.keys(Z.G).forEach(function (id) {
    var z = Z.G[id]; if (z.cls !== 'state variable' || !z.box) return;
    var st = kids(z.el, 'state')[0], v = st ? (st.getAttribute('value') || '') + (st.getAttribute('variable') ? '@' + st.getAttribute('variable') : '') : '', n = Array.from(v).length;
    if (n > 2 && n <= 8) svw[z.box[2]] = v;
    if (n > 2 && z.box[2] < nameW(v) * 10 / 14 + 14 - 0.01) tight.push(id + ' ' + v + ' ' + z.box[2]);
  });
  ok(Object.keys(svw).length <= 1, name + ': state variables of 3 to 8 characters one width (' + JSON.stringify(svw) + ')');
  ok(!tight.length, name + ': 7 a side beside a state variable\'s text (' + tight.slice(0, 3).join(', ') + ')');
  Object.keys(Z.G).forEach(function (id) { var z = Z.G[id], a = z.act && box(z.up); if (a && z.box) ok(near(z.box[3], a[3] * 0.3, 0.001), name + ': ' + id + ' at the editor\'s unit height'); });
  Object.keys(Z.G).forEach(function (id) {
    var z = Z.G[id]; if (!ROW[z.cls]) return;
    var b = z.box, I = kids(z.el, 'glyph').map(box).filter(function (q, j) { return q && !(z.cls === 'biological activity' && j === 0); });
    [b[1], b[1] + b[3]].forEach(function (yy) {
      var L = I.filter(function (q) { return Math.abs(q[1] + q[3] / 2 - yy) < 1; }).sort(function (p, q) { return p[0] - q[0]; });
      L.forEach(function (q, j) { if (j && L[j - 1][0] + L[j - 1][2] + 2 > q[0] + 0.01) touch.push(id); });
    });
  });
  ok(!touch.length, name + ': an entity\'s icons along a side never touch (' + touch.slice(0, 3).join(', ') + ')');
  // 4
  var stub = [];
  Object.keys(Z.ports).forEach(function (pid) {
    var p = Z.ports[pid], g = p.up && Z.G[p.up.getAttribute('id')];
    if (!g || !FIXED[g.cls] || g.cls === 'source and sink') return;
    var x = parseFloat(p.el.getAttribute('x')), y = parseFloat(p.el.getAttribute('y')), b = g.box, dx = x - b[0] - b[2] / 2, dy = y - b[1] - b[3] / 2;
    if (Math.abs(dx) < 1e-6 && Math.abs(dy) < 1e-6) return;
    var d = Math.abs(dx) >= Math.abs(dy) ? Math.abs(dx) - b[2] / 2 : Math.abs(dy) - b[3] / 2;
    if (Math.abs(d - 10) > 0.001) stub.push(pid + ' ' + d.toFixed(2));
    Z.A.forEach(function (a) { [['source', 'start'], ['target', 'end']].forEach(function (q) { var e = kids(a.el, q[1])[0], a0 = A.A[Z.A.indexOf(a)], e0 = a0 && kids(a0.el, q[1])[0], p0 = A.ports[pid];
      if (a[q[0]] !== pid || !e || !e0 || !p0) return;
      var was = Math.abs(parseFloat(e0.getAttribute('x')) - parseFloat(p0.el.getAttribute('x'))) < 1e-3 && Math.abs(parseFloat(e0.getAttribute('y')) - parseFloat(p0.el.getAttribute('y'))) < 1e-3;
      if (was && (Math.abs(parseFloat(e.getAttribute('x')) - x) > 1e-3 || Math.abs(parseFloat(e.getAttribute('y')) - y) > 1e-3)) stub.push(pid + ' line ' + a.el.getAttribute('id')); }); });
  });
  ok(!stub.length, name + ': ports 10 from their side, the lines at them with them (' + stub.slice(0, 3).join(', ') + ')');
  ok(A.P.length === Z.P.length, name + ': as many points');
  // 5
  var widths = (r.text.match(/\b(stroke-width|strokeWidth)="([^"]*)"/g) || []).map(function (x) { return x.split('"')[1]; });
  ok(widths.every(function (w) { return /^[1-9]\d*$/.test(w); }), name + ': widths whole numbers (' + widths.filter(function (w) { return !/^[1-9]\d*$/.test(w); }).slice(0, 3) + ')');
  var fonts = (r.text.match(/\b(font-size|fontSize)="([^"]*)"/g) || []).map(function (x) { return x.split('"')[1]; });
  ok(fonts.every(function (w) { return /^[1-9]\d*$/.test(w); }), name + ': fonts whole numbers');
  var fw = [];
  Object.keys(Z.G).forEach(function (id) {
    var z = Z.G[id], want = z.icon ? 10 : /^(and|or|not)$/.test(z.cls) ? 10 : NAMED.test(z.cls) && label(z.el).trim() ? 14 : null;
    if (want == null) return;
    if (Z.font[id] !== want || (!z.icon && Z.bold[id])) fw.push(id + ' ' + Z.font[id] + (Z.bold[id] ? ' bold' : ''));
  });
  ok(!fw.length, name + ': names 14 plain, icons 10, gate letters 10 plain (' + fw.slice(0, 3).join(', ') + ')');
  return Z;
}
files.forEach(function (f) {
  var s = fs.readFileSync(f, 'utf8'), name = path.relative(here, f), r;
  if (!RB.graphmlOr(s)) return;   // a file the editor does not open
  try { r = se.standardSizes(s, opt); } catch (e) { ok(false, name + ': ' + e.message); return; }
  maps++; if (r.f === 1) f1++;
  var Z = checkFile(s, r, name);
  // 6
  ok(se.standardSizes(r.text, opt).text === r.text, name + ': a second run changes nothing');
  var whole = STD.standard(s);
  if (whole.packed) {   // Repack all complexes rounds its numbers to 0.001: a second run may move a member by that
    packed++;
    var w2 = STD.standard(whole.text).text, nums = function (x) { return x.match(/-?\d+(\.\d+)?/g) || []; }, a1 = nums(whole.text), a2 = nums(w2);
    if (!(a1.length === a2.length && a1.every(function (v, j) { return Math.abs(parseFloat(v) - parseFloat(a2[j])) <= 0.0021; }))) { repackMoves.push(name); console.log('note ' + name + ': Repack all complexes moves members again on a second run'); }
  }
  // 7
  if (r.text === s) return;
  var own = function (t, g) { return se.backgroundIn(t, se.circlesIn(t, se.beadsIn(t, g, opt), opt), opt); }, gr = RB.graphmlOr(r.text);
  ok(!!gr, name + ': the new file read');
  if (!gr) return;
  var g2 = se.graphml(r.text, gr, opt); gr = own(r.text, gr);
  ok(draw(g2) === draw(gr), name + ': the editor draws the new file as the reader does');
  ok(se.write(r.text, g2, opt) === r.text, name + ': written back unchanged');
  // 8
  if (/ifn-regulation-lines-2\.sbgn$/.test(f)) {
    var genes = Object.keys(Z.G).filter(function (id) { return Z.G[id].cls === 'nucleic acid feature'; });
    ok(r.f === 1 && genes.length && genes.every(function (id) { return Z.G[id].box[3] === 40 && Z.font[id] === 14; }), name + ': at the protein scale already, its genes 40 high with names 14');
    ok(Object.keys(Z.G).some(function (id) { return Z.G[id].cls === 'and' && Z.font[id] === 10 && !Z.bold[id]; }), name + ': AND\'s letters 10 plain');
  }
});
console.log(maps + ' maps (' + f1 + ' at f 1, ' + packed + ' repacked, ' + repackMoves.length + ' moved again by a second repack), ' + n + ' checks, ' + (bad ? bad + ' failed' : 'all ok'));
process.exit(bad ? 1 : 0);
