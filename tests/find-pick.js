// Find's lists in Properties, one shape (create.js pickRow, pickFoot): a process's Rhea Find and an element's Find give each candidate a tick box, Close
// and Add at the foot, Add the last and off until a box is ticked; a lone candidate comes ticked, so one press of Add
// writes it; a click on a candidate's text ticks or unticks it and writes nothing; the identifier's link does not tick;
// several ticked are all written. tests/annotate/process-test.xml (the process with no catalyst: Rhea 23728 alone) and
// find-test.xml (AA: 2 matches; Sar1: a family).
//   node tests/find-pick.js [base address] [--local]
var { chromium } = require('playwright'), fs = require('fs'), path = require('path'), zlib = require('zlib');
var settle = require('./lib/settle.js');
require('./lib/side-left.js');
var OM = require('./lib/open-map.js');
var base = process.argv[2] && process.argv[2][0] !== '-' ? process.argv[2] : 'https://viewer-source.github.io/';
var local = process.argv.indexOf('--local') > 0, here = path.join(__dirname, '..'), T = path.join(__dirname, 'annotate');
var CD = require('../renderers/converter/cd_make.js');
(async function () {
  var b = await chromium.launch(), ctx = await b.newContext({ viewport: { width: 1400, height: 900 }, serviceWorkers: 'block' });
  var page = await ctx.newPage(), errs = [], bad = 0, reqs = [];
  page.on('pageerror', function (e) { errs.push(e.message); });
  var ok = function (what, v, more) { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + what + (more && !v ? '  ' + more : '')); };
  if (local) {
    var ed = require('./editor-now.js')(here);
    await ctx.route('**/editor/editor.js*', function (r) { r.fulfill({ status: 200, contentType: 'application/javascript', body: ed }); });
    await ctx.route('**/renderers/converter/*.js*', function (r) { var f = path.join(here, 'renderers/converter', new URL(r.request().url()).pathname.split('/').pop()); r.fulfill({ status: 200, contentType: 'application/javascript', body: fs.readFileSync(f, 'utf8') }); });
  }
  await ctx.route('**/annotation/*', function (r) {
    var f = new URL(r.request().url()).pathname.split('/').pop();
    if (f === 'tables.json') {
      var j = JSON.parse(fs.readFileSync(path.join(T, 'tables', f), 'utf8'));
      Object.keys(j.tables).forEach(function (n) { j.tables[n].file = j.tables[n].file.replace(/\.tsv$/, '.tsv.gz'); });
      return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(j) });
    }
    var src = path.join(T, 'tables', f.replace(/\.gz$/, ''));
    if (!fs.existsSync(src)) return r.fulfill({ status: 404, body: '' });
    r.fulfill({ status: 200, contentType: 'application/gzip', body: zlib.gzipSync(fs.readFileSync(src)) });
  });
  // the tables' worker: this folder's, bundled now, with --local; the site's otherwise (its fetches routed as the page's)
  // --pieces: the sample tables cut into pieces and served so (tests/lib/sample-pieces.js), the editor's pieces path
  var PS = process.argv.indexOf('--pieces') > 0 ? await require('./lib/sample-pieces.js').route(ctx, T) : null;
  await ctx.route('**/annotation/worker.js*', function (r) {
    var w = local && require('./editor-now.js').annotationWorker(here);
    if (!w) return r.continue();
    r.fulfill({ status: 200, contentType: 'application/javascript', body: w });
  });
  page.on('request', function (q) { reqs.push({ url: q.url(), body: q.postData() || '' }); });
  var now = function () { return page.evaluate(function () { var n = window.m2EditNow(); return n && n.text; }); };
  var edit = async function () {
    if (!(await page.$('#m2-editwin.m2-on, #m2-editwin:not([hidden]) button[data-make]:visible'))) await page.click('.m2-ri[data-win="edit"]');
    await page.waitForFunction(function () { return !!window.m2EditNow && !!window.m2EditNow(); }, null, { timeout: 60000 }); await settle(page, 1500);
  };
  var mid = async function (id) { var c = await page.$eval('#m2-img [data-n="' + id + '"]', function (g) { var r = g.getBoundingClientRect(); return [r.left, r.top, r.width, r.height]; }); return [c[0] + c[2] / 2, c[1] + c[3] / 2]; };
  var pick = async function (id) { await page.keyboard.press('Escape'); await page.mouse.click(...(await mid(id))); await settle(page, 900); };
  var undo = async function () { await page.evaluate(function () { if (document.activeElement) document.activeElement.blur(); }); await page.keyboard.press('Control+z'); await settle(page, 1500); };
  var pick = async function (id) { await page.keyboard.press('Escape'); var c = await page.$eval('#m2-img [data-n="' + id + '"]', function (g) { var r = g.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }); await page.mouse.click(c[0], c[1]); await settle(page, 900); return c; };
  var undo = async function () { await page.evaluate(function () { if (document.activeElement) document.activeElement.blur(); }); await page.keyboard.press('Control+z'); await settle(page, 1500); };
  var menu = async function (P, item) {
    await page.keyboard.press('Escape'); await page.mouse.click(P[0], P[1], { button: 'right' }); await settle(page, 600);
    var bt = page.locator('.m2-cx button', { hasText: new RegExp('^' + item + '$') });
    if (!(await bt.count())) { var all = await page.$$eval('.m2-cx button', function (l) { return l.map(function (x) { return x.textContent; }); }); await page.keyboard.press('Escape'); return all; }
    await bt.first().click(); await settle(page, 2500); return true;
  };
  var box = function () { return page.evaluate(function () { var p = document.querySelector('.m2-ed-pxids'), r = document.querySelector('.m2-ed-prefs'); if (!p || p.hidden) return null; return { rows: Array.prototype.map.call(p.querySelectorAll('.m2-ed-pxl tr'), function (t) { return t.querySelector('th').textContent + ' ' + t.querySelector('.m2-ed-ppicname').textContent; }), above: !r.hidden && !!(p.compareDocumentPosition(r) & Node.DOCUMENT_POSITION_FOLLOWING) }; }); };
  var find = async function () {
    if (await page.$eval('.m2-ed-pxadd', function (r) { return r.hidden; })) { await page.click('.m2-ed-pxplus'); await settle(page, 200); }
    await page.click('.m2-ed-pxfind'); await settle(page, 1500);
  };
  var list = function () { return page.evaluate(function () { var L = document.querySelector('.m2-ed-pxfl'), row = L && L.closest('tr'); if (!L || row.hidden) return { open: false }; var h = L.querySelector('.m2-ed-pfh'); return { open: true, head: h ? h.textContent : '', rows: Array.prototype.map.call(L.querySelectorAll('.m2-ed-pfr'), function (r) { return { eq: r.querySelector('.m2-ed-pfn').textContent, link: r.querySelector('.m2-ed-pfa').textContent, href: r.querySelector('.m2-ed-pfa').getAttribute('href'), note: r.querySelector('.m2-ed-pfw').textContent }; }) }; }); };
  var empty = async function () { var c = await page.$eval('#m2-img [data-n]', function (g) { var s = g.ownerSVGElement.getBoundingClientRect(); return [s.left, s.top]; }); return c; };
  var rxRdf = function (t, rid) { var i = t.indexOf('<reaction metaid="' + rid + '"'); if (i < 0) i = t.indexOf('id="' + rid + '"'); var j = t.indexOf('</reaction>', i); return i < 0 ? '' : t.slice(i, j); };
  var glyph = function (t, id) { var i = t.indexOf('<glyph id="' + id + '"'), j = t.indexOf('</glyph>', i); return i < 0 ? '' : t.slice(i, j); };
  var procOf = async function (pref) { return page.$$eval('#m2-img [data-n]', function (l, pref) { return l.map(function (g) { return g.getAttribute('data-n'); }).filter(function (n) { return n.indexOf(pref) === 0; }); }, pref); };

  var shape = function (sel) { return page.evaluate(function (sel) {
    var L = document.querySelector(sel), row = L && L.closest('tr');
    if (!L || row.hidden) return { open: false };
    var f = L.querySelector('.m2-ed-pffoot'), bs = f ? Array.prototype.map.call(f.querySelectorAll('button'), function (b) { return b.textContent; }) : [], add = f && f.querySelector('.m2-ed-pfgo');
    var rows = L.querySelectorAll('.m2-ed-pfr');
    return { open: true, rows: rows.length, boxes: Array.prototype.filter.call(rows, function (r) { return r.querySelector('input[type="checkbox"]'); }).length,
      ticked: L.querySelectorAll('.m2-ed-pfr input[type="checkbox"]:checked').length, foot: bs.join(','), addOff: !!(add && add.disabled),
      addRight: !!(add && f.lastElementChild === add && add.getBoundingClientRect().right >= f.getBoundingClientRect().right - 1) };
  }, sel); };
  var t0, t1, S;
  // a process: Rhea Find, one match
  await page.goto(base, { waitUntil: 'load' });
  await OM.byFile(page, base, path.join(T, 'process-test.xml'));
  await edit();
  t0 = await now();
  var p2 = (await procOf('re2'))[0];
  await pick(p2);
  if (await page.$eval('.m2-ed-pxadd', function (r) { return r.hidden; })) { await page.click('.m2-ed-pxplus'); await settle(page, 200); }
  await page.click('.m2-ed-pxfind'); await settle(page, 1500);
  S = await shape('.m2-ed-pxfl');
  ok('process Find, one match: a tick box, ticked; Close and Add at the foot, Add at the right', S.open && S.rows === 1 && S.boxes === 1 && S.ticked === 1 && S.foot === 'Close,Add' && !S.addOff && S.addRight, JSON.stringify(S));
  await page.click('.m2-ed-pxfl .m2-ed-pfr .m2-ed-pfn'); await settle(page, 600);
  S = await shape('.m2-ed-pxfl');
  ok('a click on the reaction text unticks it, writes nothing; Add off', (await now()) === t0 && S.open && S.ticked === 0 && S.addOff, JSON.stringify(S));
  var popup = ctx.waitForEvent('page', { timeout: 5000 }).catch(function () { return null; });
  await page.click('.m2-ed-pxfl .m2-ed-pfa'); var pp = await popup; if (pp) await pp.close();
  await settle(page, 400); S = await shape('.m2-ed-pxfl');
  ok('the Rhea link opens its page, ticks nothing', !!pp && S.ticked === 0, JSON.stringify(S));
  await page.click('.m2-ed-pxfl .m2-ed-pfr .m2-ed-pfn'); await settle(page, 400);
  await page.click('.m2-ed-pxfl .m2-ed-pfgo'); await settle(page, 1500);
  t1 = await now();
  ok('ticked again and Add: Rhea 23728 written, the list closed', /rhea:23728/.test(t1.slice(t1.indexOf('<reaction metaid="re2"'))) && !(await shape('.m2-ed-pxfl')).open);
  await undo();
  ok('one undo step gives the file back', (await now()) === t0);
  // an element: Find, two matches, then a family
  await OM.byFile(page, base, path.join(T, 'find-test.xml'));
  await edit();
  t0 = await now();
  var findE = async function (id) {
    await pick(id);
    if (await page.$eval('.m2-ed-padd', function (r) { return r.hidden; })) { await page.click('.m2-ed-pplus'); await settle(page, 200); }
    await page.fill('.m2-ed-pin', ''); await page.click('.m2-ed-pfind'); await settle(page, 1500);
  };
  await findE('sa1');
  S = await shape('.m2-ed-prefs .m2-ed-pfl');
  ok('element Find, two matches: two tick boxes, none ticked, Close and Add, Add off', S.open && S.rows === 2 && S.boxes === 2 && S.ticked === 0 && S.foot === 'Close,Add' && S.addOff && S.addRight, JSON.stringify(S));
  await page.click('.m2-ed-pfr .m2-ed-pfn:text-is("arachidonic acid")'); await settle(page, 600);
  S = await shape('.m2-ed-prefs .m2-ed-pfl');
  ok('a click on a name ticks it, writes nothing; Add on', (await now()) === t0 && S.ticked === 1 && !S.addOff, JSON.stringify(S));
  await page.click('.m2-ed-prefs .m2-ed-pfgo'); await settle(page, 1500);
  t1 = await now();
  S = await shape('.m2-ed-prefs .m2-ed-pfl'); var I1 = CD.idsOf(t1, 'sa1').links.map(function (x) { return x.key; }); ok('Add writes CHEBI:15843, the list closed', I1.indexOf('chebi:CHEBI:15843') >= 0 && !S.open, JSON.stringify(S) + ' ' + JSON.stringify(I1));
  await undo();
  ok('undone', (await now()) === t0);
  await findE('sa1');
  await page.click('.m2-ed-pfr .m2-ed-pfn:text-is("arachidonic acid")'); await page.click('.m2-ed-pfr .m2-ed-pfn:text-is("L-alanyl-L-alanine")'); await settle(page, 400);
  await page.click('.m2-ed-prefs .m2-ed-pfgo'); await settle(page, 1500);
  t1 = await now();
  var I = CD.idsOf(t1, 'sa1').links.map(function (x) { return x.q.replace('bqbiol:', '') + ' ' + x.key; });
  ok('both ticked: both written under is', I.indexOf('is chebi:CHEBI:15843') >= 0 && I.filter(function (k) { return /^is chebi:/.test(k); }).length === 2, JSON.stringify(I));
  await undo();
  await findE('sa4');
  S = await shape('.m2-ed-prefs .m2-ed-pfl');
  ok('a family: the same shape (tick boxes, Close and Add)', S.open && S.boxes === 3 && S.foot === 'Close,Add' && S.addOff, JSON.stringify(S));
  await page.keyboard.press('Escape');
  ok('no page errors', !errs.length, errs.join(' | '));
  await b.close();
  console.log(bad ? bad + ' WRONG' : 'all ok');
  process.exit(bad ? 1 : 0);
})().catch(function (e) { console.error(e); process.exit(2); });
