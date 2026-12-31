// The gate of Annotate, both layers (the method's section 8): on the curated public CellDesigner maps, what Annotate
// writes is compared with what the curator wrote; a tier ships only with 0 wrong in both contexts. Each map is measured
// with the learned table of the other maps (its own pairs left out):
//   A  partly annotated: one item's own identifiers removed at a time, every other item as the curator wrote it
//   B  never annotated: every identifier of the map removed, Annotate run on the whole map
// For an item the curator annotated: right (the same identity: one HGNC gene, one ChEBI chemical, one GO term, one
// complex), right in another charged form (ChEBI: the curator's charged entry, the tool's neutral one), wrong (any other,
// one member where the curator wrote a family included), empty. Items the curator left empty are listed, not judged.
//   node tests/annotate-gate.js --data=<the site's data clone> --tables=<folder of the full tables> [--json=<file>] [--quiet]
//     [--written=<file>]
// --written: what Annotate writes on every item and process of the maps with every identifier removed (B), one
// line each (map, id, the identifiers), for tools/annotation/rebuild.js to count what new tables would change
// Exit 1 when a tier that ships (the first layer's exact and complex1, a second layer's not in layer2.js OFF) wrote a
// wrong identifier. Items left empty are counted per kind, and the first layer's chemicals left empty for a more
// defined form or a class (match.js exact, ChEBI's open entries) are listed.
// Processes (renderers/annotation/process.js plan): the Rhea reaction Annotate writes on a process, from the entities
// it wrote itself (B), against the one the curator's own identifiers give (the same plan on the map as written):
// right, wrong, empty; one PROCESS line each, readable (map, Rhea, its equation, by catalyst or direction). Exit 1 on
// a wrong one as on an item.
'use strict';
var fs = require('fs'), path = require('path'), zlib = require('zlib');
var here = path.join(__dirname, '..'), root = path.join(here, '..');
var T = require(path.join(here, 'renderers/annotation/tables.js')), L2 = require(path.join(here, 'renderers/annotation/layer2.js')), PR = require(path.join(here, 'renderers/annotation/process.js'));
var R = require(path.join(root, 'tools/annotation/cdmaps.js')), B = require(path.join(root, 'tools/annotation/tables.js'));
var opt = {}; process.argv.slice(2).forEach(function (a) { var m = /^--(\w+)(?:=(.*))?$/.exec(a); if (m) opt[m[1]] = m[2] == null ? true : m[2]; });
if (!opt.data || !opt.tables) { console.error('usage: node tests/annotate-gate.js --data=<data clone> --tables=<tables folder>'); process.exit(2); }
var dir = path.join(opt.data, 'maps');

function text(name) {
  var f = path.join(opt.tables, name + '.tsv.gz'), g = path.join(opt.tables, name + '.tsv');
  return fs.existsSync(f) ? zlib.gunzipSync(fs.readFileSync(f)).toString('utf8') : fs.existsSync(g) ? fs.readFileSync(g, 'utf8') : null;
}
var texts = {}; T.NAMES.filter(function (n) { return n !== 'learned'; }).forEach(function (n) { var t = text(n); if (t != null) texts[n] = t; });
var ix = T.index(texts);
var files = B.publicMaps(dir), maps = files.map(function (f) { return { name: f.replace(/\.xml$/, ''), R: R.read(fs.readFileSync(path.join(dir, f), 'utf8')) }; });
var pairs = [];
maps.forEach(function (m) { m.R.items.forEach(function (it) { var k = it.label && L2.identity(it.kind, it.keys, ix); if (k) pairs.push({ label: it.label, kind: it.kind, keys: k, map: m.name }); }); });

