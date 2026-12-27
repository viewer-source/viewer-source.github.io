// The list's ··· on a map row with the file extensions hidden (Settings, List): none, the menu by the right-click alone, the
// name keeping the row's whole width.
//   1. Extensions hidden: no ··· on any map row; a long name runs to the row's end, cut by its ellipsis.
//   2. The pointer on a long name's end: nothing shown, the name as at rest.
//   3. The right-click on that row opens its menu; Escape closes it.
//   4. Extensions shown: the ··· in the extension's place under the pointer, the name unchanged by it.
//   5. Extensions hidden: no ··· on any folder's heading either, every heading's arrow right after its name (look H) and its name
//      cut only before the arrow; the right-click on a heading opens its menu.
//   6. Extensions shown: every folder's heading but a group of links has its ···, every arrow right after its name (look H; at the row's end in step 7);
//      the pointer on a heading's arrow: its ··· shown there, the arrow hidden.
//   No script error.
//   node tests/list-more-name.js [base address]   PAGE=<built page> serves a page with the working tree's atlas-app.html
var { chromium } = require('playwright'), fs = require('fs');
require('./lib/show-hidden.js');   // the group Tests shown: the site's two example folders hold no name long enough to cut
var settle = require('./lib/settle.js');   // waits for the page's pending work, the fixed time its limit
var base = process.argv[2] || 'https://viewer-source.github.io/';
(async function () {
  var b = await chromium.launch(), errs = [], bad = 0;
  var ok = function (what, v, more) { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + what + (more && !v ? '  ' + more : '')); };
  var mk = async function (hidden) {
    var ctx = await b.newContext({ viewport: { width: 1200, height: 800 } }), page = await ctx.newPage();
    page.on('pageerror', function (e) { errs.push(e.message); });
    if (process.env.PAGE) await page.route(function (u) { return u.origin + u.pathname === base.replace(/\/$/, '') + '/'; }, function (r) { r.fulfill({ status: 200, contentType: 'text/html', body: fs.readFileSync(process.env.PAGE, 'utf8') }); });
    await page.addInitScript(function (h) { try { if (h) localStorage.setItem('atlas-format-ext', 'hidden'); else localStorage.removeItem('atlas-format-ext'); } catch (e) {} }, hidden);
    await page.goto(base, { waitUntil: 'load' });
    await page.waitForSelector('#m2-list .m2-map .m2-name', { timeout: 30000 });
    await settle(page, 800);
    return page;
  };
  var longRow = function (page) {
    return page.$$eval('#m2-list .m2-map', function (l) { for (var i = 0; i < l.length; i++) { var n = l[i].querySelector('.m2-name'); if (l[i].offsetParent && n && n.scrollWidth > n.clientWidth + 1) return i; } return -1; });
  };
  var nameRight = function (page, i) { return page.evaluate(function (i) { var r = document.querySelectorAll('#m2-list .m2-map')[i]; return { name: r.querySelector('.m2-name').getBoundingClientRect().right, row: r.getBoundingClientRect().right }; }, i); };

  var page = await mk(true), i = await longRow(page);
  if (i < 0) { console.log('WRONG no long name in the list to try'); process.exit(1); }
  var dots = await page.$$eval('#m2-list .m2-map .m2-more', function (l) { return l.length; }), rest = await nameRight(page, i);
  ok('1. extensions hidden: no ··· on a map row, a long name to the row\'s end', dots === 0 && rest.row - rest.name < 14, dots + ' ' + JSON.stringify(rest));
  var row = (await page.$$('#m2-list .m2-map'))[i]; await row.scrollIntoViewIfNeeded();
  var bb = await row.boundingBox(); await page.mouse.move(bb.x + bb.width - 12, bb.y + bb.height / 2); await settle(page, 150);
  var on = await nameRight(page, i);
  ok('2. the pointer on the name\'s end: the name as at rest', Math.abs(on.name - rest.name) < 0.5, JSON.stringify([rest, on]));
  await row.click({ button: 'right' }); await settle(page, 250);
  var menu = await page.$('.m2-cx');
  await page.keyboard.press('Escape'); await settle(page, 200);
  ok('3. the right-click opens the row\'s menu; Escape closes it', !!menu && !(await page.$('.m2-cx')));
  var heads = function (page) {
    return page.$$eval('#m2-list .m2-group', function (l) { return l.filter(function (g) { return g.offsetParent && g.querySelector('.m2-gx'); }).map(function (g) { var r = g.getBoundingClientRect(), a = g.querySelector('.m2-gx').getBoundingClientRect(); return { name: g.getAttribute('data-group') || g.textContent, dots: !!g.querySelector('.m2-more'), link: g.classList.contains('m2-link-group'), gap: Math.round(a.left - (g.querySelector('.m2-gn') || g).getBoundingClientRect().right), pad: parseFloat(getComputedStyle(g).paddingRight) }; }); });
  };
  var h5 = await heads(page);
  ok('5. extensions hidden: no ··· on a folder\'s heading, the arrow right after its name (look H)', h5.length > 0 && h5.every(function (h) { return !h.dots && h.gap >= 0 && h.gap < 10 && h.pad === 30; }), JSON.stringify(h5.filter(function (h) { return h.dots || h.gap < 0 || h.gap >= 10 || h.pad !== 30; }).slice(0, 3)));
  var gh = await page.$('#m2-list .m2-group[data-group]:not(.m2-link-group)');
  if (gh) { await gh.scrollIntoViewIfNeeded(); await gh.click({ button: 'right' }); await settle(page, 250); }
  var gm = await page.$('.m2-cx');
  await page.keyboard.press('Escape'); await settle(page, 200);
  ok('5. the right-click on a folder\'s heading opens its menu', !!gh && !!gm);
  await page.context().close();

  page = await mk(false);
  var k = (await page.$$eval('#m2-list .m2-map', function (l) { return l.map(function (r, i) { var n = r.querySelector('.m2-name'); return r.offsetParent && n && n.scrollWidth > n.clientWidth + 1 && r.querySelector('.m2-fx > .m2-more') ? i : -1; }).filter(function (i) { return i >= 0; }); }))[0];
  if (k === undefined) ok('4. a long name with its extension to try', false);
  else {
    var w0 = await nameRight(page, k), r4 = (await page.$$('#m2-list .m2-map'))[k]; await r4.scrollIntoViewIfNeeded();
    var fb = await (await r4.$('.m2-fx')).boundingBox(); await page.mouse.move(fb.x + fb.width / 2, fb.y + fb.height / 2); await settle(page, 150);
    var w1 = await nameRight(page, k), op = await page.evaluate(function (k) { return getComputedStyle(document.querySelectorAll('#m2-list .m2-map')[k].querySelector('.m2-more')).opacity; }, k);
    ok('4. extensions shown: ··· in the extension\'s place, the name unchanged', op === '1' && Math.abs(w1.name - w0.name) < 0.5, JSON.stringify([w0, w1, op]));
  }
  var h6 = await heads(page);
  ok('6. extensions shown: every folder\'s heading but a group of links has its ···, every arrow right after its name (look H), all in one line', h6.length > 0 && h6.every(function (h) { return h.dots === !h.link && h.gap >= 0 && h.gap < 10 && h.pad === 30; }), JSON.stringify(h6.slice(0, 4)));
  var gx = await page.$('#m2-list .m2-group.m2-has-more[data-group] .m2-gx');
  if (gx) { await gx.scrollIntoViewIfNeeded(); var gb = await gx.boundingBox(); await page.mouse.move(gb.x + gb.width / 2, gb.y + gb.height / 2); await settle(page, 200); }
  var hv0 = gx && await page.evaluate(function (a) { var g = a.closest('.m2-group'); return { dots: getComputedStyle(g.querySelector(':scope > .m2-more')).opacity, arrow: getComputedStyle(a).visibility }; }, gx);
  ok('6. the pointer on a heading\'s arrow: the arrow stays, no ··· yet', !!hv0 && hv0.dots === '0' && hv0.arrow === 'visible', JSON.stringify(hv0));
  var mo = gx && await page.evaluateHandle(function (a) { return a.closest('.m2-group').querySelector(':scope > .m2-more'); }, gx);
  if (mo) { var mb = await mo.boundingBox(); await page.mouse.move(mb.x + mb.width / 2, mb.y + mb.height / 2); await settle(page, 200); }
  var hv = gx && await page.evaluate(function (a) { var g = a.closest('.m2-group'); return { dots: getComputedStyle(g.querySelector(':scope > .m2-more')).opacity, arrow: getComputedStyle(a).visibility }; }, gx);
  ok('6. the pointer at the row\'s end: its ··· there, the arrow still in place', !!hv && hv.dots === '1' && hv.arrow === 'visible', JSON.stringify(hv));
  ok('no script error', errs.length === 0, errs.join(' | '));
  await b.close();
  console.log(bad ? bad + ' wrong' : 'all ok');
  process.exit(bad ? 1 : 0);
})();
