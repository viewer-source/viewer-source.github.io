// A GitHub map opened by its own address (its ID) in a new browser, the owner connected, before the owner's maps are read: no
// other map is shown in its place meanwhile (the view says Opening your map...), and the map asked for comes once they
// are in; the same after Edit pressed and a reload in edit mode. GitHub is played by this script with the data
// repository's real files (each read answered by `gh api`, held back DELAY ms, default 600); every write is caught and
// never sent. Case: the address waited 10 s for the owner's maps while the editor, which reads them, waited for a
// first map, so the first Website map stood in its place until they came (about 80 s).
//   node tests/address-before-maps.js [base address] [--local] [--only=<id,...>]   (needs gh with read access to the data repository;
//   --local: the working tree's editor and page changes in the live page)
var { chromium } = require('playwright'), cp = require('child_process'), path = require('path');
var args = process.argv.slice(2), local = args.indexOf('--local') >= 0;
var base = args.filter(function (a) { return a[0] !== '-'; })[0] || 'https://viewer-source.github.io/';
var only = (args.filter(function (a) { return a.indexOf('--only=') === 0; })[0] || '').slice(7).split(',').filter(Boolean);
var DELAY = +(process.env.DELAY || 600), LIMIT = +(process.env.LIMIT || 400000);
var bad = 0, writes = [], cache = {}, dir = path.join(__dirname, '..');
var ok = function (what, v, more) { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + what + (more && !v ? '  ' + more : '')); };
function gh(pq, raw) {
  var k = (raw ? 'R' : 'J') + pq; if (cache[k]) return cache[k];
  return cache[k] = new Promise(function (res) {
    var a = ['api', '-i', pq]; if (raw) a.splice(1, 0, '-H', 'Accept: application/vnd.github.raw');
    cp.execFile('gh', a, { maxBuffer: 1 << 28 }, function (e, out) {
      out = String(out || ''); var i = out.indexOf('\r\n\r\n'); if (i < 0) i = out.indexOf('\n\n');
      var st = +(out.slice(0, i).match(/HTTP\/[\d.]+ (\d+)/) || [0, e ? 404 : 200])[1];
      res({ status: st, body: out.slice(i).replace(/^\s+/, '') });
    });
  });
}
function pageHunks() {   // the working tree's changes to the page, each with a line of context, for the live page's text
  var d = cp.execFileSync('git', ['diff', '-U1', 'HEAD', '--', '_includes/atlas-app.html'], { cwd: dir, maxBuffer: 1 << 26 }).toString(), out = [];
  d.split(/\n(?=@@ )/).slice(1).forEach(function (h) {
    var o = [], n = [];
    h.split('\n').slice(1).forEach(function (l) { if (l[0] === '-' || l[0] === ' ') o.push(l.slice(1)); if (l[0] === '+' || l[0] === ' ') n.push(l.slice(1)); });
    out.push([o.join('\n'), n.join('\n')]);
  });
  return out;
}
async function context(b) {
  var ctx = await b.newContext({ viewport: { width: 1400, height: 900 } });
  await ctx.addInitScript(function () { try { localStorage.setItem('atlas-remind-off', '{"site":1}'); } catch (e) {} });
  if (local) {
    var ed = require('./editor-now.js')(dir), hunks = pageHunks();
    await ctx.route(/\/editor\/editor\.js/, function (r) { r.fulfill({ contentType: 'application/javascript', body: ed }); });
    await ctx.route(function (u) { return u.origin + u.pathname === new URL(base).origin + new URL(base).pathname; }, async function (r) {
      var res = await r.fetch(), t = await res.text(), miss = 0;
      hunks.forEach(function (h) { if (t.indexOf(h[0]) < 0) miss++; else t = t.replace(h[0], function () { return h[1]; }); });
      if (miss) console.log('WRONG ' + miss + ' of the page\'s changes not found in the live page'), bad++;
      r.fulfill({ response: res, body: t, headers: Object.assign({}, res.headers(), { 'content-type': 'text/html' }) });
    });
  }
  await ctx.route('https://api.github.com/**', async function (route) {
    var r = route.request(), u = new URL(r.url());
    if (r.method() !== 'GET' && r.method() !== 'HEAD') {
      writes.push(r.method() + ' ' + u.pathname);
      var c = /\/contents\//.test(u.pathname);
      return route.fulfill({ status: c ? 200 : 204, contentType: 'application/json', body: c ? JSON.stringify({ content: { sha: 'test' + writes.length } }) : '' });
    }
    if (/^\/repos\/[^/]+\/[^/]+$/.test(u.pathname)) return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ permissions: { push: true } }) });
    await new Promise(function (s) { setTimeout(s, DELAY); });
    var raw = /raw/.test(r.headers().accept || ''), x = await gh(u.pathname.slice(1) + u.search, raw);
    return route.fulfill({ status: x.status, contentType: raw ? 'text/plain' : 'application/json', body: x.body }).catch(function () {});
  });
  var p = await ctx.newPage();
  await p.goto(base, { waitUntil: 'load' });
  await p.evaluate(function () { localStorage.setItem('atlas-edit-token', 'test-token'); localStorage.setItem('atlas-edit-level', 'full'); });
  await p.close();
  return ctx;
}
function state(page) { return page.evaluate(function () {
  var i = document.getElementById('m2-img'), t = document.getElementById('m2-title'), n = document.getElementById('m2-opening');
  var on = !!i && i.style.visibility !== 'hidden' && getComputedStyle(i).display !== 'none' && i.getBoundingClientRect().width > 50 &&
    (i.tagName === 'IMG' ? i.complete && i.naturalWidth > 0 : i.tagName === 'CANVAS' ? i.width > 0 : !!i.querySelector('[data-n], path, rect, text'));
  return { on: on, title: t ? t.textContent.trim() : '', note: !!n, hash: location.hash, editing: !!document.querySelector('.m2.m2-editing') };
}).catch(function () { return { on: false, title: '', note: false }; }); }
async function watch(page, id, name, label, editing) {   // until the map asked for is drawn (and editing, when asked): every other title seen
  var t0 = Date.now(), seen = {}, note = false, s;
  while (Date.now() - t0 < LIMIT) {
    s = await state(page);
    if (s.note) note = true;
    if (s.title && s.on) seen[s.title] = (seen[s.title] || 0) + 1;
    if (s.on && s.title === name && s.hash === '#' + id && (!editing || s.editing) && !s.note) { await page.waitForTimeout(3000); s = await state(page); break; }   // the map asked for, by its name in places.tsv
    await page.waitForTimeout(250);
  }
  var others = Object.keys(seen).filter(function (x) { return x !== name; });
  ok(label + ': ' + name + ' drawn at #' + id + ' after ' + Math.round((Date.now() - t0) / 1000) + ' s', s.on && s.title === name && s.hash === '#' + id && (!editing || s.editing), JSON.stringify(s));
  ok(label + ': no other map shown meanwhile', !others.length, others.join(' | '));
  return { note: note, title: s.title };
}
(async function () {
  var org = new URL(base).hostname.split('.')[0], tsv = await gh('repos/' + org + '/' + org + '-data/contents/places.tsv?ref=main', true);   // the site's data repository, <org>/<org>-data
  var rows = tsv.body.split('\n').map(function (l) { return l.split('\t'); }).filter(function (c) { return c[0] === 'map' && c[2] === 'github' && !c[6]; }), names = {};
  rows.forEach(function (c) { names[c[1]] = c[5]; });
  var ids = only.length ? only : [rows[0][1], rows[rows.length - 1][1]];
  var b = await chromium.launch();
  for (var k = 0; k < ids.length; k++) {
    var id = ids[k], ctx = await context(b), page = await ctx.newPage();
    console.log('== ' + id + (local ? ' (working tree)' : ''));
    await page.goto(base + '#' + id);
    var w = await watch(page, id, names[id], 'by address, new browser');
    ok('by address: Opening your map said while the owner\'s maps were read', w.note);
    var e = await page.waitForSelector('.m2-ri[data-win="edit"]', { state: 'visible', timeout: 30000 }).catch(function () { return null; });
    ok('Edit there', !!e); if (e) await e.click();
    await page.waitForFunction(function () { return !!document.querySelector('.m2.m2-editing'); }, null, { timeout: 120000 }).catch(function () {});
    await page.reload();
    await watch(page, id, names[id], 'reload in edit mode', true);
    await ctx.close();
  }
  await b.close();
  ok('no write to GitHub', !writes.length, writes.join(', '));
  console.log(bad ? bad + ' WRONG' : 'all ok');
  process.exit(bad ? 1 : 0);
})();
