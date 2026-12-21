// CellDesigner compatible kept in an SBGN-ML map's own file (book/settings-logic.md, piece 3; notes/settings-logic-build.md):
//   1. the edit panel's CellDesigner compatible unticked on a map whose file holds no choice, the tag offered;
//   2. ticked: the file's drawing extension holds cd-compatible="on" (sbgn_edit.choices: cdc true), nothing else in the
//      file changed, the tag no longer offered, this browser's per-map choice not written;
//   3. Cmd+Z: the file as before, unticked, the tag offered again; Cmd+Shift+Z: on again;
//   4. unticked: cd-compatible="off", unticked;
//   5. the file as it stands, ticked again, opened as a new map from file: the panel's tick ticked, the tag not offered,
//      in a browser whose own per-map choice for it says the opposite.
// On colour-glycolysis-sbgn (kept for tests). Nothing is saved (no token). No script error.
//   node tests/cd-compatible-file.js [base address] [viewer folder: its editor, renderers and page served in place of the site's] --data=<clone of the data repository>
var { chromium } = require('playwright'), fs = require('fs'), path = require('path'), cp = require('child_process');
var settle = require('./lib/settle.js');   // waits for the page's pending work, the fixed time its limit
var OM = require('./lib/open-map.js'), argv = process.argv.slice(2).filter(function (a) { return !/^--/.test(a); });
var base = argv[0] || 'https://viewer-source.github.io/', local = argv[1];
var TIP = 'Set in Settings, Preferred environment';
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
      var src = fs.readFileSync(path.join(local, '_includes/atlas-app.html'), 'utf8'), A = '<div class="m2-set-not"', Z = '<div class="m2-set-edit"';   // Settings, Notation as the source has it: Jekyll's line matches no hunk
      var ns = src.slice(src.indexOf(A), src.indexOf(Z, src.indexOf(A))), a = t.indexOf(A), z = t.indexOf(Z, a);
      if (a >= 0 && z > a && ns) t = t.slice(0, a) + ns + t.slice(z);
      if (miss) console.log('note: ' + miss + ' of ' + hunks.length + ' hunks of the page not applied');
      r.fulfill({ response: res, body: t, headers: Object.assign({}, res.headers(), { 'content-type': 'text/html; charset=utf-8' }) }); });
  }
  await page.goto(base, { waitUntil: 'load' });
  await page.evaluate(function () { localStorage.clear(); localStorage.setItem('atlas-edit-level', 'full'); localStorage.setItem('atlas-ed-notation-open', 'on'); });
  await page.reload({ waitUntil: 'load' });
  var id = await OM.resolve(page, base, 'colour-glycolysis-sbgn'); await OM.byAddress(page, base, id);
  await page.waitForSelector('.m2-ri[data-win="edit"]', { timeout: 60000 });
  if (!(await page.evaluate(function () { return !!(window.m2EditNow && window.m2EditNow()); }))) await page.click('.m2-ri[data-win="edit"]');
  await page.waitForFunction(function () { var n = window.m2EditNow && window.m2EditNow(); return !!n && !!n.text && !!window.sbgn_edit; }, null, { timeout: 60000 }); await settle(page, 2500);

  var row = function (cls) { return page.evaluate(function (cls) {   // a row of the edit panel's Notation fold
    var e = document.querySelector('#m2-editwin ' + cls) || document.querySelector(cls), i = e && e.querySelector('input');
    return { shown: !!e && !e.hidden && !!e.getClientRects().length, ticked: !!i && i.checked, pale: !!i && i.disabled };
  }, cls); };
  var ed = function () { return page.evaluate(function () { return window.m2EditNow().ed; }); };
  var cdcOf = function (t) { return page.evaluate(function (t) { return window.sbgn_edit.choices(t).cdc; }, t); };
  var attr = function (t) { var m = /cd-compatible="(on|off)"/.exec(t); return m ? m[1] : null; };
  var tagOffered = function () { return page.evaluate(function () { return !!document.querySelector('#m2-editwin button[data-make="tag"]'); }); };
  var tick = async function () { await page.click('#m2-editwin .m2-ed-pcdc input'); await settle(page, 900); };
  var keys = async function (k) { await page.evaluate(function () { if (document.activeElement) document.activeElement.blur(); }); await page.keyboard.press(k); await settle(page, 1200); };
  var palKept = function () { return page.evaluate(function () { var o = {}; try { o = JSON.parse(localStorage.getItem('atlas-edit-palette')) || {}; } catch (e) {} return Object.keys(o).filter(function (k) { return o[k] && o[k].cdc != null; }); }); };

  // 1. no choice in the file
  var e0 = await ed(), r0 = await row('.m2-ed-pcdc');
  ok('1. the file holds no CellDesigner compatible', attr(e0) === null && (await cdcOf(e0)) === null);
  ok('1. the panel\u2019s CellDesigner compatible shown, unticked, in use', r0.shown && !r0.ticked && !r0.pale, JSON.stringify(r0));
  ok('1. the tag offered', await tagOffered());

  // 2. ticked
  await tick();
  var e1 = await ed(), r1 = await row('.m2-ed-pcdc');
  ok('2. ticked: cd-compatible="on" in the file', attr(e1) === 'on' && (await cdcOf(e1)) === true);
  var bare = e1.replace(' cd-compatible="on"', ''), DRW0 = '<drawing xmlns="https://viewer-source.github.io/ns/drawing"/>';   // the choice taken out (with the element it made, where the file had none)
  ok('2. nothing else in the file changed', bare === e0 || bare.replace(DRW0, '') === e0, JSON.stringify([e0.length, e1.length]));
  ok('2. the panel ticked', r1.ticked && !r1.pale, JSON.stringify(r1));
  ok('2. the tag no longer offered', !(await tagOffered()));
  ok('2. this browser\u2019s per-map choice not written', !(await palKept()).length, JSON.stringify(await palKept()));

  // 3. undo, redo
  await keys('Control+z');
  ok('3. Cmd+Z: the file as before', (await ed()) === e0);
  ok('3. unticked, the tag offered again', !(await row('.m2-ed-pcdc')).ticked && (await tagOffered()));
  await keys('Control+Shift+z');
  ok('3. Cmd+Shift+Z: on again', (await ed()) === e1 && (await row('.m2-ed-pcdc')).ticked);

  // 4. unticked
  await tick();
  var e2 = await ed();
  ok('4. unticked: cd-compatible="off"', attr(e2) === 'off' && (await cdcOf(e2)) === false && !(await row('.m2-ed-pcdc')).ticked);
  await tick();
  var e3 = await ed();
  ok('4. ticked again: "on"', attr(e3) === 'on');

  // 5. opened again from the file, this browser saying the opposite for it
  var dir = fs.mkdtempSync(path.join(require('os').tmpdir(), 'cdc-')), f = path.join(dir, 'cdc-again.sbgn');
  fs.writeFileSync(f, e3);
  await page.evaluate(function () { localStorage.setItem('atlas-edit-palette', JSON.stringify({ 'cdc-again': { lang: 'pd', cdc: false } })); });
  var id2 = (await OM.byFile(page, base, f)).id;
  await OM.byAddress(page, base, id2);
  await page.waitForSelector('.m2-ri[data-win="edit"]', { timeout: 60000 });
  if (!(await page.evaluate(function () { return !!(window.m2EditNow && window.m2EditNow()); }))) await page.click('.m2-ri[data-win="edit"]');
  await page.waitForFunction(function (id) { var n = window.m2EditNow && window.m2EditNow(); return !!n && n.id === id && !!n.ed; }, id2, { timeout: 60000 }); await settle(page, 2500);
  var r5 = await row('.m2-ed-pcdc');
  ok('5. opened again from the file: ticked, the tag not offered', r5.ticked && !(await tagOffered()), JSON.stringify(r5));

  ok('no script error', !errs.length, errs.join(' | '));
  await b.close();
  console.log(bad ? bad + ' wrong' : 'all ok');
  process.exit(bad ? 1 : 0);
})();
