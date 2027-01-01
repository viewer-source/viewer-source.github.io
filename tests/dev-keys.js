// The developer window's keys (dev/looks.js): Ctrl+Shift+D opens it; a press in it, then Esc, closes it, as every other
// window; a press on the map, then Esc, closes it too when nothing else is open over the page; ? opens Gestures and keys
// with the window open and after a press in it (a key typed in one of its fields stays the field's).
//   node tests/dev-keys.js [base address] [--local]   (--local: the working tree's page changes and dev/ files)
var mapAddr = require('./lib/map-id.js'), settle = require('./lib/settle.js'), hunks = require('./lib/page-hunks.js');
var { chromium } = require('playwright'), fs = require('fs'), path = require('path');
var base = process.argv[2] && process.argv[2][0] !== '-' ? process.argv[2] : 'https://viewer-source.github.io/';
var local = process.argv.indexOf('--local') > 0, here = path.join(__dirname, '..');
(async function () {
  var bad = 0, ok = function (what, v, more) { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + what + (more && !v ? '  ' + more : '')); };
  var b = await chromium.launch(), ctx = await b.newContext({ viewport: { width: 1400, height: 900 } }), page = await ctx.newPage(), errs = [];
  page.on('pageerror', function (e) { errs.push(e.message); });
  if (local) {
    var hs = hunks(here, process.env.REV), root = base.split('#')[0];
    await ctx.route(function (u) { return u.href.split('#')[0].split('?')[0] === root; }, async function (r) {
      var res = await r.fetch(), t = await res.text();
      hs.forEach(function (h) { if (t.indexOf(h[0]) >= 0) t = t.replace(h[0], function () { return h[1]; }); });
      r.fulfill({ response: res, body: t, headers: Object.assign({}, res.headers(), { 'content-type': 'text/html; charset=utf-8' }) });
    });
    await ctx.route(/\/dev\/[\w./-]+(\?.*)?$/, function (r) {
      var p = new URL(r.request().url()).pathname.replace(/^.*\/dev\//, 'dev/'), f = path.join(here, p);
      if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' });
      r.fulfill({ status: 200, contentType: /\.js$/.test(p) ? 'application/javascript' : 'text/plain', body: fs.readFileSync(f, 'utf8') });
    });
  }
  await page.goto(await mapAddr.url(base + '#test-glycolysis-sbgn'), { waitUntil: 'load' });
  await page.waitForSelector('#m2-setwin', { state: 'attached', timeout: 30000 }); await settle(page, 1500);
  var isOpen = function () { return page.evaluate(function () { return !!(window.M2Dev && window.M2Dev.isOpen()); }); };
  var tipsOn = function () { return page.evaluate(function () {   // open and seen: its middle not under another window
    var t = document.getElementById('m2-tips'); if (!t || t.hidden) return false; var r = t.getBoundingClientRect(); if (!r.width) return false;
    var at = document.elementFromPoint(r.left + r.width / 2, r.top + Math.min(40, r.height / 2)); return !!(at && t.contains(at)); }); };
  var openDev = async function () { await page.keyboard.press('Control+Shift+D'); await page.waitForFunction(function () { return window.M2Dev && window.M2Dev.isOpen(); }, null, { timeout: 15000 }).catch(function () {}); await settle(page, 600); };
  var inDev = async function () { var r = await page.$eval('#m2-dev .m2-dev-top', function (e) { var b = e.getBoundingClientRect(); return [b.left + 30, b.top + b.height / 2]; }); await page.mouse.click(r[0], r[1]); await settle(page, 300); };
  await page.mouse.click(700, 500); await openDev();
  ok('Ctrl+Shift+D opens the developer window', await isOpen());
  await inDev(); await page.keyboard.press('?'); await settle(page, 400);
  ok('? after a press in the developer window: Gestures and keys', await tipsOn());
  await page.keyboard.press('Escape'); await settle(page, 300);
  ok('Esc closes Gestures and keys first, the developer window stays', !(await tipsOn()) && await isOpen());
  await inDev(); await page.keyboard.press('Escape'); await settle(page, 400);
  ok('a press in the developer window, then Esc: closed', !(await isOpen()));
  await openDev(); await page.mouse.click(700, 500); await settle(page, 300); await page.keyboard.press('Escape'); await settle(page, 400);
  ok('a press on the map, then Esc: closed', !(await isOpen()));
  await openDev(); await page.selectOption('#m2-dev .m2-dev-tool', { index: 1 }).catch(function () {}); await settle(page, 300);
  var inField = await page.evaluate(function () { return !!(document.activeElement && document.activeElement.closest('#m2-dev')); });
  await page.keyboard.press('?'); await settle(page, 300);
  ok('? in the window\u2019s drop-down stays the drop-down\u2019s', !inField || !(await tipsOn()));
  ok('no script error', !errs.length, errs.join(' | '));
  console.log(bad ? bad + ' wrong' : 'all ok');
  await b.close(); process.exit(bad ? 1 : 0);
})().catch(function (e) { console.log('WRONG ' + e.message); process.exit(1); });
