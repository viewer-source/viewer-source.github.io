// Esc closes the Overlays panel (release review B, proposal 11; Gestures and keys: "Esc: clears the selection, closes a
// window or a menu"), as its cross and as Esc closes a molecule's record in the same place, once nothing over it takes
// the key first: the legend, the area to add data, a row's menu and a name being edited each close on their own Esc and
// keep the panel; the panel closed takes the overlay colours off (the rail's button no longer on) and keeps the datasets.
// Played on the test set's eNOS CellDesigner map in view mode, no token, with a stand-in file.
// With no data the area to add it shows at once: Esc closes the area, then the panel.
//   node tests/overlay-esc.js [base] [--local]
//   --local: the working tree's atlas-app.html (its changes since origin/main, or REV) and overlay/ routed in
var mapAddr = require('./lib/map-id.js');
var settle = require('./lib/settle.js'), ovAdd = require('./lib/ov-add.js');
var { chromium } = require('playwright'), fs = require('fs'), path = require('path'), cp = require('child_process'), os = require('os');
var args = process.argv.slice(2), local = args.indexOf('--local') >= 0, here = path.join(__dirname, '..');
var base = args.filter(function (a) { return a[0] !== '-'; })[0] || 'https://viewer-source.github.io/';
function liquid(s) { return s.replace(/\{\{ include\.\w+ \| default: "([^"]*)" \}\}/g, '$1'); }
function viewerHunks() {
  var d = cp.execFileSync('git', ['diff', '-U2', process.env.REV || 'origin/main', '--', '_includes/atlas-app.html'], { cwd: here, maxBuffer: 1 << 26 }).toString();
  return d.split(/\n(?=@@ )/).slice(1).map(function (h) {
    var o = [], n = [];
    h.split('\n').slice(1).forEach(function (l) { if (l[0] === ' ') { o.push(l.slice(1)); n.push(l.slice(1)); } else if (l[0] === '-') o.push(l.slice(1)); else if (l[0] === '+') n.push(l.slice(1)); });
    return [liquid(o.join('\n')), liquid(n.join('\n'))];
  });
}
(async function () {
  var b = await chromium.launch(), page = await (await b.newContext({ viewport: { width: 1500, height: 950 } })).newPage(), errs = [], bad = 0, missed = 0;
  var ok = function (what, v, more) { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + what + (more !== undefined && !v ? '  ' + more : '')); };
  page.on('pageerror', function (e) { errs.push(e.message); });
  if (local) {
    var hunks = viewerHunks();
    await page.route(function (u) { return u.href.split('#')[0].split('?')[0] === base.split('#')[0]; }, async function (r) {
      var res = await r.fetch(), t = await res.text();
      hunks.forEach(function (h) { if (t.indexOf(h[0]) >= 0) t = t.replace(h[0], function () { return h[1]; }); else missed++; });
      r.fulfill({ response: res, body: t, headers: Object.assign({}, res.headers(), { 'content-type': 'text/html; charset=utf-8' }) });
    });
    await page.route(/\/overlay\/[a-z]+\.js/, function (r) {
      r.fulfill({ contentType: 'application/javascript', body: fs.readFileSync(path.join(here, 'overlay', new URL(r.request().url()).pathname.split('/').pop()), 'utf8') });
    });
  }
  var csv = path.join(os.tmpdir(), 'overlay-esc-one.csv');
  fs.writeFileSync(csv, 'name,value\nCAV1,-1.6\neNOS,1.4\nNOSTRIN,-0.7\nCYGB,1.9\n');
  var stem = 'test-enos-celldesigner';
  var shown = function () { return page.evaluate(function () { return !!document.querySelector('#m2-info .m2-ov-add'); }); };
  var on = function () { return page.evaluate(function () { var b = document.querySelector('#m2-rail .m2-ri[data-win="plug"]'); return !!b && b.classList.contains('m2-plug-on'); }); };
  var open = async function () {
    if (!(await shown())) await page.click('#m2-rail .m2-ri[data-win="plug"]');
    await page.waitForSelector('#m2-info .m2-ov-add', { timeout: 30000 }); await settle(page, 600);
  };
  var esc = async function () { await page.keyboard.press('Escape'); await settle(page, 600); };
  var blur = function () { return page.evaluate(function () { if (document.activeElement && document.activeElement.blur) document.activeElement.blur(); }); };
  await page.goto(base, { waitUntil: 'load' });
  await page.evaluate(function () { localStorage.clear(); return new Promise(function (r) { var q = indexedDB.deleteDatabase('atlas-overlays'); q.onsuccess = q.onerror = q.onblocked = function () { r(); }; }); });
  await page.goto('about:blank'); await page.goto(await mapAddr.url(base + '#' + stem), { waitUntil: 'load' });
  await page.waitForFunction(function () { var i = document.getElementById('m2-img'); return i && /\.svg|^blob:/.test(i.src || ''); }, null, { timeout: 30000 });
  await settle(page, 2000);

  console.log('-- 1. no data yet: Esc closes the area to add data, then the panel');
  await open(); await blur(); await esc();
  ok('Esc: the area closed, the panel kept', !(await page.$('#m2-info .m2-ov-drop')) && !!(await page.$('#m2-info .m2-ov-add')));
  await esc();
  ok('Esc again: the panel closed', !(await page.$('#m2-info .m2-ov-add')));

  console.log('-- 2. a dataset ticked: Esc closes the panel and takes its colours off');
  await open(); await ovAdd(page);
  await page.setInputFiles('#m2-info .m2-ov-file', csv);
  await page.waitForFunction(function () { return document.querySelectorAll('#m2-info .m2-ov-set input:checked').length === 1; }, null, { timeout: 30000 }); await settle(page, 1200);
  ok('ticked and drawn: the rail button on', await on());
  await blur(); await esc();
  ok('Esc: the panel closed, the colours off', !(await shown()) && !(await on()));
  await open();
  ok('opened again: the dataset kept and ticked', (await page.$$('#m2-info .m2-ov-set input:checked')).length === 1 && await on());

  console.log('-- 3. the legend over it: Esc closes the legend first');
  await page.click('#m2-info .m2-ov-key'); await settle(page, 400);
  ok('legend open', !!(await page.$('#m2-info .m2-ov-keywin')));
  await blur(); await esc();
  ok('Esc: the legend closed, the panel kept', !(await page.$('#m2-info .m2-ov-keywin')) && await shown());

  console.log('-- 4. the area to add data: Esc closes the area first');
  await page.click('#m2-info .m2-ov-add'); await settle(page, 250);
  await page.evaluate(function () { var m = document.querySelectorAll('.m2-cx'); m = m[m.length - 1]; var x = m && Array.prototype.filter.call(m.querySelectorAll('button'), function (y) { return y.textContent === 'Add dataset'; })[0]; if (x) x.click(); });
  await settle(page, 300);
  ok('area open', !!(await page.$('#m2-info .m2-ov-drop')));
  await blur(); await esc();
  ok('Esc: the area closed, the panel kept', !(await page.$('#m2-info .m2-ov-drop')) && !!(await page.$('#m2-info .m2-ov-list')));

  console.log('-- 5. a row\'s menu: Esc closes the menu first');
  await page.hover('#m2-info .m2-ov-set'); await page.click('#m2-info .m2-ov-set .m2-ov-dots'); await settle(page, 300);
  ok('menu open', !!(await page.$('.m2-cx')));
  await esc();
  ok('Esc: the menu closed, the panel kept', !(await page.$('.m2-cx')) && await shown());

  console.log('-- 6. a name being edited: Esc ends the edit first');
  await page.hover('#m2-info .m2-ov-set'); await page.click('#m2-info .m2-ov-set .m2-ov-dots'); await settle(page, 300);
  await page.evaluate(function () { var m = document.querySelectorAll('.m2-cx'); m = m[m.length - 1]; var x = m && Array.prototype.filter.call(m.querySelectorAll('button'), function (y) { return y.textContent.trim() === 'Rename dataset'; })[0]; if (x) x.click(); });
  await settle(page, 300);
  ok('name being edited', await page.evaluate(function () { return !!document.activeElement && document.activeElement.isContentEditable; }));
  await esc();
  ok('Esc: the edit ended, the panel kept', await shown() && await page.evaluate(function () { return !(document.activeElement && document.activeElement.isContentEditable); }));
  await blur(); await esc();
  ok('Esc again: the panel closed', !(await shown()));

  if (local) ok('every changed piece of the page found in the live one', !missed, missed + ' missed');
  ok('no page error', !errs.length, errs.join(' | '));
  await b.close();
  console.log(bad ? bad + ' WRONG' : 'all ok');
  process.exit(bad ? 1 : 0);
})().catch(function (e) { console.log('WRONG stopped: ' + e.message); process.exit(1); });
