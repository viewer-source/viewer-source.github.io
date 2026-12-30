// Rhea on processes (renderers/annotation/process.js; editor/src/annotate.js planProcs, findProc; create.js pxShow):
// tests/annotate/process-test.xml and .sbgn: PTGS1 (UniProt P23219) catalysing arachidonic acid to PGH2, and the same
// two chemicals turned with no catalyst. Annotate on the map writes Rhea 23728 under bqbiol:is on the catalysed
// process only (CellDesigner: the reaction's RDF, urn:miriam:rhea:23728; SBGN-ML: the process glyph,
// identifiers.org/rhea:23728), in the same undo step as the entities, and no EC number on PTGS1; a process's
// Properties show Identifiers above References with the Rhea row; Find on the uncatalysed process lists 23728 from
// the chemicals; a row's click writes it, one undo step; the right-click Annotate on a process writes its Rhea. A
// signalling step (the same files with a process taking PTGS1, a protein, in) shows no Identifiers.
// process-reversible.sbgn (the demo map Glycolysis, cardiac muscle): Find on a reversible process (GPI) and on one whose
// catalysts come through an OR gate (ADCY5, ADCY6) writes Rhea 11816 and 15389.
//   node tests/annotate-process.js [base address] [--local] [--pieces]
// --pieces: the sample tables served cut into pieces (tests/lib/sample-pieces.js), as the site serves the real ones:
//   the large tables never fetched whole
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

  for (var F of [{ f: 'process-test.xml', cd: true }, { f: 'process-test.sbgn', cd: false }]) {
    var tag = F.cd ? 'CellDesigner: ' : 'SBGN-ML: ';
    await page.goto(base, { waitUntil: 'load' });
    await OM.byFile(page, base, path.join(T, F.f));
    await edit();
    var t0 = await now();
    var p1 = F.cd ? (await procOf('re1'))[0] : 'p1', p2 = F.cd ? (await procOf('re2'))[0] : 'p2';
    if (process.argv.indexOf('--ids') > 0) console.log(await procOf(''));
    var cyt = await page.$eval('#m2-img [data-n="' + (F.cd ? 'ca1' : 'c1') + '"]', function (g) { var r = g.getBoundingClientRect(); return [r.right - 40, r.bottom - 30]; }).catch(function () { return null; });
    var r = cyt ? await menu(cyt, 'Annotate') : 'no cytosol';
    var t1 = await now();
    ok(tag + 'Annotate on the map', r === true, JSON.stringify(r));
    var a1 = F.cd ? rxRdf(t1, 're1') : glyph(t1, 'p1'), a2 = F.cd ? rxRdf(t1, 're2') : glyph(t1, 'p2');
    ok(tag + 'Rhea 23728 under bqbiol:is on the catalysed process', /<bqbiol:is[\s>][\s\S]*?rhea[:\/]23728[\s\S]*?<\/bqbiol:is>/.test(a1) && (F.cd ? /urn:miriam:rhea:23728/.test(a1) : /identifiers\.org\/rhea:23728/.test(a1)), a1.slice(0, 1500));
    ok(tag + 'nothing on the process with no catalyst', !/rhea/.test(a2), a2.slice(0, 800));
    ok(tag + 'no EC number written on PTGS1', !/ec-code/.test(t1));
    await pick(p1);
    var B = await box();
    ok(tag + 'the process: Identifiers above References, the Rhea row', B && B.above && B.rows.join('|') === 'Rhea 23728', JSON.stringify(B));
    var refRows = await page.$$eval('.m2-ed-prefs .m2-ed-prefl tr', function (l) { return l.map(function (t) { return t.textContent; }); });
    ok(tag + 'References do not list the Rhea reaction again', !refRows.some(function (t) { return /Rhea/.test(t); }), JSON.stringify(refRows));
    await undo();
    ok(tag + 'one undo step gives the file back byte for byte', (await now()) === t0);
    await pick(p2);
    await find();
    var L = await list();
    ok(tag + 'Find on the process with no catalyst: Rhea 23728 from the chemicals', L.open && L.rows.length >= 1 && L.rows.some(function (x) { return x.link === 'Rhea 23728' && /^https:\/\/www\.rhea-db\.org\/rhea\/23728$/.test(x.href) && /prostaglandin H2/.test(x.eq) && x.note === 'from the chemicals'; }), JSON.stringify(L));
    if (L.open && L.rows.length) {
      await page.$$eval('.m2-ed-pxfl .m2-ed-pfr', function (l) { l.forEach(function (r) { var c = r.querySelector('input'), want = r.querySelector('.m2-ed-pfa').textContent === 'Rhea 23728'; if (c.checked !== want) c.click(); }); });
      await page.click('.m2-ed-pxfl .m2-ed-pfgo'); await settle(page, 1500);   // ticked alone, then Add (create.js pickRow)
      t1 = await now(); a2 = F.cd ? rxRdf(t1, 're2') : glyph(t1, 'p2');
      ok(tag + 'ticked and Add writes it', /rhea[:\/]23728/.test(a2) && !(await list()).open, a2.slice(0, 800));
      await undo();
      ok(tag + 'undone byte for byte', (await now()) === t0);
    }
    var pc = await pick(p1);
    r = await menu(pc, 'Annotate');
    t1 = await now(); a1 = F.cd ? rxRdf(t1, 're1') : glyph(t1, 'p1');
    ok(tag + 'the right-click Annotate on the process writes its Rhea', r === true && /rhea[:\/]23728/.test(a1), JSON.stringify(r) + ' ' + a1.slice(0, 600));
    await pick(p1);
    await find();
    L = await list();
    ok(tag + 'Find on a process holding its reaction: the list, 23728 current', L.open && L.rows.some(function (x) { return x.link === 'Rhea 23728' && /current/.test(x.note); }), JSON.stringify(L));
    await undo();
  }
  // a signalling step: a protein among a process's ins or outs, no Rhea reaction to offer (create.js pxNow)
  var sig = fs.mkdtempSync(path.join(require('os').tmpdir(), 'signal-'));
  var cdT = fs.readFileSync(path.join(T, 'process-test.xml'), 'utf8'), re2 = cdT.slice(cdT.indexOf('<reaction metaid="re2"'), cdT.indexOf('</listOfReactions>'));
  var re3 = re2.replace(/re2/g, 're3').replace(/CDMT00009/, 'CDMT00019').replace(/CDMT00010/, 'CDMT00020').replace(/species="s4" alias="sa4"/, 'species="s3" alias="sa3"').replace(/species="s4"/, 'species="s3"').replace(/>sa4</, '>sa3<').replace(/species="s5" alias="sa5"/, 'species="s2" alias="sa2"').replace(/species="s5"/, 'species="s2"').replace(/>sa5</, '>sa2<');
  fs.writeFileSync(path.join(sig, 'process-signal.xml'), cdT.replace('</listOfReactions>', re3 + '</listOfReactions>'));
  var sbT = fs.readFileSync(path.join(T, 'process-test.sbgn'), 'utf8');
  fs.writeFileSync(path.join(sig, 'process-signal.sbgn'), sbT.replace('  </map>', '    <glyph id="p3" class="process">\n      <bbox x="410" y="95" w="20" h="20"/>\n      <port id="p3.1" x="400" y="105"/>\n      <port id="p3.2" x="440" y="105"/>\n    </glyph>\n' +
    '    <arc id="a6" class="consumption" source="r3" target="p3.1">\n      <start x="360" y="60"/>\n      <end x="400" y="105"/>\n    </arc>\n    <arc id="a7" class="production" source="p3.2" target="r2">\n      <start x="440" y="105"/>\n      <end x="520" y="160"/>\n    </arc>\n  </map>'));
  for (var G of [{ f: 'process-signal.xml', cd: true }, { f: 'process-signal.sbgn', cd: false }]) {
    var tg = G.cd ? 'CellDesigner: ' : 'SBGN-ML: ';
    await page.goto(base, { waitUntil: 'load' });
    await OM.byFile(page, base, path.join(sig, G.f));
    await edit();
    await pick(G.cd ? (await procOf('re3'))[0] : 'p3');
    var S = await box();
    ok(tg + 'a signalling step (a protein in): no Identifiers', S === null && !(await page.$eval('.m2-ed-prefs', function (r) { return r.hidden; })), JSON.stringify(S));
    await pick(G.cd ? (await procOf('re2'))[0] : 'p2');
    ok(tg + 'a step of chemicals beside it keeps its Identifiers', !!(await box()));
  }
  ok('no page errors', !errs.length, errs.join(' | '));
  // the owner's Glycolysis, cardiac muscle (SBGN-ML): GPI on a reversible process (two production arcs, one from each
  // port) and adenylate cyclase through an OR gate (ADCY5, ADCY6) on ATP to cAMP and diphosphate, ATP the only
  // substance on its side of Rhea 15389: Find writes each process's reaction by its catalysts
  await page.goto(base, { waitUntil: 'load' });
  await OM.byFile(page, base, path.join(T, 'process-reversible.sbgn'));
  await edit();
  for (var G of [{ id: 'n10', want: 'Written · catalysed by GPI', rx: '11816' }, { id: 'n21', want: 'Written · catalysed by ADCY5, ADCY6', rx: '15389' }]) {
    await pick(G.id); await find();
    var W = await list(), gl = await now();
    ok('SBGN-ML: ' + G.want + ' (Rhea ' + G.rx + ')', W.head === G.want && new RegExp('rhea:' + G.rx).test(gl), JSON.stringify(W));
  }
  await b.close();
  if (PS) { ok('--pieces: the tables read in pieces, the large ones never whole', PS.asked.some(function (f) { return /^pieces\//.test(f); }) && !PS.asked.some(function (f) { return /^(hgnc|chebi|go-bp|rhea|chebi-groups|groups)\.tsv/.test(f); }), PS.asked.join(' ')); PS.done(); }
  console.log(bad ? bad + ' WRONG' : 'all ok');
  process.exit(bad ? 1 : 0);
})().catch(function (e) { console.error(e); process.exit(2); });
