// A site of one repository (setup 1 of the book's Own sites: repositories: one in _config.yml): no data repository, every map
// kept in the site repository's own maps/ and public as it is saved. GitHub played by this script (one repository in
// memory, the site's); the page served as such a site (ONE_REPO on).
//   1. With a token: no request ever goes to a data repository (<owner>-data).
//   2. A map's menu: Rename map and Delete map, no Move to website or to GitHub (every map is public already).
//   3. Moved in the editor: saved into maps/<file> of the site repository.
//   3b. No build started by the editor: each write is a push, which starts the site's build by itself.
//   4. Switch where maps are saved: GitHub offered, a data repository never named.
//   No script error.
//   node tests/one-repo.js [base address] [viewer folder: its editor served in place of the page's]
var mapAddr = require('./lib/map-id.js');
var settle = require('./lib/settle.js');   // waits for the page's pending work, the fixed time its limit
require('./lib/side-left.js');   // written for the Edit window in the list's place (Left)
var { chromium } = require('playwright'), crypto = require('crypto');
require('./lib/show-hidden.js');   // the group Tests, left out of the demo's list, shown again for the test
var base = process.argv[2] || 'https://viewer-source.github.io/';
var local = process.argv[3], edNow = local ? require('./editor-now.js')(local) : null;
var gitSha = function (t) { var b = Buffer.from(t, 'utf8'); return crypto.createHash('sha1').update(Buffer.concat([Buffer.from('blob ' + b.length + '\0'), b])).digest('hex'); };
var FLAG = 'var ONE_REPO = !CLOSED && null === \'one\'';
(async function () {
  var b = await chromium.launch(), errs = [], bad = 0, noFlag = false;
  var ok = function (what, v, more) { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + what + (more && !v ? '  ' + more : '')); };
  var repos = {}, commits = {}, puts = [], gets = [], dataAsked = [], dispatched = 0;
  var R = function (k) { return repos[k] = repos[k] || { files: {}, trees: {}, n: 0 }; };
  var mk = async function () {
    var ctx = await b.newContext(Object.assign({ viewport: { width: 1400, height: 900 } }, edNow ? { serviceWorkers: 'block' } : {})), page = await ctx.newPage();
    page.on('pageerror', function (e) { errs.push(e.message); });
    page.on('dialog', function (d) { d.accept().catch(function () {}); });
    await page.route('https://api.github.com/**', async function (route) {
      var r = route.request(), u = new URL(r.url()), m = u.pathname.match(/^\/repos\/([^/]+\/[^/]+)(\/.*)?$/), meth = r.method();
      var json = function (s, x) { return route.fulfill({ status: s, contentType: 'application/json', body: JSON.stringify(x) }); };
      if (!m) return json(404, {});
      if (!/\.github\.io$/.test(m[1])) { dataAsked.push(meth + ' ' + m[1] + (m[2] || '')); return json(404, { message: 'Not Found' }); }
      var key = 'site', G = R(key), rest = m[2] || '';
      if (meth !== 'GET' && !/dispatches$/.test(rest)) puts.push(key + ':' + meth + ':' + rest);
      if (meth === 'GET') gets.push(key + ':' + rest.split('?')[0]);
      if (/dispatches$/.test(rest)) { dispatched++; return route.fulfill({ status: 204, body: '' }); }
      if (rest === '') return json(200, { permissions: { push: true } });
      var dir = rest.match(/^\/contents\/(maps|published)$/);
      if (dir) { var l = Object.keys(G.files).filter(function (p) { return p.indexOf(dir[1] + '/') === 0 && p.split('/').length === 2; }); return l.length || dir[1] === 'maps' ? json(200, l.map(function (p) { return { name: p.split('/')[1], path: p, type: 'file', sha: gitSha(G.files[p]) }; })) : json(404, { message: 'Not Found' }); }
      if (rest === '/git/ref/heads/main') return json(200, { object: { sha: key + G.n } });
      if (/^\/git\/commits\/\w+$/.test(rest)) return json(200, { tree: { sha: key + 't' + G.n } });
      if (rest === '/git/trees' && meth === 'POST') { var id = key + 'n' + Object.keys(G.trees).length; G.trees[id] = JSON.parse(r.postData()).tree; return json(201, { sha: id }); }
      if (rest === '/git/commits' && meth === 'POST') { var d0 = JSON.parse(r.postData()); G.trees['c:' + (G.n + 1)] = { tree: G.trees[d0.tree], message: d0.message }; return json(201, { sha: key + (G.n + 1) }); }
      if (rest === '/git/refs/heads/main' && meth === 'PATCH') {
        G.n++; var c = G.trees['c:' + G.n]; (commits[key] = commits[key] || []).push(c);
        c.tree.forEach(function (e) { if (e.sha === null) delete G.files[e.path]; else G.files[e.path] = e.content; });
        return json(200, {});
      }
      var cf = rest.match(/^\/contents\/(.+)$/);
      if (cf && meth === 'PUT') { var p = decodeURIComponent(cf[1]), d = JSON.parse(r.postData()); if (G.files[p] != null && d.sha !== gitSha(G.files[p])) return json(409, { message: 'sha does not match' }); G.files[p] = Buffer.from(d.content, 'base64').toString('utf8'); return json(200, { content: { sha: gitSha(G.files[p]) } }); }
      if (cf) {
        var p2 = decodeURIComponent(cf[1].split('?')[0]); if (G.files[p2] == null) return json(404, { message: 'Not Found' });
        if (/raw/.test(r.headers().accept || '')) return route.fulfill({ status: 200, contentType: 'text/plain', body: G.files[p2] });
        return json(200, { sha: gitSha(G.files[p2]), content: Buffer.from(G.files[p2]).toString('base64') });
      }
      return json(404, { message: 'Not Found' });
    });
    await page.route(base.replace(/\/$/, '') + '/**', async function (route) {   // the page as a site of one repository serves it
      if (route.request().resourceType() !== 'document') return route.continue();
      var r = await route.fetch(), t = await r.text();
      if (t.indexOf(FLAG) < 0) noFlag = true;
      return route.fulfill({ response: r, body: t.replace(FLAG, 'var ONE_REPO = !CLOSED && "one" === \'one\'') });
    });
    if (edNow) await page.route('**/editor/editor.js*', function (r) { r.fulfill({ status: 200, contentType: 'application/javascript', body: edNow }); });
    await page.goto(await mapAddr.url(base + '#test-acly-graphml'), { waitUntil: 'load' });   // its group (Tests, closed at first) opened by the address
    await page.evaluate(function () { localStorage.setItem('atlas-edit-token', 'test-token'); });
    await page.reload({ waitUntil: 'load' });
    await page.waitForSelector('.m2-ri[data-win="edit"]', { state: 'attached', timeout: 30000 }); await settle(page, 4000);
    return page;
  };
  var list = async function (page) { if (!(await page.$('#m2-list .m2-map:visible'))) await page.click('.m2-ri[data-win="list"]'); await page.waitForSelector('#m2-list .m2-map', { state: 'visible', timeout: 30000 }); };
  var menuOf = async function (page, id) {
    await list(page); var row = await page.$('#m2-list .m2-map[data-key~="' + id + '"]'); await row.scrollIntoViewIfNeeded(); await row.click({ button: 'right' }); await settle(page, 300);
    var l = await page.$$eval('.m2-cx[role="menu"] > *', function (l) { return l.map(function (x) { return x.tagName === 'BUTTON' ? x.textContent.trim() : x.classList.contains('m2-cx-sub') ? x.firstChild.textContent.trim() : '|'; }); });
    await page.keyboard.press('Escape'); await settle(page, 200); return l;
  };
  // the site repository: a map of the demo in its own maps/, as a site of one repository keeps it
  var tp = await b.newPage(); await tp.goto(base, { waitUntil: 'load' });
  var gml = await tp.evaluate(function (u) { return fetch(u).then(function (r) { return r.text(); }); }, new URL('/downloads/test-acly-graphml.graphml', base).href);
  await tp.close();
  R('site').files['maps/test-acly-graphml.graphml'] = gml;
  R('site').files['maps/test-acly-graphml.md'] = '---\ntitle: "Regulation of acetyl-CoA synthesis"\ngroup: "GraphML"\norder: 1\n---\n';

  var page = await mk();
  ok('the page served as a site of one repository', !noFlag);
  await list(page);
  var M = await menuOf(page, 'test-acly-graphml');
  ok('2. Rename map and Delete map on a map', ['Rename map', 'Delete map'].every(function (x) { return M.indexOf(x) >= 0; }), M.join(' / '));
  ok('2. no Move to website or to GitHub', !M.some(function (x) { return /^Move |publish/i.test(x); }), M.join(' / '));
  // 3. edited: saved into maps/test-acly-graphml.graphml of the site repository
  await page.click('#m2-list .m2-map[data-key~="test-acly-graphml"] .m2-name'); await settle(page, 2000);
  await page.click('.m2-ri[data-win="edit"]'); await settle(page, 5000);
  puts = [];
  var cv = await page.$('#m2-stage svg, #m2-stage canvas, #m2-map svg'), bb = cv && await cv.boundingBox();
  if (bb) await page.mouse.click(bb.x + bb.width / 2, bb.y + bb.height / 2);
  await page.keyboard.press('Control+a'); await settle(page, 300);
  for (var k = 0; k < 3; k++) { await page.keyboard.press('ArrowRight'); await settle(page, 100); }
  await settle(page, 8000);
  ok('3. the move saved into maps/test-acly-graphml.graphml of the site repository', puts.some(function (p) { return p === 'site:PUT:/contents/maps/test-acly-graphml.graphml'; }) && R('site').files['maps/test-acly-graphml.graphml'] !== gml, puts.join());
  ok('3b. no build started by the editor', dispatched === 0, dispatched + ' dispatches');
  // 4. the GitHub card's text
  var sw = await page.$('#m2-ed-gh-off:visible');
  if (sw) { await sw.click(); await settle(page, 800); }
  var info = await page.$$eval('.m2-ask-i[data-info]', function (l) { return l.map(function (x) { return x.getAttribute('data-info'); }); });
  var said = await page.evaluate(function () { var d = document.querySelector('.m2-ask-now'); return d ? d.parentNode.textContent : ''; });
  var ghInfo = info.filter(function (t) { return /GitHub/.test(t); });
  ok('4. Switch where maps are saved: GitHub offered, no data repository named', ghInfo.length > 0 && !/-data\b/.test(info.join(' ') + said), (info.join(' || ') + ' || ' + said).slice(0, 400));
  ok('1. nothing asked of a data repository', !dataAsked.length, dataAsked.slice(0, 5).join(' ; '));
  ok('no script error', !errs.length, errs.slice(0, 3).join(' ; '));
  await b.close();
  console.log(bad ? bad + ' WRONG' : 'all ok');
  process.exit(bad ? 1 : 0);
})().catch(function (e) { console.error(e); process.exit(2); });
