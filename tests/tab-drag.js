// The tabs GitHub and Website dragged as a browser's tabs (atlas-app.html tabDrag; GitHub played by this script, as in
// tests/spaces.js, whose setup this copies):
//   1. The owner: Website then GitHub, Website open.
//   2. GitHub dragged left till its edge passes Website's middle: the order GitHub Website, Website still open (the release opens nothing),
//      its outline round it where it now stands.
//   3. A reload keeps the order.
//   4. A click still switches; a press moved under 5 px is a click.
//   5. Dragged less than half way: the order unchanged, the tab back in place.
//   6. The open tab dragged: the order back to Website GitHub, the same tab open.
//   No script error.
//   node tests/tab-drag.js [base address] [viewer folder]   (PAGE=<built page> serves the working tree's atlas-app.html)
var mapAddr = require('./lib/map-id.js');
var settle = require('./lib/settle.js');   // waits for the page's pending work, the fixed time its limit
var { chromium } = require('playwright'), crypto = require('crypto');
var Q = '?style=site-and-my-maps';
var base = process.argv[2] || 'https://viewer-source.github.io/', local = process.argv[3], fs = require('fs'), path = require('path');
var gitSha = function (t) { var b = Buffer.from(t, 'utf8'); return crypto.createHash('sha1').update(Buffer.concat([Buffer.from('blob ' + b.length + '\0'), b])).digest('hex'); };
var ID = 'spacetest-glycolysis', ID2 = 'spacetest-second', PN = 'spacetest-regulation', page0 = function (title, extra) { return '---\ntitle: "' + title + '"\ntopic: "' + title + '"\ngroup: "Space test"\norder: 1\n' + (extra || '') + '---\nText.\n'; };
(async function () {
  var b = await chromium.launch(), errs = [], dialogs = [], bad = 0, sayWin = false;
  var ok = function (what, v, more) { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + what + (more && !v ? '  ' + more : '')); };
  var text = await (await fetch(base + 'downloads/test-glycolysis-celldesigner.xml')).text();
  if (!/<sbml/.test(text)) { console.log('WRONG the test map was not read from the site'); process.exit(1); }
  var D = { files: {}, commits: [], at: {} }, S = { writes: 0 }, puts = [], refuse = false, extra = [];
  var commit = function (msg) { var sha = crypto.createHash('sha1').update('c' + D.commits.length + msg).digest('hex'); D.commits.push(sha); D.at[sha] = Object.assign({}, D.files); return sha; };
  D.files['maps/' + ID + '.xml'] = text; D.files['maps/' + ID2 + '.xml'] = text; D.files['maps/' + ID2 + '.md'] = page0('Space test second');
  D.files['maps/' + ID + '.md'] = page0('Space test map'); var c0 = commit('start');
  D.files['maps/' + ID + '.md'] = page0('Space test map', 'public: "' + PN + '"\npublished: "' + c0 + '"\n'); commit('publish');
  var ID4 = 'spacetest-sbgn', PN4 = 'spacetest-sbgn-public', sbTpl = null, sbText = '';   // 12: an SBGN-ML pair
  var ID3 = 'spacetest-same'; D.files['maps/' + ID3 + '.xml'] = text; D.files['maps/' + ID3 + '.md'] = page0('Space test same', 'public: "' + ID3 + '"\npublished: "' + c0 + '"\n'); commit('same');   // published under its own ID (10)
  var head = function () { return D.commits[D.commits.length - 1]; };
  var mk = async function (tok) {
    var ctx = await b.newContext({ viewport: { width: 1400, height: 900 } }), page = await ctx.newPage();
    page.on('pageerror', function (e) { errs.push(e.message); });
    if (process.env.PAGE) await page.route(function (u) { return u.origin + u.pathname === base.replace(/\/$/, '') + '/'; }, function (r) { r.fulfill({ status: 200, contentType: 'text/html', body: fs.readFileSync(process.env.PAGE, 'utf8') }); });   // PAGE: a built page with the working tree's atlas-app.html
    if (local) await page.route('**/editor/editor.js*', function (r) { r.fulfill({ status: 200, contentType: 'application/javascript', body: fs.readFileSync(path.join(local, 'editor/editor.js'), 'utf8') }); });
    page.on('dialog', function (d) { dialogs.push((sayWin ? 'browser: ' : '') + d.message()); d.accept().catch(function () {}); });
    await page.route('**/index.json*', async function (route) {
      if (!extra.length) return route.continue();
      var r = await route.fetch(), l = await r.json();
      return route.fulfill({ response: r, contentType: 'application/json', body: JSON.stringify(l.concat(extra)) });
    });
    await page.route('https://api.github.com/**', async function (route) {
      var r = route.request(), u = new URL(r.url()), m = u.pathname.match(/^\/repos\/([^/]+\/[^/]+)(\/.*)?$/), meth = r.method();
      var json = function (s, x) { return route.fulfill({ status: s, contentType: 'application/json', body: JSON.stringify(x) }); };
      if (!m) return json(404, {});
      var site = /\.github\.io$/.test(m[1]), rest = m[2] || '', ref = u.searchParams.get('ref') || 'main';
      if (meth !== 'GET' && !/dispatches$/.test(rest)) puts.push((site ? 'site:' : 'data:') + meth + ':' + rest);
      if (/dispatches$/.test(rest)) return route.fulfill({ status: 204, body: '' });
      if (rest === '') return json(200, { permissions: { push: true } });
      if (site) { if (meth !== 'GET') S.writes++; return json(404, { message: 'Not Found' }); }
      if (refuse && meth !== 'GET') return json(403, { message: 'Resource not accessible by personal access token' });
      if (rest === '/git/ref/heads/main') return json(200, { object: { sha: head() } });
      var F = ref === 'main' ? D.files : D.at[ref];
      if (!F) return json(404, { message: 'No commit found for the ref ' + ref });
      if (rest === '/contents/maps') return json(200, Object.keys(F).filter(function (p) { return /^maps\/[^/]+$/.test(p); }).map(function (p) { return { name: p.split('/')[1], path: p, type: 'file', sha: gitSha(F[p]) }; }));
      var cf = rest.match(/^\/contents\/(.+)$/);
      if (cf && meth === 'PUT') {
        var p = decodeURIComponent(cf[1]), d = JSON.parse(r.postData());
        if (D.files[p] != null && d.sha !== gitSha(D.files[p])) return json(409, { message: 'sha does not match' });
        D.files[p] = Buffer.from(d.content, 'base64').toString('utf8'); commit(d.message);
        return json(200, { content: { sha: gitSha(D.files[p]) } });
      }
      if (cf) {
        var p2 = decodeURIComponent(cf[1]); if (F[p2] == null) return json(404, { message: 'Not Found' });
        if (/raw/.test(r.headers().accept || '')) return route.fulfill({ status: 200, contentType: 'text/plain', body: F[p2] });
        return json(200, { sha: gitSha(F[p2]), content: Buffer.from(F[p2]).toString('base64') });
      }
      return json(404, { message: 'Not Found' });
    });
    await page.goto(base + Q, { waitUntil: 'load' });
    if (tok) await page.evaluate(function () { localStorage.setItem('atlas-edit-token', 'test-token'); });
    return page;
  };
  var list = async function (page) { if (!(await page.$('#m2-list .m2-map:visible'))) await page.click('.m2-ri[data-win="list"]'); await page.waitForSelector('#m2-list .m2-map', { state: 'visible', timeout: 30000 }); };
  var load = async function (page, h) { await page.goto('about:blank'); await page.goto(await mapAddr.url(base + Q + (h ? '#' + h : '')), { waitUntil: 'load' }); await settle(page, 6000); };   // a full load each time: an address differing by its # alone would not reload the page
  var row = async function (page, id) { await list(page); return page.$('#m2-list .m2-map[data-key~="' + id + '"]'); };
  var menuOf = async function (page, id) {
    var x = await row(page, id); if (!x) return ['(no row)'];
    await x.scrollIntoViewIfNeeded(); await x.click({ button: 'right' }); await settle(page, 300);
    var l = await page.$$eval('.m2-cx[role="menu"] > *', function (l) { return l.map(function (x) { return x.tagName === 'BUTTON' ? x.textContent.trim() : x.classList.contains('m2-cx-sub') ? x.firstChild.textContent.trim() : '|'; }); });
    await page.keyboard.press('Escape'); await settle(page, 200); return l;
  };
  var pick = async function (page, id, item) {
    var x = await row(page, id); await x.scrollIntoViewIfNeeded(); await x.click({ button: 'right' }); await settle(page, 300);
    var bs = await page.$$('.m2-cx[role="menu"] > button');
    for (var i = 0; i < bs.length; i++) if ((await bs[i].textContent()).trim() === item) { await bs[i].click(); return true; }
    await page.keyboard.press('Escape'); return false;
  };
  var count = function (page, id) { return page.$$eval('#m2-list .m2-map', function (l, id) { return l.filter(function (x) { return x.dataset.stem === id; }).length; }, id); };
  var sw = function (page) { return page.$$eval('#m2-list .m2-spaces button', function (l) { return l.map(function (x) { return x.textContent + (x.getAttribute('aria-pressed') === 'true' ? '*' : ''); }).join(' '); }); };
  var edOn = async function (page) { await page.waitForFunction(function () { return !!document.querySelector('.m2-editing'); }, null, { timeout: 15000 }).catch(function () {}); await settle(page, 1000); };   // E: editing once the editor has the map
  var on = function (page) { return page.evaluate(function () { var c = document.querySelector('#m2-list .m2-map.m2-on'); return c && c.dataset.stem; }); };
  var exts = function (page) { return page.$$eval('#m2-list .m2-map', function (l) { return l.filter(function (r) { return !r.querySelector('.m2-fx'); }).length; }); };   // rows without their extension
  var marks = function (page) { return page.$$eval('#m2-list .m2-map .m2-draft', function (l) { return l.length; }); };
  var dot = function (page, id) { return page.$$eval('#m2-list .m2-map[data-key~="' + id + '"] .m2-draft', function (l) { return l.length; }); };
  var idx = await (await fetch(base + 'index.json')).json(), tpl = idx.filter(function (x) { return x.id === 'test-glycolysis-celldesigner'; })[0];
  sbTpl = idx.filter(function (x) { return /\.sbgn$/.test(((x.downloads || [])[0] || {}).url || '') && x.publicAt; })[0];
  if (sbTpl) {
    sbText = await (await fetch(new URL(sbTpl.downloads[0].url, base).href)).text();
    D.files['maps/' + ID4 + '.sbgn'] = sbText; D.files['maps/' + ID4 + '.md'] = page0('Space test SBGN', 'public: "' + PN4 + '"\npublished: "' + head() + '"\n'); commit('sbgn');
  }
  extra = [Object.assign({}, tpl, { id: PN, stem: PN, title: 'Space test map', topic: 'Space test map', group: 'Space test', tag: 'public', published: true, publicAt: c0, editPath: '', order: 1 }),
    Object.assign({}, tpl, { id: ID3, stem: ID3, title: 'Space test same', topic: 'Space test same', group: 'Space test', tag: 'public', published: true, publicAt: c0, editPath: '', order: 2 })];
  if (sbTpl) extra.push(Object.assign({}, sbTpl, { id: PN4, stem: PN4, title: 'Space test SBGN', topic: 'Space test SBGN', group: 'Space test', tag: 'public', published: true, publicAt: head(), editPath: '', order: 3 }));

  var tabsAt = function (page) { return page.evaluate(function () {
    var s = document.querySelector('#m2-list .m2-space-sw'); if (!s) return null;
    var bs = [].slice.call(s.querySelectorAll('button')), on = s.querySelector('button[aria-pressed="true"]');
    var d = s.querySelector('svg > path:last-of-type').getAttribute('d'), x = parseFloat(d.split('H')[1]);
    return { names: bs.map(function (b) { return b.textContent + (b.getAttribute('aria-pressed') === 'true' ? '*' : ''); }).join(' '),
      line: Math.abs(x + 7 - on.offsetLeft) < 2, moved: bs.some(function (b) { return b.style.transform || b.hasAttribute('data-dx') || b.classList.contains('m2-tab-drag'); }) };
  }); };
  var drag = async function (page, name, by, steps) {
    var b = await page.$('#m2-list .m2-space-sw button[data-space]:has-text("' + name + '")'), r = await b.boundingBox();
    await page.mouse.move(r.x + r.width / 2, r.y + r.height / 2); await page.mouse.down();
    for (var i = 1; i <= (steps || 10); i++) await page.mouse.move(r.x + r.width / 2 + by * i / (steps || 10), r.y + r.height / 2 + 1);
    await page.mouse.up(); await settle(page, 800);
  };
  var page = await mk(true);
  await load(page, PN); await list(page);
  var t = await tabsAt(page);
  ok('1. Website then GitHub, Website open', t && t.names === 'Website* GitHub', JSON.stringify(t));
  var w = (await (await page.$('#m2-list .m2-space-sw button[data-space="site"]')).boundingBox()).width;
  await drag(page, 'GitHub', -w * 0.6);
  t = await tabsAt(page);
  ok('2. GitHub dragged past the middle (0.6 of a tab): GitHub Website, Website still open', t.names === 'GitHub Website*', JSON.stringify(t));
  ok('2. the outline round the open tab where it stands, nothing left mid-drag', t.line && !t.moved, JSON.stringify(t));
  ok('2. still the site\'s map', (await count(page, PN)) === 1);
  await load(page, PN); await list(page); t = await tabsAt(page);
  ok('3. a reload keeps the order', t && t.names === 'GitHub Website*', JSON.stringify(t));
  await page.click('#m2-list .m2-space-sw button[data-space="mine"]'); await settle(page, 3000); t = await tabsAt(page);
  ok('4. a click switches', t.names === 'GitHub* Website' && t.line, JSON.stringify(t));
  await drag(page, 'Website', 3, 3); await settle(page, 2500); t = await tabsAt(page);
  ok('4. a press moved 3 px is a click', t.names === 'GitHub Website*' && t.line, JSON.stringify(t));
  await drag(page, 'Website', -w * 0.3); t = await tabsAt(page);
  ok('5. less than half way: the order unchanged, back in place', t.names === 'GitHub Website*' && t.line && !t.moved, JSON.stringify(t));
  await drag(page, 'Website', -w * 0.6); t = await tabsAt(page);
  ok('6. the open tab dragged: Website GitHub, Website still open', t.names === 'Website* GitHub' && t.line && !t.moved, JSON.stringify(t));
  ok('No script error', !errs.length, errs.join(' | '));
  await b.close();
  console.log(bad ? bad + ' WRONG' : 'all ok');
  process.exit(bad ? 1 : 0);
})();
