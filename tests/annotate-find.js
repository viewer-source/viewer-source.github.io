// Find in Properties (renderers/annotation/find.js; editor/src/annotate.js findFor, findWrite; create.js findRun,
// findDraw, findClick), the cases of the design (book entity-annotate-2): on the root page, maps added from a file
// (tests/annotate/, written by make-cd-find.js, and find-test.sbgn), the sample name tables of tests/annotate/tables/
// routed in place of the site's annotation/ as tests/annotate.js does.
// CellDesigner, find-test.xml (no reaction): AA gives 2 matches, arachidonic acid first, a click writes CHEBI:15843
// with no notes mark; COX2 2 matches, PTGS2 picked writes P35354 and the gene under isEncodedBy; cPLA2 one sure answer
// (curated on the eicosanoid map) written at once with Written · curated and Annotate's notes line; Sar1 a Family of
// tick boxes, two ticked written under hasVersion, one ticked as that protein; PKA Not in the site's tables · starting with PKA, then
// PRKAC typed: Not in the site's tables · starting with PRKAC, PRKACA, B and G ticks. find-reaction.xml: AA made by PLA2G4A and used
// by PTGS1 written at once (Written · reaction); COX2 held as MT-CO2: the list marks MT-CO2 current, PTGS2 first with
// its reaction (uses arachidonic acid), picked replaces P00403 by P35354. SBGN-ML, find-test.sbgn: the first AA of
// three, also the 2 other AA ticked, all three written in one step; Sar1 two ticked under hasVersion. Each write one
// undo step, the file back byte for byte. Offline after the tables are read: Find still answers. Every request to the
// site itself, none carrying the map's text; no script error. Not on a reaction (References has no Find).
//   node tests/annotate-find.js [base address] [--local] [--pieces]
// --pieces: the sample tables served cut into pieces (tests/lib/sample-pieces.js), as the site serves the real ones:
//   the large tables never fetched whole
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
  var mid = async function (id) { var c = await page.$eval('#m2-img [data-n="' + id + '"]', function (g) { var r = g.getBoundingClientRect(); return [r.left, r.top, r.width, r.height]; }); return [c[0] + c[2] / 2, c[1] + c[3] / 2]; };
  var pick = async function (id) { await page.keyboard.press('Escape'); await page.mouse.click(...(await mid(id))); await settle(page, 900); };
  var undo = async function () { await page.evaluate(function () { if (document.activeElement) document.activeElement.blur(); }); await page.keyboard.press('Control+z'); await settle(page, 1500); };
  var find = async function (text) {
    if (await page.$eval('.m2-ed-padd', function (r) { return r.hidden; })) { await page.click('.m2-ed-pplus'); await settle(page, 200); }
    await page.fill('.m2-ed-pin', text || '');
    await page.click('.m2-ed-pfind'); await settle(page, 1500);
  };
  var list = function () {
    return page.evaluate(function () {
      var L = document.querySelector('.m2-ed-prefs .m2-ed-pfl'), row = L && L.closest('tr');
      if (!L || row.hidden) return { open: false, head: '', rows: [] };
      var h = L.querySelector('.m2-ed-pfh');
      return { open: true, framed: !L.classList.contains('m2-ed-pfsaid'), head: h ? h.textContent : '', also: L.querySelector('.m2-ed-pfalso') ? L.querySelector('.m2-ed-pfalso').textContent.trim() : '',
        ticks: L.querySelectorAll('input[type="checkbox"][data-i]').length, write: !!L.querySelector('.m2-ed-pfgo'),
        rows: Array.prototype.map.call(L.querySelectorAll('.m2-ed-pfr'), function (r) { return { name: r.querySelector('.m2-ed-pfn').textContent, link: r.querySelector('.m2-ed-pfa').textContent, href: r.querySelector('.m2-ed-pfa').getAttribute('href'), note: r.querySelector('.m2-ed-pfw').textContent, cur: r.classList.contains('m2-ed-pfcur') }; }) };
    });
  };
  var only = async function (sel, names) {   // exactly these ticked (a row's text ticks its box), then Add
    await page.$$eval(sel + ' .m2-ed-pfr', function (l, names) { l.forEach(function (r) { var c = r.querySelector('input'), want = names.indexOf(r.querySelector('.m2-ed-pfn').textContent) >= 0 || names.indexOf(r.querySelector('.m2-ed-pfa').textContent) >= 0; if (c.checked !== want) c.click(); }); }, names);
    await page.click(sel + ' .m2-ed-pfgo'); await settle(page, 1500);
  };
  var row = function (name) { return only('.m2-ed-prefs .m2-ed-pfl', [name]); };   // ticked alone, then Add (create.js pickRow: a click on a name ticks, never writes)
  var tick = function (names) { return only('.m2-ed-prefs .m2-ed-pfl', names); };
  var ids = function (t, a) { try { return CD.idsOf(t, a).links.map(function (x) { return x.q.replace('bqbiol:', '') + ' ' + x.key; }); } catch (e) { return ['error ' + e.message]; } };
  var has = function (t, a, l) { var I = ids(t, a); return l.every(function (k) { return I.indexOf(k) >= 0; }); };
  var marks = function (t) { return (t.match(/Annotated automatically: /g) || []).length; };
  var names = function (L) { return L.rows.map(function (r) { return r.name; }).join(','); };

  // CellDesigner, no reactions
  await page.goto(base, { waitUntil: 'load' });
  await OM.byFile(page, base, path.join(T, 'find-test.xml'));
  await edit();
  var t0 = await now();
  await pick('sa1');
  ok('Find beside Add on an element\'s Identifiers', await page.$eval('.m2-ed-pfind', function (x) { return x.textContent === 'Find' && !x.hidden; }));
  await find('');
  var L = await list();
  ok('AA: "2 matches", arachidonic acid first, L-alanyl-L-alanine', L.head === '2 matches' && names(L) === 'arachidonic acid,L-alanyl-L-alanine' && L.framed, JSON.stringify(L));
  ok('a row: its name, the identifier as a link, a short note', L.rows[0].link === 'ChEBI 15843' && /^https:\/\/www\.ebi\.ac\.uk\/chebi\//.test(L.rows[0].href) && L.rows[0].note === 'synonym', JSON.stringify(L.rows[0]));
  ok('CellDesigner: no "also the other" (one species for all its boxes)', !L.also, L.also);
  await row('arachidonic acid');
  var t1 = await now();
  ok('ticked and Add writes it: CHEBI:15843, no notes mark, the list closed', has(t1, 'sa1', ['is chebi:CHEBI:15843']) && marks(t1) === 0 && !(await list()).open, JSON.stringify(ids(t1, 'sa1')) + ' ' + marks(t1));
  await undo();
  ok('one undo step gives the file back byte for byte', (await now()) === t0);

  await pick('sa2'); await find('');
  L = await list();
  ok('COX2: "2 matches", MT-CO2 and PTGS2 by alias', L.head === '2 matches' && /MT-CO2/.test(names(L)) && /PTGS2/.test(names(L)) && L.rows.every(function (r) { return r.note === 'alias'; }), JSON.stringify(L));
  await row('PTGS2');
  t1 = await now();
  ok('PTGS2 picked: UniProt P35354 under is, HGNC 9605 under isEncodedBy', has(t1, 'sa2', ['is uniprot:P35354', 'isEncodedBy hgnc:9605']) && !ids(t1, 'sa2').some(function (k) { return /P00403/.test(k); }), JSON.stringify(ids(t1, 'sa2')));
  await undo();
  ok('undone byte for byte', (await now()) === t0);

  await pick('sa3'); await find('');
  t1 = await now(); L = await list();
  ok('cPLA2: one sure answer written at once, "Written · curated"', L.head === 'Written · curated' && !L.framed && has(t1, 'sa3', ['is uniprot:P47712', 'isEncodedBy hgnc:9035']), JSON.stringify(L) + ' ' + JSON.stringify(ids(t1, 'sa3')));
  ok('the sure answer carries Annotate\'s notes line', marks(t1) === 1);
  await find('PTGS1'); L = await list();
  if (L.open && L.rows.length) await row(L.rows[0].name);
  t1 = await now();
  ok('a pick by hand that replaces it drops Annotate\'s notes line (the notes match what it holds)', has(t1, 'sa3', ['is uniprot:P23219']) && !ids(t1, 'sa3').some(function (k) { return /P47712/.test(k); }) && marks(t1) === 0, JSON.stringify(L).slice(0, 300) + ' ' + JSON.stringify(ids(t1, 'sa3')) + ' marks ' + marks(t1));
  await undo();
  await undo();
  ok('undone byte for byte', (await now()) === t0);

  await pick('sa4'); await find('');
  L = await list();
  ok('Sar1: "Family", SAR1A, SAR1B, IQGAP1 as tick boxes, Add', L.head === 'Family' && names(L) === 'SAR1A,SAR1B,IQGAP1' && L.ticks === 3 && L.write, JSON.stringify(L));
  await tick(['SAR1A', 'SAR1B']);
  t1 = await now();
  ok('two ticked: each under hasVersion (symbol, HGNC, UniProt), none under is', has(t1, 'sa4', ['hasVersion hgnc.symbol:SAR1A', 'hasVersion uniprot:Q9NR31', 'hasVersion hgnc.symbol:SAR1B', 'hasVersion uniprot:Q9Y6B6']) && !ids(t1, 'sa4').some(function (k) { return /^is /.test(k); }), JSON.stringify(ids(t1, 'sa4')));
  await undo();
  ok('undone byte for byte', (await now()) === t0);
  await pick('sa4'); await find(''); await tick(['SAR1B']);
  t1 = await now();
  ok('one ticked: written as that protein (UniProt Q9Y6B6 under is)', has(t1, 'sa4', ['is uniprot:Q9Y6B6', 'isEncodedBy hgnc:10535']) && !ids(t1, 'sa4').some(function (k) { return /hasVersion/.test(k); }), JSON.stringify(ids(t1, 'sa4')));
  await undo();
  ok('undone byte for byte', (await now()) === t0);

  await pick('sa5'); await find('');
  L = await list();
  ok('PKA: "Not in the site\'s tables · starting with PKA" (aliases PKACa ...)', L.head === "Not in the site's tables · starting with PKA" && /PRKACA/.test(names(L)), JSON.stringify(L));
  await find('PRKAC');
  L = await list();
  ok('PRKAC typed: "Not in the site\'s tables · starting with PRKAC", PRKACA, PRKACB, PRKACG ticks', L.head === "Not in the site's tables · starting with PRKAC" && names(L) === 'PRKACA,PRKACB,PRKACG' && L.ticks === 3, JSON.stringify(L));
  await tick(['PRKACA']);
  t1 = await now();
  ok('PRKACA ticked: UniProt P17612, the label kept', has(t1, 'sa5', ['is uniprot:P17612']) && /name="PKA"/.test(t1), JSON.stringify(ids(t1, 'sa5')));
  await undo();
  ok('undone byte for byte', (await now()) === t0);

  // offline: the tables in memory
  await ctx.setOffline(true);
  var nReq = reqs.length;
  await pick('sa1'); await find('');
  L = await list();
  ok('offline: Find still answers', L.head === '2 matches', JSON.stringify(L));
  ok('offline: no request to annotation/', reqs.slice(nReq).filter(function (q) { return /annotation\//.test(q.url); }).length === 0);
  await page.keyboard.press('Escape');
  await ctx.setOffline(false);

  // CellDesigner, with reactions
  await OM.byFile(page, base, path.join(T, 'find-reaction.xml'));
  await edit();
  var r0 = await now();
  await pick('sa2'); await find('');
  var r1 = await now(); L = await list();
  ok('AA made by PLA2G4A, used by PTGS1: written at once, "Written · reaction"', L.head === 'Written · reaction' && has(r1, 'sa2', ['is chebi:CHEBI:15843']), JSON.stringify(L) + ' ' + JSON.stringify(ids(r1, 'sa2')));
  await undo();
  ok('undone byte for byte', (await now()) === r0);
  await pick('sa8'); await find('');
  L = await list();
  ok('COX2 held as MT-CO2: still offered, PTGS2 first by its reaction, MT-CO2 marked current', L.head === '2 matches' && L.rows[0].name === 'PTGS2' && /uses arachidonic acid/.test(L.rows[0].note) && L.rows[1].name === 'MT-CO2' && L.rows[1].cur, JSON.stringify(L));
  await row('PTGS2');
  r1 = await now();
  ok('PTGS2 picked replaces it: P35354 in, P00403 out, one step', has(r1, 'sa8', ['is uniprot:P35354']) && !ids(r1, 'sa8').some(function (k) { return /P00403/.test(k); }), JSON.stringify(ids(r1, 'sa8')));
  await undo();
  ok('undone byte for byte', (await now()) === r0);
  // a reaction: References, no Find
  await page.keyboard.press('Escape');

  // SBGN-ML
  await OM.byFile(page, base, path.join(T, 'find-test.sbgn'));
  await edit();
  var s0 = await now(), gl = function (t, id) { var m = new RegExp('<glyph[^>]*\\bid="' + id + '"[\\s\\S]*?(?=<glyph[^>]*\\bid="|</map>)').exec(t); return m ? m[0] : ''; };
  await pick('f1'); await find('');
  L = await list();
  ok('SBGN-ML AA: 2 matches, "also the 2 other AA" ticked', L.head === '2 matches' && L.also === 'also the 2 other AA' && await page.$eval('.m2-ed-pfboth', function (x) { return x.checked; }), JSON.stringify(L));
  await row('arachidonic acid');
  var s1 = await now();
  ok('all three AA written in one step, no notes mark', ['f1', 'f2', 'f3'].every(function (g) { return /CHEBI:15843/.test(gl(s1, g)); }) && !/Annotated automatically/.test(s1), ['f1', 'f2', 'f3'].map(function (g) { return gl(s1, g).slice(0, 300); }).join('\n'));
  await undo();
  ok('one undo step gives the file back byte for byte', (await now()) === s0);
  await pick('f4'); await find('');
  await tick(['SAR1A', 'SAR1B']);
  s1 = await now();
  ok('SBGN-ML Sar1, two ticked: under hasVersion', /<bqbiol:hasVersion[\s>][\s\S]*?Q9NR31[\s\S]*?Q9Y6B6[\s\S]*?<\/bqbiol:hasVersion>/.test(gl(s1, 'f4')) && !/<bqbiol:is[\s>]/.test(gl(s1, 'f4')), gl(s1, 'f4').slice(0, 1200));
  await undo();
  ok('undone byte for byte', (await now()) === s0);
  await pick('f4'); await find('PTGS1');
  s1 = await now(); var Lf = await list();
  var sure1 = /Annotated automatically/.test(gl(s1, 'f4'));
  await find('PTGS2'); L = await list();
  if (L.open && L.rows.length) await row(L.rows[0].name);
  s1 = await now();
  ok('SBGN-ML: Find\'s sure answer with its notes line, then a pick by hand drops the line', sure1 && /P35354/.test(gl(s1, 'f4')) && !/P23219/.test(gl(s1, 'f4')) && !/Annotated automatically/.test(gl(s1, 'f4')), JSON.stringify(Lf).slice(0, 200) + ' ' + JSON.stringify(L).slice(0, 200) + ' ' + gl(s1, 'f4').slice(0, 1500));
  await undo(); await undo();
  ok('undone byte for byte', (await now()) === s0);

  var host = new URL(base).host, other = reqs.filter(function (q) { return !/^(data|blob):/.test(q.url) && new URL(q.url).host !== host; });
  ok('every request to the site itself', !other.length, JSON.stringify(other.map(function (q) { return q.url; }).slice(0, 8)));
  ok('no request carries the map\'s text', !reqs.some(function (q) { return /Sar1|cPLA2|PRKAC/.test(q.url + q.body); }));
  ok('no script error', !errs.length, errs.join(' | '));
  await b.close();
  if (PS) { ok('--pieces: the tables read in pieces, the large ones never whole', PS.asked.some(function (f) { return /^pieces\//.test(f); }) && !PS.asked.some(function (f) { return /^(hgnc|chebi|go-bp|rhea|chebi-groups|groups)\.tsv/.test(f); }), PS.asked.join(' ')); PS.done(); }
  console.log(bad ? bad + ' WRONG' : 'all ok');
  process.exit(bad ? 1 : 0);
})().catch(function (e) { console.log('WRONG ' + (e && e.stack || e)); process.exit(1); });
