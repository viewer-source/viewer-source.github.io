// A private map back in view mode after an edit shows the edited map, also when GitHub answers the file's path with the
// text before the save for a while after it (its API does: the listing has the new sha, the file read by its path the
// old text). Case: the owner's PDH map (a compartment dropped past the left edge), four
// saves in the afternoon (a compartment deleted, undone, a second made, both moved); view mode showed the earlier
// drawing at every switch, the editor the saved file, and the map jumped sideways between the two. The earlier text had
// been drawn and kept in this browser under the new sha (own.js privRead read the file by its path), so it was never read
// again, even after a reload.
//   1. The map (the PDH map as kept for tests, the mitochondrion alone) opened by its address with a token.
//   2. In the editor a compartment dropped past the left edge (everything shifted right), E at once, before the
//      save's answer (so the list's row is read again from GitHub, own.js privSoon).
//   3. View mode, at once and after GitHub's read again: the new compartment shown, the mitochondrion where the editor
//      had it (no jump sideways).
//   4. After a reload: the new compartment shown.
//   5. REPAIR=1: steps 1 to 4 first run on the live site's editor (the drawing of before kept under the new sha), then
//      the page reloaded with the working tree's editor: the wrong drawing found and drawn again.
// GitHub is played by this script.
//   node tests/private-view-after-edit.js [base address] [--local] --data=<clone of the site's data repository>
// --local: the working tree's editor routed in
var mapAddr = require('./lib/map-id.js');
var settle = require('./lib/settle.js');   // waits for the page's pending work, the fixed time its limit
require('./lib/side-left.js');   // written for the Edit window in the list's place (Left)
var fs = require('fs'), path = require('path'), crypto = require('crypto'), { chromium } = require('playwright'), editorNow = require('./editor-now.js');
var args = process.argv.slice(2), local = args.indexOf('--local') >= 0, pos = args.filter(function (a) { return a.slice(0, 2) !== '--'; });
var base = pos[0] || 'https://viewer-source.github.io/', data = (args.filter(function (a) { return /^--data=/.test(a); })[0] || '').slice(7);
var REPAIR = process.env.REPAIR === '1';
if (!data) { console.log('usage: node tests/private-view-after-edit.js [base] [--local] --data=<clone of the data repository>'); process.exit(2); }
var gitSha = function (t) { var b = Buffer.from(t, 'utf8'); return crypto.createHash('sha1').update(Buffer.concat([Buffer.from('blob ' + b.length + '\0'), b])).digest('hex'); };
var STALE = 15000, before = {}, putAt = 0, blobs = {}, puts = 0;   // the file's path answered with the text before a save for 15 s after it
var NEW = 'ca1,ca_n0', ID = 'pdh-celldesigner', PATH = 'maps/' + ID + '.xml';
var files = {}; files[PATH] = fs.readFileSync(path.join(data, 'test-maps/kept-for-tests/pdh-shift-celldesigner.xml'), 'utf8'); files['maps/' + ID + '.md'] = '---\ntitle: "Regulation of pyruvate dehydrogenase via PDK and PDP"\ntopic: "Pyruvate dehydrogenase"\ngroup: "CellDesigner"\norder: 18\n---\n';
Object.keys(files).forEach(function (k) { blobs[gitSha(files[k])] = files[k]; });
(async function () {
  var b = await chromium.launch(), bad = 0, errs = [], useLocal = local && !REPAIR;
  var ok = function (what, v, more) { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + what + (more && !v ? '  ' + more : '')); };
  var ctx = await b.newContext({ viewport: { width: 1400, height: 900 }, serviceWorkers: 'block' }), page = await ctx.newPage();
  page.setDefaultTimeout(90000); page.on('pageerror', function (e) { errs.push(e.message); });
  var ed = local ? editorNow(path.join(__dirname, '..')) : null;
  await page.route(/\/editor\/editor\.js/, function (r) { return useLocal ? r.fulfill({ contentType: 'application/javascript', body: ed }) : r.continue(); });
  await page.route('https://api.github.com/**', async function (route) {
    var r = route.request(), u = new URL(r.url()), m = u.pathname.match(/^\/repos\/([^/]+\/[^/]+)(\/.*)?$/);
    var json = function (st, o) { return route.fulfill({ status: st, contentType: 'application/json', body: JSON.stringify(o) }).catch(function () {}); };
    if (!m) return json(404, { message: 'Not Found' });
    var rest = m[2] || '', ref = u.searchParams.get('ref') || 'main';
    if (rest === '') return json(200, { permissions: { push: true } });
    if (/\.github\.io$/.test(m[1])) return json(404, { message: 'Not Found' });
    if (/dispatches$/.test(rest)) return route.fulfill({ status: 204, body: '' });
    var bl = rest.match(/^\/git\/blobs\/([0-9a-f]{40})$/);
    if (bl) return blobs[bl[1]] == null ? json(404, { message: 'Not Found' }) : json(200, { sha: bl[1], encoding: 'base64', content: Buffer.from(blobs[bl[1]]).toString('base64') });
    var c = rest.match(/^\/contents\/?(.*)$/); if (!c || ref !== 'main') return json(404, { message: 'Not Found' });
    var p = decodeURIComponent(c[1]);
    if (r.method() === 'PUT') {
      var t = Buffer.from(JSON.parse(r.postData()).content, 'base64').toString('utf8'); await new Promise(function (res) { setTimeout(res, 1500); });
      before[p] = files[p]; files[p] = t; blobs[gitSha(t)] = t; puts++; putAt = Date.now(); return json(200, { content: { sha: gitSha(t), path: p } });
    }
    if (p === 'maps') return json(200, Object.keys(files).map(function (k) { return { type: 'file', name: k.split('/').pop(), path: k, sha: gitSha(files[k]) }; }));   // the listing: new at once
    var text = Date.now() - putAt < STALE && before[p] != null ? before[p] : files[p];   // the path: the text before the save for a while
    if (text == null) return json(404, { message: 'Not Found' });
    if (/raw/.test(r.headers().accept || '')) return route.fulfill({ status: 200, contentType: 'text/plain', body: text });
    return json(200, { type: 'file', path: p, sha: gitSha(text), content: Buffer.from(text).toString('base64') });
  });
  var open = async function () {
    await page.goto(await mapAddr.url(base + '#' + ID), { waitUntil: 'load' }); await page.reload({ waitUntil: 'load' });
    await page.waitForSelector('#m2-list .m2-item.m2-on[data-key~="' + ID + '"]', { state: 'attached', timeout: 60000 }); await settle(page, 4000);
  };
  // what view mode shows: the compartments of the picture on screen (an inline drawing or the image's file), and where the
  // mitochondrion is on screen
  var shown = function () { return page.evaluate(async function () {
    var i = document.getElementById('m2-img'); if (!i) return null;
    var inl = i.tagName.toLowerCase() === 'svg', t = inl ? i.outerHTML : await (await fetch(i.getAttribute('src') || '')).text();
    var d = new DOMParser().parseFromString(t, 'image/svg+xml'), n = Array.prototype.map.call(d.querySelectorAll('[data-n^="ca"]'), function (x) { return x.getAttribute('data-n'); });
    var r = i.getBoundingClientRect(), w = parseFloat(d.documentElement.getAttribute('width')), g = d.querySelector('[data-n="ca_n0"] [x]');
    var mx = inl ? Math.round(i.querySelector('[data-n="ca_n0"]').getBoundingClientRect().left) : g && w ? Math.round(r.left + parseFloat(g.getAttribute('x')) * r.width / w) : null;
    return { comps: n.sort().join(','), mito: mx, editing: document.querySelector('.m2').classList.contains('m2-editing') };
  }); };
  await page.goto(base, { waitUntil: 'load' });
  await page.evaluate(function () { localStorage.clear(); localStorage.setItem('atlas-edit-token', 'test-token'); localStorage.setItem('atlas-edit-level', 'full'); });
  await open();
  var v0 = await shown(); ok('1. view: the mitochondrion alone', v0 && v0.comps === 'ca_n0', JSON.stringify(v0));
  await page.click('.m2-ri[data-win="edit"]');
  await page.waitForFunction(function (id) { var n = window.m2EditNow && window.m2EditNow(); return !!(n && n.id === id); }, ID, { timeout: 60000 });
  await page.waitForSelector('#m2-editwin button[data-make="cd:OVAL"]', { state: 'visible' }); await settle(page, 2500);
  var M = await page.$eval('#m2-img [data-n="ca_n0"]', function (g) { var q = g.getBoundingClientRect(); return [q.left, q.top, q.width, q.height]; });
  var sg = await page.$eval('#m2-editwin button[data-make="cd:OVAL"]', function (x) { var q = x.getBoundingClientRect(); return [q.left + q.width / 2, q.top + q.height / 2]; });
  await page.mouse.move(sg[0], sg[1]); await page.mouse.down(); await page.mouse.move(600, 500, { steps: 6 }); await page.mouse.move(M[0] - 150, M[1] + 150, { steps: 8 }); await page.mouse.up();
  await settle(page, 800);
  var want = await page.evaluate(function () { return window.m2EditNow().text; });
  ok('2. editing: a compartment made', (want.match(/compartmentAlias id="/g) || []).length === 2);
  var mitoEdit = await page.$eval('#m2-img [data-n="ca_n0"]', function (g) { return Math.round(g.getBoundingClientRect().left); });
  await page.keyboard.press('Escape'); await page.keyboard.press('e'); await settle(page, 400);
  var v1 = await shown(); ok('3. view at once: the new compartment shown', v1 && !v1.editing && v1.comps === NEW, JSON.stringify(v1));
  await settle(page, 9000);
  var v2 = await shown();
  ok('3. view after the save (' + puts + ') and GitHub read again: the new compartment shown', puts > 0 && v2 && v2.comps === NEW, JSON.stringify(v2));
  ok('3. the mitochondrion where the editor had it (' + mitoEdit + ')', v2 && Math.abs(v2.mito - mitoEdit) <= 2, JSON.stringify(v2));
  ok('the save is the edited file', files[PATH] === want);
  await settle(page, STALE);   // GitHub answers the path with the saved text again
  await open();
  var v3 = await shown(); ok('4. after a reload: the new compartment shown', v3 && v3.comps === NEW, JSON.stringify(v3));
  if (REPAIR) {
    useLocal = true; await open();
    var v4 = await shown(); ok('5. reloaded with the working tree\'s editor: the kept drawing of before found and drawn again', v4 && v4.comps === NEW, JSON.stringify(v4));
  }
  ok('no script error', !errs.length, errs.join(' | '));
  await b.close();
  console.log(bad ? bad + ' wrong' : 'all ok');
  process.exit(bad ? 1 : 0);
})().catch(function (e) { console.log('WRONG ' + e.message); process.exit(1); });
