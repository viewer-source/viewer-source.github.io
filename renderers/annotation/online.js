// Find's Search online (book viewer/annotating-processes-8, built in step 9): when the site's tables give a name no
// candidate, one press sends that name, and nothing else (no map, file or project name), to one database chosen by the
// element's kind, and lists up to five answers for a person to pick; nothing is written by itself, and Annotate on the
// whole map never asks. The page fetches (editor/src/annotate.js findOnline), the tables' worker parses (parse), so the
// runs stay what they are: no network inside them.
//   queries(kind, text) -> { db, sent: [name], urls: [url], first } or null (a kind with no service)
//     protein, gene, RNA: UniProt, reviewed human entries, protein names and gene names with their synonyms; the name as
//       written, a pair "ERK1/2" as two requests (find.js readings); Greek letters spelled out ("AMPK alpha")
//     chemical: ChEBI's search; the name as Find reads it, then as written if that gives nothing (first: stop at the
//       first request that answers)
//   parse(kind, answers, ix, keys) -> { mode, head, rows, family, online: { db, release, sent } }   keys: the element's own, for current
//     answers: [{ sent, status, text, release }] as the page got them (status 0: not reached)
//     proteins: the genes the site's HGNC table holds, an exact gene, an exact name or a synonym before a partial match, UniProt's
//       order kept within each; rows to tick, none ticked. Chemicals: ChEBI's order, charged forms folded into their
//       neutral entry as Find does, rows to click
'use strict';
var M = require('./match.js'), L2 = require('./layer2.js'), FD = require('./find.js');

var ROWS = 5;
var GREEK = { 'α': 'alpha', 'β': 'beta', 'γ': 'gamma', 'δ': 'delta', 'ε': 'epsilon', 'ζ': 'zeta', 'η': 'eta', 'θ': 'theta', 'ι': 'iota', 'κ': 'kappa',
  'λ': 'lambda', 'μ': 'mu', 'ν': 'nu', 'ξ': 'xi', 'π': 'pi', 'ρ': 'rho', 'σ': 'sigma', 'τ': 'tau', 'φ': 'phi', 'χ': 'chi', 'ψ': 'psi', 'ω': 'omega' };
