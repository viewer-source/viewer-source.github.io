// Standard sizes (the map's right-click on empty space, SBGN-ML maps in Full editing): sbgn_edit.standardSizes on the
// demo's SBGN-ML maps and the outside PD and AF files. Checks:
//   1. the macromolecules' median height is 40 (else the biological activities', else the simple chemicals'), and every
//      other glyph's box, arc point and port is the file's times f (state variables and units aside);
//   2. widths in the styles 1 or 2, or a heavy one (2.5 times the commonest or more) a whole number; fonts whole numbers;
//   3. the state variables of one height (a circle, a text of up to two characters, one size), the units of information
//      of one height (the map's commonest after scaling);
//      an activity's unit where the editor draws it (sbgn_edit's afUnitBox: 0.3 of the activity's height);
//   4. stable: a second run changes nothing;
//   5. the editor's side: the new file opened as the editor opens it (graphml(new file, the reader's GraphML of it), with
//      the drawing records only the editor reads) draws as the reader's GraphML, and write(new file, it) is the new file;
//   6. the samples made at the protein scale by hand (their "lines 2" copies, made by the rule this replaces) again by
//      the function from the figure's copy: every glyph not a state variable or unit at the same box (0.05).
//   node tests/standard-sizes.js [SBGN-ML files or folders ...]
var fs = require('fs'), path = require('path');
var here = path.join(__dirname, '..'), se = require(path.join(here, 'renderers/converter/sbgn_edit.js'));
var RB = require('./lib/readback.js'), yr = require(path.join(here, 'renderers/yrender/yrender.js'));
var DP = require('@xmldom/xmldom').DOMParser, opt = { DOMParser: DP };
var args = process.argv.slice(2), files = [];
(args.length ? args : ['maps', 'test-maps/sbgn-ml/pd', 'test-maps/sbgn-ml/af'].map(function (p) { return path.join(here, p); })).forEach(function walk(p) {
  var st; try { st = fs.statSync(p); } catch (e) { return; }
  if (st.isDirectory()) { if (!/(^|\/)(validation)$/.test(p)) fs.readdirSync(p).sort().forEach(function (f) { walk(path.join(p, f)); }); }
  else if (/\.sbgn$/.test(p)) files.push(p);
});
var bad = 0, n = 0, maps = 0;
function ok(c, what) { n++; if (!c) { bad++; if (bad < 40) console.log('FAIL ' + what); } }
function kids(el, name) { return Array.prototype.filter.call(el.childNodes, function (c) { return c.nodeType === 1 && (!name || c.localName === name); }); }
function box(el) { var b = kids(el, 'bbox')[0]; return b ? ['x', 'y', 'w', 'h'].map(function (k) { return parseFloat(b.getAttribute(k)); }) : null; }
function read(s) {   // glyphs by id: { el, box, cls, icon (a state variable or unit), act (an activity's first unit) }; points: [[x, y], ...]
  var doc = new DP().parseFromString(s, 'application/xml'), G = {}, P = [];
  Array.prototype.forEach.call(doc.getElementsByTagName('*'), function (e) {
    if (e.localName === 'glyph' && e.getAttribute('id')) {
      var c = e.getAttribute('class') || '', up = e.parentNode, act = up && up.localName === 'glyph' && /^biological activity/.test(up.getAttribute('class') || '') && kids(up, 'glyph').filter(function (q) { return q.getAttribute('class') === 'unit of information'; })[0] === e;
      G[e.getAttribute('id')] = { el: e, box: box(e), cls: c.replace(/ multimer$/, ''), icon: /^(state variable|unit of information)$/.test(c), act: act, up: up };
    }
    if (/^(start|end|next|port)$/.test(e.localName)) P.push([parseFloat(e.getAttribute('x')), parseFloat(e.getAttribute('y'))]);
  });
  return { G: G, P: P, doc: doc };
}
function median(a) { a = a.slice().sort(function (x, y) { return x - y; }); return a.length % 2 ? a[(a.length - 1) / 2] : (a[a.length / 2 - 1] + a[a.length / 2]) / 2; }
function near(a, b, e) { return Math.abs(a - b) <= (e || 0.0002) * Math.max(1, Math.abs(a)); }
function d2(svg) { return svg.replace(/-?\d+\.\d+/g, function (v) { return String(Math.round(parseFloat(v) * 100) / 100); }); }
function draw(g) { return d2(yr.render(g, { DOMParser: DP }).svg); }
files.forEach(function (f) {
  var s = fs.readFileSync(f, 'utf8'), name = path.relative(here, f), r;
  if (!RB.graphmlOr(s)) return;   // a file the editor does not open
  try { r = se.standardSizes(s, opt); } catch (e) { ok(false, name + ': ' + e.message); return; }
  maps++;
  var A = read(s), Z = read(r.text), f0 = r.f;
  // 1
  var kinds = ['macromolecule', 'biological activity', 'simple chemical'], k = kinds.filter(function (c) { return Object.keys(Z.G).some(function (id) { return Z.G[id].cls === c && Z.G[id].box && Z.G[id].box[3] > 0; }); })[0];
  if (k) ok(near(median(Object.keys(Z.G).filter(function (id) { return Z.G[id].cls === k && Z.G[id].box[3] > 0; }).map(function (id) { return Z.G[id].box[3]; })), 40, 0.001), name + ': the ' + k + "s' median height 40");
  else ok(f0 === 1, name + ': f 1 with no protein, activity or chemical');
  var off = Object.keys(A.G).filter(function (id) { var a = A.G[id], z = Z.G[id]; return a.box && !a.icon && !(z && z.box && a.box.every(function (v, j) { return near(v * f0, z.box[j], 0.0005) || Math.abs(v * f0 - z.box[j]) < 0.001; })); });
  ok(!off.length, name + ': every glyph times f (' + off.slice(0, 3).join(', ') + ')');
  ok(A.P.length === Z.P.length && A.P.every(function (p, j) { return Math.abs(p[0] * f0 - Z.P[j][0]) < 0.001 + 0.0002 * Math.abs(p[0] * f0) && Math.abs(p[1] * f0 - Z.P[j][1]) < 0.001 + 0.0002 * Math.abs(p[1] * f0); }), name + ': every arc point and port times f');
  // 2
  var widths = (r.text.match(/\b(stroke-width|strokeWidth)="([^"]*)"/g) || []).map(function (x) { return x.split('"')[1]; });
  ok(widths.every(function (w) { return /^[1-9]\d*$/.test(w); }), name + ': widths whole numbers (' + widths.filter(function (w) { return !/^[1-9]\d*$/.test(w); }).slice(0, 3) + ')');
  var fonts = (r.text.match(/\b(font-size|fontSize)="([^"]*)"/g) || []).map(function (x) { return x.split('"')[1]; });
  ok(fonts.every(function (w) { return /^[1-9]\d*$/.test(w); }), name + ': fonts whole numbers');
  // 3
  var hOf = function (c, circ) { var hs = {}; Object.keys(Z.G).forEach(function (id) { var z = Z.G[id], st = c === 'state variable' && kids(z.el, 'state')[0], tx = st ? (st.getAttribute('value') || '') + (st.getAttribute('variable') ? '@' + st.getAttribute('variable') : '') : '';
    if (z.icon && !z.act && z.cls === c && z.box && (circ == null || (Array.from(tx).length <= 2) === circ)) hs[(circ ? Math.round(z.box[2] * 100) / 100 + ' x ' : '') + Math.round(z.box[3] * 100) / 100] = 1; }); return Object.keys(hs); };
  ok(hOf('state variable', false).length <= 1, name + ': state variables of one height (' + hOf('state variable', false) + ')');
  ok(hOf('state variable', true).length <= 1, name + ': state variable circles of one size (' + hOf('state variable', true) + ')');
  ok(hOf('unit of information').length <= 1, name + ': units of information of one height (' + hOf('unit of information') + ')');
  Object.keys(Z.G).forEach(function (id) { var z = Z.G[id], a = z.act && box(z.up); if (a && z.box) ok(near(z.box[3], a[3] * 0.3, 0.001), name + ': ' + id + ' at the editor\'s unit height'); });
  // 4
  ok(se.standardSizes(r.text, opt).text === r.text, name + ': a second run changes nothing');
  // 5
  if (r.text === s) return;
  var own = function (t, g) { return se.backgroundIn(t, se.circlesIn(t, se.beadsIn(t, g, opt), opt), opt); }, gr = RB.graphmlOr(r.text);
  ok(!!gr, name + ': the new file read');
  if (!gr) return;
  var g2 = se.graphml(r.text, gr, opt); gr = own(r.text, gr);
  ok(draw(g2) === draw(gr), name + ': the editor draws the new file as the reader does');
  ok(se.write(r.text, g2, opt) === r.text, name + ': written back unchanged');
});
// 6
[['sample-mapk-cascade', 'sample-mapk-cascade-lines-2'], ['sample-glycolysis', 'sample-glycolysis-lines-2']].forEach(function (q) {
  var a = path.join(here, 'maps', q[0] + '.sbgn'), b = q[1] && path.join(here, 'maps', q[1] + '.sbgn');
  if (!fs.existsSync(a) || (b && !fs.existsSync(b))) return;
  var Z = read(se.standardSizes(fs.readFileSync(a, 'utf8'), opt).text), B = b ? read(fs.readFileSync(b, 'utf8')) : null;
  if (!B) return;
  var off = Object.keys(B.G).filter(function (id) { var x = B.G[id], z = Z.G[id]; return x.box && !x.icon && z && z.box && !x.box.every(function (v, j) { return Math.abs(v - z.box[j]) <= 0.05; }); });
  ok(!off.length, q[0] + ': as its copy at the protein scale (' + off.slice(0, 4).join(', ') + ')');
});
console.log(maps + ' maps, ' + n + ' checks, ' + (bad ? bad + ' failed' : 'all ok'));
process.exit(bad ? 1 : 0);
