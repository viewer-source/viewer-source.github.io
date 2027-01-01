// Edit pressed while the editor's code loads (release review D, D6, its second half): the scripts editing runs (the
// converter's sbgn_edit, sbml_edit, the yEd renderer, the SBGN-ML reader) are asked for at the press, side by side with
// the editor's code, not one after another once it is in; and the Edit window, opened by that press, is never seen
// filling in (its tools greyed, no palette): it shows whole once editing is on. The root page on a first visit; the
// editor's code and each of those scripts held 3 s from its request, as a slow network gives them.
//   node tests/edit-open-whole.js [base address] [--local]
var { chromium } = require('playwright'), path = require('path'), cp = require('child_process');
var base = process.argv[2] && process.argv[2][0] !== '-' ? process.argv[2] : 'https://viewer-source.github.io/';
var local = process.argv.indexOf('--local') > 0 ? path.join(__dirname, '..') : null;
function pageHunks(dir) {
  var rev = process.env.REV; if (!rev) try { rev = cp.execFileSync('git', ['merge-base', 'HEAD', 'origin/main'], { cwd: dir }).toString().trim(); } catch (e) { rev = 'HEAD'; }
  return require('./lib/page-hunks.js')(dir, rev);
}
var HELD = 3000;
(async function () {
  var b = await chromium.launch(), ctx = await b.newContext({ viewport: { width: 1400, height: 900 }, serviceWorkers: 'block' });
  var page = await ctx.newPage(), errs = [], bad = 0;
  page.on('pageerror', function (e) { errs.push(e.message); });
  var ok = function (what, v, more) { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + what + (more && !v ? '  ' + more : '')); };
  var ed = local ? require('./editor-now.js')(local) : null, hunks = local ? pageHunks(local) : [];
  if (local) await page.route(function (u) { return u.href.split('#')[0].split('?')[0] === base.split('#')[0]; }, async function (r) {
    var res = await r.fetch(), t = await res.text(), miss = 0;
    hunks.forEach(function (h) { if (t.indexOf(h[0]) < 0) miss++; else t = t.replace(h[0], function () { return h[1]; }); });
    if (miss) console.log('WRONG the page\'s changes did not apply to the live page (' + miss + ' of ' + hunks.length + ')');
    r.fulfill({ response: res, body: t, headers: Object.assign({}, res.headers(), { 'content-type': 'text/html; charset=utf-8' }) });
  });
  var asked = {}, pressed = 0, editorIn = 0;
  var hold = function (name, body0) { return async function (r) {
    if (!asked[name]) asked[name] = Date.now();
    var body = body0; if (!body) { var res = await r.fetch(); body = await res.text(); }
    setTimeout(function () { if (name === 'editor') editorIn = Date.now(); r.fulfill({ status: 200, contentType: 'application/javascript', body: body }).catch(function () {}); }, HELD);
  }; };
  await page.route('**/editor/editor.js*', hold('editor', ed));
  ['sbgn_edit', 'sbml_edit', 'sbgnml_read'].forEach(function (n) { page.route('**/renderers/converter/' + n + '.js*', hold(n)); });
  await page.route('**/renderers/yrender/yrender.js*', hold('yrender'));
  await page.goto(base, { waitUntil: 'load' });
  await page.waitForSelector('#m2-rail .m2-ri[data-win="edit"]', { state: 'visible', timeout: 60000 });
  var early = Object.keys(asked).filter(function (k) { return k !== 'editor'; });
  ok('before the press no editing script asked for yet (else the check proves nothing)', !early.length && !editorIn, early.join(' '));
  pressed = Date.now(); await page.click('#m2-rail .m2-ri[data-win="edit"]');
  var filling = [], seenOn = 0;
  while (Date.now() - pressed < 30000) {
    var s = await page.evaluate(function () {
      var w = document.getElementById('m2-editwin'), on = document.querySelector('.m2').classList.contains('m2-editing');
      var seen = !!w && w.getClientRects().length > 0 && getComputedStyle(w).visibility !== 'hidden';
      return { seen: seen, on: on };
    });
    if (s.seen && !s.on) filling.push(Date.now() - pressed);
    if (s.on && s.seen) { seenOn = Date.now() - pressed; break; }
    await page.waitForTimeout(50);
  }
  var side = ['sbgn_edit', 'sbml_edit', 'yrender'].filter(function (n) { return asked[n] && asked[n] - pressed < 1000 && (!editorIn || asked[n] < editorIn); });
  ok('the converter and the renderer asked for at the press, beside the editor\u2019s code', side.length === 3, JSON.stringify(Object.keys(asked).map(function (k) { return k + ' ' + (asked[k] - pressed); })));
  ok('the Edit window never seen before editing is on (no filling in)', !filling.length, filling.length + ' looks, from ' + filling[0] + ' ms');
  ok('the Edit window shown once editing is on', seenOn > 0, seenOn + ' ms');
  ok('editing on in under ' + (HELD * 2 / 1000) + ' s of the press (the scripts side by side, not one after another)', seenOn > 0 && seenOn < HELD * 2, seenOn + ' ms');
  await page.waitForTimeout(400);
  ok('no script error', !errs.length, errs.join(' | '));
  await b.close();
  console.log(bad ? bad + ' WRONG' : 'all ok');
  process.exit(bad ? 1 : 0);
})().catch(function (e) { console.error(e); process.exit(1); });
