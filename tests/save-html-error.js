// A save answered by a page that is not GitHub's JSON (a proxy's 502 or 503 page, a network's sign-in page answered
// 200): taken as a lost connection (core.js answer), so the map waits in the outbox with the grey Offline line and is sent
// when the connection is back; never said in red as a fault of the code with the page's text. GitHub is played by this
// script (a repository in memory, as tests/offline.js).
//   node tests/save-html-error.js [base address] [--local]
// --local: the editor of the working tree routed into the live page.
// Parts: A every answer a 502 HTML page; B the connection back sends it; C a save answered 200 with an HTML page; D back.
var mapAddr = require('./lib/map-id.js');
var settle = require('./lib/settle.js');
require('./lib/side-left.js');
var { chromium } = require('playwright'), crypto = require('crypto'), path = require('path');
var M = require('./lib/messages.js');
require('./lib/show-hidden.js');
var args = process.argv.slice(2), local = args.indexOf('--local') >= 0;
var base = args.filter(function (a) { return a[0] !== '-'; })[0] || 'https://viewer-source.github.io/';
var here = path.join(__dirname, '..');
var gitSha = function (t) { var b = Buffer.from(t, 'utf8'); return crypto.createHash('sha1').update(Buffer.concat([Buffer.from('blob ' + b.length + '\0'), b])).digest('hex'); };
var ID = 'test-glycolysis-graphml', FILE = 'maps/test-glycolysis-graphml.graphml';
var PAGE = '<html><head><title>502 Bad Gateway</title></head><body><center><h1>502 Bad Gateway</h1></center></body></html>';
var bad = 0;
function ok(what, v, more) { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + what + (more ? '  ' + more : '')); }
(async function () {
  var b = await chromium.launch(), ctx = await b.newContext({ viewport: { width: 1400, height: 900 } }), page = await ctx.newPage();
  var S = { net: 'up', files: {}, puts: 0, errs: [] }, f = S.files;
  page.on('pageerror', function (e) { S.errs.push(e.message); });
  if (local) {
    var ed = require('./editor-now.js')(here);
    await page.route(/\/editor\/editor\.js/, function (r) { r.fulfill({ contentType: 'application/javascript', body: ed }); });
  }
  f['maps/test-glycolysis-graphml.md'] = '---\ntitle: "Glycolysis"\ntopic: "Glycolysis"\ngroup: "GraphML"\norder: 1\n---\n';
  await page.route('https://api.github.com/**', async function (route) {
    var r = route.request(), u = new URL(r.url()), m = u.pathname.match(/^\/repos\/[^/]+\/[^/]+(\/.*)?$/), rest = m ? m[1] || '' : '', meth = r.method();
    var json = function (s, o) { return route.fulfill({ status: s, contentType: 'application/json', body: JSON.stringify(o) }); };
    if (S.net === 'html502') return route.fulfill({ status: 502, contentType: 'text/html', body: PAGE });
    if (!m) return json(404, {});
    if (/dispatches$/.test(rest)) return route.fulfill({ status: 204, body: '' });
    if (rest === '') return json(200, { permissions: { push: true } });
    if (rest === '/contents/maps') return json(200, Object.keys(f).filter(function (p) { return /^maps\/[^/]+$/.test(p); }).map(function (p) { return { name: p.slice(5), path: p, type: 'file', sha: gitSha(f[p]) }; }));
    var c = rest.match(/^\/contents\/(.+)$/);
    if (c && meth === 'PUT') {
      if (S.net === 'html200') return route.fulfill({ status: 200, contentType: 'text/html', body: '<html><body>Sign in to this network</body></html>' });
      var p = decodeURIComponent(c[1]).split('?')[0], d = JSON.parse(r.postData());
      if (f[p] != null && d.sha !== gitSha(f[p])) return json(409, { message: 'test: sha does not match' });
      f[p] = Buffer.from(d.content, 'base64').toString('utf8'); S.puts++;
      return json(200, { content: { sha: gitSha(f[p]) } });
    }
    if (c) {
      var p2 = decodeURIComponent(c[1]).split('?')[0];
      if (f[p2] == null) {
        var mm = /^maps\/([^/]+)$/.exec(p2), pub = mm && !/\.md$/.test(p2) ? await ctx.request.get(new URL('/downloads/' + mm[1], base).href).catch(function () { return null; }) : null;
        if (pub && pub.ok()) f[p2] = await pub.text(); else return json(404, { message: 'Not Found' });
      }
      if (/raw/.test(r.headers().accept || '')) return route.fulfill({ status: 200, contentType: 'text/plain', body: f[p2] });
      return json(200, { sha: gitSha(f[p2]), content: Buffer.from(f[p2]).toString('base64') });
    }
    return json(404, { message: 'Not Found' });
  });
  var red = function () { return M.status(page); };
  var edLine = function () { return M.waiting(page); };
  var box = function () { return page.evaluate(function () { return new Promise(function (res) { var q = indexedDB.open('atlas-outbox'); q.onupgradeneeded = function () { q.result.createObjectStore('saves'); }; q.onsuccess = function () { var g = q.result.transaction('saves').objectStore('saves').getAll(); g.onsuccess = function () { var o = {}; g.result.forEach(function (r) { o[r.id] = r; }); q.result.close(); res(o); }; }; q.onerror = function () { res({}); }; }); }); };
  var edit = async function () {   // everything selected and stepped right, the Edit window left open
    if (!(await page.$('#m2-ed-undo:not([disabled])'))) await page.click('.m2-ri[data-win="edit"]');
    await page.waitForSelector('#m2-ed-undo:not([disabled])', { state: 'attached', timeout: 30000 }); await settle(page, 1500);
    await page.mouse.click(1000, 800); await page.keyboard.press('Control+A'); await page.keyboard.press('ArrowRight'); await settle(page, 400); await page.keyboard.press('Escape');
  };
  var online = function () { return page.evaluate(function () { dispatchEvent(new Event('online')); }); };

  await page.goto(base, { waitUntil: 'load' });
  await page.evaluate(function () { localStorage.clear(); localStorage.setItem('atlas-edit-token', 'test-token'); localStorage.setItem('atlas-edit-level', 'full'); indexedDB.deleteDatabase('atlas-outbox'); });
  await page.goto(await mapAddr.url(base + '#' + ID), { waitUntil: 'load' }).catch(function () {});
  await page.waitForSelector('.m2-ri[data-win="edit"]', { state: 'attached', timeout: 30000 }); await settle(page, 3000);
  await edit(); await settle(page, 5000);
  var t0 = f[FILE], KEY = await mapAddr.hash(page, ID);   // the outbox keeps a save under the map's key in the list, its ID
  ok('setup: a move made while connected is saved on GitHub', S.puts === 1 && !!t0, 'saves ' + S.puts);

  var parts = [['A', 'html502', 'every answer a 502 HTML page'], ['C', 'html200', 'the save answered 200 with an HTML page']];
  for (var i = 0; i < parts.length; i++) {
    var P = parts[i], was = f[FILE];
    console.log('# ' + P[0] + ': ' + P[2]);
    S.net = P[1];
    await edit(); await settle(page, 5000);
    var k = (await box())[KEY];
    ok(P[0] + ' kept in this browser, on the version GitHub has', !!k && k.text !== was && k.sha === gitSha(was));
    ok(P[0] + ' no red line (no fault of the code said)', !(await red()), await red());
    ok(P[0] + ' the grey Offline line', /^Offline: changes to 1 map kept in this browser, sent when back online\.$/.test(await edLine()), await edLine());
    ok(P[0] + ' GitHub has not got it', f[FILE] === was);
    console.log('# ' + String.fromCharCode(P[0].charCodeAt(0) + 1) + ': the connection back');
    S.net = 'up'; await online(); await settle(page, 4000);
    ok(String.fromCharCode(P[0].charCodeAt(0) + 1) + ' GitHub has the move', !!k && f[FILE] === k.text);
    ok(String.fromCharCode(P[0].charCodeAt(0) + 1) + ' nothing waits', !Object.keys(await box()).length);
    await settle(page, 7000);
    ok(String.fromCharCode(P[0].charCodeAt(0) + 1) + ' the line gone, no red', !(await edLine()) && !(await red()), (await edLine()) + ' / ' + (await red()));
  }
  ok('no error on the page', !S.errs.length, S.errs.join(' | '));
  await b.close();
  console.log(bad ? bad + ' WRONG' : 'all ok');
  process.exit(bad ? 1 : 0);
})().catch(function (e) { console.log('WRONG ' + (e && e.stack || e)); process.exit(1); });
