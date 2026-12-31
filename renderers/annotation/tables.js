// The name tables of Annotate: their text as tools/annotation/tables.js writes it and the indexes match.js reads, built
// in one pass in memory. Copied from the new editor's lib/annotation/tables.js (its build plan row AN1) and extended
// here: an HGNC row carries the gene's other identifiers, and a sixth table holds the human complexes of Complex Portal.
// A table's text: a first line "# " and its head as JSON (source, date, url, licence, credit), then one row a line,
// fields by tabs, a list's items by "|":
//   hgnc:  HGNC id (the number), approved symbol, aliases, previous symbols, UniProt accessions, NCBI Gene ids,
//          Ensembl gene ids, RefSeq accessions, EC numbers
//   chebi, go-cc, go-bp:  the identifier's number (ChEBI's, GO's seven digits), name, synonyms; chebi a fourth field,
//          the entry open: its more defined forms' numbers (L-leucine's of leucine), or "class"; the first layer writes
//          no open entry
//   complexes:  Complex Portal accession (CPX-1), recommended name, its participants (UniProt accessions and ChEBI ids,
//               CHEBI:15422), each once, sorted
//   learned:  a label as a map shows it, its kind, the identifiers its curator wrote, the maps that hold that pair
//   groups:  an HGNC gene group's name (the family rule of layer 2)
//   chebi-groups:  a chemical's charged forms joined (ChEBI's conjugate acid, conjugate base, tautomer): the neutral
//                  entry's number (empty where none has charge 0), the group's numbers
//   rhea:  a reviewed human UniProt accession, its gene, the ChEBI numbers of its catalysed Rhea reactions' participants,
//          side metabolites left out, and those reactions' numbers (Rhea's master reactions), each followed by > or <
//          where UniProt names its physiological direction (left to right, right to left)
//   rhea-reactions:  a Rhea master reaction's number, its equation, the ChEBI numbers of its left and of its right side
//   side:  a side metabolite's ChEBI number, its name (never evidence for layer 2's reaction tiers)
// Reads no network and names no page: the tables come in as text, from the site or from a test's folder.
'use strict';

function line(a) { return a.map(function (x) { return Array.isArray(x) ? x.join('|') : String(x == null ? '' : x); }).join('\t'); }
function head(h) { return '# ' + JSON.stringify(h) + '\n'; }
function writeHgnc(rows, h) {
  return head(h) + rows.map(function (r) { return line([r.id, r.symbol, r.aliases, r.previous, r.uniprot, r.ncbigene || [], r.ensembl || [], r.refseq || [], r.ec || []]); }).join('\n') + '\n';
}
function writeNamed(rows, h) { return head(h) + rows.map(function (r) { return line(r.open && r.open.length ? [r.id, r.name, r.synonyms, r.open] : [r.id, r.name, r.synonyms]); }).join('\n') + '\n'; }
function writeComplexes(rows, h) { return head(h) + rows.map(function (r) { return line([r.id, r.name, r.members]); }).join('\n') + '\n'; }

// label and identifier pairs ({ label, kind, keys, map }) as rows of the learned table: one row a label, kind and set
// of keys, its maps listed
function learnedRows(pairs) {
  var by = {}, rows = [];
  (pairs || []).forEach(function (p) {
    var keys = (p.keys || []).slice().sort(), label = String(p.label || '').replace(/\s+/g, ' ').trim();
    if (!label || !keys.length || !p.kind) return;
    var k = label.toLowerCase() + '\t' + p.kind + '\t' + keys.join(' ');
    var r = by[k] || (by[k] = rows[rows.push({ label: label, kind: p.kind, keys: keys, maps: [] }) - 1]);
    if (p.map && r.maps.indexOf(p.map) < 0) r.maps.push(p.map);
  });
  return rows;
}

