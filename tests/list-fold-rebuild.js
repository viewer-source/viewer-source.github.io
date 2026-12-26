// A folder opened by hand keeps the list where it is through a later rebuild of the list (here the search box's input
// event, as a save or the site's index read again rebuilds it): the map shown, inside that folder and out of sight,
// does not pull the list to it. Another map shown (the arrow keys) is followed again.
//   node tests/list-fold-rebuild.js [base address] [--page]
// --page: the page's changes since HEAD (or REV, the commit live now) routed into the live page
var mapAddr = require('./lib/map-id.js');
require('./lib/show-hidden.js');   // the group Tests shown: the site lists 13 maps since 81 were deleted, too few for a list that scrolls
var settle = require('./lib/settle.js');   // waits for the page's pending work, the fixed time its limit
var { chromium } = require('playwright'), path = require('path'), cp = require('child_process');
var args = process.argv.slice(2), localPage = args.indexOf('--page') >= 0, here = path.join(__dirname, '..');
var base = args.filter(function (a) { return a.slice(0, 2) !== '--'; })[0] || 'https://viewer-source.github.io/';
(async function () {
  var b = await chromium.launch(), page = await b.newPage({ viewport: { width: 1300, height: 400 } }), errs = [], bad = 0;
  var ok = function (what, v, more) { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + what + (more ? '  ' + more : '')); };
  page.setDefaultTimeout(60000);
  page.on('pageerror', function (e) { errs.push(e.message); });
  if (localPage) {
    var d = cp.execFileSync('git', ['diff', '-U2', process.env.REV || 'HEAD', '--', '_includes/atlas-app.html'], { cwd: here, maxBuffer: 1 << 26 }).toString(), hunks = [];
    d.split(/\n(?=@@ )/).slice(1).forEach(function (h) { var o = [], n = []; h.split('\n').slice(1).forEach(function (l) { if (l[0] === ' ') { o.push(l.slice(1)); n.push(l.slice(1)); } else if (l[0] === '-') o.push(l.slice(1)); else if (l[0] === '+') n.push(l.slice(1)); }); hunks.push([o.join('\n'), n.join('\n')]); });
    await page.route(function (u) { return u.href.split('#')[0].split('?')[0] === base.split('#')[0]; }, async function (r) {
      var res = await r.fetch(), t = await res.text(), miss = 0;
      hunks.forEach(function (h) { if (t.indexOf(h[0]) < 0) miss++; else t = t.replace(h[0], function () { return h[1]; }); });
      if (miss) console.log('WRONG the page\'s changes did not apply (' + miss + ' of ' + hunks.length + ')');
      r.fulfill({ response: res, body: t, headers: Object.assign({}, res.headers(), { 'content-type': 'text/html; charset=utf-8' }) });
    });
  }
  await page.goto(base, { waitUntil: 'load' });
  await page.waitForSelector('#m2-list .m2-map'); await settle(page, 3000);
  // every folder opened, so the folders' sizes and places are seen
  for (var t = 0; t < 40; t++) {
    var more = await page.evaluate(function () { var g = document.querySelector('#m2-list .m2-group.m2-shut:not(.m2-link-group) .m2-gx'); if (g) g.click(); return !!g; });
    if (!more) break; await settle(page, 150);
  }
  // the last map of the longest folder whose heading can be scrolled to near the box's bottom, so that folder opened from its heading has the map's row below the box
  var pick = await page.evaluate(function () {
    var box = document.getElementById('m2-list'), best = null, rel = function (e) { return e.getBoundingClientRect().top - box.getBoundingClientRect().top + box.scrollTop; };
    box.querySelectorAll('.m2-group').forEach(function (g, i) {
      var rows = [], n = g.nextElementSibling;
      while (n && !n.classList.contains('m2-group')) { if (n.classList.contains('m2-map')) rows.push(n); n = n.nextElementSibling; }
      if (rows.length >= 4 && rel(g) + 3 * g.offsetHeight > box.clientHeight + 20 && (!best || rows.length > best.n)) best = { i: i, n: rows.length, id: rows[rows.length - 1].getAttribute('data-stem') };
    });
    return best;
  });
  ok('a folder with maps low in the list', !!pick, pick && pick.n + ' maps');
  await page.goto(await mapAddr.url(base + '#' + pick.id), { waitUntil: 'load' }); await settle(page, 3000);
  var head = function () { return page.evaluate(function (i) { var box = document.getElementById('m2-list'), h = box.querySelectorAll('.m2-group')[i], a = h.querySelector('.m2-gx').getBoundingClientRect(); return { top: box.scrollTop, y: Math.round(h.getBoundingClientRect().top), x: Math.round(h.getBoundingClientRect().left + 20), cy: Math.round(a.top + a.height / 2), shut: h.classList.contains('m2-shut'), on: !!box.querySelector('.m2-on'), h: box.clientHeight, bt: Math.round(box.getBoundingClientRect().top) }; }, pick.i); };
  // the heading near the box's bottom, then its folder closed and opened by its arrow
  await page.evaluate(function (i) { var box = document.getElementById('m2-list'), h = box.querySelectorAll('.m2-group')[i]; box.scrollTop = Math.max(0, h.getBoundingClientRect().top - box.getBoundingClientRect().top + box.scrollTop - box.clientHeight + 3 * h.offsetHeight); }, pick.i);
  await settle(page, 300);
  var a = await head();
  if (!a.shut) { await page.mouse.click(a.x, a.cy); await page.waitForTimeout(500); a = await head(); }   // time must pass: a second press on a folder's name within 400 ms of the last counts as the same one (atlas-app.html, foldLast)
  ok('closed', a.shut);
  await page.mouse.click(a.x, a.cy); await settle(page, 500);
  var o = await head();
  ok('opened in place', !o.shut && o.y === a.y, a.y + ' -> ' + o.y);
  var below = await page.evaluate(function () { var box = document.getElementById('m2-list'), on = box.querySelector('.m2-on'); return on && on.getBoundingClientRect().top > box.getBoundingClientRect().bottom; });
  ok('the map shown is out of sight below', below);
  // a rebuild of the list not caused by the folder (the search box's input event, nothing typed)
  await page.evaluate(function () { document.getElementById('m2-search').dispatchEvent(new Event('input')); });
  await settle(page, 500);
  var r = await head();
  ok('a rebuild keeps the list where it was', r.top === o.top && r.y === o.y, 'scrollTop ' + o.top + ' -> ' + r.top);
  // another map shown: the list follows it
  await page.evaluate(function () { if (document.activeElement) document.activeElement.blur(); });
  await page.keyboard.press('ArrowUp'); await settle(page, 1500);
  var f = await page.evaluate(function () { var box = document.getElementById('m2-list'), on = box.querySelector('.m2-on'), br = box.getBoundingClientRect(), r = on && on.getBoundingClientRect(); return !!r && r.top >= br.top && r.bottom <= br.bottom; });
  ok('another map shown is brought into sight', f);
  ok('no page errors', !errs.length, errs.slice(0, 3).join(' | '));
  console.log(bad ? bad + ' WRONG' : 'all ok');
  await b.close(); process.exit(bad ? 1 : 0);
})();
