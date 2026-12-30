// Annotate's second layer: the items the first layer (match.js exact) left empty, still silent: written only where
// exactly one entry fits, else nothing. Tiers in order, an item written by one not seen by the next:
//   learned names   a label one identity carries on every map that holds it (the learned table, the open map's own
//                   pairs added), written as that identity; a label its curators wrote as several genes is a
//                   family, written by no tier
//   family rule     a protein or gene label that is no approved symbol, where two or more approved symbols are the
//                   label and a member's suffix (one or two letters, at most one digit; after a final digit a letter
//                   first), the label three signs or more, or an HGNC gene group's name: no candidates, nothing written
//   previous symbol a previous HGNC symbol of exactly one gene that is no other gene's alias
//   charged forms   a chemical name whose entries are the charged forms of one chemical: its neutral entry
//   reactions       a name of several genes (or one by an alias), or several chemicals (or one by a synonym), decided
//                   by the map's processes: a protein's candidate whose Rhea reactions hold a chemical identified on a
//                   process it catalyses; a chemical's candidate held by the Rhea reactions of an identified catalyst of
//                   a process it is drawn in; side metabolites never count; exactly one candidate with that evidence
//                   and every other with none; in passes, what one writes an anchor for the next, at most five
//   complexes       (match.js complex) after the members, layer 2's included
// Nothing is sent anywhere. The item and process shapes are annotate.js's:
//   items [{ id, kind, label, keys, members, nodes }]   nodes: every node id that stands for the item (its aliases)
//   procs [{ ins: [node], outs: [node], cats: [node] }]
//   plan2(items, procs, ix) -> { id: { is, encodedBy, property, tier } } for the items written
'use strict';
var M = require('./match.js');

var NAME_KINDS = { protein: 1, gene: 1, molecule: 1, compartment: 1, phenotype: 1 };

// the identity a learned key names, as the keys one written item gets
function fromLearned(kind, keys, ix) {
  var H = ix.hgnc;
  if (kind === 'protein' || kind === 'gene') {
    var rows = [];
    keys.forEach(function (k) {
      var c = k.indexOf(':'), db = k.slice(0, c), v = k.slice(c + 1), r = null;
      if (!H) return;
      if (db === 'hgnc') r = H.id[v.replace(/^HGNC:/i, '')] ? [H.id[v.replace(/^HGNC:/i, '')]] : [];
      else if (db === 'hgnc.symbol') r = H.symbol[v.toLowerCase()] || [];
      else if (db === 'uniprot') r = KA[v.replace(/-\d+$/, '')] || [];
      (r || []).forEach(function (x) { if (rows.indexOf(x) < 0) rows.push(x); });
    });
    return rows.length === 1 ? M.rowKeys(kind, rows[0]) : null;
  }
  var db = kind === 'molecule' ? 'chebi' : 'go', one = keys.filter(function (k) { return k.split(':')[0] === db; });
  if (one.length !== 1) return null;
  if (kind === 'molecule') { var n = chebiNum(one[0]), g = groupOf(n, ix); return { is: ['chebi:CHEBI:' + (g && g.neutral ? g.neutral : n)], encodedBy: [], property: [] }; }
  return { is: [one[0]], encodedBy: [], property: [] };
}
// a curator's keys as one identity of the item's kind, the form the learned table keeps: one HGNC gene, one ChEBI
// charged-form group by its first number, one GO term; null for none or several, a protein's or gene's several genes
// ['family'] (PI3K as its curator wrote it: the name learned as a family, which no tier writes)
var FAMILY = 'family';
function identity(kind, keys, ix) {
  if (kind === 'protein' || kind === 'gene') {
    var H = ix.hgnc, rows = [];
    if (!H) return null;
    var KI = H.keyId || H.id, KA = H.keyAcc || H.acc;   // read in pieces: slim rows by number and accession (pieces.js PARTS.hgnc.keys)
    (keys || []).forEach(function (k) {
      var c = k.indexOf(':'), db = k.slice(0, c), v = k.slice(c + 1), r = [];
      if (db === 'hgnc') r = KI[v.replace(/^HGNC:/i, '')] ? [KI[v.replace(/^HGNC:/i, '')]] : [];
      else if (db === 'hgnc.symbol') r = H.symbol[v.toLowerCase()] || [];
      else if (db === 'uniprot') r = KA[v.replace(/-\d+$/, '')] || [];
      r.forEach(function (x) { if (!rows.some(function (y) { return y.id === x.id; })) rows.push(x); });   // by number: a whole row and a slim one are the same gene
    });
    return rows.length === 1 ? ['hgnc:' + rows[0].id] : rows.length > 1 ? [FAMILY] : null;
  }
  if (kind === 'molecule') {
    var g = [];
    (keys || []).forEach(function (k) { if (/^chebi:/i.test(k)) { var x = groupKey(chebiNum(k), ix); if (g.indexOf(x) < 0) g.push(x); } });
    return g.length === 1 ? ['chebi:CHEBI:' + g[0]] : null;
  }
  if (kind === 'compartment' || kind === 'phenotype') {
    var t = (keys || []).filter(function (k) { return /^go:/i.test(k); });
    return t.length === 1 ? [t[0]] : null;
  }
  return null;
}
function learned(it, ix) {
  var L = ix.learned && ix.learned.by[it.kind];
  if (!L) return null;
  var seen = [];
  M.variants(it.label).forEach(function (v) { (L[v.toLowerCase()] || []).forEach(function (r) { var k = r.keys.join(' '); if (seen.indexOf(k) < 0) seen.push(k); }); });
  if (seen.indexOf(FAMILY) >= 0) return FAMILY;
  return seen.length === 1 ? fromLearned(it.kind, seen[0].split(' '), ix) : null;
}

