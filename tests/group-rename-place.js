// A site group renamed keeps its place in the list (own.js remap, atlas-app.html arrange): its maps are kept in their new
// group in this browser until the site's build gives it, and that group was put after every group of the site, so the
// renamed group jumped to the end. GitHub played by lib/gh-mock.js, the site cut to two groups' maps, a token.
//   1. The first group (three SBGN samples', its name read from the site) renamed (only a letter's case changed, then a new name): each time the first heading, holding
//      the same maps, every other heading where it was. No script error.
//   node tests/group-rename-place.js [base address] [--local]   (PAGE=<built page>: served in place of the site's root page)
var mapAddr = require('./lib/map-id.js');
var settle = require('./lib/settle.js');   // waits for the page's pending work, the fixed time its limit
require('./lib/side-left.js');
require('./lib/show-hidden.js');
var { chromium } = require('playwright'), path = require('path'), fs = require('fs');
var base = process.argv[2] && process.argv[2][0] !== '-' ? process.argv[2] : 'https://viewer-source.github.io/';
var local = process.argv.indexOf('--local') > 0, here = path.join(__dirname, '..');
var KEEP = ['sbgn-glycolysis-lines-2', 'mapk-cascade-lines-2', 'insulin-signalling-lines-2', 'test-colour-test', 'test-glycolysis-graphml'];
var G0;   // the folder of the first three, read from the site's list (its name has changed on the site: case aside, any)
(async function () {
  var b = await chromium.launch(), ctx = await b.newContext({ viewport: { width: 1400, height: 900 } }), page = await ctx.newPage(), errs = [], bad = 0;
  var ok = function (what, v, more) { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + what + (more && !v ? '  ' + more : '')); };
  page.on('pageerror', function (e) { errs.push(e.message); });
  if (local) { var ed = require('./editor-now.js')(here); await page.route(/\/editor\/editor\.js/, function (r) { r.fulfill({ contentType: 'application/javascript', body: ed }); }); }
  await require('./lib/gh-mock.js')(page, ctx, base, KEEP);
  if (process.env.PAGE) await page.route(function (u) { return u.origin + u.pathname === base.replace(/\/$/, '') + '/'; }, function (r) { r.fulfill({ status: 200, contentType: 'text/html', body: fs.readFileSync(process.env.PAGE, 'utf8') }); });
  await page.goto(await mapAddr.url(base + '#test-colour-test'), { waitUntil: 'load' });
  await page.evaluate(function () { localStorage.clear(); localStorage.setItem('atlas-show-hidden', '1'); localStorage.setItem('atlas-edit-token', 'test-token'); });
  await page.reload({ waitUntil: 'load' }); await page.waitForSelector('.m2-ri[data-win="edit"]', { state: 'attached', timeout: 30000 }); await settle(page, 4000);
  if (!(await page.$('#m2-list .m2-map:visible'))) await page.click('.m2-ri[data-win="list"]');
  await settle(page, 800);
  var list = function () { return page.$$eval('#m2-list .m2-group, #m2-list .m2-map', function (l) { return l.map(function (x) { return x.classList.contains('m2-group') ? '#' + x.dataset.group : x.dataset.stem; }); }); };
  var rename = async function (from, to) {
    var sel = '#m2-list .m2-group[data-group="' + from + '"]', h = await page.$(sel + ' .m2-gname') || await page.$(sel);
    if (!h) return false;
    await h.click({ button: 'right' }); await settle(page, 300);   // Rename folder on its menu (renaming by the menu only)
    await page.evaluate(function () { var x = Array.prototype.filter.call(document.querySelectorAll('.m2-cx[role="menu"] button'), function (b) { return b.firstChild && b.firstChild.textContent.trim() === 'Rename folder'; })[0]; if (x) x.click(); }); await settle(page, 800);
    if (!(await page.$('#m2-list .m2-group-edit'))) return false;
    await page.keyboard.press('Control+A'); await page.keyboard.type(to); await page.keyboard.press('Enter'); await settle(page, 2500);
    return true;
  };
  G0 = (await page.evaluate(function () { return fetch('index.json').then(function (r) { return r.json(); }); })).filter(function (m) { return m.id === KEEP[0] && m.group; }).map(function (m) { return m.group; })[0];
  var flip = G0.replace(/([A-Za-z])([^A-Za-z]*)$/, function (x, c, r) { return (c === c.toLowerCase() ? c.toUpperCase() : c.toLowerCase()) + r; });   // a letter's case changed
  var before = await list(), g = G0;
  ok('the group first', before[0] === '#' + G0, before.join(' '));
  for (var to of [flip, 'Figures']) {
    var done = await rename(g, to), now = await list();
    ok('renamed ' + to, done);
    ok(to + ': the same list, the group first, its name the new one', now.join(' ') === before.join(' ').replace('#' + G0, '#' + to), now.join(' '));
    g = to;
  }
  ok('no script error', !errs.length, errs.join(' | '));
  await b.close();
  console.log(bad ? bad + ' WRONG' : 'all ok');
  process.exit(bad ? 1 : 0);
})();
