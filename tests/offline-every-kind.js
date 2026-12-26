// Every kind of map with the connection off, live with the site's worker: opened and edited as a person on a flight would.
//   T, with a token, the demo, a site whose maps on GitHub are not all published (the GitHub tab; GitHub played by this script, as tests/github-groups.js):
//     online the list read and one map opened; then offline (the browser offline, GitHub's requests failing) and a reload:
//     the page opens, the GitHub tab lists its maps, none grey; the map opened before and a map never opened both draw;
//     editing starts on the one never opened, a move is kept in the outbox, no red line; a second reload keeps it.
//   N, no token: a map added from a file (kept in this browser) and a Website-tab map; offline and a reload: the added map
//     draws and editing starts on it, no red line; how many Website-tab maps never opened the worker kept ahead (their
//     pictures), one of them drawn; any grey one says Not available offline.
//   The site's stylesheets are served with no-store, as the browser's cache holds them once the server's 10 minutes
//   (max-age=600) are past: offline they come from the worker alone, which keeps them on the first visit too.
//   No page error.
//   node tests/offline-every-kind.js [base address] [--local]
// --local: the editor and the viewer of the working tree routed into the live page and its worker's fetches (REV the
// release the live page is, default HEAD).
var mapAddr = require('./lib/map-id.js');
var { chromium } = require('playwright'), crypto = require('crypto'), clip = require('./lib/clip.js');
var path = require('path'), cp = require('child_process'), local = process.argv.indexOf('--local') > 0, here = path.join(__dirname, '..');
function viewerHunks() {
  var d = cp.execFileSync('git', ['diff', '-U2', process.env.REV || 'HEAD', '--', '_includes/atlas-app.html'], { cwd: here, maxBuffer: 1 << 26 }).toString();
  return d.split(/\n(?=@@ )/).slice(1).map(function (h) {
    var o = [], n = [];
    h.split('\n').slice(1).forEach(function (l) { if (l[0] === ' ') { o.push(l.slice(1)); n.push(l.slice(1)); } else if (l[0] === '-') o.push(l.slice(1)); else if (l[0] === '+') n.push(l.slice(1)); });
    var liquid = function (t) { return t.replace(/\{\{ include\.index \| relative_url \}\}/g, scope + 'index.json'); };   // as the demo's page renders it
    return [liquid(o.join('\n')), liquid(n.join('\n'))];
  });
}
require('./lib/side-left.js');
var M = require('./lib/messages.js');
var base = process.argv.slice(2).filter(function (a) { return a[0] !== '-'; })[0] || 'https://viewer-source.github.io/';
var scope = new URL(base).pathname, bad = 0;
function ok(what, v, more) { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + what + (more ? '  ' + more : '')); }
function wait(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
var gitSha = function (t) { var b = Buffer.from(t, 'utf8'); return crypto.createHash('sha1').update(Buffer.concat([Buffer.from('blob ' + b.length + '\0'), b])).digest('hex'); };
(async function () {
  var b = await chromium.launch(), errs = [];
  var ed = local ? require('./editor-now.js')(here) : null, hunks = local ? viewerHunks() : [];
  var mk = async function (token, S, files) {
    var ctx = await b.newContext({ viewport: { width: 1400, height: 900 } });
    await ctx.addInitScript(function () { try { localStorage.setItem('atlas-sw-test', '1'); } catch (e) {} });
    var site = new URL(base).origin;
    // routed on the context, so the worker's own fetches go the same way; with the connection off, as no network
    await ctx.route(function (u) { return u.origin === site && /\.css$/.test(u.pathname); }, async function (r) {
      if (S.down) return r.abort('internetdisconnected');
      try { var res = await r.fetch(), h = Object.assign({}, res.headers(), { 'cache-control': 'no-store' }); delete h.age; delete h.expires; r.fulfill({ response: res, headers: h }); } catch (e) { r.abort().catch(function () {}); }
    });
    if (local) {
      await ctx.route(function (u) { return u.origin === site && /\/editor\/editor\.js$/.test(u.pathname); }, function (r) {
        if (S.down) return r.abort('internetdisconnected');
        r.fulfill({ contentType: 'application/javascript', body: ed });
      });
      await ctx.route(function (u) { return u.origin === site && (u.pathname === scope || u.pathname === scope + 'index.html'); }, async function (r) {
        if (S.down) return r.abort('internetdisconnected');
        try {
          var res = await r.fetch(), t = await res.text();
          hunks.forEach(function (x) { if (t.indexOf(x[0]) >= 0) t = t.replace(x[0], function () { return x[1]; }); else if (!S.said) { S.said = 1; console.log('      --local: a hunk of atlas-app.html not found in the live page (REV)'); } });
          r.fulfill({ response: res, body: t, headers: Object.assign({}, res.headers(), { 'content-type': 'text/html; charset=utf-8' }) });
        } catch (e) { r.abort().catch(function () {}); }
      });
    }
    var page = await ctx.newPage();
    await page.route('https://api.github.com/**', async function (route) {
      if (S.down) return route.abort('internetdisconnected');
      var r = route.request(), u = new URL(r.url()), m = u.pathname.match(/^\/repos\/([^/]+\/[^/]+)(\/.*)?$/), meth = r.method();
      var json = function (s, x) { return route.fulfill({ status: s, contentType: 'application/json', body: JSON.stringify(x) }); };
      if (!m || !token) return json(404, {});
      var rest = m[2] || '';
      if (/\.github\.io$/.test(m[1])) return /runs$/.test(rest) ? json(200, { workflow_runs: [] }) : rest === '' ? json(200, { permissions: { push: true } }) : json(404, { message: 'Not Found' });
      if (/dispatches$/.test(rest)) return route.fulfill({ status: 204, body: '' });
      if (u.searchParams.get('ref') === 'click-data') return json(404, { message: 'No commit found' });
      if (rest === '') return json(200, { permissions: { push: true } });
      if (rest === '/contents/maps') return json(200, Object.keys(files).filter(function (p) { return /^maps\/[^/]+$/.test(p); }).map(function (p) { return { name: p.slice(5), path: p, type: 'file', sha: gitSha(files[p]) }; }));
      var cf = rest.match(/^\/contents\/(.+)$/);
      if (cf && meth === 'PUT') { var p = decodeURIComponent(cf[1]), d = JSON.parse(r.postData()); files[p] = Buffer.from(d.content, 'base64').toString('utf8'); S.puts = (S.puts || 0) + 1; return json(200, { content: { sha: gitSha(files[p]) } }); }
      if (cf) {
        var p2 = decodeURIComponent(cf[1].split('?')[0]); if (files[p2] == null) return json(404, { message: 'Not Found' });
        if (/raw/.test(r.headers().accept || '')) return route.fulfill({ status: 200, contentType: 'text/plain', body: files[p2] });
        return json(200, { sha: gitSha(files[p2]), content: Buffer.from(files[p2]).toString('base64') });
      }
      return json(404, { message: 'Not Found' });
    });
    page.on('pageerror', function (e) { errs.push(e.message); });
    page.on('dialog', function (d) { d.accept().catch(function () {}); });
    var off = async function (v) {   // the connection off: the browser offline and the script's routes gone, so the site's worker answers as it would on a flight
      S.down = v; if (v) await page.unrouteAll({ behavior: 'ignoreErrors' }); await ctx.setOffline(v);
    };
    return { ctx: ctx, page: page, off: off };
  };
  var helpers = function (page) {
    var h = {};
    h.list = async function () { if (!(await page.$('#m2-list .m2-map:visible'))) await page.click('.m2-ri[data-win="list"]').catch(function () {}); await page.waitForSelector('#m2-list .m2-map', { state: 'visible', timeout: 30000 }); };
    h.rows = function () { return page.$$eval('#m2-list .m2-map', function (bs) { return bs.map(function (x) { return { id: x.dataset.stem, off: x.classList.contains('m2-off'), tip: x.getAttribute('data-tip') || '' }; }); }); };
    h.drawn = async function () {
      await page.waitForFunction(function () { var i = document.getElementById('m2-img'); return i && i.style.visibility !== 'hidden' && (i.naturalWidth > 0 || i.tagName.toLowerCase() === 'svg'); }, null, { timeout: 30000 }).catch(function () {});
      return page.evaluate(function () { var i = document.getElementById('m2-img'), n = document.getElementById('m2-offnote'); return !!i && i.style.visibility !== 'hidden' && (i.naturalWidth > 0 || i.tagName.toLowerCase() === 'svg') && !(n && /Not available/.test(n.textContent)); });
    };
    h.open = async function (id) { await page.click('#m2-list .m2-map[data-key~="' + id + '"]'); await wait(1500); return page.evaluate(function () { return location.hash; }); };
    h.edit = async function () {   // editing started, everything selected and stepped right
      await page.click('.m2-ri[data-win="edit"]');
      await page.waitForFunction(function () { return document.querySelector('.m2-editing'); }, null, { timeout: 30000 }).catch(function () {});
      var on = !!(await page.$('.m2-editing')); await wait(2000);
      if (on) { await page.mouse.click(1000, 800); await page.keyboard.press('Control+A'); await page.keyboard.press('ArrowRight'); await wait(400); await page.keyboard.press('Escape'); await wait(4000); }
      return on;
    };
    h.status = function () { return M.status(page).catch(function () { return ''; }); };
    h.stop = async function () { await page.evaluate(function () { var st = document.querySelector('#m2-ed-stop'); if (st && !st.hidden) st.click(); }); await wait(800); };
    h.box = function () { return page.evaluate(function () { return new Promise(function (res) { var q = indexedDB.open('atlas-outbox'); q.onupgradeneeded = function () { q.result.createObjectStore('saves'); }; q.onsuccess = function () { var g = q.result.transaction('saves').objectStore('saves').getAll(); g.onsuccess = function () { var o = {}; g.result.forEach(function (r) { o[r.id] = r; }); q.result.close(); res(o); }; }; q.onerror = function () { res({}); }; }); }); };
    h.kept = async function (paths, ms) {   // the worker's copies once they hold every path given (or ms passed)
      var t = Date.now(), k = [];
      do { k = await page.evaluate(function (sc) { return caches.open('offline-1:' + sc).then(function (c) { return c.keys(); }).then(function (ks) { return ks.map(function (k) { return new URL(k.url).pathname; }); }); }, scope).catch(function () { return []; }); if (paths.every(function (p) { return k.indexOf(p) >= 0; })) break; await wait(1000); } while (Date.now() - t < ms);
      return k;
    };
    h.worker = function () { return page.waitForFunction(function () { return navigator.serviceWorker && navigator.serviceWorker.controller; }, null, { timeout: 30000 }).then(function () { return true; }, function () { return false; }); };
    return h;
  };
  var tp = await b.newPage();
  await tp.goto(base, { waitUntil: 'load' });
  var gml = await tp.evaluate(function (u) { return fetch(u).then(function (r) { return r.text(); }); }, new URL('/downloads/test-acly-graphml.graphml', base).href);
  await tp.close();

  // T: the GitHub tab
  console.log('# T: with a token, the GitHub tab');
  var pg = function (t, g, o) { return '---\ntitle: ' + JSON.stringify(t) + '\ntopic: ' + JSON.stringify(t) + '\ngroup: ' + JSON.stringify(g) + '\norder: ' + o + '\n---\n'; };
  var files = { 'maps/priv-one.graphml': gml, 'maps/priv-one.md': pg('Private one', 'Private work', 1), 'maps/priv-two.graphml': gml, 'maps/priv-two.md': pg('Private two', 'Private work', 2) };
  var S = {}, T = await mk(true, S, files), page = T.page, h = helpers(page);
  await page.goto(base, { waitUntil: 'load' });
  await h.worker(); await h.kept([scope, '/index.json'], 60000);
  await page.evaluate(function () { localStorage.setItem('atlas-edit-token', 'test-token'); localStorage.setItem('atlas-space', 'mine'); });
  await page.reload({ waitUntil: 'load' });
  ok('T a worker controls the page', await h.worker());
  await page.waitForSelector('.m2-ri[data-win="edit"]', { state: 'attached', timeout: 30000 }); await wait(4000);
  await h.list();
  await page.click('.m2-space-sw button[data-space="mine"]').catch(function () {}); await wait(2000);
  await h.open('priv-one');
  ok('T online: the GitHub-tab map opened draws', await h.drawn());
  await wait(8000);   // the worker's copies and the private maps' read settle
  ok('T the page kept for offline', (await h.kept([scope, '/index.json', '/editor/editor.js'], 90000)).indexOf(scope) >= 0);
  await T.off(true);
  await page.reload({ waitUntil: 'domcontentloaded' }).catch(function (e) { ok('T reload offline', false, e.message); });
  await page.waitForSelector('.m2-ri[data-win="edit"]', { state: 'attached', timeout: 30000 }).catch(function () {}); await wait(4000);
  await h.list().catch(function () {});
  await page.click('.m2-space-sw button[data-space="mine"]').catch(function () {}); await wait(1500);
  var r = await h.rows(), mine = r.filter(function (x) { return /^priv-/.test(x.id); });
  ok('T offline: the page opens with the GitHub tab\'s maps', mine.length === 2, r.map(function (x) { return x.id; }).join());
  ok('T offline: none of them grey', mine.every(function (x) { return !x.off; }), JSON.stringify(mine));
  await h.open('priv-one');
  ok('T offline: the map opened before draws', await h.drawn());
  await h.open('priv-two');
  ok('T offline: a map never opened draws', await h.drawn());
  ok('T offline: editing starts on it', await h.edit());
  var st = await h.status();
  ok('T offline: no red line', !/did not load|not found|not kept|failed/i.test(st), st);
  var bx = await h.box();
  ok('T offline: the move kept in the outbox', Object.keys(bx).length === 1 && /priv-two/.test(JSON.stringify(Object.keys(bx).map(function (k) { return bx[k].path; }))), JSON.stringify(Object.keys(bx).map(function (k) { return bx[k].path; })));
  await h.stop();
  await page.reload({ waitUntil: 'domcontentloaded' }).catch(function () {});
  await wait(5000);
  ok('T offline, a second reload: the move still waits', Object.keys(await h.box()).length === 1);
  await T.ctx.close();

  // N: no token, a map added from a file and the Website tab
  console.log('# N: no token, a browser map and a Website-tab map');
  var S2 = {}, N = await mk(false, S2, {}); page = N.page; h = helpers(page);
  await page.goto(await mapAddr.url(base + '#test-glycolysis-graphml'), { waitUntil: 'load' });
  ok('N a worker controls the page', await h.worker());
  await page.waitForSelector('.m2-ri[data-win="edit"]', { state: 'attached', timeout: 30000 }); await wait(3000);
  await h.list();
  var before = (await h.rows()).map(function (x) { return x.id; });
  await clip.menuOn(page, '');   // the list's empty space: a map's menu has its own items only
  var ch = page.waitForEvent('filechooser');
  await page.click('.m2-cx button:text-is("Add map from file")');
  await (await ch).setFiles({ name: 'flight-map.graphml', mimeType: 'text/xml', buffer: Buffer.from(gml) });
  await wait(8000);
  var added = (await h.rows()).map(function (x) { return x.id; }).filter(function (x) { return before.indexOf(x) < 0; })[0];
  ok('N a map added from a file', !!added, added);
  await wait(8000);
  ok('N the page kept for offline', (await h.kept([scope, '/index.json', '/editor/editor.js'], 90000)).indexOf(scope) >= 0);
  await N.off(true);
  await page.reload({ waitUntil: 'domcontentloaded' }).catch(function (e) { ok('N reload offline', false, e.message); });
  await page.waitForSelector('.m2-ri[data-win="edit"]', { state: 'attached', timeout: 30000 }).catch(function () {}); await wait(4000);
  await h.list().catch(function () {});
  r = await h.rows();
  var a = r.filter(function (x) { return x.id === added; })[0];
  ok('N offline: the added map listed, not grey', !!a && !a.off);
  if (a) {
    await h.open(added);
    ok('N offline: it draws', await h.drawn());
    ok('N offline: editing starts on it', await h.edit());
    st = await h.status();
    ok('N offline: no red line', !/did not load|not found|not kept|failed/i.test(st), st);
    await h.stop();
  }
  var site = r.filter(function (x) { return before.indexOf(x.id) >= 0 && x.id !== 'test-glycolysis-graphml'; }), grey = site.filter(function (x) { return x.off; });
  console.log('      Website-tab maps never opened nor chosen: ' + (site.length - grey.length) + ' of ' + site.length + ' kept ahead by the worker (pictures), ' + grey.length + ' grey');
  ok('N offline: a grey Website-tab map says Not available offline', grey.every(function (x) { return /Not available offline/.test(x.tip); }));
  var w = site.filter(function (x) { return !x.off; })[0];
  if (w) { await h.open(w.id); ok('N offline: a Website-tab map never opened, kept ahead, draws', await h.drawn(), w.id); }
  await N.ctx.close();

  ok('no page error', !errs.length, errs.slice(0, 3).join(' | '));
  await b.close();
  console.log(bad ? bad + ' WRONG' : 'all ok');
  process.exit(bad ? 1 : 0);
})();
