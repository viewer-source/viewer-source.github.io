// Annotate (editor/src/annotate.js, renderers/annotation/match.js exact and complex; the format objects' ids.items and
// writeAll): on the root page, a CellDesigner and an SBGN-ML map added from a file (tests/annotate/, a cytosol, PTGS1,
// arachidonic acid, AA, PTGS2 holding a UniProt ID already, apoptotic process, a complex of SMAD2, SMAD3 and SMAD4), with
// the name tables of tests/annotate/tables/ routed in place of the site's annotation/ (gzipped as the site serves them).
// Annotate on the map's right-click (empty space in the cytosol) writes, in one undo step: PTGS1 UniProt P23219 under
// bqbiol:is, HGNC 9604 and NCBI Gene 5742 under isEncodedBy, no EC number (hasProperty); arachidonic acid
// CHEBI:15843; cytosol GO:0005829; apoptotic process GO:0006915; the complex CPX-1 from its members; AA nothing (a ChEBI
// synonym, not a name); PTGS2 left as it was; the line "Annotated automatically:" in each annotated item's notes.
// Properties shows UniProt with its cross. Cmd or Ctrl+Z gives the file back byte for byte; the annotated file read back
// (cd_make idsOf; the SBGN-ML's annotation) holds them. A node's right-click annotates that node alone. Offline (the
// context's network cut after the first run): Annotate again writes the same. The requests: only the site's own
// files, the tables only from annotation/ and read in its worker, no request carries the map's text. No script error. Layer 2 on a second map
// of each format (annotate-reaction.xml, written by make-cd-reaction.js, and .sbgn): COX2 by its reaction, leucine
// nothing.
//   node tests/annotate.js [base address] [--local] [--pieces]
// --pieces: the sample tables served cut into pieces (tests/lib/sample-pieces.js), as the site serves the real ones:
//   the large tables never fetched whole; the map's pieces fetched on entering edit mode, none at the press
// --local: the editor bundled from editor/src/ and the converter's files of this folder routed into the page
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
  // the sample tables, as the site's annotation/ serves the real ones: tables.json and each table gzipped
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
  // --pieces: the sample tables cut into pieces and served so (tests/lib/sample-pieces.js), the editor's pieces path
  var PS = process.argv.indexOf('--pieces') > 0 ? await require('./lib/sample-pieces.js').route(ctx, T) : null;
  // --prefetch (with --pieces): the idle fetch of every piece switched on (annotate.js prefetchAll), checked to fetch
  // them all, never a large table whole; without it, the switch off: only the map's pieces
  var PF = PS && process.argv.indexOf('--prefetch') > 0;
  if (PF) await ctx.addInitScript(function () { window.atlasNamesPrefetch = true; });
  // the tables' worker: this folder's, bundled now, with --local; the site's otherwise (its fetches routed as the page's)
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
  var box = function (id) { return page.$eval('#m2-img [data-n="' + id + '"]', function (g) { var r = g.getBoundingClientRect(); return [r.left, r.top, r.width, r.height]; }); };
  var menu = async function (P, item) {
    await page.keyboard.press('Escape'); await page.mouse.click(P[0], P[1], { button: 'right' }); await settle(page, 600);
    var bt = page.locator('.m2-cx button', { hasText: new RegExp('^' + item + '$') });
    var n = await bt.count();
    if (!n) { var all = await page.$$eval('.m2-cx button', function (l) { return l.map(function (x) { return x.textContent; }); }); await page.keyboard.press('Escape'); return all; }
    await bt.first().click(); await settle(page, 2500);
    return true;
  };
  var undo = async function () { await page.evaluate(function () { if (document.activeElement) document.activeElement.blur(); }); await page.keyboard.press('Control+z'); await settle(page, 1500); };
  var empty = async function (comp) { var c = await box(comp); return [c[0] + c[2] - 40, c[1] + c[3] - 30]; };   // the cytosol's lower right, no node there
  var mid = async function (id) { var c = await box(id); return [c[0] + c[2] / 2, c[1] + c[3] / 2]; };

  // CellDesigner
  await page.goto(base, { waitUntil: 'load' });
  await OM.byFile(page, base, path.join(T, 'annotate-test.xml'));
  await edit();
  // --pieces: the open map's pieces fetched once edit mode is entered (annotate.js warm), so Annotate reads from memory
  var warm0 = 0;
  if (PS) { var w0 = Date.now(); for (var w = 0; w < 40 && !PS.asked.some(function (f) { return /^pieces\//.test(f); }); w++) await page.waitForTimeout(100); var wt = Date.now() - w0; ok('--pieces: the map\'s pieces asked for within 1.5 s of edit mode', wt < 1500, wt + ' ms'); await settle(page, 1500); warm0 = PS.asked.length; }
  else { await page.waitForTimeout(3000); ok('no pieces on the site: entering edit mode fetches none of the tables', !reqs.some(function (q) { return /\/annotation\/[^/]+\.tsv/.test(q.url); }), JSON.stringify(reqs.filter(function (q) { return /\/annotation\//.test(q.url); }).map(function (q) { return q.url; }))); }
  var t0 = await now(), r = await menu(await empty('ca1'), 'Annotate'), t1 = await now();
  if (PS && !PF) ok('--pieces: the map\'s pieces fetched on entering edit mode, none at Annotate\'s press', warm0 > 0 && PS.asked.slice(0, warm0).some(function (f) { return /^pieces\//.test(f); }) && !PS.asked.slice(warm0).some(function (f) { return /^pieces\//.test(f); }), JSON.stringify([PS.asked.slice(0, warm0), PS.asked.slice(warm0)]));
  if (PF) {
    var all = 0; require('fs').readdirSync(PS.dir + '/pieces').forEach(function (v) { all += require('fs').readdirSync(PS.dir + '/pieces/' + v).length; });
    var pc = function () { return PS.asked.filter(function (f) { return /^pieces\//.test(f); }).length; };
    for (var w2 = 0; w2 < 300 && pc() < all; w2++) await page.waitForTimeout(100);
    ok('--prefetch: every piece fetched at idle, none twice', pc() === all && new Set(PS.asked).size === PS.asked.length, pc() + ' of ' + all);
  }
  ok('CellDesigner: Annotate on the map\'s right-click', r === true, JSON.stringify(r));
  var ids = function (t, a) { try { return CD.idsOf(t, a).links.map(function (x) { return x.q.replace('bqbiol:', '') + ' ' + x.key; }); } catch (e) { return ['error ' + e.message]; } };
  var has = function (t, a, l) { var I = ids(t, a); return l.every(function (k) { return I.indexOf(k) >= 0; }); };
  ok('PTGS1: UniProt under is, HGNC and NCBI Gene under isEncodedBy, no EC (hasProperty)', has(t1, 'sa1', ['is uniprot:P23219', 'isEncodedBy hgnc:9604', 'isEncodedBy ncbigene:5742']) && !/hasProperty/.test(JSON.stringify(ids(t1, 'sa1'))), JSON.stringify(ids(t1, 'sa1')));
  ok('arachidonic acid: CHEBI:15843', has(t1, 'sa2', ['is chebi:CHEBI:15843']), JSON.stringify(ids(t1, 'sa2')));
  ok('AA: nothing (a synonym)', ids(t1, 'sa3').length === 0, JSON.stringify(ids(t1, 'sa3')));
  ok('PTGS2: left as it was (a UniProt ID already)', JSON.stringify(ids(t1, 'sa4')) === JSON.stringify(ids(t0, 'sa4')), JSON.stringify(ids(t1, 'sa4')));
  ok('apoptotic process: GO:0006915', has(t1, 'sa5', ['is go:GO:0006915']), JSON.stringify(ids(t1, 'sa5')));
  ok('cytosol: GO:0005829', has(t1, 'ca1', ['is go:GO:0005829']), JSON.stringify(ids(t1, 'ca1')));
  ok('SMAD complex: CPX-1 from its members', has(t1, 'csa1', ['is complexportal:CPX-1']) && has(t1, 'sa6', ['is uniprot:Q15796']), JSON.stringify(ids(t1, 'csa1')));
  ok('the notes line in each annotated item (6 species, the compartment)', (t1.match(/Annotated automatically: /g) || []).length === 8 && /Annotated automatically: uniprot:P23219 hgnc:9604 /.test(t1), (t1.match(/Annotated automatically: [^<]*/g) || []).join(' / '));
  ok('the notes line names the tables\' releases: PTGS1 HGNC, arachidonic acid ChEBI, cytosol GO', /Annotated automatically: uniprot:P23219 hgnc:9604 [^<]*\(\d{4}-\d\d-\d\d; HGNC 2026-12-18\)/.test(t1) && /CHEBI:15843[^<]*\(\d{4}-\d\d-\d\d; ChEBI \d{4}-\d\d-\d\d\)/.test(t1) && /GO:0005829[^<]*\(\d{4}-\d\d-\d\d; Gene Ontology 2026-\d\d-\d\d\)/.test(t1), (t1.match(/Annotated automatically: [^<]*/g) || []).join(' / '));
  await page.mouse.click(...(await mid('sa1'))); await settle(page, 900);
  var more = await page.$('.m2-ed-pmore'); if (more && (await more.getAttribute('aria-expanded')) === 'false') { await more.click(); await settle(page, 300); }   // a folded list opened
  var props = await page.$$eval('.m2-ed-prefs .m2-ed-prefl tr', function (l) { return l.map(function (r) { return r.textContent.replace(/\s+/g, ' ').trim(); }); });
  var cross = await page.$$eval('.m2-ed-px', function (l) { return l.map(function (x) { return x.getAttribute('data-key'); }); });
  var fi = await page.$eval('.m2-ed-pfinfo', function (x) { return { hidden: x.hidden, info: x.dataset.info }; }).catch(function (e) { return { error: e.message }; });
  ok('Properties: Find\'s circled i names the tables\' releases', fi.hidden === false && /^Names are matched against tables kept on this site: HGNC of 2026-12-18, ChEBI of /.test(fi.info || ''), JSON.stringify(fi));
  ok('Properties: PTGS1\'s UniProt, NCBI Gene and EC shown, UniProt with its cross', props.some(function (s) { return /^UniProt ?P23219/.test(s); }) && props.some(function (s) { return /^NCBI Gene ?5742/.test(s); }) && cross.indexOf('uniprot:P23219') >= 0, JSON.stringify(props) + ' ' + JSON.stringify(cross));
  await undo();
  ok('one undo step gives the file back byte for byte', (await now()) === t0);
  // a node's right-click: that node alone
  r = await menu(await mid('sa2'), 'Annotate');
  var t2 = await now();
  ok('a node\'s right-click annotates it alone', r === true && has(t2, 'sa2', ['is chebi:CHEBI:15843']) && ids(t2, 'sa1').length === 0, JSON.stringify(r) + ' ' + JSON.stringify(ids(t2, 'sa1')));
  await undo();
  // offline: the tables in memory, the same written
  await ctx.setOffline(true);
  var nReq = reqs.length;
  r = await menu(await empty('ca1'), 'Annotate');
  ok('offline: Annotate again writes the same', r === true && (await now()) === t1, JSON.stringify(r));
  ok('offline: no request made by it', reqs.slice(nReq).filter(function (q) { return /annotation\//.test(q.url); }).length === 0, JSON.stringify(reqs.slice(nReq).map(function (q) { return q.url; })));
  await undo();
  await ctx.setOffline(false);

  // SBGN-ML
  await OM.byFile(page, base, path.join(T, 'annotate-test.sbgn'));
  await edit();
  var s0 = await now();
  r = await menu(await empty('c1'), 'Annotate');
  var s1 = await now(), gl = function (t, id) { var m = new RegExp('<glyph[^>]*\\bid="' + id + '"[\\s\\S]*?(?=<glyph[^>]*\\bid="|</map>)').exec(t); return m ? m[0] : ''; };
  ok('SBGN-ML: Annotate on the map\'s right-click', r === true, JSON.stringify(r));
  ok('PTGS1: UniProt under is, NCBI Gene under isEncodedBy, no EC (hasProperty)', /<bqbiol:is[\s>][\s\S]*?uniprot:P23219[\s\S]*?<\/bqbiol:is>/.test(gl(s1, 'g1')) && /<bqbiol:isEncodedBy[\s>][\s\S]*?ncbigene:5742[\s\S]*?<\/bqbiol:isEncodedBy>/.test(gl(s1, 'g1')) && !/ec-code/.test(gl(s1, 'g1')), gl(s1, 'g1').slice(0, 1500));
  ok('arachidonic acid: CHEBI:15843', /CHEBI:15843/.test(gl(s1, 'g2')), gl(s1, 'g2').slice(0, 600));
  ok('AA: nothing', !/bqbiol|Annotated/.test(gl(s1, 'g3')), gl(s1, 'g3').slice(0, 600));
  ok('cytosol GO:0005829, apoptotic process GO:0006915', /GO:0005829/.test(gl(s1, 'c1')) && /GO:0006915/.test(gl(s1, 'g5')));
  ok('the complex: CPX-1', /complexportal:CPX-1/.test(gl(s1, 'x1')), gl(s1, 'x1').slice(0, 800));
  ok('the notes line', (s1.match(/Annotated automatically: /g) || []).length === 9, (s1.match(/Annotated automatically: [^<]*/g) || []).join(' / '));
  ok('SBGN-ML: the notes line names the tables\' releases', /uniprot:P23219[^<]*\(\d{4}-\d\d-\d\d; HGNC 2026-12-18\)/.test(s1) && /GO:0005829[^<]*\(\d{4}-\d\d-\d\d; Gene Ontology /.test(s1), (s1.match(/Annotated automatically: [^<]*/g) || []).join(' / '));
  await undo();
  ok('one undo step gives the file back byte for byte', (await now()) === s0);

  // layer 2's reaction tier, both formats: COX2 (an alias of PTGS2 and MT-CO2) catalysing arachidonic acid to PGH2 is
  // PTGS2 by its reaction; leucine (ChEBI's entry open: L- and D-leucine) nothing
  await OM.byFile(page, base, path.join(T, 'annotate-reaction.xml'));
  await edit();
  r = await menu(await empty('ca1'), 'Annotate');
  var u1 = await now();
  ok('CellDesigner, layer 2: COX2 catalysing arachidonic acid to PGH2 is PTGS2', has(u1, 'sa3', ['is uniprot:P35354', 'isEncodedBy hgnc:9605']), JSON.stringify(r) + ' ' + JSON.stringify(ids(u1, 'sa3')));
  ok('CellDesigner: leucine nothing (L- or D- not in the name)', ids(u1, 'sa4').length === 0, JSON.stringify(ids(u1, 'sa4')));
  await undo();
  await OM.byFile(page, base, path.join(T, 'annotate-reaction.sbgn'));
  await edit();
  r = await menu(await empty('c1'), 'Annotate');
  var u2 = await now();
  ok('SBGN-ML, layer 2: COX2 catalysing arachidonic acid to PGH2 is PTGS2', /uniprot:P35354/.test(gl(u2, 'r3')), JSON.stringify(r) + ' ' + gl(u2, 'r3').slice(0, 900));
  ok('SBGN-ML: leucine nothing', !/bqbiol|Annotated/.test(gl(u2, 'r4')), gl(u2, 'r4').slice(0, 600));
  await undo();

  var host = new URL(base).host, other = reqs.filter(function (q) { return !/^(data|blob):/.test(q.url) && new URL(q.url).host !== host; });
  ok('every request to the site itself', !other.length, JSON.stringify(other.map(function (q) { return q.url; }).slice(0, 8)));
  ok('no request carries the map\'s text', !reqs.some(function (q) { return /PTGS1|arachidonic/.test(q.url + q.body); }));
  ok('the tables read in a worker, off the page\'s thread', reqs.some(function (q) { return /\/annotation\/worker\.js/.test(q.url); }) && page.workers().some(function (w) { return /annotation\/worker\.js/.test(w.url()); }), JSON.stringify(page.workers().map(function (w) { return w.url(); })));
  ok('the tables read from annotation/, whole or in pieces', reqs.some(function (q) { return /\/annotation\/tables\.json/.test(q.url); }) && reqs.some(function (q) { return /\/annotation\/(pieces\/\w+\/)?hgnc[-.]/.test(q.url); }));
  ok('no script error', !errs.length, errs.join(' | '));
  await b.close();
  if (PS) { ok('--pieces: the tables read in pieces, the large ones never whole', PS.asked.some(function (f) { return /^pieces\//.test(f); }) && !PS.asked.some(function (f) { return /^(hgnc|chebi|go-bp|rhea|chebi-groups|groups)\.tsv/.test(f); }), PS.asked.join(' ')); PS.done(); }
  console.log(bad ? bad + ' WRONG' : 'all ok');
  process.exit(bad ? 1 : 0);
})().catch(function (e) { console.log('WRONG ' + (e && e.stack || e)); process.exit(1); });
