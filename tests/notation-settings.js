// Settings, Notation after the eye (book/settings-logic.md, decisions 2 to 4; notes/settings-logic-build.md, piece 2):
//   1. the keys kept before are read once: an eye crossed on a ticked Strict SBGN or on the browser's CellDesigner
//      compatible becomes Environment; the values stay, CellDesigner compatible among them; the old keys removed;
//   2. Settings, Notation: Environment, Preset, then New maps start with (six rows) and On CellDesigner maps; no eye,
//      no Proposed extensions;
//   3. a preset fills Environment and New maps start with, one undo step;
//   4. the edit panel: no Demerging arcs row; CellDesigner compatible the map's own in this browser, a map with no choice
//      of its own following New maps start with; undone by the keys;
//   5. Demerging arcs, Put on line and Add circle offered, labelled (experimental); not under Strict SBGN.
// On Testing Glycolysis SBGN-ML of the test set. Nothing is saved (no token). No script error.
//   node tests/notation-settings.js [base address] [viewer folder: its editor, renderers and page served in place of the site's]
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
      var A = '<p class="m2-set-padk" title="When editing starts on a CellDesigner map">', src = fs.readFileSync(path.join(local, '_includes/atlas-app.html'), 'utf8'), i0 = t.indexOf('<p class="m2-set-nhead">Panel</p>'), j0 = src.indexOf('<p class="m2-set-padk" title="Ticked, a new map has it');
      if (i0 >= 0 && j0 >= 0) { miss--; t = t.slice(0, i0) + src.slice(j0, src.indexOf(A, j0)) + t.slice(t.indexOf(A, i0)); }   // the Notation rows as Jekyll gave them, which no hunk of the source matches
      if (miss) console.log('note: ' + miss + ' of ' + hunks.length + ' hunks of the page not applied');
      r.fulfill({ response: res, body: t, headers: Object.assign({}, res.headers(), { 'content-type': 'text/html; charset=utf-8' }) }); });
  }
  // 1. the keys before: an eye crossed with its value ticked, the extensions' ticks, the browser's CellDesigner compatible
  await page.goto(base, { waitUntil: 'load' });
  await page.evaluate(function () {
    localStorage.clear(); localStorage.setItem('atlas-edit-level', 'full'); localStorage.setItem('atlas-ed-notation-open', 'on');
    localStorage.setItem('atlas-notation', JSON.stringify({ show: { sbgn: false, cdc: false, rn: true }, val: { sbgn: true, prot: true } }));
    localStorage.setItem('atlas-cd-compatible', 'on'); localStorage.setItem('atlas-proposed-fanout', 'off'); localStorage.setItem('atlas-proposed-bead', 'off');
  });
  await page.reload({ waitUntil: 'load' }); await page.waitForTimeout(1500);
  var ks = await page.evaluate(function () { return ['atlas-notation', 'atlas-work-within', 'atlas-cd-compatible', 'atlas-proposed-fanout', 'atlas-proposed-bead', 'atlas-proposed-circle'].map(function (k) { return localStorage.getItem(k); }); });
  ok('1. read once: Environment both (each eye crossed on a ticked value)', ks[1] === 'both', JSON.stringify(ks));
  ok('1. read once: the values kept, CellDesigner compatible among them, no eyes', ks[0] === JSON.stringify({ val: { sbgn: true, prot: true, cdc: true } }), ks[0]);
  ok('1. read once: the old keys removed', ks.slice(2).every(function (v) { return v == null; }), JSON.stringify(ks));
  await page.evaluate(function () { localStorage.clear(); localStorage.setItem('atlas-edit-level', 'full'); localStorage.setItem('atlas-ed-notation-open', 'on'); });
  await page.reload({ waitUntil: 'load' }); await page.waitForTimeout(1500);

  // 2. Settings, Notation: Environment, Preset, New maps start with; no eye, no extensions' ticks
  var S = await page.evaluate(function () {
    var not = document.querySelector('.m2-set-not');
    return { eyes: document.querySelectorAll('#m2-setwin .m2-set-eye').length, ext: ['m2-set-fanout', 'm2-set-bead', 'm2-set-ring'].filter(function (i) { return document.getElementById(i); }).length,
      rows: Array.prototype.map.call(not.querySelectorAll('input[data-n]'), function (c) { return c.dataset.n; }), heads: Array.prototype.map.call(not.querySelectorAll('.m2-set-padk, .m2-set-nhead'), function (p) { return p.textContent; }),
      presets: Array.prototype.map.call(document.querySelectorAll('#m2-set-preset option'), function (o) { return o.value; }), preset: document.getElementById('m2-set-preset').value };
  });
  ok('2. no eye, no Proposed extensions ticks', S.eyes === 0 && S.ext === 0, JSON.stringify(S));
  ok('2. New maps start with: Strict SBGN, Process Description only, CellDesigner compatible, Protein auxiliary unit, Association and dissociation, Clone markers', S.rows.join() === 'sbgn,rn,cdc,prot,bind,clone', S.rows.join());
  ok('2. the heads: Environment (what you can draw), New maps start with, On CellDesigner maps', S.heads.join('|') === 'Environment (what you can draw)|New maps start with|On CellDesigner maps', S.heads.join('|'));
  ok('2. presets All allowed, Strict SBGN / Learning, CellDesigner; All allowed now', S.presets.join('|') === 'All allowed|Strict SBGN / Learning|CellDesigner' && S.preset === 'All allowed', JSON.stringify(S));

  // 3. presets fill Environment and New maps start with, one undo step each
  var preset = async function (v) { await page.evaluate(function (v) { var s = document.getElementById('m2-set-preset'); s.value = v; s.dispatchEvent(new Event('change')); }, v); await page.waitForTimeout(600); };
  var state = function () { return page.evaluate(function () { return { within: localStorage.getItem('atlas-work-within'), val: (JSON.parse(localStorage.getItem('atlas-notation') || '{}').val) || {}, cdsbgn: localStorage.getItem('atlas-cd-sbgn-open'), preset: document.getElementById('m2-set-preset').value }; }); };
  await preset('Strict SBGN / Learning'); var st = await state();
  ok('3. Strict SBGN / Learning: Environment Strict SBGN, a new map strict, PD only, with the unit, association and clone markers', st.within === 'sbgn' && st.val.sbgn && !st.val.rn && st.val.prot && st.val.bind && st.val.clone && !st.val.cdc && st.cdsbgn === 'on' && st.preset === 'Strict SBGN / Learning', JSON.stringify(st));
  await preset('CellDesigner'); st = await state();
  ok('3. CellDesigner: Environment CellDesigner compatible, a new map CellDesigner compatible with association', st.within === 'cdc' && st.val.cdc && st.val.bind && !st.val.sbgn && st.val.rn && !st.val.clone && st.cdsbgn == null && st.preset === 'CellDesigner', JSON.stringify(st));
  await page.evaluate(function () { if (document.activeElement) document.activeElement.blur(); }); await page.keyboard.press('Control+z'); await page.waitForTimeout(800); st = await state();
  ok('3. undone: Strict SBGN / Learning again', st.within === 'sbgn' && st.preset === 'Strict SBGN / Learning', JSON.stringify(st));
  await preset('All allowed'); st = await state();
  ok('3. All allowed: nothing within, nothing ticked', st.within == null && !st.val.sbgn && !st.val.cdc && !st.val.clone && st.preset === 'All allowed', JSON.stringify(st));

  // 4. the edit panel on a map: no Demerging arcs row; CellDesigner compatible the map's own, in this browser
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
  ok('4. no Demerging arcs row in the panel', await page.evaluate(function () { return !document.querySelector('#m2-editwin .m2-ed-pfan'); }));
  var b0 = await row('.m2-ed-pbind'), c0 = await row('.m2-ed-pclone'), cc = await row('.m2-ed-pcdc');
  ok('4. Association and dissociation and Clone markers in the panel', b0.shown && c0.shown, JSON.stringify([b0, c0]));
  ok('4. CellDesigner compatible unticked, in use', cc.shown && !cc.ticked && !cc.pale, JSON.stringify(cc));
  await page.click('#m2-editwin .m2-ed-pcdc input'); await page.waitForTimeout(800);
  var pal = await kept('atlas-edit-palette'), mine = pal ? JSON.parse(pal) : {};
  ok('4. ticked: kept for this map in this browser', (await row('.m2-ed-pcdc')).ticked && Object.keys(mine).length === 1 && Object.keys(mine).every(function (k) { return mine[k].cdc === true; }), pal);
  ok('4. no tag in the palette', !(await page.isVisible('#m2-editwin button[data-make="tag"]')));
  await page.evaluate(function () { if (document.activeElement) document.activeElement.blur(); }); await page.keyboard.press('Control+z'); await page.waitForTimeout(900);
  ok('4. undone: unticked, nothing kept for the map', !(await row('.m2-ed-pcdc')).ticked && !/"cdc":true/.test((await kept('atlas-edit-palette')) || ''));
  await page.evaluate(function () { document.querySelector('#m2-setwin input[data-n="cdc"]').click(); });   // New maps start with CellDesigner compatible
  await page.waitForTimeout(900);
  ok('4. New maps start with CellDesigner compatible: a map with no choice of its own follows it', (await row('.m2-ed-pcdc')).ticked);
  await page.evaluate(function () { document.querySelector('#m2-setwin input[data-n="cdc"]').click(); }); await page.waitForTimeout(900);
  ok('4. unticked again in Settings: the map unticked too', !(await row('.m2-ed-pcdc')).ticked);

  // 5. the extensions offered, labelled (experimental)
  var andTip = function () { return page.$eval('#m2-editwin button[data-make="and"]', function (b) { return b.title; }); };
  ok('5. the AND gate’s hover: several lines out (experimental)', /several lines out \(experimental\)/.test(await andTip()), await andTip());
  if (spots.proc) ok('5. Put on line (experimental) offered on a process', has(await menuAt(spots.proc), 'Put on line (experimental)'));
  if (spots.empty) ok('5. Add circle (experimental) offered on empty space', has(await menuAt(spots.empty), 'Add circle (experimental)'));
  await page.evaluate(function () { var s = document.getElementById('m2-set-within'); s.value = 'sbgn'; s.dispatchEvent(new Event('change')); }); await page.waitForTimeout(900);
  ok('5. Environment Strict SBGN: the AND gate’s hover without it', !/several lines out/.test(await andTip()), await andTip());
  if (spots.proc) ok('5. Strict SBGN: no Put on line', !(await menuAt(spots.proc)).some(function (q) { return /^Put on line/.test(q[0]); }));
  ok('no page errors', !errs.length, errs.join(' | '));
  await b.close();
  console.log(bad ? bad + ' WRONG' : 'all ok');
  process.exit(bad ? 1 : 0);
})();
