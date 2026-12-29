// Settings, Notation after the eye (book/settings-logic.md, decisions 2 to 4; notes/settings-logic-build.md, piece 2):
//   1. the keys kept before are read once: an eye crossed on a ticked Strict SBGN or on the browser's CellDesigner
//      compatible becomes a limit; New maps start with Strict SBGN or CellDesigner compatible becomes a limit; the other
//      values stay; the old keys removed;
//   2. Settings, Notation: Environment (its presets), Limits (Strict SBGN, CellDesigner
//      compatible), New maps start with (three rows, no Protein auxiliary unit); no On CellDesigner maps (removed), no Preset row, no eye, no Proposed extensions;
//   3. a preset fills every tick, one undo step; a tick changed by hand: Custom; under Strict SBGN, Process Description
//      only and Clone markers ticked and pale, still clickable: unticked, Strict SBGN goes with it, one undo step;
//   4. the edit panel: no Demerging arcs row; CellDesigner compatible the map's own, in its SBGN-ML file; Settings' limit
//      CellDesigner compatible holds it, ticked and pale; undone by the keys;
//   5. Demerging arcs, Put on line and Add circle offered, labelled (experimental); not under Strict SBGN.
// On colour-glycolysis-sbgn (kept for tests), which breaks neither limit; 6 on circle-urea-cycle-sbgn and testing-glycolysis-sbgn. Nothing is saved (no token). No script error.
//   node tests/notation-settings.js [base address] [viewer folder: its editor, renderers and page served in place of the site's]
var { chromium } = require('playwright'), fs = require('fs'), path = require('path'), cp = require('child_process');
var settle = require('./lib/settle.js');   // waits for the page's pending work, the fixed time its limit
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
      var src = fs.readFileSync(path.join(local, '_includes/atlas-app.html'), 'utf8'), A = '<div class="m2-set-not"', Z = '<div class="m2-set-edit"';   // Settings, Notation as the source has it: Jekyll's line matches no hunk
      var ns = src.slice(src.indexOf(A), src.indexOf(Z, src.indexOf(A))), a = t.indexOf(A), z = t.indexOf(Z, a);
      if (a >= 0 && z > a && ns) t = t.slice(0, a) + ns + t.slice(z);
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
  await page.reload({ waitUntil: 'load' }); await settle(page, 1500);
  var ks = await page.evaluate(function () { return ['atlas-notation', 'atlas-work-within', 'atlas-cd-compatible', 'atlas-proposed-fanout', 'atlas-proposed-bead', 'atlas-proposed-circle'].map(function (k) { return localStorage.getItem(k); }); });
  ok('1. read once: Environment both (each eye crossed on a ticked value)', ks[1] === 'both', JSON.stringify(ks));
  ok('1. read once: the other values kept, no eyes, Strict SBGN and CellDesigner compatible now limits', ks[0] === JSON.stringify({ val: { prot: true } }), ks[0]);
  ok('1. read once: the old keys removed', ks.slice(2).every(function (v) { return v == null; }), JSON.stringify(ks));
  await page.evaluate(function () { localStorage.setItem('atlas-notation', JSON.stringify({ val: { sbgn: true, clone: true } })); localStorage.removeItem('atlas-work-within'); });
  await page.reload({ waitUntil: 'load' }); await settle(page, 1500);
  ks = await page.evaluate(function () { return [localStorage.getItem('atlas-notation'), localStorage.getItem('atlas-work-within')]; });
  ok('1. read once: New maps start with Strict SBGN becomes the limit Strict SBGN', ks[1] === 'sbgn' && ks[0] === JSON.stringify({ val: { clone: true } }), JSON.stringify(ks));
  await page.evaluate(function () { localStorage.clear(); localStorage.setItem('atlas-edit-level', 'full'); localStorage.setItem('atlas-ed-notation-open', 'on'); });
  await page.reload({ waitUntil: 'load' }); await settle(page, 1500);

  // 2. Settings, Notation: Environment, Limits, New maps start with; no Preset row, no eye, no extensions' ticks
  var S = await page.evaluate(function () {
    var not = document.querySelector('.m2-set-not');
    return { eyes: document.querySelectorAll('#m2-setwin .m2-set-eye').length, ext: ['m2-set-fanout', 'm2-set-bead', 'm2-set-ring'].filter(function (i) { return document.getElementById(i); }).length,
      rows: Array.prototype.map.call(not.querySelectorAll('input[data-n]'), function (c) { return c.dataset.n; }), limits: Array.prototype.map.call(not.querySelectorAll('input[data-w]'), function (c) { return c.dataset.w; }), presetRow: !!document.getElementById('m2-set-preset'), env: (not.querySelector('.m2-set-env > span') || {}).textContent, heads: Array.prototype.map.call(not.querySelectorAll('.m2-set-padk, .m2-set-nhead'), function (p) { return p.textContent; }), subs: Array.prototype.map.call(not.querySelectorAll('.m2-set-sub'), function (p) { return p.textContent; }),
      presets: Array.prototype.map.call(document.querySelectorAll('#m2-set-within option'), function (o) { return o.value; }), preset: document.getElementById('m2-set-within').value };
  });
  ok('2. no Preset row, no eye, no Proposed extensions ticks', !S.presetRow && S.eyes === 0 && S.ext === 0, JSON.stringify(S));
  ok('2. Limits: Strict SBGN, CellDesigner compatible', S.limits.join() === 'sbgn,cdc', S.limits.join());
  ok('2. New maps start with: Process Description only, Association and dissociation, Clone markers, Sites shown', S.rows.join() === 'rn,bind,clone,sitesShown', S.rows.join());
  ok('2. the heads say which way a tick goes; no On CellDesigner maps', S.env === 'Environment' && S.heads.join('|') === 'Limits: a tick stops what the limit does not allow|New maps: a tick means a new map starts this way', S.env + ' ' + S.heads.join('|'));
  ok('2b. Limits and New maps each one grey line, no line under them (book viewer/interface-recipe-3)', S.subs.length === 0, S.subs.join('|'));
  ok('2. Environment: Default, All allowed, CellDesigner compatible, Strict SBGN (both limits: Custom); Default now', S.presets.join('|') === 'Default|All allowed|CellDesigner compatible|Strict SBGN' && S.preset === 'Default', JSON.stringify(S));

  // 3. a preset fills every tick, one undo step each; a tick by hand: Custom
  var preset = async function (v) { await page.evaluate(function (v) { var s = document.getElementById('m2-set-within'); s.value = v; s.dispatchEvent(new Event('change')); }, v); await settle(page, 600); };
  var state = function () { return page.evaluate(function () { return { within: localStorage.getItem('atlas-work-within'), val: (JSON.parse(localStorage.getItem('atlas-notation') || '{}').val) || {}, preset: document.getElementById('m2-set-within').value, ws: document.querySelector('#m2-setwin input[data-w="sbgn"]').checked, wc: document.querySelector('#m2-setwin input[data-w="cdc"]').checked }; }); };
  await preset('Strict SBGN'); var st = await state();
  ok('3. Strict SBGN: the limit Strict SBGN ticked; a new map PD only, with association and clone markers', st.within === 'sbgn' && st.ws && !st.wc && !st.val.rn && st.val.bind && st.val.clone && !st.val.sitesShown && st.preset === 'Strict SBGN', JSON.stringify(st));
  var held = function (k) { return page.evaluate(function (k) { var i = document.querySelector('#m2-setwin input[data-n="' + k + '"]'), l = i.closest('label');
    return { ticked: i.checked, disabled: i.disabled, pale: i.closest('.m2-set-nrow').classList.contains('m2-set-npale'), name: l.querySelector('span').textContent, tip: l.title }; }, k); };
  var hc = await held('clone'), hr = await held('rn');
  ok('3. under Strict SBGN: Clone markers and Process Description only ticked, pale, clickable, the reason in the name', hc.ticked && hc.pale && !hc.disabled && hc.name === 'Clone markers (required by Strict SBGN)' && hr.ticked && hr.pale && !hr.disabled && hr.name === 'Process Description only (part of Strict SBGN)' && /takes Strict SBGN off/.test(hc.tip), JSON.stringify([hc, hr]));
  await page.evaluate(function () { document.querySelector('#m2-setwin input[data-n="clone"]').click(); }); await settle(page, 600); st = await state(); hc = await held('clone');
  ok('3. Clone markers unticked: Strict SBGN taken off with it, Custom, the row plain again', st.preset === 'Custom' && st.within == null && !st.ws && !st.val.clone && !hc.pale && hc.name === 'Clone markers', JSON.stringify([st, hc]));
  await page.evaluate(function () { if (document.activeElement) document.activeElement.blur(); }); await page.keyboard.press('Control+z'); await settle(page, 800); st = await state();
  ok('3. one undo: Strict SBGN again', st.within === 'sbgn' && st.val.clone && st.preset === 'Strict SBGN', JSON.stringify(st));
  await preset('Default'); await page.evaluate(function () { document.querySelector('#m2-setwin input[data-w="sbgn"]').click(); }); await settle(page, 600); st = await state();
  ok('3. Strict SBGN ticked by hand: what it holds set with it (PD only, clone markers), Custom', st.within === 'sbgn' && !st.val.rn && st.val.clone && !st.val.bind && st.preset === 'Custom', JSON.stringify(st));
  await page.evaluate(function () { document.querySelector('#m2-setwin input[data-w="cdc"]').click(); }); await settle(page, 600); st = await state();
  ok('3. the limit CellDesigner compatible ticked by hand: both limits, Custom', st.preset === 'Custom' && st.within === 'both' && st.ws && st.wc, JSON.stringify(st));
  await preset('CellDesigner compatible'); st = await state();
  ok('3. CellDesigner compatible: the limit CellDesigner compatible alone; a new map with association', st.within === 'cdc' && st.wc && !st.ws && st.val.bind && st.val.rn && !st.val.clone && !st.val.sitesShown && st.preset === 'CellDesigner compatible', JSON.stringify(st));
  await page.evaluate(function () { if (document.activeElement) document.activeElement.blur(); }); await page.keyboard.press('Control+z'); await settle(page, 800); st = await state();
  ok('3. undone: Custom again, both limits', st.within === 'both' && st.preset === 'Custom', JSON.stringify(st));
  await preset('All allowed'); st = await state();
  ok('3. All allowed: no limit, new maps with association, clone markers and sites shown', st.within == null && !st.ws && !st.wc && st.val.rn && st.val.bind && st.val.clone && st.val.sitesShown && st.preset === 'All allowed', JSON.stringify(st));
  await preset('Default'); st = await state();
  ok('3. Default: no limit, new maps without association, clone markers or sites shown', st.within == null && !st.ws && !st.wc && st.val.rn && !st.val.bind && !st.val.clone && !st.val.sitesShown && st.preset === 'Default', JSON.stringify(st));

  // 4. the edit panel on a map: no Demerging arcs row; CellDesigner compatible the map's own, in its file
  var id = await OM.resolve(page, base, 'colour-glycolysis-sbgn'); await OM.byAddress(page, base, id);
  await page.waitForSelector('.m2-ri[data-win="edit"]', { timeout: 60000 });
  if (!(await page.evaluate(function () { return !!(window.m2EditNow && window.m2EditNow()); }))) await page.click('.m2-ri[data-win="edit"]');
  await page.waitForFunction(function () { var n = window.m2EditNow && window.m2EditNow(); return !!n && !!n.text && !!window.sbgn_edit; }, null, { timeout: 60000 }); await settle(page, 2500);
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
    await settle(page, 800);
  };
  var back = async function () {};
  var menuAt = async function (p) { await page.keyboard.press('Escape'); await page.mouse.click(p[0], p[1], { button: 'right' }); await settle(page, 400);
    var m = await page.$$eval('.m2-cx button', function (l) { return l.map(function (x) { return [x.textContent.replace(/[⌘].*$|Ctrl\+.*$/, '').trim(), x.disabled]; }); });
    await page.keyboard.press('Escape'); await settle(page, 200); return m; };
  var has = function (m, label) { return m.some(function (q) { return q[0] === label; }); };   // offered: in the menu, greyed where this process's lines do not fit it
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
  await page.click('#m2-editwin .m2-ed-pcdc input'); await settle(page, 800);
  var pal = await kept('atlas-edit-palette'), edNow = await page.evaluate(function () { return window.m2EditNow().ed; });
  ok('4. ticked: kept in the map\u2019s file (an SBGN-ML map), not in this browser', (await row('.m2-ed-pcdc')).ticked && /cd-compatible="on"/.test(edNow) && !/"cdc":true/.test(pal || ''), pal);
  ok('4. no tag in the palette', !(await page.isVisible('#m2-editwin button[data-make="tag"]')));
  await page.evaluate(function () { if (document.activeElement) document.activeElement.blur(); }); await page.keyboard.press('Control+z'); await settle(page, 900);
  ok('4. undone: unticked, nothing kept for the map', !(await row('.m2-ed-pcdc')).ticked && !/"cdc":true/.test((await kept('atlas-edit-palette')) || '') && !/cd-compatible/.test(await page.evaluate(function () { return window.m2EditNow().ed; })));
  await page.evaluate(function () { document.querySelector('#m2-setwin input[data-w="cdc"]').click(); });   // the limit CellDesigner compatible
  await settle(page, 900);
  var ch = await row('.m2-ed-pcdc');
  ok('4. the limit CellDesigner compatible: the map\'s tick held, ticked and pale', ch.ticked && ch.pale, JSON.stringify(ch));
  await page.evaluate(function () { document.querySelector('#m2-setwin input[data-w="cdc"]').click(); }); await settle(page, 900);
  ok('4. unticked again in Settings: the map\'s own, unticked, in use', !(await row('.m2-ed-pcdc')).ticked && !(await row('.m2-ed-pcdc')).pale);

  // 5. the extensions offered, labelled (experimental)
  var andTip = function () { return page.$eval('#m2-editwin button[data-make="and"]', function (b) { return b.title; }); };
  ok('5. the AND gate’s hover: several lines out (experimental)', /several lines out \(experimental\)/.test(await andTip()), await andTip());
  if (spots.proc) ok('5. Put on line (experimental) offered on a process', has(await menuAt(spots.proc), 'Put on line (experimental)'));
  if (spots.empty) ok('5. Add circle (experimental) offered on empty space', has(await menuAt(spots.empty), 'Add circle (experimental)'));
  await page.evaluate(function () { var s = document.getElementById('m2-set-within'); s.value = 'Strict SBGN'; s.dispatchEvent(new Event('change')); }); await settle(page, 900);
  ok('5. Environment Strict SBGN: the AND gate’s hover without it', !/several lines out/.test(await andTip()), await andTip());
  if (spots.proc) ok('5. Strict SBGN: no Put on line', !(await menuAt(spots.proc)).some(function (q) { return /^Put on line/.test(q[0]); }));
  ok('no page errors', !errs.length, errs.join(' | '));
  await b.close();
  console.log(bad ? bad + ' WRONG' : 'all ok');
  process.exit(bad ? 1 : 0);
})();
