// A map of the reader's sent to GitHub moves into a folder like any map: once GitHub has its file, the list shows it as
// the data repository's map (its maps/ listing), its row goes into the folder dropped on and its page maps/<id>.md is
// given the folder. A guard for the case reported on the Metabolism Regulation Atlas (a browser map that could not go
// into a folder): own.js movable leaves out a record with its site id, a row the list never shows once the file is
// listed. GitHub played by this script (its build never comes); one list (Default Edit).
//   1. A CellDesigner map added from a file with no token, then connected and reloaded: sent to GitHub, its page with no
//      folder, its row at the top.
//   2. Dragged by its name onto a site folder's heading: the heading lit while held; let go, its row in the folder, its
//      page's group that folder; still there 5 s on.
//   3. Cmd or Ctrl with Z: back at the top, its page's group empty again; with Shift: in the folder again.
//   4. Reloaded: still in the folder.
//   No script error.
//   node tests/sent-map-moves.js [base address] [--local]
// --local: the editor and the viewer of the working tree routed into the live page, as tests/new-folder-anywhere.js
var mapAddr = require('./lib/map-id.js');
var settle = require('./lib/settle.js');   // waits for the page's pending work, the fixed time its limit
var { chromium } = require('playwright'), crypto = require('crypto'), path = require('path'), cp = require('child_process'), clip = require('./lib/clip.js');
var Q = '?style=default-edit', MAP = 'glycolysis';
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
  var b = await chromium.launch(), errs = [], bad = 0, files = {};
  var ok = function (what, v, more) { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + what + (more && !v ? '  ' + more : '')); };
  var ctx = await b.newContext({ viewport: { width: 1500, height: 900 } }), page = await ctx.newPage();
  page.on('pageerror', function (e) { errs.push(e.message); });
  page.on('dialog', function (d) { d.accept().catch(function () {}); });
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
  var G = { n: 0, blobs: {}, trees: {}, head: 'c0', log: [], inline: [] }, LIMIT = 1e6;
  await page.route('https://api.github.com/**', async function (route) {
    var r = route.request(), u = new URL(r.url()), m = u.pathname.match(/^\/repos\/([^/]+\/[^/]+)(\/.*)?$/), meth = r.method();
    var json = function (s, x) { return route.fulfill({ status: s, contentType: 'application/json', body: JSON.stringify(x) }); };
    if (!m) return json(404, {});
    var rest = m[2] || '';
    if (meth !== 'GET') G.log.push(meth + ' ' + rest);
    if (/dispatches$/.test(rest)) return route.fulfill({ status: 204, body: '' });
    if (rest === '') return json(200, { permissions: { push: true } });
    if (/\.github\.io$/.test(m[1])) return json(404, { message: 'Not Found' });
    if (rest === '/git/ref/heads/main') return json(200, { object: { sha: G.head } });
    if (/^\/git\/commits\//.test(rest) && meth === 'GET') return json(200, { sha: G.head, tree: { sha: 't-' + G.head } });
    if (rest === '/git/blobs' && meth === 'POST') { var bs = 'b' + (++G.n); G.blobs[bs] = JSON.parse(r.postData()).content; return json(201, { sha: bs }); }
    if (rest === '/git/trees' && meth === 'POST') {
      var tr = JSON.parse(r.postData()).tree; tr.forEach(function (x) { if (x.content != null) G.inline.push(x.path); });
      var ts = 'tree' + (++G.n); G.trees[ts] = tr; return json(201, { sha: ts });
    }
    if (rest === '/git/commits' && meth === 'POST') { var cs = 'c' + (++G.n); G.trees[cs] = G.trees[JSON.parse(r.postData()).tree]; return json(201, { sha: cs }); }
    if (rest === '/git/refs/heads/main') { G.head = JSON.parse(r.postData()).sha; (G.trees[G.head] || []).forEach(function (x) { files[x.path] = x.content != null ? x.content : G.blobs[x.sha]; }); return json(200, { object: { sha: G.head } }); }
    if (rest === '/contents/maps') return json(200, Object.keys(files).filter(function (p) { return /^maps\/[^/]+$/.test(p) && !/\.json$/.test(p); }).map(function (p) { return { name: p.split('/')[1], path: p, type: 'file', sha: gitSha(files[p]) }; }));
    var cf = rest.match(/^\/contents\/(.+)$/);
    if (cf && meth === 'PUT') {
      var p = decodeURIComponent(cf[1]), d = JSON.parse(r.postData());
      if (files[p] != null && d.sha !== gitSha(files[p])) return json(409, { message: 'sha does not match' });
      files[p] = Buffer.from(d.content, 'base64').toString('utf8');
      return json(200, { content: { sha: gitSha(files[p]) } });
    }
    if (cf) {
      var p2 = decodeURIComponent(cf[1]).split('?')[0]; if (files[p2] == null) return json(404, { message: 'Not Found' });
      if (/raw/.test(r.headers().accept || '')) return route.fulfill({ status: 200, contentType: 'text/plain', body: files[p2] });
      return json(200, { sha: gitSha(files[p2]), content: Buffer.from(files[p2]).toString('base64') });
    }
    return json(404, { message: 'Not Found' });
  });
  await page.goto(base + Q, { waitUntil: 'load' });
  await page.evaluate(function () { localStorage.clear(); localStorage.setItem('atlas-edit-token', 'test-token'); localStorage.setItem('atlas-where-asked', '1'); });
  await page.goto(await mapAddr.url(base + Q + '#' + MAP), { waitUntil: 'load' });
  await page.waitForSelector('#m2-list .m2-map', { timeout: 30000 }); await settle(page, 3000);
  ok('one list, no tabs', !(await page.$('.m2-space-sw')));
  var groupOf = function (id) { return page.$eval('#m2-list .m2-map[data-key~="' + id + '"]', function (e) { return e.getAttribute('data-group') || ''; }).catch(function () { return null; }); };
  var lit = await page.$eval('#m2-list .m2-map.m2-on', function (e) { return e.dataset.stem; }).catch(function () { return null; });
  var F = lit && await groupOf(lit);
  ok('the map shown lit, in a folder', !!F, String(lit) + ' ' + F);
  if (!F) { await b.close(); console.log('1 wrong'); process.exit(1); }
  var head = function () { return page.$('#m2-list .m2-group[data-group="' + F + '"]'); };
  var cd = await (await fetch(base + 'downloads/test-glycolysis-celldesigner.xml')).text();
  if (!/<sbml/.test(cd)) { console.log('WRONG the test map was not read from the site'); process.exit(1); }
  // 1. added with no token (kept in this browser), then connected and reloaded: sent to GitHub
  await page.evaluate(function () { localStorage.removeItem('atlas-edit-token'); }); await page.reload({ waitUntil: 'load' }); await page.waitForSelector('#m2-list .m2-map'); await settle(page, 3000);
  await clip.menuOn(page, '');
  var ch = page.waitForEvent('filechooser'); ok('Add map from file', (await clip.pick(page, 'Add map from file')) === true);
  await (await ch).setFiles({ name: 'Sent map.xml', mimeType: 'text/xml', buffer: Buffer.from(cd) }); await settle(page, 4000);
  await page.evaluate(function () { localStorage.setItem('atlas-edit-token', 'test-token'); }); await page.reload({ waitUntil: 'load' }); await page.waitForSelector('#m2-list .m2-map'); await settle(page, 8000);
  var md = Object.keys(files).filter(function (p) { return /^maps\/sent-map.*\.md$/.test(p); })[0];
  ok('on GitHub, its page', !!md, Object.keys(files).join(' '));
  var MAP = await page.$$eval('#m2-list .m2-map', function (es) { var e = es.filter(function (e) { return /^Sent map/.test(e.textContent.trim()); })[0]; return e ? e.dataset.stem : null; }).catch(function () { return null; });
  ok('its row at the top', !!MAP && (await groupOf(MAP)) === '', String(MAP) + ' [' + (MAP && await groupOf(MAP)) + ']');
  if (!md || !MAP) { await b.close(); console.log('wrong'); process.exit(1); }
  var pageGroup = function () { var g = (files[md] || '').match(/^group:\s*(.*)$/m); return g ? JSON.parse(g[1]) : ''; };
  // 2. dragged onto the folder's heading
  var row = await page.$('#m2-list .m2-map[data-key~="' + MAP + '"]'); await row.scrollIntoViewIfNeeded();
  var rb = await (await row.$('.m2-name')).boundingBox(), x = rb.x + 10;
  await page.mouse.move(x, rb.y + rb.height / 2); await page.mouse.down();
  await page.mouse.move(x, rb.y + rb.height / 2 + 8, { steps: 3 });
  for (var k = 0; k < 400; k++) {
    var hb = await (await head()).boundingBox(), lb = await (await page.$('#m2-list')).boundingBox();
    if (hb.y > lb.y + 30 && hb.y + hb.height < lb.y + lb.height - 30) break;
    await page.mouse.move(x, hb.y < lb.y ? lb.y + 5 : lb.y + lb.height - 5, { steps: 2 }); await page.waitForTimeout(60);
  }
  for (var j = 0; j < 3; j++) { var h2 = await (await head()).boundingBox(); await page.mouse.move(x, h2.y + h2.height / 2, { steps: 3 }); await page.waitForTimeout(150); }
  ok('the heading lit while held', await (await head()).evaluate(function (e) { return e.classList.contains('m2-drop-into'); }));
  await page.mouse.up(); await settle(page, 3000);
  ok('let go: its row in ' + F, (await groupOf(MAP)) === F, await groupOf(MAP));
  ok('its page given the folder', pageGroup() === F, files[md]);
  await page.waitForTimeout(5000);
  ok('5 s on: still there', (await groupOf(MAP)) === F, await groupOf(MAP));
  // 3. undone and redone
  var K = process.platform === 'darwin' ? 'Meta' : 'Control';
  await page.keyboard.press(K + '+z'); await settle(page, 3000);
  ok('undone: at the top', (await groupOf(MAP)) === '', await groupOf(MAP));
  ok('undone: its page with no folder', pageGroup() === '', files[md]);
  await page.keyboard.press(K + '+Shift+z'); await settle(page, 3000);
  ok('redone: in ' + F, (await groupOf(MAP)) === F, await groupOf(MAP));
  ok('redone: its page given the folder', pageGroup() === F, files[md]);
  // 4. reloaded
  await page.reload({ waitUntil: 'load' }); await page.waitForSelector('#m2-list .m2-map'); await settle(page, 4000);
  ok('reloaded: still in ' + F, (await groupOf(MAP)) === F, await groupOf(MAP));
  var said = await page.evaluate(function () { return window.m2Messages ? window.m2Messages.list().map(function (m) { return m.text || String(m); }) : []; });
  ok('nothing said', !said.some(function (t) { return /Not on GitHub|moved in this browser only/.test(t); }), said.join(' | '));
  ok('no script error', errs.length === 0, errs.join(' | '));
  await b.close();
  console.log(bad ? bad + ' wrong' : 'all ok'); process.exit(bad ? 1 : 0);
})();