function upper(s) { return String(s).toUpperCase(); }
function family(label, ix) {
  var H = ix.hgnc, a = M.shown(label).split(' (for ')[0].trim();
  if (!H || !a) return false;
  if (M.look(H.symbol, a).length) return false;
  if (ix.groups && M.variants(a).some(function (v) { return ix.groups.name[v.toLowerCase()]; })) return true;
  var u = upper(a);
  if (u.length < 3) return false;
  var n = 0, re = /^[A-Z]{1,2}\d?$/, S = M.startingKeys(H, 'symbol', u.toLowerCase()).map(upper).sort();
  for (var i = 0; i < S.length; i++) {
    if (S[i].indexOf(u) !== 0) continue;
    var rest = S[i].slice(u.length);
    if (re.test(rest) && !(/\d$/.test(u) && /^\d/.test(rest)) && ++n >= 2) return true;
  }
  return false;
}

function chebiNum(k) { return String(k).replace(/^chebi:/i, '').replace(/^CHEBI:/i, ''); }
function groupOf(n, ix) { return ix.chebiGroups ? ix.chebiGroups.of[n] || null : null; }
function groupKey(n, ix) { var g = groupOf(n, ix); return g ? g.all[0] : n; }   // one chemical's every form, by one number
function side(n, ix) {
  if (!ix.side) return false;
  if (ix.side.of[n] != null) return true;
  var g = groupOf(n, ix);
  return !!g && g.all.some(function (c) { return ix.side.of[c] != null; });
}

// the candidates a protein or gene name gives when the first layer found no approved symbol: genes by previous symbol
// and by alias
function geneCands(label, ix) {
  var H = ix.hgnc, out = [];
  if (!H) return out;
  M.look(H.previous, label).concat(M.look(H.alias, label)).forEach(function (r) { if (out.indexOf(r) < 0) out.push(r); });
  return out;
}
// a name that is the alias of two or more genes of one family (PI3K of PIK3CA, PIK3CB, PIK3CD: their symbols' one
// stem, as tables.js stem reads it) names the family, never one of them
function sameFamily(rows) {
  var by = {};
  return rows.some(function (r) { var m = /^(.*?[A-Za-z])\d+[A-Za-z]?$/.exec(r.symbol), s = m && m[1].toLowerCase(); return s && (by[s] = (by[s] || 0) + 1) >= 2; });
}
function previousOne(label, ix) {
  var H = ix.hgnc;
  if (!H) return null;
  var p = M.look(H.previous, label);
  if (p.length !== 1) return null;
  var other = M.look(H.alias, label).filter(function (r) { return r !== p[0]; });
  return other.length ? null : p[0];
}
// a chemical name's candidates, one a charged-form group: { key, neutral, byName, open }; open when the entry named
// or its neutral one is open in ChEBI (a class, or a more defined form exists: leucine, mevalonate), never written
function chemCands(label, ix) {
  var C = ix.chebi, by = {}, out = [];
  if (!C) return out;
  function isOpen(n) { var r = C.id && C.id[n]; return !!(r && r.open && r.open.length); }
  function put(r, byName) {
    var k = groupKey(r.id, ix), g = groupOf(r.id, ix), neutral = g ? g.neutral : r.id, o = isOpen(r.id) || isOpen(neutral);
    if (!by[k]) out.push(by[k] = { key: k, neutral: neutral, byName: byName, open: o });
    else { if (byName) by[k].byName = true; if (o) by[k].open = true; }
  }
  M.look(C.name, label).forEach(function (r) { put(r, true); });
  M.look(C.synonym, label).forEach(function (r) { put(r, false); });
  return out;
}

