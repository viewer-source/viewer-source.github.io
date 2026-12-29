// The Website and GitHub tabs on a site without the style picker (an atlas's copy of the viewer): once the reader is
// connected to GitHub the list has its two tabs by itself, as the development site's Default has, with no site setting.
// Case: the Metabolism Regulation Atlas, connected, showed one list (its page has no picker, so no style set the flow).
// A site without the picker is played by the root page with the picker's work taken out of it (the head's choice of
// the style and its flow), or is a real one given by --site=<its page's address>.
//   1. That site, connected (a token kept, GitHub played by tests/lib/gh-mock.js): the tabs Website and GitHub drawn.
//   2. That site, not connected: one list, no tabs.
//   3. The root, Default, connected: the tabs, as before.
//   4. /picker/?style=reactome (a style of one list), connected: no tabs, as before.
//   No script error.
//   node tests/tabs-no-picker.js [base address] [--local] [--site=<address>]
// --local: the viewer of the working tree routed into the live pages (REV=<commit> to diff against another than HEAD)
var { chromium } = require('playwright'), path = require('path');
var settle = require('./lib/settle.js');
var local = process.argv.indexOf('--local') > 0, here = path.join(__dirname, '..');
var VS = process.argv[2] && process.argv[2][0] !== '-' ? process.argv[2] : 'https://viewer-source.github.io/';
var siteArg = process.argv.filter(function (x) { return /^--site=/.test(x); })[0], SITE = siteArg ? siteArg.slice(7) : VS;
// the picker's work taken out of the root page: [what, its text, in its place]
var UNPICK = siteArg ? [] : [
  ['the head\'s choice of the style', 'window.spAt = Math.max(0, i);', 'var spAt0 = Math.max(0, i);'],
  ['its file', 'var f = list[window.spAt].file;', 'var f = list[spAt0].file;'],
  ['its flow', "if (list[window.spAt].flow) document.documentElement.setAttribute('data-flow', list[window.spAt].flow);", '']];   // the root has no chip (the picker's menu is on /picker/ only)
(async function () {
  var b = await chromium.launch(), bad = 0, hunks = local ? require('./lib/page-hunks.js')(here, process.env.REV) : [];
  var ok = function (what, v, more) { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + what + (more && !v ? '  ' + more : '')); };
  async function look(url, signed, unpick) {
    var ctx = await b.newContext({ viewport: { width: 1500, height: 1000 } }), page = await ctx.newPage(), errs = [];
    page.on('pageerror', function (e) { errs.push(e.message); });
    page.on('dialog', function (d) { d.accept().catch(function () {}); });
    if (signed) await ctx.addInitScript(function () { try { localStorage.setItem('atlas-edit-token', 'ghp_test'); } catch (e) {} });
    await require('./lib/gh-mock.js')(ctx, ctx, url);
    if (local || unpick) await ctx.route(function (u) { return u.href.split('#')[0].split('?')[0] === url.split('#')[0].split('?')[0]; }, async function (r) {
      var res = await r.fetch(), t = await res.text(), miss = 0;
      (unpick || []).forEach(function (x) { if (t.indexOf(x[1]) < 0) ok('the page still has ' + x[0] + ' to take out', false); else t = t.split(x[1]).join(x[2]); });
      hunks.forEach(function (h) { if (t.indexOf(h[0]) < 0) miss++; else t = t.replace(h[0], function () { return h[1]; }); });
      if (miss) console.log('WRONG the viewer\'s changes did not apply to ' + url + ' (' + miss + ' of ' + hunks.length + ')');
      r.fulfill({ response: res, body: t, headers: Object.assign({}, res.headers(), { 'content-type': 'text/html; charset=utf-8' }) });
    });
    await page.goto(url, { waitUntil: 'load' });
    await page.waitForSelector('#m2-list .m2-row, #m2-list [data-id]', { timeout: 30000 }).catch(function () {});
    await settle(page, 4000);
    if (process.env.SHOT && signed && unpick !== undefined) await page.screenshot({ path: process.env.SHOT, clip: { x: 0, y: 0, width: 900, height: 620 } });
    var tabs = await page.evaluate(function () { return [].map.call(document.querySelectorAll('#m2-list .m2-space-sw button[data-space]'), function (x) { return x.textContent.trim(); }); });
    await ctx.close();
    return { tabs: tabs, errs: errs };
  }
  var r = await look(SITE, true, UNPICK);
  ok('1. a site without the picker, connected: tabs Website and GitHub', r.tabs.indexOf('Website') >= 0 && r.tabs.indexOf('GitHub') >= 0, JSON.stringify(r.tabs));
  ok('   no script error', !r.errs.length, r.errs.join(' | '));
  r = await look(SITE, false, UNPICK);
  ok('2. a site without the picker, not connected: no tabs', !r.tabs.length, JSON.stringify(r.tabs));
  r = await look(VS, true);
  ok('3. the root, Default, connected: tabs', r.tabs.length === 2, JSON.stringify(r.tabs));
  r = await look(VS + 'picker/?style=reactome', true);
  ok('4. the picker, a style of one list: no tabs', !r.tabs.length, JSON.stringify(r.tabs));
  await b.close();
  console.log(bad ? bad + ' WRONG' : 'all ok');
  process.exit(bad ? 1 : 0);
})();
