// The page's hover label after a click: the button clicked shows no label again while the pointer stays on it, even
// when it moves onto the button's icon (the window it opened stays clear); once the pointer has left and comes back,
// the label shows as before.
//   node tests/tip-after-click.js [page address]
var mapAddr = require('./lib/map-id.js');
var settle = require('./lib/settle.js');   // waits for the page's pending work, the fixed time its limit
var { chromium } = require('playwright');
var URL0 = process.argv[2] || 'https://viewer-source.github.io/#test-glycolysis-sbgn';
(async function () {
  var b = await chromium.launch(), bad = 0, errs = [];
  var ok = function (what, v) { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + what); };
  var page = await (await b.newContext({ viewport: { width: 1400, height: 900 } })).newPage();
  page.on('pageerror', function (e) { errs.push(e.message); });
  await page.goto(await mapAddr.url(URL0), { waitUntil: 'load' });
  await page.waitForSelector('#m2-set-help', { state: 'attached', timeout: 30000 }); await settle(page, 2000);
  var on = function () { return page.evaluate(function () { var t = document.getElementById('m2-tip'); return !!(t && t.classList.contains('m2-on')); }); };
  var btn = '#m2-rail .m2-ri[data-win="set"]', r = await page.$eval(btn, function (x) { var q = x.getBoundingClientRect(); return { x: q.left, y: q.top, w: q.width, h: q.height }; });
  await page.mouse.move(r.x + 3, r.y + 3); await settle(page, 900);
  ok('the label shows on hover', await on());
  await page.mouse.down(); await page.mouse.up(); await settle(page, 100);
  ok('a click hides it', !(await on()));
  await page.mouse.move(r.x + r.w / 2, r.y + r.h / 2, { steps: 4 }); await settle(page, 900);
  ok('a move onto the icon of the same button shows no label again', !(await on()));
  await page.mouse.move(700, 450, { steps: 4 }); await settle(page, 200);
  await page.mouse.move(r.x + 3, r.y + 3, { steps: 4 }); await settle(page, 900);
  ok('after leaving and coming back the label shows', await on());
  ok('no page errors', !errs.length); if (errs.length) console.log(errs.join('\n'));
  await b.close(); console.log(bad ? bad + ' WRONG' : 'all ok'); process.exit(bad ? 1 : 0);
})();
