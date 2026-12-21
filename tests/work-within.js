// Settings, Notation, Environment, and the table of pairs (book/settings-logic.md, Environments; book/settings-dependencies.md):
//   1. All allowed: the edit panel's Strict SBGN and CellDesigner compatible are the map's own, in use; Put on line and
//      Add circle offered;
//   2. Environment Strict SBGN: the panel's Strict SBGN ticked and pale, its hover "Set in Settings,
//      Environment", Process Description only pale; Settings' limit Strict SBGN ticked; Put on line and Add circle not
//      offered; the map's file keeps its own choice (no strict-sbgn written);
//   3. undone by the keys: All allowed again, the panel's Strict SBGN the map's own, unticked, in use;
//   4. Environment CellDesigner compatible: the panel's tick ticked and pale with the same hover, Settings' limit
//      CellDesigner compatible ticked, the map's own choice not written;
//   5. Environment both: both ticks held;
//   6. one break lifts one row (notation matrix finding 18): a map that already holds circles, Strict SBGN in Settings:
//      the tick held, its hover saying it is not in force for what the map holds, Add circle offered, new lines beyond
//      SBGN and several lines out of a gate still refused; the test set's glycolysis (reduced notation, submap terminals) under both:
//      lines and terminals lifted (Tag kept in the palette, as it draws a terminal), tags, delays, circles and processes
//      on their line still refused;
//   7. that glycolysis copied whole and pasted into a map that keeps Strict SBGN: undone at once.
// On colour-glycolysis-sbgn (kept for tests), which breaks neither limit; 6 on circle-urea-cycle-sbgn and testing-glycolysis-sbgn. Nothing is saved (no token). No script error.
//   node tests/work-within.js [base address] [viewer folder: its editor, renderers and page served in place of the site's] --data=<clone of the data repository>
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
    var e = document.querySelector('#m2-editwin ' + cls) || document.querySelector(cls), i = e && e.querySelector('input'), l = e && e.querySelector('label');
    return { shown: !!e && !e.hidden && !!e.getClientRects().length, ticked: !!i && i.checked, pale: !!i && i.disabled && e.classList.contains('m2-ed-poff'), tip: l ? l.title : '' };
  }, cls); };
  var setRow = function (sel) { return page.evaluate(function (sel) {   // a row of Settings, Notation
    var i = document.querySelector(sel), l = i.closest('label');
    return { ticked: i.checked, pale: i.closest('.m2-set-nrow').classList.contains('m2-set-npale'), tip: l.title };   // a held row stays clickable: unticked, Strict SBGN goes
  }, sel); };
  var text = function () { return page.evaluate(function () { return window.m2EditNow().text; }); };
  var kept = function (k) { return page.evaluate(function (k) { return localStorage.getItem(k); }, k); };
  var within = async function (v) {   // Environment chosen in Settings (its window left closed, so the edit window stays)
    var two = v === 'both';   // no preset for both limits: Strict SBGN, then the limit CellDesigner compatible ticked (Custom)
    v = { '': 'Default', sbgn: 'Strict SBGN', cdc: 'CellDesigner compatible', both: 'Strict SBGN' }[v];
    await page.evaluate(function (v) { var s = document.getElementById('m2-set-within'); s.value = v; s.dispatchEvent(new Event('change')); }, v);
    if (two) await page.evaluate(function () { var c = document.querySelector('#m2-setwin input[data-w="cdc"]'); if (!c.checked) c.click(); });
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
  var t0 = await text();

  // 1. All allowed
  var sg = await row('.m2-ed-psbgn'), cc = await row('.m2-ed-pcdc');
  ok('All allowed: the panel’s Strict SBGN the map’s own, unticked, in use', sg.shown && !sg.ticked && !sg.pale && sg.tip !== TIP, JSON.stringify(sg));
  ok('All allowed: the panel’s CellDesigner compatible unticked, in use', cc.shown && !cc.ticked && !cc.pale && cc.tip !== TIP, JSON.stringify(cc));
  if (spots.proc) { var m1 = await menuAt(spots.proc); ok('All allowed: Put on line offered on a process', has(m1, 'Put on line (experimental)'), JSON.stringify(m1)); }
  if (spots.empty) ok('All allowed: Add circle offered on empty space', has(await menuAt(spots.empty), 'Add circle (experimental)'));

  // 2. Environment Strict SBGN
  await within('sbgn');
  ok('Settings: Environment kept in the browser', (await kept('atlas-work-within')) === 'sbgn');
  var ss = await setRow('#m2-setwin input[data-w="sbgn"]');
  ok('Settings’ limit Strict SBGN ticked, in use', ss.ticked && !ss.pale, JSON.stringify(ss));
  var srn = await setRow('#m2-setwin input[data-n="rn"]');
  ok('Settings’ Process Description only ticked and pale', srn.ticked && srn.pale, JSON.stringify(srn));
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
  await page.keyboard.press('Control+z'); await settle(page, 1000);
  sg = await row('.m2-ed-psbgn');
  ok('undone: Environment Default again', (await kept('atlas-work-within')) == null && (await page.$eval('#m2-set-within', function (s) { return s.value; })) === 'Default');
  ok('undone: the panel’s Strict SBGN the map’s own again, unticked, in use', sg.shown && !sg.ticked && !sg.pale && sg.tip !== TIP, JSON.stringify(sg));
  if (spots.proc) ok('undone: Put on line offered again', has(await menuAt(spots.proc), 'Put on line (experimental)'));

  // 4. Environment CellDesigner compatible
  await within('cdc');
  var sc = await setRow('#m2-setwin input[data-w="cdc"]');
  ok('Settings’ limit CellDesigner compatible ticked, in use', sc.ticked && !sc.pale, JSON.stringify(sc));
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
  // 6. a map that already breaks a limit keeps its own setup: Strict SBGN in Settings, a map with circles
  await within('sbgn');
  var id6 = await OM.resolve(page, base, 'circle-urea-cycle-sbgn'); await OM.byAddress(page, base, id6);
  await page.waitForFunction(function (id) { var n = window.m2EditNow && window.m2EditNow(); return !!n && !!n.text && n.text.indexOf('<circle') >= 0; }, id6, { timeout: 60000 }).catch(function () {});
  if (!(await page.evaluate(function () { var n = window.m2EditNow && window.m2EditNow(); return !!n && n.text.indexOf('<circle') >= 0; }))) await page.click('.m2-ri[data-win="edit"]');
  await page.waitForFunction(function () { var n = window.m2EditNow && window.m2EditNow(); return !!n && !!n.text && n.text.indexOf('<circle') >= 0; }, null, { timeout: 60000 }); await settle(page, 2500);
  sg = await row('.m2-ed-psbgn');
  ok('6. a map with circles: Strict SBGN held, its hover saying it is not in force for what the map holds', sg.shown && sg.ticked && sg.pale && sg.tip.indexOf(TIP) === 0 && /Not in force for what this map already holds/.test(sg.tip), JSON.stringify(sg));
  var on6 = await page.evaluate(function () { var f = window.m2EditLimitOn; return { circles: f('sbgn', 'circles'), beads: f('sbgn', 'beads'), lines: f('sbgn', 'lines'), arcs: f('sbgn', 'arcs') }; });
  ok('6. only what the map holds lifted (its circles and processes on their line): lines beyond SBGN and several lines out of a gate still refused', !on6.circles && !on6.beads && on6.lines && on6.arcs, JSON.stringify(on6));
  var empty6 = await page.evaluate(function () {
    var W = document.getElementById('m2-img').getBoundingClientRect(), all = Array.prototype.map.call(document.querySelectorAll('#m2-img [data-n], #m2-img [data-e]'), function (e) { return e.getBoundingClientRect(); });
    for (var y = W.top + 120; y < W.bottom - 60; y += 23) for (var x = W.left + 120; x < W.right - 120; x += 23)
      if (!all.some(function (r) { return x > r.left - 25 && x < r.right + 25 && y > r.top - 25 && y < r.bottom + 25; })) return [x, y];
    return null; });
  if (empty6) ok('6. Add circle offered on empty space', has(await menuAt(empty6), 'Add circle (experimental)'));
  // the test set's glycolysis: a gate's stimulation onto an entity (reduced notation) and submap terminals (no tag in CellDesigner)
  await within('both');
  var id7 = await OM.resolve(page, base, 'testing-glycolysis-sbgn'); await OM.byAddress(page, base, id7);
  await page.waitForFunction(function () { var n = window.m2EditNow && window.m2EditNow(); return !!n && !!n.text && n.text.indexOf('<circle') < 0 && !!window.m2EditBreaks; }, null, { timeout: 60000 }); await settle(page, 2500);
  var br = await page.evaluate(function () { return window.m2EditBreaks(); });
  ok('6. the test set’s glycolysis breaks both limits', br.sbgn && br.cdc, JSON.stringify(br));
  sg = await row('.m2-ed-psbgn'); cc = await row('.m2-ed-pcdc');
  ok('6. both ticks held there, each hover saying it is not in force for what the map holds', sg.pale && cc.pale && /Not in force for what/.test(sg.tip) && /Not in force for what/.test(cc.tip), JSON.stringify([sg, cc]));
  var on7 = await page.evaluate(function () { var f = window.m2EditLimitOn; return { lines: f('sbgn', 'lines'), terminals: f('cdc', 'terminals'), tags: f('cdc', 'tags'), delays: f('cdc', 'delays'), circles: f('sbgn', 'circles'), beads: f('sbgn', 'beads') }; });
  ok('6. lines and terminals lifted there, tags, delays, circles and processes on their line still refused', !on7.lines && !on7.terminals && on7.tags && on7.delays && on7.circles && on7.beads, JSON.stringify(on7));
  ok('6. the palette keeps Tag there: the map\u2019s submap terminals lift it (a tag outside a submap still refused on every change)', await page.isVisible('#m2-editwin button[data-make="tag"]'));
  // 7. paste, a way in the menus do not check: the glycolysis copied whole, pasted into a map that keeps Strict SBGN: undone
  await within('');
  await page.mouse.click(700, 450); await page.keyboard.press('Escape');
  await page.keyboard.press('Control+a'); await settle(page, 300); await page.keyboard.press('Control+c'); await settle(page, 500);
  await within('sbgn');
  var id8 = await OM.resolve(page, base, 'colour-glycolysis-sbgn'); await OM.byAddress(page, base, id8);
  await page.waitForFunction(function () { var n = window.m2EditNow && window.m2EditNow(); return !!n && !!n.text && n.text.indexOf('style.bead') < 0 && window.m2EditBreaks && !window.m2EditBreaks().sbgn; }, null, { timeout: 60000 }); await settle(page, 2000);
  var tb = await text();
  await page.mouse.move(700, 450); await page.keyboard.press('Control+v'); await settle(page, 2500);
  var ta = await text(), br8 = await page.evaluate(function () { return window.m2EditBreaks(); });
  ok('7. the paste undone: the map as it was, Strict SBGN still kept', ta === tb && !br8.sbgn, JSON.stringify({ same: ta === tb, br: br8, lenB: tb.length, lenA: ta.length }));
  await within('');
  await page.mouse.move(700, 450); await page.keyboard.press('Control+v'); await settle(page, 2500);
  ok('7. the same paste with no limit: made (so the paste above was refused, not lost)', (await text()) !== tb);
  await page.keyboard.press('Control+z'); await settle(page, 1500);
  ok('7. undone: the map as it was', (await text()) === tb);
  await back();
  ok('no page errors', !errs.length, errs.join(' | '));
  await b.close();
  console.log(bad ? bad + ' WRONG' : 'all ok');
  process.exit(bad ? 1 : 0);
})();
