// Right-click menus offer what can be done there (found by a functional consistency review), no token:
// 1. the list: Download as MINERVA zip on a group only when every map in it is CellDesigner (Tests, mixed: none;
//    CellDesigner: offered); on several maps selected the same (a mixed selection: none)
// 2. edit mode, SBGN-ML: a unit of information whose outer half lies over a compartment gives its own menu, not the
//    compartment's Name at ... (which moved the compartment's name)
//   node tests/menus-consistency.js [base address] [--local] --data=<clone of the data repository>
// --local: the working tree's editor routed in
var { chromium } = require('playwright'), path = require('path'), OM = require('./lib/open-map.js');
var args = process.argv.slice(2), local = args.indexOf('--local') >= 0, here = path.join(__dirname, '..');
var base = args.filter(function (a) { return a.slice(0, 2) !== '--'; })[0] || 'https://viewer-source.github.io/';
(async function () {
  var b = await chromium.launch(), bad = 0;
  var ok = function (what, v, more) { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + what + (more ? '  ' + more : '')); };
  var ed = local ? require('./editor-now.js')(here) : null;
  var fresh = async function (level) {
    var ctx = await b.newContext({ viewport: { width: 1400, height: 900 } }), page = await ctx.newPage();
    page.errs = []; page.setDefaultTimeout(60000);
    page.on('pageerror', function (e) { page.errs.push(e.message); });
    page.on('dialog', function (d) { d.dismiss().catch(function () {}); });
    if (level) await page.addInitScript(function (l) { try { localStorage.setItem('atlas-edit-level', l); } catch (e) {} }, level);
    if (local) await page.route(/\/editor\/editor\.js/, function (r) { r.fulfill({ contentType: 'application/javascript', body: ed }); });
    return page;
  };
  var menu = function (page) { return page.$$eval('.m2-cx:not(.m2-me-card) button', function (l) { return l.map(function (x) { return x.textContent.trim(); }); }).catch(function () { return []; }); };
  var rclick = async function (page, x, y) { if (await page.$('.m2-cx')) { await page.keyboard.press('Escape'); await page.waitForTimeout(100); } await page.mouse.click(x, y, { button: 'right' }); await page.waitForTimeout(400); return menu(page); };
  var rclickEl = async function (page, sel) { var e = await page.$(sel); if (!e) return null; await e.scrollIntoViewIfNeeded(); var r = await e.boundingBox(); return rclick(page, r.x + Math.min(30, r.width / 2), r.y + r.height / 2); };
  var zip = function (m) { return (m || []).some(function (t) { return /MINERVA zip/.test(t); }); };

  // 1. the list
  var page = await fresh();
  await OM.byAddress(page, base, 'test-glycolysis-celldesigner'); await page.waitForTimeout(3000);
  var mt = await rclickEl(page, '#m2-list .m2-group[data-group="Tests"]');
  ok('1. group Tests (mixed formats): no MINERVA zip', mt && !zip(mt), JSON.stringify(mt));
  var mc = await rclickEl(page, '#m2-list .m2-group[data-group="CellDesigner"]');
  if (mc) ok('1. group CellDesigner: MINERVA zip offered', zip(mc), JSON.stringify(mc));
  await page.keyboard.press('Escape');
  var rows = await page.$$eval('#m2-list .m2-map[data-group="Tests"]', function (l) { return l.map(function (x) { return [x.dataset.id, (x.querySelector('.m2-fx') || {}).textContent || '']; }); });
  var cd = rows.filter(function (r) { return /xml/.test(r[1]); })[0], gm = rows.filter(function (r) { return /graphml/.test(r[1]); })[0];
  if (cd && gm) {
    var mod = process.platform === 'darwin' ? 'Meta' : 'Control';
    await page.click('#m2-list .m2-map[data-id="' + cd[0] + '"]'); await page.waitForTimeout(1500);
    await page.keyboard.down(mod); await page.click('#m2-list .m2-map[data-id="' + gm[0] + '"]'); await page.keyboard.up(mod); await page.waitForTimeout(500);
    var ms = await rclickEl(page, '#m2-list .m2-map[data-id="' + gm[0] + '"]');
    ok('1. a CellDesigner and a GraphML map selected: no MINERVA zip', ms && !zip(ms), JSON.stringify(ms));
    await page.keyboard.press('Escape');
  } else ok('1. a CellDesigner and a GraphML map in Tests', false);
  ok('1. no script error', !page.errs.length, page.errs.slice(0, 3).join(' | '));
  await page.context().close();

  // 2. a unit of information over a compartment
  page = await fresh('full');
  await page.goto(base, { waitUntil: 'load' });
  await OM.byAddress(page, base, 'test-srebp-sbgn');
  await page.waitForSelector('.m2-ri[data-win="edit"]', { state: 'attached' }); await page.waitForTimeout(1500);
  await page.click('.m2-ri[data-win="edit"]'); await page.waitForTimeout(3500);
  var P = [917, 606];   // the outer half of the unit "processed form" on SREBP2, over Golgi, as the map opens at 1400 x 900
  if (!P) ok('2. a unit "processed form" on the map', false);
  else {
    var mu = await rclick(page, P[0], P[1]);
    ok('2. right click on the unit: no compartment Name at ...', !mu.some(function (t) { return /^Name at/.test(t); }), JSON.stringify(mu));
    ok('2. ... its own Delete there', mu.some(function (t) { return /^Delete/.test(t); }), JSON.stringify(mu));
  }
  ok('2. no script error', !page.errs.length, page.errs.slice(0, 3).join(' | '));
  await b.close();
  console.log(bad ? bad + ' WRONG' : 'all ok');
  process.exit(bad ? 1 : 0);
})();
