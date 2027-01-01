// A map file of the data repository with no page beside it (maps/<id>.sbgn alone: a file saved back by an open editor
// after its page went, or pushed from outside), and the wheel beside the map. GitHub played by this script, as in
// tests/website-delete-next.js; the GitHub tab with a token.
//   1. The file alone is in the GitHub tab's list.
//   2. Delete map on its right-click: no "not deleted" message, its page made (maps/<id>.md, deleted: and its name),
//      the row in Deleted and not back in the list after the page reads the repository again.
//   3. Restore from Deleted: back in the list, the page's deleted: gone.
//   4. The wheel over the list's column below its last row, over the icons, and over a message window: the page does
//      not move. The wheel over the list itself while it scrolls: the list moves, the page does not.
//   No script error.
//   node tests/pageless-delete.js [base address] [--local]
// --local: the editor and the viewer of the working tree routed into the live page (the page's changes since REV,
// default HEAD), as tests/website-delete-next.js
var mapAddr = require('./lib/map-id.js');
var settle = require('./lib/settle.js');   // waits for the page's pending work, the fixed time its limit
var { chromium } = require('playwright'), crypto = require('crypto'), path = require('path'), cp = require('child_process');
var Q = '?style=site-and-my-maps';
var base = process.argv[2] && process.argv[2][0] !== '-' ? process.argv[2] : 'https://viewer-source.github.io/', local = process.argv.indexOf('--local') > 0, here = path.join(__dirname, '..');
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
  var b = await chromium.launch(), errs = [], dialogs = [], bad = 0;
  var ok = function (what, v, more) { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + what + (more && !v ? '  ' + more : '')); };
  var sbx = await (await fetch(base + 'downloads/test-colour-glycolysis-sbgn.sbgn')).text();
  if (!/<sbgn/.test(sbx)) { console.log('WRONG the test map was not read from the site'); process.exit(1); }
  var F = { 'maps/bare-one.sbgn': sbx, 'maps/paged-one.sbgn': sbx, 'maps/paged-one.md': '---\ntitle: "Paged one"\ntopic: "Paged one"\ngroup: ""\norder: 1\n---\n' };
  var n = 0;
  var ctx = await b.newContext({ viewport: { width: 1400, height: 800 } }), page = await ctx.newPage();
  page.on('pageerror', function (e) { errs.push(e.message); });
  page.on('dialog', function (d) { dialogs.push(d.message()); d.accept().catch(function () {}); });
  if (local) {
    var ed = require('./editor-now.js')(here), hunks = viewerHunks();
    await page.route(/\/editor\/editor\.js/, function (r) { r.fulfill({ contentType: 'application/javascript', body: ed }); });
    await page.route(function (u) { return u.href.split('#')[0].split('?')[0] === base.split('#')[0]; }, async function (r) {
      var res = await r.fetch(), t = await res.text(), miss = 0;
      hunks.forEach(function (h) { if (t.indexOf(h[0]) < 0) miss++; else t = t.replace(h[0], function () { return h[1]; }); });
      if (miss) console.log('WRONG the viewer\'s changes did not apply to the page (' + miss + ' of ' + hunks.length + ')');
      r.fulfill({ response: res, body: t, headers: Object.assign({}, res.headers(), { 'content-type': 'text/html; charset=utf-8' }) });
    });
  }
  await page.route('https://api.github.com/**', async function (route) {
    var r = route.request(), u = new URL(r.url()), m = u.pathname.match(/^\/repos\/([^/]+\/[^/]+)(\/.*)?$/), meth = r.method();
    var json = function (s, x) { return route.fulfill({ status: s, contentType: 'application/json', body: JSON.stringify(x) }); };
    if (!m) return json(404, {});
    var site = /\.github\.io$/.test(m[1]), rest = m[2] || '';
    if (/dispatches$/.test(rest)) return route.fulfill({ status: 204, body: '' });
    if (rest === '') return json(200, { permissions: { push: true } });
    if (site) return json(404, { message: 'Not Found' });
    if (u.searchParams.get('ref') === 'click-data') return json(404, { message: 'No commit found' });
    if (rest === '/git/ref/heads/main') return json(200, { object: { sha: 'c' + n } });
    if (rest === '/contents/maps') return json(200, Object.keys(F).filter(function (p) { return /^maps\/[^/]+$/.test(p); }).map(function (p) { return { name: p.split('/')[1], path: p, type: 'file', sha: gitSha(F[p]) }; }));
    var cf = rest.match(/^\/contents\/(.+)$/);
    if (cf && meth === 'PUT') {
      var p = decodeURIComponent(cf[1]), d = JSON.parse(r.postData());
      if (F[p] != null && d.sha !== gitSha(F[p])) return json(409, { message: 'sha does not match' });
      if (F[p] == null && d.sha) return json(422, { message: 'sha given for a new file' });
      F[p] = Buffer.from(d.content, 'base64').toString('utf8'); n++;
      return json(200, { content: { sha: gitSha(F[p]) } });
    }
    if (cf) {
      var p2 = decodeURIComponent(cf[1].split('?')[0]); if (F[p2] == null) return json(404, { message: 'Not Found' });
      if (/raw/.test(r.headers().accept || '')) return route.fulfill({ status: 200, contentType: 'text/plain', body: F[p2] });
      return json(200, { sha: gitSha(F[p2]), content: Buffer.from(F[p2]).toString('base64') });
    }
    return json(404, { message: 'Not Found' });
  });
  await page.goto(base + Q, { waitUntil: 'load' });
  await page.evaluate(function () { localStorage.setItem('atlas-edit-token', 'test-token'); localStorage.setItem('atlas-space', 'mine'); localStorage.setItem('atlas-say-test', '1'); });
  await page.goto(await mapAddr.url(base + Q + '#paged-one'), { waitUntil: 'load' }); await settle(page, 7000);
  if (!(await page.$('#m2-list .m2-map:visible'))) await page.click('.m2-ri[data-win="list"]');
  await page.waitForSelector('#m2-list .m2-map', { state: 'visible', timeout: 30000 });
  var row = function (id, binned) { return page.$('#m2-list .m2-map' + (binned ? '.m2-binned' : ':not(.m2-binned)') + '[data-key~="' + id + '"]').then(function (x) { return !!x; }); };
  var said = function () { return page.evaluate(function () { return (window.m2Messages ? window.m2Messages.list() : []).map(function (e) { return e.text; }).join(' / '); }); };   // every message, wherever shown (msgs.js)

  // 1. (the list's rows come in as GitHub's listing answers: waited for, not read at once)
  await page.waitForSelector('#m2-list .m2-map[data-key~="bare-one"]', { state: 'attached', timeout: 20000 }).catch(function () {});
  ok('1. the file with no page in the list', await row('bare-one'));
  // 2.
  var x = await page.$('#m2-list .m2-map[data-key~="bare-one"]'); await x.scrollIntoViewIfNeeded(); await x.click({ button: 'right' }); await settle(page, 300);
  await page.click('.m2-cx[role="menu"] > button:text-is("Delete map")'); await settle(page, 5000);
  var s = await said();
  ok('2. no "not deleted" message', !/not deleted/.test(s + dialogs.join(' ')), s + dialogs.join(' '));
  var md = F['maps/bare-one.md'] || '';
  ok('2. its page made, deleted: and its name in it', /^---\n/.test(md) && /^deleted: /m.test(md) && /^title: "bare-one"/m.test(md), JSON.stringify(md));
  ok('2. its file untouched', F['maps/bare-one.sbgn'] === sbx);
  await page.evaluate(function () { return window.dispatchEvent(new Event('focus')); }); await settle(page, 6000);
  ok('2. the row not back in the list', !(await row('bare-one')));
  // 3.
  var deleted = await page.$('#m2-list .m2-group[data-group="Deleted"], #m2-list [data-bin], #m2-list .m2-gh-bin');
  if (deleted) { await deleted.click(); await settle(page, 500); }
  var br = await page.$('#m2-list .m2-map.m2-binned[data-key~="bare-one"]');
  if (br) {
    await br.scrollIntoViewIfNeeded(); await br.click({ button: 'right' }); await settle(page, 300);
    var rb = await page.$('.m2-cx[role="menu"] > button:text-is("Restore")');
    if (rb) { await rb.click(); await settle(page, 5000); }
    ok('3. Restore: back in the list, deleted: out of its page', (await row('bare-one')) && !/^deleted: /m.test(F['maps/bare-one.md'] || ''), JSON.stringify(F['maps/bare-one.md']));
  } else ok('3. the row in Deleted', false, 'not found');

  // 4. the wheel
  var top = function () { return page.evaluate(function () { return window.scrollY; }); };
  // the page fits the window at every size (nothing for the wheel to move): made longer for the test's
  // sake, so the wheel's guards are still tried where a page could move
  await page.evaluate(function () { if (document.documentElement.scrollHeight <= innerHeight) { var s = document.createElement('div'); s.id = 'room-test'; s.style.height = '1200px'; document.body.appendChild(s); } });
  await page.evaluate(function () { window.scrollTo(0, 0); });
  // a list as long as the column leaves no room under its last row inside the window (a pointer below the window is no
  // place a person can put the wheel): held shorter for the test's sake
  await page.evaluate(function () { var l = document.getElementById('m2-list'), r = l.getBoundingClientRect(); if (r.bottom + 40 > innerHeight) l.style.maxHeight = Math.max(60, innerHeight - r.top - 120) + 'px'; });
  var nav = await page.evaluate(function () {
    var l = document.getElementById('m2-list').getBoundingClientRect(), n = document.querySelector('.m2-nav').getBoundingClientRect(), r = document.getElementById('m2-rail').getBoundingClientRect();
    return { lx: l.left + l.width / 2, ly: l.top + Math.min(l.height / 2, 60), below: Math.min(l.bottom + 20, n.bottom - 5, innerHeight - 5), bx: n.left + n.width / 2, rx: r.left + r.width / 2, ry: r.top + r.height / 2, room: document.documentElement.scrollHeight > window.innerHeight };
  });
  ok('4. the page longer than the window (else nothing to test)', nav.room);
  await page.mouse.move(nav.bx, nav.below); await page.mouse.wheel(0, 400); await settle(page, 400);
  ok('4. the wheel below the list\'s last row: the page stays', (await top()) === 0, String(await top()));
  await page.mouse.move(nav.rx, nav.ry); await page.mouse.wheel(0, 400); await settle(page, 400);
  ok('4. the wheel over the icons: the page stays', (await top()) === 0, String(await top()));
  await page.evaluate(function () { document.getElementById('m2-list').style.maxHeight = ''; });
  // the list made to scroll: held lower than its rows for the test's sake
  await page.evaluate(function () { var l = document.getElementById('m2-list'); l.style.maxHeight = '40px'; });
  await page.mouse.move(nav.lx, await page.evaluate(function () { return document.getElementById('m2-list').getBoundingClientRect().top + 15; }));
  var before = await page.evaluate(function () { return document.getElementById('m2-list').scrollTop; });
  await page.mouse.wheel(0, 60); await settle(page, 400);
  var after = await page.evaluate(function () { return document.getElementById('m2-list').scrollTop; });
  ok('4. the wheel over a list that scrolls: the list moves', after > before, before + ' -> ' + after);
  for (var i = 0; i < 10; i++) { await page.mouse.wheel(0, 400); await settle(page, 80); }
  ok('4. ... and past its end the page stays', (await top()) === 0, String(await top()));
  await page.evaluate(function () { document.getElementById('m2-list').style.maxHeight = ''; });
  await page.evaluate(function () { var v = document.createElement('div'); v.className = 'm2-me-veil'; v.id = 'veil-test'; v.innerHTML = '<div class="m2-ask m2-say"><p>Test.</p></div>'; document.body.appendChild(v); });
  await page.mouse.move(60, 700); await page.mouse.wheel(0, 400); await settle(page, 400);
  ok('4. the wheel over a message window\'s veil: the page stays', (await top()) === 0, String(await top()));
  await page.evaluate(function () { document.getElementById('veil-test').remove(); });

  ok('no script error', !errs.length, errs.join(' | '));
  await b.close();
  console.log(bad ? bad + ' wrong' : 'all ok');
  process.exit(bad ? 1 : 0);
})().catch(function (e) { console.log('WRONG ' + e.stack); process.exit(1); });
