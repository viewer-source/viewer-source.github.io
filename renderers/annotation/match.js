// A name matched against the name tables (tables.js) in memory: an element's label, as the map shows it. Copied from
// the new editor's lib/annotation/match.js (its build plan row AN1: variants, shown, look, match) with exact() and
// complex() added for Annotate's first layer. Nothing is sent anywhere and nothing is written here.
//   match(kind, label, ix, opts) -> { outcome, how, propose, doubtful, choices, note }   (the master's proposals)
//   exact(kind, label, ix, have) -> { is: [keys], encodedBy: [keys], property: [keys] } | null
//     only an exact hit of exactly one row: an approved HGNC symbol (protein, gene), a ChEBI name (molecule), a GO
//     name, else one term's exact synonym (compartment, phenotype); have: the keys the item already holds under any
//     qualifier, one of its kind's databases among them leaves it as it is (null); a ChEBI entry open (a class, or one
//     with a more defined form: leucine, of L-leucine) is written nowhere (null), the name not saying which form
//   complex(members, ix, have) -> { is: ['complexportal:CPX-n'] } | null
//     members: each drawn member's keys; every member identified by one UniProt accession or one ChEBI id, and exactly
//     one human complex whose participants are those, each once
// Keys as the editor writes them: uniprot:P23219, hgnc:9604, hgnc.symbol:PTGS1, ncbigene:5742, ensembl:ENSG00000095303,
// refseq:NM_000962, ec-code:1.14.99.1, chebi:CHEBI:15843, go:GO:0005829, complexportal:CPX-1.
// kind: as the editor's Identifiers name the element's databases (protein, gene, molecule, compartment, phenotype).
'use strict';

var GREEK = { 'α': 'alpha', 'β': 'beta', 'γ': 'gamma', 'δ': 'delta', 'ε': 'epsilon', 'ζ': 'zeta', 'η': 'eta', 'θ': 'theta',
  'ι': 'iota', 'κ': 'kappa', 'λ': 'lambda', 'μ': 'mu', 'ν': 'nu', 'ξ': 'xi', 'π': 'pi', 'ρ': 'rho', 'σ': 'sigma', 'τ': 'tau',
  'υ': 'upsilon', 'φ': 'phi', 'χ': 'chi', 'ψ': 'psi', 'ω': 'omega' };
// spelled back to a letter only where a Greek letter stands in a name: whole, after a capital, digit, space or hyphen,
// not inside a word (alpha of AMPKalpha, beta of Importin-beta; not the "eta" of metabolism); the short ones not at all
var SPELLED = Object.keys(GREEK).filter(function (c) { return GREEK[c].length >= 4; }).map(function (c) {
  return { c: c, re: new RegExp('(^|[^a-z])(' + GREEK[c] + '|' + GREEK[c][0].toUpperCase() + GREEK[c].slice(1) + ')(?![a-z])', 'g') };
});

// the label as shown: line breaks and runs of spaces as one space
function shown(label) { return String(label == null ? '' : label).replace(/\s+/g, ' ').trim(); }

// every spelling compared: as written, its Greek letters spelled (AMPKα, AMPKalpha) and spelled ones as letters
function variants(label) {
  var a = shown(label), out = [a];
  if (!a) return [];
  var spelled = a.replace(/[α-ω]/g, function (c) { return GREEK[c] || c; });
  var lettered = a;
  SPELLED.forEach(function (g) { lettered = lettered.replace(g.re, function (m, before) { return before + g.c; }); });
  [spelled, lettered].forEach(function (v) { if (out.indexOf(v) < 0) out.push(v); });
  return out;
}

function look(map, label) {   // the rows any spelling of the label finds in one of an index's maps
  var seen = [];
  variants(label).forEach(function (v) { (map[v.toLowerCase()] || []).forEach(function (r) { if (seen.indexOf(r) < 0) seen.push(r); }); });
  return seen;
}

var NONE = function (how, note) { return { outcome: 'nothing', how: how, propose: [], doubtful: [], choices: [], note: note || '' }; };

function geneKeys(r, kind) {
  var keys = ['hgnc.symbol:' + r.symbol], doubt = [];
  if (kind === 'protein') {
    if (r.uniprot.length === 1) keys.push('uniprot:' + r.uniprot[0]);
    else doubt = r.uniprot.map(function (u) { return 'uniprot:' + u; });
  }
  return { keys: keys, doubt: doubt };
}

