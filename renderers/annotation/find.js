// Find in Properties: what one name gives one element, from the same name tables (tables.js) and the same rules as
// Annotate (match.js exact, layer2.js planAll), for a person to pick from. Nothing is sent anywhere and nothing is
// written here; the editor writes the row picked (editor/src/annotate.js).
//   find(item, text, ix, ctx) -> { mode, head, rows, write, reason, family }
//     item: { id, kind, label, keys, members, nodes } as annotate.js's items; text: the name looked up (the box's
//     text, else the label); ctx: { items, procs } the whole map's, for the reaction check
//     mode 'sure': exactly what Annotate writes for this item (write: { is, encodedBy, property }, reason its word)
//     mode 'list': rows to pick one from; 'family': rows to tick; 'none': nothing (head 'No match')
//     rows [{ name, db, val, url, note, write, version, current }]: write the keys a pick writes, version a family
//     member's keys under hasVersion, current: the element holds it now
// The order of rows: a candidate this map's reactions support, then one curated on a map (the learned table), an
// exact name, a previous symbol, an alias or a synonym; charged forms of one chemical one row, its neutral entry. A
// name with nothing exact is searched by the start of a name, symbol or synonym of the kind's tables (at most 20 rows,
// the exact ones first); the sorted keys for it are made once per index, on the first such search.
'use strict';
var M = require('./match.js'), L2 = require('./layer2.js');

var MAX = 20, FORMS = 5;
var LINK = {
  uniprot: 'https://www.uniprot.org/uniprotkb/', hgnc: 'https://www.genenames.org/data/gene-symbol-report/#!/hgnc_id/HGNC:',
  chebi: 'https://www.ebi.ac.uk/chebi/searchId.do?chebiId=CHEBI:', go: 'https://www.ebi.ac.uk/QuickGO/term/GO:',
  complexportal: 'https://www.ebi.ac.uk/complexportal/complex/'
};
var REASON = { exact: 'exact name', complex1: 'members', complex: 'members', learned: 'curated', previous: 'previous symbol', charged: 'exact name', reaction: 'reaction' };
var RANK = { curated: 1, exact: 2, previous: 3, alias: 4, form: 5 };

// a map's file name as a short word (eicosanoids-celldesigner: eicosanoids)
function mapWord(m) { return String(m || '').replace(/-(celldesigner|sbgn|graphml|sbml)\b.*$/, '').replace(/[-_]+/g, ' ').trim(); }
function curated(maps) { var w = (maps || []).map(mapWord).filter(function (x, i, a) { return x && a.indexOf(x) === i; }); return w.length ? w.length + ' curated map' + (w.length > 1 ? 's' : '') : 'a curated map'; }   // a map in two formats counted once

// ---- the rows of each kind ----
function geneRow(kind, r, note, rank) {
  var one = r.uniprot.length === 1;
  return { name: r.symbol, db: kind === 'protein' && one ? 'UniProt' : 'HGNC', val: kind === 'protein' && one ? r.uniprot[0] : r.id,
    url: kind === 'protein' && one ? LINK.uniprot + r.uniprot[0] : LINK.hgnc + r.id, note: note, rank: rank, gene: r, write: M.rowKeys(kind, r),
    version: ['hgnc.symbol:' + r.symbol, 'hgnc:' + r.id].concat(kind === 'protein' && one ? ['uniprot:' + r.uniprot[0]] : []) };
}
function chemRow(ix, n, note, rank) {
  var e = ix.chebi && ix.chebi.id[n];
  return { name: e ? e.name : 'CHEBI:' + n, db: 'ChEBI', val: n, url: LINK.chebi + n, note: note, rank: rank, chem: L2.groupKey(n, ix), write: { is: ['chebi:CHEBI:' + n], encodedBy: [], property: [] } };
}
function goRow(e, note, rank) { return { name: e.name, db: 'GO', val: e.id, url: LINK.go + e.id, note: note, rank: rank, go: e.id, write: { is: ['go:GO:' + e.id], encodedBy: [], property: [] } }; }
function cpxRow(e, note, rank) { return { name: e.name, db: 'Complex Portal', val: e.id, url: LINK.complexportal + e.id, note: note, rank: rank, cpx: e.id, write: { is: ['complexportal:' + e.id], encodedBy: [], property: [] } }; }