function accsOf(keys, ix) {
  var out = [];
  (keys || []).forEach(function (k) {
    var c = k.indexOf(':'), db = k.slice(0, c), v = k.slice(c + 1), rows = [];
    if (db === 'uniprot') { v = v.replace(/-\d+$/, ''); if (out.indexOf(v) < 0) out.push(v); return; }
    if (!ix.hgnc) return;
    if (db === 'hgnc') rows = ix.hgnc.id[v.replace(/^HGNC:/i, '')] ? [ix.hgnc.id[v.replace(/^HGNC:/i, '')]] : [];
    else if (db === 'hgnc.symbol') rows = ix.hgnc.symbol[v.toLowerCase()] || [];
    rows.forEach(function (r) { r.uniprot.forEach(function (u) { if (out.indexOf(u) < 0) out.push(u); }); });
  });
  return out;
}
function chemsOf(keys, ix) {
  var out = [];
  (keys || []).forEach(function (k) { if (/^chebi:/i.test(k)) { var n = chebiNum(k); if (!side(n, ix)) { var g = groupKey(n, ix); if (out.indexOf(g) < 0) out.push(g); } } });
  return out;
}
// a protein's Rhea participants, by charged-form group
function rheaGroups(acc, ix, memo) {
  if (memo[acc]) return memo[acc];
  var s = {};
  ((ix.rhea && ix.rhea.of[acc]) || []).forEach(function (n) { if (!side(n, ix)) s[groupKey(n, ix)] = 1; });
  return (memo[acc] = s);
}

