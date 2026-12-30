// One rule for a map that can be edited (atlas-app.html editable, read by the editor's core.js buttons as V.editable):
// the page's rule judges the Edit tab before the editor's code is in, the editor reads the same rule after. This test
// holds the rule to the formats' own answer (core.js graphmlOf: a format that reads the map's first download), on
// every map of the live list, in the usual way of working and in Website and GitHub (?style=site-and-my-maps), so a
// new format, or a change of either side, that makes them disagree goes red here; and it checks that the Edit tab
// shown before and after the editor's code is in is the same on the first map.
//   node tests/editable-rule.js [base address] [--local]   (--local: the working tree's editor.js and its changes to
//   _includes/atlas-app.html since REV, default origin/main, put into the live page)
var { chromium } = require('playwright'), fs = require('fs'), path = require('path');
var args = process.argv.slice(2), local = args.indexOf('--local') >= 0, here = path.join(__dirname, '..');
var base = args.filter(function (a) { return a[0] !== '-'; })[0] || 'https://viewer-source.github.io/';
var bad = 0, ok = function (what, v, more) { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + what + (more && !v ? '  ' + more : '')); };
async function serve(ctx) {
  if (!local) return;
  await ctx.route(/\/editor\/editor\.js(\?|$)/, function (r) { r.fulfill({ contentType: 'application/javascript', body: fs.readFileSync(path.join(here, 'editor/editor.js'), 'utf8') }); });
  var hunks = require('./lib/page-hunks.js')(here, process.env.REV || 'origin/main');
  if (hunks.length) await ctx.route(function (u) { return u.origin + u.pathname === base.replace(/\/$/, '') + '/'; }, async function (r) {
    var res = await r.fetch(), t = await res.text(), miss = 0;
    hunks.forEach(function (h) { if (t.indexOf(h[0]) < 0) miss++; else t = t.replace(h[0], function () { return h[1]; }); });
    if (miss) ok('the working tree\'s page changes applied', false, miss + ' of ' + hunks.length);
    r.fulfill({ response: res, body: t, headers: Object.assign({}, res.headers(), { 'content-type': 'text/html; charset=utf-8' }) });
  });
}
(async function () {
  var b = await chromium.launch();
  for (var way of [['usual', ''], ['Website and GitHub', '?style=site-and-my-maps']]) {
    var ctx = await b.newContext({ viewport: { width: 1400, height: 900 } }), page = await ctx.newPage(), errs = [];
    page.on('pageerror', function (e) { errs.push(e.message); });
    await serve(ctx);
    await ctx.addInitScript(function () { try { localStorage.setItem('atlas-remind-off', '{"site":1}'); } catch (e) {} });
    console.log('-- ' + way[0]);
    // the Edit tab as the page judged it: editor.js held back until the first map is judged (m2-edit-wait gone)
    var release, held = new Promise(function (r) { release = r; });
    await ctx.route(/\/editor\/editor\.js(\?|$)/, async function (r) { await held; r.fallback(); });
    await page.goto(base + way[1], { waitUntil: 'domcontentloaded' });
    var pre = await page.waitForFunction(function () { var g = document.querySelector('.m2'); return g && !g.classList.contains('m2-edit-wait') && !window.m2EditJudge ? { off: g.classList.contains('m2-edit-off') } : null; }, null, { timeout: 60000, polling: 50 }).then(function (h) { return h.jsonValue(); }).catch(function () { return null; });
    release();
    await page.waitForFunction(function () { return !!window.m2EditJudge; }, null, { timeout: 90000 }).catch(function () {});
    var j = await page.evaluate(function () { return window.m2EditJudge ? window.m2EditJudge() : null; });
    ok('the editor loaded', !!j);
    if (!j) { await ctx.close(); continue; }
    var differ = j.filter(function (x) { return x[1] !== x[2]; });
    ok('the page\'s rule and the formats\' answer agree on all ' + j.length + ' maps (' + j.filter(function (x) { return x[1]; }).length + ' editable)', !differ.length, differ.slice(0, 8).map(function (x) { return x[0] + ' page ' + x[1] + ' formats ' + x[2]; }).join('; '));
    ok('some maps editable, some not judged so by accident', j.some(function (x) { return x[1]; }));
    await page.waitForTimeout(500);
    var post = await page.evaluate(function () { var g = document.querySelector('.m2'); return { off: g.classList.contains('m2-edit-off'), wait: g.classList.contains('m2-edit-wait') }; });
    ok('the page judged the first map before the editor\'s code', !!pre);
    if (pre) ok('the Edit tab on the first map the same before and after the editor\'s code', pre.off === post.off && !post.wait, JSON.stringify([pre, post]));
    ok('no script error', !errs.length, errs.slice(0, 3).join(' | '));
    await ctx.close();
  }
  await b.close();
  console.log(bad ? bad + ' wrong' : 'all ok');
  process.exit(bad ? 1 : 0);
})();