// the label's pairs in the learned table, of this kind, their keys cut to the kind's databases
function learnedOf(kind, label, L) {
  if (!L || !L.by[kind]) return null;
  var seen = [];
  variants(label).forEach(function (v) {
    (L.by[kind][v.toLowerCase()] || []).forEach(function (r) {
      var keys = r.keys.filter(function (k) { return DBS[kind].indexOf(k.split(':')[0]) >= 0; });
      if (!keys.length) return;
      var same = seen.filter(function (x) { return x.keys.join(' ') === keys.join(' '); })[0];
      if (same) r.maps.forEach(function (m) { if (same.maps.indexOf(m) < 0) same.maps.push(m); });
      else seen.push({ keys: keys, maps: r.maps.slice() });
    });
  });
  if (!seen.length) return null;
  if (seen.length === 1) return { outcome: 'sure', how: 'learned', propose: seen[0].keys, doubtful: [], choices: [], note: 'as in ' + seen[0].maps.join(', '), maps: seen[0].maps };
  return { outcome: 'choice', how: 'learned', propose: [], doubtful: [], note: 'the maps disagree',
    choices: seen.map(function (x) { return { keys: x.keys, name: 'as in ' + x.maps.join(', '), maps: x.maps }; }) };
}

// proteins and genes against HGNC
function gene(kind, label, H, opts, L) {
  if ((opts.species || 'human') !== 'human') return NONE('species', 'HGNC names human genes only');
  var a = shown(label), learned = learnedOf(kind, a, L);
  if (!H) return learned || NONE('no table', 'HGNC table not loaded');
  var one = function (outcome, how, r, note) {
    var g = geneKeys(r, kind);
    return { outcome: outcome, how: how, propose: g.keys, doubtful: g.doubt, choices: [], note: note || '' };
  };
  var hit = look(H.symbol, a);
  if (hit.length === 1) return one('sure', 'symbol', hit[0]);
  if (learned) return learned;
  if (/\//.test(a)) return NONE('several', 'a slash: several genes in one name');
  hit = look(H.previous, a);
  if (hit.length === 1) return one('renamed', 'previous', hit[0], a + ' is now ' + hit[0].symbol);
  if (hit.length > 1) return many(kind, hit, 'previous', a + ' was the symbol of ' + hit.length + ' genes');
  if (variants(a).some(function (v) { return (H.stems[v.toLowerCase()] || 0) >= 2; })) return NONE('family', 'a family: ' + a + '1 and more');
  hit = look(H.alias, a);
  if (hit.length === 1) return one('doubtful', 'alias', hit[0], a + ' is an alias of ' + hit[0].symbol);
  if (hit.length > 1) return many(kind, hit, 'alias', a + ' is an alias of ' + hit.map(function (r) { return r.symbol; }).join(', '));
  return NONE('none');
}
function many(kind, rows, how, note) {
  return { outcome: 'choice', how: how, propose: [], doubtful: [], note: note,
    choices: rows.map(function (r) { return { keys: geneKeys(r, kind).keys, name: r.symbol }; }) };
}

// chemicals against ChEBI, compartments and phenotypes against GO: the entry named so (ChEBI's name is the neutral
// form, ATP not ATP(4-)), else one found by synonym, offered with a doubt for ChEBI; several: a choice
function named(ix, label, key, synonymDoubtful, what, learned) {
  if (!ix) return learned || NONE('no table', what + ' table not loaded');
  var a = shown(label), out = function (outcome, how, rows, note) {
    if (rows.length === 1) return { outcome: outcome, how: how, propose: [key(rows[0])], doubtful: [], choices: [], note: note || '' };
    return { outcome: 'choice', how: how, propose: [], doubtful: [], note: rows.length + ' entries',
      choices: rows.map(function (r) { return { keys: [key(r)], name: r.name }; }) };
  };
  var hit = look(ix.name, a);
  if (hit.length) return out('sure', 'name', hit);
  if (learned) return learned;
  hit = look(ix.synonym, a);
  if (hit.length) return out(synonymDoubtful ? 'doubtful' : 'sure', 'synonym', hit, hit.length === 1 ? a + ' is a synonym of ' + hit[0].name : '');
  return NONE('none');
}
function chebiKey(r) { return 'chebi:CHEBI:' + r.id; }
function goKey(r) { return 'go:GO:' + r.id; }

var DBS = { protein: ['hgnc.symbol', 'uniprot'], gene: ['hgnc.symbol'], molecule: ['chebi'], compartment: ['go', 'mesh'], phenotype: ['go', 'mesh'] };

function match(kind, label, ix, opts) {
  opts = opts || {}; ix = ix || {};
  if (!DBS[kind]) return NONE('kind', 'no databases for ' + kind);
  var have = (opts.have || []).map(function (k) { return String(k).split(':')[0]; });
  if (have.some(function (d) { return DBS[kind].indexOf(d) >= 0; })) return { outcome: 'has', how: 'has', propose: [], doubtful: [], choices: [], note: '' };
  if (!shown(label)) return NONE('no name');
  if (kind === 'protein' || kind === 'gene') return gene(kind, label, ix.hgnc, opts, ix.learned);
  var learned = learnedOf(kind, label, ix.learned);
  if (kind === 'molecule') return named(ix.chebi, label, chebiKey, true, 'ChEBI', learned);
  if (kind === 'compartment') return named(ix.goCc, label, goKey, false, 'GO cellular component', learned);
  return named(ix.goBp, label, goKey, false, 'GO biological process', learned);
}

// the databases whose identifier on an item means it is identified already (any qualifier)
var HAVE = { protein: ['uniprot', 'hgnc', 'hgnc.symbol', 'ncbigene', 'entrez.gene', 'ensembl'], gene: ['uniprot', 'hgnc', 'hgnc.symbol', 'ncbigene', 'entrez.gene', 'ensembl'],
  molecule: ['chebi', 'pubchem.compound', 'kegg.compound', 'hmdb'], compartment: ['go', 'mesh'], phenotype: ['go', 'mesh'], complex: ['complexportal'] };
function holds(kind, have) { return (have || []).some(function (k) { return HAVE[kind].indexOf(String(k).split(':')[0].toLowerCase()) >= 0; }); }
function pre(db, list) { return (list || []).map(function (v) { return db + ':' + v; }); }

// what one HGNC row writes on a protein (UniProt under is when HGNC links one accession, the gene under isEncodedBy, EC
// under hasProperty) or on a gene or RNA (the gene under is)
function rowKeys(kind, r) {
  var gene = ['hgnc:' + r.id, 'hgnc.symbol:' + r.symbol].concat(pre('ncbigene', r.ncbigene), pre('ensembl', r.ensembl));
  if (kind === 'gene') return { is: gene, encodedBy: [], property: [] };
  return { is: r.uniprot.length === 1 ? ['uniprot:' + r.uniprot[0]] : [], encodedBy: gene.concat(pre('refseq', r.refseq)), property: [] };   // EC numbers not written on a protein (an activity's, not the protein's identity)
}
// the ChEBI entry an exact name finds when the first layer leaves it for being open, else null
function openOf(kind, label, ix) {
  if (kind !== 'molecule' || !ix || !ix.chebi || !shown(label)) return null;
  var rows = look(ix.chebi.name, label);
  return rows.length === 1 && rows[0].open && rows[0].open.length ? rows[0] : null;
}
function exact(kind, label, ix, have) {
  ix = ix || {};
  if (!HAVE[kind] || kind === 'complex' || holds(kind, have) || !shown(label)) return null;
  if (kind === 'protein' || kind === 'gene') {
    var hit = ix.hgnc ? look(ix.hgnc.symbol, label) : [];
    if (hit.length !== 1) return null;
    return rowKeys(kind, hit[0]);
  }
  var N = kind === 'molecule' ? ix.chebi : kind === 'compartment' ? ix.goCc : ix.goBp;
  if (!N) return null;
  var rows = look(N.name, label);
  if (!rows.length && kind !== 'molecule') rows = look(N.synonym, label);
  if (rows.length !== 1 || rows[0].open && rows[0].open.length) return null;
  return { is: [kind === 'molecule' ? chebiKey(rows[0]) : goKey(rows[0])], encodedBy: [], property: [] };
}
// a member's one identity: its UniProt accession or its ChEBI id, as Complex Portal names participants
function partOf(keys) {
  var u = (keys || []).filter(function (k) { return /^uniprot:/.test(k); }), c = (keys || []).filter(function (k) { return /^chebi:/.test(k); });
  if (u.length + c.length !== 1) return null;
  return u.length ? u[0].slice(8) : c[0].slice(6);
}
function complex(members, ix, have) {
  if (!ix || !ix.complexes || !members || members.length < 2 || holds('complex', have)) return null;
  var parts = [];
  for (var i = 0; i < members.length; i++) { var p = partOf(members[i]); if (!p) return null; if (parts.indexOf(p) < 0) parts.push(p); }
  var hit = ix.complexes.by[parts.sort().join(' ')] || [];
  return hit.length === 1 ? { is: ['complexportal:' + hit[0].id], encodedBy: [], property: [] } : null;
}

// the keys of one of an index's maps (holder[field]) that start with s, sorted: from the holder when its table is read
// in pieces (pieces.js starting, the pieces of that range fetched), else every key sorted once and kept on the holder
function startingKeys(holder, field, s) {
  var got = holder.starting && holder.starting(field, s);
  if (got) return got;
  var c = holder.__find || (holder.__find = {}), S = c[field] || (c[field] = Object.keys(holder[field]).sort()), out = [];
  var lo = 0, hi = S.length;
  while (lo < hi) { var mid = (lo + hi) >> 1; if (S[mid] < s) lo = mid + 1; else hi = mid; }
  for (var i = lo; i < S.length && S[i].lastIndexOf(s, 0) === 0; i++) out.push(S[i]);
  return out;
}
module.exports = { startingKeys: startingKeys, exact: exact, openOf: openOf, complex: complex, rowKeys: rowKeys, holds: holds, look: look, chebiKey: chebiKey, goKey: goKey, HAVE: HAVE, match: match, variants: variants, shown: shown, DBS: DBS, OUTCOMES: ['sure', 'renamed', 'doubtful', 'choice', 'nothing'] };
