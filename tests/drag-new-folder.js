// A map dragged into a folder made with New folder, on a site whose data repository has no places.tsv and whose maps'
// folders come from the build (no page of a map of its own in the data repository): the folder is kept in
// maps/groups.json, and the drop goes into it (it lit nothing and the map snapped back). One list (Default Edit), GitHub played by this script.
//   1. New folder on the list's empty space, named Drop here: its heading, No maps yet, written to maps/groups.json.
//   2. The map shown dragged by its name onto the heading's middle: the heading lit while held; let go, the map's row in
//      Drop here, and still there 5 s on (nothing put it back).
//   3. Reloaded: the map still in Drop here (kept in this browser, the build giving the website's folders), the folder there.
//   No script error.
//   node tests/drag-new-folder.js [base address] [--local]
// --local: the editor and the viewer of the working tree routed into the live page (the page's changes since REV,
// default HEAD), as tests/new-folder-anywhere.js
var mapAddr = require('./lib/map-id.js');
var settle = require('./lib/settle.js');   // waits for the page's pending work, the fixed time its limit
var { chromium } = require('playwright'), crypto = require('crypto'), path = require('path'), cp = require('child_process'), clip = require('./lib/clip.js');
var Q = '?style=default-edit', MAP = 'glycolysis', F = 'Drop here';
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
  await page.route('https://api.github.com/**', async function (route) {   // the data repository: no places.tsv, no map pages, an empty maps/
    var r = route.request(), u = new URL(r.url()), m = u.pathname.match(/^\/repos\/([^/]+\/[^/]+)(\/.*)?$/), meth = r.method();
    var json = function (s, x) { return route.fulfill({ status: s, contentType: 'application/json', body: JSON.stringify(x) }); };
    if (!m) return json(404, {});
    var rest = m[2] || '';
    if (/dispatches$/.test(rest)) return route.fulfill({ status: 204, body: '' });
    if (rest === '') return json(200, { permissions: { push: true } });
    if (/\.github\.io$/.test(m[1])) return json(404, { message: 'Not Found' });
    if (rest === '/git/ref/heads/main') return json(200, { object: { sha: 'c0' } });
    if (rest === '/contents/maps') return json(200, Object.keys(files).filter(function (p) { return /^maps\/[^/]+$/.test(p) && !/\.json$/.test(p); }).map(function (p) { return { name: p.split('/')[1], path: p, type: 'file', sha: gitSha(files[p]) }; }));
    var cf = rest.match(/^\/contents\/(.+)$/);
    if (cf && meth === 'PUT') {
      var p = decodeURIComponent(cf[1]), d = JSON.parse(r.postData());
      if (files[p] != null && d.sha !== gitSha(files[p])) return json(409, { message: 'sha does not match' });
      files[p] = Buffer.from(d.content, 'base64').toString('utf8');
      return json(200, { content: { sha: gitSha(files[p]) } });
    }
    if (cf) {
      var p2 = decodeURIComponent(cf[1]); if (files[p2] == null) return json(404, { message: 'Not Found' });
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
  var groupOf = function (id) { return page.$eval('#m2-list .m2-map[data-key~="' + id + '"]', function (e) { return e.getAttribute('data-group'); }).catch(function () { return null; }); };
  var head = function () { return page.$('#m2-list .m2-group[data-group="' + F + '"]'); };
  var lit = await page.$eval('#m2-list .m2-map.m2-on', function (e) { return e.dataset.stem; }).catch(function () { return null; });
  ok('the map shown lit in the list', !!lit, String(lit));
  if (!lit) { await b.close(); console.log('1 wrong'); process.exit(1); }
  MAP = lit;
  var from = await groupOf(MAP);
  ok('the map shown has its row, in a folder', !!from, String(from));

  // 1. New folder on the empty space
  await clip.menuOn(page, '');
  ok('New folder chosen', (await clip.pick(page, 'New folder')) === true);
  await settle(page, 400);
  await page.keyboard.type(F); await page.keyboard.press('Enter'); await settle(page, 2500);
  ok('its heading', !!(await head()));
  ok('No maps yet in it', !!(await page.$('#m2-list .m2-empty[data-group="' + F + '"]')));
  ok('written to maps/groups.json', /Drop here/.test(files['maps/groups.json'] || ''), files['maps/groups.json']);

  // 2. the map dragged onto the heading's middle
  var row = await page.$('#m2-list .m2-map[data-key~="' + MAP + '"]'); await row.scrollIntoViewIfNeeded();
  var rb = await (await row.$('.m2-name')).boundingBox(), x = rb.x + 10;
  await page.mouse.move(x, rb.y + rb.height / 2); await page.mouse.down();
  await page.mouse.move(x, rb.y + rb.height / 2 + 8, { steps: 3 });
  for (var k = 0; k < 60; k++) {   // the list scrolled along until the heading is in sight
    var hb = await (await head()).boundingBox(), lb = await (await page.$('#m2-list')).boundingBox();
    if (hb.y > lb.y + 30 && hb.y + hb.height < lb.y + lb.height - 30) break;
    await page.mouse.move(x, hb.y < lb.y ? lb.y + 5 : lb.y + lb.height - 5, { steps: 2 }); await page.waitForTimeout(60);
  }
  for (var j = 0; j < 3; j++) { var h2 = await (await head()).boundingBox(); await page.mouse.move(x, h2.y + h2.height / 2, { steps: 3 }); await page.waitForTimeout(150); }
  ok('the heading lit while held', await (await head()).evaluate(function (e) { return e.classList.contains('m2-drop-into'); }));
  await page.mouse.up(); await settle(page, 600);
  ok('let go: the map in ' + F, (await groupOf(MAP)) === F, await groupOf(MAP));
  await page.waitForTimeout(5000);
  ok('5 s on: still there', (await groupOf(MAP)) === F, await groupOf(MAP));

  // 3. reloaded
  await page.reload({ waitUntil: 'load' }); await page.waitForSelector('#m2-list .m2-map', { timeout: 30000 }); await settle(page, 4000);
  ok('reloaded: the folder there', !!(await head()));
  ok('reloaded: the map still in ' + F, (await groupOf(MAP)) === F, await groupOf(MAP));
  ok('no script error', errs.length === 0, errs.join(' | '));
  await b.close();
  console.log(bad ? bad + ' wrong' : 'all ok'); process.exit(bad ? 1 : 0);
})();