function parse(text) {
  var L = String(text || '').split(/\r?\n/), h = {}, rows = [];
  if (/^# /.test(L[0] || '')) { try { h = JSON.parse(L[0].slice(2)); } catch (e) { h = {}; } L.shift(); }
  L.forEach(function (l) { if (l) rows.push(l.split('\t').map(function (f, i) { return i >= 2 ? (f ? f.split('|') : []) : f; })); });
  return { head: h, rows: rows };
}
function add(m, k, r) { k = k.toLowerCase(); (m[k] || (m[k] = [])).indexOf(r) < 0 && m[k].push(r); }

// the stem a family's members share: AKT of AKT1 to AKT3, ADCY of ADCY1 to ADCY10, PRKAA of PRKAA1 and PRKAA2
function stem(symbol) { var m = /^(.*?[A-Za-z])\d+[A-Za-z]?$/.exec(symbol); return m ? m[1].toLowerCase() : null; }

function hgncIndex(text) {
  var P = parse(text), ix = { head: P.head, symbol: {}, previous: {}, alias: {}, stems: {}, id: {}, acc: {}, rows: 0 };
  P.rows.forEach(function (f) {
    var r = { id: f[0], symbol: f[1], uniprot: f[4] || [], ncbigene: f[5] || [], ensembl: f[6] || [], refseq: f[7] || [], ec: f[8] || [] };
    ix.rows++;
    ix.id[r.id] = r;
    r.uniprot.forEach(function (u) { (ix.acc[u] || (ix.acc[u] = [])).push(r); });
    add(ix.symbol, r.symbol, r);
    (f[2] || []).forEach(function (a) { add(ix.alias, a, r); });
    (f[3] || []).forEach(function (a) { add(ix.previous, a, r); });
    var s = stem(r.symbol);
    if (s) ix.stems[s] = (ix.stems[s] || 0) + 1;
  });
  return ix;
}
function namedIndex(text) {
  var P = parse(text), ix = { head: P.head, name: {}, synonym: {}, id: {}, rows: 0 };
  P.rows.forEach(function (f) {
    var r = { id: f[0], name: f[1], open: f[3] || [] };
    ix.rows++;
    ix.id[r.id] = r;
    add(ix.name, r.name, r);
    (f[2] || []).forEach(function (s) { add(ix.synonym, s, r); });
  });
  return ix;
}
// complexes by their participants: the sorted list joined by spaces, each entry with its accession and name
function complexIndex(text) {
  var P = parse(text), ix = { head: P.head, by: {}, rows: 0 };
  P.rows.forEach(function (f) {
    var k = (f[2] || []).slice().sort().join(' ');
    ix.rows++;
    (ix.by[k] || (ix.by[k] = [])).push({ id: f[0], name: f[1] });
  });
  return ix;
}

// layer 2's tables: gene group names; ChEBI numbers to their charged-form group; accessions to their reactions'
// participants; the side metabolites
function groupsIndex(text) { var P = parse(text), ix = { head: P.head, name: {}, rows: 0 }; P.rows.forEach(function (f) { ix.name[f[0].toLowerCase()] = 1; ix.rows++; }); return ix; }
function chebiGroupsIndex(text) {
  var P = parse(text), ix = { head: P.head, of: {}, rows: 0 };
  P.rows.forEach(function (f) { var g = { neutral: f[1], all: f[2] || [] }; ix.rows++; g.all.forEach(function (c) { ix.of[c] = g; }); });
  return ix;
}
function rheaIndex(text) { var P = parse(text), ix = { head: P.head, of: {}, rx: {}, gene: {}, rows: 0 }; P.rows.forEach(function (f) { ix.of[f[0]] = f[2] || []; ix.rx[f[0]] = f[3] || []; ix.gene[f[0]] = f[1]; ix.rows++; }); return ix; }
function rheaReactionsIndex(text) { var P = parse(text), ix = { head: P.head, of: {}, rows: 0 }; P.rows.forEach(function (f) { ix.of[f[0]] = { eq: f[1], left: f[2] || [], right: f[3] || [] }; ix.rows++; }); return ix; }
function sideIndex(text) { var P = parse(text), ix = { head: P.head, of: {}, rows: 0 }; P.rows.forEach(function (f) { ix.of[f[0]] = f[1]; ix.rows++; }); return ix; }
function writeList(rows, h, fields) { return head(h) + rows.map(function (r) { return line(fields.map(function (k) { return r[k]; })); }).join('\n') + '\n'; }

// the learned table, and the open map's own pairs added to it: by kind, then by label in small letters
function learnedIndex(text, pairs) {
  var P = parse(text), ix = { head: P.head, by: {}, rows: 0 };
  function put(r) {
    var m = ix.by[r.kind] || (ix.by[r.kind] = {}), k = r.label.toLowerCase(), have = (m[k] || []).filter(function (x) { return x.keys.join(' ') === r.keys.join(' '); })[0];
    if (have) { r.maps.forEach(function (x) { if (have.maps.indexOf(x) < 0) have.maps.push(x); }); return; }
    (m[k] || (m[k] = [])).push({ label: r.label, keys: r.keys.slice(), maps: r.maps.slice() });
    ix.rows++;
  }
  P.rows.forEach(function (f) { put({ label: f[0], kind: f[1], keys: (f[2] || []).slice().sort(), maps: f[3] || [] }); });
  learnedRows(pairs).forEach(put);
  return ix;
}

// every table read: texts by name (NAMES), any of them missing
function index(texts, pairs) {
  var t = texts || {};
  return { hgnc: t.hgnc != null ? hgncIndex(t.hgnc) : null, chebi: t.chebi != null ? namedIndex(t.chebi) : null,
    goCc: t['go-cc'] != null ? namedIndex(t['go-cc']) : null, goBp: t['go-bp'] != null ? namedIndex(t['go-bp']) : null,
    complexes: t.complexes != null ? complexIndex(t.complexes) : null,
    groups: t.groups != null ? groupsIndex(t.groups) : null, chebiGroups: t['chebi-groups'] != null ? chebiGroupsIndex(t['chebi-groups']) : null,
    rhea: t.rhea != null ? rheaIndex(t.rhea) : null, rheaReactions: t['rhea-reactions'] != null ? rheaReactionsIndex(t['rhea-reactions']) : null, side: t.side != null ? sideIndex(t.side) : null,
    learned: t.learned != null || pairs ? learnedIndex(t.learned || '', pairs) : null };
}

// the tables an item's identifiers came from, as Annotate's notes line names them, so a map traces the data that
// annotated it: 'HGNC <date>', 'UniProt <release>' (a release named so, as 2026_04), joined by ', '. keys: what was written
// (db:id); kind: the item's (a compartment's GO from the cellular component table); tier: layer 2's (learned names, a
// reaction's Rhea, charged forms); ix: index() of the tables in use
var FROM = { hgnc: 'hgnc', 'hgnc.symbol': 'hgnc', uniprot: 'hgnc', ncbigene: 'hgnc', ensembl: 'hgnc', refseq: 'hgnc', ec: 'hgnc', 'ec-code': 'hgnc',
  chebi: 'chebi', complexportal: 'complexes' };
function sourcesOf(keys, kind, tier, ix) {
  var want = [], out = [];
  (keys || []).forEach(function (k) {
    var db = String(k).split(':')[0].toLowerCase(), t = db === 'go' ? (kind === 'compartment' ? 'goCc' : 'goBp') : FROM[db];
    if (t && want.indexOf(t) < 0) want.push(t);
  });
  if (tier === 'learned') want.push('learned');
  if (tier === 'reaction') want.push('rhea');
  if (tier === 'charged') want.push('chebiGroups');
  want.forEach(function (t) {
    var h = ix && ix[t] && ix[t].head;
    if (!h || !h.date) return;
    var name = t === 'learned' ? 'learned names' : t === 'rhea' ? 'UniProt' : h.source;
    var s = name + ' ' + (/^\d{4}_\d\d$/.test(h.release || '') ? h.release : h.date);
    if (out.indexOf(s) < 0) out.push(s);
  });
  return out.join(', ');
}

// the text of Find's circled i: each source's release in tables.json (about), the tables Annotate makes itself left out,
// one over 12 months before today (YYYY-MM-DD) marked
function datesLine(about, today) {
  var T = (about && about.tables) || {}, seen = [], out = [];
  Object.keys(T).forEach(function (n) {
    var t = T[n];
    if (!t.source || t.source === 'Annotate' || !t.date) return;
    var uni = /^\d{4}_\d\d$/.test(t.release || ''), s = t.source + (uni ? (/UniProt/.test(t.source) ? ' ' : ', released with UniProt ') + t.release + ' of ' + t.date : ' of ' + t.date);   // Rhea names no release of its own: UniProt's, said so
    if (seen.indexOf(s) >= 0) return;
    seen.push(s);
    var old = today && (Date.parse(today) - Date.parse(t.date)) / 864e5 > 365;
    out.push(s + (old ? ' (over a year old)' : ''));
  });
  return out.length ? 'Names are matched against tables kept on this site: ' + out.join(', ') + '.' : '';
}

module.exports = { sourcesOf: sourcesOf, datesLine: datesLine, writeHgnc: writeHgnc, writeNamed: writeNamed, writeComplexes: writeComplexes, writeList: writeList, learnedRows: learnedRows, parse: parse, index: index, stem: stem,
  NAMES: ['hgnc', 'chebi', 'go-cc', 'go-bp', 'complexes', 'groups', 'chebi-groups', 'rhea', 'rhea-reactions', 'side', 'learned'] };
