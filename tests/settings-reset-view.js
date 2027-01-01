// Reset in Settings asked in the editor's own window in view mode too: a page opened fresh in view mode (the editor's
// code not loaded yet, held 4 s as on a slow line), Settings opened at once and Reset pressed: the question is the in-page window (.m2-say), never
// the browser's confirm box; Cancel there keeps the page as it was (no reload). No script error.
//   node tests/settings-reset-view.js [base address] [viewer folder: its editor and page's changes served in place of the site's]
var { chromium } = require('playwright');
var settle = require('./lib/settle.js'), OM = require('./lib/open-map.js'), hunks = require('./lib/page-hunks.js');
var argv = process.argv.slice(2).filter(function (a) { return !/^--/.test(a); });
var base = argv[0] || 'https://viewer-source.github.io/', local = argv[1], MAP = 'fncvwrqj';
(async function () {
  var b = await chromium.launch(), bad = 0, errs = [], dialogs = 0;
  var ok = function (what, v, more) { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + what + (more && !v ? '  ' + more : '')); };
  var ctx = await b.newContext({ viewport: { width: 1400, height: 900 } });
  await ctx.addInitScript(function () { try { localStorage.setItem('atlas-say-test', '1'); } catch (e) {} });
  var page = await ctx.newPage();
  page.on('pageerror', function (e) { errs.push(e.message); });
  page.on('dialog', function (d) { dialogs++; d.dismiss(); });
  // the editor's code slow to come (a slow line): Reset pressed before it is in
  await page.route('**/editor/editor.js*', async function (r) { await new Promise(function (f) { setTimeout(f, 4000); }); if (ed) r.fulfill({ status: 200, contentType: 'application/javascript', body: ed }); else r.continue(); });
  var ed = null;
  if (local) {
    ed = require('./editor-now.js')(local), H = hunks(local, process.env.REV);
    await page.route(function (u) { return u.href.split('#')[0] === base.split('#')[0]; }, async function (r) {
      var res = await r.fetch(), t = await res.text();
      H.forEach(function (h) { if (t.indexOf(h[0]) >= 0) t = t.replace(h[0], function () { return h[1]; }); });
      r.fulfill({ response: res, body: t, headers: Object.assign({}, res.headers(), { 'content-type': 'text/html; charset=utf-8' }) }); });
  }
  await OM.byAddress(page, base, MAP); await page.waitForSelector('.m2-ri[data-win="set"]', { timeout: 30000 });
  var before = await page.evaluate(function () { return { editor: !!window.m2Editor, edit: document.documentElement.classList.contains('m2-editing') }; });
  ok('view mode, the editor\u2019s code not loaded yet', !before.editor, JSON.stringify(before));
  await page.click('.m2-ri[data-win="set"]'); await page.waitForSelector('#m2-setwin:visible');
  var loads = 0; page.on('load', function () { loads++; });
  await page.click('#m2-set-reset');
  await page.waitForSelector('.m2-say:visible', { timeout: 10000 }).catch(function () {});
  var A = await page.evaluate(function () { var a = document.querySelector('.m2-say'); return a && a.offsetParent !== null ? { text: a.textContent.replace(/\s+/g, ' '), yes: (a.querySelector('.m2-say-yes') || {}).textContent } : null; });
  ok('asked in the in-page window: "Reset every setting to its default?"', A && /default\?/.test(A.text) && A.yes === 'Reset', JSON.stringify(A));
  ok('no browser confirm box', dialogs === 0, dialogs + ' dialogs');
  if (A) await page.click('.m2-say .m2-say-no');
  await settle(page, 800);
  ok('Cancel: the page not loaded again', loads === 0, loads + ' loads');
  ok('no script error', !errs.length, errs.join(' | '));
  console.log(bad ? bad + ' wrong' : 'all ok');
  await b.close(); process.exit(bad ? 1 : 0);
})().catch(function (e) { console.log('WRONG ' + e.message); process.exit(1); });
