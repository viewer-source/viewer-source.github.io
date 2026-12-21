// On Default Edit (?style=default-edit), as on every page: without a token the first change is said by the bar at the
// map's top, no window (tests/keeping.js for the bar itself); the folder chosen named in Settings (editor/src/msgs.js), and
// Colours' Original kept in the chosen folder (core.js origToFolder, .viewer/colours/<file>.json), so it is found when
// this browser's own record is gone. The folder is played by the browser's private file system (navigator.storage),
// handed out by showDirectoryPicker. Nothing is saved to the site.
//   node tests/original-folder.js [base address] [viewer folder: its editor served in place of the page's]
var mapAddr = require('./lib/map-id.js');
var settle = require('./lib/settle.js');   // waits for the page's pending work, the fixed time its limit
require('./lib/side-left.js');   // written for the Edit window in the list's place (Left)
var { chromium } = require('playwright'), fs = require('fs'), path = require('path');
var M = require('./lib/messages.js');   // the editor's messages, wherever they are shown
var base = process.argv[2] || 'https://viewer-source.github.io/', local = process.argv[3], bad = 0;
var ok = function (what, v, more) { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + what + (more ? '  ' + more : '')); };
(async function () {
  var b = await chromium.launch(), ctx = await b.newContext({ viewport: { width: 1400, height: 900 } }), page = await ctx.newPage(), errs = [];
  if (local) {
    var ed = require('./editor-now.js')(local);
    await page.route('**/editor/editor.js*', function (r) { r.fulfill({ status: 200, contentType: 'application/javascript', body: ed }); });
    await page.route(/\/renderers\/converter\/(sbgn_edit|cd_make)\.js/, function (r) { var f = /(sbgn_edit|cd_make)\.js/.exec(r.request().url())[0]; r.fulfill({ status: 200, contentType: 'application/javascript', body: fs.readFileSync(path.join(local, 'renderers/converter', f), 'utf8') }); });
  }
  await page.addInitScript(function () {
    window.showDirectoryPicker = function () { return navigator.storage.getDirectory().then(function (r) { return r.getDirectoryHandle('maps', { create: true }); }); };
  });
  page.on('pageerror', function (e) { errs.push(e.message); });
  var F = '#m2-editwin .m2-ed-pmap tr[data-k="cols"] .m2-ed-pdd';
  var val = function () { return page.$eval(F, function (e) { return e.firstChild.textContent; }); };
  var paint = function () { return page.evaluate(function () { var d = new DOMParser().parseFromString(window.m2EditNow().svg, 'image/svg+xml'); return Array.from(d.querySelectorAll('[fill]')).map(function (e) { return e.getAttribute('fill'); }).join(' ').toLowerCase(); }); };
  var pick = async function (name) { await page.click(F); await settle(page, 200); await page.click('body > .m2-ed-pdl button:has-text("' + name + '")'); await settle(page, 3000); };
  var open = async function () {
    await page.waitForSelector('.m2-ri[data-win="edit"]', { timeout: 30000 });
    if (!(await page.$(F + ':visible'))) await page.click('.m2-ri[data-win="edit"]');
    await page.waitForSelector(F, { state: 'visible', timeout: 30000 });
    await page.waitForFunction(function () { var n = window.m2EditNow && window.m2EditNow(); return n && n.svg; }, null, { timeout: 30000 }); await settle(page, 2000);
  };
  await page.goto(await mapAddr.url(base + '?style=default-edit#test-tag-celldesigner'), { waitUntil: 'load' });
  await page.evaluate(function () { localStorage.clear(); localStorage.setItem('atlas-where-asked', '1'); localStorage.setItem('atlas-keep-active', '{"ms":600000}'); });   // the bar's ten minutes reached   // where maps are saved: answered (tests/first-visit.js asks it)
  await page.reload({ waitUntil: 'load' }); await open();
  var p0 = await paint();
  await pick('Mist and sage');
  var l1 = await M.list(page);
  ok('First change: no window, the bar at the map\u2019s top says it', !l1.some(function (x) { return x.where === 'window'; }) && await page.isVisible('#m2-keepbar'), JSON.stringify(l1));
  await page.click('#m2-ed-gh-off'); await page.click('.m2-ask .m2-ask-copy'); await settle(page, 3000);
  var named = await page.$eval('#m2-setwin .m2-set-folder', function (e) { return e.hidden ? '' : e.textContent; }).catch(function () { return ''; });
  ok('Folder chosen: named in Settings, nothing in the Edit window', /Saving to the folder maps/.test(named), named);
  await pick('Original'); await pick('Confetti'); await settle(page, 2000);
  var inFolder = await page.evaluate(function () {
    return navigator.storage.getDirectory().then(function (r) { return r.getDirectoryHandle('maps'); }).then(function (m) { return m.getDirectoryHandle('.viewer'); })
      .then(function (v) { return v.getDirectoryHandle('colours'); }).then(function (c) { var it = c.keys(), out = []; return (function n() { return it.next().then(function (x) { if (x.done) return out; out.push(x.value); return n(); }); })(); }).catch(function (e) { return String(e); });
  });
  ok('The map’s own colours in the folder’s .viewer/colours/', Array.isArray(inFolder) && inFolder.length === 1, JSON.stringify(inFolder));
  await page.evaluate(function () { localStorage.removeItem('atlas-edit-originals'); });   // this browser's record gone
  await pick('Original');
  ok('Original from the folder alone, the drawing as it was', (await paint()) === p0);
  ok('no script error', errs.length === 0, errs.join(' | '));
  await b.close();
  console.log(bad ? bad + ' wrong' : 'all ok'); process.exit(bad ? 1 : 0);
})();
