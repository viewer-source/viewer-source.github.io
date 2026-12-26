// The page and the wheel (book Gestures, Shift and Space): the wheel alone never scrolls the page down from its top,
// over the map, the top bar, the row under the map or a list at its end; Space held with the wheel does; once the
// page is down, the wheel over the text under the map scrolls it; a list that can scroll still scrolls.
//   node tests/page-scroll.js [page address]
var mapAddr = require('./lib/map-id.js');
var settle = require('./lib/settle.js');   // waits for the page's pending work, the fixed time its limit
var engine = require('playwright')[process.env.BROWSER || 'chromium'];
var NOISE = require('./lib/noise.js');
var URL0 = process.argv[2] || 'https://viewer-source.github.io/#test-glycolysis-sbgn';
(async function () {
  var b = await engine.launch(), bad = 0, errs = [];
  var ok = function (what, v, more) { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + what + (more && !v ? '  ' + more : '')); };
  var page = await (await b.newContext({ viewport: { width: 1400, height: 900 } })).newPage();
  await page.addInitScript(function () { localStorage.setItem('atlas-map-text', 'below'); });   // the text under the map, kept in code with its Settings row hidden
  page.on('pageerror', function (e) { if (!NOISE.test(e.message)) errs.push(e.message); });
  if (global.PATCH) await global.PATCH(page);
  await page.goto(await mapAddr.url(URL0), { waitUntil: 'load' });
  await page.waitForFunction(function () { var i = document.getElementById('m2-img'); return i && i.style.width; }, null, { timeout: 30000 });
  await settle(page, 2500);
  var Y = function () { return page.evaluate(function () { return window.scrollY; }); };
  var top0 = function () { return page.evaluate(function () { window.scrollTo(0, 0); }); };
  var tf = function () { return page.$eval('#m2-img', function (i) { return i.style.transform; }); };
  var box = function (sel) { return page.$eval(sel, function (e) { var r = e.getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height }; }); };
  var wheel = async function (x, y, dy, n) { await page.mouse.move(x, y); for (var i = 0; i < (n || 5); i++) { await page.mouse.wheel(0, dy); await settle(page, 40); } await settle(page, 300); };
  ok('the page is taller than the window', await page.evaluate(function () { return document.documentElement.scrollHeight > innerHeight + 50; }));
  var v = await box('#m2-view');
  await top0(); var t0 = await tf();
  await wheel(v.x + v.w / 2, v.y + v.h / 2, 120);
  ok('wheel over the map: the map moves', (await tf()) !== t0);
  ok('wheel over the map: the page stays at its top', (await Y()) === 0, 'scrollY ' + (await Y()));
  await top0(); await wheel(v.x + v.w / 2, Math.min(895, v.y + v.h + 20), 120);
  ok('wheel over the row under the map: the page stays at its top', (await Y()) === 0, 'scrollY ' + (await Y()));
  await top0(); await wheel(v.x + v.w / 2, 10, 120);
  ok('wheel over the top bar: the page stays at its top', (await Y()) === 0, 'scrollY ' + (await Y()));
  await top0(); await wheel(v.x + v.w - 3, v.y + v.h / 2, 120);
  ok('wheel at the map\'s right edge: the page stays at its top', (await Y()) === 0, 'scrollY ' + (await Y()));
  var nav = await box('.m2-nav');
  var list = await page.evaluate(function () {   // the box in the list's column that scrolls
    var n = document.querySelector('.m2-nav'), all = [n].concat([].slice.call(n.querySelectorAll('*')));
    var s = all.filter(function (e) { var c = getComputedStyle(e); return /auto|scroll/.test(c.overflowY) && e.scrollHeight > e.clientHeight + 1 && e.offsetParent; })[0];
    if (!s) return null; s.setAttribute('data-test-scroll', '1'); s.scrollTop = 0; var r = s.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + Math.min(r.height / 2, 300) };
  });
  if (list) {
    await top0(); await wheel(list.x, list.y, 120, 3);
    ok('wheel over the list: the list scrolls', await page.$eval('[data-test-scroll]', function (e) { return e.scrollTop > 0; }));
    ok('wheel over the list: the page stays at its top', (await Y()) === 0, 'scrollY ' + (await Y()));
    await page.$eval('[data-test-scroll]', function (e) { e.scrollTop = e.scrollHeight; });
    await wheel(list.x, list.y, 120, 5);
    ok('wheel over the list at its end: the page stays at its top', (await Y()) === 0, 'scrollY ' + (await Y()));
  } else console.log('note  no list that scrolls in this window: the list checks skipped');
  await top0(); await wheel(nav.x + nav.w / 2, Math.min(880, nav.y + nav.h - 5), 120);
  ok('wheel under the list\'s last row: the page stays at its top', (await Y()) === 0, 'scrollY ' + (await Y()));
  await top0(); await page.mouse.move(v.x + v.w / 2, v.y + v.h / 2); await page.keyboard.down('Space');
  var t1 = await tf(); await wheel(v.x + v.w / 2, v.y + v.h / 2, 120, 4); await page.keyboard.up('Space');
  ok('Space with the wheel over the map: the page goes down', (await Y()) > 0, 'scrollY ' + (await Y()));
  ok('Space with the wheel over the map: the map stays still', (await tf()) === t1);
  var y1 = await Y();
  var text = await page.evaluate(function () { var h = document.querySelector('.m2-title, h2'); var r = h.getBoundingClientRect(); return { x: r.left + 40, y: r.top + r.height / 2 }; });
  await wheel(text.x, Math.max(5, Math.min(895, text.y)), -60, 2);
  ok('once down, the wheel over the text under the map scrolls the page back up', (await Y()) < y1, y1 + ' -> ' + (await Y()));
  await top0();
  await page.$eval('#m2-view', function (e) { e.style.maxHeight = 'none'; e.style.height = (2 * innerHeight) + 'px'; });
  await settle(page, 300);
  var t2 = await tf(); await wheel(v.x + v.w / 2, 600, 120);
  ok('a map window taller than the browser window: the wheel moves the map', (await tf()) !== t2);
  ok('a map window taller than the browser window: the page stays at its top', (await Y()) === 0, 'scrollY ' + (await Y()));
  ok('no page errors', errs.length === 0, errs.join(' | '));
  await b.close();
  console.log(bad ? bad + ' wrong' : 'all ok'); process.exit(bad ? 1 : 0);
})().catch(function (e) { console.error(e); process.exit(2); });
