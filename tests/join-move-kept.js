// A move made while the editor takes in a joined version is kept (the outage test's fault, 2 January 2027,
// notes/offline-first/build.md, Step 5): tab B saves a map that tab A changed on GitHub meanwhile; GitHub refuses it,
// the two versions are joined (core.js joinOpen) and the editor goes on from the joined version. GitHub's reads are held
// 3 s from the join's save, as on a slow connection, and B moves another node in that time. Wanted: the editor takes
// the move (it never goes dead meanwhile), and the move ends on GitHub with A's change and the join's.
// On the root page, Glycolysis (GraphML) moved by the arrow keys.
//   node tests/join-move-kept.js <base address> <clone of the site's data repository> [--local]
// --local: the editor of the working tree routed into the live page, to check before a release.
var mapAddr = require('./lib/map-id.js');
var settle = require('./lib/settle.js');   // waits for the page's pending work, the fixed time its limit
require('./lib/side-left.js');   // written for the Edit window in the list's place (Left)
var engine = require('playwright')[process.env.BROWSER || 'chromium'], fs = require('fs'), path = require('path');
var M = require('./lib/messages.js');   // the editor's messages, wherever they are shown
var NOISE = require('./lib/noise.js');   // what a browser reports that is no fault of the page
var base = process.argv[2] || 'https://viewer-source.github.io/';
var data = process.argv[3], local = process.argv.indexOf('--local') > 0;
if (!data) { console.log('usage: node tests/join-move-kept.js <base address> <clone of the data repository> [--local]'); process.exit(2); }
var MAP = 'test-glycolysis-graphml', bad = 0, ED = local ? require('./editor-now.js')(path.join(__dirname, '..')) : null;
var esb = require(require.resolve('esbuild', { paths: [path.join(__dirname, '..')] }));
var MG = { exports: {} }; new Function('module', 'exports', esb.transformSync(fs.readFileSync(path.join(__dirname, '../editor/src/merge.js'), 'utf8'), { format: 'cjs' }).code)(MG, MG.exports);
var ok = function (what, v, more) { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + what + (more ? '  ' + more : '')); };

function helpers(page) {
  var h = {};
  h.status = function () { return M.status(page); };
  h.now = function () { return page.evaluate(function () { var n = window.m2EditNow(); return n ? n.text : null; }); };
  h.edit = async function () {
    await page.waitForSelector('.m2-ri[data-win="edit"]', { timeout: 30000 });
    await page.click('.m2-ri[data-win="edit"]');
    await page.waitForFunction(function () { return !!(window.m2EditNow && window.m2EditNow()); }, null, { timeout: 30000 }); await settle(page, 1500);
  };
  h.move = async function (keys, nth) {   // nth: the nth node in view (0 the first)
    var c = await page.$$eval('#m2-img [data-n]', function (l, nth) { var k = 0; for (var g of l) { var r = g.getBoundingClientRect(); if (r.width > 20 && r.left > 300 && r.top > 100 && r.right < 1380 && r.bottom < 880 && k++ === (nth || 0)) return [r.left + r.width / 2, r.top + r.height / 2]; } return null; }, nth || 0);
    await page.keyboard.press('Escape'); await settle(page, 150);
    await page.mouse.click(c[0], c[1]); await settle(page, 300);
    for (var i = 0; i < 2; i++) { await page.keyboard.press(keys || 'Shift+ArrowRight'); await settle(page, 120); }
    await settle(page, 400);
  };
  h.open = async function () { await page.goto(await mapAddr.url(base + '#' + MAP), { waitUntil: 'load' }); await page.waitForSelector('.m2-ri[data-win="edit"]', { timeout: 30000 }); await settle(page, 1500); };
  h.listed = function (re) { return page.$$eval('#m2-list .m2-map', function (l, s) { var r = new RegExp(s, 'i'); return l.filter(function (e) { return r.test(e.textContent); }).length; }, re.source).catch(function () { return 0; }); };
  return h;
}
async function pages(ctx, n) {
  var out = [];
  for (var i = 0; i < n; i++) {
    var page = await ctx.newPage(), errs = [];
    page.on('pageerror', function (e) { if (!NOISE.test(e.message)) this.push(e.message); }.bind(errs)); page.on('console', function (m) { if (/TRACE/.test(m.text())) console.log('  page ' + m.text()); });
    out.push({ page: page, errs: errs, h: helpers(page) });
  }
  return out;
}
async function routeLocal(ctx) { if (ED) await ctx.route(/\/editor\/editor\.js/, function (r) { r.fulfill({ contentType: 'application/javascript', body: ED }); }); }

