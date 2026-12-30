// Video tests of opening and switching: how the editor opens, switches mode and map, opens its panels, and how long each
// takes. Each moment is recorded as the screen painted it (lib/frames.js: Chromium's screencast, every painted frame with
// its time; it follows the frame recorder of the second editor's video tests) and, beside it, what the page laid out at
// every animation frame (lib/boxes.js: the boxes of the editor's parts, the browser's own layout-shift and long-task
// entries). Checked by machine, never by eye:
//   blink    an element shown, gone and shown again (or a panel shown for a moment); the map's area empty or flashed for
//            a frame between two drawn ones; a region drawn as it ends, then changed again (drawn twice)
//   jump     an element moved or resized by more than 3 px after it was first shown (first open), or in two steps
//            where the gesture asks for one (a gesture); the drawing itself moved while nothing asked it to
//   redraw   the map's image replaced after it was drawn
//   late     (first open) the Edit icon shown more than 1 s after the icon row, its place empty meanwhile
//   settle   the time from the gesture until the last painted change, and the times to each milestone
// The moments:
//   open     the first open with an empty cache (a new browser context): the root address (the list's first map, an
//            SBGN-ML map), a CellDesigner map by its address, and the root address on a slow connection (Fast 3G);
//            milestones: first paint, the icon row, the list, the map, the screen settled
//   mode     view to edit mode and back (the Edit icon), on an SBGN-ML and a CellDesigner map
//   switch   the next map in the list, in view mode and in edit mode
//   panels   every panel of the icon row opened and closed (Search, Info, Overlays, Settings, Downloads, Open in, ...)
//   two steps (every gesture) the screen changed again more than 150 ms after its first change, still for 120 ms or
//            more between: a panel drawn empty, then filled; a button pressed, the answer later
//   freeze   (every moment) no animation frame for 300 ms or more: the page neither draws nor answers a click
//   annotate Annotate on the map's right-click in edit mode, the name tables not yet read (a new context): the time
//            until the map is annotated and the screen settles
//   find     Find in an element's Properties (Identifiers), the tables not yet read: the time until its list is shown
// Read only: the live site as a person outside opens it, nothing signed in, nothing saved (edits stay in the test's own
// browser, thrown away). The book page of these tests: viewer/smart-opening-4 on Blueprint books.
//   node tests/video/run.js [base address] [--only=open,mode,switch,panels,annotate,find] [--strips=<dir>] [--json=<file>]
//     [--runs=<n>: the first open repeated n times, the times given as the median] [--selftest] [--ci] [--write-baseline]
// --ci: the Smoke run's verdict (known.tsv and baseline.json, below); --write-baseline: this run's times as baseline.json
// --selftest: four faults put into the live page (the icon row moved once shown, the map hidden for one frame at the
// switch to edit mode, the icon row pushed down for 150 ms as Settings opens, the page busy 450 ms at a map switch), each
// must be caught by its class; the harness's own red first.
// Exit 1 when any check fails; each failure names its frame. --strips: a PNG of frames round each failure and of
// each first open (the book page's pictures).
var { chromium } = require('playwright'), fs = require('fs'), path = require('path');
var F = require('./lib/frames.js'), B = require('./lib/boxes.js');
var argv = process.argv.slice(2), opt = {};
argv.forEach(function (a) { var m = /^--([\w-]+)(?:=(.*))?$/.exec(a); if (m) opt[m[1]] = m[2] === undefined ? true : m[2]; });
var BASE = argv.filter(function (a) { return a[0] !== '-'; })[0] || 'https://viewer-source.github.io/';
var ONLY = opt.only ? String(opt.only).split(',') : ['open', 'mode', 'switch', 'panels', 'annotate', 'find'];
var RUNS = +opt.runs || 1, STRIPS = opt.strips || null, VP = { width: 1400, height: 900 };
if (STRIPS) fs.mkdirSync(STRIPS, { recursive: true });
var results = [], HP, browser;
// expected changes: the zoom label and the mode button's text move with a narrower view; the list's chosen row and the
// edit layer follow the map; the right-click menu is the gesture's own
var IGNORE_GESTURE = [/^#m2-zoom$/, /^\.m2-item\.m2-on$/];

// the screen in 48 tiles, for the times of the first change and of the settled screen (a small panel changes its tile)
var TILES = {}; for (var ty = 0; ty < 6; ty++) for (var tx = 0; tx < 8; tx++) TILES['tile' + ty + tx] = { x: tx * VP.width / 8, y: ty * VP.height / 6, width: VP.width / 8, height: VP.height / 6 };
function line(ok, what, more) { console.log((ok ? 'ok    ' : 'FAIL  ') + what + (more ? '  ' + more : '')); }
function report(moment, place, fails, info) {
  results.push({ moment: moment, place: place, fails: fails, info: info });
  line(!fails.length, moment + ': ' + place, (info.summary || '') + (fails.length ? ' | ' + fails.map(function (f) { return f.why; }).join('; ') : ''));
}
function fmtBox(b) { return b ? b.join(',') : '-'; }
var LATE = 1000;    // ms: a part of the first view shown this long after the rest is a late part, its place empty meanwhile
var STEP = 150;     // ms between the first change of a gesture and its last: past it, the person saw an unfinished screen,
var PAUSE = 120;    // when the screen stood still for this long between the two (an animation paints without a pause)
var FREEZE = 300;   // ms without an animation frame: a person sees the editor stop (a click is not answered meanwhile)
function describe(c, off) {
  off = off || 0; var T = function (t) { return Math.round(t - off); };
  var out = [];
  if (c.gap && c.gap.ms >= FREEZE) out.push({ kind: 'freeze', t: c.gap.t, why: 'freeze: no frame drawn for ' + c.gap.ms + ' ms from ' + T(c.gap.t) + ' ms' + (c.long && c.long.length ? ' (long tasks: ' + c.long.filter(function (e) { return e.ms >= 100; }).map(function (e) { return e.ms + ' ms'; }).join(', ') + ')' : '') });
  c.blinks.forEach(function (b) { out.push({ kind: 'blink', t: b.t, why: 'blink: ' + b.el + ' ' + b.kind + ' at ' + T(b.t) + ' ms (' + b.frames + ' frame' + (b.frames > 1 ? 's' : '') + ', ' + b.ms + ' ms)' }); });
  var rail = c.jumps.filter(function (j) { return j.el === '#m2-rail'; })[0];
  c.jumps.forEach(function (j) { var f = j.first;
    if (rail && /^icon /.test(j.el) && Math.abs(f.t - rail.first.t) < 40) return;   // an icon carried by the icon row's own move
    out.push({ kind: 'jump', t: f.t, why: 'jump: ' + j.el + (f.move > 3 ? ' moved' : '') + (f.size > 3 ? ' resized' : '') + ' at ' + T(f.t) + ' ms (' + fmtBox(f.from) + ' to ' + fmtBox(f.to) + ')' + (j.n > 1 ? ', ' + j.n + ' changes' : '') }); });
  c.redraws.forEach(function (r) { out.push({ kind: 'redraw', why: 'redraw: ' + r.el + ' replaced ' + r.n + ' time' + (r.n > 1 ? 's' : '') + ' after it was drawn' }); });
  return out;
}
// the frame of the recording nearest a page time (ms after timeOrigin)
function frameAt(rec, t0, t) { var best = 0; rec.frames.forEach(function (f, i) { if (Math.abs(f.t - t0 - t) < Math.abs(rec.frames[best].t - t0 - t)) best = i; }); return best; }
// the last frame that differs from the end by more than a mean grey difference of 1.5 in any region: the screen settled after it
function settledAt(m) {
  var F0 = m.frames, last = 0;
  F0.forEach(function (f, i) { Object.keys(f.reg).forEach(function (k) { if (f.reg[k].dEnd > 1.5) last = Math.min(i + 1, F0.length - 1); }); });
  return F0[last].t;   // ms after the recording's first frame
}
async function strip(rec, idx, name, mark, t0) {
  if (!STRIPS) return null;
  idx = idx.filter(function (i, k) { return i >= 0 && i < rec.frames.length && idx.indexOf(i) === k; }).sort(function (a, b) { return a - b; });
  var file = path.join(STRIPS, name + '.png');
  await F.strip(HP, rec, idx, file, { mark: mark || [], t0: t0, k: idx.length > 6 ? 0.36 : 0.5 });
  return file;
}
async function context(o) {
  var ctx = await browser.newContext(Object.assign({ viewport: VP }, o || {}));
  // the Edit window on the right, as a person first sees it (the default), the reminders of saving kept off
  await ctx.addInitScript(function () { try { if (location.protocol.indexOf('http') === 0) localStorage.setItem('atlas-remind-off', '{"site":1}'); } catch (e) {} });
  return ctx;
}
async function regions(p) {
  return p.evaluate(function () {
    function r(q) { var e = document.querySelector(q); if (!e) return null; var b = e.getBoundingClientRect(); return b.width && b.height ? { x: b.x, y: b.y, width: b.width, height: b.height } : null; }
    var v = r('#m2-view'), ew = r('#m2-editwin');
    if (v && ew && ew.x > v.x) v = { x: v.x, y: v.y + 40, width: ew.x - v.x, height: v.height - 40 };
    else if (v) v = { x: v.x, y: v.y + 40, width: v.width, height: v.height - 40 };   // below the zoom row
    return { view: v, list: r('#m2-list'), rail: r('#m2-rail') };
  });
}
var errs = [];
async function page(ctx) { var p = await ctx.newPage(); p.on('pageerror', function (e) { errs.push(e.message); }); p.on('dialog', function (d) { d.dismiss().catch(function () {}); }); return p; }
var DRAWN = function () { var e = document.querySelector('#m2-img'); return !!(e && e.complete && e.naturalWidth && document.querySelectorAll('#m2-list .m2-item').length); };
var READY = function () { var e = document.querySelector('#m2-img'), i = document.querySelector('#m2-rail .m2-ri[data-win="edit"]'), cs = i && getComputedStyle(i); return !!(e && e.complete && e.naturalWidth && document.querySelectorAll('#m2-list .m2-item').length && cs && cs.visibility !== 'hidden' && cs.display !== 'none' && +cs.opacity > 0.05); };
var drawn = function (p) { return function () { return p.evaluate(DRAWN); }; };
async function idle(p, ms) { await p.evaluate(function (ms) { return window.m2Idle ? window.m2Idle(ms) : new Promise(function (r) { setTimeout(r, ms); }); }, ms).catch(function () {}); }

// a gesture recorded: frames and boxes, checked; regions measured before (and after, for the end state)
async function gesture(p, moment, place, act, o) {
  o = o || {};
  await p.mouse.move(VP.width / 2, 12); await p.waitForTimeout(400);   // the pointer on the page's title: no hover or tooltip in frame 0
  var R0 = await regions(p), big0 = await shownBig(p);
  await B.start(p, o.extra);
  var rec = await F.record(p, o.fault ? async function () { await act(); await o.fault(); } : act, { settle: o.settle || 600, max: o.max || 8000, until: o.until });
  var s = await B.stop(p), R1 = await regions(p);
  // the map's area: the part both before and after show (a narrower view in edit mode)
  var v = R0.view && R1.view ? { x: Math.max(R0.view.x, R1.view.x), y: Math.max(R0.view.y, R1.view.y), width: Math.min(R0.view.x + R0.view.width, R1.view.x + R1.view.width) - Math.max(R0.view.x, R1.view.x), height: Math.min(R0.view.y + R0.view.height, R1.view.y + R1.view.height) - Math.max(R0.view.y, R1.view.y) } : null;
  // what the gesture opened over the map (a panel, a veil): the map is followed only where nothing covers it
  var big1 = await shownBig(p), k0 = big0.map(keyOf), opened = big1.filter(function (r) { return k0.indexOf(keyOf(r)) < 0; }).concat(big0.filter(function (r) { return big1.map(keyOf).indexOf(keyOf(r)) < 0; }));
  var cover = union(opened.map(function (r) { return v && inter(v, r); }).filter(Boolean)), area = v && cover ? free(v, cover) : v;
  if (area && (area.width < 120 || area.height < 100)) area = null;
  var reg = Object.assign({ map: v }, TILES);
  if (o.panel) reg.panel = o.panel;
  var m = await F.measure(HP, rec, { regions: reg, area: o.follow === false ? null : area });
  var cl = B.classify(s, { ignore: IGNORE_GESTURE.concat(o.ignore || []) });
  if (o.redrawn) cl.redraws = cl.redraws.filter(function (r) { return !(r.el === '#m2-img' && r.n === 1); });   // a map switch replaces the image once: its own change
  var fails = describe(cl, rec.tStart - s.t0);
  var px = [F.blank(m, 'map'), F.flash(m, 'map'), F.unsettled(m, 'map')].concat(Object.keys(TILES).map(function (k) { var u = F.unsettled(m, k); if (u) u.why = 'the screen\'s ' + k.replace('tile', 'part ') + ' (row, column) ' + u.why.replace(/^tile\d+ /, ''); return u; }));
  if (o.panel) px.push(F.unsettled(m, 'panel'));
  if (o.follow !== false && area) { var mv = F.moved(m, 3); if (mv && !/nothing to follow/.test(mv.why) && m.frames[mv.frame].score < 12) px.push(mv); }   // a poor match (score 12 or more) is a covered patch, not a move
  var seen = {}; px.filter(Boolean).forEach(function (f) { if (seen[f.frame] && !/moved/.test(f.why)) return; seen[f.frame] = 1; fails.push({ kind: /moved/.test(f.why) ? 'jump' : 'blink', frame: f.frame, why: f.why }); });
  var t0 = rec.tStart, settle = Math.max(0, settledAt(m) - (t0 - rec.frames[0].t)), firstChange = null;
  for (var i = 1; i < m.frames.length; i++) if (Object.keys(m.frames[i].reg).some(function (k) { return m.frames[i].reg[k].dStart > 1.5; })) { firstChange = Math.round(rec.frames[i].t - t0); break; }
  // a panel or a result drawn in two steps: part of the screen changes again well after the first change (a shell, then
  // its content), the person meanwhile looking at an empty or unfinished panel
  // (an animation paints frame after frame; a panel filled later shows a still pause between its two changes)
  var pause = 0;
  if (firstChange != null) { var ts = rec.frames.map(function (f) { return f.t - t0; }).filter(function (t) { return t >= firstChange - 1 && t <= settle + 1; }); for (var q = 1; q < ts.length; q++) pause = Math.max(pause, ts[q] - ts[q - 1]); }
  if (firstChange != null && settle - firstChange > STEP && pause >= PAUSE) {
    var lateI = 0; m.frames.forEach(function (f, i) { if (Object.keys(f.reg).some(function (k) { return f.reg[k].dEnd > 1.5; })) lateI = i + 1; });
    fails.push({ kind: 'steps', frame: Math.min(lateI, m.frames.length - 1), why: 'two steps: the screen changed at ' + firstChange + ' ms and again at ' + Math.round(settle) + ' ms (unfinished for ' + Math.round(settle - firstChange) + ' ms)' });
  }
  var info = { settle: Math.round(settle), firstChange: firstChange, frames: rec.frames.length, longestGap: cl.gap.ms, longTasks: cl.long, summary: 'first change ' + (firstChange == null ? '-' : firstChange + ' ms') + ', settled ' + Math.round(settle) + ' ms, longest frame gap ' + cl.gap.ms + ' ms' };
  if (o.timing) Object.assign(info, await o.timing(s, rec));
  if (o.timing) info.summary += ', ' + Object.keys(info).filter(function (k) { return /^to /.test(k); }).map(function (k) { return k + ' ' + info[k] + ' ms'; }).join(', ');
  var name = (moment + '-' + place).replace(/[^\w]+/g, '-').toLowerCase();
  var marks = fails.map(function (f) { return f.frame != null ? f.frame : (f.t != null ? frameAt(rec, s.t0, f.t) : -1); }).filter(function (i) { return i >= 0; });
  if (fails.length) info.strip = await strip(rec, [0].concat(marks.map(function (i) { return i - 1; }), marks, marks.map(function (i) { return i + 1; }), [rec.frames.length - 1]), name, marks, t0);
  else if (o.stripAlways) info.strip = await strip(rec, pick(rec, 6), name, [], t0);
  report(moment, place, fails, info);
  return { rec: rec, s: s, m: m, fails: fails };
}
// the large boxes shown now, outside the map's own box: what a panel added is found by comparing
function shownBig(p) {
  return p.evaluate(function () {
    var out = [], v = document.querySelector('#m2-view');
    document.querySelectorAll('body *').forEach(function (e) {
      if (v && (e.contains(v) || v.contains(e)) && e.id !== 'm2-editwin') return;
      if (e.closest('svg') && e.tagName.toLowerCase() !== 'svg') return;
      var r = e.getBoundingClientRect(); if (r.width < 120 || r.height < 80) return;
      var cs = getComputedStyle(e); if (cs.visibility === 'hidden' || cs.display === 'none' || +cs.opacity === 0) return;
      out.push({ id: e.id || '', tag: e.tagName.toLowerCase(), cls: typeof e.className === 'string' ? e.className : '', x: r.x, y: r.y, width: r.width, height: r.height });
    });
    return out;
  });
}
function keyOf(r) { return r.tag + '#' + r.id + '.' + r.cls + '@' + Math.round(r.x) + ',' + Math.round(r.y) + ',' + Math.round(r.width) + 'x' + Math.round(r.height); }
function union(rs) { if (!rs.length) return null; var x0 = Math.min.apply(null, rs.map(function (r) { return r.x; })), y0 = Math.min.apply(null, rs.map(function (r) { return r.y; })); var x1 = Math.max.apply(null, rs.map(function (r) { return r.x + r.width; })), y1 = Math.max.apply(null, rs.map(function (r) { return r.y + r.height; })); return { x: x0, y: y0, width: x1 - x0, height: y1 - y0 }; }
function inter(a, b) { var x0 = Math.max(a.x, b.x), y0 = Math.max(a.y, b.y), x1 = Math.min(a.x + a.width, b.x + b.width), y1 = Math.min(a.y + a.height, b.y + b.height); return x1 > x0 && y1 > y0 ? { x: x0, y: y0, width: x1 - x0, height: y1 - y0 } : null; }
function free(view, c) {
  var L = { x: view.x, y: view.y, width: Math.max(0, c.x - view.x), height: view.height }, R = { x: c.x + c.width, y: view.y, width: Math.max(0, view.x + view.width - c.x - c.width), height: view.height };
  var T = { x: view.x, y: view.y, width: view.width, height: Math.max(0, c.y - view.y) }, Bo = { x: view.x, y: c.y + c.height, width: view.width, height: Math.max(0, view.y + view.height - c.y - c.height) };
  return [L, R, T, Bo].sort(function (a, b) { return b.width * b.height - a.width * a.height; })[0];
}
// --ci (the Smoke run after a release, on GitHub's slower shared runners): blinks, jumps, redraws and two steps are red;
// a finding listed in known.tsv is said as known, not red; a stop, a late part and every time are kept as a trend
// against baseline.json (the times on a fast machine when the tests were written) and red only past twice the
// baseline and 300 ms more. A summary table goes to the run's page (GITHUB_STEP_SUMMARY).
function keyOf2(r) { return r.moment + ': ' + r.place; }
function timesOf(r) {
  var i = r.info || {};
  if (r.moment === 'open') return { map: i['to map'], edit: i['to Edit icon'], settle: i['to settled'] };
  return { settle: i.settle, gap: i.longestGap };
}
function baselineOf(rs) { var o = {}; rs.forEach(function (r) { if (r.moment !== 'self-test') o[keyOf2(r)] = timesOf(r); }); return o; }
function ci(rs) {
  var base = {}, known = [];
  try { base = JSON.parse(fs.readFileSync(path.join(__dirname, 'baseline.json'), 'utf8')); } catch (e) {}
  try { known = fs.readFileSync(path.join(__dirname, 'known.tsv'), 'utf8').split('\n').filter(function (l) { return l.trim() && l[0] !== '#'; }).map(function (l) { var c = l.split('\t'); return { kind: c[0], moment: c[1], place: new RegExp(c[2]), what: c[4] || '' }; }); } catch (e) {}
  var TREND = { freeze: 1, late: 1, slow: 1 }, red = 0, lines = ['| Moment | Where | Times (ms) | Baseline (ms) | Result |', '|---|---|---|---|---|'];
  rs.forEach(function (r) {
    var b = base[keyOf2(r)] || null, t = timesOf(r), out = [];
    r.fails.forEach(function (f) {
      var k = known.filter(function (x) { return x.kind === f.kind && x.moment === r.moment && x.place.test(r.place); })[0];
      if (k) { out.push('known ' + f.kind); return; }
      if (TREND[f.kind]) { out.push('trend: ' + f.why); return; }
      out.push('RED ' + f.why); red++;
    });
    var hasKnown = known.some(function (x) { return x.moment === r.moment && x.place.test(r.place); });   // its times vary with the known finding
    if (b && !hasKnown) Object.keys(t).forEach(function (k) {
      if (t[k] != null && b[k] != null && t[k] > 2 * b[k] + 300) { out.push('RED slow: ' + k + ' ' + t[k] + ' ms against ' + b[k] + ' ms'); red++; }
    });
    var fmt = function (o) { return o ? Object.keys(o).map(function (k) { return k + ' ' + (o[k] == null ? '-' : o[k]); }).join(', ') : '-'; };
    lines.push('| ' + r.moment + ' | ' + r.place.replace(/\|/g, '/') + ' | ' + fmt(t) + ' | ' + fmt(b) + ' | ' + (out.length ? out.join('; ').replace(/\|/g, '/') : 'clean') + ' |');
    console.log((out.some(function (x) { return /^RED/.test(x); }) ? 'RED   ' : 'pass  ') + keyOf2(r) + (out.length ? '  ' + out.join('; ') : ''));
  });
  var head = '## Video tests: ' + (red ? red + ' red' : 'green') + '\n\n' + rs.length + ' moments; known findings and trends are not red (tests/video/known.tsv, baseline.json).\n\n';
  if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, head + lines.join('\n') + '\n');
  console.log('\nci: ' + (red ? red + ' red' : 'green'));
  return red ? 1 : 0;
}
function pick(rec, n) { var L = rec.frames.length, out = []; for (var i = 0; i < n; i++) out.push(Math.round(i * (L - 1) / (n - 1))); return out; }
async function editOn(p) {
  if (!(await p.evaluate(function () { return !!(window.m2EditNow && window.m2EditNow()); }))) await p.click('.m2-ri[data-win="edit"]');
  await p.waitForFunction(function () { return !!window.m2EditNow && !!window.m2EditNow(); }, null, { timeout: 60000 }); await idle(p, 2000);
}
async function editOff(p) {
  if (await p.evaluate(function () { return !!(window.m2EditNow && window.m2EditNow()); })) await p.click('.m2-ri[data-win="edit"]');
  await p.waitForFunction(function () { return !(window.m2EditNow && window.m2EditNow()); }, null, { timeout: 20000 }).catch(function () {}); await idle(p, 1500);
}
async function listIds(p) { return p.evaluate(function () { return [].map.call(document.querySelectorAll('#m2-list .m2-item.m2-map'), function (e) { var fx = e.querySelector('.m2-fx'); return { id: e.getAttribute('data-id'), name: (e.querySelector('.m2-name') || e).textContent, ext: fx ? fx.textContent.trim() : '' }; }); }); }
async function clickItem(p, id) { await p.click('#m2-list .m2-item.m2-map[data-id="' + id + '"]'); }

