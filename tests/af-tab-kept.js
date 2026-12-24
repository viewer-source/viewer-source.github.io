// An Activity Flow map is drawn in the SBGN AF view whichever palette tab is chosen, opens on the AF tab after the PD
// tab was clicked on it before in this browser, and view mode after a reload draws it as view mode draws the file (the
// copy kept in this browser drawn so, never the editor's plain drawing). Full editing, no token (the move kept as a
// draft in this browser).
//   node tests/af-tab-kept.js [base address] [--local] [AF map id]
var path = require('path'), { chromium } = require('playwright'), editorNow = require('./editor-now.js'), OM = require('./lib/open-map.js');
var settle = require('./lib/settle.js');   // waits for the page's pending work, the fixed time its limit
var args = process.argv.slice(2), local = args.indexOf('--local') >= 0; args = args.filter(function (a) { return a.slice(0, 2) !== '--'; });
var base = args[0] || 'https://viewer-source.github.io/', id = args[1] || 'egfr-signalling-lines-2', here = path.join(__dirname, '..');
(async function () {
  var b = await chromium.launch(), bad = 0, errs = [];
  var ok = function (what, v, more) { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + what + (more ? '  ' + more : '')); };
  var ctx = await b.newContext({ viewport: { width: 1400, height: 900 } }), page = await ctx.newPage();
  page.on('pageerror', function (e) { errs.push(e.message); });
  if (local) { var ed = editorNow(here); await page.route(/\/editor\/editor\.js/, function (r) { r.fulfill({ contentType: 'application/javascript', body: ed }); }); }
  await page.goto(base, { waitUntil: 'load' });
  await page.evaluate(function () { localStorage.clear(); localStorage.setItem('atlas-edit-level', 'full'); });
  var s = await OM.byAddress(page, base, id);
  var acts = function () {   // the activities in SBGN's look in the picture on screen (inline, or an image's SVG read again)
    return page.evaluate(async function () {
      var im = document.querySelector('#m2-img'); if (!im) return -1;
      if (im.tagName.toLowerCase() !== 'img') return im.querySelectorAll('[data-act]').length;
      return ((await (await fetch(im.currentSrc || im.src)).text()).match(/ data-act=/g) || []).length;
    });
  };
  var tab = function () { return page.evaluate(function () { var x = document.querySelector('#m2-editwin button[data-lang][aria-selected="true"]'); return x && x.dataset.lang; }); };
  var edit = async function () {
    await page.click('.m2-ri[data-win="edit"]');
    await page.waitForFunction(function (id) { var n = window.m2EditNow && window.m2EditNow(); return !!(n && n.id === id); }, s.id, { timeout: 60000 }); await settle(page, 2000);
  };
  var leave = async function () {
    await page.click('.m2-ri[data-win="edit"]');
    await page.waitForFunction(function () { return !(window.m2EditNow && window.m2EditNow()); }, null, { timeout: 30000 }); await settle(page, 2500);
  };
  await settle(page, 2500);
  var a0 = await acts(); ok('view mode: the activities in SBGN\'s look', a0 > 0, a0);
  await edit();
  ok('editing opens on the AF tab', (await tab()) === 'af', await tab());
  ok('editing: drawn in the SBGN AF view', (await acts()) === a0, await acts());
  await page.click('#m2-editwin button[data-lang="pd"]'); await settle(page, 1500);
  ok('PD tab: still drawn in the SBGN AF view', (await acts()) === a0, await acts());
  var c = await page.$$eval('#m2-img [data-n]', function (l) { for (var g of l) { var r = g.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2; if (r.width > 20 && r.width < 200 && r.left > 350 && r.top > 120 && r.right < 1050 && r.bottom < 850 && (document.elementFromPoint(x, y) || {}).id === 'm2-view') return [x, y]; } return null; });
  if (c) { await page.mouse.click(c[0], c[1]); await settle(page, 400); await page.keyboard.press('Shift+ArrowRight'); await settle(page, 2500); }
  ok('a node moved with the PD tab on', !!c);
  await leave();
  ok('view mode after leaving: SBGN\'s look', (await acts()) === a0, await acts());
  await page.reload({ waitUntil: 'load' }); await settle(page, 6000);
  ok('view mode after a reload (the copy kept in this browser): SBGN\'s look', (await acts()) === a0, await acts());
  await edit();
  ok('editing again after the reload: the AF tab, the PD click not carried over', (await tab()) === 'af', await tab());
  ok('no page errors', !errs.length, errs.slice(0, 3).join(' | '));
  await b.close();
  console.log(bad ? bad + ' WRONG' : 'all ok');
  process.exit(bad ? 1 : 0);
})();