async function github(b) {
  var hold = 0, clash = 0, joinAt = 0;
  var ctx = await b.newContext({ viewport: { width: 1400, height: 900 } });
  await routeLocal(ctx);
  var sha = {}, body = {}, trees = [], blobs = {}, head = 'c0', n = 0;
  await ctx.route('https://api.github.com/**', async function (route) {
    var r = route.request(), u = new URL(r.url());
    if (joinAt && process.env.TRACE) console.log('  ' + (Date.now() - joinAt) + ' ms ' + r.method() + ' ' + u.pathname + u.search);
    var m = u.pathname.match(/^\/repos\/[^/]+\/[^/]+(\/.*)?$/), rest = m ? m[1] || '' : '';
    var json = function (s, o) { return route.fulfill({ status: s, contentType: 'application/json', body: JSON.stringify(o) }).catch(function () {}); };
    if (!m) return json(404, {});
    if (r.method() === 'GET' && Date.now() < hold && (/^\/git\/blobs\//.test(rest) || /glycolysis-graphml\.graphml/.test(rest))) await new Promise(function (res) { setTimeout(res, hold - Date.now()); });   // the map's reads held, as on a slow connection
    if (rest === '') return json(200, { permissions: { push: true } });
    if (rest === '/git/ref/heads/main') return json(200, { object: { sha: head } });
    if (/^\/git\/commits\//.test(rest) && r.method() === 'GET') return json(200, { sha: head, tree: { sha: 't-' + head } });
    if (rest === '/git/trees' && r.method() === 'POST') { var d0 = JSON.parse(r.postData()); trees.push(d0.tree); return json(201, { sha: 'tree' + (++n) }); }
    if (rest === '/git/commits' && r.method() === 'POST') return json(201, { sha: 'c' + (++n) });
    if (rest === '/git/refs/heads/main') { head = JSON.parse(r.postData()).sha; trees[trees.length - 1].forEach(function (x) { body[x.path] = x.content; }); return json(200, { object: { sha: head } }); }
    if (/^\/git\/blobs\//.test(rest) && r.method() === 'GET') {   // a version read by its sha, as the editor reads it
      var want = rest.slice(11), hit = Object.keys(sha).filter(function (k) { return sha[k] === want; })[0], t = hit ? body[hit] : blobs[want];
      return t == null ? json(404, { message: 'test: no such blob' }) : json(200, { sha: want, encoding: 'base64', content: hit ? Buffer.from(t, 'utf8').toString('base64') : t });
    }
    if (/^\/git\/blobs/.test(rest)) { var d1 = JSON.parse(r.postData()); var s = 'b' + (++n); blobs[s] = d1.content; return json(201, { sha: s }); }
    var c = rest.match(/^\/contents\/([^?]+)/);
    if (c && r.method() === 'PUT') {
      var p = decodeURIComponent(c[1]), d = JSON.parse(r.postData());
      if (sha[p] && d.sha !== sha[p]) { clash++; return json(409, { message: 'test: sha does not match' }); }
      body[p] = Buffer.from(d.content, 'base64').toString('utf8'); sha[p] = 'saved' + (++n);
      if (clash && !joinAt) { joinAt = Date.now(); hold = joinAt + 3000; }   // the join's save: GitHub's reads held 3 s from here
      return json(200, { content: { sha: sha[p] } });
    }
    if (c) {
      var p2 = decodeURIComponent(c[1]), f = path.join(data, p2);
      if (fs.existsSync(f) && fs.statSync(f).isDirectory()) return json(200, fs.readdirSync(f).map(function (x) { return { name: x, path: p2 + '/' + x, type: 'file' }; }));
      var text = body[p2] != null ? body[p2] : fs.existsSync(f) && fs.statSync(f).isFile() ? fs.readFileSync(f, 'utf8') : null;
      if (text == null) return json(404, { message: 'Not Found' });
      if (!sha[p2]) sha[p2] = 'start';
      if (/raw/.test(r.headers().accept || '')) return route.fulfill({ status: 200, contentType: 'text/plain', body: text }).catch(function () {});
      return json(200, { sha: sha[p2], content: Buffer.from(text).toString('base64') });
    }
    if (/dispatches$/.test(rest)) return route.fulfill({ status: 204, body: '' }).catch(function () {});
    return json(404, { message: 'Not Found' });
  });
  var [A, B] = await pages(ctx, 2);
  await A.page.goto(base, { waitUntil: 'load' });
  await A.page.evaluate(function () { localStorage.clear(); localStorage.setItem('atlas-edit-token', 'test-token'); });
  await A.h.open(); await A.h.edit(); await B.h.open(); await B.h.edit();
  var t0 = await B.h.now();
  await A.h.move(); await settle(A.page, 5000);
  var tA = await A.h.now(), p = Object.keys(body).filter(function (k) { return /glycolysis-graphml\.graphml$/.test(k); })[0];
  ok('the other tab saved', p && body[p] === tA, p);
  await B.h.move('Shift+ArrowDown', 3);
  var w0 = Date.now(); while (!joinAt && Date.now() - w0 < 20000) await B.page.waitForTimeout(50);
  ok('B\'s save refused and joined', clash > 0 && !!joinAt, clash + ' refused');
  var joinText = body[p];
  await B.page.waitForTimeout(300);
  if (process.env.TRACE) for (var q = 0; q < 30; q++) { console.log('  ' + (Date.now() - joinAt) + ' ms editor ' + ((await B.h.now()) == null ? 'off' : 'on')); await B.page.waitForTimeout(100); }
  var pre = await B.h.now();   // the move's own change: pre to mid, found again in the final text
  await B.h.move('Shift+ArrowRight', 6); var mid = await B.h.now();
  ok('the move made while the joined version is taken in: the editor takes it', mid != null && mid !== joinText, mid == null ? 'the editor between versions, the move went nowhere' : mid === joinText ? 'the text unchanged' : 'taken', );
  await settle(B.page, 12000);
  var fin = await B.h.now();
  ok('that move kept in the editor once the joined version is in', fin != null && fin !== joinText && (mid == null || pre == null || MG.exports.merge3(pre, fin, mid).text === fin), fin === joinText ? 'the editor shows the joined version without the move' : '');
  ok('and saved on GitHub', body[p] === fin);
  var hasA = MG.exports.merge3(t0, fin, tA);
  ok('GitHub keeps the other tab\'s change too', hasA.text === fin && !hasA.clashes);
  ok('no script error', !A.errs.length && !B.errs.length, A.errs.concat(B.errs).join(' | '));
  await ctx.close();
}

(async function () {
  var b = await engine.launch();
  await github(b);
  await b.close();
  console.log(bad ? bad + ' wrong' : 'all ok');
  process.exit(bad ? 1 : 0);
})();
