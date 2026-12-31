// A public version edited in Website and GitHub, the owner connected: every save writes its working map's file, never a
// file under the public version's name. GitHub is played by this script with the data repository's real files (each
// read answered by `gh api`), every answer held back DELAY ms (default 600), so the owner's maps are read well after the
// first map is shown (on a fresh browser they are read file by file, a minute or more), as on a slow connection; writes are recorded, never sent. Steps, on Glycolysis,
// cardiac muscle (its public version glycolysis-cardiac, its working map maps/sample-glycolysis-cardiac.sbgn):
//   1. the map opened by its address, Edit pressed at once: the picture stays shown while the owner's maps are read,
//      nothing edited until then; then editing starts on the working map
//   2. a node moved: the save goes to maps/sample-glycolysis-cardiac.sbgn
//   3. the page reloaded in edit mode, three times: editing again, the picture shown, the save to the same file
//   4. view mode with the Website row's pair held for the tab (the page's own, or a stale one): the picture always shown
//   5. the key E at once: the picture shown until editing, the save to the working map's file
// Case: the map's moves saved as a new maps/glycolysis-cardiac.sbgn, the map blank after reloads.
//   node tests/public-version-save.js [base address] [--local]   (--local: the working tree's editor and its changes to
//   _includes/atlas-app.html since REV, default HEAD, put into the live page)
var { chromium } = require('playwright'), cp = require('child_process'), path = require('path');
var args = process.argv.slice(2), local = args.indexOf('--local') >= 0, here = path.join(__dirname, '..');
var base = args.filter(function (a) { return a[0] !== '-'; })[0] || 'https://viewer-source.github.io/';
var DELAY = +(process.env.DELAY || 600), MAP = 'rcrkbg8v', WORK = 'maps/sample-glycolysis-cardiac.sbgn';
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
function hunks() {   // [old, new] pieces of the page's include changed since REV, put into the live page's text
  var d = cp.execFileSync('git', ['diff', '-U2', process.env.REV || 'HEAD', '--', '_includes/atlas-app.html'], { cwd: here, maxBuffer: 1 << 26 }).toString(), out = [];
  d.split(/\n(?=@@ )/).slice(1).forEach(function (h) {
    var o = [], n = [];
    h.split('\n').slice(1).forEach(function (l) { if (l[0] === ' ') { o.push(l.slice(1)); n.push(l.slice(1)); } else if (l[0] === '-') o.push(l.slice(1)); else if (l[0] === '+') n.push(l.slice(1)); });
    out.push([o.join('\n'), n.join('\n')]);
  });
  return out;
}
(async function () {
  var b = await chromium.launch(), ctx = await b.newContext({ viewport: { width: 1400, height: 900 } });
  await ctx.addInitScript(function () { try { localStorage.setItem('atlas-remind-off', '{"site":1}'); } catch (e) {} });   // the website window kept off: the owner edits
  var page = await ctx.newPage(), writes = [], errs = [];
  page.on('pageerror', function (e) { errs.push(e.message); });
  page.on('dialog', function (d) { d.accept().catch(function () {}); });
  if (local) {
    var ed = require('./editor-now.js')(here), hs = hunks();
    await page.route(/\/editor\/editor\.js/, function (r) { r.fulfill({ contentType: 'application/javascript', body: ed }); });
    await page.route(function (u) { return u.href.split('#')[0] === base.split('#')[0]; }, async function (r) {
      var res = await r.fetch(), t = await res.text(), miss = 0;
      hs.forEach(function (h) { if (t.indexOf(h[0]) < 0) miss++; else t = t.replace(h[0], function () { return h[1]; }); });
      if (miss) console.log('WRONG the viewer\'s changes did not apply to the page (' + miss + ' of ' + hs.length + ')');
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
    await new Promise(function (s) { setTimeout(s, DELAY); });
    var raw = /raw/.test(r.headers().accept || ''), x = await gh(u.pathname.slice(1) + u.search, raw);
    return route.fulfill({ status: x.status, contentType: raw ? 'text/plain' : 'application/json', body: x.body }).catch(function () {});
  });
  var look = function () { return page.evaluate(function () {
    var g = document.querySelector('.m2'), i = document.getElementById('m2-img');
    return { editing: g.classList.contains('m2-editing'), shown: !!i && i.style.visibility !== 'hidden' && getComputedStyle(i).display !== 'none' && i.getBoundingClientRect().width > 50 && (i.tagName === 'IMG' ? i.complete && i.naturalWidth > 0 : !!i.querySelector('[data-n], path, rect, text')), tag: i && i.tagName };
  }); };
  var editing = function () { return page.waitForFunction(function () { return document.querySelector('.m2').classList.contains('m2-editing'); }, null, { timeout: 300000 }).then(function () { return page.waitForTimeout(1500); }, function () {}); };
  var move = async function () {   // a node selected and moved; the save waited for
    var c = await page.$$eval('svg [data-n]', function (l) { for (var g of l) { var r = g.getBoundingClientRect(); if (r.width > 20 && r.width < 200 && r.left > 350 && r.top > 120 && r.right < 1350 && r.bottom < 850) return [r.left + r.width / 2, r.top + r.height / 2]; } return null; });
    if (!c) return false;
    await page.mouse.click(c[0], c[1]); await page.waitForTimeout(400);
    for (var i = 0; i < 3; i++) { await page.keyboard.press('Shift+ArrowRight'); await page.waitForTimeout(150); }
    await page.waitForTimeout(7000); await page.keyboard.press('Escape');
    return true;
  };
  await page.goto(base, { waitUntil: 'load' });
  await page.evaluate(function () { localStorage.setItem('atlas-edit-token', 'test-token'); localStorage.setItem('atlas-edit-level', 'full'); });
  await page.goto('about:blank'); await page.goto(base + '#' + MAP, { waitUntil: 'load' });   // loaded afresh: the token read at load
  await page.waitForSelector('.m2-ri[data-win="edit"]', { state: 'visible', timeout: 30000 });
  await page.click('.m2-ri[data-win="edit"]');   // at once: the owner's maps not read yet
  var early = [];   // the picture and writes looked at every second until editing starts
  for (var t = 0; t < 300 && !(await look()).editing; t++) { var e0 = await look(); early.push(e0.shown); if (!e0.shown && early.filter(function (x) { return !x; }).length === 1) console.log('      first look without the picture: ' + JSON.stringify(e0)); await page.waitForTimeout(1000); }
  ok('1. while the owner\'s maps are read: the picture shown, nothing saved', early.every(Boolean) && !writes.length, early.filter(function (x) { return !x; }).length + ' looks without the picture, writes ' + writes.join(', '));
  await editing();
  var s = await look();
  ok('1. then editing, the picture shown', s.editing && s.shown, JSON.stringify(s));
  writes.length = 0;
  ok('2. a node moved', await move());
  ok('2. its save written to ' + WORK, writes.length > 0 && writes.every(function (w) { return w === WORK; }), writes.join(', ') || 'no save');
  for (var k = 1; k <= 3; k++) {
    await page.reload({ waitUntil: 'load' }); await editing();
    s = await look();
    ok('3. reload ' + k + ': editing again, the picture shown', s.editing && s.shown, JSON.stringify(s));
    writes.length = 0; await move();
    ok('3. reload ' + k + ': its save written to ' + WORK, writes.length > 0 && writes.every(function (w) { return w === WORK; }), writes.join(', ') || 'no save');
  }
  // 4. view mode, the Website row's pair held for this tab (setHeld: the page's own pair, or a stale one naming a map no
  // longer there): the picture shown on every look for 15 s. Case: the picture queue's counter was the same variable as
  // the pair, so a pair held stopped every picture, the map blank in view mode
  var pairs = [null, { site: MAP, own: 'glycolysis-cardiac' }, { site: MAP, own: MAP }];
  for (var pi = 0; pi < pairs.length; pi++) {
    await page.goto('about:blank'); await page.goto(base, { waitUntil: 'load' });
    await page.evaluate(function (p) { localStorage.removeItem('atlas-edit-kept'); sessionStorage.removeItem('atlas-site-held'); if (p) sessionStorage.setItem('atlas-site-held', JSON.stringify(p)); }, pairs[pi]);   // no drawing kept from steps 2 and 3 (shown without the picture queue)
    await page.goto('about:blank'); await page.goto(base + '#' + MAP, { waitUntil: 'load' });
    await page.waitForTimeout(3000);
    var miss = 0; for (var t2 = 0; t2 < 15; t2++) { if (!(await look()).shown) miss++; await page.waitForTimeout(1000); }
    ok('4. view mode, ' + (pairs[pi] ? 'a stale pair held (' + pairs[pi].own + ')' : 'the page\'s own pair') + ': the picture shown on every look', !miss, miss + ' of 15 looks without it');
  }
  // 5. the key E at once in view mode: the picture shown until editing, then editing, its save to the working map
  await page.goto('about:blank'); await page.goto(base + '#' + MAP, { waitUntil: 'load' });
  await page.waitForSelector('.m2-ri[data-win="edit"]', { state: 'visible', timeout: 30000 });
  await page.mouse.move(800, 450); await page.keyboard.press('e');
  var missE = 0; for (var t3 = 0; t3 < 60 && !(await look()).editing; t3++) { if (!(await look()).shown) missE++; await page.waitForTimeout(500); }
  await editing(); s = await look();
  ok('5. E: the picture shown until editing, then editing', !missE && s.editing && s.shown, missE + ' looks without it, ' + JSON.stringify(s));
  writes.length = 0; await move();
  ok('5. E: its save written to ' + WORK, writes.length > 0 && writes.every(function (w) { return w === WORK; }), writes.join(', ') || 'no save');
  ok('no page errors', !errs.length, errs.join(' | '));
  await b.close();
  console.log(bad ? bad + ' WRONG' : 'all ok');
  process.exit(bad ? 1 : 0);
})();
