// The limits judged by the map, not the palette tab (notation matrix findings 15, 17, 19, 20, 22, 23), on Testing
// Glycolysis SBGN-ML emptied, then built up as each check needs:
//   15 a Process Description map under Strict SBGN: the AF tab draws no line between two entities
//   22 a Process Description map offers no delay on any tab, and a delay pasted into one is undone
//   17 Process Description only holds on paste too: a line between two entities pasted is undone
//   19 an Activity Flow map under Strict SBGN: the tick shown, no equivalence operator offered; Process Description only hidden
//   20 Show clone markers unticked under Strict SBGN: one line said
//   23 CellDesigner compatible's hover names all it adds
// Nothing is saved (no token).
//   node tests/limits-by-map.js [address] [viewer folder: its editor, renderers and page changes served in place of the page's]
var mapAddr = require('./lib/map-id.js');
var settle = require('./lib/settle.js');   // waits for the page's pending work, the fixed time its limit
require('./lib/side-left.js');
require('./lib/notation-open.js');
var { chromium } = require('playwright'), fs = require('fs'), path = require('path'), cp = require('child_process'), MSG = require('./lib/messages.js');
var url = process.argv[2] || 'https://viewer-source.github.io/#test-glycolysis-sbgn', local = process.argv[3];
(async function () {
  var b = await chromium.launch(), page = await b.newPage({ viewport: { width: 1400, height: 900 } }), errs = [], bad = 0;
  if (local) {
    var ed = require('./editor-now.js')(local);
    await page.route('**/editor/editor.js*', function (r) { r.fulfill({ status: 200, contentType: 'application/javascript', body: ed }); });
    await page.route('**/renderers/converter/*.js*', function (r) { var f = path.join(local, 'renderers/converter', new URL(r.request().url()).pathname.split('/').pop()); if (fs.existsSync(f)) r.fulfill({ status: 200, contentType: 'application/javascript', body: fs.readFileSync(f, 'utf8') }); else r.continue(); });
    var d = cp.execFileSync('git', ['diff', '-U2', process.env.REV || 'HEAD', '--', '_includes/atlas-app.html'], { cwd: local, maxBuffer: 1 << 26 }).toString();
    var hunks = d.split(/\n(?=@@ )/).slice(1).map(function (h) {   // the working tree's page: its hunks applied to the page served
      var o = [], n = [];
      h.split('\n').slice(1).forEach(function (l) { if (l[0] === ' ') { o.push(l.slice(1)); n.push(l.slice(1)); } else if (l[0] === '-') o.push(l.slice(1)); else if (l[0] === '+') n.push(l.slice(1)); });
      return [o.join('\n'), n.join('\n')]; });
    await page.route(function (u) { return u.href.split('#')[0] === url.split('#')[0]; }, async function (r) {
      var res = await r.fetch(), t = await res.text();
      hunks.forEach(function (h) { if (t.indexOf(h[0]) >= 0) t = t.replace(h[0], function () { return h[1]; }); });
      r.fulfill({ response: res, body: t, headers: Object.assign({}, res.headers(), { 'content-type': 'text/html; charset=utf-8' }) }); });
  }
  var ok = function (what, v, more) { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + what + (more && !v ? '  ' + more : '')); };
  page.on('pageerror', function (e) { errs.push(e.message); });
  var ids = function () { return page.$$eval('#m2-img [data-n]', function (l) { return l.map(function (x) { return x.getAttribute('data-n'); }); }); };
  var rect = function (id) { return page.$eval('#m2-img [data-n="' + id + '"]', function (g) { var r = g.getBoundingClientRect(); return [r.left, r.top, r.width, r.height]; }); };
  var text = function () { return page.evaluate(function () { return window.m2EditNow().text; }); };
  var count = async function (re) { return ((await text()).match(re) || []).length; };
  var arcs = function () { return count(/<arc /g); };
  var delays = function () { return count(/class="delay"|>\u03c4</g); };
  var offered = function (kind) { return page.$eval('#m2-editwin', function (w, k) { var x = w.querySelector('button[data-make="' + k + '"]'); return !!x && !!x.offsetParent; }, kind); };
  var tab = async function (lang) { await page.click('#m2-editwin button[data-lang="' + lang + '"]'); await settle(page, 700); };
  var tick = async function (c, on) { var now = await page.$eval('#m2-editwin ' + c + ' input', function (i) { return i.checked; }); if (now !== on) { await page.click('#m2-editwin ' + c + ' input'); await settle(page, 700); } };
  var make = async function (kind, x, y) { var b4 = await ids(); await page.click('#m2-editwin button[data-make="' + kind + '"]'); await page.mouse.click(x, y); await settle(page, 900); await page.keyboard.press('Escape'); return (await ids()).filter(function (z) { return b4.indexOf(z) < 0; })[0]; };
  var line = async function (kind, s, t) {
    var A = await rect(s), B = await rect(t), n0 = await arcs();
    await page.click('#m2-editwin button[data-make="' + kind + '"]');
    await page.mouse.move(A[0] + A[2] / 2, A[1] + A[3] / 2); await page.mouse.down(); await page.mouse.move(A[0] + A[2] / 2 + 8, A[1] + A[3] / 2 + 20, { steps: 4 });
    await page.mouse.move(B[0] + B[2] / 2, B[1] + B[3] / 2, { steps: 12 }); await settle(page, 150); await page.mouse.up(); await settle(page, 1200);
    await page.keyboard.press('Escape'); await page.keyboard.press('Escape');
    return (await arcs()) - n0;
  };
  var clear = async function () { await page.focus('#m2-view'); await page.keyboard.press('Meta+a'); await page.keyboard.press('Delete'); await settle(page, 1500); await page.keyboard.press('Escape'); };
  var key = async function (k) { await page.focus('#m2-view'); await page.keyboard.press(k); await settle(page, 1200); };
  var said = async function () { return (await MSG.list(page)).map(function (m) { return m.text; }).join(' | ') + ' ' + (await MSG.status(page)); };
  await page.goto(await mapAddr.url(url), { waitUntil: 'load' });
  await page.evaluate(function () { localStorage.removeItem('atlas-edit-palette'); localStorage.setItem('atlas-edit-level', 'full'); localStorage.setItem('atlas-drag-moves', 'off'); });
  await page.reload({ waitUntil: 'load' });
  await page.waitForSelector('.m2-ri[data-win="edit"]', { timeout: 30000 }); await page.click('.m2-ri[data-win="edit"]');
  await page.waitForSelector('#m2-editwin button[data-make="phenotype"]', { state: 'visible', timeout: 30000 }); await settle(page, 2000);
  await clear();
  // a Process Description map: two proteins and a process between them
  var m1 = await make('macromolecule', 860, 440), m2 = await make('macromolecule', 860, 640), p = await make('process', 1100, 440);
  await line('consumption', m1, p); await line('production', p, m2);
  ok('a Process Description map', /language="process description"/.test(await text()) && (await page.evaluate(function () { return window.m2EditBreaks().lang; })) === 'pd');
  // 22: no delay offered on either tab
  ok('22: PD tab offers no delay', !(await offered('delay')));
  await tab('af');
  ok('22: AF tab on a PD map offers no delay', !(await offered('delay')));
  // 15: Strict SBGN, AF tab: no line between two entities
  await tab('pd'); await tick('.m2-ed-psbgn', true); await tab('af');
  ok('15: Strict SBGN shown ticked on the AF tab of a PD map', await page.$eval('#m2-editwin .m2-ed-psbgn', function (d) { return !d.hidden && d.querySelector('input').checked; }));
  ok('15: Strict SBGN, AF tab: no positive influence between two proteins', (await line('stimulation', m1, m2)) === 0);
  await tab('pd'); await tick('.m2-ed-psbgn', false); await tab('af');
  ok('15: limit off, AF tab: the same line drawn (reduced notation)', (await line('stimulation', m1, m2)) === 1);
  // 17: Process Description only on paste: the map with its reduced line copied, emptied, the limit ticked, pasted
  await tab('pd');
  await key('Meta+a'); await key('Meta+c'); await clear();
  await tick('.m2-ed-pstrict', true);
  var a0 = await arcs(); await key('Meta+v');
  ok('17: Process Description only, a line between entities pasted: undone', (await arcs()) === a0, (await arcs()) + ' arcs');
  ok('17: the reason said', /Process Description only/.test(await said()), await said());
  await tick('.m2-ed-pstrict', false);
  await key('Meta+v');
  ok('17: limit off, the same paste kept', (await arcs()) > a0);
  // 19: an Activity Flow map, Strict SBGN: shown, no equivalence operator
  await clear();
  await tab('af');
  var a1 = await make('activity', 860, 440), a2 = await make('activity', 860, 640);
  ok('19: two activities and no line yet: a delay offered (the tab decides on a map that does not say)', await offered('delay'));
  await tick('.m2-ed-psbgn', true);
  ok('19: two activities and no line yet, Strict SBGN: the first influence drawn', (await line('stimulation', a1, a2)) === 1);
  await tick('.m2-ed-psbgn', false);
  var lang = function () { return page.evaluate(function () { return window.m2EditBreaks().lang; }); };
  ok('19: an Activity Flow map (the editor\u2019s kind)', (await lang()) === 'af', await lang());
  ok('19: AF map, limit off: equivalence operator offered', await offered('equivalence'));
  ok('22: AF map offers a delay', await offered('delay'));
  ok('19: Strict SBGN shown on an AF map', await page.$eval('#m2-editwin .m2-ed-psbgn', function (d) { return !d.hidden; }));
  ok('19: Process Description only hidden on an AF map (the table of pairs, af against rn)', await page.$eval('#m2-editwin .m2-ed-pstrict', function (d) { return d.hidden; }));
  await tick('.m2-ed-psbgn', true);
  ok('19: AF map, Strict SBGN: no equivalence operator offered', !(await offered('equivalence')));
  ok('19: AF map, Strict SBGN: positive influence still drawn', (await line('stimulation', a2, a1)) === 1);
  await tab('pd');
  ok('19: AF map, Strict SBGN, PD tab: no equivalence operator offered either', !(await offered('equivalence')));
  await tab('af');
  await tick('.m2-ed-psbgn', false);
  // 22: a delay copied from the AF map and pasted into a Process Description one: undone
  var dl = await make('delay', 700, 540);
  ok('22: a delay drawn on an AF map', (await delays()) === 1);
  var R = await rect(dl); await page.mouse.click(R[0] + R[2] / 2, R[1] + R[3] / 2); await settle(page, 500); await key('Meta+c');
  await clear(); await tab('pd');
  m1 = await make('macromolecule', 860, 440); p = await make('process', 1100, 440); await line('consumption', m1, p);
  ok('22: back on a PD map', (await lang()) === 'pd', await lang());
  await key('Meta+v');
  ok('22: a delay pasted into a PD map: not kept', (await delays()) === 0);
  ok('22: the reason said (the copy is Activity Flow, or a PD map takes no delay)', /takes no delay|Paste it into an Activity Flow map/.test(await said()), await said());
  // 20: clone markers unticked under Strict SBGN
  await tick('.m2-ed-psbgn', true);
  await tick('.m2-ed-pclone', true); await tick('.m2-ed-pclone', false);
  ok('20: clone markers off under Strict SBGN: said', /Clone markers hidden. Strict SBGN asks for them/.test(await said()), await said());
  await tick('.m2-ed-psbgn', false);
  // 23: CellDesigner compatible's hover
  var t23 = await page.$eval('#m2-editwin .m2-ed-pcdc label', function (l) { return l.dataset.tip || l.title; });
  ok('23: CellDesigner compatible names tags, submap terminals, gates with several lines out and delays', /tags/.test(t23) && /submap terminals/.test(t23) && /several lines out/.test(t23) && /delays/.test(t23), t23);
  ok('no script error', !errs.length, errs.join(' | '));
  console.log(bad ? bad + ' wrong' : 'all ok');
  await b.close(); process.exit(bad ? 1 : 0);
})();
