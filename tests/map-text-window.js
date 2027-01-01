// Map description: the floating panel is the default and the only choice Settings shows (its row hidden); the code for the
// text below the map is kept and reached here by the hidden select. Floating panel moves the name, ID and text into a window
// over the map, opened by the (i), closed by Esc, the cross or a press outside it; it stays open while a map is chosen in the
// list, its text following; the list and the right panel dragged leave its place and width; the choice is kept on reloading,
// undone by Cmd+Z, and back to Below the map puts the name, ID and text after the downloads again.
//   node tests/map-text-window.js [page address]
var mapAddr = require('./lib/map-id.js');
var settle = require('./lib/settle.js');   // waits for the page's pending work, the fixed time its limit
require('./lib/side-left.js');
var engine = require('playwright')[process.env.BROWSER || 'chromium'];
var NOISE = require('./lib/noise.js');
var URL0 = process.argv[2] || 'https://viewer-source.github.io/#test-glycolysis-sbgn';
(async function () {
  var textW = 0, b = await engine.launch(), bad = 0, errs = [];
  var ok = function (what, v, more) { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + what + (more && !v ? '  ' + more : '')); };
  var page = await (await b.newContext({ viewport: { width: 1400, height: 900 } })).newPage();
  page.on('pageerror', function (e) { if (!NOISE.test(e.message)) errs.push(e.message); });
  var load = async function () {
    if (page.url() === 'about:blank') await page.goto(await mapAddr.url(URL0), { waitUntil: 'load' }); else await page.reload({ waitUntil: 'load' });   // a goto to the same address with a hash does not load the page again
    await page.waitForFunction(function () { var i = document.getElementById('m2-img'); return i && i.style.width && document.getElementById('m2-title').textContent; }, null, { timeout: 30000 });
    await settle(page, 1500);
  };
  await load();
  var where = function () { return page.evaluate(function () { return document.getElementById('m2-text').closest('#m2-textwin') ? 'window' : document.getElementById('m2-text').closest('.m2-main') ? 'below' : 'lost'; }); };
  var iShown = function () { return page.$eval('#m2-rail .m2-ri[data-win="text"]', function (e) { return !!e.offsetParent; }); };
  var openSet = async function () { if (!(await page.$eval('#m2-setwin', function (x) { return !!x.offsetParent; }))) { await page.click('#m2-rail .m2-ri[data-win="set"]'); await settle(page, 300); } };
  var winOpen = function () { return page.$eval('#m2-textwin', function (e) { return e.classList.contains('m2-open') && e.offsetWidth > 0; }); };
  ok('the default: the text in the floating panel', (await where()) === 'window');
  ok('the default: the (i) among the icons', await iShown());
  await openSet();
  ok('Settings shows no Map description row', await page.$eval('#m2-set-mtext', function (s) { return !s.offsetParent; }));
  await page.$eval('#m2-set-mtext', function (s, v) { s.value = v; s.dispatchEvent(new Event('change')); }, 'below'); await settle(page, 400);
  ok('kept code, Below the map: the text under the map, no (i)', (await where()) === 'below' && !(await iShown()));
  await page.$eval('#m2-set-mtext', function (s, v) { s.value = v; s.dispatchEvent(new Event('change')); }, 'window'); await settle(page, 400);
  ok('Floating panel: the text moved into the window', (await where()) === 'window');
  ok('Floating panel: the (i) shows among the icons', await iShown());
  ok('Floating panel: the window stays shut until asked', !(await winOpen()));
  await page.click('#m2-rail .m2-ri[data-win="text"]'); await settle(page, 300);
  ok('the (i) opens the window', await winOpen());
  var t = await page.evaluate(function () { return [document.getElementById('m2-title').textContent, document.querySelector('#m2-textwin').getBoundingClientRect().width, document.querySelector('#m2-textwin .m2-tw-box').getBoundingClientRect().width]; });
  ok('the window holds the map\'s name', t[0].length > 0, t[0]);
  var g = await page.evaluate(function () {
    var v = document.getElementById('m2-view').getBoundingClientRect(), w = document.getElementById('m2-textwin').getBoundingClientRect(), x = document.getElementById('m2-text'), cs = getComputedStyle(x), xw = x.getBoundingClientRect().width * (x.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight)) / x.clientWidth;
    return { vl: v.left, vr: v.right, vt: v.top, vb: v.bottom, wl: w.left, wr: w.right, wt: w.top, wb: w.bottom, tw: xw, bg: getComputedStyle(document.getElementById('m2-textwin')).backgroundColor, box: getComputedStyle(document.querySelector('#m2-textwin .m2-tw-box')).backgroundColor, view: getComputedStyle(document.getElementById('m2-view')).backgroundColor };
  });
  ok('the window a dialog over the page: 16 px under the browser window\'s top, over the top bar, and 12 px above its bottom', Math.abs(g.wt - 16) < 2 && Math.abs(g.wb - (900 - 12)) < 2 && g.wt < g.vt, JSON.stringify(g));
  ok('the window in the map window\'s colour', g.box === g.view, JSON.stringify(g));
  ok('the window inside the browser window, starting at the left column\'s right edge (the map window\'s left side here)', Math.abs(g.wl - g.vl) < 1 && g.wr <= 1400 - 7, JSON.stringify(g));
  ok('the icons stay free of it', await page.evaluate(function () { var w = document.getElementById('m2-textwin').getBoundingClientRect().left; return [].every.call(document.querySelectorAll('#m2-rail .m2-ri'), function (b) { return !b.offsetParent || b.getBoundingClientRect().right <= w; }); }));
  ok('nothing greyed behind it', g.bg === 'rgba(0, 0, 0, 0)' || g.bg === 'transparent', g.bg);
  textW = g.tw;
  await page.keyboard.press('Escape'); await settle(page, 200);
  ok('Esc closes it', !(await winOpen()));
  await page.click('#m2-rail .m2-ri[data-win="text"]'); await settle(page, 200);
  await page.click('#m2-tw-close'); await settle(page, 200);
  ok('the cross closes it', !(await winOpen()));
  await page.click('#m2-rail .m2-ri[data-win="text"]'); await settle(page, 200);
  var out = await page.evaluate(function () { var r = document.getElementById('m2-rail').getBoundingClientRect(); return [r.left + r.width / 2, r.bottom + 40]; });
  await page.mouse.click(out[0], out[1]); await settle(page, 200);
  ok('a press on empty space outside closes it', !(await winOpen()), JSON.stringify(out));
  await page.click('#m2-rail .m2-ri[data-win="text"]'); await settle(page, 200);
  await page.click('#m2-rail .m2-ri[data-win="set"]'); await settle(page, 200);
  ok('a press on another icon closes it', !(await winOpen()));
  await page.click('#m2-rail .m2-ri[data-win="set"]').catch(function () {}); await settle(page, 200);
  await page.click('#m2-rail .m2-ri[data-win="text"]'); await settle(page, 200);
  await page.click('#m2-textwin .m2-tw-body'); await settle(page, 200);
  ok('a press inside it keeps it open', await winOpen());
  await page.click('#m2-rail .m2-ri[data-win="text"]'); await settle(page, 200);
  ok('its (i) still closes it', !(await winOpen()));
  var title0 = await page.$eval('#m2-title', function (e) { return e.textContent; });
  await page.click('#m2-rail .m2-ri[data-win="list"]').catch(function () {}); await settle(page, 300);
  await page.evaluate(function () { var items = [].slice.call(document.querySelectorAll('.m2-item')); var o = items.filter(function (x) { return !x.classList.contains('m2-on') && x.offsetParent; })[0]; o && o.click(); });
  await page.waitForFunction(function (t0) { return document.getElementById('m2-title').textContent !== t0; }, title0, { timeout: 30000 }).catch(function () {});
  if (!(await page.evaluate(function () { return [].some.call(document.querySelectorAll('.m2-item'), function (x) { return !!x.offsetParent; }); }))) { await page.click('#m2-rail .m2-ri[data-win="list"]').catch(function () {}); await settle(page, 300); }
  await page.click('#m2-rail .m2-ri[data-win="text"]'); await settle(page, 200);
  title0 = await page.$eval('#m2-title', function (e) { return e.textContent; });
  await page.evaluate(function () { var o = [].slice.call(document.querySelectorAll('.m2-item')).filter(function (x) { return !x.classList.contains('m2-on') && x.offsetParent; })[0]; o && o.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, button: 0 })); o && o.click(); });
  await page.waitForFunction(function (t0) { return document.getElementById('m2-title').textContent !== t0; }, title0, { timeout: 30000 }).catch(function () {});
  ok('a map chosen in the list with the window open: the window stays open', await winOpen());
  var twAt = function () { return page.evaluate(function () { var r = document.getElementById('m2-textwin').getBoundingClientRect(); return [Math.round(r.left), Math.round(r.width)]; }); };
  var tw0 = await twAt();
  await page.evaluate(function () { var g = document.querySelector('.m2'); g.style.setProperty('--m2-list-w', '420px'); g.style.setProperty('--m2-info-w', '360px'); window.dispatchEvent(new Event('resize')); }); await settle(page, 500);
  var tw1 = await twAt();
  ok('the list and the right panel dragged wider: the window keeps its place and width', Math.abs(tw0[0] - tw1[0]) <= 2 && Math.abs(tw0[1] - tw1[1]) <= 2, JSON.stringify([tw0, tw1]));
  await page.evaluate(function () { var g = document.querySelector('.m2'); g.style.removeProperty('--m2-list-w'); g.style.removeProperty('--m2-info-w'); window.dispatchEvent(new Event('resize')); }); await settle(page, 300);
  ok('another map: the window\'s text follows it', (await page.$eval('#m2-title', function (e) { return e.textContent; })) !== title0 && (await where()) === 'window');
  await load();
  ok('kept on reloading: the text in the window, the (i) shown', (await where()) === 'window' && (await iShown()));
  await openSet();
  ok('the choice reads Floating panel after reloading', (await page.$eval('#m2-set-mtext', function (s) { return s.value; })) === 'window');
  await page.$eval('#m2-set-mtext', function (s, v) { s.value = v; s.dispatchEvent(new Event('change')); }, 'below'); await settle(page, 400);
  ok('Below the map again: the text under the map, no (i)', (await where()) === 'below' && !(await iShown()));
  var order = await page.evaluate(function () { var d = document.getElementById('m2-downloads'); return [d.nextElementSibling.id, d.nextElementSibling.nextElementSibling.id, d.nextElementSibling.nextElementSibling.nextElementSibling.id].join(','); });
  var tw0 = await page.$eval('#m2-text', function (e) { var c = getComputedStyle(e); return e.getBoundingClientRect().width * (e.clientWidth - parseFloat(c.paddingLeft) - parseFloat(c.paddingRight)) / e.clientWidth; });
  ok('the text as wide in the window as under the map (inside its padding), less what the screen\'s edge takes', textW <= tw0 + 3 && textW >= tw0 - 60, tw0 + ' under, ' + textW + ' in the window');
  ok('the name, ID and text back in their order after the downloads', order === 'm2-title,m2-mapid,m2-text', order);
  await page.mouse.click(700, 400); await page.keyboard.press(process.platform === 'darwin' ? 'Meta+z' : 'Control+z'); await settle(page, 400);
  ok('Cmd+Z undoes the choice: back in the window', (await where()) === 'window', await where());
  await page.evaluate(function () { try { localStorage.removeItem('atlas-map-text'); } catch (e) {} });
  ok('no page errors', errs.length === 0, errs.join(' | '));
  await b.close();
  console.log(bad ? bad + ' wrong' : 'all ok'); process.exit(bad ? 1 : 0);
})().catch(function (e) { console.error(e); process.exit(2); });