// 1. the first open, cold
// slow: the network of a slow mobile connection (Chrome's Fast 3G figures: 150 ms latency, 1.6 Mbit/s down, 750 kbit/s up)
async function openCold(place, url, initFault, slow) {
  var all = [];
  var N = slow ? 1 : RUNS;
  for (var run = 0; run < N; run++) {
    var ctx = await context(); await B.install(ctx); if (initFault) await ctx.addInitScript(initFault); var p = await page(ctx); await p.goto('about:blank');
    if (slow) { var net = await ctx.newCDPSession(p); await net.send('Network.enable'); await net.send('Network.emulateNetworkConditions', { offline: false, latency: 150, downloadThroughput: 1.6e6 / 8, uploadThroughput: 750e3 / 8 }); }
    // recorded until the map is drawn and the Edit icon is shown (the editor's code loaded: editing can start)
    var ready = function () { return p.evaluate(READY); };
    var rec = await F.record(p, async function () { await p.goto(url, { waitUntil: 'commit', timeout: 60000 }); }, { settle: 1500, max: slow ? 60000 : 30000, until: ready });
    var s = await B.stop(p), R = await regions(p);
    var m = await F.measure(HP, rec, { regions: Object.assign({ view: R.view, list: R.list, rail: R.rail }, TILES) });
    var c = B.classify(s, { load: true });
    var off = s.t0;   // frames' times minus off: page time
    var firstPaint = null;
    for (var i = 1; i < m.frames.length; i++) if (Object.keys(m.frames[i].reg).some(function (k) { return m.frames[i].reg[k].ink > 0.002; })) { firstPaint = Math.round(rec.frames[i].t - off); break; }
    // a freeze counts from the first paint on (before it the page is blank: its time is the time to first paint)
    c.gap = { ms: 0, t: null }; for (var j = 1; j < s.frames.length; j++) if (s.frames[j - 1].t >= (firstPaint || 0) && s.frames[j].t - s.frames[j - 1].t > c.gap.ms) c.gap = { ms: s.frames[j].t - s.frames[j - 1].t, t: s.frames[j - 1].t };
    c.long = c.long.filter(function (e) { return e.t >= (firstPaint || 0); });
    var fails = describe(c);
    ['view', 'list', 'rail'].forEach(function (k) { var u = F.unsettled(m, k); if (u) fails.push({ kind: 'blink', frame: u.frame, why: 'drawn twice: ' + u.why }); });
    if (c.shift > 0.01) fails.push({ kind: 'jump', t: c.shifts[0] && c.shifts[0].t, why: 'layout shift ' + c.shift.toFixed(3) + ' (the browser\'s own count; ' + c.shifts.map(function (e) { return e.t + ' ms: ' + e.src.map(function (x) { return x.node; }).join(' '); }).join('; ') + ')' });
    var shown = function (k) { return function (el) { return el[k] && el[k][4]; }; };
    var info = {
      'to first paint': firstPaint,
      'to icon row': B.when(s, shown('#m2-rail')),
      'to list': B.when(s, function (el) { return el['#m2-list'] && el['#m2-list'][4] && el['#items'] && el['#items'][2] > 0; }),
      'to map': B.when(s, function (el) { return el['#m2-img'] && el['#m2-img'][4] && el['#m2-img'][5] && !/\(loading\)$/.test(el['#m2-img'][5]); }),
      'to Edit icon': B.when(s, function (el) { return el['icon edit'] && el['icon edit'][4]; }),
      'to settled': Math.round(rec.frames[0].t + settledAt(m) - off),
      'longest frame gap after the first paint': c.gap.ms,
      frames: rec.frames.length
    };
    if (info['to Edit icon'] != null && info['to Edit icon'] > info['to settled']) info['to settled'] = info['to Edit icon'];   // a small part drawn late still unsettles the screen
    if (info['to map'] == null) fails.push({ kind: 'slow', why: 'the map not drawn within ' + (slow ? 60 : 30) + ' s' });
    // the icon row drawn with the Edit icon's place empty: a gap that fills in later (a click there does nothing meanwhile)
    if (info['to map'] != null && info['to Edit icon'] != null && info['to Edit icon'] - info['to icon row'] > LATE) fails.push({ kind: 'late', t: info['to Edit icon'], why: 'late: the Edit icon shown ' + (info['to Edit icon'] - info['to icon row']) + ' ms after the icon row (its place empty meanwhile)' });
    if (info['to Edit icon'] == null) fails.push({ kind: 'late', why: 'late: the Edit icon not shown within the recording' });
    all.push({ fails: fails, info: info, rec: rec, s: s, m: m });
    if (run < N - 1) await ctx.close(); else all.ctx = ctx, all.p = p;
  }
  var last = all[all.length - 1], med = {};
  Object.keys(last.info).forEach(function (k) { var v = all.map(function (a) { return a.info[k]; }).filter(function (x) { return x != null; }).sort(function (a, b) { return a - b; }); med[k] = v.length ? v[Math.floor(v.length / 2)] : null; });
  med.summary = ['to first paint', 'to icon row', 'to list', 'to map', 'to Edit icon', 'to settled'].map(function (k) { return k + ' ' + med[k] + ' ms'; }).join(', ') + (N > 1 ? " (median of " + N + ")" : "");
  var fails = last.fails, rec = last.rec, off = last.s.t0, name = 'open-' + place.replace(/[^\w]+/g, '-').toLowerCase();
  // the strip: the first paint, the icon row, the list, the map, the settled frame, and each failure's frame
  var marks = fails.map(function (f) { return f.frame != null ? f.frame : (f.t != null ? frameAt(rec, off, f.t) : -1); }).filter(function (i) { return i >= 0; });
  var keyT = ['to first paint', 'to icon row', 'to list', 'to map', 'to Edit icon', 'to settled'].map(function (k) { return last.info[k]; }).filter(function (t) { return t != null; });
  med.strip = await strip(rec, [0].concat(keyT.map(function (t) { return frameAt(rec, off, t); }), marks), name, marks, off);
  if (N > 1) med.runs = all.map(function (a) { return a.info; });
  report('open', place, fails, med);
  all.fails = fails;
  return all;
}

