// Step 3, piece 2 of the notation matrix (notes/notation-matrix/step3-design.html, points 2 and 3), on Testing Glycolysis
// SBGN-ML emptied, then on two CellDesigner test maps:
//   3. CellDesigner compatible refuses what does not reach CellDesigner's drawing at all: a gate feeding a gate (drawn
//      under All allowed, refused with the map's own tick, named by the line under the limits, undone when pasted into
//      a map that keeps the limit) and a state variable on a complex (Add state variable not offered over a complex,
//      still offered over a macromolecule); a second unit of information stays offered
//   2. Settings' Strict SBGN holds on a CellDesigner map: on Testing Aspirin (no reduced notation) a reduced physical
//      stimulation between two species refused, the reason naming Settings; allowed with no limit; on Testing SREBP,
//      which holds a phenotype stimulating a phenotype, its lines lifted (one break lifts one row) and the same line
//      allowed (Testing ACLY's reduced notation ends on a phenotype, which SBGN allows: nothing beyond it)
// Nothing is saved (no token).
//   node tests/limits-rows.js [address] [viewer folder: its editor, renderers and page changes served in place of the page's]
var mapAddr = require('./lib/map-id.js');
var settle = require('./lib/settle.js');   // waits for the page's pending work, the fixed time its limit
require('./lib/side-left.js');
require('./lib/notation-open.js');
var { chromium } = require('playwright'), fs = require('fs'), path = require('path'), MSG = require('./lib/messages.js');
var url = process.argv[2] || 'https://viewer-source.github.io/#test-glycolysis-sbgn', local = process.argv[3];
var site = url.replace(/#.*$/, '');
(async function () {
  var b = await chromium.launch(), page = await b.newPage({ viewport: { width: 1400, height: 900 } }), errs = [], bad = 0;
  if (local) {
    var ed = require('./editor-now.js')(local);
    await page.route('**/editor/editor.js*', function (r) { r.fulfill({ status: 200, contentType: 'application/javascript', body: ed }); });
    await page.route('**/renderers/converter/*.js*', function (r) { var f = path.join(local, 'renderers/converter', new URL(r.request().url()).pathname.split('/').pop()); if (fs.existsSync(f)) r.fulfill({ status: 200, contentType: 'application/javascript', body: fs.readFileSync(f, 'utf8') }); else r.continue(); });
  }
  var ok = function (what, v, more) { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + what + (more && !v ? '  ' + more : '')); };
  page.on('pageerror', function (e) { errs.push(e.message); });
  var ids = function () { return page.$$eval('#m2-img [data-n]', function (l) { return l.map(function (x) { return x.getAttribute('data-n'); }); }); };
  var rect = function (id) { return page.$eval('#m2-img [data-n="' + id + '"]', function (g) { var r = g.getBoundingClientRect(); return [r.left, r.top, r.width, r.height]; }); };
  var text = function () { return page.evaluate(function () { return window.m2EditNow().text; }); };
  var arcs = async function () { return ((await text()).match(/<arc /g) || []).length; };
  var make = async function (kind, x, y) { var b4 = await ids(); await page.click('#m2-editwin button[data-make="' + kind + '"]'); await page.mouse.click(x, y); await settle(page, 900); await page.keyboard.press('Escape'); return (await ids()).filter(function (i) { return b4.indexOf(i) < 0; })[0]; };
  var esc = async function () { for (var n = 0; n < 2 && (await page.$('.m2-cx')); n++) await page.keyboard.press('Escape'); };
  var menu = async function (P) { await esc(); await page.mouse.click(P[0], P[1], { button: 'right' }); await settle(page, 400); var L = await page.$$eval('.m2-cx button', function (l) { return l.map(function (x) { return x.textContent; }); }); await esc(); return L; };
  var mid = async function (id) { var R = await rect(id); return [R[0] + R[2] / 2, R[1] + R[3] / 2]; };
  var tick = async function (c, on) { var now = await page.$eval('#m2-editwin ' + c + ' input', function (i) { return i.checked; }); if (now !== on) { await page.click('#m2-editwin ' + c + ' input'); await settle(page, 700); } };
  var clear = async function () { await page.focus('#m2-view'); await page.keyboard.press('Meta+a'); await page.keyboard.press('Delete'); await settle(page, 1500); await page.keyboard.press('Escape'); };
  var key = async function (k) { await page.focus('#m2-view'); await page.keyboard.press(k); await settle(page, 1200); };
  var said = async function () { return (await MSG.list(page)).map(function (m) { return m.text; }).join(' | ') + ' ' + (await MSG.status(page)); };
  var how = function (a, z, kind) { return page.evaluate(function (q) { return window.m2EditHow(q[0], q[1], q[2]); }, [a, z, kind]); };
  var line = async function (kind, s, t) {
    var A = await rect(s), B = await rect(t), n0 = await arcs();
    await page.click('#m2-editwin button[data-make="' + kind + '"]');
    await page.mouse.move(A[0] + A[2] / 2, A[1] + A[3] / 2); await page.mouse.down(); await page.mouse.move(A[0] + A[2] / 2 + 8, A[1] + A[3] / 2 + 20, { steps: 4 });
    await page.mouse.move(B[0] + B[2] / 2, B[1] + B[3] / 2, { steps: 12 }); await settle(page, 150); await page.mouse.up(); await settle(page, 1200);
    await page.keyboard.press('Escape'); await page.keyboard.press('Escape');
    return (await arcs()) - n0;
  };
  var has = function (L, x) { return L.indexOf(x) >= 0; };
  var pairOf = async function (S) {   // two species that take a line (not a complex's member)
    for (var i = 0; i < S.length; i++) for (var j = 0; j < S.length; j++) if (i !== j) { var q = await how(S[i], S[j], null); if (q && !/member|compartment/.test(q.no || '')) return [S[i], S[j]]; }
    return [S[0], S[1]];
  };
  var openEdit = async function (id) {   // a site map by its address, the editor open on it, Settings read again
    await page.goto(await mapAddr.url(site + '#' + id), { waitUntil: 'load' }); await page.reload({ waitUntil: 'load' });
    await page.waitForSelector('.m2-ri[data-win="edit"]', { timeout: 30000 }); await settle(page, 1500);
    id = await mapAddr.hash(page, id);   // the editor names the map by its key in the list, the map's ID
    var mine = function () { return page.evaluate(function (id) { var n = window.m2EditNow && window.m2EditNow(); return !!n && n.id === id && !!n.text; }, id); };
    if (!(await mine())) await page.click('.m2-ri[data-win="edit"]');
    await page.waitForFunction(function (id) { var n = window.m2EditNow && window.m2EditNow(); return !!n && n.id === id && !!n.text; }, id, { timeout: 60000 }); await settle(page, 2500);
  };
  await page.goto(await mapAddr.url(url), { waitUntil: 'load' });
  await page.evaluate(function () { localStorage.removeItem('atlas-edit-palette'); localStorage.removeItem('atlas-work-within'); localStorage.setItem('atlas-edit-level', 'full'); localStorage.setItem('atlas-drag-moves', 'off'); });
  await page.reload({ waitUntil: 'load' });
  await page.waitForSelector('.m2-ri[data-win="edit"]', { timeout: 30000 }); await page.click('.m2-ri[data-win="edit"]');
  await page.waitForSelector('#m2-editwin button[data-make="phenotype"]', { state: 'visible', timeout: 30000 }); await settle(page, 2000);
  await clear(); await tick('.m2-ed-pcdc', false);
  // 3: a gate feeding a gate
  var m1 = await make('macromolecule', 760, 300), g1 = await make('and', 900, 300), g2 = await make('and', 1040, 300), p = await make('process', 1180, 420);
  ok('3: four glyphs made', [m1, g1, g2, p].every(Boolean), [m1, g1, g2, p].join(','));
  ok('3: All allowed, a gate feeding a gate drawn', (await line('consumption', g1, g2)) === 1);
  var br = await page.evaluate(function () { return window.m2EditBreaks().in.cdc.gateChains; });
  ok('3: the check on every change finds it', br && br.length === 1, JSON.stringify(br));
  await tick('.m2-ed-pcdc', true);
  var lim = await page.$eval('#m2-editwin .m2-ed-plim', function (d) { return d.hidden ? '' : d.textContent; });
  ok('3: the line under the limits names it', /1 gate feeding a gate/.test(lim), lim);
  await key('Meta+a'); await key('Meta+c'); await clear();
  var a0 = await arcs(); await page.mouse.move(900, 400); await key('Meta+v');
  ok('3: pasted into a map that keeps CellDesigner compatible: undone', (await arcs()) === a0, (await arcs()) + ' arcs');
  ok('3: the reason said', /Undone: CellDesigner cannot hold this change/.test(await said()), await said());
  var g3 = await make('and', 900, 300), g4 = await make('and', 1040, 300);
  var h = await how(g3, g4, null);
  ok('3: CellDesigner compatible ticked, a gate into a gate refused with its reason', h && /CellDesigner\u2019s logic gates take species only/.test(h.no || ''), JSON.stringify(h));
  ok('3: and not drawn', (await line('consumption', g3, g4)) === 0);
  await tick('.m2-ed-pcdc', false);
  h = await how(g3, g4, null);
  ok('3: unticked, the same line allowed', h && !h.no && h.cls === 'logic arc', JSON.stringify(h));
  // 3: a state variable on a complex
  var cx = await make('complex', 1150, 650), mem = await make('macromolecule', 1150, 650), mm = await make('macromolecule', 800, 650);
  var XR = await rect(cx), XP = [XR[0] + 6, XR[1] + XR[3] - 6];
  var L = await menu(XP);
  ok('3: unticked, a complex offers Add state variable', has(L, 'Add state variable'), L.join('|'));
  await tick('.m2-ed-pcdc', true);
  L = await menu(XP);
  ok('3: CellDesigner compatible, a complex offers no Add state variable', !has(L, 'Add state variable') && has(L, 'Add unit of information'), L.join('|'));
  L = await menu(await mid(mm));
  ok('3: a macromolecule still offers Add state variable and Add unit of information', has(L, 'Add state variable') && has(L, 'Add unit of information'), L.join('|'));
  await tick('.m2-ed-pcdc', false);
  // 2: Settings' Strict SBGN on CellDesigner maps
  var species = function () { return page.$$eval('#m2-img [data-n]', function (l) { return l.map(function (x) { return x.getAttribute('data-n'); }).filter(function (i) { return /^sa/.test(i) && i.indexOf('|') < 0; }); }); };
  await page.evaluate(function () { localStorage.setItem('atlas-work-within', 'sbgn'); });
  await openEdit('test-aspirin-celldesigner');
  var S = await pairOf(await species());
  ok('2: Testing Aspirin, two species', S.length >= 2 && !!S[1], S.join(','));
  var bA = await page.evaluate(function () { return window.m2EditBreaks(); });
  ok('2: it holds nothing beyond Strict SBGN', bA && bA.in && bA.in.sbgn && bA.in.sbgn.lines.length === 0, JSON.stringify(bA));
  h = await how(S[0], S[1], 'cd:PHYSICAL_STIMULATION');
  ok('2: Strict SBGN in Settings, a reduced physical stimulation between species refused, Settings named', h && /Strict SBGN is set in Settings/.test(h.no || ''), JSON.stringify(h));
  await page.evaluate(function () { localStorage.removeItem('atlas-work-within'); });
  await openEdit('test-aspirin-celldesigner');
  h = await how(S[0], S[1], 'cd:PHYSICAL_STIMULATION');
  ok('2: no limit, the same line allowed (reduced notation)', h && !h.no && !!h.red, JSON.stringify(h));
  await page.evaluate(function () { localStorage.setItem('atlas-work-within', 'sbgn'); });
  await openEdit('test-srebp-celldesigner');
  var bC = await page.evaluate(function () { return window.m2EditBreaks(); });
  ok('2: Testing SREBP holds lines beyond Strict SBGN (a phenotype stimulating a phenotype, reduced notation)', bC && bC.in && bC.in.sbgn.lines.length > 0, JSON.stringify(bC));
  ok('2: so its lines row lifted', !(await page.evaluate(function () { return window.m2EditLimitOn('sbgn', 'lines'); })));
  S = await pairOf(await species());
  h = await how(S[0], S[1], 'cd:PHYSICAL_STIMULATION');
  ok('2: there a reduced physical stimulation between species allowed', h && !h.no, JSON.stringify(h));
  await page.evaluate(function () { localStorage.removeItem('atlas-work-within'); });
  ok('no script error', errs.length === 0, errs.join(' | '));
  await b.close();
  console.log(bad ? bad + ' wrong' : 'all ok'); process.exit(bad ? 1 : 0);
})();
