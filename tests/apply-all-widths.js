// Apply to all lines and Apply to all of this kind carry widths (create.js .m2-ed-plall, sbcreate.js .m2-ed-pall; sbgn_edit
// rewidth on a list, edgeIds, restyleAll): on Testing Glycolysis SBGN-ML, one arc typed 2 then Apply to all lines: every
// arc written 2 wide (a style naming it), one undo step back to the file as it was; one process's Border width typed 2
// then Apply to all of this kind: every process written 2 wide, one undo step back. Nothing is saved (no token). No
// script error.
//   node tests/apply-all-widths.js [base address] [viewer folder: its editor and renderers served in place of the page's]
var mapAddr = require('./lib/map-id.js');
var settle = require('./lib/settle.js');   // waits for the page's pending work, the fixed time its limit
require('./lib/side-left.js');   // written for the Edit window in the list's place (Left)
var { chromium } = require('playwright'), fs = require('fs'), path = require('path');
var base = process.argv[2] || 'https://viewer-source.github.io/', local = process.argv[3];
(async function () {
  var b = await chromium.launch(), page = await b.newPage({ viewport: { width: 1400, height: 900 } }), errs = [], bad = 0;
  page.on('pageerror', function (e) { errs.push(e.message); });
  var ok = function (what, v, more) { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + what + (more && !v ? '  ' + more : '')); };
  if (local) {
    var ed = require('./editor-now.js')(local);
    await page.route('**/editor/editor.js*', function (r) { r.fulfill({ status: 200, contentType: 'application/javascript', body: ed }); });
    await page.route('**/renderers/layout/layout.js*', function (r) { r.fulfill({ status: 200, contentType: 'application/javascript', body: fs.readFileSync(path.join(local, 'renderers/layout/layout.js'), 'utf8') }); });
    await page.route('**/renderers/yrender/yrender.js*', function (r) { r.fulfill({ status: 200, contentType: 'application/javascript', body: fs.readFileSync(path.join(local, 'renderers/yrender/yrender.js'), 'utf8') }); });
    await page.route('**/renderers/converter/*.js*', function (r) { r.fulfill({ status: 200, contentType: 'application/javascript', body: fs.readFileSync(path.join(local, 'renderers/converter', new URL(r.request().url()).pathname.split('/').pop()), 'utf8') }); });
  }
  var now = function () { return page.evaluate(function () { return window.m2EditNow().text; }); };
  var erows = function () { return page.$$eval('.m2-ed-pedge tr[data-k]', function (l) { return l.filter(function (r) { return !r.hidden && !r.closest('[hidden]'); }).map(function (r) { return r.dataset.k; }); }); };
  var type = async function (k, v) { await page.fill('#m2-ed-' + k, v); await page.press('#m2-ed-' + k, 'Enter'); await settle(page, 1200); };
  var widths = function (id) { return page.$$eval('#m2-img [data-e="' + id + '"] polyline, #m2-img [data-e="' + id + '"] path', function (l) { return l.map(function (x) { return x.getAttribute('stroke-width'); }).filter(Boolean); }); };
  var lineAt = function (id) { return page.evaluate(function (id) {   // the middle of the line's longest drawn part, on screen
    var all = []; document.querySelectorAll('#m2-img [data-e="' + id + '"]').forEach(function (g) { all.push(g); g.querySelectorAll('*').forEach(function (c) { all.push(c); }); });
    var q = all.filter(function (x) { return x.getTotalLength; }).sort(function (u, v) { return v.getTotalLength() - u.getTotalLength(); })[0], pt = q.getPointAtLength(q.getTotalLength() / 2), m = q.getScreenCTM();
    return [m.a * pt.x + m.c * pt.y + m.e, m.b * pt.x + m.d * pt.y + m.f]; }, id); };
  var open = async function (hash, mark) {
    await page.goto('about:blank'); await page.goto(await mapAddr.url(base + '#' + hash), { waitUntil: 'load' });   // a page of its own, not a hash change await page.waitForSelector('.m2-ri[data-win="edit"]', { timeout: 60000 });
    if (!(await page.$('#m2-editwin button[data-make="' + mark + '"]:visible'))) await page.click('.m2-ri[data-win="edit"]');
    await page.waitForSelector('#m2-editwin button[data-make="' + mark + '"]', { state: 'visible', timeout: 30000 }); await settle(page, 1500);
  };
  var pick = async function (id) { await page.keyboard.press('Escape'); await page.mouse.click(10, 880); await page.mouse.click.apply(page.mouse, await lineAt(id)); await settle(page, 600); };
  var undo = async function () { await page.mouse.click(10, 880); await page.keyboard.press('Control+z'); await settle(page, 1200); };
  var es = function () { return page.$$eval('#m2-img [data-e]', function (l) { return Array.from(new Set(l.map(function (x) { return x.getAttribute('data-e'); }))); }); };

  var wOf = function (t, id) {   // the stroke-width of the style naming id, '1' with none
    var s = (t.match(/<(?:\w+:)?style\b[\s\S]*?<\/(?:\w+:)?style>/g) || []).filter(function (x) { return new RegExp('idList="([^"]*\\s)?' + id + '(\\s[^"]*)?"').test(x); })[0];
    var m = s && /stroke-width="([^"]+)"/.exec(s); return m ? m[1] : '1'; };
  await open('test-glycolysis-sbgn', 'compartment');
  var t0 = await now(), arcs = (t0.match(/<(?:\w+:)?arc\b[^>]*>/g) || []).map(function (a) { return /\bid="([^"]+)"/.exec(a)[1]; }), ids = await es();
  var arc = await page.evaluate(function (as) {
    var len = function (a) { var g = document.querySelector('#m2-img [data-e="' + a + '"] path'); return g && g.getTotalLength ? g.getTotalLength() : 0; };
    return as.sort(function (u, v) { return len(v) - len(u); })[0]; }, arcs.filter(function (a) { return ids.indexOf(a) >= 0; }));
  await pick(arc); await type('ewid', '2');
  var t1 = await now();
  ok('lines: the arc typed 2 is 2', wOf(t1, arc) === '2');
  ok('lines: before Apply, others as they were', arcs.filter(function (a) { return a !== arc && wOf(t1, a) === '2'; }).length === 0);
  await page.click('.m2-ed-plall'); await settle(page, 2500);
  var t2 = await now(), off = arcs.filter(function (a) { return wOf(t2, a) !== '2'; });
  ok('lines: Apply to all lines, every arc 2 (' + arcs.length + ')', off.length === 0, off.length + ' not: ' + off.slice(0, 5).join(' '));
  await undo();
  ok('lines: one undo, back to the one arc typed', (await now()) === t1);
  await undo();
  ok('lines: undone, the file as it was', (await now()) === t0);

  var procs = (t0.match(/<(?:\w+:)?glyph\b[^>]*class="process"[^>]*>/g) || []).map(function (a) { return /\bid="([^"]+)"/.exec(a)[1]; });
  ok('processes: more than one (' + procs.length + ')', procs.length > 1);
  var p0 = procs[0], c = await page.evaluate(function (id) { var g = document.querySelector('#m2-img [data-n="' + id + '"]'), r = g.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }, p0);
  await page.keyboard.press('Escape'); await page.mouse.click(10, 880); await page.mouse.click(c[0], c[1]); await settle(page, 600);
  await type('width', '2');
  var t3 = await now();
  ok('processes: the one typed is 2', wOf(t3, p0) === '2');
  await page.click('.m2-ed-pall'); await settle(page, 2500);
  var t4 = await now(), poff = procs.filter(function (a) { return wOf(t4, a) !== '2'; });
  ok('processes: Apply to all of this kind, every process 2', poff.length === 0, poff.join(' '));
  await undo();
  ok('processes: one undo, back to the one typed', (await now()) === t3);
  await undo();
  ok('processes: undone, the file as it was', (await now()) === t0);
  ok('no script error', !errs.length, errs.join(' | '));
  await b.close();
  console.log(bad ? bad + ' WRONG' : 'all ok');
  process.exit(bad ? 1 : 0);
})();
