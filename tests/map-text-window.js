// Map text (Settings, Display): Under the map (the default) keeps the name, ID and text under the map with no (i)
// among the icons; In a window moves them into a window over the map, opened by the (i), closed by Esc, the cross or
// a click outside; the choice is kept on reloading, undone by Cmd+Z, and back to Under the map puts them back.
//   node tests/map-text-window.js [page address]
require('./lib/side-left.js');
var engine = require('playwright')[process.env.BROWSER || 'chromium'];
var NOISE = require('./lib/noise.js');
var URL0 = process.argv[2] || 'https://viewer-source.github.io/#test-glycolysis-sbgn';
(async function () {
  var b = await engine.launch(), bad = 0, errs = [];
  var ok = function (what, v, more) { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + what + (more && !v ? '  ' + more : '')); };
  var page = await (await b.newContext({ viewport: { width: 1400, height: 900 } })).newPage();
  page.on('pageerror', function (e) { if (!NOISE.test(e.message)) errs.push(e.message); });
  var load = async function () {
    await page.goto(URL0, { waitUntil: 'load' });
    await page.waitForFunction(function () { var i = document.getElementById('m2-img'); return i && i.style.width && document.getElementById('m2-title').textContent; }, null, { timeout: 30000 });
    await page.waitForTimeout(1500);
  };
  await load();
  var where = function () { return page.evaluate(function () { return document.getElementById('m2-text').closest('#m2-textwin') ? 'window' : document.getElementById('m2-text').closest('.m2-main') ? 'below' : 'lost'; }); };
  var iShown = function () { return page.$eval('#m2-rail .m2-ri[data-win="text"]', function (e) { return !!e.offsetParent; }); };
  var openSet = async function () { if (!(await page.$eval('#m2-set-mtext', function (s) { return !!s.offsetParent; }))) { await page.click('#m2-rail .m2-ri[data-win="set"]'); await page.waitForTimeout(300); } };
  var winOpen = function () { return page.$eval('#m2-textwin', function (e) { return e.classList.contains('m2-open') && e.offsetWidth > 0; }); };
  ok('the default: the text under the map', (await where()) === 'below');
  ok('the default: no (i) among the icons', !(await iShown()));
  await openSet();
  ok('Settings shows Map text, Under the map', (await page.$eval('#m2-set-mtext', function (s) { return s.offsetParent ? s.value : 'hidden'; })) === 'below');
  await page.selectOption('#m2-set-mtext', 'window'); await page.waitForTimeout(400);
  ok('In a window: the text moved into the window', (await where()) === 'window');
  ok('In a window: the (i) shows among the icons', await iShown());
  ok('In a window: the window stays shut until asked', !(await winOpen()));
  await page.click('#m2-rail .m2-ri[data-win="text"]'); await page.waitForTimeout(300);
  ok('the (i) opens the window', await winOpen());
  var t = await page.evaluate(function () { return [document.getElementById('m2-title').textContent, document.querySelector('#m2-textwin').getBoundingClientRect().width, document.querySelector('#m2-textwin .m2-tw-box').getBoundingClientRect().width]; });
  ok('the window holds the map\'s name', t[0].length > 0, t[0]);
  ok('the window is wide (860 px at the page\'s size)', Math.abs(t[2] - 860 * (await page.evaluate(function () { return parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--zoom')) || 1; }))) < 4 || (t[2] >= 700 && t[2] <= 870), String(t[2]));
  await page.keyboard.press('Escape'); await page.waitForTimeout(200);
  ok('Esc closes it', !(await winOpen()));
  await page.click('#m2-rail .m2-ri[data-win="text"]'); await page.waitForTimeout(200);
  await page.mouse.click(20, 880); await page.waitForTimeout(200);
  ok('a click outside closes it', !(await winOpen()));
  await page.click('#m2-rail .m2-ri[data-win="text"]'); await page.waitForTimeout(200);
  await page.click('#m2-tw-close'); await page.waitForTimeout(200);
  ok('the cross closes it', !(await winOpen()));
  var title0 = await page.$eval('#m2-title', function (e) { return e.textContent; });
  await page.click('#m2-rail .m2-ri[data-win="list"]').catch(function () {}); await page.waitForTimeout(300);
  await page.evaluate(function () { var items = [].slice.call(document.querySelectorAll('.m2-item')); var o = items.filter(function (x) { return !x.classList.contains('m2-on') && x.offsetParent; })[0]; o && o.click(); });
  await page.waitForFunction(function (t0) { return document.getElementById('m2-title').textContent !== t0; }, title0, { timeout: 30000 }).catch(function () {});
  ok('another map: the window\'s text follows it', (await page.$eval('#m2-title', function (e) { return e.textContent; })) !== title0 && (await where()) === 'window');
  await load();
  ok('kept on reloading: the text in the window, the (i) shown', (await where()) === 'window' && (await iShown()));
  await openSet();
  ok('Settings shows In a window after reloading', (await page.$eval('#m2-set-mtext', function (s) { return s.value; })) === 'window');
  await page.selectOption('#m2-set-mtext', 'below'); await page.waitForTimeout(400);
  ok('Under the map again: the text under the map, no (i)', (await where()) === 'below' && !(await iShown()));
  var order = await page.evaluate(function () { var d = document.getElementById('m2-downloads'); return [d.nextElementSibling.id, d.nextElementSibling.nextElementSibling.id, d.nextElementSibling.nextElementSibling.nextElementSibling.id].join(','); });
  ok('the name, ID and text back in their order after the downloads', order === 'm2-title,m2-mapid,m2-text', order);
  await page.mouse.click(700, 400); await page.keyboard.press(process.platform === 'darwin' ? 'Meta+z' : 'Control+z'); await page.waitForTimeout(400);
  ok('Cmd+Z undoes the choice: back in the window', (await where()) === 'window', await where());
  await page.selectOption('#m2-set-mtext', 'below').catch(function () {});
  await page.evaluate(function () { try { localStorage.removeItem('atlas-map-text'); } catch (e) {} });
  ok('no page errors', errs.length === 0, errs.join(' | '));
  await b.close();
  console.log(bad ? bad + ' wrong' : 'all ok'); process.exit(bad ? 1 : 0);
})().catch(function (e) { console.error(e); process.exit(2); });
