// A hidden folder (hide= on the include: the demo's Tests) is never drawn in the list, in either tab, whatever map is
// shown; a map of it opened by its address is shown with no row lit.
// The owner connected, GitHub played by this script (one private map of the owner's, so the GitHub tab is there).
//   1. #crnecyvtnw/srebp-signalling (test-srebp-sbgn by its short ID): the map shown, no row lit, no Tests heading or row
//   2. the GitHub tab clicked, then the Website tab: no Tests map opened (the tab's last map is not the hidden one),
//      none listed in either tab
//   3. the Website tab's last map recorded as the Tests map (atlas-space-last, as an older page kept it), a switch to
//      Website: a listed map opened, lit
//   4. back to the Tests map's address: shown, nothing of Tests listed, no row lit
//   5. an address no map has: the map shown instead is a listed one, lit
//   6. a visitor (no token): #crnecyvtnw shown, no row lit, no Tests heading or row
//   No script error.
//   node tests/hidden-group-open.js [base address] [--local]
// --local: the viewer of the working tree routed into the live page (the page's changes since REV, default HEAD)
var mapAddr = require('./lib/map-id.js');
var settle = require('./lib/settle.js');   // waits for the page's pending work, the fixed time its limit
var { chromium } = require('playwright'), crypto = require('crypto'), path = require('path'), cp = require('child_process');
var Q = '?style=site-and-my-maps';
var base = process.argv[2] && process.argv[2][0] !== '-' ? process.argv[2] : 'https://viewer-source.github.io/';
var local = process.argv.indexOf('--local') > 0, here = path.join(__dirname, '..');
var HID = 'test-srebp-sbgn', HID_ADDR = 'crnecyvtnw/srebp-signalling';
function viewerHunks() {
  var d = cp.execFileSync('git', ['diff', '-U2', process.env.REV || 'HEAD', '--', '_includes/atlas-app.html'], { cwd: here, maxBuffer: 1 << 26 }).toString();
  return d.split(/\n(?=@@ )/).slice(1).map(function (h) {
    var o = [], n = [];
    h.split('\n').slice(1).forEach(function (l) { if (l[0] === ' ') { o.push(l.slice(1)); n.push(l.slice(1)); } else if (l[0] === '-') o.push(l.slice(1)); else if (l[0] === '+') n.push(l.slice(1)); });
    return [o.join('\n'), n.join('\n')];
  });
}
var gitSha = function (t) { var b = Buffer.from(t, 'utf8'); return crypto.createHash('sha1').update(Buffer.concat([Buffer.from('blob ' + b.length + '\0'), b])).digest('hex'); };
(async function () {
  var b = await chromium.launch(), errs = [], bad = 0;
  var ok = function (what, v, more) { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + what + (more !== undefined && !v ? '  ' + JSON.stringify(more) : '')); };
  var text = await (await fetch(base + 'downloads/test-glycolysis-celldesigner.xml')).text();
  if (!/<sbml/.test(text)) { console.log('WRONG the test map was not read from the site'); process.exit(1); }
  var F = { 'maps/hidtest-own.xml': text, 'maps/hidtest-own.md': '---\ntitle: "Hidden test own"\ntopic: "Hidden test own"\ngroup: "Hidden test"\n---\nText.\n' };
  var mk = async function (owner) {
    var ctx = await b.newContext({ viewport: { width: 1400, height: 900 } }), page = await ctx.newPage();
    page.on('pageerror', function (e) { errs.push(e.message); });
    page.on('dialog', function (d) { d.accept().catch(function () {}); });
    if (local) {
      var hunks = viewerHunks();
      await page.route(function (u) { return u.href.split('#')[0].split('?')[0] === base.split('#')[0]; }, async function (r) {
        var res = await r.fetch(), t = await res.text(), miss = 0;
        hunks.forEach(function (h) { if (t.indexOf(h[0]) < 0) miss++; else t = t.replace(h[0], function () { return h[1]; }); });
        if (miss) console.log('WRONG the viewer\'s changes did not apply to the page (' + miss + ' of ' + hunks.length + ')');
        r.fulfill({ response: res, body: t, headers: Object.assign({}, res.headers(), { 'content-type': 'text/html; charset=utf-8' }) });
      });
    }
    if (owner) await page.route('https://api.github.com/**', async function (route) {
      var r = route.request(), u = new URL(r.url()), m = u.pathname.match(/^\/repos\/([^/]+\/[^/]+)(\/.*)?$/);
      var json = function (s, x) { return route.fulfill({ status: s, contentType: 'application/json', body: JSON.stringify(x) }); };
      if (!m) return json(404, {});
      var rest = m[2] || '';
      if (/dispatches$/.test(rest)) return route.fulfill({ status: 204, body: '' });
      if (rest === '') return json(200, { permissions: { push: true } });
      if (/\.github\.io$/.test(m[1])) return json(404, { message: 'Not Found' });
      if (rest === '/git/ref/heads/main') return json(200, { object: { sha: 'c0' } });
      if (rest === '/contents/maps') return json(200, Object.keys(F).map(function (p) { return { name: p.split('/')[1], path: p, type: 'file', sha: gitSha(F[p]) }; }));
      var cf = rest.match(/^\/contents\/(.+)$/);
      if (cf && r.method() === 'GET') {
        var p = decodeURIComponent(cf[1]); if (F[p] == null) return json(404, { message: 'Not Found' });
        if (/raw/.test(r.headers().accept || '')) return route.fulfill({ status: 200, contentType: 'text/plain', body: F[p] });
        return json(200, { sha: gitSha(F[p]), content: Buffer.from(F[p]).toString('base64') });
      }
      return json(404, { message: 'Not Found' });
    });
    await page.goto(base + Q, { waitUntil: 'load' });
    if (owner) await page.evaluate(function () { localStorage.setItem('atlas-edit-token', 'test-token'); });
    return page;
  };
  var state = function (page) {
    return page.evaluate(function () {
      var lb = document.getElementById('m2-list'), sp = document.querySelector('#m2-list .m2-spaces button[aria-pressed="true"]');
      return {
        hash: location.hash.slice(1), title: (document.getElementById('m2-title') || {}).textContent || '',
        on: Array.prototype.map.call(lb.querySelectorAll('.m2-map.m2-on'), function (r) { return r.dataset.id; }),
        tests: lb.querySelectorAll('.m2-group[data-group="Tests"], .m2-map[data-group="Tests"], .m2-hid').length,
        tab: sp ? sp.dataset.space : null
      };
    });
  };
  var open = async function (page, h) { await page.goto('about:blank'); await page.goto(await mapAddr.url(base + Q + '#' + h), { waitUntil: 'load' }); await page.waitForSelector('#m2-list .m2-map', { timeout: 30000 }); await settle(page, 4000); return state(page); };
  var tab = async function (page, sp) { await page.click('#m2-list .m2-spaces button[data-space="' + sp + '"]'); await settle(page, 2500); return state(page); };
  var hidShown = function (s) { return /^crnecyvtnw|^test-srebp/.test(s.hash); };

  var page = await mk(true);
  var s = await open(page, HID_ADDR);
  ok('1. the hidden map opened by its address: shown', hidShown(s) && /SREBP/i.test(s.title), s);
  ok('1. no row lit, nothing of Tests listed', !s.on.length && !s.tests, s);
  ok('1. the owner sees both tabs', !!s.tab, s);
  s = await tab(page, 'mine');
  ok('2. the GitHub tab: its map opened, nothing of Tests listed', !hidShown(s) && s.on.length === 1 && !s.tests && s.tab === 'mine', s);
  s = await tab(page, 'site');
  ok('2. back to Website: a listed map opened, not the hidden one', !hidShown(s) && s.on.length === 1 && !s.tests && s.tab === 'site', s);
  await page.evaluate(function (id) { localStorage.setItem('atlas-space-last', JSON.stringify({ site: id })); }, HID);
  s = await open(page, 'hidtest-own');
  ok('3. the owner\'s map shown in GitHub', s.tab === 'mine' && s.on.join() === 'hidtest-own', s);
  s = await tab(page, 'site');
  ok('3. Website\'s last map recorded as the hidden one: a listed map opened, lit', !hidShown(s) && s.on.length === 1 && !s.tests, s);
  await page.goto(await mapAddr.url(base + Q + '#' + HID_ADDR)); await settle(page, 3000);
  s = await state(page);
  ok('4. the hidden map\'s address again: shown, nothing of Tests listed, no row lit', hidShown(s) && !s.on.length && !s.tests, s);
  s = await open(page, 'no-such-map-anywhere');
  ok('5. an address no map has: a listed map shown, lit', s.on.length === 1 && !s.tests, s);

  var vis = await mk(false);
  s = await open(vis, HID_ADDR);
  ok('6. a visitor: the hidden map shown, no row lit, nothing of Tests listed', hidShown(s) && !s.on.length && !s.tests, s);
  ok('no script error', !errs.length, errs);
  await b.close();
  console.log(bad ? bad + ' WRONG' : 'all ok');
  process.exit(bad ? 1 : 0);
})();
