// A process's identity: the Rhea reaction it draws, from the identifiers of its chemicals and of its catalysts. Rhea's
// reactions are undirected; a process fits one when its identified chemicals, side metabolites aside (the side table
// and the generic proton, ammonium and ammonia; kept where a side holds nothing else) and charged forms joined (layer2.js groupKey), sit on the reaction's
// two sides, either way round. With an identified catalyst only its own reactions (UniProt's catalytic activity, the
// rhea table's rx) are tried, and where two fit, the one whose direction UniProt names as physiological for the way
// the process is drawn is taken (PFKFB2: the kinase drawn from fructose 6-phosphate, the phosphatase drawn back).
// Without a catalyst every reaction of the rhea-reactions table holding the chemicals is tried (Find only).
//   fits(p, ix) -> { fits: [{ id, eq }], sure: id or null, why }   p: { L, R, accs } (L, R: ChEBI numbers drawn in and
//     out, accs: the catalysts' UniProt accessions, open: the drawn ins and outs with no identity); sure only with a
//     catalyst, every drawn in and out identified and a chemical on each side: one fit, or one by direction
//   sides(p, ix) -> { L, R, accs, open } from a process's items (ins, outs, enz: lists of keys)
//   keyed(procs, items, got) -> the processes with their items' keys in place of node ids (plan's and sides' input)
//   find(p, ix, have) -> Find on one process (Properties): { mode, head, rows, write }, below; with no catalyst, a list
//     only when each side has a chemical identified
//   plan(procs, ix) -> [{ id, is: ['rhea:N'], why }] the processes Annotate writes: a catalyst identified, one sure
//     reaction, no reaction identifier on the process already (HOLD)
// Reads no network; the tables come in as text (tables.js).
'use strict';
var L2 = require('./layer2.js');

