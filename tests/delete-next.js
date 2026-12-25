// Which map is shown after the map shown is deleted (own.js nextRow): the next map of its own group, the one below it,
// else the one above; the maps outside any group count as one group; every row counts, a closed group's too, so the
// result does not depend on which groups are open. With no other map in its group the map stays on screen and Deleted
// opens with its row lit. Deleted's heading is never tinted. A reader's own maps, no token.
//   1. A map in a closed group deleted (Cmd+Delete, Ctrl+Delete elsewhere): the next map of that group shown, its group
//      opened to show that map's row (the list follows the map shown), every other group as before.
//   2. A map alone outside any group, another group open, deleted: it stays shown, Deleted opened with its row lit; no
//      other map opened.
//   3. Cmd+Z after 2: the map back in its place, still shown.
//   No script error.
//   node tests/delete-next.js [base address] [--local]
// --local: the editor and the viewer of the working tree routed into the live page (the page's changes since REV,
// default HEAD; build the editor first), as tests/deleted.js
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

  // 1. a map in a closed group
  await menu('#m2-list .m2-group:not(.m2-link-group) >> nth=0', 'New SBGN-ML map'); var k1 = await made();
  var g1 = await groupOf(k1), in1 = await rowsOf(g1), at1 = in1.indexOf(k1), want1 = in1[at1 + 1] || in1[at1 - 1];
  ok('1. the new map in a group with other maps', !!g1 && !!want1, g1 + ' ' + in1.join(','));
  await choose(k1);
  await fold(g1); var before1 = await shut();
  ok('1. its group closed', before1.indexOf(g1 + ':shut') >= 0, before1);
  await page.keyboard.press(mod + '+Delete'); await settle(page, 2500);
  ok('1. the next map of its group shown', (await lit()) === want1, want1 + ' ' + (await lit()));
  ok('1. its group opened to show that map\'s row, every other group as before', (await shut()) === before1.replace(g1 + ':shut', g1 + ':open'), before1 + ' -> ' + (await shut()));
  var tint = await page.$eval('#m2-list .m2-bin', function (h) { return getComputedStyle(h).animationName; }).catch(function () { return 'none'; });
  ok('1. Deleted\'s heading not tinted', tint === 'none', tint);

  // 2. a map alone outside any group, another group open
  await menu('#m2-list .m2-group:not(.m2-link-group) >> nth=0', 'New SBGN-ML map'); var k2 = await made();
  await list(); await clip.cutPaste(page, '#m2-list .m2-map[data-key~="' + k2 + '"]', '');   // Cut, Paste on the list's empty space: the top level
  var top = await rowsOf('');
  ok('2. the map alone outside any group', top.length === 1 && top[0] === k2, top.join(','));
  await choose(k2);
  var open2 = await shut();
  ok('2. another group open', /:open/.test(open2), open2);
  await page.keyboard.press(mod + '+Delete'); await settle(page, 2500);
  ok('2. the map stays shown', (await hash()) === k2, await hash());
  ok('2. Deleted opened, its row lit there', /open$/.test(await head()) && (await lit()) === k2 + ' binned', (await head()) + ' | ' + (await lit()));
  ok('2. no group opened or closed', (await shut()) === open2, open2 + ' -> ' + (await shut()));

  // 3. Cmd+Z
  await page.keyboard.press(mod + '+z'); await settle(page, 2500);
  ok('3. Cmd+Z: the map back outside any group, shown', (await rowsOf('')).indexOf(k2) >= 0 && (await hash()) === k2 && (await lit()) === k2, (await rowsOf('')).join(',') + ' ' + (await hash()));

  ok('no script error', !errs.length, errs.join(' | '));
  await b.close();
  console.log(bad ? bad + ' wrong' : 'all ok');
  process.exit(bad ? 1 : 0);
})();
