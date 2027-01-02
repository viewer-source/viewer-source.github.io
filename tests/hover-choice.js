// The page's hover (#m2-tip) goes when a choice is made in the control under it, not only when the pointer leaves:
// Settings, Theme under the pointer until its hover shows, then a theme chosen by the keys (and by a script's choice,
// as the release review's journeys do): the hover gone within 0.3 s, and not back while the pointer rests there. The
// pointer moved off and back: the hover comes again. The theme put back to White and blue.
//   node tests/hover-choice.js [base address] [viewer folder: its editor and page's changes served in place of the site's]
require('./lib/show-hidden.js');
var { chromium } = require('playwright');
var settle = require('./lib/settle.js'), OM = require('./lib/open-map.js'), hunks = require('./lib/page-hunks.js');
var argv = process.argv.slice(2).filter(function (a) { return !/^--/.test(a); });
var base = argv[0] || 'https://viewer-source.github.io/', local = argv[1];
(async function () {
  var b = await chromium.launch(), bad = 0, errs = [];
  var ok = function (what, v, more) { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + what + (more && !v ? '  ' + more : '')); };
  var page = await (await b.newContext({ viewport: { width: 1400, height: 900 } })).newPage();
  page.on('pageerror', function (e) { errs.push(e.message); }); page.on('dialog', function (d) { d.dismiss().catch(function () {}); });
  if (local) {
    var ed = require('./editor-now.js')(local), H = hunks(local, process.env.REV);
    await page.route('**/editor/editor.js*', function (r) { r.fulfill({ status: 200, contentType: 'application/javascript', body: ed }); });
    await page.route(function (u) { return u.href.split('#')[0] === base.split('#')[0]; }, async function (r) {
      var res = await r.fetch(), t = await res.text();
      H.forEach(function (h) { if (t.indexOf(h[0]) >= 0) t = t.replace(h[0], function () { return h[1]; }); });
      r.fulfill({ response: res, body: t, headers: Object.assign({}, res.headers(), { 'content-type': 'text/html; charset=utf-8' }) }); });
  }
  await OM.byAddress(page, base, 'test-glycolysis-sbgn'); await settle(page, 3000);
  await page.click('.m2-ri[data-win="set"]'); await settle(page, 800);
  var tipOn = function () { return page.evaluate(function () { var t = document.getElementById('m2-tip'); return !!t && t.classList.contains('m2-on'); }); };
  var over = async function () { var r = await page.locator('#m2-set-theme').boundingBox(); await page.mouse.move(r.x + r.width / 2, r.y + r.height / 2, { steps: 4 }); await page.waitForTimeout(1200); };
  await over();
  ok('Theme under the pointer: its hover shown', await tipOn());
  await page.focus('#m2-set-theme'); await page.keyboard.press('ArrowDown'); await page.waitForTimeout(300);
  ok('a theme chosen by the keys: the hover gone', !(await tipOn()));
  await page.waitForTimeout(1500);
  ok('the pointer resting there: the hover not back', !(await tipOn()));
  await page.mouse.move(700, 450, { steps: 4 }); await page.waitForTimeout(300); await over();
  ok('the pointer off and back: the hover again', await tipOn());
  await page.selectOption('#m2-set-theme', 'washi'); await page.waitForTimeout(300);
  ok('a theme chosen by a script: the hover gone', !(await tipOn()));
  await page.waitForTimeout(1500);
  ok('and not back while the pointer rests', !(await tipOn()));
  await page.selectOption('#m2-set-theme', 'white'); await settle(page, 300);
  ok('no script error', !errs.length, errs.join(' | '));
  console.log(bad ? bad + ' wrong' : 'all ok');
  await b.close(); process.exit(bad ? 1 : 0);
})().catch(function (e) { console.log('WRONG ' + e.message); process.exit(1); });
