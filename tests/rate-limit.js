// GitHub's hourly allowance spent (a 403 with x-ratelimit-remaining 0): the owner's maps under the GitHub tab stay in the
// list as last read (never an empty list, as when the answer was taken for a token refused), the time GitHub gives
// (x-ratelimit-reset) is kept in this browser (atlas-gh-wait) and nothing more is asked of GitHub before it; once that
// time has passed, GitHub is read again. A read asked again sends If-None-Match with the ETag of its last answer and a
// 304 (not counted by GitHub) gives the same list. GitHub played by tests/lib/gh-mock.js.
//   node tests/rate-limit.js [base address] [viewer folder: its editor served in place of the site's]
var settle = require('./lib/settle.js');
var mapAddr = require('./lib/map-id.js');
var { chromium } = require('playwright');
var base = process.argv[2] || 'https://viewer-source.github.io/', local = process.argv[3], bad = 0;
var ok = function (what, v, more) { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + what + (more ? '  ' + more : '')); };
(async function () {
  var b = await chromium.launch(), errs = [];
  var ctx = await b.newContext({ viewport: { width: 1400, height: 900 } }), page = await ctx.newPage();
  page.on('pageerror', function (e) { errs.push(e.message); });
  if (local) { var ed = require('./editor-now.js')(local); await page.route('**/editor/editor.js*', function (r) { r.fulfill({ status: 200, contentType: 'application/javascript', body: ed }); }); }
  var S = await require('./lib/gh-mock.js')(page, ctx, base);
  var idx = await (await ctx.request.get(new URL('index.json', base).href)).json(), e = idx.filter(function (x) { return x.id === 'test-glycolysis-graphml'; })[0];
  S.files['maps/rate-own.graphml'] = await (await ctx.request.get(new URL(e.downloads[0].url, base).href)).text();
  S.files['maps/rate-own.md'] = '---\ntitle: "Rate own map"\n---\n';
  S.listing = ['maps/rate-own.graphml', 'maps/rate-own.md'];
  var limited = false, asked = 0, reset = 0, tags = false, n304 = 0;
  await page.route('https://api.github.com/**', function (route) {   // after gh-mock's, so asked first
    asked++;
    var rq = route.request(), u = new URL(rq.url());
    if (!limited && tags && /\/git\/trees\/click-data$/.test(u.pathname) && rq.method() === 'GET') {   // the click data's branch, its tree empty (no build yet), with an ETag: 304 when asked with it
      var body = '{"tree":[]}', etag = '"empty-click-data"';
      var H = { etag: etag, 'access-control-expose-headers': 'etag' };
      if (rq.headers()['if-none-match'] === etag) { n304++; return route.fulfill({ status: 304, headers: H }); }
      return route.fulfill({ status: 200, contentType: 'application/json', headers: H, body: body });
    }
    if (!limited) return route.fallback();
    route.fulfill({ status: 403, contentType: 'application/json', headers: { 'x-ratelimit-remaining': '0', 'x-ratelimit-reset': String(Math.floor(reset / 1000)), 'access-control-expose-headers': 'x-ratelimit-remaining, x-ratelimit-reset' }, body: '{"message":"API rate limit exceeded"}' });
  });
  await page.addInitScript(function () { localStorage.setItem('atlas-edit-token', 'test-token'); });
  var own = function () { return page.$$eval('#m2-list .m2-map', function (l) { return l.map(function (x) { return x.dataset.stem; }).filter(function (s) { return s === 'rate-own'; }).length; }); };
  var mineTab = async function () { if (!(await page.$('#m2-list:visible'))) await page.click('.m2-ri[data-win="list"]'); var t = await page.$('.m2-space-sw button[data-space="mine"][aria-pressed="false"]'); if (t) { await t.click(); await settle(page, 800); } };
  var load = async function () { await page.goto(await mapAddr.url(base + '#test-glycolysis-graphml'), { waitUntil: 'load' }); await page.reload({ waitUntil: 'load' }); await page.waitForSelector('.m2-ri[data-win="edit"]', { state: 'attached', timeout: 30000 }); await settle(page, 4000); await mineTab(); };
  await load();
  ok('1. the owner\'s map read from GitHub, under the GitHub tab', (await own()) === 1);
  limited = true; reset = Date.now() + 30 * 60000;
  await load();
  ok('2. GitHub\'s allowance spent: the owner\'s map still in the list', (await own()) === 1);
  var wait = await page.evaluate(function () { return +localStorage.getItem('atlas-gh-wait') || 0; });
  ok('3. the time GitHub gives kept in this browser', Math.abs(wait - Math.floor(reset / 1000) * 1000) < 2000, String(wait));
  var a0 = asked;
  await load();
  ok('4. a reload while it is spent asks GitHub nothing', asked === a0, (asked - a0) + ' asked');
  ok('5. and keeps the owner\'s map', (await own()) === 1);
  limited = false;
  await page.evaluate(function () { localStorage.setItem('atlas-gh-wait', String(Date.now() - 1000)); });
  var a1 = asked;
  await load();
  ok('6. once the time has passed, GitHub read again', asked > a1 && (await own()) === 1, (asked - a1) + ' asked');
  tags = true;
  await load();
  await page.waitForTimeout(36000);   // the click data missing: its listing read again after 30 s
  ok('7. the click data\'s listing asked again 30 s later: "changed since?", answered 304, the owner\'s map still listed', n304 > 0 && (await own()) === 1, n304 + ' answered 304');
  ok('no script error', !errs.length, errs.join(' | '));
  await b.close();
  console.log(bad ? bad + ' WRONG' : 'all ok');
  process.exit(bad ? 1 : 0);
})();
