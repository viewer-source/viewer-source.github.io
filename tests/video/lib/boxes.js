// What the page laid out at every animation frame, beside the screencast's pixels (lib/frames.js): each element the test
// names, and every element whose id starts with m2- outside the drawing's SVG, with its box and whether it is shown; and
// the browser's own layout-shift entries (the Layout Instability API, as Chrome's Web Vitals count CLS) with the elements
// they name. Read after the gesture and classed (classify): an element shown, gone and shown again is a blink; one that
// moved or changed size more than 3 px after it was first shown is a jump (in a gesture, after the first change it made:
// a change in two steps); an image whose source changed after it was drawn is a redraw; the longest time between two
// animation frames is a freeze (the page neither draws nor answers a click meanwhile).
//   await B.install(context)                 before the page loads: the sampler starts with the document (first open)
//   await B.start(page, extraSelectors)      or at a gesture's start, on a page already open
//   var s = await B.stop(page)               -> { t0, frames: [{ t, el: { key: [x, y, w, h, shown, src] } }], shifts: [...] }
//   var c = B.classify(s, { load: true | false, px: 3 })   -> { blinks, jumps, redraws, shift }
exports.SEL = ['#m2-rail', '#m2-list', '#m2-view', '#m2-img', '#m2-mode', '#m2-zoom', '#m2-editwin', '.m2-item.m2-on', '.m2-cx', '#m2-edit-layer'];
function sampler(sel) {
  if (window.__vt && window.__vt.on) return;
  var out = { t0: performance.timeOrigin, frames: [], shifts: [], on: true, sel: sel };
  window.__vt = out;
  try {
    new PerformanceObserver(function (l) {
      l.getEntries().forEach(function (e) {
        out.shifts.push({ t: Math.round(e.startTime), v: e.value, input: e.hadRecentInput, src: (e.sources || []).map(function (s) {
          var n = s.node, d = n && n.nodeType === 1 ? n.tagName.toLowerCase() + (n.id ? '#' + n.id : '') + (typeof n.className === 'string' && n.className ? '.' + n.className.trim().split(/\s+/).slice(0, 2).join('.') : '') : (n ? '#text' : '?');
          return { node: d, from: [s.previousRect.x, s.previousRect.y, s.previousRect.width, s.previousRect.height], to: [s.currentRect.x, s.currentRect.y, s.currentRect.width, s.currentRect.height] };
        }) });
      });
    }).observe({ type: 'layout-shift', buffered: true });
  } catch (e) {}
  out.long = [];
  try { new PerformanceObserver(function (l) { l.getEntries().forEach(function (e) { out.long.push({ t: Math.round(e.startTime), ms: Math.round(e.duration) }); }); }).observe({ type: 'longtask', buffered: true }); } catch (e) {}
  function key(e) { return e.id ? '#' + e.id : null; }
  // elements running an animation of their transform (a window's pop as it opens: scale .98 to 1): the boxes inside
  // are still arriving, and getBoundingClientRect gives them scaled, so they count as shown only once it ends
  var moving = new Set();
  function look(e) {
    var r = e.getBoundingClientRect(), cs = getComputedStyle(e), shown = r.width > 0 && r.height > 0 && cs.visibility !== 'hidden' && cs.display !== 'none' && +cs.opacity > 0.05 && !moving.has(e);
    for (var p = e.parentElement; shown && p && p !== document.documentElement; p = p.parentElement) { var c = getComputedStyle(p); if (c.display === 'none' || c.visibility === 'hidden' || +c.opacity <= 0.05 || moving.has(p)) shown = false; }
    var src = e.tagName === 'IMG' ? (e.currentSrc || e.src || '').slice(-60) + (e.complete && e.naturalWidth ? '' : ' (loading)') : '';
    return [Math.round(r.x), Math.round(r.y), Math.round(r.width), Math.round(r.height), shown ? 1 : 0, src];
  }
  (function f() {
    if (!out.on) return;
    var el = {};
    moving = new Set();
    try { document.getAnimations().forEach(function (a) { var t = a.effect && a.effect.target; if (t && a.playState === 'running' && a.effect.getKeyframes().some(function (k) { return k.transform && k.transform !== 'none'; })) moving.add(t); }); } catch (e) {}
    if (document.body) {
      document.querySelectorAll('[id^="m2-"]').forEach(function (e) { if (e.closest('#m2-img, svg') && e.tagName.toLowerCase() !== 'svg') return; el[key(e)] = look(e); });
      out.sel.forEach(function (q) { var e = document.querySelector(q); if (e && !el[q]) el[q] = look(e); });
      el['#items'] = [0, 0, document.querySelectorAll('#m2-list .m2-item').length, 0, 1, ''];
      document.querySelectorAll('#m2-rail .m2-ri').forEach(function (e, i) { el['icon ' + (e.getAttribute('data-win') || i)] = look(e); });
    }
    out.frames.push({ t: Math.round(performance.now()), el: el });
    requestAnimationFrame(f);
  })();
}
exports.install = async function (ctx, extra) { await ctx.addInitScript(sampler, exports.SEL.concat(extra || [])); };
exports.start = async function (page, extra) { await page.evaluate(function (a) { if (window.__vt) window.__vt.on = false; window.__vt = null; (0, eval)('(' + a.f + ')')(a.sel); }, { f: sampler.toString(), sel: exports.SEL.concat(extra || []) }); };
exports.stop = async function (page) { return page.evaluate(function () { var v = window.__vt; if (!v) return null; v.on = false; return { t0: v.t0, frames: v.frames, shifts: v.shifts, long: v.long }; }); };