// the learned rows of a label (its curators' identities on the site's maps), of this kind
function learnedRows(kind, label, ix) {
  var L = ix.learned && ix.learned.by[kind], out = [], fam = false;
  if (!L) return { rows: out, family: false };
  var seen = {};
  M.variants(label).forEach(function (v) {
    (L[v.toLowerCase()] || []).forEach(function (r) {
      var k = r.keys.join(' ');
      if (k === L2.FAMILY) { fam = true; return; }
      if (seen[k]) { r.maps.forEach(function (m) { if (seen[k].maps.indexOf(m) < 0) seen[k].maps.push(m); }); return; }
      seen[k] = { keys: r.keys, maps: r.maps.slice() };
      out.push(seen[k]);
    });
  });
  return { rows: out, family: fam };
}
function hgncOf(keys, H) {
  var rows = [];
  (keys || []).forEach(function (k) {
    var c = k.indexOf(':'), db = k.slice(0, c), v = k.slice(c + 1), r = [];
    if (!H) return;
    if (db === 'hgnc') r = H.id[v.replace(/^HGNC:/i, '')] ? [H.id[v.replace(/^HGNC:/i, '')]] : [];
    else if (db === 'hgnc.symbol') r = H.symbol[v.toLowerCase()] || [];
    else if (db === 'uniprot') r = H.acc[v.replace(/-\d+$/, '')] || [];
    r.forEach(function (x) { if (rows.indexOf(x) < 0) rows.push(x); });
  });
  return rows;
}

// the HGNC symbols of a family: the label and a member's suffix (as layer2.js family reads it), each with a UniProt
// accession for a protein
function members(kind, label, H) {
  var u = M.shown(label).split(' (for ')[0].trim().toUpperCase(), out = [], re = /^[A-Z]{1,2}\d?$/;
  if (!H || u.length < 2) return out;
  if (!H.sorted) H.sorted = Object.keys(H.symbol).map(function (s) { return s.toUpperCase(); }).sort();
  var S = H.sorted, lo = lower(S, u);
  for (var i = lo; i < S.length && S[i].indexOf(u) === 0; i++) {
    var rest = S[i].slice(u.length);
    if (!re.test(rest) || /\d$/.test(u) && /^\d/.test(rest)) continue;
    (H.symbol[S[i].toLowerCase()] || []).forEach(function (r) { if ((kind !== 'protein' || r.uniprot.length) && out.indexOf(r) < 0) out.push(r); });
  }
  return out;
}
function lower(S, u) { var lo = 0, hi = S.length; while (lo < hi) { var mid = (lo + hi) >> 1; if (S[mid] < u) lo = mid + 1; else hi = mid; } return lo; }

// ---- the reaction check (layer 2's evidence, said in words) ----
// the map's items with what Annotate would write for them added, each process's sides by item
function context(ctx, ix, selfId) {
  var items = (ctx && ctx.items) || [], keys = {}, label = {}, node = {};
  var plan = items.length ? L2.planAll(items, (ctx && ctx.procs) || [], ix) : {};
  items.forEach(function (it) {
    var w = plan[it.id];
    keys[it.id] = (it.keys || []).concat(w ? w.is.concat(w.encodedBy) : []);
    label[it.id] = M.shown(it.label);
    (it.nodes || [it.id]).forEach(function (n) { node[n] = it.id; });
  });
  var P = ((ctx && ctx.procs) || []).map(function (p) {
    var f = function (L) { var o = []; (L || []).forEach(function (n) { var i = node[n]; if (i != null && o.indexOf(i) < 0) o.push(i); }); return o; };
    return { ins: f(p.ins), outs: f(p.outs), cats: f(p.cats) };
  });
  return { keys: keys, label: label, procs: P, self: selfId, plan: plan, memo: {} };
}
// a chemical candidate (its charged-form group) held by the Rhea reactions of an identified catalyst of a process the
// item is drawn in: made by X where the item comes out, used by X where it goes in
function chemSupport(group, C, ix) {
  var said = [];
  if (L2.side(group, ix)) return '';
  C.procs.forEach(function (p) {
    var role = p.outs.indexOf(C.self) >= 0 ? 'made by ' : p.ins.indexOf(C.self) >= 0 ? 'used by ' : null;
    if (!role) return;
    p.cats.forEach(function (i) {
      if (L2.accsOf(C.keys[i], ix).some(function (a) { return L2.rheaGroups(a, ix, C.memo)[group]; })) {
        var w = role + (C.label[i] || 'its catalyst');
        if (said.indexOf(w) < 0) said.push(w);
      }
    });
  });
  return said.slice(0, 2).join(', ');
}
// a gene candidate whose Rhea reactions hold a chemical identified on a process the item catalyses: "uses X", "makes X"
function geneSupport(r, C, ix) {
  var said = [], groups = {};
  r.uniprot.forEach(function (u) { Object.assign(groups, L2.rheaGroups(u, ix, C.memo)); });
  C.procs.forEach(function (p) {
    if (p.cats.indexOf(C.self) < 0) return;
    [['uses ', p.ins], ['makes ', p.outs]].forEach(function (side) {
      side[1].forEach(function (i) {
        if (L2.chemsOf(C.keys[i], ix).some(function (g) { return groups[g]; })) { var w = side[0] + (C.label[i] || 'its chemical'); if (said.indexOf(w) < 0) said.push(w); }
      });
    });
  });
  return said.slice(0, 2).join(', ');
}

