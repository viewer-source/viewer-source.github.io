// Edit pressed while the editor's code loads shows at once that editing is starting (release review D, D6): the root
// page on a first visit, the editor's code held back 6 s from its request (a slow network); the pencil pressed as soon as it shows.
// Within 0.3 s the pencil carries its spinner (m2-ri-wait, its ::after drawn, aria-busy); it stays until editing is on,
// then goes; the press is carried out (edit mode on). No script error.
//   node tests/edit-wait-sign.js [base address] [--local]
var { chromium } = require('playwright'), fs = require('fs'), path = require('path'), cp = require('child_process');
var base = process.argv[2] && process.argv[2][0] !== '-' ? process.argv[2] : 'https://viewer-source.github.io/';
var local = process.argv.indexOf('--local') > 0 ? path.join(__dirname, '..') : null;
function pageHunks(dir) {
  var rev = process.env.REV; if (!rev) try { rev = cp.execFileSync('git', ['merge-base', 'HEAD', 'origin/main'], { cwd: dir }).toString().trim(); } catch (e) { rev = 'HEAD'; }
  return require('./lib/page-hunks.js')(dir, rev);
}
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
  var asked = 0, given = false;
  await page.route('**/editor/editor.js*', async function (r) {   // held 4 s from its request, as a slow network gives it
    asked = Date.now();
    var body = ed; if (!body) { var res = await r.fetch(); body = await res.text(); }
    setTimeout(function () { given = true; r.fulfill({ status: 200, contentType: 'application/javascript', body: body }).catch(function () {}); }, 6000);
  });
  await page.goto(base, { waitUntil: 'load' });
  await page.waitForSelector('#m2-rail .m2-ri[data-win="edit"]', { state: 'visible', timeout: 60000 });
  var t0 = Date.now();
  await page.click('#m2-rail .m2-ri[data-win="edit"]');
  await page.waitForTimeout(300);
  var s1 = await page.evaluate(function () {
    var b = document.querySelector('#m2-rail .m2-ri[data-win="edit"]'), a = getComputedStyle(b, '::after');
    return { cls: b.classList.contains('m2-ri-wait'), busy: b.getAttribute('aria-busy'), after: a.content !== 'none' && a.content !== '' && parseFloat(a.width) > 0, editing: document.querySelector('.m2').classList.contains('m2-editing') };
  });
  ok('the code still loading at the check (else the check proves nothing)', !s1.editing && !given, JSON.stringify(s1));
  ok('within 0.3 s of the press the pencil shows its spinner', s1.cls && s1.busy === 'true' && s1.after, JSON.stringify(s1));
  var on = await page.waitForFunction(function () { return document.querySelector('.m2').classList.contains('m2-editing'); }, null, { timeout: 60000 }).then(function () { return true; }, function () { return false; });
  ok('the press carried out: edit mode on', on, ((Date.now() - t0) / 1000).toFixed(1) + ' s');
  await page.waitForTimeout(400);
  var s2 = await page.evaluate(function () { var b = document.querySelector('#m2-rail .m2-ri[data-win="edit"]'); return { cls: b.classList.contains('m2-ri-wait'), busy: b.getAttribute('aria-busy') }; });
  ok('editing on: the spinner gone', !s2.cls && !s2.busy, JSON.stringify(s2));
  ok('no script error', !errs.length, errs.join(' | '));
  await b.close();
  console.log(bad ? bad + ' WRONG' : 'all ok');
  process.exit(bad ? 1 : 0);
})().catch(function (e) { console.error(e); process.exit(1); });