(async function () {
  browser = await chromium.launch();
  var hctx = await browser.newContext(); HP = await hctx.newPage(); await HP.goto('about:blank');
  var t00 = Date.now();
  // the maps: the list's first SBGN-ML map (the root opens it), the next one, a CellDesigner map
  var probe = await context(), pp = await page(probe); await pp.goto(BASE, { waitUntil: 'load' }); await pp.waitForFunction(DRAWN, null, { timeout: 60000 });
  var L = await listIds(pp); await probe.close();
  var SB = L.filter(function (x) { return /sbgn/.test(x.ext); }), CDm = L.filter(function (x) { return /xml/.test(x.ext); });
  var M = { first: L[0], second: L[1], cd: CDm[0] || null };
  console.log('maps: ' + [M.first, M.second, M.cd].filter(Boolean).map(function (x) { return x.name + ' (' + x.ext + ', #' + x.id + ')'; }).join(', '));

  if (opt.selftest) {
    // each fault put into the live page must be caught, by its class; nothing else is checked in a self-test
    var caught = [], expect = function (what, r, kind) { var ok = r.fails.some(function (f) { return f.kind === kind; }); caught.push(ok); console.log((ok ? 'caught  ' : 'MISSED  ') + what + ' (' + kind + ')'); };
    var o = await openCold('self-test: the icon row moved 20 px for 200 ms once shown', BASE, function () {
      var done = false; (function f() { var r = document.getElementById('m2-rail'); if (!done && r && r.getBoundingClientRect().width && getComputedStyle(r).visibility !== 'hidden' && document.querySelector('#m2-img') && document.querySelector('#m2-img').complete && document.querySelector('#m2-img').naturalWidth) { done = true; r.style.transform = 'translateY(20px)'; setTimeout(function () { r.style.transform = ''; }, 200); } if (!done) requestAnimationFrame(f); })();
    });
    expect('first open, the icon row moved', o, 'jump');
    var sp = o.p; await idle(sp, 1500);
    var hideImg = function () { return sp.evaluate(function () { return new Promise(function (res) { requestAnimationFrame(function () { var i = document.getElementById('m2-img'); i.style.visibility = 'hidden'; requestAnimationFrame(function () { requestAnimationFrame(function () { i.style.visibility = ''; res(); }); }); }); }); }); };
    expect('view to edit, the map hidden for one frame', await gesture(sp, 'self-test', 'view to edit, the map hidden for a frame', function () { return sp.click('.m2-ri[data-win="edit"]'); }, { fault: hideImg }), 'blink');
    await editOff(sp);
    var pushList = function () { return sp.evaluate(function () { var l = document.getElementById('m2-rail'); l.style.transform = 'translateY(24px)'; setTimeout(function () { l.style.transform = ''; }, 150); }); };
    expect('Settings opened, the icon row pushed down 24 px for 150 ms', await gesture(sp, 'self-test', 'Settings opened, the icon row pushed for 150 ms', function () { return sp.click('.m2-ri[data-win="set"]'); }, { fault: pushList }), 'jump');
    await sp.click('.m2-ri[data-win="set"]'); await idle(sp, 800);
    var busy = function () { return sp.evaluate(function () { var t = performance.now(); while (performance.now() - t < 450) {} }); };
    expect('a map switch, the page busy for 450 ms', await gesture(sp, 'self-test', 'a map switch, the page busy 450 ms', function () { return clickItem(sp, M.second.id); }, { fault: busy, redrawn: true, follow: false }), 'freeze');
    await browser.close();
    var n = caught.filter(Boolean).length; console.log('\nself-test: ' + n + ' of ' + caught.length + ' faults caught');
    process.exit(n === caught.length ? 0 : 1);
  }
  var main = null;
  if (ONLY.indexOf('open') >= 0) {
    var o1 = await openCold('root address (' + M.first.name + ', SBGN-ML)', BASE);
    if (M.cd) { var o2 = await openCold('by address (' + M.cd.name + ', CellDesigner)', BASE.replace(/#.*$/, '') + '#' + M.cd.id); await o2.ctx.close(); }
    var o3 = await openCold('root address on a slow connection (Fast 3G)', BASE, null, true); await o3.ctx.close();
    main = { ctx: o1.ctx, p: o1.p };
  }
  if (!main) { var c0 = await context(); var p0 = await page(c0); await p0.goto(BASE, { waitUntil: 'load' }); await p0.waitForFunction(DRAWN, null, { timeout: 60000 }); main = { ctx: c0, p: p0 }; }
  var p = main.p; await idle(p, 2000);

  if (ONLY.indexOf('mode') >= 0) {
    for (var mp of [M.first, M.cd].filter(Boolean)) {
      if (mp !== M.first) { await clickItem(p, mp.id); await idle(p, 3000); }
      await gesture(p, 'mode', 'view to edit (' + mp.name + ')', function () { return p.click('.m2-ri[data-win="edit"]'); }, { until: function () { return p.evaluate(function () { return !!(window.m2EditNow && window.m2EditNow()); }); }, stripAlways: true });
      await idle(p, 1500);
      await gesture(p, 'mode', 'edit to view (' + mp.name + ')', function () { return p.click('.m2-ri[data-win="edit"]'); }, { until: function () { return p.evaluate(function () { return !(window.m2EditNow && window.m2EditNow()); }); }, stripAlways: true });
      await idle(p, 1500);
    }
    await clickItem(p, M.first.id); await idle(p, 3000);
  }
  if (ONLY.indexOf('switch') >= 0) {
    var notOn = function (id) { return function () { return p.evaluate(function (id) { var e = document.querySelector('#m2-list .m2-item.m2-on'); var im = document.querySelector('#m2-img'); return !!(e && e.getAttribute('data-id') === id && im && im.complete && im.naturalWidth); }, id); }; };
    await gesture(p, 'switch', 'view mode, ' + M.first.name + ' to ' + M.second.name, function () { return clickItem(p, M.second.id); }, { until: notOn(M.second.id), redrawn: true, follow: false, stripAlways: true });
    await idle(p, 1500);
    if (M.cd) { await gesture(p, 'switch', 'view mode, ' + M.second.name + ' to ' + M.cd.name + ' (CellDesigner)', function () { return clickItem(p, M.cd.id); }, { until: notOn(M.cd.id), redrawn: true, follow: false }); await idle(p, 1500); }
    await clickItem(p, M.first.id); await idle(p, 2500);
    await editOn(p);
    await gesture(p, 'switch', 'edit mode, ' + M.first.name + ' to ' + M.second.name, function () { return clickItem(p, M.second.id); }, { until: notOn(M.second.id), redrawn: true, follow: false, max: 12000, stripAlways: true });
    await idle(p, 2000);
    if (M.cd) { await gesture(p, 'switch', 'edit mode, ' + M.second.name + ' to ' + M.cd.name + ' (CellDesigner)', function () { return clickItem(p, M.cd.id); }, { until: notOn(M.cd.id), redrawn: true, follow: false, max: 12000 }); await idle(p, 2000); }
    await editOff(p); await clickItem(p, M.first.id); await idle(p, 2500);
  }
  if (ONLY.indexOf('panels') >= 0) {
    var icons = await p.evaluate(function () { return [].map.call(document.querySelectorAll('#m2-rail .m2-ri'), function (e, i) { var r = e.getBoundingClientRect(); return { i: i, win: e.getAttribute('data-win') || '', title: e.title || e.getAttribute('aria-label') || '', shown: r.width > 0 && r.height > 0 && getComputedStyle(e).display !== 'none' }; }); });
    for (var ic of icons) {
      if (!ic.shown || /^(edit|full|list)$/.test(ic.win) || /^Maps$/.test(ic.title)) continue;   // icons this map does not show   // the Edit icon is the mode (above); full screen leaves the page's frame; Maps is the list itself
      var sel = '#m2-rail .m2-ri:nth-child(' + (ic.i + 1) + ')';
      var nth = '#m2-rail .m2-ri >> nth=' + ic.i;
      if (!(await p.locator(nth).isVisible())) continue;
      await gesture(p, 'panels', 'open ' + ic.title, function () { return p.click(nth, { timeout: 5000 }); }, { settle: 600 });
      await idle(p, 800);
      if (await p.locator(nth).isVisible()) await gesture(p, 'panels', 'close ' + ic.title, function () { return p.click(nth, { timeout: 5000 }); }, { settle: 600 });
      await p.keyboard.press('Escape'); await idle(p, 800);
    }
  }
  await main.ctx.close();
  // Annotate and Find with the tables not yet read: a new context each
  if (ONLY.indexOf('annotate') >= 0 && M.cd) {
    var ca = await context(), pa = await page(ca); await pa.goto(BASE.replace(/#.*$/, '') + '#' + M.cd.id, { waitUntil: 'load' }); await pa.waitForFunction(DRAWN, null, { timeout: 60000 }); await idle(pa, 2000);
    await editOn(pa);
    var R = await regions(pa), at = [R.view.x + R.view.width - 30, R.view.y + R.view.height - 30];
    await pa.mouse.click(at[0], at[1], { button: 'right' }); await pa.waitForSelector('.m2-cx button', { timeout: 5000 }).catch(function () {});
    var has = await pa.locator('.m2-cx button', { hasText: /^Annotate$/ }).count();
    if (!has) report('annotate', M.cd.name, [{ kind: 'missing', why: 'no Annotate on the map\'s right-click' }], {});
    else {
      var before = await pa.evaluate(function () { var n = window.m2EditNow(); return n && n.text; });
      var tClick = 0;
      await gesture(pa, 'annotate', 'Annotate, tables not yet read (' + M.cd.name + ')', async function () { tClick = Date.now(); await pa.locator('.m2-cx button', { hasText: /^Annotate$/ }).first().click(); },
        { until: function () { return pa.evaluate(function (b) { var n = window.m2EditNow(); return !!(n && n.text !== b); }, before); }, max: 30000, settle: 800, redrawn: true, follow: false, stripAlways: true, ignore: [/^\.m2-cx$/, /^#m2-cx/] });
    }
    await ca.close();
  }
  if (ONLY.indexOf('find') >= 0 && M.cd) {
    var cf = await context(), pf = await page(cf); await pf.goto(BASE.replace(/#.*$/, '') + '#' + M.cd.id, { waitUntil: 'load' }); await pf.waitForFunction(DRAWN, null, { timeout: 60000 }); await idle(pf, 2000);
    await editOn(pf);
    // the first named species of the drawing, clicked as a person picks it
    var node = await pf.evaluate(function () { var best = null; document.querySelectorAll('#m2-img [data-n]').forEach(function (g) { var r = g.getBoundingClientRect(); if (!best && r.width > 40 && r.width < 140 && r.height > 15 && r.height < 45 && /^sa/.test(g.getAttribute('data-n')) && !g.querySelector('[data-n]')) best = [r.x + r.width / 2, r.y + r.height / 2, g.getAttribute('data-n')]; }); return best; });
    if (!node) report('find', M.cd.name, [{ kind: 'missing', why: 'no element to pick' }], {});
    else {
      await pf.mouse.click(node[0], node[1]); await idle(pf, 1200);
      if (await pf.$eval('.m2-ed-padd', function (r) { return r.hidden; }).catch(function () { return false; })) { await pf.click('.m2-ed-pplus').catch(function () {}); await idle(pf, 300); }
      var hasF = await pf.$('.m2-ed-pfind:visible');
      if (!hasF) report('find', M.cd.name, [{ kind: 'missing', why: 'no Find in the element\'s Identifiers' }], {});
      else {
        var tF = 0;
        await gesture(pf, 'find', 'Find, tables not yet read (' + M.cd.name + ', ' + node[2] + ')', async function () { tF = Date.now(); await pf.click('.m2-ed-pfind'); },
          { until: function () { return pf.evaluate(function () { var L = document.querySelector('.m2-ed-prefs .m2-ed-pfl'); return !!(L && !L.closest('tr').hidden && L.textContent.trim()); }); }, max: 30000, settle: 800, follow: false, stripAlways: true });
      }
    }
    await cf.close();
  }
  await browser.close();
  var bad = results.filter(function (r) { return r.fails.length; });
  if (errs.length) console.log('script errors: ' + errs.slice(0, 5).join(' | '));
  console.log('\n' + (results.length - bad.length) + ' of ' + results.length + ' moments clean; ' + bad.length + ' with findings; ' + Math.round((Date.now() - t00) / 1000) + ' s');
  if (opt.json) fs.writeFileSync(opt.json, JSON.stringify({ base: BASE, at: new Date().toISOString(), seconds: Math.round((Date.now() - t00) / 1000), errors: errs, results: results }, null, 1));
  if (opt['write-baseline']) { fs.writeFileSync(path.join(__dirname, 'baseline.json'), JSON.stringify(baselineOf(results), null, 1) + '\n'); console.log('baseline written'); }
  if (opt.ci) process.exit(ci(results));
  process.exit(bad.length ? 1 : 0);
})().catch(function (e) { console.error(e); process.exit(2); });