// ---- the candidates a name gives ----
function geneCands(kind, text, ix, C) {
  var H = ix.hgnc, rows = [], by = {};
  function put(r, note, rank) {
    if (kind === 'protein' && !r.uniprot.length && rank !== RANK.exact) return;   // a pseudogene's row names no protein
    if (by[r.id]) { if (rank < by[r.id].rank) { by[r.id].note = note; by[r.id].rank = rank; } return; }
    rows.push(by[r.id] = geneRow(kind, r, note, rank));
  }
  learnedRows(kind, text, ix).rows.forEach(function (l) { var g = hgncOf(l.keys, H); if (g.length === 1) put(g[0], curated(l.maps), RANK.curated); });
  if (H) {
    M.look(H.symbol, text).forEach(function (r) { put(r, 'exact name', RANK.exact); });
    M.look(H.previous, text).forEach(function (r) { put(r, 'previous symbol', RANK.previous); });
    M.look(H.alias, text).forEach(function (r) { put(r, 'alias', RANK.alias); });
  }
  rows.forEach(function (x) { var s = geneSupport(x.gene, C, ix); if (s) { x.note += ' · ' + s; x.rank -= 10; } });
  return rows;
}
function chemCands(text, ix, C) {
  var rows = [], by = {}, CH = ix.chebi;
  function put(n, note, rank) {
    var g = L2.groupKey(n, ix);
    if (by[g]) { if (rank < by[g].rank) { by[g].note = note; by[g].rank = rank; } return null; }
    return (rows[rows.push(by[g] = chemRow(ix, n, note, rank)) - 1]);
  }
  learnedRows('molecule', text, ix).rows.forEach(function (l) {
    var one = l.keys.filter(function (k) { return /^chebi:/i.test(k); });
    if (one.length === 1) { var n = one[0].replace(/^chebi:(CHEBI:)?/i, ''), g = L2.groupOf(n, ix); put(g && g.neutral ? g.neutral : n, curated(l.maps), RANK.curated); }
  });
  var forms = [];
  L2.chemCands(text, ix).forEach(function (c) {
    var r = put(c.neutral || c.key, c.byName ? 'exact name' : 'synonym', c.byName ? RANK.exact : RANK.alias);
    var e = CH && CH.id[c.neutral || c.key];
    if (r && e && e.open && e.open.length) e.open.forEach(function (x) { if (/^\d+$/.test(x) && forms.length < FORMS) forms.push(x); });   // its more defined forms, after it
  });
  forms.forEach(function (x) { put(x, 'defined form', RANK.form); });
  rows.forEach(function (x) { var s = chemSupport(x.chem, C, ix); if (s) { x.note += ' · ' + s; x.rank -= 10; } });
  return rows;
}
function goCands(kind, text, ix) {
  var N = kind === 'compartment' ? ix.goCc : ix.goBp, rows = [], by = {};
  function put(e, note, rank) { if (by[e.id]) return; rows.push(by[e.id] = goRow(e, note, rank)); }
  learnedRows(kind, text, ix).rows.forEach(function (l) {
    var one = l.keys.filter(function (k) { return /^go:/i.test(k); });
    var e = one.length === 1 && N && N.id[one[0].replace(/^go:(GO:)?/i, '')];
    if (e) put(e, curated(l.maps), RANK.curated);
  });
  if (N) {
    M.look(N.name, text).forEach(function (e) { put(e, 'exact name', RANK.exact); });
    M.look(N.synonym, text).forEach(function (e) { put(e, 'synonym', RANK.alias); });
  }
  return rows;
}
// a complex by its members: the human complexes whose participants hold every drawn member's one identity, fewest
// extra first
function cpxCands(item, ix, C) {
  var X = ix.complexes, parts = [], rows = [];
  if (!X) return rows;
  for (var i = 0; i < (item.members || []).length; i++) {
    var k = C.keys[item.members[i]] || [], u = k.filter(function (x) { return /^uniprot:/.test(x); }), c = k.filter(function (x) { return /^chebi:/.test(x); });
    if (u.length + c.length !== 1) return rows;
    var p = u.length ? u[0].slice(8) : c[0].slice(6);
    if (parts.indexOf(p) < 0) parts.push(p);
  }
  if (!parts.length) return rows;
  Object.keys(X.by).forEach(function (k) {
    var all = k.split(' ');
    if (!parts.every(function (p) { return all.indexOf(p) >= 0; })) return;
    var extra = all.length - parts.length;
    X.by[k].forEach(function (e) { var r = cpxRow(e, extra ? '+' + extra + ' more' : 'members', RANK.exact); r.extra = extra; rows.push(r); });
  });
  rows.sort(function (a, b) { return a.extra - b.extra || (a.name < b.name ? -1 : 1); });
  return rows.slice(0, MAX);
}

