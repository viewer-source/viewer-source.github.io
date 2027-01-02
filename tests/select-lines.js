// Select all of this kind and Select all lines on a line's right-click (editor/src/create.js m2EditNodeItems,
// selectLines; F.lineKind of each format), then the lines selected changed together. SBGN-ML (HIF targets, an Activity
// Flow map): the two items above Delete; every arc of the class clicked; every arc; a second right click on one of them,
// Make bends rounded (or sharp, when they are rounded): every arc with bend points rounded (sharp) in one undo step; Properties' Bends set to Curved the same way.
// A map with a circle, whose own lines keep their bends: Properties still offers Bends for the others. CellDesigner: a
// modifier's type; every line, a gate's inputs among them, with Line width still offered. GraphML: the arrowheads.
// Nothing is saved (no token). No script error.
//   node tests/select-lines.js [base address] [--local] --data=<clone of the data repository>
var settle = require('./lib/settle.js'), OM = require('./lib/open-map.js');
require('./lib/side-left.js');   // written for the Edit window in the list's place (Left)
require('./lib/show-hidden.js');
var { chromium } = require('playwright'), path = require('path'), fs = require('fs'), editorNow = require('./editor-now.js'), here = path.join(__dirname, '..');
var args = process.argv.slice(2), local = args.indexOf('--local') >= 0, data = (args.filter(function (a) { return /^--data=/.test(a); })[0] || '').slice(7) || process.env.VIEWER_DATA;
var base = args.filter(function (a) { return a.slice(0, 2) !== '--'; })[0] || 'https://viewer-source.github.io/';
if (!data) { console.log('give --data=<clone of the site\'s data repository>'); process.exit(2); }
(async function () {
  var b = await chromium.launch(), errs = [], bad = 0, ed = local && editorNow(here);
  // one part per format, side by side, each in a browser context of its own; its lines printed together at its end
  async function part(run) {
  var page = await (await b.newContext({ viewport: { width: 1600, height: 1000 } })).newPage(), out = [];
  page.on('pageerror', function (e) { errs.push(e.message); });
  await page.addInitScript(function () { try { localStorage.setItem('atlas-edit-level', 'full'); } catch (e) {} });
  if (local) {
    await page.route(/\/editor\/editor\.js/, function (r) { r.fulfill({ contentType: 'application/javascript', body: ed }); });
    await page.route(/\/renderers\/(converter|yrender|layout)\/[^/?]+\.js/, function (r) {
      var fp = path.join(here, 'renderers', new URL(r.request().url()).pathname.match(/\/renderers\/(.+)$/)[1]);
      if (fs.existsSync(fp)) r.fulfill({ contentType: 'application/javascript', body: fs.readFileSync(fp, 'utf8') }); else r.continue();
    });
  }
  var said = function (t) { out.push(t); }, ok = function (what, v, more) { if (!v) bad++; out.push((v ? 'ok    ' : 'WRONG ') + what + (more && !v ? '  ' + more : '')); };
  var now = function () { return page.evaluate(function () { return window.m2EditNow().text; }); };
  var sel = function () { return page.evaluate(function () { return window.m2EditSelE(); }); };
  var same = function (a, c) { return JSON.stringify(a.slice().sort()) === JSON.stringify(c.slice().sort()); };
  var open = async function (f) {
    await OM.byFile(page, base, path.join(data, f));
    if (!(await page.$('#m2-editwin:visible'))) await page.click('.m2-ri[data-win="edit"]');
    await page.waitForFunction(function () { return !!(window.m2EditNow && window.m2EditNow()); }, null, { timeout: 30000 }); await settle(page, 3000);
  };
  var drawn = function () { return page.$$eval('#m2-img [data-e]', function (l) { return Array.from(new Set(l.map(function (x) { return x.getAttribute('data-e'); }))); }); };
  // right-clicks along line id until a menu with Select all lines opens: its items' names, else null
  var menuOn = async function (id) {
    var ps = await page.evaluate(function (id) {
      var all = []; document.querySelectorAll('#m2-img [data-e="' + id + '"]').forEach(function (g) { all.push(g); g.querySelectorAll('*').forEach(function (c) { all.push(c); }); });
      var q = all.filter(function (x) { return x.getTotalLength; }).sort(function (u, v) { return v.getTotalLength() - u.getTotalLength(); })[0]; if (!q) return [];
      var m = q.getScreenCTM(), L = q.getTotalLength();
      return [0.5, 0.35, 0.65, 0.25, 0.75].map(function (f) { var p = q.getPointAtLength(L * f); return [m.a * p.x + m.c * p.y + m.e, m.b * p.x + m.d * p.y + m.f]; }); }, id);
    for (var p of ps) {
      await page.mouse.click(p[0], p[1], { button: 'right' }); await settle(page, 200);
      var l = await page.$$eval('.m2-cx > *', function (l) { return l.map(function (x) { return x.classList.contains('m2-sep') ? '|' : (x.querySelector('button') || x).textContent.replace(/[⌫▶]|Del(ete)?$/g, '').trim(); }); });
      if (l.indexOf('Select all lines') >= 0) return l;
      await page.keyboard.press('Escape');   // the menu, not the selection
    }
    return null; };
  var clear = async function () { await page.mouse.click(1590, 990); await page.keyboard.press('Escape'); await settle(page, 200); };
  var choose = async function (t) { await page.click('.m2-cx button:text-is("' + t + '")'); await settle(page, 1200); };
  var undo = async function () { await page.keyboard.press('Control+z'); await settle(page, 1200); };
  var shownRow = function (k) { return page.$eval('#m2-ed-' + k, function (f) { return !f.closest('tr').hidden && !f.closest('[hidden]'); }); };

  if (run === 'sbgn') {
  // SBGN-ML, an Activity Flow map
  await open('maps/proposal-hif-targets.sbgn');
  var t0 = await now(), cls = {}, bent = [];
  (t0.match(/<(?:\w+:)?arc\b[\s\S]*?<\/(?:\w+:)?arc>/g) || []).forEach(function (a) { var id = /\bid="([^"]+)"/.exec(a)[1]; cls[id] = /\bclass="([^"]+)"/.exec(a)[1]; if (/<(?:\w+:)?next\b/.test(a)) bent.push(id); });
  var ids = Object.keys(cls), kinds = Array.from(new Set(ids.map(function (i) { return cls[i]; })));
  ok('SBGN-ML: the map has several kinds of line and lines with bend points', kinds.length > 1 && bent.length > 1, kinds.join() + ' ' + bent.length);
  for (var k of kinds) {
    var want = ids.filter(function (i) { return cls[i] === k; }), m = null, i0;
    for (i0 of want) { await clear(); m = await menuOn(i0); if (m) break; }
    ok('SBGN-ML, ' + k + ': the two items in a group of their own above Delete', !!m && m.slice(-5).join() === '|,Select all of this kind,Select all lines,|,Delete', JSON.stringify(m));
    if (!m) continue;
    await choose('Select all of this kind');
    ok('SBGN-ML, ' + k + ': its ' + want.length + ' lines selected, no other', same(await sel(), want), JSON.stringify(await sel()));
  }
  await clear(); m = null; for (i0 of bent) { m = await menuOn(i0); if (m) break; }
  await choose('Select all lines');
  ok('SBGN-ML: Select all lines selects all ' + ids.length, same(await sel(), ids));
  ok('SBGN-ML: selecting changes nothing in the file', (await now()) === t0);
  var rounded = function (t) { return (t.match(/<(?:\w+:)?arc\b[\s\S]*?<\/(?:\w+:)?arc>/g) || []).filter(function (a) { return /rounded="true"/.test(a); }).map(function (a) { return /\bid="([^"]+)"/.exec(a)[1]; }); };
  // the map is in the site's maps, edited on the site: its bends taken as they are (rounded: Make bends sharp offered)
  var r0 = rounded(t0), was = bent.every(function (i) { return r0.indexOf(i) >= 0; }), item = was ? 'Make bends sharp' : 'Make bends rounded';
  m = await menuOn(i0);
  ok('SBGN-ML: a right click on one of them keeps them selected, ' + item + ' offered', !!m && m.indexOf(item) >= 0 && same(await sel(), ids), JSON.stringify(m));
  await choose(item);
  var r = rounded(await now());
  ok('SBGN-ML: every line with bend points ' + (was ? 'sharp' : 'rounded'), bent.every(function (i) { return (r.indexOf(i) >= 0) !== was; }), r.length + ' of ' + bent.length + ' rounded');
  ok('SBGN-ML: all lines still selected', same(await sel(), ids));
  await undo(); ok('SBGN-ML: one undo, the file as it was', (await now()) === t0);
  await clear(); await menuOn(i0); await choose('Select all lines');
  ok('SBGN-ML: Properties shows Bends for them', await shownRow('bend'));
  await page.selectOption('#m2-ed-bend', 'Curved'); await settle(page, 1200);
  ok('SBGN-ML: Bends set to Curved for all', (await now()) !== t0 && (await page.inputValue('#m2-ed-bend')) === 'Curved', await page.inputValue('#m2-ed-bend'));
  await undo(); ok('SBGN-ML: one undo again', (await now()) === t0);
  }
  if (run === 'circle') {
  // a circle's own lines keep their bends; the others' Bends stay offered
  await open('test-maps/kept-for-tests/circle-urea-cycle-sbgn.sbgn');
  var c0 = await now(), all = await drawn(); m = null;
  for (i0 of all) { await clear(); m = await menuOn(i0); if (m) break; }
  if (m) await choose('Select all lines');
  ok('a map with a circle: every line selected', !!m && (await sel()).length >= all.length, (await sel()).length + ' of ' + all.length);
  ok('a map with a circle: Properties shown with Line width', await shownRow('ewid'));
  await page.keyboard.press('Escape');
  ok('a map with a circle: the file as it was', (await now()) === c0);
  }
  if (run === 'cd') {
  // CellDesigner: a map with logic gates
  await open('maps/inos-celldesigner.xml');
  var d0 = await now(), es = await drawn(), mods = es.filter(function (e) { return /\|m\d+$/.test(e); });
  var about = function (l) { return page.evaluate(function (l) { var t = window.m2EditNow().text; return l.map(function (id) { var m = id.match(/^(.*)\|(a|b|[rpm])(\d*)$/), A = m && window.cd_make.about(t, m[1]); return !A ? null : m[2] === 'm' ? (A.gates[+m[3]] ? A.gates[+m[3]].out : A.gates.some(function (g) { return g && g.inputs.indexOf(A.modAliases[+m[3]]) >= 0; }) ? 'a gate\'s input' : A.mods[+m[3]]) : null; }); }, l); };
  var types = await about(mods); m = null; var j = -1;
  for (j = 0; j < mods.length; j++) { if (types[j] === 'a gate\'s input') continue; await clear(); m = await menuOn(mods[j]); if (m) break; }
  ok('CellDesigner: a modifier line has both items', !!m && m.indexOf('Select all of this kind') >= 0, JSON.stringify(m));
  if (m) {
    await choose('Select all of this kind');
    var got = await sel(), wm = mods.filter(function (x, q) { return types[q] === types[j]; });
    ok('CellDesigner: every ' + types[j] + ' (' + wm.length + ')', wm.every(function (x) { return got.indexOf(x) >= 0; }) && got.filter(function (x) { return mods.indexOf(x) >= 0; }).length === wm.length, got.join());
    await clear(); await menuOn(mods[j]); await choose('Select all lines');
    ok('CellDesigner: every line selected', (await sel()).length >= es.length, (await sel()).length + ' of ' + es.length);
    ok('CellDesigner: Line width offered with a gate\'s inputs among them', await shownRow('ewid'));
    var tA = Date.now(); await page.fill('#m2-ed-ewid', '2'); await page.press('#m2-ed-ewid', 'Enter'); await settle(page, 1500);
    said('      Line width typed for all: ' + (Date.now() - tA) + ' ms with the wait');
    ok('CellDesigner: a width goes to all', (await now()) !== d0 && (await page.inputValue('#m2-ed-ewid')) === '2');
    ok('CellDesigner: every line still selected after it', (await sel()).length >= es.length, (await sel()).length + ' of ' + es.length);
    await page.mouse.click(1590, 990); await undo(); ok('CellDesigner: one undo, the file as it was', (await now()) === d0);
  }
  }
  if (run === 'cdgate') {
  // CellDesigner: gates between species, their inputs lines of the reaction itself (|i0, |i1)
  await open('test-maps/test-set/maps/f001-glycolysis.xml');
  var gi = (await drawn()).filter(function (e) { return /\|i\d+$/.test(e); }); m = null;
  for (i0 of gi) { await clear(); m = await menuOn(i0); if (m) break; }
  ok('CellDesigner: an input of a gate between species has both items', !!m && m.indexOf('Select all of this kind') >= 0, gi.length + ' ' + JSON.stringify(m));
  if (m) {
    await choose('Select all of this kind'); var gs2 = await sel();
    ok('CellDesigner: every such input selected', gi.every(function (x) { return gs2.indexOf(x) >= 0; }) && gs2.every(function (x) { return /\|[im]\d+$/.test(x); }), gs2.length + ' for ' + gi.length);
  }
  }
  if (run === 'graphml') {
  // GraphML: by the arrowheads
  await open('maps/aspirin-graphml.graphml');
  var g0 = await now(), heads = {}, gs = await drawn();
  (g0.match(/<edge\b[\s\S]*?<\/edge>/g) || []).forEach(function (e) { var a = /<y:Arrows\b[^>]*>/.exec(e); if (a) heads[/\bid="([^"]+)"/.exec(e)[1]] = [/source="([^"]+)"/.exec(a[0])[1], /target="([^"]+)"/.exec(a[0])[1]].sort().join(' '); });
  var done = {};
  for (i0 of gs) {
    if (!heads[i0] || done[heads[i0]]) continue;
    await clear(); m = await menuOn(i0); if (!m) continue;
    done[heads[i0]] = 1; await choose('Select all of this kind');
    var w = Object.keys(heads).filter(function (x) { return heads[x] === heads[i0]; });
    ok('GraphML, ' + heads[i0] + ': its ' + w.length + ' lines', same(await sel(), w), (await sel()).length + '');
  }
  await clear(); await menuOn(i0); await choose('Select all lines');
  ok('GraphML: every line', same(await sel(), Object.keys(heads)), (await sel()).length + ' of ' + Object.keys(heads).length);
  ok('GraphML: the file as it was', (await now()) === g0);
  }
  console.log(out.join('\n'));
  await page.context().close();
  }
  await Promise.all(['sbgn', 'circle', 'cd', 'cdgate', 'graphml'].map(part));
  if (errs.length) bad++; console.log((errs.length ? 'WRONG ' : 'ok    ') + 'no script errors' + (errs.length ? '  ' + errs.join(' | ') : ''));
  console.log(bad ? bad + ' wrong' : 'all right'); await b.close(); process.exit(bad ? 1 : 0);
})().catch(function (e) { console.error(e); process.exit(1); });