function greek(t) { return t.replace(/([A-Za-z0-9])?([α-ω])/g, function (m, a, g) { return (a ? a + ' ' : '') + (GREEK[g] || g); }); }
function db(kind) { return kind === 'protein' || kind === 'gene' ? 'UniProt' : kind === 'molecule' ? 'ChEBI' : null; }
function uniprotUrl(name) {
  var q = '(protein_name:"' + name.replace(/"/g, '') + '" OR gene:"' + name.replace(/"/g, '') + '") AND organism_id:9606 AND reviewed:true';
  return 'https://rest.uniprot.org/uniprotkb/search?query=' + encodeURIComponent(q) + '&fields=accession,gene_primary,protein_name,gene_synonym&format=tsv&size=25';
}
function chebiUrl(name) { return 'https://www.ebi.ac.uk/chebi/backend/api/public/es_search/?term=' + encodeURIComponent(name) + '&size=10'; }
function queries(kind, text) {
  var d = db(kind), name = M.shown(text);
  if (!d || !name) return null;
  var R = FD.readings(kind, name);
  if (d === 'UniProt') {
    var names = (R && R.pair ? R.pair : [name]).map(greek);   // only the pair read: a phosphate reading of a protein's name (AKT1-P as "AKT1 phosphate") finds nothing in UniProt
    return { db: d, sent: names, urls: names.map(uniprotUrl), first: false };
  }
  var tries = [R && R.one, name].filter(function (x, i, a) { return x && a.indexOf(x) === i; });
  return { db: d, sent: tries, urls: tries.map(chebiUrl), first: true };
}
// ---- the answers ----
var HOW = { 'exact gene': 0, 'exact name': 1, synonym: 2, partial: 3 };
function proteins(kind, answers, ix) {
  var H = ix.hgnc, rows = [], seen = {};
  answers.forEach(function (a) {
    var sent = a.sent.toLowerCase();
    String(a.text || '').split('\n').slice(1).forEach(function (line, j) {
      var c = line.split('\t');
      if (!c[1]) return;
      var r = H && M.look(H.symbol, c[1]).filter(function (x) { return x.symbol === c[1]; })[0];
      if (!r || seen[r.id] || kind === 'protein' && !r.uniprot.length) return;
      var names = String(c[2] || '').replace(/\)/g, '').split(' (').map(function (s) { return s.trim().toLowerCase(); });
      var syn = String(c[3] || '').toLowerCase().split(' ');
      var how = c[1].toLowerCase() === sent ? 'exact gene' : names[0] === sent ? 'exact name' : names.indexOf(sent) >= 0 || syn.indexOf(sent) >= 0 ? 'synonym' : 'partial';
      var row = FD.geneRow(kind, r, String(c[2] || '').replace(/ \(.*$/, '') + ' · ' + how, HOW[how] * 1000 + j);
      seen[r.id] = 1;
      rows.push(row);
    });
  });
  rows.sort(function (a, b) { return a.rank - b.rank; });
  return rows;
}
var NTH = ['1st', '2nd', '3rd', '4th', '5th'];
function chemicals(answer, ix) {
  var j = {}, rows = [], seen = {};
  try { j = JSON.parse(answer.text || '{}'); } catch (e) { j = {}; }
  (j.results || []).forEach(function (x) {
    var s = x && x._source || {}, n = String(s.chebi_accession || '').replace(/^CHEBI:/, '');
    if (!/^\d+$/.test(n) || rows.length >= ROWS) return;
    var g = L2.groupKey(n, ix);
    if (seen[g]) return;
    seen[g] = 1;
    var G = L2.groupOf(n, ix), to = G && G.neutral && String(G.neutral) !== n ? String(G.neutral) : n;
    var row = FD.chemRow(ix, to, '', rows.length);
    if (to === n && !(ix.chebi && ix.chebi.id[n])) row.name = String(s.ascii_name || s.name || row.name).replace(/<[^>]+>/g, '');   // an entry newer than the site's table: ChEBI's own name
    row.note = NTH[rows.length] + (to !== n ? ', its neutral entry' : '');
    rows.push(row);
  });
  return rows;
}
// ChEBI's release, the day its index was built, from the index name's last eight digits (day, month, year)
function chebiRelease(answer) {
  var m = /"_index"\s*:\s*"[^"]*?(\d{2})(\d{2})(\d{4})"/.exec(String(answer.text || ''));
  return m ? m[3] + '-' + m[2] + '-' + m[1] : '';
}
// current: the element holds it now (its keys, as Find marks its own rows): a gene by its UniProt or HGNC key, a chemical
// by any form of its charged-form group; a click on it writes nothing
function strip(rows, keys, ix) {
  var K = (keys || []).map(function (k) { return String(k).toLowerCase(); });
  var chem = K.filter(function (k) { return /^chebi:/.test(k); }).map(function (k) { return String(L2.groupKey(k.replace(/^chebi:(chebi:)?/, ''), ix)); });
  rows.forEach(function (r) {
    if (r.chem != null) r.current = chem.indexOf(String(r.chem)) >= 0;
    else r.current = [].concat(r.write.is, r.write.encodedBy, r.version || []).some(function (k) { return /^(uniprot|hgnc):/i.test(k) && K.indexOf(k.toLowerCase()) >= 0; });
    delete r.rank; delete r.gene; delete r.chem;
  });
  return rows;
}
function parse(kind, answers, ix, keys) {
  ix = ix || {};
  var d = db(kind), list = answers || [], ok = list.filter(function (a) { return a.status === 200 || a.status === 404; });
  if (!d) return null;
  if (!ok.length) return { mode: 'off', head: '', rows: [], online: { db: d, release: '', sent: [] } };   // none reached
  var rows, release, sent = ok.map(function (a) { return a.sent; });
  if (d === 'UniProt') {
    rows = proteins(kind, ok.filter(function (a) { return a.status === 200; }), ix).slice(0, ROWS);
    release = (ok[0].release || '').trim();
  } else {
    var a = ok.filter(function (x) { return x.status === 200 && chemicals(x, ix).length; })[0] || ok[ok.length - 1];
    rows = a.status === 200 ? chemicals(a, ix) : [];
    release = chebiRelease(a);
    sent = [a.sent];
  }
  var on = { db: d, release: release, sent: sent }, tag = d + (release ? ' ' + release : '') + ' · online';
  if (!rows.length) return { mode: 'none', head: tag, rows: [], online: on, said: 'Nothing found in ' + d + '. Edit the name in the box and press again.' };
  if (d === 'UniProt') return { mode: 'family', head: tag + ' · tick the ones meant', rows: strip(rows, keys, ix), family: true, online: on };
  return { mode: 'list', head: tag + ' · searched "' + sent[0] + '" · ranked guess, tick the one meant', rows: strip(rows, keys, ix), online: on };
}
// the notes line's words for a pick (annotate.js findWrite): the identifiers, the database, its release and the day
function noteOf(keys, online, day) { return keys.join(' ') + ' (' + online.db + (online.release ? ' ' + online.release : '') + ', searched online ' + day + ')'; }
module.exports = { queries: queries, parse: parse, noteOf: noteOf, db: db, greek: greek, ROWS: ROWS };
