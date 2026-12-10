// Settings, Editing, Replace CellDesigner-only glyphs (notes/celldesigner-kinds.md, 3): ticked, editing a CellDesigner map that has a
// CellDesigner-only kind starts with Replace with SBGN glyphs as the first change, said in a note, undone by Cmd+Z;
// unticked (the default), the file's kinds stay. On the live page with this tree's editor (--local) or the page's own,
// a file added as a reader adds it (Add map from file), no token:
// 1. the row is in Settings, unticked by default;
// 2. ticked: the receptor and the ion of a made map are a protein and a simple molecule once editing has started, the note said;
// 3. Cmd+Z: the receptor and the ion back, and still back once the map is viewed and edited again;
// 4. unticked: a second map's receptor stays.
//   node tests/cd-sbgn-open.js [base address] [--local]   (npm ci in viewer/ first: it reads the maps with @xmldom/xmldom)
require('./lib/side-left.js');   // written for the Edit window in the list's place (Left)
var path = require('path'), fs = require('fs'), os = require('os'), { chromium } = require('playwright');
var args = process.argv.slice(2), local = args.indexOf('--local') >= 0; args = args.filter(function (a) { return a !== '--local'; });
var base = args[0] || 'https://viewer-source.github.io/', here = path.join(__dirname, '..'), bad = 0;
var ok = function (what, v, more) { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + what + (more ? '  ' + more : '')); };
var DP = require('@xmldom/xmldom').DOMParser; global.DOMParser = DP;
global.cdrender = require(path.join(here, 'renderers/converter/cdrender.js'));
global.cd_edit = require(path.join(here, 'renderers/converter/cd_edit.js'));
var mk = require(path.join(here, 'renderers/converter/cd_make.js'));
// a map with a receptor and an ion (the palette makes neither: a protein and a simple molecule written so)
function made() {
  var t = mk.empty({ W: 800, H: 400 }), r = mk.species(t, { cls: 'PROTEIN', name: 'EGFR', box: [60, 60] }); t = r.text;
  t = mk.species(t, { cls: 'SIMPLE_MOLECULE', name: 'Ca2+', box: [300, 60] }).text;
  t = t.replace(/(<celldesigner:protein(?=\s)[^>]*\stype=")GENERIC(")/, '$1RECEPTOR$2');
  return t.replace(/(<species(?=\s)[^>]*name="Ca2_plus_"[\s\S]*?)<celldesigner:class>SIMPLE_MOLECULE</, "$1<celldesigner:class>ION<");
}
var dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cd-sbgn-open-')), t0 = made();
if (!/type="RECEPTOR"/.test(t0) || !/<celldesigner:class>ION</.test(t0)) { console.log('the made map has no receptor or ion'); process.exit(2); }
fs.writeFileSync(path.join(dir, 'kinds-open-v01.xml'), t0);
fs.writeFileSync(path.join(dir, 'kinds-plain-v01.xml'), t0);
var kinds = function (t) { return { receptor: /type="RECEPTOR"/.test(t), ion: /<celldesigner:class>ION</.test(t) }; };
(async function () {
  var b = await chromium.launch(), ctx = await b.newContext({ viewport: { width: 1400, height: 900 } }), page = await ctx.newPage(), errs = [];
  page.setDefaultTimeout(60000);
  page.on('pageerror', function (e) { errs.push(e.message); });
  if (local) {
    var ed = require('./editor-now.js')(here);
    await page.route(/\/editor\/editor\.js/, function (r) { r.fulfill({ contentType: 'application/javascript', body: ed }); });
    await page.route(/\/renderers\/(converter|yrender|layout)\/[a-z_]+\.js/, function (r) {
      var f = path.join(here, 'renderers', /\/renderers\/(.+\.js)/.exec(new URL(r.request().url()).pathname)[1]);
      if (fs.existsSync(f)) r.fulfill({ contentType: 'application/javascript', body: fs.readFileSync(f, 'utf8') }); else r.continue();
    });
  }
  var add = async function (f) {   // added from a file, then edited (E); the text the editor works on once editing has settled
    var was = await page.evaluate(function () { return location.hash; });
    if (await page.$('.m2-editing')) { await page.click('.m2-ri[data-win="list"]'); await page.waitForTimeout(1200); }
    await page.setInputFiles('input[type=file][accept*=".sbgn"]', f);
    await page.waitForFunction(function (was) { return location.hash.indexOf('#mine') === 0 && location.hash !== was; }, was, { polling: 200 });
    await page.waitForTimeout(1500);
    await page.keyboard.press('e');
    await page.waitForFunction(function () { return document.querySelector('.m2-editing') && window.m2EditNow && window.m2EditNow(); }, null, { polling: 200 });
    await page.waitForTimeout(3000);
    return page.evaluate(function () { return { text: window.m2EditNow().text, said: window.m2Messages ? window.m2Messages.list().map(function (m) { return m.where + ': ' + m.text; }).join(' | ') : '' }; });
  };
  await page.goto(base, { waitUntil: 'load' });
  await page.evaluate(function () { localStorage.clear(); localStorage.setItem('atlas-keep-active', JSON.stringify({ ms: 0 })); });
  await page.reload({ waitUntil: 'load' });
  await page.waitForSelector('input[type=file][accept*=".sbgn"]', { state: 'attached' }); await page.waitForTimeout(2500);
  var row = await page.evaluate(function () { var e = document.getElementById('m2-set-cdsbgn'); return e ? { checked: e.checked, label: e.parentNode.textContent.trim() } : null; });
  ok('1. Settings, Editing has Replace CellDesigner-only glyphs, unticked', !!row && !row.checked && row.label.indexOf('Replace CellDesigner-only glyphs with generic ones (e.g. receptor \u2192 protein)') === 0, JSON.stringify(row));
  await page.evaluate(function () { var e = document.getElementById('m2-set-cdsbgn'); e.checked = true; e.dispatchEvent(new Event('change')); });
  ok('1. ticked, kept in the browser', await page.evaluate(function () { return localStorage.getItem('atlas-cd-sbgn-open') === 'on'; }));
  var r2 = await add(path.join(dir, 'kinds-open-v01.xml')), k2 = kinds(r2.text);
  ok('2. ticked: the receptor a protein once editing started', !k2.receptor && /type="GENERIC"/.test(r2.text));
  ok('2. ticked: the ion a simple molecule', !k2.ion);
  ok('2. said in a note', /note: Replaced CellDesigner-only glyphs with SBGN glyphs/.test(r2.said), r2.said || '(nothing)');
  await page.mouse.click(700, 600);
  await page.keyboard.press(process.platform === 'darwin' ? 'Meta+z' : 'Control+z');
  await page.waitForTimeout(2500);
  var k3 = kinds(await page.evaluate(function () { return window.m2EditNow().text; }));
  ok('3. Cmd+Z: the receptor and the ion back', k3.receptor && k3.ion, JSON.stringify(k3));
  await page.keyboard.press('e');   // view, then edit again: the replacement undone is not made a second time
  await page.waitForFunction(function () { return !document.querySelector('.m2-editing'); }, null, { polling: 200 });
  await page.waitForTimeout(1200);
  await page.keyboard.press('e');
  await page.waitForFunction(function () { return document.querySelector('.m2-editing') && window.m2EditNow && window.m2EditNow(); }, null, { polling: 200 });
  await page.waitForTimeout(3000);
  var k3b = kinds(await page.evaluate(function () { return window.m2EditNow().text; }));
  ok('3. edited again after the undo: the receptor and the ion stay', k3b.receptor && k3b.ion, JSON.stringify(k3b));
  await page.evaluate(function () { var e = document.getElementById('m2-set-cdsbgn'); e.checked = false; e.dispatchEvent(new Event('change')); });
  var r4 = await add(path.join(dir, 'kinds-plain-v01.xml')), k4 = kinds(r4.text);
  ok('4. unticked: the receptor and the ion stay', k4.receptor && k4.ion, JSON.stringify(k4));
  ok('no script errors', !errs.length, errs.join('; '));
  await b.close();
  fs.rmSync(dir, { recursive: true, force: true });
  console.log(bad ? bad + ' wrong' : 'all ok');
  process.exit(bad ? 1 : 0);
})().catch(function (e) { console.log(e); process.exit(2); });