// off: tiers kept from writing ({ learned: 1, previous: 1, charged: 1, reaction: 1, complex: 1 }), as the gate decides
function plan2(items, procs, ix, off) {
  ix = ix || {}; off = off || {};
  var out = {}, keys = {}, item = {}, node = {}, memo = {};
  items.forEach(function (it) { keys[it.id] = (it.keys || []).slice(); item[it.id] = it; (it.nodes || [it.id]).forEach(function (n) { node[n] = it.id; }); });
  function write(it, r, tier) {
    if (off[tier]) return false;
    if (!r || !r.is.length && !r.encodedBy.length && !r.property.length) return false;
    out[it.id] = { is: r.is, encodedBy: r.encodedBy, property: r.property, tier: tier };
    keys[it.id] = keys[it.id].concat(r.is, r.encodedBy);
    return true;
  }
  var open = items.filter(function (it) { return NAME_KINDS[it.kind] && M.shown(it.label) && !M.holds(it.kind, it.keys); });
  var pending = [];
  open.forEach(function (it) {
    var lr = learned(it, ix);
    if (lr === FAMILY || write(it, lr, 'learned')) return;
    if (it.kind === 'protein' || it.kind === 'gene') {
      if (family(it.label, ix)) return;
      var p = previousOne(it.label, ix);
      if (p) { write(it, M.rowKeys(it.kind, p), 'previous'); return; }
      var gc = geneCands(it.label, ix);
      if (gc.length && !sameFamily(gc)) pending.push({ it: it, genes: gc });
    } else if (it.kind === 'molecule') {
      var cc = chemCands(it.label, ix), named = cc.filter(function (c) { return c.byName; });
      if (named.length === 1 && cc.length === 1) { if (named[0].neutral && !named[0].open) write(it, { is: ['chebi:CHEBI:' + named[0].neutral], encodedBy: [], property: [] }, 'charged'); return; }
      if (cc.length) pending.push({ it: it, chems: cc });
    }
  });
  // each process's sides by item
  var P = (procs || []).map(function (p) {
    var f = function (L) { var o = []; (L || []).forEach(function (n) { var i = node[n]; if (i != null && o.indexOf(i) < 0) o.push(i); }); return o; };
    return { parts: f(p.ins).concat(f(p.outs)), cats: f(p.cats) };
  });
  for (var pass = 0; pass < 5 && pending.length; pass++) {
    var now = [];
    pending.forEach(function (q) {
      var it = q.it, ok = [], any = false;
      if (q.genes) {
        var near = {};   // chemicals identified on the processes the item catalyses
        P.forEach(function (p) { if (p.cats.indexOf(it.id) >= 0) p.parts.forEach(function (i) { chemsOf(keys[i], ix).forEach(function (g) { near[g] = 1; }); }); });
        q.genes.forEach(function (r) {
          var has = r.uniprot.some(function (u) { var s = rheaGroups(u, ix, memo); return Object.keys(near).some(function (g) { return s[g]; }); });
          if (has) ok.push(r);
        });
        if (ok.length === 1) now.push([it, M.rowKeys(it.kind, ok[0])]);
      } else {
        var cat = {};   // the accessions of the identified catalysts of the processes the item is drawn in
        P.forEach(function (p) { if (p.parts.indexOf(it.id) >= 0) p.cats.forEach(function (i) { accsOf(keys[i], ix).forEach(function (a) { cat[a] = 1; }); }); });
        q.chems.forEach(function (c) {
          if (side(c.key, ix)) return;
          if (Object.keys(cat).some(function (a) { return rheaGroups(a, ix, memo)[c.key]; })) ok.push(c);
        });
        if (ok.length === 1 && ok[0].neutral && !ok[0].open) now.push([it, { is: ['chebi:CHEBI:' + ok[0].neutral], encodedBy: [], property: [] }]);
      }
    });
    if (!now.length) break;
    now.forEach(function (w) { write(w[0], w[1], 'reaction'); });
    pending = pending.filter(function (q) { return !out[q.it.id]; });
  }
  // complexes from their members' identities, the first layer's and this one's (the caller's own complex step runs
  // before this layer; one the members of which this layer identified is tried here)
  items.forEach(function (it) {
    if (it.kind !== 'complex' || M.holds('complex', keys[it.id])) return;
    var r = M.complex((it.members || []).map(function (m) { return keys[m] || []; }), ix, keys[it.id]);
    if (r) write(it, r, 'complex');
  });
  return out;
}

// the tiers that failed the gate in this editor (viewer/tests/annotate-gate.js): kept off
var OFF = {};
// both layers: { id: { is, encodedBy, property, tier } }, tier 'exact' and 'complex1' for the first layer's
function planAll(items, procs, ix, off) {
  var out = {}, got = {};
  items.forEach(function (it) {
    got[it.id] = (it.keys || []).slice();
    if (it.kind === 'complex') return;
    var r = M.exact(it.kind, it.label, ix, it.keys);
    if (!r || !r.is.length && !r.encodedBy.length && !r.property.length) return;
    got[it.id] = got[it.id].concat(r.is, r.encodedBy);
    out[it.id] = { is: r.is, encodedBy: r.encodedBy, property: r.property, tier: 'exact' };
  });
  items.forEach(function (it) {
    if (it.kind !== 'complex') return;
    var r = M.complex((it.members || []).map(function (m) { return got[m] || []; }), ix, it.keys);
    if (r) { out[it.id] = { is: r.is, encodedBy: [], property: [], tier: 'complex1' }; got[it.id] = got[it.id].concat(r.is); }
  });
  var two = plan2(items.map(function (it) { return Object.assign({}, it, { keys: got[it.id] }); }), procs, ix, off === undefined ? OFF : off);
  Object.keys(two).forEach(function (id) { out[id] = two[id]; });
  return out;
}

module.exports = { plan2: plan2, planAll: planAll, OFF: OFF, identity: identity, family: family, previousOne: previousOne, chemCands: chemCands, geneCands: geneCands, sameFamily: sameFamily,
  accsOf: accsOf, chemsOf: chemsOf, rheaGroups: rheaGroups, groupKey: groupKey, groupOf: groupOf, side: side, FAMILY: FAMILY };
