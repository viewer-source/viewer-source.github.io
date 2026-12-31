// Find's Search online (renderers/annotation/online.js; editor/src/annotate.js findOnline, findWrite; create.js
// findDraw, findOnlineRun), the design of book viewer/annotating-processes-8 as built in step 9: on the root page, a
// CellDesigner map made here (aldolase, glucose 6P, 1,3 BPG) and tests/annotate/find-test.sbgn, the sample name tables of
// tests/annotate/tables/ with the rows of tests/annotate/online/*-extra.tsv joined, UniProt and ChEBI routed to answers
// they gave once (tests/annotate/online/).
// Not in the site's tables: the head says so, with the names starting with the text none, and a Search online button
// with UniProt (a protein) or ChEBI (a chemical) named beside it; nothing sent before the press. aldolase pressed: one
// request to UniProt with the name alone, five genes the site's table holds in UniProt's order, none ticked; three
// ticked written under hasVersion with a notes line naming the database, its release and the day, one undo step. glucose
// 6P: ChEBI asked glucose 6-phosphate (the reading), five rows, the charged form folded into its neutral entry, a click
// writes CHEBI:17665 with its line; pressed again, the entry it holds marked current. 1,3 BPG: nothing found in ChEBI.
// Offline, a request refused: the button says each. The box corrected after Find: its name sent. SBGN-ML: a pick writes
// the same line. No request carries the map's text; no other host asked than the site, UniProt and ChEBI; no script error.
//   node tests/find-online.js [base address] [--local]
var { chromium } = require('playwright'), fs = require('fs'), path = require('path'), zlib = require('zlib'), os = require('os');
var settle = require('./lib/settle.js');
require('./lib/side-left.js');
var OM = require('./lib/open-map.js');
var base = process.argv[2] && process.argv[2][0] !== '-' ? process.argv[2] : 'https://viewer-source.github.io/';
var local = process.argv.indexOf('--local') > 0, here = path.join(__dirname, '..'), T = path.join(__dirname, 'annotate'), O = path.join(T, 'online');
var CD = require('../renderers/converter/cd_make.js');
function TX(r) { return r && r.text != null ? r.text : r; }
// the map: one compartment, three species, no reaction
var M = TX(CD.compartment(CD.empty({ id: 'find_online', W: 700, H: 300 }), { name: 'cytosol', box: [20, 20, 660, 260] })), A = {};
[['PROTEIN', 'aldolase', [60, 80, 90, 40]], ['SIMPLE_MOLECULE', 'glucose 6P', [240, 80, 100, 30]], ['SIMPLE_MOLECULE', '1,3 BPG', [420, 80, 90, 30]]].forEach(function (s) {
  var r = CD.species(M, { cls: s[0], name: s[1], box: s[2] }); M = r.text; A[s[1]] = r.alias;
});
var mapFile = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'find-online-')), 'find-online.xml');
fs.writeFileSync(mapFile, M);
var EXTRA = { 'hgnc.tsv': 'hgnc-extra.tsv', 'chebi.tsv': 'chebi-extra.tsv', 'chebi-groups.tsv': 'chebi-groups-extra.tsv' };
(async function () {
  var b = await chromium.launch(), ctx = await b.newContext({ viewport: { width: 1400, height: 900 }, serviceWorkers: 'block' });
  var page = await ctx.newPage(), errs = [], bad = 0, reqs = [], online = [], refuse = false;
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
      delete j.pieces;   // the tables whole
      return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(j) });
    }
    if (f === 'pieces.json') return r.fulfill({ status: 404, body: '' });
    var n = f.replace(/\.gz$/, ''), src = path.join(T, 'tables', n);
    if (!fs.existsSync(src)) return r.fulfill({ status: 404, body: '' });
    var txt = fs.readFileSync(src, 'utf8');
    if (EXTRA[n]) txt = txt.replace(/\n?$/, '\n') + fs.readFileSync(path.join(O, EXTRA[n]), 'utf8');
    r.fulfill({ status: 200, contentType: 'application/gzip', body: zlib.gzipSync(Buffer.from(txt)) });
  });
  await ctx.route('**/annotation/worker.js*', function (r) {
    var w = local && require('./editor-now.js').annotationWorker(here);
    if (!w) return r.continue();
    r.fulfill({ status: 200, contentType: 'application/javascript', body: w });
  });
  // the two services, as they answered once (tests/annotate/online/)
  var cors = { 'access-control-allow-origin': '*', 'access-control-expose-headers': 'X-UniProt-Release' };
  await ctx.route('https://rest.uniprot.org/**', function (r) {
    var u = new URL(r.request().url()), q = u.searchParams.get('query') || '';
    online.push({ host: 'uniprot', q: q, url: u.href });
    if (refuse) return r.abort();
    var body = /"aldolase"/.test(q) ? fs.readFileSync(path.join(O, 'uniprot-aldolase.tsv'), 'utf8') : 'Entry\tGene Names (primary)\tProtein names\tGene Names (synonym)\n';
    r.fulfill({ status: 200, contentType: 'text/plain', headers: Object.assign({ 'x-uniprot-release': '2026_04' }, cors), body: body });
  });
  await ctx.route('https://www.ebi.ac.uk/chebi/**', function (r) {
    var u = new URL(r.request().url()), term = u.searchParams.get('term') || '';
    online.push({ host: 'chebi', q: term, url: u.href });
    if (refuse) return r.abort();
    if (term === 'glucose 6-phosphate') return r.fulfill({ status: 200, contentType: 'application/json', headers: cors, body: fs.readFileSync(path.join(O, 'chebi-glucose-6-phosphate.json'), 'utf8') });
    r.fulfill({ status: 404, contentType: 'application/json', headers: cors, body: '{"detail":"Not found"}' });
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
  var press = async function () { await page.click('.m2-ed-pfong'); await settle(page, 1500); };
  var box = function () {
    return page.evaluate(function () {
      var L = document.querySelector('.m2-ed-prefs .m2-ed-pfl'), row = L && L.closest('tr');
      if (!L || row.hidden) return { open: false, head: '', rows: [] };
      var h = L.querySelector('.m2-ed-pfh'), b = L.querySelector('.m2-ed-pfong');
      return { open: true, head: h ? h.textContent : '', lines: Array.prototype.map.call(L.querySelectorAll(':scope > .m2-ed-pfw'), function (x) { return x.textContent; }),
        button: b ? b.textContent : null, beside: b ? b.nextElementSibling.textContent : null, buttonClass: b ? b.className : '',
        ticks: L.querySelectorAll('input[type="checkbox"][data-i]').length, ticked: L.querySelectorAll('input[type="checkbox"][data-i]:checked').length, write: !!L.querySelector('.m2-ed-pfgo'),
        rows: Array.prototype.map.call(L.querySelectorAll('.m2-ed-pfr'), function (r) { return { name: r.querySelector('.m2-ed-pfn').textContent, link: r.querySelector('.m2-ed-pfa').textContent, note: r.querySelector('.m2-ed-pfw').textContent }; }) };
    });
  };
  var names = function (L) { return L.rows.map(function (r) { return r.name; }).join(','); };
  var only = async function (sel, names) {   // exactly these ticked (a row's text ticks its box), then Add
    await page.$$eval(sel + ' .m2-ed-pfr', function (l, names) { l.forEach(function (r) { var c = r.querySelector('input'), want = names.indexOf(r.querySelector('.m2-ed-pfn').textContent) >= 0 || names.indexOf(r.querySelector('.m2-ed-pfa').textContent) >= 0; if (c.checked !== want) c.click(); }); }, names);
    await page.click(sel + ' .m2-ed-pfgo'); await settle(page, 1500);
  };
  var ids = function (t, a) { try { return CD.idsOf(t, a).links.map(function (x) { return x.q.replace('bqbiol:', '') + ' ' + x.key; }); } catch (e) { return ['error ' + e.message]; } };
  var has = function (t, a, l) { var I = ids(t, a); return l.every(function (k) { return I.indexOf(k) >= 0; }); };
  var day = new Date(), p2 = function (n) { return (n < 10 ? '0' : '') + n; }, today = day.getFullYear() + '-' + p2(day.getMonth() + 1) + '-' + p2(day.getDate());

  await page.goto(base, { waitUntil: 'load' });
  await OM.byFile(page, base, mapFile);
  await edit();
  var t0 = await now();

  // a protein
  await pick(A.aldolase); await find('');
  var L = await box();
  ok('aldolase: "Not in the site\'s tables", "Names starting with "aldolase": none"', L.head === 'Not in the site\'s tables' && L.lines[0] === 'Names starting with "aldolase": none', JSON.stringify(L));
  ok('a Search online button, UniProt named beside it, the text kind of the recipe', L.button === 'Search online' && L.beside === 'UniProt' && /\bm2-ui-text\b/.test(L.buttonClass), JSON.stringify(L));
  ok('nothing sent before the press', !online.length, JSON.stringify(online));
  await press();
  L = await box();
  ok('one request to UniProt, the name alone, reviewed human entries', online.length === 1 && online[0].host === 'uniprot' && online[0].q === '(protein_name:"aldolase" OR gene:"aldolase") AND organism_id:9606 AND reviewed:true', JSON.stringify(online));
  ok('"UniProt 2026_04 · online · tick the ones meant", five genes in UniProt\'s order, none ticked', L.head === 'UniProt 2026_04 · online · tick the ones meant' && names(L) === 'ALDOB,ALDOC,DERA,ALDOA,HOGA1' && L.ticks === 5 && L.ticked === 0 && L.write && !L.button, JSON.stringify(L));
  ok('a row: the gene, its accession as a link, UniProt\'s name and how it matched', L.rows[0].link === 'UniProt P05062' && L.rows[0].note === 'Fructose-bisphosphate aldolase B · partial', JSON.stringify(L.rows[0]));
  for (var g of ['ALDOA', 'ALDOB', 'ALDOC']) await page.check('.m2-ed-pfr:has(.m2-ed-pfn:text-is("' + g + '")) input');
  await page.click('.m2-ed-pfgo'); await settle(page, 1500);
  var t1 = await now();
  ok('three ticked: under hasVersion', has(t1, A.aldolase, ['hasVersion uniprot:P04075', 'hasVersion uniprot:P05062', 'hasVersion uniprot:P09972']) && !ids(t1, A.aldolase).some(function (k) { return /^is /.test(k); }), JSON.stringify(ids(t1, A.aldolase)));
  ok('the notes line names the database, its release and the day', /Searched online: [^<\n]*hgnc.symbol:ALDOA hgnc:414 uniprot:P04075/.test(t1) && t1.indexOf('(UniProt 2026_04, searched online ' + today + ')') >= 0 && !/Annotated automatically/.test(t1), (t1.match(/Searched online:[^<\n]*/) || [''])[0]);
  await undo();
  ok('one undo step gives the file back byte for byte', (await now()) === t0);

  // a chemical
  online.length = 0;
  await pick(A['glucose 6P']); await find('');
  L = await box();
  ok('glucose 6P: not in the tables, ChEBI named beside the button', L.head === 'Not in the site\'s tables' && L.button === 'Search online' && L.beside === 'ChEBI', JSON.stringify(L));
  await press();
  L = await box();
  ok('ChEBI asked "glucose 6-phosphate" (the name as Find reads it), once', online.length === 1 && online[0].host === 'chebi' && online[0].q === 'glucose 6-phosphate', JSON.stringify(online));
  ok('"ChEBI 2026-12-30 · online · searched "glucose 6-phosphate" · ranked guess, tick the one meant", five rows, none ticked', L.head === 'ChEBI 2026-12-30 · online · searched "glucose 6-phosphate" · ranked guess, tick the one meant' && L.rows.length === 5 && L.ticks === 5 && !L.ticked && L.rows[0].name === 'alpha-D-glucose 6-phosphate' && L.rows[0].note === '1st', JSON.stringify(L));
  ok('a charged form folded into its neutral entry', L.rows[4].link === 'ChEBI 15954' && L.rows[4].note === '5th, its neutral entry' && L.rows.every(function (r) { return !/58225|58247/.test(r.link); }), JSON.stringify(L.rows));
  await only('.m2-ed-prefs .m2-ed-pfl', ['alpha-D-glucose 6-phosphate']);
  t1 = await now();
  ok('ticked and Add writes CHEBI:17665 with its notes line', has(t1, A['glucose 6P'], ['is chebi:CHEBI:17665']) && t1.indexOf('Searched online: chebi:CHEBI:17665 (ChEBI 2026-12-30, searched online ' + today + ')') >= 0, JSON.stringify(ids(t1, A['glucose 6P'])) + ' ' + (t1.match(/Searched online:[^<\n]*/) || [''])[0]);
  await find(''); await press();
  L = await page.evaluate(function () { return Array.prototype.map.call(document.querySelectorAll('.m2-ed-prefs .m2-ed-pfl .m2-ed-pfr'), function (r) { return r.classList.contains('m2-ed-pfcur'); }); });
  ok('Search online again on it: the entry it holds marked current', L[0] === true && L.slice(1).every(function (c) { return !c; }), JSON.stringify(L));
  await page.click('.m2-ed-prefs .m2-ed-pfgo'); await settle(page, 1500);
  ok('the entry it holds comes ticked; Add as it is writes nothing', (await now()) === t1);
  await undo();
  ok('undone byte for byte', (await now()) === t0);

  // nothing found
  online.length = 0;
  await pick(A['1,3 BPG']); await find(''); await press();
  L = await box();
  ok('1,3 BPG: "Nothing found in ChEBI. Edit the name in the box and press again.", the button there to press again', L.head === 'ChEBI · online' && L.lines.indexOf('Nothing found in ChEBI. Edit the name in the box and press again.') >= 0 && !L.rows.length && L.button === 'Search online', JSON.stringify(L) + ' ' + JSON.stringify(online));
  ok('the box still open after the press, for the name to edit', !(await page.$eval('.m2-ed-padd', function (r) { return r.hidden; })));
  online.length = 0;
  await page.fill('.m2-ed-pin', '1,3-bisphosphoglycerate'); await press();
  ok('edited and pressed again: the edited name sent', online.length === 1 && online[0].q === '1,3-bisphosphoglycerate', JSON.stringify(online));

  // no connection, then a request refused
  await pick(A.aldolase); await find('');
  await ctx.setOffline(true);
  online.length = 0;
  await press();
  L = await box();
  ok('offline: the button says "Search online: no connection", nothing sent', L.button === 'Search online: no connection' && !online.length, JSON.stringify(L));
  await ctx.setOffline(false);
  refuse = true;
  await press();
  L = await box();
  ok('a request refused: "Search online: not reached"', L.button === 'Search online: not reached', JSON.stringify(L));
  refuse = false;
  await press();
  L = await box();
  ok('pressed again once reached: the answers', names(L) === 'ALDOB,ALDOC,DERA,ALDOA,HOGA1', JSON.stringify(L));

  // the box corrected after Find, then pressed: the box's name sent, not the one Find had
  await pick(A.aldolase); await find('');
  online.length = 0;
  await page.fill('.m2-ed-pin', 'hexokinase');
  await press();
  ok('the box corrected after Find: "hexokinase" sent', online.length === 1 && /"hexokinase"/.test(online[0].q) && !/aldolase/.test(online[0].q), JSON.stringify(online));

  // SBGN-ML: the line written on a glyph
  await OM.byFile(page, base, path.join(T, 'find-test.sbgn'));
  await edit();
  var s0 = await now(), gl = function (t, id) { var m = new RegExp('<glyph[^>]*\\bid="' + id + '"[\\s\\S]*?(?=<glyph[^>]*\\bid="|</map>)').exec(t); return m ? m[0] : ''; };
  await pick('f4'); await find('aldolase'); await press();
  await page.check('.m2-ed-pfr:has(.m2-ed-pfn:text-is("ALDOA")) input'); await page.click('.m2-ed-pfgo'); await settle(page, 1500);
  var s1 = await now();
  ok('SBGN-ML: one ticked written as that protein, the notes line with it', /P04075/.test(gl(s1, 'f4')) && /Searched online: uniprot:P04075 [^<]*\(UniProt 2026_04, searched online /.test(gl(s1, 'f4')), gl(s1, 'f4').slice(0, 1500));
  await undo();
  ok('undone byte for byte', (await now()) === s0);

  var host = new URL(base).host, other = reqs.filter(function (q) { return !/^(data|blob):/.test(q.url) && [host, 'rest.uniprot.org', 'www.ebi.ac.uk'].indexOf(new URL(q.url).host) < 0; });
  ok('no other host asked than the site, UniProt and ChEBI', !other.length, JSON.stringify(other.map(function (q) { return q.url; }).slice(0, 8)));
  ok('no request carries the map\'s text beyond the name pressed', !reqs.some(function (q) { return /find_online|cytosol|Sar1|find-test/.test(decodeURIComponent(q.url) + q.body) && !/\/annotation\//.test(q.url); }), JSON.stringify(reqs.filter(function (q) { return /find_online|cytosol|Sar1/.test(decodeURIComponent(q.url) + q.body); }).map(function (q) { return q.url; })));
  ok('no script error', !errs.length, errs.join(' | '));
  await b.close();
  console.log(bad ? bad + ' WRONG' : 'all ok');
  process.exit(bad ? 1 : 0);
})().catch(function (e) { console.log('WRONG ' + (e && e.stack || e)); process.exit(1); });
