// Edit and Overlays are two modes, never at once (owner: "data visualization belongs to the viewer and not
// to the editor ... if in edit mode for data visualization, it immediately switches to viewer mode"). The owner
// connected (GitHub played by this script with the data repository's real files, each read answered by `gh api`,
// writes recorded, never sent), on iNOS pathway (CellDesigner samples) with a dataset added:
//   1. the pencil, then Overlays while editing: view mode, the Overlays panel, the map drawn and coloured; twice
//   2. Overlays off and on: the map drawn, plain then coloured
//   3. the pencil (or the key E) while Overlays shows: edit mode, no Overlays panel, no overlay colour or fade in the drawing
//   4. the pencil out: view mode, no panel, the map drawn plain; Overlays again: the dataset kept, the map coloured
// Case: the map window empty after Overlays pressed while editing (the panel's redraw dropped the map's picture being
// put, the editor's hidden drawing left on screen), from the owner's recording.
//   node tests/overlay-edit-modes.js [base] [--local]   (--local: the working tree's changes to _includes/atlas-app.html
//   since REV, default HEAD, put into the live page)
var { chromium } = require('playwright'), cp = require('child_process'), path = require('path');
var args = process.argv.slice(2), local = args.indexOf('--local') >= 0, here = path.join(__dirname, '..');
var base = args.filter(function (a) { return a[0] !== '-'; })[0] || 'https://viewer-source.github.io/';
var MAP = 'pgrxmagx', DATA = path.join(here, 'overlay', 'test-data', 'inos', 'artificial-1-lps-ifng-fold-change.tsv');
var bad = 0, ok = function (what, v, more) { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + what + (more && !v ? '  ' + more : '')); };
var cache = {};
function gh(pq, raw) {   // a read of GitHub, answered once per address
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
var hunks = require('./lib/page-hunks.js');
(async function () {
  var b = await chromium.launch(), ctx = await b.newContext({ viewport: { width: 1400, height: 900 } });
  await ctx.addInitScript(function () { try { localStorage.setItem('atlas-remind-off', '{"site":1}'); } catch (e) {} });   // the website window kept off: the owner edits
  var page = await ctx.newPage(), writes = [], errs = [];
  page.on('pageerror', function (e) { errs.push(e.message); });
  page.on('dialog', function (d) { d.accept().catch(function () {}); });
  if (local) {
    var hs = hunks(here, process.env.REV || 'HEAD');
    await page.route(function (u) { return u.href.split('#')[0] === base.split('#')[0]; }, async function (r) {
      var res = await r.fetch(), t = await res.text(), miss = 0;
      hs.forEach(function (h) { if (t.indexOf(h[0]) < 0) miss++; else t = t.replace(h[0], function () { return h[1]; }); });
      if (miss) ok('the working tree\'s page changes applied', false, miss + ' of ' + hs.length);
      r.fulfill({ response: res, body: t, headers: Object.assign({}, res.headers(), { 'content-type': 'text/html; charset=utf-8' }) });
    });
  }
  await page.route('https://api.github.com/**', async function (route) {
    var r = route.request(), u = new URL(r.url());
    if (r.method() !== 'GET') {
      var c = u.pathname.match(/\/contents\/(.+)$/);
      if (c) writes.push(decodeURIComponent(c[1]));
      return route.fulfill({ status: c ? 200 : 204, contentType: 'application/json', body: c ? JSON.stringify({ content: { sha: 'test' + writes.length } }) : '' });
    }
    if (/^\/repos\/[^/]+\/[^/]+$/.test(u.pathname)) return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ permissions: { push: true } }) });
    var raw = /raw/.test(r.headers().accept || ''), x = await gh(u.pathname.slice(1) + u.search, raw);
    return route.fulfill({ status: x.status, contentType: raw ? 'text/plain' : 'application/json', body: x.body }).catch(function () {});
  });
  // the map window as a person sees it: the picture shown (decoded, in view, not hidden), coloured or not, the modes
  var look = function () { return page.evaluate(function () {
    var i = document.getElementById('m2-img'), g = document.querySelector('.m2'), cs = getComputedStyle(i), r = i.getBoundingClientRect();
    var shown = r.width > 50 && cs.visibility !== 'hidden' && cs.display !== 'none' && cs.opacity !== '0' && (i.tagName === 'IMG' ? i.complete && i.naturalWidth > 0 : !!i.querySelector('[data-n], path, rect, text'));
    var text = i.tagName === 'IMG' ? fetch(i.src).then(function (x) { return x.text(); }).catch(function () { return ''; }) : Promise.resolve(i.outerHTML);
    return text.then(function (t) {
      return { shown: shown, tag: i.tagName, coloured: /data-ov="(on|faded)"/.test(t), editing: g.classList.contains('m2-editing'),
        badge: document.getElementById('m2-view').classList.contains('m2-site-edit'), ovl: !!document.querySelector('#m2-info .m2-ov-head') && document.getElementById('m2-info').getBoundingClientRect().width > 20,
        edit: (function () { var e = document.getElementById('m2-epanel'); return !!e && !!e.offsetParent && e.getBoundingClientRect().width > 20; })() };
    });
  }); };
  var until = async function (want, ms) { var t0 = Date.now(), s; for (s = await look(); !want(s) && Date.now() - t0 < (ms || 15000); s = await look()) await page.waitForTimeout(250); return s; };
  var press = function (k) { return page.click('#m2-rail .m2-ri[data-win="' + k + '"]'); };
  var viewed = function (s) { return s.shown && !s.editing && !s.badge && !s.edit; };
  var edited = function (s) { return s.shown && s.editing && !s.ovl && !s.coloured; };
  await page.goto(base, { waitUntil: 'load' });
  await page.evaluate(function () { localStorage.setItem('atlas-edit-token', 'test-token'); localStorage.setItem('atlas-edit-level', 'full'); Object.keys(localStorage).filter(function (k) { return /^atlas-overlays/.test(k); }).forEach(function (k) { localStorage.removeItem(k); }); });
  await page.goto('about:blank'); await page.goto(base + '#' + MAP, { waitUntil: 'load' });   // loaded afresh: the token read at load
  await page.waitForSelector('.m2-ri[data-win="edit"]', { state: 'visible', timeout: 30000 });
  await until(function (s) { return s.shown; }, 30000);
  await press('plug'); await page.waitForSelector('#m2-info .m2-ov-head', { timeout: 30000 });
  await page.setInputFiles('#m2-info .m2-ov-file', DATA);
  var s = await until(function (s) { return s.coloured; });
  ok('a dataset added: the map coloured', viewed(s) && s.ovl && s.coloured, JSON.stringify(s));
  await press('plug'); s = await until(function (s) { return !s.ovl && !s.coloured; });
  ok('Overlays closed: the map plain', viewed(s) && !s.ovl && !s.coloured, JSON.stringify(s));
  for (var k = 1; k <= 2; k++) {
    await press('edit'); s = await until(function (s) { return s.editing && s.shown; }, 120000);
    ok(k + '. the pencil: editing, the map drawn', edited(s), JSON.stringify(s));
    await press('plug'); await page.waitForTimeout(4000); s = await until(function (s) { return viewed(s) && s.coloured; });
    ok(k + '. Overlays while editing: view mode, the panel, the map drawn and coloured', viewed(s) && s.ovl && s.coloured, JSON.stringify(s));
    await press('plug'); await page.waitForTimeout(2000); s = await until(function (s) { return viewed(s) && !s.coloured; });
    ok(k + '. Overlays off: the map drawn, plain', viewed(s) && !s.ovl && !s.coloured, JSON.stringify(s));
    await press('plug'); await page.waitForTimeout(2000); s = await until(function (s) { return viewed(s) && s.coloured; });
    ok(k + '. Overlays on: the map drawn, coloured', viewed(s) && s.ovl && s.coloured, JSON.stringify(s));
    // 3. into edit mode with Overlays showing: by the pencil the first time, by the key E the second
    if (k === 1) await press('edit'); else { await page.mouse.move(700, 500); await page.keyboard.press('e'); }
    s = await until(function (s) { return s.editing && s.shown && !s.ovl; }, 120000); await page.waitForTimeout(1500); s = await look();
    ok(k + '. ' + (k === 1 ? 'the pencil' : 'the key E') + ' with Overlays shown: editing, no Overlays panel, no overlay colour in the drawing', edited(s), JSON.stringify(s));
    await press('edit'); await page.waitForTimeout(2000); s = await until(function (s) { return viewed(s) && !s.coloured; });
    ok(k + '. the pencil out: view mode, no panel, the map drawn plain', viewed(s) && !s.ovl && !s.coloured, JSON.stringify(s));
    await press('plug'); s = await until(function (s) { return viewed(s) && s.coloured; });
    ok(k + '. Overlays again: the dataset kept, the map coloured', viewed(s) && s.ovl && s.coloured, JSON.stringify(s));
    await press('plug'); await until(function (s) { return !s.ovl && !s.coloured; });
  }
  ok('nothing saved (nothing was edited)', !writes.length, writes.join(', '));
  ok('no page errors', !errs.length, errs.join(' | '));
  await b.close();
  console.log(bad ? bad + ' WRONG' : 'all ok');
  process.exit(bad ? 1 : 0);
})();