// ---- the typed search: the start of a name, symbol or synonym ----
function sortedKeys(map, holder, name) {
  var c = holder.__find || (holder.__find = {});
  return c[name] || (c[name] = Object.keys(map).sort());
}
function starting(kind, text, ix) {
  var t = M.shown(text).toLowerCase(), hits = [], seen = {};
  if (!t) return [];
  function scan(holder, field, note, rank, mk) {
    if (!holder) return;
    var S = sortedKeys(holder[field], holder, field), lo = lower(S, t);
    for (var i = lo; i < S.length && S[i].indexOf(t) === 0 && hits.length < 400; i++) holder[field][S[i]].forEach(function (r) { hits.push({ r: r, k: S[i], exact: S[i] === t, note: note, rank: rank, mk: mk }); });
  }
  var H = ix.hgnc;
  if (kind === 'protein' || kind === 'gene') {
    var g = function (r, note, rank) { return kind === 'protein' && !r.uniprot.length ? null : geneRow(kind, r, note, rank); };
    scan(H, 'symbol', 'symbol', RANK.exact, g); scan(H, 'previous', 'previous symbol', RANK.previous, g); scan(H, 'alias', 'alias', RANK.alias, g);
  } else if (kind === 'molecule') {
    var ch = function (r, note, rank) { var gr = L2.groupOf(r.id, ix); return chemRow(ix, gr && gr.neutral ? gr.neutral : r.id, note, rank); };
    scan(ix.chebi, 'name', 'name', RANK.exact, ch); scan(ix.chebi, 'synonym', 'synonym', RANK.alias, ch);
  } else if (kind === 'compartment' || kind === 'phenotype') {
    var N = kind === 'compartment' ? ix.goCc : ix.goBp;
    scan(N, 'name', 'name', RANK.exact, goRow); scan(N, 'synonym', 'synonym', RANK.alias, goRow);
  } else if (kind === 'complex' && ix.complexes) {
    var X = ix.complexes;
    if (!X.name) { X.name = {}; Object.keys(X.by).forEach(function (k) { X.by[k].forEach(function (e) { var n = e.name.toLowerCase(); (X.name[n] || (X.name[n] = [])).push(e); }); }); }
    scan(X, 'name', 'name', RANK.exact, cpxRow);
  }
  hits.sort(function (a, b) { return (b.exact - a.exact) || a.rank - b.rank || (a.k < b.k ? -1 : a.k > b.k ? 1 : 0); });
  var out = [];
  hits.forEach(function (h) {
    if (out.length >= MAX) return;
    var row = h.mk(h.r, h.note, h.rank);
    if (!row) return;
    var id = row.db + ':' + row.val;
    if (seen[id]) return;
    seen[id] = 1; out.push(row);
  });
  return out;
}