var DB = { protein: /^(uniprot|hgnc|hgnc\.symbol)$/, gene: /^(uniprot|hgnc|hgnc\.symbol)$/, molecule: /^chebi$/, compartment: /^go$/, phenotype: /^go$/, complex: /^complexportal$/ };
function judged(it) { return (it.keys || []).some(function (k) { return DB[it.kind] && DB[it.kind].test(k.split(':')[0].toLowerCase()); }); }
function verdict(it, w) {
  if (!w) return 'empty';
  var mine = w.is.concat(w.encodedBy);
  if (it.kind === 'complex') return it.keys.indexOf(w.is[0]) >= 0 ? 'right' : 'wrong';
  var a = L2.identity(it.kind, it.keys, ix), b = L2.identity(it.kind, mine, ix);
  if (!a) return 'wrong';   // the curator's family or several entries: one written is wrong
  if (!b || a.join(' ') !== b.join(' ')) return 'wrong';
  if (it.kind === 'molecule') { var cur = it.keys.filter(function (k) { return /^chebi:/i.test(k); }); return cur.indexOf(w.is[0]) >= 0 ? 'right' : 'right, another charged form'; }
  return 'right';
}
var NAMED = /^(PI3K|PP2AC|MO25|COX2|AA|CaM|cPLA2|HSP90|Sar1)$/i;
var written = [], pcount = {}, plines = [], count = {}, wrongs = [], unjudged = [], named = [], opened = [], M = require(path.join(here, 'renderers/annotation/match.js'));
function add(ctx, tier, kind, v) { var k = [ctx, tier, kind, v].join('\t'); count[k] = (count[k] || 0) + 1; }
// an item left empty because its exact name finds an open ChEBI entry: what the curator wrote, what is open
function open1(ctx, m, it, w) { var o = !w && M.openOf(it.kind, it.label, ix); if (o) opened.push([ctx, m.name, it.label, 'curator: ' + it.keys.filter(function (k) { return /^chebi:/i.test(k); }).join(' '), 'open: ' + o.id + ' ' + o.open.join('|')].join('\t')); }

maps.forEach(function (m) {
  ix.learned = T.index({}, pairs.filter(function (p) { return p.map !== m.name; })).learned;
  var items = m.R.items, procs = m.R.procs, strip = function (keep) { return items.map(function (it) { return Object.assign({}, it, { keys: keep(it) ? it.keys : [] }); }); };
  // B: every identifier removed
  var outB = L2.planAll(strip(function () { return false; }), procs, ix, {});
  items.forEach(function (it) {
    var w = outB[it.id];
    written.push([m.name, it.id, w ? w.is.concat(w.encodedBy, w.property || []).slice().sort().join(' ') : ''].join('\t'));
    if (!judged(it)) { if (w) unjudged.push(['B', m.name, it.label, w.tier, w.is.concat(w.encodedBy).join(' ')].join('\t')); return; }
    var v = verdict(it, w), tier = w ? w.tier : '-';
    add('B', tier, it.kind, v); open1('B', m, it, w);
    if (v === 'wrong') wrongs.push(['B', tier, m.name, it.kind, it.label, 'curator: ' + it.keys.join(' '), 'wrote: ' + w.is.concat(w.encodedBy).join(' ')].join('\t'));
    if (NAMED.test(it.label)) named.push(['B', m.name, it.label, v, w ? w.tier + ' ' + w.is.join(' ') : ''].join('\t'));
  });
  // processes: the curator's identifiers against Annotate's own (B)
  var truth = {}; PR.plan(PR.keyed(procs, items), ix).forEach(function (w) { truth[w.id] = w; });
  var mine = items.map(function (it) { var w = outB[it.id]; return Object.assign({}, it, { keys: w ? w.is.concat(w.encodedBy) : [] }); }), got = {};
  PR.plan(PR.keyed(procs, mine), ix).forEach(function (w) { got[w.id] = w; });
  procs.forEach(function (p) { written.push([m.name, p.id, got[p.id] ? got[p.id].is.slice().sort().join(' ') : ''].join('\t')); });
  Object.keys(truth).concat(Object.keys(got).filter(function (k) { return !truth[k]; })).forEach(function (id) {
    var a = truth[id], w = got[id], v = !w ? 'empty' : !a ? 'not judged' : a.is[0] !== w.is[0] ? 'wrong' : 'right';   // not judged: the curator's identifiers give none (an entity they left empty), read by hand
    pcount[v] = (pcount[v] || 0) + 1;
    var x = w || a, p = procs.filter(function (q) { return q.id === id; })[0] || {}, lab = function (l) { return (l || []).map(function (n) { var it = items.filter(function (y) { return y.id === n || (y.nodes || []).indexOf(n) >= 0; })[0]; return it ? it.label : n; }).join(' + '); };
    plines.push([v, m.name, x.is[0], x.why, ix.rheaReactions.of[x.is[0].slice(5)] ? ix.rheaReactions.of[x.is[0].slice(5)].eq : '', 'drawn: ' + lab(p.ins) + ' -> ' + lab(p.outs) + ' by ' + lab(p.enz || p.cats), v === 'wrong' ? 'curator gives ' + a.is[0] : ''].join('\t'));
  });
  // A: one item at a time
  items.forEach(function (it) {
    if (!judged(it)) return;
    var out = L2.planAll(strip(function (x) { return x !== it; }), procs, ix, {}), w = out[it.id], v = verdict(it, w), tier = w ? w.tier : '-';
    add('A', tier, it.kind, v); open1('A', m, it, w);
    if (v === 'wrong') wrongs.push(['A', tier, m.name, it.kind, it.label, 'curator: ' + it.keys.join(' '), 'wrote: ' + w.is.concat(w.encodedBy).join(' ')].join('\t'));
    if (NAMED.test(it.label)) named.push(['A', m.name, it.label, v, w ? w.tier + ' ' + w.is.join(' ') : ''].join('\t'));
  });
});