// load: the first open (every move after an element was first shown counts); else a gesture (one change is the gesture's
// own; a second change of the same element, or a change back, is counted)
exports.classify = function (s, o) {
  o = o || {}; var px = o.px || 3, keys = {}, blinks = [], jumps = [], redraws = [];
  if (!s) return { blinks: [], jumps: [], redraws: [], shift: 0, frames: 0 };
  s.frames.forEach(function (f) { Object.keys(f.el).forEach(function (k) { keys[k] = 1; }); });
  delete keys['#items'];
  var ignore = o.ignore || [];
  Object.keys(keys).forEach(function (k) {
    if (ignore.some(function (r) { return r.test(k); })) return;
    var seq = s.frames.map(function (f) { return { t: f.t, v: f.el[k] || null }; });
    var shown = seq.map(function (x) { return !!(x.v && x.v[4]); });
    // blink: shown, then gone for one frame or more, then shown again (or, in a gesture, gone, shown, gone)
    var runs = []; shown.forEach(function (v, i) { if (!runs.length || runs[runs.length - 1].v !== v) runs.push({ v: v, i: i, n: 1 }); else runs[runs.length - 1].n++; });
    for (var r = 1; r < runs.length - 1; r++) {
      if (runs[r - 1].v === runs[r + 1].v) blinks.push({ el: k, kind: runs[r].v ? 'shown for a moment' : 'gone for a moment', t: seq[runs[r].i].t, frames: runs[r].n, ms: (seq[runs[r].i + runs[r].n] || seq[seq.length - 1]).t - seq[runs[r].i].t });
    }
    // jumps: box changes while shown
    var changes = [], prev = null;
    seq.forEach(function (x) {
      if (!x.v || !x.v[4]) { prev = o.load ? prev : null; return; }
      if (prev) {
        var d = Math.max(Math.abs(x.v[0] - prev[0]), Math.abs(x.v[1] - prev[1])), z = Math.max(Math.abs(x.v[2] - prev[2]), Math.abs(x.v[3] - prev[3]));
        if (d > px || z > px) changes.push({ t: x.t, from: prev.slice(0, 4), to: x.v.slice(0, 4), move: d, size: z });
      }
      prev = x.v;
    });
    var counted = o.load ? changes : changes.slice(1);
    if (counted.length) jumps.push({ el: k, n: counted.length, first: counted[0], all: changes });
    // redraws: an image's source changed after it was complete
    var srcs = seq.filter(function (x) { return x.v && x.v[5] && !/\(loading\)$/.test(x.v[5]); }).map(function (x) { return x.v[5]; });
    var dist = srcs.filter(function (v, i) { return i === 0 || v !== srcs[i - 1]; });
    if (dist.length > 1) redraws.push({ el: k, n: dist.length - 1 });
  });
  var shift = s.shifts.filter(function (e) { return !e.input; }).reduce(function (a, e) { return a + e.v; }, 0);
  // freezes: the longest time between two animation frames (the page drew nothing and answered nothing), and the
  // browser's long tasks (50 ms or more of script or layout at once)
  var gap = { ms: 0, t: null }; for (var i = 1; i < s.frames.length; i++) { var g = s.frames[i].t - s.frames[i - 1].t; if (g > gap.ms) gap = { ms: g, t: s.frames[i - 1].t }; }
  var long = (s.long || []).filter(function (e) { return !s.frames.length || e.t >= s.frames[0].t - 5; });
  return { blinks: blinks, jumps: jumps, redraws: redraws, shift: shift, shifts: s.shifts, frames: s.frames.length, gap: gap, long: long };
};
// the time (page clock, ms after timeOrigin) of the first frame where test(el) holds
exports.when = function (s, test) { for (var i = 0; i < s.frames.length; i++) if (test(s.frames[i].el)) return s.frames[i].t; return null; };
