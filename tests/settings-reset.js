// Reset in Settings (a circular arrow beside the ?, as a browser's reload): on the demo's SBGN-ML map (Glycolysis) a few settings are changed by hand (Theme,
// Map size, Icons, Drag selects an area), Reset asks first in the editor's own window (Cancel keeps everything), and Reset
// there clears every Settings key (the Edit grid's written again at start with its defaults, as in a fresh browser) and loads the page again with Settings open: each control reads as in a fresh
// browser, the keys gone, and what is not a setting kept (the order of the list's spaces, the hidden maps, a test's own
// key). The list's and the right panel's widths cleared. No script error.
//   node tests/settings-reset.js [base address] [viewer folder: its editor and page's changes served in place of the site's]
var { chromium } = require('playwright'), fs = require('fs'), path = require('path');
var settle = require('./lib/settle.js'), OM = require('./lib/open-map.js'), hunks = require('./lib/page-hunks.js');
var argv = process.argv.slice(2).filter(function (a) { return !/^--/.test(a); });
var base = argv[0] || 'https://viewer-source.github.io/', local = argv[1], MAP = 'fncvwrqj';
var KEYS = ['atlas-map-size', 'atlas-theme', 'atlas-map-text', 'atlas-icon-bar', 'atlas-info-side', 'atlas-map-source', 'atlas-format-ext', 'atlas-drag-moves', 'atlas-work-within', 'atlas-notation', 'atlas-cd-compatible', 'atlas-edit-padding', 'atlas-menus', 'atlas-remind-off', 'atlas-edit-grid', 'atlas-edit-defaults', 'atlas-edit-cd-defaults', 'atlas-view', 'atlas-ed-notation-open'];
var KEEP = { 'atlas-space-order': '[]', 'atlas-hidden-maps': '[]', 'atlas-reset-test': 'kept' };
(async function () {
  var b = await chromium.launch(), bad = 0, errs = [];
  var ok = function (what, v, more) { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + what + (more && !v ? '  ' + more : '')); };
  var open = async function (ctx) {
    var page = await ctx.newPage({ viewport: { width: 1400, height: 900 } });
    page.on('pageerror', function (e) { errs.push(e.message); });
    if (local) {
      var ed = require('./editor-now.js')(local), H = hunks(local, process.env.REV), cp = require('child_process');
      var R0 = cp.execFileSync('git', ['show', (process.env.REV || 'HEAD') + ':./_includes/recipe.css'], { cwd: local }).toString(), R1 = fs.readFileSync(path.join(local, '_includes/recipe.css'), 'utf8');
      if (R0 !== R1) H.unshift([R0.trim(), R1.trim()]);
      await page.route('**/editor/editor.js*', function (r) { r.fulfill({ status: 200, contentType: 'application/javascript', body: ed }); });
      await page.route(function (u) { return u.href.split('#')[0] === base.split('#')[0]; }, async function (r) {
        var res = await r.fetch(), t = await res.text();
        H.forEach(function (h) { if (t.indexOf(h[0]) >= 0) t = t.replace(h[0], function () { return h[1]; }); });
        r.fulfill({ response: res, body: t, headers: Object.assign({}, res.headers(), { 'content-type': 'text/html; charset=utf-8' }) }); });
    }
    return page;
  };
  var setOpen = async function (page) { if (!(await page.$('#m2-setwin:visible'))) await page.click('.m2-ri[data-win="set"]'); await page.waitForSelector('#m2-setwin:visible'); await settle(page, 500); };
  var read = function (page) { return page.evaluate(function () {
    var on = function (s) { var e = document.querySelector(s + ' .m2-on'); return e ? e.textContent.trim() : ''; };
    return { theme: document.getElementById('m2-set-theme').value, size: document.getElementById('m2-set-size').value, bar: on('#m2-set-bar'),
      grab: document.getElementById('m2-set-grab').checked, theme0: document.documentElement.dataset.theme || '' };
  }); };
  // a fresh browser: the defaults
  var c0 = await b.newContext(), p0 = await open(c0);
  await OM.byAddress(p0, base, MAP); await p0.waitForSelector('.m2-ri[data-win="set"]', { timeout: 30000 }); await settle(p0, 1000);
  await setOpen(p0); var D = await read(p0);
  var S0 = await p0.evaluate(function (K) { var o = {}; K.forEach(function (k) { o[k] = localStorage.getItem(k); }); return o; }, KEYS); await c0.close();
  // this browser: settings changed by hand
  var ctx = await b.newContext(), page = await open(ctx);
  await OM.byAddress(page, base, MAP);
  await page.evaluate(function (K) { localStorage.setItem('atlas-say-test', '1'); localStorage.setItem('atlas-view', 'read'); localStorage.setItem('atlas-list-width:' + location.pathname, '300'); localStorage.setItem('atlas-info-width:' + location.pathname, '310'); for (var k in K) localStorage.setItem(k, K[k]); }, KEEP);
  await OM.byAddress(page, base, MAP); await page.waitForSelector('.m2-ri[data-win="set"]', { timeout: 30000 }); await settle(page, 1000);
  await setOpen(page);
  var other = await page.evaluate(function (t) { var o = Array.from(document.getElementById('m2-set-theme').options).map(function (x) { return x.value; }).filter(function (v) { return v !== t; }); return o[o.length - 1]; }, D.theme);
  await page.selectOption('#m2-set-theme', other); await settle(page, 300);
  await page.evaluate(function () { var s = document.getElementById('m2-set-size'); s.value = String(+s.value > 20 ? 5 : 40); s.dispatchEvent(new Event('input', { bubbles: true })); s.dispatchEvent(new Event('change', { bubbles: true })); });
  await page.click('#m2-set-bar .m2-ui-radio:not(.m2-on)'); await settle(page, 300);
  await setOpen(page);
  await page.click('#m2-set-grab'); await settle(page, 300);
  var C = await read(page);
  ok('changed by hand: Theme, Map size, Icons, Drag selects an area', C.theme !== D.theme && C.size !== D.size && C.bar !== D.bar && C.grab !== D.grab, JSON.stringify([D, C]));
  var had = await page.evaluate(function (K) { return K.filter(function (k) { return localStorage.getItem(k) != null; }); }, KEYS);
  ok('their keys kept (' + had.join(', ') + ')', had.length >= 3, had.join(', '));
  // the button: beside the ?, in the text buttons' look
  var R = await page.evaluate(function () { var r = document.getElementById('m2-set-reset'), h = document.getElementById('m2-set-help'); var a = r && r.getBoundingClientRect(), c = h.getBoundingClientRect(), sv = function (e) { var g = e.querySelector('svg'); return g && [getComputedStyle(g).strokeWidth, getComputedStyle(e).color, Math.round(g.getBoundingClientRect().width)].join(); }; return r && { cls: r.className, title: r.title, path: !!r.querySelector('svg path'), same: Math.round(a.width) === Math.round(c.width) && Math.round(a.height) === Math.round(c.height) && sv(r) === sv(h), next: r.nextElementSibling === h, h: Math.round(a.height), top: Math.abs(r.getBoundingClientRect().top + r.getBoundingClientRect().height / 2 - h.getBoundingClientRect().top - h.getBoundingClientRect().height / 2) < 1.5 }; });
  ok('Reset beside the ?, a sign of the ?\u2019s size, kind and line weight, titled Reset to defaults', R && R.same && /m2-ui-sign/.test(R.cls) && R.next && R.top && R.title === 'Reset to defaults' && R.path, JSON.stringify(R));
  // Cancel keeps everything
  await page.click('#m2-set-reset');
  await page.waitForSelector('.m2-ask:visible', { timeout: 5000 }).catch(function () {});
  var A = await page.evaluate(function () { var a = document.querySelector('.m2-ask'); return a && a.offsetParent !== null ? { text: a.textContent.replace(/\s+/g, ' '), yes: (a.querySelector('.m2-say-yes') || {}).textContent, no: (a.querySelector('.m2-say-no') || {}).textContent } : null; });
  ok('asked first in the editor\u2019s window: "Reset every setting to its default?" Cancel, Reset', A && /default\?(Cancel|$)/.test(A.text) && !/maps/.test(A.text) && A.yes === 'Reset' && A.no === 'Cancel', JSON.stringify(A));
  if (A) { await page.screenshot({ path: process.env.SHOT || '/dev/null', type: 'png' }).catch(function () {}); await page.click('.m2-ask .m2-say-no'); }
  await settle(page, 500);
  var C2 = await read(page);
  ok('Cancel: nothing changed', JSON.stringify(C2) === JSON.stringify(C), JSON.stringify(C2));
  // Reset
  await page.click('#m2-set-reset'); await page.waitForSelector('.m2-ask:visible', { timeout: 5000 });
  await Promise.all([page.waitForEvent('load', { timeout: 30000 }), page.click('.m2-ask .m2-say-yes')]);
  await page.waitForSelector('.m2-ri[data-win="set"]', { timeout: 30000 }); await settle(page, 2500);
  ok('the page again with Settings open', !!(await page.$('#m2-setwin:visible')));
  await setOpen(page);
  var N = await read(page);
  ok('every control as in a fresh browser', JSON.stringify(N) === JSON.stringify(D), JSON.stringify([D, N]));
  var left = await page.evaluate(function (S) { return Object.keys(S).filter(function (k) { return localStorage.getItem(k) !== S[k]; }); }, S0);
  ok('the Settings keys cleared (or as a fresh browser writes them at start)', !left.length, left.join(', '));
  var lw = await page.evaluate(function () { return Object.keys(localStorage).filter(function (k) { return k.indexOf('atlas-list-width:') === 0 || k.indexOf('atlas-info-width:') === 0; }); });
  ok('the list\u2019s and the right panel\u2019s widths cleared', !lw.length, lw.join(', '));
  var kept = await page.evaluate(function (K) { return Object.keys(K).filter(function (k) { return localStorage.getItem(k) !== K[k]; }); }, KEEP);
  ok('what is not a setting kept (spaces order, hidden maps, a key of its own)', !kept.length, kept.join(', '));
  ok('no script error', !errs.length, errs.join(' | '));
  await b.close();
  console.log(bad ? bad + ' wrong' : 'all ok'); process.exit(bad ? 1 : 0);
})().catch(function (e) { console.log('WRONG ' + e.message); process.exit(1); });
