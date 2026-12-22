// The first layout (book/sbml-first-layout.html; renderers/converter/sbml_first.js, renderers/layout/first_layout.js)
// on SBML models without a layout, without a browser: for each file, every species placed, no two boxes overlapping
// (species glyphs, processes, sources and sinks), the same file giving the same text twice, every byte of the file kept
// in order, and the result read by sbml_read as a file with a layout. Crossings of the straight lines and the time are
// printed, not judged.
//   node tests/first-layout.js [--stage=1|2|3|4] <folder or files ...>    (the data repository's test-maps/sbml-no-layout)
// With --stage=1 the layered drawing (book/first-layout-stages.md); the share of lines pointing down is printed too.
// With --stage=2 also its main line, checked to stand in one column, its species printed; with --stage=3 the same, and
// the pools (species drawn once per use), the glyphs beside their process and the long lines (over 400 px) printed too;
// with --stage=4 also the kind told from the model, the enzymes drawn once per action and the setting kept.
var fs = require('fs'), path = require('path');
var DP = require('@xmldom/xmldom').DOMParser, opt = { DOMParser: DP };
var argv = process.argv.slice(2).filter(function (a) { var m = /^--stage=(\d+)$/.exec(a); if (m) opt.stage = +m[1]; return !m; });
var here = path.join(__dirname, '..');
var SF = require(path.join(here, 'renderers/converter/sbml_first.js')), SR = require(path.join(here, 'renderers/converter/sbml_read.js'));
var files = [];
argv.forEach(function (a) {
  if (fs.statSync(a).isDirectory()) fs.readdirSync(a).sort().forEach(function (f) { if (/\.(xml|sbml)$/.test(f)) files.push(path.join(a, f)); });
  else files.push(a);
});
var bad = 0, ok = function (what, v, more) { if (!v) bad++; if (!v) console.log('WRONG ' + what + (more ? '  ' + more : '')); return v; };
function within(a, b) { var i = 0; for (var j = 0; i < a.length && j < b.length; j++) if (a[i] === b[j]) i++; return i === a.length; }
function crossings(P) {
  var at = {}; P.glyphs.concat(P.sinks).forEach(function (g) { at[g.id] = g; });
  var pr = {}; P.processes.forEach(function (p) { pr[p.reaction] = p; });
  var c = function (b) { return [b.x + b.w / 2, b.y + b.h / 2]; }, segs = [];
  P.lines.forEach(function (l) { var a = at[l.glyph], b = l.from ? at[l.from] : pr[l.reaction]; if (a && b) segs.push([c(a), c(b), a, b]); });
  P.sinks.forEach(function (k) { if (pr[k.reaction]) segs.push([c(k), c(pr[k.reaction]), k, pr[k.reaction]]); });
  var o = function (p, q, r) { return Math.sign((q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0])); }, n = 0;
  for (var i = 0; i < segs.length; i++) for (var j = i + 1; j < segs.length; j++) {
    var s = segs[i], t = segs[j];
    if (s[2] === t[2] || s[2] === t[3] || s[3] === t[2] || s[3] === t[3]) continue;
    if (o(s[0], s[1], t[0]) * o(s[0], s[1], t[1]) < 0 && o(t[0], t[1], s[0]) * o(t[0], t[1], s[1]) < 0) n++;
  }
  return n;
}
function long(P) {   // lines over 400 px, centre to centre
  var at = {}; P.glyphs.concat(P.sinks).forEach(function (g) { at[g.id] = g; });
  var pr = {}; P.processes.forEach(function (p) { pr[p.reaction] = p; });
  var c = function (b) { return [b.x + b.w / 2, b.y + b.h / 2]; }, n = 0;
  P.lines.forEach(function (l) { var a = at[l.glyph], b = l.from ? at[l.from] : pr[l.reaction]; if (a && b) { var p = c(a), q = c(b); if (Math.hypot(p[0] - q[0], p[1] - q[1]) > 400) n++; } });
  return n;
}
function downwards(P) {   // the share of lines from what goes in to what comes out that point down the page; a glyph, source or sink beside its process left out
  var at = {}; P.glyphs.concat(P.sinks).forEach(function (g) { at[g.id] = g; });
  var pr = {}; P.processes.forEach(function (p) { pr[p.reaction] = p; });
  var cy = function (b) { return b.y + b.h / 2; }, all = 0, dn = 0;
  var aside = new Set(P.beside || []);
  P.lines.forEach(function (l) {
    var g = at[l.glyph], o = l.from ? at[l.from] : pr[l.reaction]; if (!g || !o || aside.has(l.glyph)) return;
    var a = l.from || l.role !== 'product' ? (l.from ? o : g) : o, b = a === g ? o : g;   // from the substrate, the modifier or the source
    all++; if (cy(b) > cy(a) + 1) dn++;
  });
  P.sinks.forEach(function (k) { var p = pr[k.reaction]; if (!p || aside.has(k.id)) return; all++; if (k.role === 'substrate' ? cy(p) > cy(k) + 1 : cy(k) > cy(p) + 1) dn++; });
  return all ? Math.round(100 * dn / all) : 0;
}
files.forEach(function (f) {
  var name = path.basename(f), t = fs.readFileSync(f, 'utf8').replace(/^﻿/, ''), t0 = Date.now(), r;
  if (SF.has(t)) { console.log('-- ' + name + ': has a layout (or is not SBML), left out'); return; }
  try { r = SF.add(t, opt); } catch (e) { ok(name + ': laid out', false, e.message); return; }
  var ms = Date.now() - t0, P = r.placed, M = SF.model(t, opt);
  var boxes = P.glyphs.concat(P.processes, P.sinks), over = 0;
  for (var i = 0; i < boxes.length; i++) for (var j = i + 1; j < boxes.length; j++) { var a = boxes[i], b = boxes[j]; if (a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h) over++; }
  var drawn = new Set(P.glyphs.map(function (g) { return g.species; })), missing = M.species.filter(function (s) { return !drawn.has(s.id); });
  var g = null, readErr = '';
  try { g = SR.graphml(r.text, opt); } catch (e) { readErr = e.message; }
  var left = g ? g.messages.filter(function (m) { return m[0] === 'left out'; }).map(function (m) { return m[1]; }) : [];
  var tag = name.replace(/\.[^.]+$/, '');
  var all = [ok(tag + ': every species placed', !missing.length, missing.slice(0, 5).map(function (s) { return s.id; }).join(' ')),
    ok(tag + ': no two boxes overlapping', !over, over + ' pairs'),
    ok(tag + ': the same text twice', SF.add(t, opt).text === r.text),
    ok(tag + ': every byte of the file kept', within(t, r.text)),
    ok(tag + ': read back as a file with a layout, nothing left out', !!g && !left.length, readErr || left.join('; '))];
  var main = '';
  if (P.mainLine) {   // stage 2: the main line's species in one column, each below the one before
    var at = {}; P.glyphs.forEach(function (x) { at[x.id] = x; });
    var col = P.mainLine.map(function (id) { return at[id]; }), cx = function (x) { return x.x + x.w / 2; };
    all.push(ok(tag + ': the main line in one column, downwards', col.every(function (x, k) { return x && Math.abs(cx(x) - cx(col[0])) < 1 && (!k || x.y > col[k - 1].y); }), P.mainLine.join(' ')));
    var nm = {}; M.species.forEach(function (s) { nm[s.id] = s.name || s.id; });
    main = '; main line ' + col.length + ' species (' + col.map(function (x) { return nm[x.species]; }).join(' > ') + ')';
  }
  all = all.every(Boolean);
  console.log((all ? 'ok    ' : '      ') + tag + ': ' + M.species.length + ' species, ' + P.glyphs.length + ' glyphs (' + P.glyphs.filter(function (x) { return x.copy; }).length + ' copies), ' +
    P.processes.length + ' processes, ' + P.sinks.length + ' sources and sinks, ' + P.compartments.length + ' compartments; ' + crossings(P) + ' crossings; ' + long(P) + ' long lines; ' + downwards(P) + '% of lines down' + (P.beside ? ' (' + P.beside.length + ' beside, ' + P.pools.length + ' pools' + (P.pools.length ? ': ' + P.pools.map(function (id) { var s = M.species.filter(function (x) { return x.id === id; })[0]; return s.name || id; }).join(', ') : '') + ')' : '') + (P.kind ? ', ' + P.kind + (P.enzymes.length ? ', ' + P.enzymes.length + ' enzymes beside' : '') + ' (' + Object.keys(P.settings).filter(function (k) { return P.settings[k]; }).join(' ') + ')' : '') + (P.feedbacks !== undefined ? ', ' + P.feedbacks + ' feedbacks' : '') + '; ' + P.width + ' x ' + P.height + main + '; ' + ms + ' ms');
});
console.log(bad ? bad + ' wrong' : 'all right');
process.exit(bad ? 1 : 0);
