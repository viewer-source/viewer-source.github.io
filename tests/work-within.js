// Settings, Notation, Environment, and the table of pairs (book/settings-logic.md, Environments; book/settings-dependencies.md):
//   1. All allowed: the edit panel's Strict SBGN and CellDesigner compatible are the map's own, in use; Put on line and
//      Add circle offered;
//   2. Environment Strict SBGN / Learning: the panel's Strict SBGN ticked and pale, its hover "Set in Settings, Work
//      within", Process Description only pale; Settings' Strict SBGN ticked and pale; Put on line and Add circle not
//      offered; the map's file keeps its own choice (no strict-sbgn written);
//   3. undone by the keys: All allowed again, the panel's Strict SBGN the map's own, unticked, in use;
//   4. Environment CellDesigner compatible: the panel's tick ticked and pale with the same hover, Settings' CellDesigner
//      compatible ticked and pale, the map's own choice not written;
//   5. Environment both: both ticks held.
// On Testing Glycolysis SBGN-ML of the test set. Nothing is saved (no token). No script error.
//   node tests/work-within.js [base address] [viewer folder: its editor, renderers and page served in place of the site's] --data=<clone of the data repository>
var { chromium } = require('playwright'), fs = require('fs'), path = require('path'), cp = require('child_process');
var OM = require('./lib/open-map.js'), argv = process.argv.slice(2).filter(function (a) { return !/^--/.test(a); });
var base = argv[0] || 'https://viewer-source.github.io/', local = argv[1];
var TIP = 'Set in Settings, Environment';
(async function () {
  var b = await chromium.launch(), bad = 0, errs = [];
  var ok = function (what, v, more) { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + what + (more && !v ? '  ' + more : '')); };
  var page = await b.newPage({ viewport: { width: 1400, height: 900 } });
  page.on('pageerror', function (e) { errs.push(e.message); });
  if (local) {   // the working tree's editor, renderers and page (its hunks applied to the page served)
    var ed = require('./editor-now.js')(local);
    await page.route('**/editor/editor.js*', function (r) { r.fulfill({ status: 200, contentType: 'application/javascript', body: ed }); });
    await page.route('**/renderers/converter/*.js*', function (r) { var f = path.join(local, 'renderers/converter', new URL(r.request().url()).pathname.split('/').pop()); if (fs.existsSync(f)) r.fulfill({ status: 200, contentType: 'application/javascript', body: fs.readFileSync(f, 'utf8') }); else r.continue(); });
    var d = cp.execFileSync('git', ['diff', '-U2', process.env.REV || 'HEAD', '--', '_includes/atlas-app.html'], { cwd: local, maxBuffer: 1 << 26 }).toString();
    var hunks = d.split(/\n(?=@@ )/).slice(1).map(function (h) {
      var o = [], n = [];
      h.split('\n').slice(1).forEach(function (l) { if (l[0] === ' ') { o.push(l.slice(1)); n.push(l.slice(1)); } else if (l[0] === '-') o.push(l.slice(1)); else if (l[0] === '+') n.push(l.slice(1)); });
      return [o.join('\n'), n.join('\n')]; });
    await page.route(function (u) { return u.href.split('#')[0] === base.split('#')[0]; }, async function (r) {
      var res = await r.fetch(), t = await res.text(), miss = 0;
      hunks.forEach(function (h) { if (t.indexOf(h[0]) >= 0) t = t.replace(h[0], function () { return h[1]; }); else miss++; });
      var w = (fs.readFileSync(path.join(local, '_includes/atlas-app.html'), 'utf8').match(/<p class="m2-set-padk"[^>]*>Environment \(what you can draw\)<\/p><label class="m2-set-pad m2-set-env"[^>]*><select id="m2-set-within"[^>]*>.*?<\/select><\/label>/) || [''])[0];
      if (w) t = t.replace(/<label class="m2-set-pad"[^>]*>Work within<select id="m2-set-within">.*?<\/select><\/label>/, function () { miss--; return w; });   // the released page's row before its rename
      if (t.indexOf('id="m2-set-within"') < 0 && w) { miss--; t = t.replace('<label class="m2-set-pad" title="A set of the choices below">Preset', function (m) { return w + m; }); }   // the Settings line as Jekyll gave it, which no hunk of the source matches
      if (miss) console.log('note: ' + miss + ' of ' + hunks.length + ' hunks of the page not applied');
      r.fulfill({ response: res, body: t, headers: Object.assign({}, res.headers(), { 'content-type': 'text/html; charset=utf-8' }) }); });
  }
  await page.goto(base, { waitUntil: 'load' });
  await page.evaluate(function () { localStorage.clear(); localStorage.setItem('atlas-edit-level', 'full'); localStorage.setItem('atlas-ed-notation-open', 'on'); });
  await page.reload({ waitUntil: 'load' });
  var id = await OM.resolve(page, base, 'testing-glycolysis-sbgn'); await OM.byAddress(page, base, id);
  await page.waitForSelector('.m2-ri[data-win="edit"]', { timeout: 60000 });
  if (!(await page.evaluate(function () { return !!(window.m2EditNow && window.m2EditNow()); }))) await page.click('.m2-ri[data-win="edit"]');
  await page.waitForFunction(function () { var n = window.m2EditNow && window.m2EditNow(); return !!n && !!n.text && !!window.sbgn_edit; }, null, { timeout: 60000 }); await page.waitForTimeout(2500);

  var row = function (cls) { return page.evaluate(function (cls) {   // a row of the edit panel's Notation fold
    var e = document.querySelector('#m2-editwin ' + cls) || document.querySelector(cls), i = e && e.querySelector('input'), l = e && e.querySelector('label');
    return { shown: !!e && !e.hidden && !!e.getClientRects().length, ticked: !!i && i.checked, pale: !!i && i.disabled && e.classList.contains('m2-ed-poff'), tip: l ? l.title : '' };
  }, cls); };
  var setRow = function (sel) { return page.evaluate(function (sel) {   // a row of Settings, Notation
    var i = document.querySelector(sel), l = i.closest('label');
    return { ticked: i.checked, pale: i.disabled && i.closest('.m2-set-nrow').classList.contains('m2-set-npale'), tip: l.title };
  }, sel); };
  var text = function () { return page.evaluate(function () { return window.m2EditNow().text; }); };
  var kept = function (k) { return page.evaluate(function (k) { return localStorage.getItem(k); }, k); };
  var within = async function (v) {   // Environment chosen in Settings (its window left closed, so the edit window stays)
    await page.evaluate(function (v) { var s = document.getElementById('m2-set-within'); s.value = v; s.dispatchEvent(new Event('change')); }, v);
    await page.waitForTimeout(800);
  };
  var back = async function () {};
  var menuAt = async function (p) { await page.keyboard.press('Escape'); await page.mouse.click(p[0], p[1], { button: 'right' }); await page.waitForTimeout(400);
    var m = await page.$$eval('.m2-cx button', function (l) { return l.map(function (x) { return [x.textContent.replace(/[⌘].*$|Ctrl\+.*$/, '').trim(), x.disabled]; }); });
    await page.keyboard.press('Escape'); await page.waitForTimeout(200); return m; };
  var has = function (m, label) { return m.some(function (q) { return q[0] === label && !q[1]; }); };
  // a process with one line in and one out, on screen; and a spot of the map window with nothing drawn under it
  var spots = await page.evaluate(function () {
    var SE = window.sbgn_edit, s = window.m2EditState(), g = null; Object.keys(s).forEach(function (k) { if (s[k] && typeof s[k].text === 'string') g = s[k].text; });
    var d = new DOMParser().parseFromString(g, 'text/xml'), proc = null;
    Array.prototype.forEach.call(d.getElementsByTagName('node'), function (n) {
      var el = document.querySelector('#m2-img [data-n="' + n.getAttribute('id') + '"]');
      if (proc || !el || !SE.beadCan(g, n.getAttribute('id'), {})) return;
      var r = el.getBoundingClientRect();
      if (r.left > 420 && r.right < 1050 && r.top > 150 && r.bottom < 750 && r.width > 6) proc = [r.left + r.width / 2, r.top + r.height / 2];
    });
    var W = document.getElementById('m2-img').getBoundingClientRect(), all = Array.prototype.map.call(document.querySelectorAll('#m2-img [data-n], #m2-img [data-e]'), function (e) { return e.getBoundingClientRect(); }), empty = null;
    for (var y = W.top + 120; y < W.bottom - 60 && !empty; y += 23) for (var x = W.left + 120; x < W.right - 120 && !empty; x += 23)
      if (!all.some(function (r) { return x > r.left - 25 && x < r.right + 25 && y > r.top - 25 && y < r.bottom + 25; })) empty = [x, y];
    return { proc: proc, empty: empty };
  });
  ok('a process with one line in and one out, and an empty spot, found on screen', !!spots.proc && !!spots.empty, JSON.stringify(spots));
  var t0 = await text();

  // 1. All allowed
  var sg = await row('.m2-ed-psbgn'), cc = await row('.m2-ed-pcdc');
  ok('All allowed: the panel’s Strict SBGN the map’s own, unticked, in use', sg.shown && !sg.ticked && !sg.pale && sg.tip !== TIP, JSON.stringify(sg));
  ok('All allowed: the panel’s CellDesigner compatible unticked, in use', cc.shown && !cc.ticked && !cc.pale && cc.tip !== TIP, JSON.stringify(cc));
  if (spots.proc) ok('All allowed: Put on line offered on a process', has(await menuAt(spots.proc), 'Put on line (experimental)'));
  if (spots.empty) ok('All allowed: Add circle offered on empty space', has(await menuAt(spots.empty), 'Add circle (experimental)'));

  // 2. Environment Strict SBGN / Learning
  await within('sbgn');
  ok('Settings: Environment kept in the browser', (await kept('atlas-work-within')) === 'sbgn');
  var ss = await setRow('#m2-setwin input[data-n="sbgn"]');
  ok('Settings’ Strict SBGN ticked and pale, its hover naming Environment', ss.ticked && ss.pale && ss.tip === TIP, JSON.stringify(ss));
  ok('Settings’ Process Description only pale', (await setRow('#m2-setwin input[data-n="rn"]')).pale);
  await back();
  sg = await row('.m2-ed-psbgn');
  ok('the panel’s Strict SBGN ticked and pale, its hover "' + TIP + '"', sg.shown && sg.ticked && sg.pale && sg.tip === TIP, JSON.stringify(sg));
  var rn = await row('.m2-ed-pstrict');
  ok('Process Description only pale', rn.shown && rn.pale, JSON.stringify(rn));
  if (spots.proc) ok('Put on line not offered', !has(await menuAt(spots.proc), 'Put on line (experimental)'));
  if (spots.empty) ok('Add circle not offered', !has(await menuAt(spots.empty), 'Add circle (experimental)'));
  ok('the map’s file keeps its own choice', (await text()) === t0 && !/strict-sbgn/.test(await text()));

  // 3. undone
  await page.keyboard.press('Escape'); await page.evaluate(function () { if (document.activeElement) document.activeElement.blur(); });
  await page.keyboard.press('Control+z'); await page.waitForTimeout(1000);
  sg = await row('.m2-ed-psbgn');
  ok('undone: Environment All allowed again', (await kept('atlas-work-within')) == null && (await page.$eval('#m2-set-within', function (s) { return s.value; })) === '');
  ok('undone: the panel’s Strict SBGN the map’s own again, unticked, in use', sg.shown && !sg.ticked && !sg.pale && sg.tip !== TIP, JSON.stringify(sg));
  if (spots.proc) ok('undone: Put on line offered again', has(await menuAt(spots.proc), 'Put on line (experimental)'));

  // 4. Environment CellDesigner compatible
  await within('cdc');
  var sc = await setRow('#m2-setwin input[data-n="cdc"]');
  ok('Settings’ CellDesigner compatible ticked and pale, its hover naming Environment', sc.ticked && sc.pale && sc.tip === TIP, JSON.stringify(sc));
  ok('the map’s own choice not written', !/"cdc":true/.test((await kept('atlas-edit-palette')) || ''));
  await back();
  cc = await row('.m2-ed-pcdc');
  ok('the panel’s CellDesigner compatible ticked and pale, its hover "' + TIP + '"', cc.shown && cc.ticked && cc.pale && cc.tip === TIP, JSON.stringify(cc));
  sg = await row('.m2-ed-psbgn');
  ok('Strict SBGN the map’s own, in use', sg.shown && !sg.ticked && !sg.pale, JSON.stringify(sg));

  // 5. both
  await within('both'); await back();
  sg = await row('.m2-ed-psbgn'); cc = await row('.m2-ed-pcdc');
  ok('both: the two ticks held', sg.ticked && sg.pale && cc.ticked && cc.pale, JSON.stringify([sg, cc]));
  await within(''); await back();
  cc = await row('.m2-ed-pcdc');
  ok('All allowed again: CellDesigner compatible unticked, in use, its own hover', !cc.ticked && !cc.pale && cc.tip !== TIP, JSON.stringify(cc));
  ok('no page errors', !errs.length, errs.join(' | '));
  await b.close();
  console.log(bad ? bad + ' WRONG' : 'all ok');
  process.exit(bad ? 1 : 0);
})();
