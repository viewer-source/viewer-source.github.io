// A COMBINE archive (.omex) downloaded and opened, live, as a person outside would, with no token (this browser)
// (notes/sbgn-images-plan.md, piece 2):
//   1. The upload check's archive (an SBGN-ML map, three images by its render styles, config.json, manifest.xml) opened
//      by Add map from file as glycolysis-images.omex: one group of that name, its one map, the images drawn.
//   2. The group's heading: Download as MINERVA zip and Download as COMBINE archive. The archive: glycolysis-images.omex,
//      read by libcombine (every entry, the master), the map as it came, its images, config.json, manifest.xml and
//      .minervaignore naming it; nothing said.
//   3. Download as MINERVA zip: the same files, byte for byte, the ending .zip (no SVG in this archive).
//   4. The archive downloaded opened again: a second group, glycolysis-images 2, with its map and images.
//   5. A map's own right-click in the list: both downloads after its own items.
//   6. An SBGN-ML demo map given an SVG image by Properties' Upload: its COMBINE archive holds the image as a PNG made at
//      pack, under the name the map gives it (glyphs/<name>.png), and the SVG itself beside it, both in the manifest;
//      its MINERVA zip the PNG alone.
//   node tests/combine-live.js <clone of the data repository> [base address] [--local]
// --local: the editor and the viewer of the working tree routed into the live page.
var mapAddr = require('./lib/map-id.js');
var idle = require('./lib/settle.js');   // waits for the page's pending work, the fixed time its limit
require('./lib/side-left.js');
require('./lib/show-hidden.js');   // the group Tests, left out of the demo's list, shown again for the test
var { chromium } = require('playwright'), fs = require('fs'), path = require('path'), cp = require('child_process'), os = require('os'), clip = require('./lib/clip.js'), MSG = require('./lib/messages.js');
var data = process.argv[2], base = process.argv[3] && process.argv[3][0] !== '-' ? process.argv[3] : 'https://viewer-source.github.io/';
var local = process.argv.indexOf('--local') > 0, here = path.join(__dirname, '..'), bad = 0, tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'omexlive-'));
var t0 = Date.now(), ok = function (what, v, more) { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + what + (more && !v ? '  ' + more : '') + '  (' + Math.round((Date.now() - t0) / 1000) + ' s)'); };
function viewerHunks() {
  var d = cp.execFileSync('git', ['diff', '-U2', process.env.REV || 'HEAD', '--', '_includes/atlas-app.html'], { cwd: here, maxBuffer: 1 << 26 }).toString();
  return d.split(/\n(?=@@ )/).slice(1).map(function (h) {
    var o = [], n = [];
    h.split('\n').slice(1).forEach(function (l) { if (l[0] === ' ') { o.push(l.slice(1)); n.push(l.slice(1)); } else if (l[0] === '-') o.push(l.slice(1)); else if (l[0] === '+') n.push(l.slice(1)); });
    return [o.join('\n'), n.join('\n')];
  });
}
function names(file) { return cp.spawnSync('python3', ['-I', '-c', 'import sys,zipfile; print("|".join(zipfile.ZipFile(sys.argv[1]).namelist()))', file], { encoding: 'utf8' }).stdout.trim().split('|'); }
function member(file, n) { return cp.spawnSync('python3', ['-I', '-c', 'import sys,zipfile; sys.stdout.buffer.write(zipfile.ZipFile(sys.argv[1]).read(sys.argv[2]))', file, n], { maxBuffer: 1 << 28 }).stdout; }
var SVG = '<svg xmlns="http://www.w3.org/2000/svg" width="90" height="30" viewBox="0 0 90 30"><rect width="90" height="30" fill="#2e7d32"/></svg>';
(async function () {
  var D = path.join(data, 'test-maps', 'minerva', 'images-archive-2026-12-18', 'D-combine-render.zip'), DB = fs.readFileSync(D), MAP0 = member(D, 'glycolysis-images.xml').toString('utf8');
  var b = await chromium.launch(), ctx = await b.newContext({ viewport: { width: 1400, height: 900 }, acceptDownloads: true }), page = await ctx.newPage(), errs = [], said = [];
  page.on('pageerror', function (e) { errs.push(e.message); });
  page.on('dialog', function (d) { said.push(d.message()); d.accept().catch(function () {}); });
  var heard = 0, mark = async function () { said = []; heard = (await MSG.list(page)).length; };
  var hear = async function () { var l = await MSG.list(page); if (l.length < heard) heard = 0; said = said.concat(l.slice(heard).map(function (m) { return m.text; })); heard = l.length; };
  if (local) {
    var ed = require('./editor-now.js')(here), hunks = viewerHunks();
    await page.route(/\/editor\/editor\.js/, function (r) { r.fulfill({ contentType: 'application/javascript', body: ed }); });
    await page.route(function (u) { return u.href.split('#')[0] === base.split('#')[0]; }, async function (r) {
      var res = await r.fetch(), t = await res.text();
      hunks.forEach(function (h) { if (t.indexOf(h[0]) >= 0) t = t.replace(h[0], function () { return h[1]; }); });
      r.fulfill({ response: res, body: t, headers: Object.assign({}, res.headers(), { 'content-type': 'text/html; charset=utf-8' }) });
    });
  }
  var ready = async function () {
    await page.waitForSelector('.m2-ri[data-win="edit"]', { state: 'attached', timeout: 30000 }); await idle(page, 3000);
    if (!(await page.$('#m2-list .m2-map:visible'))) await page.click('.m2-ri[data-win="list"]');
    await page.waitForSelector('#m2-list .m2-map', { state: 'visible', timeout: 30000 });
  };
  var groupMaps = function (g) { return page.evaluate(function (g) { return Array.prototype.filter.call(document.querySelectorAll('#m2-list .m2-map:not(.m2-binned)'), function (x) { return x.dataset.group === g; }).map(function (x) { return x.querySelector('.m2-name').textContent; }); }, g); };
  var settle = async function (until, ms) { var s = Date.now(); while (Date.now() - s < (ms || 120000)) { if (await until()) return true; await idle(page, 1000); } return false; };
  var menuItems = function () { return page.$$eval('.m2-cx button', function (l) { return l.map(function (x) { return x.textContent; }); }); };
  var download = async function (sel, item) {
    await page.click(sel, { button: 'right' }); await idle(page, 400);
    var items = await menuItems(), dl = page.waitForEvent('download', { timeout: 120000 }).catch(function () { return null; });
    if (items.indexOf(item) < 0) { await page.keyboard.press('Escape'); return { file: null, items: items }; }
    await page.click('.m2-cx button:text-is("' + item + '")');
    var d = await dl; if (!d) return { file: null, items: items };
    var f = path.join(tmp, d.suggestedFilename()); await d.saveAs(f); return { file: f, name: d.suggestedFilename(), items: items };
  };
  var addFile = async function (name, buf) {
    await clip.menuOn(page, '');
    var ch = page.waitForEvent('filechooser'); await page.click('.m2-cx button:text-is("Add map from file")');
    await (await ch).setFiles([{ name: name, mimeType: 'application/zip', buffer: buf }]);
  };
  var imagesDrawn = function () {   // the images in the map's drawing (an <img> of its SVG in view mode)
    return page.evaluate(async function () { var i = document.getElementById('m2-img'), t = i.tagName === 'IMG' ? await (await fetch(i.src)).text() : i.innerHTML; return (t.match(/<image\b[^>]*\shref="data:image\//g) || []).length; });
  };
  await page.goto(await mapAddr.url(base + '#test-glycolysis-graphml'), { waitUntil: 'load' });
  await page.evaluate(function () { localStorage.clear(); indexedDB.deleteDatabase('atlas-edit-drafts'); });
  await page.reload({ waitUntil: 'load' }); await ready();
  // 1
  await addFile('glycolysis-images.omex', DB);
  await settle(async function () { return (await groupMaps('glycolysis-images')).length === 1; }, 180000);
  var g1 = await groupMaps('glycolysis-images');
  ok('1. the .omex opened as one group of its name, its one map', g1.join() === 'glycolysis-images', g1.join(', '));
  await page.click('#m2-list .m2-map[data-group="glycolysis-images"]'); await idle(page, 4000);
  var n1 = await imagesDrawn();
  ok('1. its three images drawn', n1 >= 3, String(n1));
  // 2
  await mark();
  var om = await download('#m2-list .m2-group[data-group="glycolysis-images"]', 'Download as COMBINE archive');
  ok('2. the group\'s heading: Download as MINERVA zip, then Download as COMBINE archive', om.items.indexOf('Download as COMBINE archive') === om.items.indexOf('Download as MINERVA zip') + 1, om.items.join(' | '));
  await hear();
  ok('2. downloaded as glycolysis-images.omex, nothing said', om.name === 'glycolysis-images.omex' && !said.length, om.name + ' ' + said.join(' | '));
  var nm = om.file ? names(om.file) : [];
  ok('2. its files: the map, three images, config.json, manifest.xml, .minervaignore', nm.join('|') === 'glycolysis-images.xml|glyphs/config-gpi.png|glyphs/config-oval.png|glyphs/notes-pfk1.png|config.json|manifest.xml|.minervaignore', nm.join(', '));
  ok('2. the map as it came, .minervaignore naming the manifest', om.file && member(om.file, 'glycolysis-images.xml').toString('utf8') === MAP0 && member(om.file, '.minervaignore').toString('utf8') === 'manifest.xml\n');
  var lc = om.file ? cp.spawnSync('python3', ['-I', path.join(__dirname, 'combine-check.py'), om.file], { encoding: 'utf8' }) : { status: 1, stdout: 'nothing' };
  ok('2. read by libcombine: every entry, the master', lc.status === 0, lc.stdout + (lc.stderr || ''));
  // 3
  var mz = await download('#m2-list .m2-group[data-group="glycolysis-images"]', 'Download as MINERVA zip');
  var same = mz.file && om.file && names(mz.file).join('|') === nm.join('|') && nm.every(function (n) { return member(mz.file, n).equals(member(om.file, n)); });
  ok('3. the MINERVA zip: the same files byte for byte, glycolysis-images.zip', same && mz.name === 'glycolysis-images.zip', mz.name);
  // 4
  await addFile('glycolysis-images.omex', fs.readFileSync(om.file));
  await settle(async function () { return (await groupMaps('glycolysis-images 2')).length === 1; }, 180000);
  ok('4. the archive downloaded opened again: glycolysis-images 2 with its map', (await groupMaps('glycolysis-images 2')).join() === 'glycolysis-images');
  await page.click('#m2-list .m2-map[data-group="glycolysis-images 2"]'); await idle(page, 4000);
  ok('4. its images drawn', (await imagesDrawn()) >= 3);
  // 5
  await page.click('#m2-list .m2-map[data-group="glycolysis-images"]', { button: 'right' }); await idle(page, 400);
  var mi = await menuItems(); await page.keyboard.press('Escape');
  ok('5. a map\'s right-click: Download as MINERVA zip, then Download as COMBINE archive', mi.indexOf('Download as COMBINE archive') === mi.indexOf('Download as MINERVA zip') + 1 && mi.indexOf('Download as MINERVA zip') > 0, mi.join(' | '));
  // 6
  await page.goto(await mapAddr.url(base + '#test-srebp-sbgn'), { waitUntil: 'load' }); await ready();
  if (!(await page.$('#m2-editwin button[data-make="macromolecule"]:visible'))) await page.click('.m2-ri[data-win="edit"]');
  await page.waitForSelector('#m2-editwin button[data-make="macromolecule"]', { state: 'visible', timeout: 60000 }); await idle(page, 2500);
  var r = await page.$eval('#m2-img [data-n="n2__n2"]', function (g) { var x = g.getBoundingClientRect(); return [x.left, x.top]; });
  await page.mouse.click(r[0] + 6, r[1] + 6); await idle(page, 600);
  var ch = page.waitForEvent('filechooser'); await page.click('#m2-ed-pic'); await (await ch).setFiles({ name: 'green box.svg', mimeType: 'image/svg+xml', buffer: Buffer.from(SVG) });
  await idle(page, 3000);
  var svgNamed = await page.evaluate(function () { var m = /href="(glyphs\/green-box[^"]*)"/.exec(window.m2EditNow().text); return m ? m[1] : null; });
  ok('6. the SVG put on, the map naming it as PNG', svgNamed === 'glyphs/green-box.png', svgNamed);
  await page.keyboard.press('Escape');
  if (!(await page.$('#m2-list .m2-map[data-key~="test-srebp-sbgn"]:visible'))) { await page.click('.m2-ri[data-win="list"]'); await idle(page, 800); }   // the list back in the Edit window's place
  await page.$eval('#m2-list .m2-map[data-key~="test-srebp-sbgn"]', function (x) { x.scrollIntoView({ block: 'center' }); });
  var sv = await download('#m2-list .m2-map[data-key~="test-srebp-sbgn"]', 'Download as COMBINE archive');
  var pngB = sv.file && names(sv.file).indexOf('glyphs/green-box.png') >= 0 ? member(sv.file, 'glyphs/green-box.png') : null;
  ok('6. its archive holds glyphs/green-box.png, a PNG made at pack', !!pngB && pngB[0] === 0x89 && pngB[1] === 0x50 && pngB[2] === 0x4e, sv.file ? names(sv.file).join(', ') : sv.items.join(' | '));
  var svgB = sv.file && names(sv.file).indexOf('glyphs/green-box.svg') >= 0 ? member(sv.file, 'glyphs/green-box.svg').toString('utf8') : null;
  ok('6. the archive keeps the SVG itself beside it, the master, byte for byte', svgB === SVG, sv.file ? names(sv.file).join(', ') : '');
  ok('6. the manifest lists both', sv.file && /glyphs\/green-box\.svg" format="[^"]*image\/svg\+xml"/.test(member(sv.file, 'manifest.xml').toString()) && /glyphs\/green-box\.png" format="[^"]*image\/png"/.test(member(sv.file, 'manifest.xml').toString()));
  var lc6 = sv.file ? cp.spawnSync('python3', ['-I', path.join(__dirname, 'combine-check.py'), sv.file], { encoding: 'utf8' }) : { status: 1 };
  ok('6. read by libcombine', lc6.status === 0, (lc6.stdout || '') + (lc6.stderr || ''));
  var sz = await download('#m2-list .m2-map[data-key~="test-srebp-sbgn"]', 'Download as MINERVA zip');
  ok('6. its MINERVA zip: the PNG, no SVG (MINERVA refuses a zip holding one)', sz.file && names(sz.file).indexOf('glyphs/green-box.png') >= 0 && !names(sz.file).some(function (n) { return /\.svg$/i.test(n); }), sz.file ? names(sz.file).join(', ') : sz.items.join(' | '));
  ok('6. no error on the page', !errs.length, errs.join(' | '));
  await b.close();
  console.log(bad ? bad + ' WRONG' : 'all ok');
  process.exit(bad ? 1 : 0);
})().catch(function (e) { console.log('WRONG ' + (e && e.stack || e)); process.exit(1); });
