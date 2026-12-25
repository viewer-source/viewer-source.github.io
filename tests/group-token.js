// With a token, a group of the reader's never named on the site (own.js remap, moveTo, ownGroup): GitHub played by
// lib/gh-mock.js, the site cut to the group Tests' maps.
// Since a cut pastes only in the tab it was taken in (notes/list-review-chain.md, R5, 9e546b8) a site group or map no
// longer goes into the reader's groups, which the GitHub tab alone shows; what stays to check is that nothing of the
// reader's groups reaches a map page:
//   1. The site group Tests cut in the Website tab: Paste greyed on the reader's group Mine in the GitHub tab; Tests
//      still in the Website tab with its maps, no map page on GitHub given a group naming Mine.
//   2. Mine renamed Mine2 in the GitHub tab: the heading Mine2 there, no page given Mine2 either.
//   3. A site map cut in the Website tab: Paste greyed on Project (a group of the reader's that only holds Project/Sub);
//      the map still in Tests, its page not given "Project".
//   node tests/group-token.js [base address] [--local]
var mapAddr = require('./lib/map-id.js');
var settle = require('./lib/settle.js');   // waits for the page's pending work, the fixed time its limit
require('./lib/side-left.js');
require('./lib/show-hidden.js');
var { chromium } = require('playwright'), path = require('path'), clip = require('./lib/clip.js');
var base = process.argv[2] && process.argv[2][0] !== '-' ? process.argv[2] : 'https://viewer-source.github.io/';
var local = process.argv.indexOf('--local') > 0, here = path.join(__dirname, '..');
var KEEP = ['test-colour-test', 'test-glycolysis-graphml', 'test-colour-glycolysis-sbgn', 'test-tag-celldesigner'];
(async function () {
  var b = await chromium.launch(), ctx = await b.newContext({ viewport: { width: 1400, height: 900 } }), page = await ctx.newPage(), errs = [], bad = 0;
  var ok = function (what, v, more) { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + what + (more && !v ? '  ' + more : '')); };
  if (local) { var ed = require('./editor-now.js')(here); await page.route(/\/editor\/editor\.js/, function (r) { r.fulfill({ contentType: 'application/javascript', body: ed }); }); }
  page.on('pageerror', function (e) { errs.push(e.message); });
  var S = await require('./lib/gh-mock.js')(page, ctx, base, KEEP);
  var wait = function (t) { return settle(page, t || 800); };
  var G = function (p) { return '#m2-list .m2-group[data-group="' + p + '"]'; };
  var pages = function () { return Object.keys(S.files).filter(function (p) { return /^maps\/.+\.md$/.test(p) && S.files[p]; }).map(function (p) { var g = /^group:\s*(.*)$/m.exec(S.files[p]); return p + ' ' + (g ? g[1] : ''); }); };
  var menu = async function (sel, names) {
    await page.click(sel, { button: 'right' }); await wait(300);
    for (var i = 0; i < names.length; i++) {
      var hit = await page.evaluateHandle(function (a) {
        var bs = document.querySelectorAll('.m2-cx'), box = a.i === 0 ? bs[0] : bs[bs.length - 1];
        return Array.prototype.filter.call(box.querySelectorAll('button'), function (x) { return x.firstChild && x.firstChild.textContent.trim() === a.n; })[0] || null;
      }, { n: names[i], i: i });
      var el = hit.asElement();
      if (!el) { await page.keyboard.press('Escape'); return false; }
      var arrow = i < names.length - 1 && await el.$('.m2-cx-arrow');
      await (arrow || el).click(); await wait(400);
    }
    await wait(2500); return true;
  };
  var list = async function () {
    if (!(await page.$('#m2-list .m2-map:visible'))) await page.click('.m2-ri[data-win="list"]');
    await wait(500);
  };
  await page.goto(await mapAddr.url(base + '#test-colour-test'), { waitUntil: 'load' });
  await page.evaluate(function () { localStorage.clear(); localStorage.setItem('atlas-show-hidden', '1'); localStorage.setItem('atlas-edit-token', 'test-token'); localStorage.setItem('atlas-mine-groups', JSON.stringify(['Mine', 'Project/Sub'])); });
  await page.reload({ waitUntil: 'load' }); await page.waitForSelector('.m2-ri[data-win="edit"]', { state: 'attached', timeout: 30000 }); await wait(4000);
  await list();
  var heads = await page.$$eval('#m2-list .m2-group, #m2-list .m2-spaces button', function (l) { return l.map(function (x) { return x.dataset.group || x.dataset.space + ':' + x.getAttribute('aria-pressed'); }); });

  // 1: Cut in the Website tab, Paste in the GitHub tab (the Website tab draws none of the reader's groups to paste on)
  var tab = async function (t) { var b = await page.$('#m2-list .m2-spaces button[data-space="' + t + '"]'); if (b) { await b.click(); await wait(1500); } };
  var across = async function (sel, g) { var c = await clip.cut(page, sel); if (c !== true) return c; await tab('mine'); var r = await clip.paste(page, g); await tab('site'); return r; };
  var m1 = await across(G('Tests'), 'Mine');
  await list();
  var in1 = await page.$$eval('#m2-list .m2-map[data-group="Tests"]', function (l) { return l.length; }), p1 = pages();
  ok('1. Tests cut in Website: Paste greyed on Mine in GitHub, its maps still in Tests', m1 === 'off' && in1 === KEEP.length, m1 + ' ' + in1 + ' ' + heads.join('|'));
  ok('1. no page names Mine', !p1.some(function (x) { return /Mine/.test(x); }), p1.join(' ; '));

  // 2
  await tab('mine');
  await page.click(G('Mine'), { button: 'right' }); await wait(300);
  await page.click('.m2-cx button:text-is("Rename folder")'); await wait(500);
  await page.keyboard.press('Control+a'); await page.keyboard.type('Mine2'); await page.keyboard.press('Enter'); await wait(3000);
  var p2 = pages();
  ok('2. renamed Mine2: the heading there, no page names it', !!(await page.$(G('Mine2'))) && !(await page.$(G('Mine'))) && !p2.some(function (x) { return /Mine/.test(x); }), p2.join(' ; '));
  await tab('site');

  // 3
  var row = '#m2-list .m2-map[data-key~="test-colour-test"]';
  var m3 = await across(row, 'Project');
  await list();
  var g3 = await page.$eval(row, function (x) { return x.dataset.group; }).catch(function () { return null; }), p3 = pages();
  ok('3. a site map cut in Website: Paste greyed on Project, the map still in Tests, its page not given Project', m3 === 'off' && g3 === 'Tests' && !p3.some(function (x) { return /Project/.test(x); }), m3 + ' ' + g3 + ' | ' + p3.join(' ; '));

  ok('no script errors', !errs.length, errs.join(' | '));
  await b.close();
  console.log(bad ? bad + ' WRONG' : 'all ok'); process.exit(bad ? 1 : 0);
})();
