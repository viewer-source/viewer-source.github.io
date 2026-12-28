// Download as MINERVA zip names the complexes MINERVA cannot export (notation matrix finding 53, MINERVA's issue M5),
// live, as a person outside would, with no token: the probe's complex multimer with N:2 (aux-cxm.sbgn) added by Add map
// from file, its row's Download as MINERVA zip: the zip downloaded, the message naming C, the file as it came; a plain
// complex (aux-cx-plain.sbgn): nothing said about complexes.
//   node tests/minerva-complexes-live.js <clone of the data repository> [base address] [--local]
// --local: the editor of the working tree routed into the live page.
var mapAddr = require('./lib/map-id.js');
var settle = require('./lib/settle.js');   // waits for the page's pending work, the fixed time its limit
require('./lib/side-left.js');
var { chromium } = require('playwright'), fs = require('fs'), path = require('path'), os = require('os'), clip = require('./lib/clip.js'), MSG = require('./lib/messages.js');
var data = process.argv[2], base = process.argv[3] && process.argv[3][0] !== '-' ? process.argv[3] : 'https://viewer-source.github.io/';
var local = process.argv.indexOf('--local') > 0, here = path.join(__dirname, '..'), bad = 0, tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'mcx-'));
var P = path.join(data, 'test-maps', 'minerva', 'aux-units-2026-12-18', 'probes');
var ok = function (what, v, more) { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + what + (more && !v ? '  ' + more : '')); };
(async function () {
  var b = await chromium.launch(), ctx = await b.newContext({ viewport: { width: 1400, height: 900 }, acceptDownloads: true }), page = await ctx.newPage(), errs = [], said = [];
  page.on('pageerror', function (e) { errs.push(e.message); });
  page.on('dialog', function (d) { said.push(d.message()); d.accept().catch(function () {}); });
  if (local) { var ed = require('./editor-now.js')(here); await page.route(/\/editor\/editor\.js/, function (r) { r.fulfill({ contentType: 'application/javascript', body: ed }); }); }
  var heard = 0, mark = async function () { said = []; heard = (await MSG.list(page)).length; };
  var hear = async function () { var l = await MSG.list(page); if (l.length < heard) heard = 0; said = said.concat(l.slice(heard).map(function (m) { return m.text; })); heard = l.length; };
  await page.goto(await mapAddr.url(base + '#test-glycolysis-graphml'), { waitUntil: 'load' });
  await page.evaluate(function () { localStorage.clear(); indexedDB.deleteDatabase('atlas-edit-drafts'); });
  await page.reload({ waitUntil: 'load' });
  await page.waitForSelector('.m2-ri[data-win="edit"]', { state: 'attached', timeout: 30000 }); await settle(page, 3000);
  if (!(await page.$('#m2-list .m2-map:visible'))) await page.click('.m2-ri[data-win="list"]');
  var row = function (n) { return page.evaluate(function (n) { var r = Array.prototype.filter.call(document.querySelectorAll('#m2-list .m2-map:not(.m2-binned)'), function (x) { return x.textContent.trim().indexOf(n) === 0; })[0]; return r ? r.dataset.stem : null; }, n); };
  var add = async function (f) {
    await clip.menuOn(page, '');
    var ch = page.waitForEvent('filechooser'); await page.click('.m2-cx button:text-is("Add map from file")');
    await (await ch).setFiles([{ name: f, mimeType: 'application/xml', buffer: fs.readFileSync(path.join(P, f)) }]);
    var n = f.replace(/\.sbgn$/, '');
    for (var s = 0; s < 60 && !(await row(n)); s++) await settle(page, 1000);
    return row(n);
  };
  var download = async function (id) {
    await mark();
    await page.click('#m2-list .m2-map[data-key~="' + id + '"]', { button: 'right' }); await settle(page, 400);
    var dl = page.waitForEvent('download', { timeout: 120000 }).catch(function () { return null; });
    await require('./lib/menu-read.js').click(page, 'Download as MINERVA zip');
    var d = await dl, f = d ? path.join(tmp, d.suggestedFilename()) : null; if (d) await d.saveAs(f);
    await settle(page, 1500); await hear();
    return { file: f, said: said.join(' | ') };
  };
  var cx = await add('aux-cxm.sbgn');
  ok('the complex multimer\'s map added by Add map from file', !!cx, JSON.stringify(await page.$$eval('#m2-list .m2-map', function (l) { return l.slice(-4).map(function (x) { return [x.dataset.stem, x.textContent.trim(), x.dataset.group]; }); })) + ' ' + said.join('|'));
  var r = cx ? await download(cx) : { said: '' };
  ok('its MINERVA zip downloaded', !!r.file);
  ok('the message names C and says MINERVA\'s downloads fail', /every download of the map and its image fail/.test(r.said) && /: C\./.test(r.said), r.said);
  var pl = await add('aux-cx-plain.sbgn');
  var r2 = pl ? await download(pl) : { said: 'not added' };
  ok('a plain complex: its zip downloaded, nothing said about complexes', !!r2.file && !/complex carries/.test(r2.said), r2.said);
  ok('no script error', !errs.length, errs.join(' | '));
  await b.close();
  console.log(bad ? bad + ' wrong' : 'all ok');
  process.exit(bad ? 1 : 0);
})();
