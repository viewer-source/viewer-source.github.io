// The GitHub tab is never a bare No match (the owner's ask, on the expo site's GitHub tab found empty): whatever GitHub answers for the owner's list (its hourly allowance spent, the token refused, the data
// repository not readable with it, GitHub not reached), the maps kept in this browser stay listed and the list's first
// line says why GitHub's list is missing and when it comes back. GitHub played by tests/lib/gh-mock.js.
//   node tests/github-tab-why.js [base address] [viewer folder: its editor served in place of the site's]
var mapAddr = require('./lib/map-id.js');
var { chromium } = require('playwright');
var base = process.argv[2] || 'https://viewer-source.github.io/', local = process.argv[3], bad = 0;
var ok = function (what, v, more) { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + what + (more ? '  ' + more : '')); };
var WORDS = { limit: /hourly allowance.*Read again at \d/, token: /no longer accepts this site's token/, own403: /no longer accepts this site's token/, access: /token cannot read/, other: /token cannot read/, server: /GitHub not reached/, net: /GitHub not reached/, midway: null };
(async function () {
  var b = await chromium.launch(), errs = [];
  var ed = local ? require('./editor-now.js')(local) : null;
  var run = async function (mode, keptFirst) {
    var ctx = await b.newContext({ viewport: { width: 1400, height: 900 } }), page = await ctx.newPage();
    page.on('pageerror', function (e) { errs.push(mode + ': ' + e.message); });
    if (ed) await page.route('**/editor/editor.js*', function (r) { r.fulfill({ status: 200, contentType: 'application/javascript', body: ed }); });
    var S = await require('./lib/gh-mock.js')(page, ctx, base);
    var idx = await (await ctx.request.get(new URL('index.json', base).href)).json(), e = idx.filter(function (x) { return x.id === 'test-glycolysis-graphml'; })[0];
    S.files['maps/why-own.graphml'] = await (await ctx.request.get(new URL(e.downloads[0].url, base).href)).text();
    S.files['maps/why-own.md'] = '---\ntitle: "Why own map"\n---\n';
    S.listing = ['maps/why-own.graphml', 'maps/why-own.md'];
    var failing = !keptFirst;
    await page.route('https://api.github.com/**', function (route) {   // after gh-mock's, so asked first
      if (!failing) return route.fallback();
      if (mode === 'midway' && !/\/contents\/maps\/why-own\.graphml/.test(route.request().url())) return route.fallback();   // the listing answers, the changed map's file does not
      if (mode === 'net') return route.abort('internetdisconnected');
      if (mode === 'server') return route.fulfill({ status: 502, contentType: 'application/json', body: '{"message":"Bad gateway"}' });
      if (mode === 'own403') return route.fulfill({ status: 403, contentType: 'application/json', body: '{"message":"Resource not accessible by personal access token"}' });
      if (mode === 'limit') return route.fulfill({ status: 403, contentType: 'application/json', headers: { 'x-ratelimit-remaining': '0', 'x-ratelimit-reset': String(Math.floor(Date.now() / 1000) + 1800), 'access-control-expose-headers': 'x-ratelimit-remaining, x-ratelimit-reset' }, body: '{"message":"API rate limit exceeded"}' });
      if (mode === 'midway') return route.fulfill({ status: 403, contentType: 'application/json', headers: { 'x-ratelimit-remaining': '0', 'x-ratelimit-reset': String(Math.floor(Date.now() / 1000) + 1800), 'access-control-expose-headers': 'x-ratelimit-remaining, x-ratelimit-reset' }, body: '{"message":"API rate limit exceeded"}' });
      route.fulfill({ status: mode === 'token' ? 401 : 404, contentType: 'application/json', body: '{"message":"' + (mode === 'token' ? 'Bad credentials' : 'Not Found') + '"}' });
    });
    await page.addInitScript(function () { localStorage.setItem('atlas-edit-token', 'test-token'); });
    var load = async function () { await page.goto(await mapAddr.url(base + '#test-glycolysis-graphml'), { waitUntil: 'load' }); await page.reload({ waitUntil: 'load' }); await page.waitForSelector('.m2-map', { timeout: 30000 }); await page.waitForTimeout(6000); };
    var mine = async function () { if (!(await page.$('#m2-list:visible'))) await page.click('.m2-ri[data-win="list"]'); var t = await page.$('.m2-space-sw button[data-space="mine"]'); if (t) { await t.click(); await page.waitForTimeout(600); } };
    if (keptFirst) { await load(); await mine(); failing = true; }
    if (mode === 'other') await page.evaluate(function () { localStorage.setItem('atlas-edit-token', 'another-account-token'); });   // the token replaced by one of another account: every read 404
    if (mode === 'midway') S.files['maps/why-own.graphml'] = S.files['maps/why-own.graphml'].replace('</graphml>', '<!-- changed --></graphml>');   // changed on GitHub since: its file asked for again
    await load(); await mine();
    var st = await page.evaluate(function () {
      var l = document.getElementById('m2-list'), w = l.querySelector(':scope > p.m2-wait');
      return { line: w ? w.textContent : '', own: [].filter.call(l.querySelectorAll('.m2-map'), function (x) { return x.dataset.stem === 'why-own'; }).length, bare: !!l.querySelector('.m2-none') && !w };
    });
    var form = await page.evaluate(function () { var f = document.querySelector('#m2-list .m2-list-signin'); return !!f && f.offsetParent !== null; });
    var tag = mode + (keptFirst ? ', kept copy' : ', empty browser');
    if (WORDS[mode]) ok(tag + ': the list says why GitHub\'s list is missing', WORDS[mode].test(st.line) && (!keptFirst || /last read from GitHub \(read /.test(st.line)), JSON.stringify(st.line));
    ok(tag + ': never a bare "No match"', !st.bare);
    if (/^(token|own403|access|other)$/.test(mode)) {
      ok(tag + ': the sign-in for a new token under the line', form);
      await page.click('.m2-ri[data-win="edit"]'); await page.waitForTimeout(1500);
      var fld = await page.evaluate(function () { var f = document.getElementById('m2-ed-gh'), b = document.getElementById('m2-ed-gh-go'); return !!f && !f.hidden && f.offsetParent !== null && !!b && /Connect/.test(b.textContent); });
      ok(tag + ': the pencil\'s Edit window shows the token field with Connect', fld);
    }
    if (keptFirst) ok(tag + ': the owner\'s map still listed', st.own === 1, st.own + ' listed');
    await ctx.close();
  };
  for (var m of ['limit', 'token', 'own403', 'access', 'server', 'net']) await run(m, false);
  for (var m2 of ['limit', 'token', 'own403', 'access', 'other', 'server', 'net', 'midway']) await run(m2, true);
  ok('no script error', !errs.length, errs.join(' | '));
  await b.close();
  console.log(bad ? bad + ' WRONG' : 'all ok');
  process.exit(bad ? 1 : 0);
})();
