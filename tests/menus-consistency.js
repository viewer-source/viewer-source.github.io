// Right-click menus offer what can be done there (found by a functional consistency review), no token:
// 1. the list: Download as MINERVA zip on a group only when every map in it is CellDesigner (Tests, mixed: none;
//    CellDesigner: offered); on several maps selected the same (a mixed selection: none)
// 3. a CellDesigner map: Download as MINERVA zip in the map's own menu (view mode, empty space), the list's one-map menu
//    (once) and the Downloads window, which downloads a zip; an SBGN-ML map the same, with COMBINE archive (an .omex)
//    and, a map added from a file, SVG in the download row whenever its menu has Download SVG, which downloads an .svg
// 2. edit mode, SBGN-ML: a unit of information whose outer half lies over a compartment gives its own menu, not the
//    compartment's Place name (which moves the compartment's name)
//   node tests/menus-consistency.js [base address] [--local] --data=<clone of the data repository>
// --local: the working tree's editor and the page's changes since HEAD (or REV, the commit live now) routed in
require('./lib/side-left.js');   // written for the Edit window in the list's place (Left)
var { chromium } = require('playwright'), path = require('path'), cp = require('child_process'), OM = require('./lib/open-map.js');
var settle = require('./lib/settle.js');   // waits for the page's pending work, the fixed time its limit
require('./lib/show-hidden.js');   // the group Tests, left out of the demo's list, shown again for the test
var args = process.argv.slice(2), local = args.indexOf('--local') >= 0, here = path.join(__dirname, '..');
var base = args.filter(function (a) { return a.slice(0, 2) !== '--'; })[0] || 'https://viewer-source.github.io/';
function pageHunks() {   // [old, new] pieces of the page's include changed since HEAD
  var d = cp.execFileSync('git', ['diff', '-U2', process.env.REV || 'HEAD', '--', '_includes/atlas-app.html'], { cwd: here, maxBuffer: 1 << 26 }).toString(), out = [];
  d.split(/\n(?=@@ )/).slice(1).forEach(function (h) {
    var o = [], n = [];
    h.split('\n').slice(1).forEach(function (l) { if (l[0] === ' ') { o.push(l.slice(1)); n.push(l.slice(1)); } else if (l[0] === '-') o.push(l.slice(1)); else if (l[0] === '+') n.push(l.slice(1)); });
    out.push([o.join('\n'), n.join('\n')]);
  });
  return out;
}
(async function () {
  var b = await chromium.launch(), bad = 0, hunks = local ? pageHunks() : [];
  var ok = function (what, v, more) { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + what + (more ? '  ' + more : '')); };
  var ed = local ? require('./editor-now.js')(here) : null;
  var fresh = async function (level) {
    var ctx = await b.newContext({ viewport: { width: 1400, height: 900 }, acceptDownloads: true }), page = await ctx.newPage();
    page.errs = []; page.setDefaultTimeout(60000);
    page.on('pageerror', function (e) { page.errs.push(e.message); });
    page.on('dialog', function (d) { d.dismiss().catch(function () {}); });
    if (level) await page.addInitScript(function (l) { try { localStorage.setItem('atlas-edit-level', l); } catch (e) {} }, level);
    if (local) await page.route(/\/editor\/editor\.js/, function (r) { r.fulfill({ contentType: 'application/javascript', body: ed }); });
    if (hunks.length) await page.route(function (u) { return u.href.split('#')[0].split('?')[0] === base.split('#')[0]; }, async function (r) {
      var res = await r.fetch(), t = await res.text(), miss = 0, nm = (t.match(/document\.title = m\.title \+ ' – ([^']*)'/) || [])[1];
      hunks.forEach(function (h) { if (nm != null) h = h.map(function (x) { return x.split('{{ include.name }}').join(nm); });   // as the site's build fills it
        if (t.indexOf(h[0]) < 0) miss++; else t = t.replace(h[0], function () { return h[1]; }); });
      if (miss) console.log('WRONG the page\'s changes did not apply (' + miss + ' of ' + hunks.length + ')');
      r.fulfill({ response: res, body: t, headers: Object.assign({}, res.headers(), { 'content-type': 'text/html; charset=utf-8' }) });
    });
    return page;
  };
  var menu = function (page) { return require('./lib/menu-read.js').items(page, '.m2-cx:not(.m2-me-card) button').catch(function () { return []; }); };   // the Download submenu by its formats' whole names
  var rclick = async function (page, x, y) { if (await page.$('.m2-cx')) { await page.keyboard.press('Escape'); await settle(page, 100); } await page.mouse.click(x, y, { button: 'right' }); await settle(page, 400); return menu(page); };
  var rclickEl = async function (page, sel) { var e = await page.$(sel); if (!e) return null; await e.scrollIntoViewIfNeeded(); var r = await e.boundingBox(); return rclick(page, r.x + Math.min(30, r.width / 2), r.y + r.height / 2); };
  var zip = function (m) { return (m || []).some(function (t) { return /MINERVA zip/.test(t); }); };

  // 1. the list
  var page = await fresh();
  await OM.byAddress(page, base, 'test-glycolysis-celldesigner'); await settle(page, 3000);
  var mt = await rclickEl(page, '#m2-list .m2-group[data-group="Tests"]');
  ok('1. group Tests (mixed formats): no MINERVA zip', mt && !zip(mt), JSON.stringify(mt));
  var mc = await rclickEl(page, '#m2-list .m2-group[data-group="CellDesigner"]');
  if (mc) ok('1. group CellDesigner: MINERVA zip offered', zip(mc), JSON.stringify(mc));
  await page.keyboard.press('Escape');
  var rows = await page.$$eval('#m2-list .m2-map[data-group="Tests"]', function (l) { return l.map(function (x) { return [x.dataset.stem, (x.querySelector('.m2-fx') || {}).textContent || '']; }); });
  var cd = rows.filter(function (r) { return /xml/.test(r[1]); })[0], gm = rows.filter(function (r) { return /graphml/.test(r[1]); })[0];
  if (cd && gm) {
    var mod = process.platform === 'darwin' ? 'Meta' : 'Control';
    await page.click('#m2-list .m2-map[data-key~="' + cd[0] + '"]'); await settle(page, 1500);
    await page.keyboard.down(mod); await page.click('#m2-list .m2-map[data-key~="' + gm[0] + '"]'); await page.keyboard.up(mod); await settle(page, 500);
    var ms = await rclickEl(page, '#m2-list .m2-map[data-key~="' + gm[0] + '"]');
    ok('1. a CellDesigner and a GraphML map selected: no MINERVA zip', ms && !zip(ms), JSON.stringify(ms));
    await page.keyboard.press('Escape');
  } else ok('1. a CellDesigner and a GraphML map in Tests', false);
  ok('1. no script error', !page.errs.length, page.errs.slice(0, 3).join(' | '));
  await page.context().close();

  // 3. one CellDesigner map's MINERVA zip everywhere its downloads are
  page = await fresh();
  await OM.byAddress(page, base, 'test-glycolysis-celldesigner'); await settle(page, 4000);
  var count = function (m) { return (m || []).filter(function (t) { return /MINERVA zip/.test(t); }).length; };
  var vr = await page.$eval('#m2-view', function (v) { var r = v.getBoundingClientRect(); return [r.left + 40, r.bottom - 60]; });
  var mm = await rclick(page, vr[0], vr[1]);
  ok('3. CellDesigner, the map\'s menu: Download as MINERVA zip', count(mm) === 1, JSON.stringify(mm));
  await page.keyboard.press('Escape');
  var ml = await rclickEl(page, '#m2-list .m2-map[data-key~="test-glycolysis-celldesigner"]');
  ok('3. the list\'s one-map menu: it once', count(ml) === 1, JSON.stringify(ml));
  await page.keyboard.press('Escape');
  var dz = await page.$$eval('#m2-downloads a, #m2-dlwin a', function (l) { return l.filter(function (a) { return /MINERVA zip/.test(a.textContent); }).length; });
  ok('3. the download row and the Downloads window: MINERVA zip', dz >= 1, String(dz));
  var dls = []; page.on('download', function (d) { dls.push(d.suggestedFilename()); });
  await page.evaluate(function () { document.querySelector('#m2-downloads a[data-zip]').click(); });
  for (var w = 0; w < 60 && !dls.length; w++) await settle(page, 1000);
  await settle(page, 3000);
  ok('3. ... which downloads a zip, and nothing else', dls.length === 1 && /\.zip$/.test(dls[0]), JSON.stringify(dls));
  await OM.byAddress(page, base, await OM.resolve(page, base, 'testing-glycolysis-sbgn')); await settle(page, 3000);
  var ms2 = await rclick(page, vr[0], vr[1]); await page.keyboard.press('Escape');
  var dz2 = await page.$$eval('#m2-downloads a, #m2-dlwin a', function (l) { return l.filter(function (a) { return /MINERVA zip/.test(a.textContent); }).length; });
  var co = function (m) { return (m || []).filter(function (t) { return /COMBINE archive/.test(t); }).length; };
  ok('3. SBGN-ML (since the COMBINE archive): MINERVA zip and COMBINE archive once each in the map\'s menu, in the downloads', count(ms2) === 1 && co(ms2) === 1 && dz2 >= 1, JSON.stringify(ms2) + ' ' + dz2);
  dls = [];
  await page.evaluate(function () { document.querySelector('#m2-downloads a[data-zip="omex"]').click(); });
  for (var w2 = 0; w2 < 60 && !dls.length; w2++) await settle(page, 1000);
  ok('3. ... the row\'s COMBINE archive downloads an .omex', dls.length === 1 && /\.omex$/.test(dls[0]), JSON.stringify(dls));
  var rowL = await page.$$eval('#m2-downloads > a', function (l) { return l.map(function (a) { return a.textContent.trim(); }); });
  ok('3. a map added from a file: SVG in the download row, as Download SVG in its menu', ms2.some(function (x) { return /^Download SVG/.test(x); }) && rowL.indexOf('SVG') >= 0, JSON.stringify(rowL) + ' ' + JSON.stringify(ms2));
  dls = [];
  if (rowL.indexOf('SVG') >= 0) await page.evaluate(function () { [].filter.call(document.querySelectorAll('#m2-downloads > a'), function (a) { return a.textContent.trim() === 'SVG'; })[0].click(); });
  for (var w3 = 0; w3 < 20 && !dls.length; w3++) await settle(page, 500);
  ok('3. ... the row\'s SVG downloads an .svg', dls.length === 1 && /\.svg$/.test(dls[0]), JSON.stringify(dls));
  ok('3. no script error', !page.errs.length, page.errs.slice(0, 3).join(' | '));
  await page.context().close();

  // 2. a unit of information over a compartment
  page = await fresh('full');
  await page.goto(base, { waitUntil: 'load' });
  await OM.byAddress(page, base, 'test-srebp-sbgn');
  await page.waitForSelector('.m2-ri[data-win="edit"]', { state: 'attached' }); await settle(page, 1500);
  await page.click('.m2-ri[data-win="edit"]'); await settle(page, 3500);
  var P = [917, 606];   // the outer half of the unit "processed form" on SREBP2, over Golgi, as the map opens at 1400 x 900
  if (!P) ok('2. a unit "processed form" on the map', false);
  else {
    var mu = await rclick(page, P[0], P[1]);
    ok('2. right click on the unit: no compartment Place name', !mu.some(function (t) { return /^(Name at|Place name)/.test(t); }), JSON.stringify(mu));
    ok('2. ... its own Delete there', mu.some(function (t) { return /^Delete/.test(t); }), JSON.stringify(mu));
  }
  ok('2. no script error', !page.errs.length, page.errs.slice(0, 3).join(' | '));
  await b.close();
  console.log(bad ? bad + ' WRONG' : 'all ok');
  process.exit(bad ? 1 : 0);
})();
