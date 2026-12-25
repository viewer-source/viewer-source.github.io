// Keep for offline and Stop keeping on the list's right-click (atlas-app.html offItems; notes/offline.md, Session 5
// design), live with the site's worker:
//   A on a map of a group none of whose maps was opened: Keep for offline (<size>); chosen, its files kept; then Stop
//     keeping, its files let go.
//   B on that group's heading: the same for the whole group; a map in it has no item while the group is chosen.
//   C the group of the map opened (10 MB or less): no item, kept by itself.
//   D the list's empty space: Keep for offline (<size>) while the list is over 10 MB; not chosen (the demo's is 46 MB);
//     after E, so the worker that met the network down must have been told it is back (atlas-app.html offProbe).
//   E offline: no Keep for offline; Stop keeping still there.
//   node tests/offline-keep.js [base address]
var mapAddr = require('./lib/map-id.js');
var { chromium } = require('playwright');
require('./lib/show-hidden.js');   // the group Tests, left out of the demo's list, shown again for the test
var base = process.argv.slice(2).filter(function (a) { return a[0] !== '-'; })[0] || 'https://viewer-source.github.io/';
var scope = new URL(base).pathname, bad = 0;
function ok(what, v, more) { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + what + (more ? '  ' + more : '')); }
function wait(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
(async function () {
  var b = await chromium.launch(), ctx = await b.newContext({ viewport: { width: 1400, height: 900 } });
  await ctx.addInitScript(function () { try { localStorage.setItem('atlas-sw-test', '1'); localStorage.setItem('atlas-where-asked', '1'); } catch (e) {} });
  var page = await ctx.newPage(), errs = [];
  page.on('pageerror', function (e) { errs.push(e.message); });
  var keys = function () {
    return page.evaluate(function (scope) {
      return caches.keys().then(function (n) { var k = n.filter(function (x) { return x.slice(x.indexOf(':') + 1) === scope; })[0]; return k ? caches.open(k).then(function (c) { return c.keys(); }) : []; })
        .then(function (ks) { return ks.map(function (k) { return new URL(k.url).pathname; }); });
    }, scope);
  };
  var pathOf = function (u) { return new URL(u, base).pathname; };
  var until = async function (test, ms) { var t = Date.now(), k; do { k = await keys().catch(function () { return []; }); if (test(k)) return k; await wait(1000); } while (Date.now() - t < ms); return k; };
  var menu = async function (sel) {   // the list's right-click menu over sel: its items' names
    await page.keyboard.press('Escape').catch(function () {});
    var el = typeof sel === 'string' ? await page.$(sel) : sel;
    await el.scrollIntoViewIfNeeded(); await wait(150);
    var r = await el.boundingBox();
    await page.mouse.click(r.x + Math.min(40, r.width / 2), r.y + r.height / 2, { button: 'right' }); await wait(300);
    return page.$$eval('.m2-cx button', function (l) { return l.map(function (x) { return x.textContent; }); });
  };
  var pick = async function (name) { await page.click('.m2-cx button:has-text("' + name + '")'); await wait(300); };
  var offItem = function (items) { return items.filter(function (t) { return /offline/.test(t); }); };

  await page.goto(await mapAddr.url(base + '#test-glycolysis-graphml'));
  await page.waitForFunction(function () { return navigator.serviceWorker && navigator.serviceWorker.controller; }, null, { timeout: 30000 }).catch(function () {});
  ok('a worker controls the page', await page.evaluate(function () { return !!navigator.serviceWorker.controller; }));
  await page.waitForSelector('#m2-list .m2-map', { state: 'visible', timeout: 30000 }); await wait(4000);
  var list = await page.evaluate(function () { return fetch('/index.json').then(function (r) { return r.json(); }); });
  var open = list.filter(function (m) { return m.id === 'test-glycolysis-graphml'; })[0];
  var groups = {}; list.forEach(function (m) { if (m.group && !m.mine) (groups[m.group] = groups[m.group] || []).push(m); });
  var size = function (l) { return l.reduce(function (a, m) { return a + (m.size > 0 ? m.size : Infinity); }, 0); };
  var other = Object.keys(groups).filter(function (g) { return g !== open.group && size(groups[g]) < 8 * 1048576 && groups[g].length > 1; })[0];
  ok('a second group to keep', !!other, other + ' (' + (other && groups[other].length) + ' maps)');
  var pics = function (ms) { return ms.map(function (m) { return pathOf(m.image); }); };
  var heading = '#m2-list .m2-group[data-group="' + other + '"]';
  if (await page.$eval(heading, function (h) { return h.classList.contains('m2-shut'); }).catch(function () { return false; })) { await page.click(heading); await wait(500); }

  // A one map
  var m1 = groups[other][0], row = '#m2-list .m2-map[data-key~="' + m1.id + '"]';
  var it = offItem(await menu(row));
  ok('A a map of a group not opened: Keep for offline (<size>)', it.length === 1 && /^Keep for offline \(\d+(\.\d)? (KB|MB)\)$/.test(it[0]), it.join(' | '));
  var dls = await menu(row);
  ok('A after its downloads', dls.indexOf(it[0]) > dls.indexOf('Download SVG') && dls.indexOf('Download SVG') >= 0, dls.join(' | '));
  await pick('Keep for offline');
  var own1 = m1.downloads && m1.downloads[0] ? pathOf(m1.downloads[0].url) : null;
  var k = await until(function (k) { return k.indexOf(pathOf(m1.image)) >= 0 && (!own1 || k.indexOf(own1) >= 0); }, 60000);
  ok('A its picture kept', k.indexOf(pathOf(m1.image)) >= 0);
  ok('A its own file kept', !own1 || k.indexOf(own1) >= 0, own1);
  it = offItem(await menu(row));
  ok('A then Stop keeping for offline', it.join() === 'Stop keeping for offline', it.join(' | '));
  await pick('Stop keeping for offline'); await wait(1500);
  k = await keys();
  ok('A stopped: its picture let go', k.indexOf(pathOf(m1.image)) < 0);
  it = offItem(await menu(row));
  ok('A Keep for offline offered again', /^Keep for offline/.test(it[0] || ''), it.join(' | '));

  // B the group
  it = offItem(await menu(heading));
  var gsize = size(groups[other]);
  ok('B the group: Keep for offline (<size>)', it.length === 1 && /^Keep for offline \(/.test(it[0]), it.join(' | ') + '  (index ' + (gsize / 1048576).toFixed(1) + ' MB)');
  await pick('Keep for offline');
  k = await until(function (k) { return pics(groups[other]).every(function (p) { return k.indexOf(p) >= 0; }); }, 120000);
  ok('B every map of the group kept', pics(groups[other]).every(function (p) { return k.indexOf(p) >= 0; }), groups[other].length + ' maps');
  it = offItem(await menu(row));
  ok('B a map in the chosen group: no item', !it.length, it.join(' | '));
  it = offItem(await menu(heading));
  ok('B the heading: Stop keeping for offline', it.join() === 'Stop keeping for offline', it.join(' | '));
  // E offline
  await ctx.setOffline(true); await wait(500);
  it = offItem(await menu(heading));
  ok('E offline: Stop keeping still there', it.join() === 'Stop keeping for offline', it.join(' | '));
  var g2 = Object.keys(groups).filter(function (g) { return g !== open.group && g !== other; })[0];
  if (g2) { it = offItem(await menu('#m2-list .m2-group[data-group="' + g2 + '"]')); ok('E offline: no Keep for offline', !it.length, it.join(' | ')); }
  await ctx.setOffline(false); await wait(500);
  await menu(heading); await pick('Stop keeping for offline'); await wait(1500);
  k = await keys();
  ok('B stopped: the group\'s pictures let go', pics(groups[other]).every(function (p) { return k.indexOf(p) < 0; }));
  ok('B stopped: the map opened kept', k.indexOf(pathOf(open.image)) >= 0);

  // C the opened map's group
  if (open.group && size(groups[open.group]) <= 10 * 1048576) {
    it = offItem(await menu('#m2-list .m2-group[data-group="' + open.group + '"]'));
    ok('C the group of the map opened: no item (kept by itself)', !it.length, it.join(' | '));
  }
  // D the list
  var all = size(list.filter(function (m) { return !m.mine; }));
  var lr = await page.$eval('#m2-list', function (l) { var r = l.getBoundingClientRect(); return [r.left + 40, r.bottom + 30]; });
  await page.keyboard.press('Escape'); await page.mouse.click(lr[0], lr[1], { button: 'right' }); await wait(300);
  it = offItem(await page.$$eval('.m2-cx button', function (l) { return l.map(function (x) { return x.textContent; }); }));
  ok('D the list (' + (all / 1048576).toFixed(0) + ' MB): Keep for offline (<size>)', all > 10 * 1048576 ? /^Keep for offline \(/.test(it[0] || '') : !it.length, it.join(' | '));
  await page.keyboard.press('Escape');
  ok('no script errors', !errs.length, errs.join(' | '));
  await b.close();
  console.log(bad ? bad + ' WRONG' : 'all ok'); process.exit(bad ? 1 : 0);
})();
