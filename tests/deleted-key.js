// Cmd+Delete (Ctrl+Delete elsewhere) on a map in Deleted deletes it forever, as its menu's Delete forever, no dialog
// (the key pressed a second time on a deleted map means it). A reader's own maps, no token.
//   1. Two new maps put into Deleted by the key; the first chosen there, the key again: gone from the list, the second
//      map (the next in Deleted) shown.
//   2. The key on that one: gone too, Deleted empty of both.
//   3. Delete forever's menu item shows the key (Ctrl+Del off a Mac, where Del alone is Delete map's).
//   4. Delete alone on a deleted map: kept (it cannot be undone, so the key keeps its modifier).
//   No script error.
//   node tests/deleted-key.js [base address] [--local]
var mapAddr = require('./lib/map-id.js');
var shownId = require('./lib/shown-id.js');   // the map shown, as its list id
var settle = require('./lib/settle.js');   // waits for the page's pending work, the fixed time its limit
var { chromium } = require('playwright'), path = require('path'), cp = require('child_process'), SL = require('./lib/site-list.js');
require('./lib/show-hidden.js');
var clip = require('./lib/clip.js');
var base = process.argv[2] && process.argv[2][0] !== '-' ? process.argv[2] : 'https://viewer-source.github.io/';
var local = process.argv.indexOf('--local') > 0, here = path.join(__dirname, '..');
function viewerHunks() {
  var d = cp.execFileSync('git', ['diff', '-U2', process.env.REV || 'HEAD', '--', '_includes/atlas-app.html'], { cwd: here, maxBuffer: 1 << 26 }).toString();
  return d.split(/\n(?=@@ )/).slice(1).map(function (h) {
    var o = [], n = [];
    h.split('\n').slice(1).forEach(function (l) { if (l[0] === ' ') { o.push(l.slice(1)); n.push(l.slice(1)); } else if (l[0] === '-') o.push(l.slice(1)); else if (l[0] === '+') n.push(l.slice(1)); });
    return [o.join('\n'), n.join('\n')];
  });
}
(async function () {
  var b = await chromium.launch(), ctx = await b.newContext({ viewport: { width: 1400, height: 900 } }), page = await ctx.newPage(), errs = [], bad = 0;
  var mod = process.platform === 'darwin' ? 'Meta' : 'Control';
  page.on('pageerror', function (e) { errs.push(e.message); });
  page.on('dialog', function (d) { d.accept().catch(function () {}); });
  var ok = function (what, v, more) { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + what + (more && !v ? '  ' + more : '')); };
  if (!local) await SL.routeSetup3(page, base);
  if (local) {
    var ed = require('./editor-now.js')(here), hunks = viewerHunks();
    await page.route(/\/editor\/editor\.js/, function (r) { r.fulfill({ contentType: 'application/javascript', body: ed }); });
    await page.route(function (u) { return u.href.split('#')[0] === base.split('#')[0]; }, async function (r) {
      var res = await r.fetch(), t = await res.text(), miss = 0;
      hunks.forEach(function (h) { if (t.indexOf(h[0]) < 0) miss++; else t = t.replace(h[0], function () { return h[1]; }); });
      if (miss) console.log('WRONG the viewer\'s changes did not apply to the page (' + miss + ' of ' + hunks.length + ')');
      r.fulfill({ response: res, body: SL.setup3(t), headers: Object.assign({}, res.headers(), { 'content-type': 'text/html; charset=utf-8' }) });
    });
  }
  var list = async function () { if (!(await page.$('#m2-list .m2-map:visible'))) await page.click('.m2-ri[data-win="list"]'); await page.waitForSelector('#m2-list .m2-map', { state: 'visible', timeout: 30000 }); };
  var menu = async function (sel, item) { await list(); await page.click(sel, { button: 'right' }); await settle(page, 300); await page.click('.m2-cx button:text-is("' + item + '")'); await settle(page, 1500); };
  var hash = async function () { return decodeURIComponent(await shownId(page)).replace(/^[a-z0-9]+\//, ''); };   // a map of this browser by its list id (its address is its ID)
  var lit = function () { return page.evaluate(function () { var c = document.querySelector('#m2-list .m2-map.m2-on'); return c ? c.dataset.stem + (c.classList.contains('m2-binned') ? ' binned' : '') : ''; }); };
  var head = function () { return page.$eval('#m2-list .m2-bin', function (h) { return h.textContent + (h.classList.contains('m2-shut') ? ' shut' : ' open'); }).catch(function () { return ''; }); };
  var shut = function () { return page.$$eval('#m2-list .m2-group:not(.m2-bin)', function (l) { return l.map(function (h) { return h.dataset.group + (h.classList.contains('m2-shut') ? ':shut' : ':open'); }).join('|'); }); };
  var rowsOf = function (g) { return page.$$eval('#m2-list .m2-map:not(.m2-binned)', function (l, g) { return l.filter(function (b) { return (b.getAttribute('data-group') || '') === g; }).map(function (b) { return b.dataset.stem; }); }, g); };
  var groupOf = function (id) { return page.$eval('#m2-list .m2-map[data-key~="' + id + '"]', function (b) { return b.getAttribute('data-group') || ''; }); };
  var fold = async function (g) { await page.$eval('#m2-list .m2-group[data-group="' + g + '"] .m2-gx', function (a) { a.click(); }); await settle(page, 500); };
  var choose = async function (id) { if (!(await page.$('#m2-list .m2-map.m2-on[data-key~="' + id + '"]'))) await page.click('#m2-list .m2-map[data-key~="' + id + '"]'); await settle(page, 1500); };   // a click on the map already shown would open its name field
  var made = async function () { await page.keyboard.press('Escape'); await settle(page, 300); if (await page.$('.m2-editing')) { await page.keyboard.press('e'); await settle(page, 1500); } await list(); return hash(); };

  await page.goto(await mapAddr.url(base + '#test-glycolysis-graphml'), { waitUntil: 'load' });
  await page.waitForSelector('.m2-ri[data-win="edit"]', { state: 'attached', timeout: 30000 }); await settle(page, 3000);
  await list();

  var binRows = function () { return page.$$eval('#m2-list .m2-map.m2-binned', function (l) { return l.map(function (b) { return b.dataset.stem; }); }); };
  var openBin = async function () { if (/shut$/.test(await head())) { await page.$eval('#m2-list .m2-bin .m2-gx', function (a) { a.click(); }); await settle(page, 500); } };
  await menu('#m2-list .m2-group:not(.m2-link-group) >> nth=0', 'New SBGN-ML map'); var a = await made();
  await choose(a); await page.keyboard.press(mod + '+Delete'); await settle(page, 2500);
  await menu('#m2-list .m2-group:not(.m2-link-group) >> nth=0', 'New SBGN-ML map'); var c = await made();
  await choose(c); await page.keyboard.press(mod + '+Delete'); await settle(page, 2500);
  await openBin();
  var bins = await binRows();
  ok('1. both maps in Deleted', bins.indexOf(a) >= 0 && bins.indexOf(c) >= 0, bins.join(','));
  var first = bins.indexOf(a) < bins.indexOf(c) ? a : c, second = first === a ? c : a;
  // 3 first, on the row's menu
  await page.click('#m2-list .m2-map[data-key~="' + first + '"]', { button: 'right' }); await settle(page, 300);
  var item = await page.$eval('.m2-cx', function (x) { return Array.prototype.map.call(x.querySelectorAll('button'), function (b) { return b.textContent + ' ' + (b.dataset.key || ''); }).filter(function (t) { return /^Delete forever/.test(t); })[0] || ''; }).catch(function () { return ''; });
  ok('3. Delete forever shows the key', /Delete forever/.test(item) && (mod === 'Meta' ? /\u2318\u232B/ : /Ctrl\+Del/).test(item), JSON.stringify(item));
  await page.keyboard.press('Escape'); await settle(page, 300);
  await choose(first);
  ok('1. the first deleted map shown', (await lit()) === first + ' binned', await lit());
  await page.keyboard.press('Delete'); await settle(page, 2000);   // Delete alone never deletes forever (off a Mac it puts a map in Deleted)
  ok('4. Delete alone on a deleted map: kept', !!(await page.$('#m2-list .m2-map[data-key~="' + first + '"]')), (await binRows()).join(','));
  await page.keyboard.press(mod + '+Delete'); await settle(page, 2500);
  ok('1. gone from the list', !(await page.$('#m2-list .m2-map[data-key~="' + first + '"]')), (await binRows()).join(','));
  ok('1. the next map in Deleted shown', (await lit()) === second + ' binned' && (await hash()) === second, (await lit()) + ' ' + (await hash()));
  await page.keyboard.press(mod + '+Delete'); await settle(page, 2500);
  bins = await binRows();
  ok('2. the second gone too', bins.indexOf(a) < 0 && bins.indexOf(c) < 0, bins.join(','));
  await page.reload({ waitUntil: 'load' }); await settle(page, 4000); await list(); await openBin();
  bins = await binRows();
  ok('2. still gone after a reload', bins.indexOf(a) < 0 && bins.indexOf(c) < 0, bins.join(','));

  ok('no script error', !errs.length, errs.join(' | '));
  await b.close();
  console.log(bad ? bad + ' wrong' : 'all ok');
  process.exit(bad ? 1 : 0);
})();
