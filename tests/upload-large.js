// A large map kept in this browser goes to GitHub (own.js toSiteMany): a map's file over 1 MB is sent as a blob first and
// the tree holds its sha, as GitHub refuses a tree whose files are given inline past some size (422 "Sorry, your input
// was too large to process", which kept a large CellDesigner map in this browser for good and said so in red at each
// visit). GitHub played by this script, refusing inline content past 1 MB; one list (Default Edit).
//   1. A CellDesigner map of 1.3 MB added from a file with no token: kept in this browser.
//   2. Connected and reloaded: the file sent as a blob, the tree with its sha and no inline text, the commit on main,
//      the map's file in maps/; nothing said (no Not on GitHub line).
//   3. A CellDesigner map of 40 MB (its base64 past what GitHub's API takes in one request): added with no token,
//      connected and reloaded: never sent (no blob of it), said in red by its name as too large for GitHub, with the
//      way to keep a copy (Download), kept in this browser.
//   No script error.
//   node tests/upload-large.js [base address] [--local]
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
    if (rest === '/git/blobs' && meth === 'POST' && r.postData().length > 56e6) return json(422, { message: 'Sorry, your input was too large to process. Consider creating the blob in a local clone of the repository and then pushing it to GitHub.' });
    if (rest === '/git/blobs' && meth === 'POST') { var bs = 'b' + (++G.n); G.blobs[bs] = JSON.parse(r.postData()).content; return json(201, { sha: bs }); }
    if (rest === '/git/trees' && meth === 'POST') {
      var tr = JSON.parse(r.postData()).tree; tr.forEach(function (x) { if (x.content != null) G.inline.push(x.path); });
      if (tr.some(function (x) { return x.content && x.content.length > LIMIT; })) return json(422, { message: 'Sorry, your input was too large to process. Consider building the tree incrementally, or building the commits you need in a local clone of the repository and then pushing them to GitHub.' });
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
  var cd = await (await fetch(base + 'downloads/test-glycolysis-celldesigner.xml')).text();
  if (!/<sbml/.test(cd)) { console.log('WRONG the test map was not read from the site'); process.exit(1); }
  var i = cd.lastIndexOf('</sbml>'), big = cd.slice(0, i) + '<!-- ' + 'x'.repeat(1250000) + ' -->\n' + cd.slice(i);   // past 1 MB, the file's meaning unchanged
  // 1. added with no token
  await page.evaluate(function () { localStorage.removeItem('atlas-edit-token'); }); await page.reload({ waitUntil: 'load' }); await page.waitForSelector('#m2-list .m2-map'); await settle(page, 3000);
  await clip.menuOn(page, '');
  var ch = page.waitForEvent('filechooser'); ok('Add map from file', (await clip.pick(page, 'Add map from file')) === true);
  await (await ch).setFiles({ name: 'Large map.xml', mimeType: 'text/xml', buffer: Buffer.from(big) }); await settle(page, 4000);
  ok('kept in this browser', !!(await page.$('#m2-list .m2-map.m2-mine')));
  // 2. connected and reloaded
  await page.evaluate(function () { localStorage.setItem('atlas-edit-token', 'test-token'); }); await page.reload({ waitUntil: 'load' }); await page.waitForSelector('#m2-list .m2-map'); await settle(page, 8000);
  var file = Object.keys(files).filter(function (p) { return /^maps\/.+\.xml$/.test(p); })[0];
  ok('sent as a blob first', G.log.indexOf('POST /git/blobs') >= 0, G.log.join(', '));
  ok('the tree with no inline text of the file', !!file && G.inline.indexOf(file) < 0, G.inline.join(', '));
  ok('the map on GitHub, whole', !!file && files[file] === big, String(file));
  ok('its page beside it', !!file && files[file.replace(/\.xml$/, '.md')] != null);
  var said = (await page.evaluate(function () { return window.m2Messages ? window.m2Messages.list() : []; })).map(function (m) { return m.text; });
  ok('nothing said', !said.some(function (t) { return /Not on GitHub|too large/.test(t); }), said.join(' | '));
  // 3. too large for GitHub's API
  var huge = cd.slice(0, i) + '<!-- ' + 'x'.repeat(40e6) + ' -->\n' + cd.slice(i), blobsBefore = G.n;
  await page.evaluate(function () { localStorage.removeItem('atlas-edit-token'); }); await page.reload({ waitUntil: 'load' }); await page.waitForSelector('#m2-list .m2-map'); await settle(page, 3000);
  await clip.menuOn(page, '');
  var ch2 = page.waitForEvent('filechooser'); ok('Add map from file (40 MB)', (await clip.pick(page, 'Add map from file')) === true);
  await (await ch2).setFiles({ name: 'Huge map.xml', mimeType: 'text/xml', buffer: Buffer.from(huge) }); await settle(page, 8000);
  var logAt = G.log.length;
  await page.evaluate(function () { localStorage.setItem('atlas-edit-token', 'test-token'); }); await page.reload({ waitUntil: 'load' }); await page.waitForSelector('#m2-list .m2-map'); await settle(page, 10000);
  ok('never sent to GitHub', !G.log.slice(logAt).some(function (l) { return /blobs|trees/.test(l); }), G.log.slice(logAt).join(', '));
  ok('not in maps/', !Object.keys(files).some(function (p) { return /huge/i.test(p); }));
  ok('kept in this browser', (await page.$$('#m2-list .m2-map.m2-mine')).length >= 1);
  var said3 = (await page.evaluate(function () { return window.m2Messages ? window.m2Messages.list() : []; })).map(function (m) { return m.text; });
  ok('said by its name, too large, with Download', said3.some(function (t) { return /Not on GitHub, kept in this browser only: Huge map \(too large for GitHub: 40 MB, at most 38 MB\)\. Download it to keep a copy\./.test(t); }), said3.join(' | '));
  ok('no script error', errs.length === 0, errs.join(' | '));
  await b.close();
  console.log(bad ? bad + ' wrong' : 'all ok'); process.exit(bad ? 1 : 0);
})();
