// The master of the overlay code for the first edition; begun as the rebuilt editor's lib/overlay/overlay.js at e7b0be5d, which takes it back later.
// Data visualisation: the datasets drawn on a drawing, as fills and legends, with no screen (build plan row DV1; book
// #/viewer-from-scratch/data-visualisation-design, sections 6 to 10). The trial page and the panel draw from this.
//   FreshOverlay.compute(table, sets, d, opts) -> { sets: [{ index, title, type, scale, legend, match }],
//     fills: { glyph id: [a fill or null (faded) per dataset drawn, in the order given] }, faded: { border, label },
//     label }
//     sets: the indices in table.sets of the datasets drawn, eight at most (more throws 'eight at most: untick one'; was four)
//     opts: { types: { index: type }, spread: { type: spread }, alpha (0.05), t (a threshold on |v| with no p or q),
//             names (the names column; by default the text column matching the most elements, match.js names),
//             onMap (S from the significant rows that found an element on the open map: the reader's Scaled to this map) }
//     names: the names column used; units: the fill of state variables and units of information, white (the fill
//     goes on an element's body only, step 9); several datasets drawn: the legend says the order of the bands
//   A glyph no drawn dataset names is in no entry of fills: faded in every band. One scale for the datasets drawn
//   together that share a value type: the limit and the spread on their pooled significant values (S). S is taken over
//   the significant rows of the whole dataset, so a colour means the same value on every map (
//   reversing the open map's rows the same night: design section 8, cbeed127); opts.onMap scales to this map, said.
//   The legend then says 'Scaled to this map'; else 'Full colour at Y' ('Darkest colour at Y' in the band), and 'On this
//   map the largest is X' when X is smaller. opts.band: the fitted choices in the band (colour.js bandStep); opts.pooled:
//   { type: S of every ticked dataset }, the view's one scale; opts.sets: how many are drawn, for the method line.
(function () {
  'use strict';
  var req = typeof require === 'function';
  var C = req ? require('./colour.js') : globalThis.FreshOverlayColour;
  var M = req ? require('./match.js') : globalThis.FreshOverlayMatch;
  var short = function (n) { return String(Number(n.toPrecision(3))); };
  var WORDS = { 'linear to max': 'linear to the largest value', 'linear to p95': 'linear to the 95th percentile',
    'signed log': 'signed log', 'equal shares': 'equal shares, a colour says a rank',
    'as given': 'as given, -1 to 1, beyond held at full colour', 'log': 'log scale, sign(x) log10(1 + |x|)' };
  function compute(table, sets, d, opts) {
    opts = opts || {};
    if (sets.length > 8) throw new Error('eight at most: untick one');
    var alpha = opts.alpha == null ? 0.05 : opts.alpha, T = req ? require('./table.js') : globalThis.FreshOverlayTable;
    var col = opts.names != null ? opts.names : M.names(table, d);
    if (col !== table.names) table = T.withNames(table, col);
    var drawn = sets.map(function (i) {
      var s = table.sets[i], type = (opts.types && opts.types[i]) || C.valueType(s.values), v = C.transform(s.values, type);
      var sig = C.significant(v, { q: table.q, p: table.p, alpha: alpha, t: opts.t });
      var m = M.match(table, i, d, v), on = {};
      Object.keys(m.byGlyph).forEach(function (h) { on[m.byGlyph[h]] = 1; });
      return { index: i, title: s.title, type: type, v: v, sig: sig, match: m,
        S: v.filter(function (x, j) { return sig[j] && (!opts.onMap || on[j]); }),
        here: v.filter(function (x, j) { return sig[j] && on[j]; }) };
    });
    var scales = {};
    drawn.forEach(function (x) { (scales[x.type] = scales[x.type] || { type: x.type, S: [] }).S = scales[x.type].S.concat(x.S); });
    Object.keys(scales).forEach(function (t) {
      var sc = scales[t];
      if (opts.pooled && opts.pooled[t]) sc.S = opts.pooled[t];   // the view's scale: every ticked dataset of this type, all files
      var st = C.stats(sc.S);
      sc.spread = (opts.spread && opts.spread[t]) || (sc.S.length ? C.choose(sc.S) : 'linear to max');
      sc.stats = st; sc.L = C.limit(sc.spread, st);
      sc.band = !!opts.band && sc.spread !== 'as given';
      sc.stepOf = sc.spread === 'equal shares' ? C.equalSharesScale(sc.S) : sc.band ? function (v) { return C.bandStep(v, sc.spread, st); } : function (v) { return C.step(v, sc.spread, st); };
      delete sc.S;
    });
    var fills = {};
    drawn.forEach(function (x, b) {
      x.scale = scales[x.type];
      Object.keys(x.match.byGlyph).forEach(function (h) {
        var row = x.match.byGlyph[h], v = x.v[row], fill = C.COLOURS[6];
        if (x.sig[row]) {
          var k = x.scale.stepOf(v);   // 0: under 1/20 of the band's end, white
          if (x.type === 'level') k = Math.abs(k);
          fill = C.COLOURS[6 + k];
        }
        if (!fills[h]) fills[h] = sets.map(function () { return null; });
        fills[h][b] = fill;
      });
      x.legend = legend(x, table, alpha, opts);
      if (drawn.length > 1) x.legend.lines.push('bands, left to right: ' + drawn.map(function (y) { return y.title; }).join(', '));
    });
    return { sets: drawn.map(function (x) { return { index: x.index, title: x.title, type: x.type, scale: x.scale, legend: x.legend, match: x.match }; }),
      names: col, fills: fills, faded: { border: C.FADED, label: C.FADED }, label: C.LABEL, units: C.COLOURS[6] };
  }
  function legend(x, table, alpha, opts) {
    var sc = x.scale, st = sc.stats, level = x.type === 'level', lines = [];
    var units = function (L) { return x.type === 'ratio' ? Math.pow(2, L) : L; };
    var full = sc.spread === 'signed log' || sc.spread === 'equal shares' || sc.spread === 'log' ? st.max : sc.L;
    var ends = [level ? null : short(x.type === 'ratio' ? units(-full) : -full), short(units(full))];
    lines.push('values: ' + (x.type === 'log ratio' ? 'log ratio, as given' : x.type === 'ratio' ? 'ratio, log2 taken' : 'level'));
    lines.push('significant: ' + (table.q ? 'q under ' + alpha : table.p ? 'p under ' + alpha : opts.t != null ? '|v| at least ' + opts.t : 'every matched value'));
    var why = sc.spread === 'signed log' ? ', the 95th percentile is ' + (st.p95 / st.med).toFixed(2) + ' times the median'
      : sc.spread === 'equal shares' || sc.spread === 'as given' ? '' : ', the largest value is ' + (st.max / st.p95).toFixed(2) + ' times the 95th percentile';
    if (st.n) lines.push('spread: ' + WORDS[sc.spread] + why);
    if (opts.onMap) lines.push('Scaled to this map');
    else if (st.n) {
      lines.push((sc.band ? 'Darkest colour at ' : 'Full colour at ') + short(units(full)));
      var top = x.here.length ? Math.max.apply(null, x.here.map(Math.abs)) : null;
      if (top != null && top < full) lines.push('On this map the largest is ' + short(units(top)));
    }
    lines.push(level ? 'white to red: low to high' : 'blue: down, red: up');
    lines.push('faded: not in the data');
    var n = C.beyond(x.S, sc.spread, st);
    if (n) lines.push('\u25B2 ' + n + ' values beyond ' + ends[1]);
    if (!x.S.length) lines.push('no value is significant');
    if (x.match.dates.length) lines.push(x.match.dates.length + ' rows look like Excel dates');
    return { colours: level ? C.COLOURS.slice(6) : C.COLOURS.slice(), ends: ends, spread: sc.spread, beyond: n, lines: lines, method: method(sc, short(units(full)), opts.sets),
      counts: x.match.matched + ' of ' + table.rows.length + ' rows on the map' };
  }
  // the method line under the legend, to copy into a paper's methods (book #/viewer/overlays-scale-3)
  function method(sc, end, sets) {
    var across = sets > 1 ? ' across ' + sets + ' datasets' : '';
    if (sc.spread === 'as given') return 'Colour: untransformed values, full colour at \u22121 and 1; values beyond are held at full colour; 0 white.';
    var how = sc.spread === 'log' ? 'log-transformed, sign(x)\u00B7log10(1+|x|), then normalised to [\u22121, 1] by dividing by the largest absolute value (' + end + ')' + across
      : sc.spread === 'linear to max' ? 'linear, normalised to [\u22121, 1] by dividing by the largest absolute value (' + end + ')' + across : WORDS[sc.spread] + ' (' + end + ')' + across;
    return 'Colour: ' + how + (sc.band ? '; shades 20 to 80% of full colour; values under 1/20 of ' + end + ' white' : '') + '; 0 white.';
  }
  var api = { compute: compute };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else globalThis.FreshOverlay = api;
})();
