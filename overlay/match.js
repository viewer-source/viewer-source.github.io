// The master of the overlay code for the first edition; begun as the rebuilt editor's lib/overlay/match.js at e7b0be5d, which takes it back later.
// Data visualisation: a table's rows matched to a drawing's elements (build plan row DV1; book
// #/viewer-from-scratch/data-visualisation-design, section 4; methods statement data-visualisation-4, Matching).
//   FreshOverlayMatch.keys(d) -> { key: [glyph ids] }: each glyph's label with case and spaces ignored, and its
//     annotated identifiers (its own refs and its group's): HGNC symbol, UniProt accession, ChEBI identifier
//   FreshOverlayMatch.key(name) -> a row's name as it is looked up
//   FreshOverlayMatch.names(table, d) -> the text column matching the most elements of d (the names column)
//   FreshOverlayMatch.match(table, set, d, v, sig) -> { byGlyph: { glyph id: row }, matched, unmatched [rows],
//     missing [rows], dates [rows], rows }
//     set: the data set's index in table.sets; v: its values after the value type (the table's by default), used to
//     break ties; sig: [true or false] a row's significance (unused here, kept with the result's caller)
//   A row matching several elements is drawn on each. Several rows on one element: the smallest q value (p with no q),
//   ties broken by the largest |v|. Rows matching nothing are listed; a row with no value leaves its elements faded.
(function () {
  'use strict';
  var NS = { 'hgnc.symbol': 1, uniprot: 1, chebi: 1 };
  function key(s) { return String(s == null ? '' : s).replace(/\s+/g, '').toLowerCase(); }
  function refKey(r) {   // 'hgnc.symbol:TP53', 'urn:miriam:uniprot:P04637', 'https://identifiers.org/CHEBI:15422' -> the id's key
    var s = String(r);
    try { s = decodeURIComponent(s); } catch (e) { /* kept as written */ }
    s = s.replace(/^urn:miriam:/i, '').replace(/^https?:\/\/(www\.)?identifiers\.org\//i, '');
    var m = /^(hgnc\.symbol|uniprot|chebi)[:/](.+)$/i.exec(s), ns, id;
    if (m) { ns = m[1].toLowerCase(); id = m[2]; }
    else if (/^chebi:\d+$/i.test(s)) { ns = 'chebi'; id = s; }
    else return null;
    if (!NS[ns]) return null;
    if (ns === 'chebi' && !/^chebi:/i.test(id)) id = 'CHEBI:' + id;
    return key(id);
  }
  function keys(d) {
    var out = {};
    function add(k, h) { if (!k) return; (out[k] = out[k] || []); if (out[k].indexOf(h) < 0) out[k].push(h); }
    Object.keys(d.glyphs).forEach(function (h) {
      var g = d.glyphs[h], grp = d.group(h), refs = (g.refs || []).concat(grp && grp.refs || []);
      add(key(g.label && typeof g.label === 'object' ? g.label.text : g.label), h);   // a drawing's label is { text, name } (lib/drawing.js); DV2 found the string-only reading matched no opened map
      refs.forEach(function (r) { add(refKey(r), h); });
    });
    return out;
  }
  function match(table, set, d, v) {
    var vals = v || table.sets[set].values, sig = table.q || table.p, k = keys(d), byGlyph = {}, matched = 0;
    var unmatched = [], missing = [], dates = [];
    table.rows.forEach(function (row, i) {
      if (row.date) { dates.push(i); return; }
      var hs = k[key(row.name)];
      if (vals[i] == null) { missing.push(i); return; }
      if (!hs || !row.name) { unmatched.push(i); return; }
      matched++;
      hs.forEach(function (h) {
        var j = byGlyph[h];
        if (j == null) { byGlyph[h] = i; return; }
        var a = sig ? sig[i] : null, b = sig ? sig[j] : null;
        a = a == null ? Infinity : a; b = b == null ? Infinity : b;
        if (a < b || (a === b && Math.abs(vals[i]) > Math.abs(vals[j]))) byGlyph[h] = i;
      });
    });
    return { byGlyph: byGlyph, matched: matched, unmatched: unmatched, missing: missing, dates: dates, rows: table.rows.length };
  }
  // the names column: of the table's text columns, the one whose cells match the most elements of the drawing (design,
  // section 3, rule 2, step 9: the first text column picked GEO2R's probe IDs and Expression Atlas's Ensembl IDs); the
  // first on a tie, and when none matches
  function names(table, d) {
    var k = keys(d), best = table.texts[0], most = 0;
    table.texts.forEach(function (col) {
      var seen = {}, n = 0;
      table.text[col].forEach(function (c) { (k[key(c.shown || c.name)] || []).forEach(function (h) { if (!seen[h]) { seen[h] = 1; n++; } }); });
      if (n > most) { most = n; best = col; }
    });
    return best;
  }
  var api = { keys: keys, key: key, refKey: refKey, match: match, names: names };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else globalThis.FreshOverlayMatch = api;
})();
