// Overlays in the undo history (hub rule Undo everywhere; release review B, proposal 7, notes/undo-everywhere.md): every
// change in the Overlays panel is one step of the settings' history, undone by Cmd+Z and redone by Cmd+Shift+Z in the
// order made, among the other settings: a file added, a dataset ticked, the Scale, Remove dataset (the file's bytes kept,
// so it comes back), Remove group as one step; what is undone is what is kept over a reload. Played on the test set's
// eNOS CellDesigner map in view mode, no token, with a stand-in file of two columns (a group of two datasets).
//   node tests/overlay-undo.js [base] [--local]
//   --local: the working tree's atlas-app.html (its changes since origin/main, or REV) and overlay/ routed in
var mapAddr = require('./lib/map-id.js');
var settle = require('./lib/settle.js');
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
  var csv = path.join(os.tmpdir(), 'overlay-undo-two.csv');
  fs.writeFileSync(csv, 'name,day 3,day 7\nCAV1,-1.6,-1.2\neNOS,1.4,0.9\nNOSTRIN,-0.7,-0.5\nCYGB,1.9,0.8\n');
  var stem = 'test-enos-celldesigner';
  var panel = async function () {
    if (!(await page.$('#m2-info .m2-ov-list, #m2-info .m2-ov-drop'))) await page.click('#m2-rail .m2-ri[data-win="plug"]');
    await page.waitForSelector('#m2-info .m2-ov-list, #m2-info .m2-ov-drop', { timeout: 30000 }); await settle(page, 600);
  };
  var load = async function () {
    await page.goto('about:blank'); await page.goto(await mapAddr.url(base + '#' + stem), { waitUntil: 'load' });
    await page.waitForFunction(function () { var i = document.getElementById('m2-img'); return i && /\.svg|^blob:/.test(i.src || ''); }, null, { timeout: 30000 });
    await settle(page, 2000); await panel();
  };
  var state = function () {
    return page.evaluate(function () {
      var q = function (s) { return Array.prototype.slice.call(document.querySelectorAll(s)); }, sc = document.querySelector('#m2-info .m2-ov-scale');
      return { sets: q('#m2-info .m2-ov-set').length, ticked: q('#m2-info .m2-ov-set input[type=checkbox]').filter(function (x) { return x.checked; }).map(function (x) { return x.dataset.set; }).join(','),
        scale: sc ? sc.value : '', theme: document.documentElement.getAttribute('data-theme') || '' };
    });
  };
  var key = async function (redo) {
    await page.evaluate(function () { if (document.activeElement && document.activeElement.blur) document.activeElement.blur(); });
    await page.keyboard.press(redo ? 'Control+Shift+KeyZ' : 'Control+KeyZ'); await settle(page, 900); await panel();
  };
  var menu = async function (row, item) {   // a row's ⋯, then the item
    await page.hover(row); await page.click(row + ' .m2-ov-dots'); await settle(page, 250);
    await page.evaluate(function (t) {
      var m = document.querySelectorAll('.m2-cx'); m = m[m.length - 1];
      var x = m && Array.prototype.filter.call(m.querySelectorAll('button'), function (y) { return y.textContent.trim() === t; })[0];
      if (x) x.click();
    }, item);
    await settle(page, 900);
  };

  await page.goto(base, { waitUntil: 'load' });
  await page.evaluate(function () { localStorage.clear(); return new Promise(function (r) { var q = indexedDB.deleteDatabase('atlas-overlays'); q.onsuccess = q.onerror = q.onblocked = function () { r(); }; }); });
  await load();

  console.log('-- 1. a file added, undone and redone');
  await page.click('#m2-info .m2-ov-add'); await settle(page, 250);
  await page.evaluate(function () { var m = document.querySelectorAll('.m2-cx'); m = m[m.length - 1]; var x = m && Array.prototype.filter.call(m.querySelectorAll('button'), function (y) { return y.textContent === 'Add dataset'; })[0]; if (x) x.click(); });
  await settle(page, 300);
  await page.setInputFiles('#m2-info .m2-ov-file', csv);
  await page.waitForFunction(function () { return document.querySelectorAll('#m2-info .m2-ov-set').length === 2; }, null, { timeout: 30000 }); await settle(page, 1200);
  var s0 = await state();
  ok('added: two datasets, the first ticked', s0.sets === 2 && s0.ticked === '0', JSON.stringify(s0));
  await key(); var s = await state();
  ok('Cmd+Z: the file taken out', s.sets === 0, JSON.stringify(s));
  await key(true); s = await state();
  ok('Cmd+Shift+Z: the file back, its first dataset ticked', s.sets === 2 && s.ticked === '0', JSON.stringify(s));

  console.log('-- 2. a tick, undone and redone');
  await page.click('#m2-info .m2-ov-set input[data-set="1"]'); await settle(page, 1200);
  s = await state(); ok('ticked: both', s.ticked === '0,1', JSON.stringify(s));
  await key(); s = await state(); ok('Cmd+Z: the tick taken back', s.ticked === '0', JSON.stringify(s));
  await page.evaluate(function () { if (document.activeElement && document.activeElement.blur) document.activeElement.blur(); });
  await page.keyboard.press('Control+KeyY'); await settle(page, 900); await panel();
  s = await state(); ok('Cmd+Y: the tick again', s.ticked === '0,1', JSON.stringify(s));

  console.log('-- 3. the Scale');
  var sc0 = (await state()).scale, other = await page.$eval('#m2-info .m2-ov-scale', function (x) { return Array.prototype.map.call(x.options, function (o) { return o.value; }).filter(function (v) { return v !== x.value; })[0]; });
  await page.selectOption('#m2-info .m2-ov-scale', other); await settle(page, 1000);
  ok('Scale changed', (await state()).scale === other);
  await key(); s = await state(); ok('Cmd+Z: the Scale back', s.scale === sc0, JSON.stringify(s));

  console.log('-- 4. in the order made, with a setting before it');
  await page.click('#m2-rail .m2-ri[data-win="set"]'); await settle(page, 500);
  var th0 = (await state()).theme, thOpt = await page.$eval('#m2-set-theme', function (x) { return Array.prototype.map.call(x.options, function (o) { return o.value; }).filter(function (v) { return v !== x.value; })[0]; });
  await page.selectOption('#m2-set-theme', thOpt); await settle(page, 800);
  var th1 = (await state()).theme;
  ok('theme changed', th1 !== th0, th0 + ' -> ' + th1);
  await panel();
  var tk0 = (await state()).ticked;
  await page.click('#m2-info .m2-ov-set input[data-set="1"]'); await settle(page, 1200);
  var tk1 = (await state()).ticked;
  await key(); s = await state();
  ok('Cmd+Z: the tick first, the theme kept', s.ticked === tk0 && s.theme === th1, 'ticked ' + tk0 + '/' + tk1 + '/' + s.ticked + ', theme ' + s.theme);
  await key(); s = await state();
  ok('Cmd+Z again: the theme back', s.theme === th0, 'theme ' + s.theme);
  await key(true); await key(true); s = await state();
  ok('redone twice: the theme, then the tick', s.theme === th1 && s.ticked === tk1, JSON.stringify(s));

  console.log('-- 5. Remove dataset, undone');
  await menu('#m2-info .m2-ov-set[data-set="1"]', 'Remove dataset');
  s = await state(); ok('removed: one dataset left', s.sets === 1, JSON.stringify(s));
  await key(); s = await state();
  ok('Cmd+Z: the dataset back, ticked as it was', s.sets === 2 && s.ticked === tk1, JSON.stringify(s));

  console.log('-- 6. Remove group, one step');
  await menu('#m2-info .m2-ov-group .m2-ov-ghead', 'Remove group');
  s = await state(); ok('group removed: no dataset', s.sets === 0, JSON.stringify(s));
  await key(); s = await state();
  ok('one Cmd+Z: the group and both datasets back', s.sets === 2 && s.ticked === tk1 && !!(await page.$('#m2-info .m2-ov-group')), JSON.stringify(s));

  console.log('-- 7. kept over a reload as undone');
  await menu('#m2-info .m2-ov-set[data-set="1"]', 'Remove dataset');
  await key(); await settle(page, 1500);
  await load(); s = await state();
  ok('reloaded: both datasets, ticked as before the Remove', s.sets === 2 && s.ticked === tk1, JSON.stringify(s));

  if (local) ok('every changed piece of the page found in the live one', !missed, missed + ' missed');
  ok('no page error', !errs.length, errs.join(' | '));
  await b.close();
  console.log(bad ? bad + ' WRONG' : 'all ok');
  process.exit(bad ? 1 : 0);
})().catch(function (e) { console.log('WRONG stopped: ' + e.message); process.exit(1); });
