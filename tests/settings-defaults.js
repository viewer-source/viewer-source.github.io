// Settings' defaults said (book viewer/defaults-1, built in viewer/defaults-2): every Settings row's hover ends with its
// default ("Default: 12."), so a person sees what Reset to defaults brings back before pressing it; Drag selects an area
// carries no "(recommended)" and is unticked in a fresh browser. Read on the demo's SBGN-ML map (Glycolysis), the
// hidden rows (Map description, Source) and the edit-only rows read from their markup. No script error.
//   node tests/settings-defaults.js [base address] [viewer folder: its page's changes served in place of the site's]
var { chromium } = require('playwright');
var settle = require('./lib/settle.js'), OM = require('./lib/open-map.js'), hunks = require('./lib/page-hunks.js');
var argv = process.argv.slice(2).filter(function (a) { return !/^--/.test(a); });
var base = argv[0] || 'https://viewer-source.github.io/', local = argv[1], MAP = 'fncvwrqj';
var ROWS = [
  ['Map size', '.m2-set-sizerow', '100%'],
  ['Theme', 'label:has(#m2-set-theme)', 'White and blue'],
  ['Map description', 'label:has(#m2-set-mtext)', 'Floating panel'],
  ['Icons', '.m2-set-bar', 'Top'],
  ['Tools', '.m2-set-side', 'Right (Left in a window under 941 px wide)'],
  ['Source', '.m2-set-source', "Map's file"],
  ['File extensions', 'label:has(#m2-set-formats)', 'ticked'],
  ['Drag selects an area', 'label:has(#m2-set-grab)', 'unticked'],
  ['Environment', 'label.m2-set-env', 'Default'],
  ['Strict SBGN', 'label:has([data-w="sbgn"])', 'unticked'],
  ['CellDesigner compatible', 'label:has([data-w="cdc"])', 'unticked'],
  ['Process Description only', 'label:has([data-n="rn"])', 'unticked'],
  ['Association and dissociation', 'label:has([data-n="bind"])', 'unticked'],
  ['Clone markers', 'label:has([data-n="clone"])', 'unticked'],
  ['Sites shown', 'label:has([data-n="sitesShown"])', 'unticked'],
  ['Padding, Compartments', 'label:has(#m2-set-pad-comp)', '12'],
  ['Padding, Complexes', 'label:has(#m2-set-pad-cx)', 'Repack'],
  ['Menus', '#m2-set-menus', 'the menus as the editor comes'],
  ['Changes kept in this browser only', '.m2-set-rm[data-rm="bar"]', 'ticked'],
  ['Editing a website map', '.m2-set-rm[data-rm="site"]', 'ticked'],
  ['Safari, changes not downloaded', '.m2-set-rm[data-rm="safari"]', 'ticked']
];
(async function () {
  var b = await chromium.launch(), bad = 0, errs = [];
  var ok = function (what, v, more) { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + what + (more && !v ? '  ' + more : '')); };
  var ctx = await b.newContext(), page = await ctx.newPage({ viewport: { width: 1400, height: 900 } });
  page.on('pageerror', function (e) { errs.push(e.message); });
  if (local) {
    var H = hunks(local, process.env.REV);
    await page.route(function (u) { return u.href.split('#')[0] === base.split('#')[0]; }, async function (r) {
      var res = await r.fetch(), t = await res.text();
      H.forEach(function (h) { if (t.indexOf(h[0]) >= 0) t = t.replace(h[0], function () { return h[1]; }); });
      r.fulfill({ response: res, body: t, headers: Object.assign({}, res.headers(), { 'content-type': 'text/html; charset=utf-8' }) }); });
  }
  await OM.byAddress(page, base, MAP); await page.waitForSelector('.m2-ri[data-win="set"]', { timeout: 30000 }); await settle(page, 1500);
  if (!(await page.$('#m2-setwin:visible'))) await page.click('.m2-ri[data-win="set"]');
  await page.waitForSelector('#m2-setwin:visible'); await settle(page, 500);
  var got = await page.evaluate(function (R) { return R.map(function (r) { var e = document.querySelector('#m2-setwin ' + r[1]); return e ? (e.getAttribute('title') || e.getAttribute('data-t') || '') : null; }); }, ROWS);
  ROWS.forEach(function (r, i) {
    var t = got[i], want = 'Default: ' + r[2] + '.';
    ok(r[0] + ': its hover ends "' + want + '"', t != null && t.slice(-want.length) === want, JSON.stringify(t));
  });
  var g = await page.evaluate(function () { var i = document.getElementById('m2-set-grab'); return { name: i.closest('label').textContent.trim(), on: i.checked }; });
  ok('Drag selects an area: no "(recommended)", unticked in a fresh browser', g.name === 'Drag selects an area' && !g.on, JSON.stringify(g));
  if (process.env.SHOT) {   // the hover of a row, as a person sees it
    await page.hover('#m2-setwin label:has(#m2-set-grab)'); await settle(page, 1200);
    await page.locator('#m2-setwin').screenshot({ path: process.env.SHOT }).catch(function () {});
    await page.screenshot({ path: process.env.SHOT.replace(/\.png$/, '-page.png') });
  }
  ok('no script error', !errs.length, errs.join(' | '));
  await b.close();
  console.log(bad ? bad + ' WRONG' : 'all ok'); process.exit(bad ? 1 : 0);
})();