// ---- which rows the element holds now ----
function markCurrent(kind, rows, keys, ix) {
  var K = keys || [];
  rows.forEach(function (r) {
    if (r.gene) r.current = hgncOf(K.filter(function (k) { return /^(hgnc|hgnc\.symbol|uniprot):/.test(k); }), ix.hgnc).indexOf(r.gene) >= 0;
    else if (r.chem) r.current = K.some(function (k) { return /^chebi:/i.test(k) && L2.groupKey(k.replace(/^chebi:(CHEBI:)?/i, ''), ix) === r.chem; });
    else if (r.go) r.current = K.indexOf('go:GO:' + r.go) >= 0;
    else if (r.cpx) r.current = K.indexOf('complexportal:' + r.cpx) >= 0;
  });
}
function order(rows) { return rows.map(function (r, j) { return [r, j]; }).sort(function (a, b) { return a[0].rank - b[0].rank || a[1] - b[1]; }).map(function (x) { return x[0]; }); }
function head(n) { return n === 1 ? '1 match' : n + ' matches'; }
function clean(rows) { rows.forEach(function (r) { delete r.rank; delete r.gene; delete r.chem; delete r.go; delete r.cpx; delete r.extra; }); return rows; }

// ---- the readings: when the tables give no candidate, the name read again (book viewer/annotating-processes-8) ----
// a hyphen left by a line break joined ("phospho- creatine"); phosphate shorthand ("6P" as 6-phosphate, "1,6P" and
// "1,6P2" as 1,6-bisphosphate, "-P" as phosphate; for a chemical a hyphen before the locant as a space); a pair
// "ERK1/2" or "INPP4A/B" as its two names (proteins and genes, never after a hyphen: COX-1/2 went wrong). Returns
// { one: text } or { pair: [a, b] } or null. Greek letters need none here (match.js variants spell them)
function readings(kind, text) {
  var t = M.shown(text), r = t.replace(/(\w)- (\w)/g, '$1$2');
  r = r.replace(/\b(\d,\d)P2?\b/g, '$1-bisphosphate').replace(/\b(\d)P\b/g, '$1-phosphate').replace(/-P(?=$|\s)/g, ' phosphate');
  if (kind === 'molecule') r = r.replace(/([A-Za-z])-(\d[\d,]*-(?:bis)?phosphate)/g, '$1 $2');
  if (kind === 'protein' || kind === 'gene') {
    var m = /^([A-Za-z][A-Za-z0-9]*[A-Za-z])(\d+)\/(\d+)$/.exec(r) || /^([A-Za-z][A-Za-z0-9]*\d)([A-Z])\/([A-Z])$/.exec(r);
    if (m) return { pair: [m[1] + m[2], m[1] + m[3]] };
  }
  return r !== t ? { one: r } : null;
}
// a sure answer as one row (a reading's answer is offered, never written by itself)
function rowOf(kind, w, ix, note) {
  var all = (w.is || []).concat(w.encodedBy || []), h, c;
  all.forEach(function (k) { var m = /^hgnc:(\d+)$/.exec(k); if (m && !h) h = ix.hgnc && ix.hgnc.id[m[1]]; m = /^chebi:(?:CHEBI:)?(\d+)$/i.exec(k); if (m && !c) c = m[1]; });
  if ((kind === 'protein' || kind === 'gene') && h) return geneRow(kind, h, note, RANK.exact);
  if (kind === 'molecule' && c) return chemRow(ix, c, note, RANK.exact);
  return null;
}
// Find on the reading's names; the rows marked "read as", a pair's two answers a family to tick (one row each, only
// where its name gives one answer)
function readOn(item, name, ix, ctx) {
  var R = readings(item.kind, name);
  if (!R) return null;
  var names = R.one ? [R.one] : R.pair, said = 'read as ' + names.join(' and '), rows = [];
  for (var i = 0; i < names.length; i++) {
    var res = find(item, names[i], ix, ctx, true), got;
    if (res.mode === 'sure') got = [rowOf(item.kind, res.write, ix, said)].filter(Boolean);
    else if (res.mode === 'none' || res.typed) got = [];
    else got = res.rows.map(function (r) { r.note = r.note + ' · ' + said; return r; });
    if (R.pair && got.length !== 1) return null;   // a pair: each name one answer, or nothing
    rows = rows.concat(got);
  }
  if (!rows.length) return null;
  markCurrent(item.kind, rows, item.keys, ix);
  var fam = !!R.pair || (item.kind === 'protein' || item.kind === 'gene') && rows.length > 1;
  return { mode: fam ? 'family' : 'list', head: (R.pair ? 'Family · ' : head(rows.length) + ' · ') + said, rows: clean(rows.slice(0, MAX)), family: fam, read: names };
}

