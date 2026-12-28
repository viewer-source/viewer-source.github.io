// two reactions of one id on the site, as a person outside brings such a file (VMH's nucleus map has one): the made map
// tests/cd-cases/two-reactions-one-id.xml added by Add map from file, opened in the Edit window, everything selected
// (Cmd+A) and moved by an arrow key; then:
//   1. the move changed the file the editor keeps, and both reactions are in it as they were (their bends are relative
//      to their ends, so a move of everything leaves them as written): neither took the other's bend;
//   2. Download CellDesigner XML on the map's row gives that file, byte for byte, and it reads as XML;
//   3. the downloaded file read again (cd_edit's GraphML): each reaction's lines under its own key;
//   4. no script error on the page.
//   node tests/cd-dup-ids-live.js [base address] [--local]   (default https://viewer-source.github.io/)
// --local: the editor and the renderers of the working tree routed into the live page.
var fs = require('fs'), path = require('path'), os = require('os');
var { chromium } = require('playwright');
var OM = require('./lib/open-map.js'), settle = require('./lib/settle.js'), menuRead = require('./lib/menu-read.js');
var here = path.join(__dirname, '..'), ed = require(path.join(here, 'renderers/converter/cd_edit.js'));
var DP = require('@xmldom/xmldom').DOMParser;
var args = process.argv.slice(2), pos = args.filter(function (a) { return !a.startsWith('--'); });
var base = pos[0] || 'https://viewer-source.github.io/', local = args.indexOf('--local') >= 0;
var file = path.join(__dirname, 'cd-cases/two-reactions-one-id.xml'), T0f = fs.readFileSync(file, 'utf8');
var mod = process.platform === 'darwin' ? 'Meta' : 'Control';
function rxs(s) { var out = [], i = 0, o; while ((o = s.indexOf('<reaction ', i)) >= 0) { var e = s.indexOf('</reaction>', o) + 11; out.push(s.slice(o, e)); i = e; } return out; }

(async function () {
  var bad = 0, ok = function (what, v, more) { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + what + (more && !v ? '  ' + String(more).slice(0, 400) : '')); };
  process.exitCode = 1;
  var b = await chromium.launch(), ctx = await b.newContext({ viewport: { width: 1400, height: 900 }, acceptDownloads: true }), page = await ctx.newPage(), errs = [];
  page.on('pageerror', function (e) { errs.push(e.message || String(e)); });
  page.on('dialog', function (d) { d.accept().catch(function () {}); });
  if (local) {
    var edj = require('./editor-now.js')(here);
    await page.route(/\/editor\/editor\.js/, function (r) { r.fulfill({ contentType: 'application/javascript', body: edj }); });
    await page.route(/\/renderers\/(converter|yrender)\/[a-z_]+\.js/, function (r) {
      var u = new URL(r.request().url()).pathname.split('/'), f = u.pop(), d = u.pop();
      r.fulfill({ contentType: 'application/javascript', body: fs.readFileSync(path.join(here, 'renderers', d, f), 'utf8') });
    });
  }
  await page.goto(base, { waitUntil: 'load' });
  await page.evaluate(function () { localStorage.clear(); localStorage.setItem('atlas-edit-level', 'full'); localStorage.setItem('atlas-edit-grid', JSON.stringify({ shown: false, snap: false, step: 10 })); indexedDB.deleteDatabase('atlas-edit-drafts'); });
  var s = await OM.byFile(page, base, file);
  await settle(page, 2000);
  await page.click('.m2-ri[data-win="edit"]');
  await page.waitForFunction(function (id) { var n = window.m2EditNow && window.m2EditNow(); return !!(n && n.id === id && n.text); }, s.id, { timeout: 90000 });
  await page.waitForSelector('#m2-img [data-n]', { state: 'attached', timeout: 60000 });
  await settle(page, 2000);
  var now = function () { return page.evaluate(function () { return window.m2EditNow().text; }); };
  var T0 = await now(), R0 = rxs(T0);
  ok('the map opened with its two reactions of one id', R0.length === 2 && R0[0].indexOf('id="re_d"') > 0 && R0[1].indexOf('id="re_d"') > 0);
  await page.mouse.click(1300, 860); await page.focus('#m2-view'); await page.keyboard.press(mod + '+a'); await settle(page, 800);
  await page.keyboard.press('ArrowRight'); await settle(page, 2500);
  var T1 = await now(), R1 = rxs(T1);
  ok('1. the move changed the file the editor keeps', T1 !== T0);
  ok('1. both reactions as they were: neither took the other\'s bend', R1.length === 2 && R1[0] === R0[0] && R1[1] === R0[1], R1.join('\n----\n'));
  await page.click('.m2-ri[data-win="list"]'); await settle(page, 1500);
  await page.click('#m2-list .m2-item[data-key~="' + s.id + '"]', { button: 'right' }); await settle(page, 400);
  var item = (await menuRead.items(page)).indexOf('Download CellDesigner XML') >= 0;   // in the Download submenu
  var dl = page.waitForEvent('download', { timeout: 10000 }).catch(function () { return null; });
  if (item) await menuRead.click(page, 'Download CellDesigner XML');
  var got = await dl, text = null, tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'cd-dup-'));
  if (got) { var p = path.join(tmp, 'download.xml'); await got.saveAs(p); text = fs.readFileSync(p, 'utf8'); }
  ok('2. Download CellDesigner XML gives that file, byte for byte', text === T1, item ? (got ? 'differs' : 'no download') : 'no Download CellDesigner XML in the row\'s menu');
  var err = null; if (text) new DP({ onError: function (l, m) { if (l !== 'warning') err = m; } }).parseFromString(text, 'application/xml');
  ok('2. it reads as XML', !!text && !err, err);
  var g = text ? ed.graphml(text, null, { DOMParser: DP }) : '';
  ok('3. read again: each reaction\'s lines under its own key', /<edge id="re_d\|a"/.test(g) && /<edge id="re_d~2\|a"/.test(g));
  fs.rmSync(tmp, { recursive: true, force: true });
  ok('4. no script error', !errs.length, errs.slice(0, 3).join(' | '));
  await b.close();
  console.log(bad ? 'red: ' + bad : 'ok');
  process.exitCode = bad ? 1 : 0;
})().catch(function (e) { console.log('stopped: ' + (e.stack || e)); process.exitCode = 1; process.exit(1); });
