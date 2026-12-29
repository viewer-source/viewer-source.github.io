// A map's name goes with its file (own.js nameIn, nameOut, named; atlas-app.html mapDownloads, keepDl): a map named in the
// editor and downloaded keeps that name in the file, so the file added again is listed by it, not by its file's name.
//   1. New SBGN-ML map, renamed PFKFB2 in heart, Download SBGN-ML from the list's right-click: the file holds the name
//      in the map's drawing extension; the file added again (Add map from file) is listed as PFKFB2 in heart (with (1) where the
//      name is taken in that folder).
//   2. The same for a New CellDesigner map: the name in the SBML model's name.
//   3. A Newt file with its own mapName: listed by it; Newt's name of a map not named (Pathway #sbgn-network-container-0)
//      is not taken, the file's name is.
//   4. A map not renamed: its file downloaded as it is kept (no name written).
//   5. The SBGN-ML writer keeps the name: a glyph moved and a map's choice set (sbgn_edit write, setChoice).
//   No script error.
//   node tests/map-name-file.js [base address] [--local]   (--local: the working tree's editor and atlas-app.html)
var settle = require('./lib/settle.js');   // waits for the page's pending work, the fixed time its limit
require('./lib/side-left.js');   // written for the Edit window in the list's place (Left)
require('./lib/show-hidden.js');   // the group Tests, left out of the demo's list, shown again for the test
var mapAddr = require('./lib/map-id.js'), menuRead = require('./lib/menu-read.js');
var { chromium } = require('playwright'), fs = require('fs'), path = require('path'), cp = require('child_process');
var base = process.argv[2] && process.argv[2][0] !== '-' ? process.argv[2] : 'https://viewer-source.github.io/';
var local = process.argv.indexOf('--local') > 0, here = path.join(__dirname, '..');
function pageHunks() {   // the working tree's changes to atlas-app.html, put into the live page
  var d = cp.execFileSync('git', ['diff', '-U2', process.env.REV || 'HEAD', '--', '_includes/atlas-app.html'], { cwd: here, maxBuffer: 1 << 26 }).toString();
  return d.split(/\n(?=@@ )/).slice(1).map(function (h) {
    var o = [], n = [];
    h.split('\n').slice(1).forEach(function (l) { if (l[0] === ' ') { o.push(l.slice(1)); n.push(l.slice(1)); } else if (l[0] === '-') o.push(l.slice(1)); else if (l[0] === '+') n.push(l.slice(1)); });
    return [o.join('\n'), n.join('\n')];
  });
}
(async function () {
  var se = require(path.join(here, 'renderers/converter/sbgn_edit.js')), sr = require(path.join(here, 'renderers/converter/sbgnml_read.js')), DP = require('@xmldom/xmldom').DOMParser, opt = { DOMParser: DP };
  var NAMED = '<?xml version="1.0" encoding="UTF-8"?>\n<sbgn xmlns="http://sbgn.org/libsbgn/0.3">\n  <map id="m" language="process description">\n    <extension><drawing xmlns="https://viewer-source.github.io/ns/drawing" name="PFKFB2 in heart"/></extension>\n    <glyph id="g1" class="macromolecule"><label text="PFKFB2"/><bbox x="100" y="100" w="120" h="60"/></glyph>\n  </map>\n</sbgn>\n';
  var g0 = sr.graphml(NAMED, opt).text, gm = g0.replace(/(<y:Geometry [^>]*\sx=")([\d.]+)/, function (a, p, x) { return p + (+x + 40); }), w5 = se.write(NAMED, gm, opt), c5 = se.setChoice(w5, 'clones', 'on', opt);
  console.log((w5 !== NAMED && / name="PFKFB2 in heart"/.test(w5) ? 'ok    ' : 'WRONG ') + '5. a glyph moved: the name kept'); if (!(w5 !== NAMED && / name="PFKFB2 in heart"/.test(w5))) process.exitCode = 1;
  console.log((/<drawing [^>]*name="PFKFB2 in heart"[^>]*clones="on"|<drawing [^>]*clones="on"[^>]*name="PFKFB2 in heart"/.test(c5) ? 'ok    ' : 'WRONG ') + '5. a choice set: the name kept beside it'); if (!/clones="on"/.test(c5) || !/name="PFKFB2 in heart"/.test(c5)) process.exitCode = 1;
  var b = await chromium.launch(), ctx = await b.newContext({ viewport: { width: 1400, height: 900 }, acceptDownloads: true }), page = await ctx.newPage(), errs = [], bad = 0;
  var ok = function (what, v, more) { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + what + (more && !v ? '  ' + more : '')); };
  page.on('pageerror', function (e) { errs.push(e.message); });
  page.on('dialog', function (d) { d.accept().catch(function () {}); });
  if (local) {
    var ed = require('./editor-now.js')(here), hunks = pageHunks();
    await page.route('**/editor/editor.js*', function (r) { r.fulfill({ status: 200, contentType: 'application/javascript', body: ed }); });
    if (hunks.length) await page.route(function (u) { return u.origin + u.pathname === base.split('#')[0].split('?')[0].replace(/\/?$/, '/'); }, async function (r) {
      var res = await r.fetch(), t = await res.text(), miss = 0;
      hunks.forEach(function (h) { if (t.indexOf(h[0]) < 0) miss++; else t = t.replace(h[0], function () { return h[1]; }); });
      if (miss) console.log('WRONG the viewer\'s changes did not apply to the page (' + miss + ' of ' + hunks.length + ')');
      r.fulfill({ response: res, body: t, headers: Object.assign({}, res.headers(), { 'content-type': 'text/html; charset=utf-8' }) });
    });
  }
  var recs = function () { return page.evaluate(function () { return new Promise(function (res) { var q = indexedDB.open('atlas-edit-drafts'); q.onsuccess = function () { try { var g = q.result.transaction('mine').objectStore('mine').getAll(); g.onsuccess = function () { res(g.result.filter(function (r) { return !r.hidden; })); }; } catch (e) { res([]); } }; q.onerror = function () { res([]); }; }); }); };
  var list = async function () { if (!(await page.$('#m2-list .m2-map:visible'))) await page.click('.m2-ri[data-win="list"]'); await page.waitForSelector('#m2-list .m2-map', { state: 'visible', timeout: 30000 }); };
  var menu = async function (sel, item) { await list(); await page.click(sel, { button: 'right' }); await settle(page, 300); await page.click('.m2-cx button:text-is("' + item + '")'); await settle(page, 2000); };
  var newer = async function (seen) { return (await recs()).filter(function (r) { return seen.indexOf(r.id) < 0; }); };
  var add = async function (name, text) {
    var seen = (await recs()).map(function (r) { return r.id; });
    await list();
    await page.setInputFiles('input[type=file][accept*=".sbgn"]', { name: name, mimeType: '', buffer: Buffer.from(text) });
    for (var i = 0; i < 60 && !(await newer(seen)).length; i++) await settle(page, 250);
    await settle(page, 1500);
    return (await newer(seen))[0] || null;
  };
  var download = async function (id, item) {
    await list(); await page.click('#m2-list .m2-map[data-key~="' + id + '"]', { button: 'right' }); await settle(page, 300);
    var w = page.waitForEvent('download', { timeout: 20000 }).catch(function () { return null; });
    await menuRead.click(page, item);
    var d = await w, p = d && await d.path().catch(function () { return null; });
    return p ? { name: d.suggestedFilename(), text: fs.readFileSync(p, 'utf8') } : null;
  };
  var made = async function (item, name) {   // a new map of the list's menu, renamed
    var seen = (await recs()).map(function (r) { return r.id; });
    await menu('#m2-list .m2-group:not(.m2-link-group) >> nth=0', item); await settle(page, 1500);
    var r = (await newer(seen))[0];
    await menu('#m2-list .m2-map[data-key~="' + r.id + '"]', 'Rename map');
    await page.fill('#m2-list input.m2-map-edit', name); await page.keyboard.press('Enter'); await settle(page, 1200);
    return r;
  };
  await page.goto(await mapAddr.url(base + '#test-glycolysis-graphml'), { waitUntil: 'load' }); await page.waitForSelector('.m2-ri[data-win="edit"]', { state: 'attached', timeout: 30000 }); await settle(page, 2000);
  // 1. SBGN-ML
  var r1 = await made('New SBGN-ML map', 'PFKFB2 in heart'), f1 = await download(r1.id, 'Download SBGN-ML');
  ok('1. Download SBGN-ML gives the file', !!f1, f1 && f1.name);
  ok('1. the name in the map\'s drawing extension', f1 && /<extension>\s*<drawing xmlns="https:\/\/viewer-source\.github\.io\/ns\/drawing"[^>]* name="PFKFB2 in heart"/.test(f1.text), f1 && f1.text);
  var a1 = f1 && await add(f1.name, f1.text);
  ok('1. added again: listed by its name', a1 && /^PFKFB2 in heart( \(1\))?$/.test(a1.title), JSON.stringify(a1 && [a1.title, a1.file]));
  // 2. CellDesigner
  var r2 = await made('New CellDesigner map', 'PFKFB2 in heart, CellDesigner'), f2 = await download(r2.id, 'Download CellDesigner XML');
  ok('2. the name in the model\'s name', f2 && /<model\b[^>]* name="PFKFB2 in heart, CellDesigner"/.test(f2.text), f2 && f2.text.slice(0, 600));
  var a2 = f2 && await add(f2.name, f2.text);
  ok('2. added again: listed by its name', a2 && /^PFKFB2 in heart, CellDesigner( \(1\))?$/.test(a2.title), JSON.stringify(a2 && [a2.title, a2.file]));
  // 3. Newt
  var newt = function (n) { return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<sbgn xmlns="http://sbgn.org/libsbgn/0.3">\n  <map id="m" language="process description">\n    <extension>\n      <nwt:mapProperties xmlns:nwt="http://newteditor.org/">\n        <mapName>' + n + '</mapName>\n        <mapDescription/>\n      </nwt:mapProperties>\n    </extension>\n    <glyph id="g1" class="macromolecule"><label text="A"/><bbox x="100" y="100" w="120" h="60"/></glyph>\n  </map>\n</sbgn>\n'; };
  var a3 = await add('newt-named-v01.sbgn', newt('Glucose sensing'));
  ok('3. a Newt file: listed by its mapName', a3 && a3.title === 'Glucose sensing', JSON.stringify(a3 && a3.title));
  var a4 = await add('newt-unnamed-v01.sbgn', newt('Pathway #sbgn-network-container-0'));
  ok('3. Newt\'s name of a map not named: the file\'s name', a4 && a4.title === 'newt-unnamed-v01', JSON.stringify(a4 && a4.title));
  // 4. not renamed: as it is
  var f4 = a4 && await download(a4.id, 'Download SBGN-ML');
  ok('4. a map not renamed: downloaded as it came', f4 && f4.text === newt('Pathway #sbgn-network-container-0'), f4 && f4.text);
  ok('no script errors', errs.length === 0, errs.join(' | '));
  await b.close();
  console.log(bad ? bad + ' WRONG' : 'all ok');
  process.exit(bad || process.exitCode ? 1 : 0);
})().catch(function (e) { console.log('WRONG ' + (e && e.stack || e)); process.exit(1); });
