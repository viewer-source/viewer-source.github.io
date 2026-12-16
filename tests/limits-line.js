// The line under the limits (book/settings-logic.md, decision 6; notes/settings-logic-build.md, piece 4): a limit ticked,
// in Settings or as the map's own tick, on a map that holds what it does not allow: one line in the edit panel's Notation
// fold, under the limits, naming the kinds with their counts, and Select them selecting those items.
//   1. colour-glycolysis-sbgn (breaks neither limit) under Strict SBGN / Learning: no line;
//   2. circle-urea-cycle-sbgn under Strict SBGN / Learning: one line for Strict SBGN naming as many circles
//      as the file holds; Select them selects every circle's members and nothing else;
//   3. the same map under Default: no line; the map's own Strict SBGN ticked in the panel: the line back; undone: gone;
//   4. testing-glycolysis-sbgn under CellDesigner compatible: a line naming its submap terminals, none for Strict SBGN
//      (not ticked); Select them selects the terminals;
//   5. both limits ticked: two lines, Strict SBGN's first.
// Nothing is saved (no token). No script error.
//   node tests/limits-line.js [base address] [viewer folder: its editor, renderers and page served in place of the site's]  --data=<clone of the data repository>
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
      var src = fs.readFileSync(path.join(local, '_includes/atlas-app.html'), 'utf8'), A = '<div class="m2-set-not"', Z = '>On CellDesigner maps</p>';   // Settings, Notation as the source has it: Jekyll's line matches no hunk
      var ns = src.slice(src.indexOf(A), src.indexOf(Z, src.indexOf(A)) + Z.length), a = t.indexOf(A), z = t.indexOf(Z, a);
      if (a >= 0 && z > a && ns) t = t.slice(0, a) + ns + t.slice(z + Z.length);
      if (miss) console.log('note: ' + miss + ' of ' + hunks.length + ' hunks of the page not applied');
      r.fulfill({ response: res, body: t, headers: Object.assign({}, res.headers(), { 'content-type': 'text/html; charset=utf-8' }) }); });
  }
  await page.goto(base, { waitUntil: 'load' });
  await page.evaluate(function () { localStorage.clear(); localStorage.setItem('atlas-edit-level', 'full'); localStorage.setItem('atlas-ed-notation-open', 'on'); });
  await page.reload({ waitUntil: 'load' });
  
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
    var two = v === 'both';   // no preset for both limits: Strict SBGN / Learning, then the limit CellDesigner compatible ticked (Custom)
    v = { '': 'Default', sbgn: 'Strict SBGN / Learning', cdc: 'CellDesigner compatible', both: 'Strict SBGN / Learning' }[v];
    await page.evaluate(function (v) { var s = document.getElementById('m2-set-within'); s.value = v; s.dispatchEvent(new Event('change')); }, v);
    if (two) await page.evaluate(function () { var c = document.querySelector('#m2-setwin input[data-w="cdc"]'); if (!c.checked) c.click(); });
    await page.waitForTimeout(800);
  };
  var open = async function (name) {
    var id = await OM.resolve(page, base, name); await OM.byAddress(page, base, id);
    await page.waitForSelector('.m2-ri[data-win="edit"]', { timeout: 60000 });
    var ready = function () { var n = window.m2EditNow && window.m2EditNow(); return !!n && !!n.text && !!window.sbgn_edit && !!window.m2EditBreaks; };
    if (!(await page.evaluate(ready))) await page.click('.m2-ri[data-win="edit"]');
    await page.waitForFunction(ready, null, { timeout: 60000 }); await page.waitForTimeout(2500);
  };
  var lines = function () { return page.evaluate(function () {   // the line under the limits as shown
    var e = document.querySelector('#m2-editwin .m2-ed-plim');
    if (!e || e.hidden || !e.getClientRects().length) return [];
    return Array.prototype.map.call(e.querySelectorAll('p'), function (p) { var b = p.querySelector('button'); return { text: p.textContent, key: b && b.dataset.lim, btn: b && b.textContent }; });
  }); };
  var under = function () { return page.evaluate(function () {   // the line placed under the limit rows, above Notation in Settings
    var e = document.querySelector('#m2-editwin .m2-ed-plim'), a = document.querySelector('#m2-editwin .m2-ed-pstrict'), z = document.querySelector('#m2-editwin .m2-ed-ppre');
    return !!e && !!(a.compareDocumentPosition(e) & 4) && !!(e.compareDocumentPosition(z) & 4);
  }); };
  var sel = function () { return page.evaluate(function () { return window.m2EditSel ? { n: window.m2EditSel(), e: window.m2EditSelE ? window.m2EditSelE() : [] } : null; }); };
  var pick = async function (key) { await page.click('#m2-editwin .m2-ed-plim button[data-lim="' + key + '"]'); await page.waitForTimeout(600); };
  var same = function (a, b) { a = a.slice().sort(); b = b.slice().sort(); return a.length === b.length && a.every(function (x, i) { return x === b[i]; }); };
  var undo = async function () { await page.keyboard.press('Escape'); await page.evaluate(function () { if (document.activeElement) document.activeElement.blur(); }); await page.keyboard.press('Control+z'); await page.waitForTimeout(1200); };

  // 1. a map that breaks neither limit
  await within('sbgn'); await open('colour-glycolysis-sbgn');
  ok('1. a map within Strict SBGN: no line', (await lines()).length === 0, JSON.stringify(await lines()));

  // 2. circles under Strict SBGN
  await open('circle-urea-cycle-sbgn');
  var C = await page.evaluate(function () { var t = window.m2EditNow().text, L = window.sbgn_edit.circlesOf(t); return { n: L.length, m: [].concat.apply([], L.map(function (c) { return c.m; })) }; });
  var br = await page.evaluate(function () { return window.m2EditBreaks(); });
  var L = await lines();
  ok('2. one line, for Strict SBGN', L.length === 1 && L[0].key === 'sbgn' && L[0].btn === 'Select them', JSON.stringify(L));
  ok('2. it names the circles the file holds (' + C.n + ')', C.n > 0 && L.length === 1 && L[0].text.indexOf('This map holds what Strict SBGN does not allow: ') === 0 && new RegExp('\\b' + C.n + ' circles?\\.').test(L[0].text), JSON.stringify([C.n, L[0] && L[0].text]));
  ok('2. every kind it names counted as the map holds it', L.length === 1 && Object.keys(br.in.sbgn).every(function (k) { var n = br.in.sbgn[k].length; return !n || L[0].text.indexOf(n + ' ') >= 0; }), JSON.stringify(br.in.sbgn));
  ok('2. placed under the limit rows', await under());
  await pick('sbgn');
  var s2 = await sel();
  ok('2. Select them: the circles\u2019 members selected, nothing else', !!s2 && same(s2.n, C.m.filter(function (x, i, a) { return a.indexOf(x) === i; }).concat(br.in.sbgn.beads)) && same(s2.e, br.in.sbgn.lines.concat(br.in.sbgn.arcs)), JSON.stringify([s2, C.m]));
  ok('2. the line stays while they are selected', (await lines()).length === 1);

  // 3. Default: no line; the map's own tick brings it
  await page.keyboard.press('Escape');
  await within(''); await page.waitForTimeout(400);
  ok('3. Default: no line', (await lines()).length === 0, JSON.stringify(await lines()));
  await page.click('#m2-editwin .m2-ed-psbgn input'); await page.waitForTimeout(1200);
  L = await lines();
  ok('3. the map\u2019s own Strict SBGN ticked: the line', L.length === 1 && L[0].key === 'sbgn', JSON.stringify(L));
  await undo();
  ok('3. undone: no line', (await lines()).length === 0, JSON.stringify(await lines()));

  // 4. terminals under CellDesigner compatible
  await within('cdc'); await open('testing-glycolysis-sbgn');
  br = await page.evaluate(function () { return window.m2EditBreaks(); });
  L = await lines();
  var nt = br.in && br.in.cdc.terminals.length;
  ok('4. one line, for CellDesigner compatible, naming the submap terminals', nt > 0 && L.length === 1 && L[0].key === 'cdc' && L[0].text.indexOf('This map holds what CellDesigner compatible does not allow: ') === 0 && new RegExp('\\b' + nt + ' submap terminals?').test(L[0].text), JSON.stringify([nt, L]));
  await pick('cdc');
  var s4 = await sel();
  ok('4. Select them: the terminals and the lines it names', !!s4 && same(s4.n, br.in.cdc.terminals.concat(br.in.cdc.tags, br.in.cdc.delays)) && same(s4.e, br.in.cdc.arcs), JSON.stringify([s4, br.in.cdc]));
  await page.keyboard.press('Escape');

  // 5. both
  await within('both'); await page.waitForTimeout(400);
  L = await lines();
  ok('5. both limits: two lines, Strict SBGN first', L.length === 2 && L[0].key === 'sbgn' && L[1].key === 'cdc', JSON.stringify(L));
  await within('');

  ok('no script error', !errs.length, errs.join(' | '));
  await b.close();
  console.log(bad ? bad + ' wrong' : 'all ok');
  process.exit(bad ? 1 : 0);
})().catch(function (e) { console.error(e); process.exit(2); });
