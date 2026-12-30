// The full screen sign in the icon column, the last of the icons: the whole page full screen with the list, tools and panel,
// the site's top bar kept and the map window from under it down to the screen's bottom; a second click or Esc back.
//   node tests/page-full.js [page address] [--local]
// --local: the live page with the change not yet released applied to its text, to check before a release.
var mapAddr = require('./lib/map-id.js');
var settle = require('./lib/settle.js');   // waits for the page's pending work, the fixed time its limit
var { chromium } = require('playwright');
var URL0 = process.argv[2] && process.argv[2][0] !== '-' ? process.argv[2] : 'https://viewer-source.github.io/#test-glycolysis-sbgn';
var local = process.argv.indexOf('--local') > 0;
var LOCAL = [
 [
  "height: 43px; overflow: hidden; padding: 0 0 6px",
  "height: 43px; overflow: hidden; overflow: clip; padding: 0 0 6px"
 ],
 [
  "  function setListWidth(w, save) {",
  "  // in full screen with tools the icon row keeps every tab, the exit sign included: a panel at its usual width\n  // or wider grows, while full screen lasts, to the row's whole width (a panel narrowed by hand drops tabs as before)\n  function fullRowW() {\n    var r = document.getElementById('m2-rail');\n    if (!r || listW < LIST_W || !rowOn() || getComputedStyle(r).flexDirection !== 'row' || (document.fullscreenElement || document.webkitFullscreenElement) !== document.documentElement) return 0;\n    var cs = getComputedStyle(r), gap = parseFloat(cs.columnGap) || 0, need = parseFloat(cs.paddingLeft) + parseFloat(cs.paddingRight), n = 0;\n    [].forEach.call(r.querySelectorAll('.m2-ri'), function (b) { if (getComputedStyle(b).display !== 'none') { need += b.offsetWidth; n++; } });\n    if (n > 1) need += gap * (n - 1);\n    var col = parseFloat(getComputedStyle(grid).getPropertyValue('--m2-list-w')) || LIST_W;\n    return Math.ceil(col + need - r.clientWidth);   // the column less the row's room, plus the row's need\n  }\n  function setListWidth(w, save) {"
 ],
 [
  "    if (listW === LIST_W) grid.style.removeProperty('--m2-list-w'); else grid.style.setProperty('--m2-list-w', listW + 'px');",
  "    var useW = Math.max(listW, fullRowW());\n    if (useW === LIST_W) grid.style.removeProperty('--m2-list-w'); else grid.style.setProperty('--m2-list-w', useW + 'px');"
 ],
 [
  "    pageSign.setAttribute('aria-label', pageSign.title);\n  }\n  if (pageSign) {",
  "    pageSign.setAttribute('aria-label', pageSign.title);\n    setListWidth(listW, false);\n  }\n  // the icon row clips its tabs: a focused tab past its edge never scrolls the row (overflow: clip, and this where clip is unknown)\n  var railEl = document.getElementById('m2-rail');\n  if (railEl) railEl.addEventListener('scroll', function () { if (railEl.scrollTop || railEl.scrollLeft) { railEl.scrollTop = 0; railEl.scrollLeft = 0; } });\n  if (pageSign) {"
 ]
];
(async function () {
  var b = await chromium.launch(), bad = 0, errs = [];
  var ok = function (what, v, more) { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + what + (v || more === undefined ? '' : ' (' + more + ')')); };
  var page = await (await b.newContext({ viewport: { width: 1400, height: 900 } })).newPage();
  page.on('pageerror', function (e) { errs.push(e.message); });
  if (local) await page.route(function (u) { return u.pathname === '/' || u.pathname.endsWith('/index.html'); }, async function (route) {
    var r = await route.fetch(), t = await r.text();
    LOCAL.forEach(function (x) { t = t.replace(x[0], x[1]); });   // a text no longer on the live page: the change released
    route.fulfill({ response: r, body: t });
  });
  await page.goto(await mapAddr.url(URL0), { waitUntil: 'load' });
  await page.waitForFunction(function () { var i = document.getElementById('m2-img'); return i && i.style.width; }, null, { timeout: 30000 });
  await settle(page, 1500);
  var sign = '#m2-rail .m2-ri[data-win="full"]';
  var at = function () { return page.evaluate(function (s) {
    var m = document.querySelector('.wrapper-masthead'), v = document.getElementById('m2-view').getBoundingClientRect(), g = document.querySelector(s);
    return { fs: document.fullscreenElement === document.documentElement, bar: m ? m.getBoundingClientRect().height : -1, top: v.top, bottom: v.bottom, h: innerHeight, title: g && g.title, list: !!document.querySelector('.m2-nav').offsetWidth };
  }, sign); };
  ok('the sign is shown, the last of the icons', await page.evaluate(function (s) { var f = document.querySelector(s), n = f && f.nextElementSibling; return !!(f && f.offsetParent && f.querySelector('svg') && (!n || (n.dataset.win === 'plug' && !n.nextElementSibling))); }, sign));
  ok('drawn as its neighbours: the same colour, line width and no fill as Settings', await page.evaluate(function (s) {
    var st = function (q) { var p = document.querySelector(q + ' svg path') || document.querySelector(q + ' svg circle'), c = getComputedStyle(p); return [c.stroke, c.strokeWidth, c.fill === 'none' || c.fill === 'rgba(0, 0, 0, 0)' ? 'none' : c.fill].join(); };
    return st(s) === st('#m2-rail .m2-ri[data-win="set"]');
  }, sign));
  // the icons in sight: each whole inside the row's visible box, the row not scrolled, evenly spaced
  var tabs = function () { return page.evaluate(function () {
    var r = document.getElementById('m2-rail'), rb = r.getBoundingClientRect();
    var t = [].slice.call(r.querySelectorAll('.m2-ri')).filter(function (e) { return e.offsetParent && getComputedStyle(e).visibility !== 'hidden'; }).map(function (e) {
      var q = e.getBoundingClientRect(); return { w: e.dataset.win, x: q.left, seen: q.top >= rb.top - 0.5 && q.bottom <= rb.bottom + 0.5 && q.left >= rb.left - 0.5 && q.right <= rb.right + 0.5 }; });
    return { scroll: r.scrollTop, all: t.map(function (e) { return e.w; }).join(' '), seen: t.filter(function (e) { return e.seen; }).map(function (e) { return e.w; }).join(' '), xs: t.filter(function (e) { return e.seen; }).map(function (e) { return e.x; }) };
  }); };
  var even = function (xs) { for (var i = 2; i < xs.length; i++) if (Math.abs((xs[i] - xs[i - 1]) - (xs[1] - xs[0])) > 1) return false; return true; };
  var SIX = 'list search edit text plug set';
  var tb = await tabs();
  // a panel too narrow for the row wraps the last icons onto a second row: all seven in sight, the first row evenly spaced
  var row1 = function (xs) { var k = 1; while (k < xs.length && xs[k] > xs[k - 1]) k++; return xs.slice(0, k); };
  ok('before: Maps, Search, Edit, About this map, Overlays, Settings and Full screen in sight, a row evenly spaced', tb.seen === SIX + ' full' && even(row1(tb.xs)), JSON.stringify(tb));
  var a = await at();
  ok('before: the top bar is there', a.bar > 20 && !a.fs, JSON.stringify(a));
  // in: Shift with the map window's button (the sign itself is the tab the row drops at the panel's usual width)
  await page.click('#m2-full', { modifiers: ['Shift'] }); await settle(page, 800);
  a = await at();
  ok('Shift with the map window\'s button: the whole page full screen', a.fs);
  ok('the top bar stays', a.bar > 20, a.bar);
  ok('the map window starts under the top bar and reaches the screen\'s bottom, less the download row', a.top >= a.bar - 1 && a.top < a.bar + 40 && a.bottom > a.h - 80, JSON.stringify(a));
  ok('the list and tools stay', a.list);
  ok('the sign says how to leave', a.title === 'Exit full screen (Esc)', a.title);
  tb = await tabs();
  ok('in full screen: the six and the exit sign all in sight, the row not scrolled', tb.seen === SIX + ' full' && tb.scroll === 0, JSON.stringify(tb));
  ok('in full screen: the seven evenly spaced, as outside full screen', even(tb.xs), JSON.stringify(tb.xs));
  await page.click(sign); await settle(page, 800);
  a = await at();
  ok('a click on the exit sign: back, the top bar still there', !a.fs && a.bar > 20, JSON.stringify(a));
  ok('the sign back to Full screen with tools', a.title === 'Full screen with tools', a.title);
  ok('the map window under the top bar again', a.top >= a.bar - 1, JSON.stringify(a));
  tb = await tabs();
  ok('back: the six in sight again, the row not scrolled', tb.seen.indexOf(SIX) === 0 && tb.scroll === 0, JSON.stringify(tb));
  ok('the ? key still opens Gestures and keys', await page.evaluate(function () { document.dispatchEvent(new KeyboardEvent('keydown', { key: '?', bubbles: true })); var t = document.getElementById('m2-tips'); return !!(t && !t.hidden); }));
  ok('no page errors', !errs.length); if (errs.length) console.log(errs.join('\n'));
  await b.close(); console.log(bad ? bad + ' WRONG' : 'all ok'); process.exit(bad ? 1 : 0);
})();
