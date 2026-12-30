// The master of the overlay code for the first edition; begun as the rebuilt editor's lib/overlay/colour.js at e7b0be5d, which takes it back later.
// Data visualisation: value type, significance, the spread of colour and the thirteen colours (build plan row DV1;
// book #/viewer-from-scratch/data-visualisation-design, sections 5 to 8; methods statement data-visualisation-4, Value
// type to Automatic choice of the spread). The numbers of step 5 (data-visualisation-5) come out of this module the
// same as out of notes/dataviz-trials/trial.py, checked by tests/overlay/overlay.test.js.
//   COLOURS: the thirteen fills, full down (index 0) to full up (12), white at 6; FADED, LABEL (#000000 while on)
//   valueType(values) -> 'log ratio', 'ratio' or 'level';  transform(values, type) -> v (log2 of a ratio)
//   significant(v, { q, p, alpha, t }) -> [true or false]
//   SPREADS: 'linear to max', 'linear to p95', 'signed log' (the automatic three); 'equal shares' and 'as given' (the
//     values drawn directly, limit 1, beyond held at full colour) by the reader only
//   METHODS: the menu Scale of the view: 'linear to max', 'log' (sign(x) log10(1 + |x|), fitted), both normalised to the
//     largest, the full six steps; defaultMethod(values) -> 'linear to max' always (one approach for every dataset,
//     no untransformed entry, no 20 to 80% band: the full colour keeps black labels readable); the other spreads,
//     'as given' and bandStep stay for the core's trials only
//   bandStep(v, spread, stats) -> the fitted choices' step: 1 to 5 of 6, 0 (white) under 1/20 of the end
//   stats(S) -> { n, max, p95, med } of |v|;  percentile(sorted, q) type 7 of Hyndman and Fan
//   step(v, spread, stats) -> -6 .. -1 or 1 .. 6, the step on the side of the sign (a significant value never white, but 0: 0 white)
//   counts(S, spread, stats) -> the twelve steps' counts, full down to full up;  entropy(counts) -> H
//   choose(S) -> the spread the entropy rule picks (δ = 0.05 ln 12);  ratiosPick(stats) -> the ratio rule's (legend words)
//   equalShares(S) -> each value's step by rank;  beyond(S, spread, stats) -> how many values pass the limit
//   lab(hex), deltaE(a, b) (CIE 1976), contrast(a, b) (WCAG 2)
(function () {
  'use strict';
  var COLOURS = ['#278DC1', '#5C9FCB', '#81B2D6', '#A2C4E0', '#C2D8EA', '#E0EBF5', '#FFFFFF',
    '#FDE4DF', '#F9CAC0', '#F3B0A2', '#EB9685', '#E17B68', '#D6604D'];
  var T = 6, DELTA = 0.05 * Math.log(2 * T), SPREADS = ['linear to max', 'linear to p95', 'signed log'];
  var METHODS = ['linear to max', 'log'];
  function defaultMethod(values) {
    return 'linear to max';
  }

  function median(a) { var s = a.slice().sort(function (x, y) { return x - y; }), n = s.length; return n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2; }
  function valueType(values) {
    var v = values.filter(function (x) { return x != null; });
    if (v.some(function (x) { return x < 0; })) return 'log ratio';
    if (v.length && v.every(function (x) { return x > 0; })) { var m = median(v); if (m >= 0.5 && m <= 2) return 'ratio'; }
    return 'level';
  }
  function transform(values, type) {
    return values.map(function (x) { return x == null ? null : type === 'ratio' ? Math.log2(x) : x; });
  }
  function significant(v, o) {
    o = o || {}; var alpha = o.alpha == null ? 0.05 : o.alpha, by = o.q || o.p;
    return v.map(function (x, i) {
      if (x == null) return false;
      if (by) return by[i] != null && by[i] < alpha;
      return o.t == null || Math.abs(x) >= o.t;
    });
  }
  function percentile(a, q) {
    var h = q * (a.length - 1), i = Math.floor(h);
    return i + 1 >= a.length ? a[i] : a[i] + (h - i) * (a[i + 1] - a[i]);
  }
  function stats(S) {
    var a = S.map(Math.abs).sort(function (x, y) { return x - y; });
    if (!a.length) return { n: 0, max: 0, p95: 0, med: 0, sorted: a };
    return { n: a.length, max: a[a.length - 1], p95: percentile(a, 0.95), med: median(a), sorted: a };
  }
  function limit(spread, s) {
    return spread === 'as given' ? 1 : spread === 'linear to p95' ? s.p95 : spread === 'signed log' ? Math.log1p(s.max / s.med)
      : spread === 'log' ? Math.log10(1 + s.max) : s.max;
  }
  function x(v, spread, s) {
    var L = limit(spread, s);
    if (!(L > 0)) return 0;
    return (spread === 'signed log' ? Math.log1p(Math.abs(v) / s.med) : spread === 'log' ? Math.log10(1 + Math.abs(v)) : Math.abs(v)) / L;
  }
  // the band of the fitted choices: the share of the end in steps 1 to 5 of 6 (about 20 to 80% of full colour, so a
  // label stays readable on the darkest), a share under 1/20 white (0); as given keeps step()
  var FLOOR = 0.05, BAND = 5;
  function bandStep(v, spread, s) {
    if (spread === 'as given') return step(v, spread, s);
    var r = Math.min(1, x(v, spread, s));
    if (r < FLOOR || v === 0) return 0;
    var k = Math.max(1, Math.min(BAND, Math.ceil(BAND * r - 1e-12)));
    return v > 0 ? k : -k;
  }
  function step(v, spread, s) {
    if (v === 0) return 0;   // 0 white, as the method line says (it was the lightest blue, step -1)
    var k = Math.max(1, Math.min(T, Math.ceil(T * x(v, spread, s) - 1e-12)));
    return v > 0 ? k : -k;
  }
  function index(k) { return k > 0 ? T - 1 + k : T + k; }   // 0 .. 11, full down to full up
  function counts(S, spread, s) {
    var c = []; for (var i = 0; i < 2 * T; i++) c.push(0);
    S.forEach(function (v) { c[index(step(v, spread, s) || -1)]++; });   // a 0 counted where it was before: the spread chosen is unchanged
    return c;
  }
  function entropy(c) {
    var n = c.reduce(function (a, b) { return a + b; }, 0);
    return n ? -c.reduce(function (h, k) { return k ? h + k / n * Math.log(k / n) : h; }, 0) : 0;
  }
  function choose(S) {
    var s = stats(S), pick = 0, h = SPREADS.map(function (sp) { return entropy(counts(S, sp, s)); });
    for (var i = 1; i < 3; i++) {
      if (i === 2 && !(s.med > 0)) continue;
      if (h[i] > h[pick] + DELTA) pick = i;
    }
    return SPREADS[pick];
  }
  function ratiosPick(s) { return s.p95 / s.med > 10 ? SPREADS[2] : s.max / s.p95 > 1.5 ? SPREADS[1] : SPREADS[0]; }
  function beyond(S, spread, s) {
    if (spread !== 'linear to p95' && spread !== 'as given') return 0;
    var L = spread === 'as given' ? 1 : s.p95;
    return S.filter(function (v) { return Math.abs(v) > L; }).length;
  }
  function ranks(side) {   // each |v| to its rank, ties taking the highest rank of their group
    var a = side.slice().sort(function (p, q) { return p - q; }), r = {};
    a.forEach(function (v, i) { r[v] = i + 1; });
    return { rank: function (v) { return r[v]; }, n: a.length, sorted: a };
  }
  function equalSharesScale(S) {
    var up = ranks(S.filter(function (v) { return v > 0; })), down = ranks(S.filter(function (v) { return v <= 0; }).map(Math.abs));
    return function (v) {
      if (v === 0) return 0;
      var side = v > 0 ? up : down, a = Math.abs(v), r = side.rank(a);
      if (r == null) { r = 0; while (r < side.n && side.sorted[r] <= a) r++; }   // a value outside S: its place among them
      var k = Math.max(1, Math.min(T, Math.ceil(T * r / Math.max(1, side.n))));
      return v > 0 ? k : -k;
    };
  }
  function equalShares(S) { var f = equalSharesScale(S); return S.map(f); }

  // ---- colour science ---------------------------------------------------------------------------------------------
  function rgb(hex) { var n = parseInt(hex.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }
  function lin(c) { c /= 255; return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); }
  function lab(hex) {
    var c = rgb(hex).map(lin);
    var X = (0.4124564 * c[0] + 0.3575761 * c[1] + 0.1804375 * c[2]) / 0.95047;
    var Y = 0.2126729 * c[0] + 0.7151522 * c[1] + 0.0721750 * c[2];
    var Z = (0.0193339 * c[0] + 0.1191920 * c[1] + 0.9503041 * c[2]) / 1.08883;
    var f = function (t) { return t > 216 / 24389 ? Math.cbrt(t) : (24389 / 27 * t + 16) / 116; };
    return [116 * f(Y) - 16, 500 * (f(X) - f(Y)), 200 * (f(Y) - f(Z))];
  }
  function deltaE(a, b) { var p = lab(a), q = lab(b); return Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]); }
  function luminance(hex) { var c = rgb(hex).map(function (v) { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; }
  function contrast(a, b) { var p = luminance(a), q = luminance(b); return (Math.max(p, q) + 0.05) / (Math.min(p, q) + 0.05); }

  var api = { COLOURS: COLOURS, FADED: '#A6A6A6', LABEL: '#000000', T: T, DELTA: DELTA, SPREADS: SPREADS, METHODS: METHODS, defaultMethod: defaultMethod,
    bandStep: bandStep, FLOOR: FLOOR,
    valueType: valueType, transform: transform, significant: significant, percentile: percentile, stats: stats,
    limit: limit, step: step, index: index, counts: counts, entropy: entropy, choose: choose, ratiosPick: ratiosPick,
    beyond: beyond, equalShares: equalShares, equalSharesScale: equalSharesScale, median: median,
    lab: lab, deltaE: deltaE, contrast: contrast };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else globalThis.FreshOverlayColour = api;
})();