var byTier = {};
Object.keys(count).forEach(function (k) { var f = k.split('\t'), t = f[1]; byTier[t] = byTier[t] || { A: {}, B: {} }; byTier[t][f[0]][f[3]] = (byTier[t][f[0]][f[3]] || 0) + count[k]; });
// both layers gated: the first (exact, complex1) as the second, nothing written that differs from the curator
var LAYER1 = { exact: 1, complex1: 1 };
var fail = Object.keys(byTier).filter(function (t) { return t !== '-' && !L2.OFF[t] && ((byTier[t].A.wrong || 0) + (byTier[t].B.wrong || 0)) > 0; });
if (pcount.wrong) fail.push('processes (Rhea)');
var report = { maps: files.length, tables: Object.keys(texts).map(function (n) { return n + ' ' + ((T.parse(texts[n].split('\n')[0] + '\n').head || {}).date || ''); }),
  byTier: byTier, count: count, processes: { count: pcount, lines: plines }, open: opened, wrong: wrongs, named: named, unjudged: unjudged, failing: fail };
if (opt.json) fs.writeFileSync(opt.json, JSON.stringify(report, null, 1) + '\n');
if (opt.written) fs.writeFileSync(opt.written, written.sort().join('\n') + '\n');
if (!opt.quiet) {
  console.log('maps: ' + files.length);
  Object.keys(byTier).sort().forEach(function (t) { ['A', 'B'].forEach(function (c) { console.log([t, c, JSON.stringify(byTier[t][c])].join('\t')); }); });
  wrongs.forEach(function (w) { console.log((LAYER1[w.split('\t')[1]] ? 'LAYER1\t' : 'WRONG\t') + w); });
  named.forEach(function (w) { console.log('NAMED\t' + w); });
  ['A', 'B'].forEach(function (c) { var e = {}; Object.keys(count).forEach(function (k) { var f = k.split('\t'); if (f[0] === c && f[3] === 'empty') e[f[2]] = (e[f[2]] || 0) + count[k]; }); console.log('EMPTY\t' + c + '\t' + JSON.stringify(e)); });
  opened.forEach(function (w) { console.log('OPEN\t' + w); });
  console.log('written on items the curator left empty (B): ' + unjudged.length);
  plines.forEach(function (w) { console.log('PROCESS\t' + w); });
  console.log('processes (Rhea, B): ' + JSON.stringify(pcount));
}
console.log(fail.length ? 'annotate-gate: tiers with wrong identifiers: ' + fail.join(', ') : 'annotate-gate: 0 wrong in every tier that ships, both layers');
process.exit(fail.length ? 1 : 0);
