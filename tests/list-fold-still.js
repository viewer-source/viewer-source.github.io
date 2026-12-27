// A group heading opened or closed stays under the pointer: scrolled to the list's end, a heading near the bottom has its arrow
// clicked six times (closed, opened, ...) and must keep its place on screen each time; the same for one at the top (clicked on its name: step 7)
// and one in the middle; then the list is scrolled up and back, and the heading still opens and closes in place.
//   node tests/list-fold-still.js [base address] [--page]
// --page: the page's changes since HEAD (or REV, the commit live now) routed into the live page
var { chromium } = require('playwright'), path = require('path'), cp = require('child_process');
require('./lib/show-hidden.js');   // the group Tests shown: the site lists 13 maps since 81 were deleted, too few for a list that scrolls
var settle = require('./lib/settle.js');   // waits for the page's pending work, the fixed time its limit
var args = process.argv.slice(2), localPage = args.indexOf('--page') >= 0, here = path.join(__dirname, '..');
var base = args.filter(function (a) { return a.slice(0, 2) !== '--'; })[0] || 'https://viewer-source.github.io/';
(async function () {
  var b = await chromium.launch(), page = await b.newPage({ viewport: { width: 1300, height: 640 } }), errs = [], bad = 0;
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
  await page.waitForSelector('#m2-list .m2-group'); await settle(page, 3000);
  // every group open at the start
  await page.evaluate(function () { try { Object.keys(localStorage).forEach(function (k) { if (/closed/i.test(k)) localStorage.removeItem(k); }); } catch (e) {} });
  await page.reload({ waitUntil: 'load' }); await page.waitForSelector('#m2-list .m2-group'); await settle(page, 3000);
  // the window's height set so the list scrolls and its last group fits in the box at the list's end, whatever the site
  // lists: a last group taller than the box (the group Tests, 40 maps) leaves no heading in sight there
  var fit = await page.evaluate(function () { var b = document.getElementById('m2-list'), hs = b.querySelectorAll('.m2-group'), h = hs[hs.length - 1]; return { all: b.scrollHeight, box: b.clientHeight, last: b.scrollHeight - (h.getBoundingClientRect().top - b.getBoundingClientRect().top + b.scrollTop), vh: window.innerHeight }; });
  if (fit.last + 40 >= fit.box || fit.all < fit.box + 100) {
    var want = Math.round((fit.last + 40 + fit.all - 60) / 2);
    if (fit.last + 40 < fit.all - 60) { await page.setViewportSize({ width: 1300, height: fit.vh + want - fit.box }); await settle(page, 800); }
  }
  var info = function (i) { return page.evaluate(function (i) { var box = document.getElementById('m2-list'), h = box.querySelectorAll('.m2-group')[i], r = h.getBoundingClientRect(); return { y: Math.round(r.top), x: Math.round(r.left + 40), cy: Math.round(r.top + r.height / 2), shut: h.classList.contains('m2-shut'), n: box.querySelectorAll('.m2-group').length, top: box.scrollTop, name: h.textContent }; }, i); };
  var n = (await info(0)).n;
  ok('the list scrolls', await page.evaluate(function () { var b = document.getElementById('m2-list'); return b.scrollHeight > b.clientHeight + 50; }));
  var trial = async function (what, i, scroll) {
    await page.evaluate(function (a) { var b = document.getElementById('m2-list'), h = b.querySelectorAll('.m2-group')[a[1]]; b.scrollTop = a[0] === 'end' ? b.scrollHeight : a[0] === 'mid' ? h.getBoundingClientRect().top - b.getBoundingClientRect().top + b.scrollTop - b.clientHeight / 2 : 0; }, [scroll, i]);   // mid: the heading in the middle of the box, wherever the list's groups put it
    await settle(page, 200);
    var a = await info(i), moved = [], shut = a.shut;
    for (var k = 0; k < 6; k++) {
      await page.mouse.click(a.x, a.cy); await page.waitForTimeout(450);   // time must pass: past the double-click time (a second press on a folder's name within 400 ms counts as the same, atlas-app.html foldLast)
      var c = await info(i);
      if (c.y !== a.y) moved.push(k + 1 + ': ' + (c.y - a.y));
      if (c.shut === shut) moved.push(k + 1 + ': not toggled');
      shut = c.shut;
    }
    ok(what + ' (' + a.name + ') stays in place over six clicks', !moved.length, moved.join(', '));
  };
  // the last headings at the list's end, where closing shortens the list under the reader
  var vis = await page.evaluate(function () { var b = document.getElementById('m2-list'), br = b.getBoundingClientRect(); b.scrollTop = b.scrollHeight; var hs = b.querySelectorAll('.m2-group'), out = []; hs.forEach(function (h, i) { var r = h.getBoundingClientRect(); if (r.top > br.top && r.bottom < br.bottom && !h.classList.contains('m2-shut')) out.push(i); }); return out; });
  await trial('a heading at the list\'s end', vis[vis.length - 1], 'end');
  await trial('a heading higher at the list\'s end', vis[0], 'end');
  await trial('a heading in the middle', Math.floor(n / 2), 'mid');
  await trial('the first heading', 0, 0);
  // close a group at the end, scroll up and back down: the blank shrinks, nothing moves on screen
  await page.evaluate(function () { var b = document.getElementById('m2-list'); b.scrollTop = b.scrollHeight; }); await settle(page, 200);
  var i0 = vis[0], a0 = await info(i0);
  await page.mouse.click(a0.x, a0.cy); await settle(page, 450);
  var pad = await page.evaluate(function () { var p = document.querySelector('#m2-list > .m2-list-pad'); return p ? p.offsetHeight : 0; });
  await page.mouse.move(a0.x, a0.cy); await page.mouse.wheel(0, -2000); await settle(page, 500);
  var pad2 = await page.evaluate(function () { var p = document.querySelector('#m2-list > .m2-list-pad'); return p ? p.offsetHeight : 0; });
  ok('a blank holds the closed group at the end, gone once scrolled up', pad > 0 && pad2 === 0, pad + ' then ' + pad2);
  await page.mouse.click((await info(i0)).x, (await info(i0)).cy); await settle(page, 450);   // reopen
  ok('no page errors', !errs.length, errs.join(' | '));
  await b.close();
  console.log(bad ? bad + ' WRONG' : 'all ok');
  process.exit(bad ? 1 : 0);
})();