var EXTRA = ['24636', '28938', '16134'];   // proton (generic), ammonium, ammonia: never evidence for a reaction
var HOLD = /^(rhea|reactome|kegg\.reaction|ec-code):/i;   // a process holding one of these already has its identity
function num(k) { return String(k).replace(/^chebi:/i, '').replace(/^CHEBI:/i, ''); }
function isSide(n, ix) { return L2.side(n, ix) || EXTRA.some(function (x) { return L2.groupKey(x, ix) === L2.groupKey(n, ix); }); }
function groups(list, ix) {   // a side's chemicals by group, side metabolites aside unless they are all the side holds
  var o = {}, all = {};          // (ATP alone into cAMP and diphosphate, RHEA:15389: ATP is the substrate there)
  (list || []).forEach(function (n) { n = num(n); var g = L2.groupKey(n, ix); all[g] = 1; if (!isSide(n, ix)) o[g] = 1; });
  return Object.keys(o).length ? o : all;
}
function reaction(id, ix) {   // a reaction's sides by group, read once
  var R = ix.rheaReactions;
  if (!R || !R.of[id]) return null;
  var r = R.of[id];
  if (!r.a) { r.a = groups(r.left, ix); r.b = groups(r.right, ix); }
  return r;
}
function within(S, G) { return Object.keys(S).every(function (g) { return G[g]; }); }
function way(r, L, R) { return within(L, r.a) && within(R, r.b) ? '>' : within(L, r.b) && within(R, r.a) ? '<' : null; }
function byGroup(ix) {
  var R = ix.rheaReactions;
  if (!R.by) { R.by = {}; Object.keys(R.of).forEach(function (id) { var r = reaction(id, ix); Object.keys(r.a).concat(Object.keys(r.b)).forEach(function (g) { var l = R.by[g] || (R.by[g] = []); if (l[l.length - 1] !== id) l.push(id); }); }); }   // each reaction once under a chemical, one on both sides too
  return R.by;
}
function fits(p, ix) {
  var out = { fits: [], sure: null, why: null };
  if (!ix || !ix.rheaReactions) return out;
  var L = groups(p.L, ix), R = groups(p.R, ix), all = Object.keys(L).concat(Object.keys(R));
  if (!all.length) return out;
  var pool = [], dir = {};
  if (p.accs && p.accs.length) {
    p.accs.forEach(function (a) {
      ((ix.rhea && ix.rhea.rx && ix.rhea.rx[a]) || []).forEach(function (x) {
        var id = x.replace(/[<>]$/, ''), d = x.slice(id.length);
        if (pool.indexOf(id) < 0) pool.push(id);
        if (d) (dir[id] || (dir[id] = {}))[d] = 1;
      });
    });
  } else {
    var by = byGroup(ix), lists = all.map(function (g) { return by[g] || []; });
    pool = lists.reduce(function (a, b) { return a.filter(function (x) { return b.indexOf(x) >= 0; }); });
  }
  var hit = pool.filter(function (id) { var r = reaction(id, ix); return r && way(r, L, R); });
  out.fits = hit.sort(function (a, b) { return a - b; }).map(function (id) { return { id: id, eq: ix.rheaReactions.of[id].eq }; });
  if (!(p.accs && p.accs.length) || p.open || !Object.keys(L).length || !Object.keys(R).length) return out;   // an unidentified chemical or protein drawn: a sub-step may fit what it leaves out
  if (hit.length === 1) { out.sure = hit[0]; out.why = 'catalyst'; return out; }
  var keep = hit.filter(function (id) { var r = reaction(id, ix), w = way(r, L, R); return dir[id] && dir[id][w]; });
  if (keep.length === 1) { out.sure = keep[0]; out.why = 'direction'; }
  return out;
}
// the chemicals' and catalysts' identities: ins, outs and enz are each a list of key lists (a complex catalyst: its
// members' keys)
function sides(p, ix) {
  var chem = function (K) { var o = []; (K || []).forEach(function (keys) { (keys || []).forEach(function (k) { if (/^chebi:/i.test(k) && o.indexOf(num(k)) < 0) o.push(num(k)); }); }); return o; };
  var accs = [];
  (p.enz || []).forEach(function (keys) { L2.accsOf(keys, ix).forEach(function (a) { if (accs.indexOf(a) < 0) accs.push(a); }); });
  var open = (p.ins || []).concat(p.outs || []).filter(function (keys) { return !(keys || []).some(function (k) { return /^(chebi|uniprot|hgnc|hgnc\.symbol|ncbigene|complexportal):/i.test(k); }); }).length;
  return { L: chem(p.ins), R: chem(p.outs), accs: accs, open: open };
}
// a format's processes ({ id, keys, ins, outs, enz }: node ids) with each node's item's keys (got: item id to keys, the
// items' own where missing); a complex catalyst stands for its members
function keyed(procs, items, got) {
  var at = {}, by = {};
  items.forEach(function (it) { by[it.id] = it; (it.nodes || [it.id]).forEach(function (n) { at[n] = it; }); });
  var K = function (it) { return (got && got[it.id]) || it.keys || []; };
  var of = function (L, enz) {
    var o = [];
    (L || []).forEach(function (n) {
      var it = at[n];
      if (!it) return;
      if (enz && it.kind === 'complex' && !L2.accsOf(K(it), {}).length) (it.members || []).forEach(function (m) { if (by[m]) o.push(K(by[m])); });
      else o.push(K(it));
    });
    return o;
  };
  return (procs || []).map(function (p) { return { id: p.id, keys: p.keys || [], ins: of(p.ins), outs: of(p.outs), enz: of(p.enz, true) }; });
}
// Find on a process (Properties, its Identifiers): the Rhea reactions that fit, by the catalysts' own, else from the
// chemicals alone. mode 'sure' (a catalyst and one sure reaction: what Annotate writes), 'list', 'none'; each row
// { id, eq, url, note, current }; current: the reaction the process holds (have: its keys)
var LINK = 'https://www.rhea-db.org/rhea/';
function find(p, ix, have) {
  var s = sides(p, ix), f = fits(s, ix), now = (have || []).filter(function (k) { return /^rhea:/i.test(k); }).map(function (k) { return k.slice(5); });
  var genes = s.accs.map(function (a) { return (ix.rhea && ix.rhea.gene && ix.rhea.gene[a]) || a; }).filter(function (g, i, a) { return a.indexOf(g) === i; });
  var by = function (id) { return s.accs.filter(function (a) { return ((ix.rhea && ix.rhea.rx && ix.rhea.rx[a]) || []).some(function (x) { return x.replace(/[<>]$/, '') === id; }); }).map(function (a) { return (ix.rhea.gene && ix.rhea.gene[a]) || a; }).filter(function (g, i, a) { return a.indexOf(g) === i; }); };
  var note = function (id) { var g = by(id); return g.length ? 'catalysed by ' + g.slice(0, 3).join(', ') + (g.length > 3 ? ' +' + (g.length - 3) : '') : 'from the chemicals'; };
  if (f.sure && now.indexOf(f.sure) < 0 && !now.length) {
    var w = note(f.sure) + (f.why === 'direction' ? ', its direction' : '');
    return { mode: 'sure', head: 'Written · ' + w, rows: [], write: { is: ['rhea:' + f.sure] }, sure: f.sure };
  }
  var drawn = Object.assign({}, groups(s.L, ix), groups(s.R, ix)), extra = function (id) { var r = reaction(id, ix); return Object.keys(r.a).concat(Object.keys(r.b)).filter(function (g, i, a) { return !drawn[g] && a.indexOf(g) === i; }).length; };
  var rows = f.fits.map(function (x) { return { id: x.id, eq: x.eq, url: LINK + x.id, note: note(x.id) + (f.sure === x.id && f.why === 'direction' ? ', its direction' : ''), current: now.indexOf(x.id) >= 0, extra: extra(x.id) }; });
  rows.sort(function (a, b) { return a.extra - b.extra || a.id - b.id; });   // the closest to the drawing first: the fewest chemicals beyond those drawn (a plain transport before an exchange)
  if (f.sure) rows.sort(function (a, b) { return (b.id === f.sure) - (a.id === f.sure); });
  if (!s.accs.length && f.fits.length && (!Object.keys(groups(s.L, ix)).length || !Object.keys(groups(s.R, ix)).length)) return { mode: 'none', head: 'No match · a chemical identified on one side only', rows: [], genes: genes };   // from the chemicals alone, one side's chemical fits tens of reactions
  if (!rows.length) return { mode: 'none', head: s.L.length + s.R.length ? 'No match' : 'No chemical identified', rows: [], genes: genes };
  return { mode: 'list', head: rows.length === 1 ? '1 match' : rows.length + ' matches', rows: rows, genes: genes };
}
function held(keys) { return (keys || []).some(function (k) { return HOLD.test(k); }); }
function plan(procs, ix) {
  var out = [];
  (procs || []).forEach(function (p) {
    if (!p.id || held(p.keys)) return;
    var s = sides(p, ix);
    if (!s.accs.length) return;
    var f = fits(s, ix);
    if (f.sure) out.push({ id: p.id, is: ['rhea:' + f.sure], why: f.why, eq: ix.rheaReactions.of[f.sure].eq });
  });
  return out;
}

module.exports = { fits: fits, sides: sides, plan: plan, keyed: keyed, find: find, held: held, EXTRA: EXTRA, LINK: LINK };