function find(item, text, ix, ctx, reading) {
  ix = ix || {};
  var kind = item.kind, name = M.shown(text != null && M.shown(text) ? text : item.label), held = M.holds(kind, item.keys);
  var none = { mode: 'none', head: 'No match', rows: [] };
  if (!M.HAVE[kind]) return none;
  if (!name && kind !== 'complex') return none;
  var me = Object.assign({}, item, { label: kind === 'complex' ? '' : name });
  var all = ((ctx && ctx.items) || []).filter(function (x) { return x.id !== item.id; }).concat([me]);
  var C = context({ items: all, procs: ctx && ctx.procs }, ix, item.id);
  // one sure answer, exactly as Annotate writes it, for an element with none of its kind yet
  var w = !held && C.plan[item.id];
  if (w && (w.is.length || w.encodedBy.length || w.property.length)) return { mode: 'sure', head: 'Written · ' + (REASON[w.tier] || 'exact name'), rows: [], write: { is: w.is, encodedBy: w.encodedBy, property: w.property }, reason: REASON[w.tier] || 'exact name' };
  var rows = [];
  if (kind === 'protein' || kind === 'gene') {
    var lr = learnedRows(kind, name, ix), gc = L2.geneCands(name, ix), fam = lr.family || L2.family(name, ix) || gc.length > 1 && L2.sameFamily(gc);
    if (fam && !(ix.hgnc && M.look(ix.hgnc.symbol, name).length)) {
      var fr = [], by = {};
      members(kind, name, ix.hgnc).forEach(function (r) { fr.push(by[r.id] = geneRow(kind, r, 'member', 0)); });
      gc.forEach(function (r) {
        var note = M.look(ix.hgnc.alias, name).indexOf(r) >= 0 ? 'alias' : 'previous symbol';
        if (by[r.id]) by[r.id].note = note;
        else if (kind !== 'protein' || r.uniprot.length) fr.push(by[r.id] = geneRow(kind, r, note, 1));
      });
      var named = lr.family || gc.length;   // a family by its name; else only its members' symbols start with it (PRKAC): said as the search it is
      if (!named) fr.forEach(function (r) { if (r.note === 'member') r.note = 'symbol'; });
      if (fr.length) { markCurrent(kind, fr, item.keys, ix); return { mode: 'family', head: named ? 'Family' : 'No match · starting with ' + name, rows: clean(fr.slice(0, MAX)), family: true, typed: !named }; }
    }
    rows = geneCands(kind, name, ix, C);
  } else if (kind === 'molecule') rows = chemCands(name, ix, C);
  else if (kind === 'compartment' || kind === 'phenotype') rows = goCands(kind, name, ix);
  else if (kind === 'complex') rows = cpxCands(item, ix, C);
  if (rows.length) { rows = order(rows).slice(0, MAX); markCurrent(kind, rows, item.keys, ix); return { mode: 'list', head: head(rows.length), rows: clean(rows) }; }
  // nothing by the name: its readings (readOn), then its start, in the kind's tables; a family's members ticked
  var rd = !reading && name && readOn(item, name, ix, ctx);
  if (rd) return rd;
  var st = name ? starting(kind, name, ix) : [];
  if (!st.length) return none;
  markCurrent(kind, st, item.keys, ix);
  var isFam = (kind === 'protein' || kind === 'gene') && L2.family(name, ix);
  return { mode: isFam ? 'family' : 'list', head: 'No match · starting with ' + name, rows: clean(st), family: !!isFam, typed: true };
}

// the identifiers an element holds of its kind, which a pick replaces: under bqbiol:is or hasVersion its kind's
// identity databases, under isEncodedBy and hasProperty those Annotate writes there
var GENE_SIDE = ['hgnc', 'hgnc.symbol', 'ncbigene', 'entrez.gene', 'ensembl', 'refseq', 'ec-code'];
function replaced(kind, links) {
  return (links || []).filter(function (x) {
    var db = String(x.key || '').split(':')[0].toLowerCase();
    if (!x.key || /^https?:/i.test(x.key)) return false;
    if (x.q === 'bqbiol:is' || x.q === 'bqbiol:hasVersion') return (M.HAVE[kind] || []).indexOf(db) >= 0;
    if (x.q === 'bqbiol:isEncodedBy' || x.q === 'bqbiol:hasProperty') return GENE_SIDE.indexOf(db) >= 0;
    return false;
  });
}

module.exports = { find: find, replaced: replaced, starting: starting, readings: readings, geneRow: geneRow, chemRow: chemRow, mapWord: mapWord, MAX: MAX };
