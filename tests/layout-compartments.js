// A compartment's name place and its order change only the drawing, so they are offered at both editing levels (the
// layout level now only on a page with edit="layout" or an SBML map; Settings has no Layout only, so
// this runs at full level):
// 1. SBGN-ML: a right click inside a compartment gives Place name, its places in a list beside the menu (its own
//    greyed); one chosen moves the name (the text changes), Cmd+Z
//    takes it back
// 2. CellDesigner: the compartment's drawn name dragged by itself moves it (the text changes), Cmd+Z takes it back
//   node tests/layout-compartments.js [base address] [--local] --data=<clone of the data repository>
// --local: the working tree's editor and renderers routed in
require('./lib/side-left.js');   // written for the Edit window in the list's place (Left)
var { chromium } = require('playwright'), path = require('path'), OM = require('./lib/open-map.js');
var settle = require('./lib/settle.js');   // waits for the page's pending work, the fixed time its limit
require('./lib/show-hidden.js');   // the group Tests, left out of the demo's list, shown again for the test
var args = process.argv.slice(2), local = args.indexOf('--local') >= 0, here = path.join(__dirname, '..');
var base = args.filter(function (a) { return a.slice(0, 2) !== '--'; })[0] || 'https://viewer-source.github.io/';
(async function () {
  var b = await chromium.launch(), bad = 0, ed = local ? require('./editor-now.js')(here) : null;
  var ok = function (what, v, more) { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + what + (more ? '  ' + more : '')); };
  var fresh = async function () {
    var ctx = await b.newContext({ viewport: { width: 1400, height: 900 } }), page = await ctx.newPage();
    page.errs = []; page.setDefaultTimeout(60000);
    page.on('pageerror', function (e) { page.errs.push(e.message); });
    page.on('dialog', function (d) { d.dismiss().catch(function () {}); });
    if (local) await page.route(/\/editor\/editor\.js/, function (r) { r.fulfill({ contentType: 'application/javascript', body: ed }); });
    if (local) await page.route(/\/renderers\/(converter|yrender|layout)\/[^?]+\.(js|py)/, function (r) {   // the working tree's renderers and writers too
      var m = new URL(r.request().url()).pathname.match(/\/renderers\/(.+)$/), fp = path.join(here, 'renderers', m[1]);
      if (require('fs').existsSync(fp)) r.fulfill({ contentType: 'application/javascript', body: require('fs').readFileSync(fp, 'utf8') }); else r.continue();
    });
    return page;
  };
  var text = function (page) { return page.evaluate(function () { var n = window.m2EditNow && window.m2EditNow(); return n ? n.text : ''; }); };
  var edit = async function (page, ref) {
    var id = await OM.resolve(page, base, ref);
    await OM.byAddress(page, base, id);
    await page.waitForSelector('.m2-ri[data-win="edit"]', { state: 'attached' }); await settle(page, 1500);
    await page.click('.m2-ri[data-win="edit"]');
    await page.waitForFunction(function (id) { var x = window.m2EditNow && window.m2EditNow(); return !!(x && x.id === id) && !!document.querySelector('.m2-editing'); }, id).catch(function () {});
    await settle(page, 2500);
  };
  var menu = function (page) { return page.$$eval('.m2-cx:not(.m2-me-card) button', function (l) { return l.map(function (x) { return x.textContent.trim(); }); }).catch(function () { return []; }); };
  var nameBox = function (page, re) { return page.evaluate(function (src) {
    var re = new RegExp(src), v = document.getElementById('m2-view').getBoundingClientRect();
    var t = [].find.call(document.querySelectorAll('#m2-view svg text'), function (x) { var r = x.getBoundingClientRect(); return re.test(x.textContent) && r.width > 0 && r.left > v.left + 20 && r.right < v.right - 20 && r.top > v.top + 60 && r.bottom < v.bottom - 20; });
    if (!t) return null; var r = t.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2, r.width, r.height];
  }, re.source); };

  // 1. SBGN-ML
  var page = await fresh();
  await edit(page, 'colour-glycogen-muscle-sbgn');
  var nb = await nameBox(page, /CYTOPLASM|EXTRACELLULAR/i), its = [], at = null;
  if (nb) for (var dy of [nb[3] + 6, nb[3] + 14, -nb[3] - 6]) for (var dx of [0, -nb[2], nb[2]]) {
    if (its.some(function (t) { return /^Place name/.test(t); })) break;
    if (await page.$('.m2-cx')) { await page.keyboard.press('Escape'); await settle(page, 100); }
    await page.mouse.click(nb[0] + dx, nb[1] + dy, { button: 'right' }); await settle(page, 400);
    its = await menu(page); at = [nb[0] + dx, nb[1] + dy];
  }
  var place = its.some(function (t) { return /^Place name/.test(t); });
  ok('1. SBGN-ML: Place name inside a compartment', place, JSON.stringify(its));
  ok('1. ... no place listed in the menu itself', !its.some(function (t) { return /^(Name at|Top |Bottom |Middle |Centre$)/.test(t); }), JSON.stringify(its));
  if (place) {
    var t0 = await text(page);
    await page.click('.m2-cx button:has-text("Place name")'); await settle(page, 500);
    var list = await page.$$eval('.m2-ci button', function (l) { return l.map(function (x) { return [x.textContent.trim(), x.disabled]; }); }).catch(function () { return []; });
    ok('1. ... its places beside the menu, the one it is in greyed', list.length >= 2 && list.filter(function (q) { return q[1]; }).length === 1, JSON.stringify(list));
    var to = list.filter(function (q) { return !q[1]; })[0];
    if (to) await page.click('.m2-ci button:has-text("' + to[0] + '")'); await settle(page, 1500);
    var t1 = await text(page);
    ok('1. ... ' + (to ? to[0] : 'a place') + ' changes the file', t1 !== t0);
    await page.keyboard.press('ControlOrMeta+z'); await settle(page, 1500);
    ok('1. ... Cmd+Z takes it back', (await text(page)) === t0);
  }
  ok('1. no script error', !page.errs.length, page.errs.slice(0, 3).join(' | '));
  await page.context().close();

  // 2. CellDesigner
  page = await fresh();
  await edit(page, 'asthmamap-mast-cell-celldesigner');
  var cb = await nameBox(page, /^(NUCLEUS|MAST CELL|ENDOPLASMIC RETICULUM)$/);
  ok('2. a compartment\'s drawn name on the CellDesigner map', !!cb);
  if (cb) {
    var c0 = await text(page);
    await page.mouse.click(cb[0], cb[1]); await settle(page, 600);   // the compartment selected first (a drag on the name of one not selected moves the map)
    await page.mouse.move(cb[0], cb[1]); await page.mouse.down();
    for (var s = 1; s <= 10; s++) { await page.mouse.move(cb[0] + s * 40, cb[1] + s * 25); await settle(page, 30); }
    await page.mouse.up(); await settle(page, 1500);
    var c1 = await text(page);
    var l0 = c0.split(/(?=<)/), l1 = c1.split(/(?=<)/), diff = l1.filter(function (l, i) { return l !== l0[i]; });
    ok('2. CellDesigner: the name dragged by itself moves the name only', c1 !== c0 && l0.length === l1.length && diff.every(function (l) { return /namePoint/.test(l); }), diff.slice(0, 3).join(' ').slice(0, 300));
    await page.keyboard.press('ControlOrMeta+z'); await settle(page, 1500);
    ok('2. ... Cmd+Z takes it back', (await text(page)) === c0);
  }
  ok('2. no script error', !page.errs.length, page.errs.slice(0, 3).join(' | '));
  await b.close();
  console.log(bad ? bad + ' WRONG' : 'all ok');
  process.exit(bad ? 1 : 0);
})();
