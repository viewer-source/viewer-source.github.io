// A multimer's count as a number in Properties (create.js ROWS mcount; cdcreate.js PF_CD, sbcreate.js sbMultiCountSet;
// book multimers-2): on a CellDesigner map a protein's Count typed 3 writes homodimer 3 and draws three shapes, as
// CellDesigner draws a homodimer (book multimers-1), the box grown 6 a copy; 2 two shapes; 1 single again; undone back
// to 2. On an SBGN-ML map a macromolecule's Count 3 makes it a multimer with one unit of information N:3, written in
// the SBGN-ML the editor would save (class macromolecule multimer) and, read as GraphML by sbgnml_read (the build's reader), as yEd's maps keep it
// (mcount 2 and the label N:3), drawn with two shapes and N:3, as SBGN draws one; 4 changes that unit, 1 makes it
// single with no N: unit; undone. Nothing is saved (no token). No script error.
//   node tests/multimer-count.js [base address] [viewer folder: its editor and renderers served in place of the page's]
var mapAddr = require('./lib/map-id.js'), OM = require('./lib/open-map.js');
var settle = require('./lib/settle.js');
require('./lib/side-left.js');
var { chromium } = require('playwright'), fs = require('fs'), path = require('path');
var base = (process.argv[2] || 'https://viewer-source.github.io/').replace(/#.*$/, ''), local = process.argv[3];
(async function () {
  var b = await chromium.launch(), page, errs = [], bad = 0;
  var fresh = async function () {   // each map on a page of its own (the Edit window not carried over)
    if (page) await page.close();
    page = await b.newPage({ viewport: { width: 1400, height: 900 } });
    page.on('pageerror', function (e) { errs.push(e.message); });
    if (!local) return;
    var ed = require('./editor-now.js')(local);
    await page.route('**/editor/editor.js*', function (r) { r.fulfill({ status: 200, contentType: 'application/javascript', body: ed }); });
    await page.route('**/renderers/layout/layout.js*', function (r) { r.fulfill({ status: 200, contentType: 'application/javascript', body: fs.readFileSync(path.join(local, 'renderers/layout/layout.js'), 'utf8') }); });
    await page.route('**/renderers/converter/*.js*', function (r) { r.fulfill({ status: 200, contentType: 'application/javascript', body: fs.readFileSync(path.join(local, 'renderers/converter', new URL(r.request().url()).pathname.split('/').pop()), 'utf8') }); });
  };
  var ok = function (what, v, more) { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + what + (more && !v ? '  ' + more : '')); };
  var now = function () { return page.evaluate(function () { return window.m2EditNow(); }); };
  var shown = function (k) { return page.$eval('.m2-ed-pnode tr[data-k="' + k + '"]', function (r) { return !r.hidden && !r.closest('[hidden]'); }).catch(function () { return false; }); };
  var type = async function (k, v) { await page.fill('#m2-ed-' + k, v); await page.press('#m2-ed-' + k, 'Enter'); await settle(page, 1500); };
  var undo = async function () { await page.keyboard.press('Escape'); await page.keyboard.press('Control+z'); await settle(page, 1500); };
  var select = async function (id, at) {
    await page.keyboard.press('Escape');
    var P = await page.$eval('#m2-img [data-n="' + id + '"]', function (g, a) { var r = g.getBoundingClientRect(); return [r.left + r.width * a[0], r.top + r.height * a[1]]; }, at);
    await page.mouse.click(P[0], P[1]); await settle(page, 600);
  };
  var open = async function (u, sign) {
    await fresh();
    await page.goto(await OM.url(page, u), { waitUntil: 'load' }); await page.waitForSelector('.m2-ri[data-win="edit"]', { timeout: 30000 });
    if (!(await page.$('#m2-editwin button[data-make="' + sign + '"]:visible'))) await page.click('.m2-ri[data-win="edit"]');
    await page.waitForSelector('#m2-editwin button[data-make="' + sign + '"]', { state: 'visible', timeout: 30000 }); await settle(page, 1500);
  };

  // CellDesigner: a single protein, its copies counted as the drawing's rounded rectangles in its group
  await open(base + '#test-acly-celldesigner', 'cd:COMPARTMENT');
  var t0 = (await now()).text, P = null, re = /<species [^>]*id="([^"]+)"[^>]*>(?:(?!<\/species>)[\s\S])*?<celldesigner:class>PROTEIN</g, m;
  while (!P && (m = re.exec(t0))) { var sp = m[0]; if (!/<celldesigner:homodimer>/.test(sp)) { var al = new RegExp('<celldesigner:speciesAlias id="([^"]+)" species="' + m[1] + '"').exec(t0); if (al) P = al[1]; } }
  ok('a single protein found on the map', !!P);
  var hd = function (t) { var a = new RegExp('<celldesigner:speciesAlias id="' + P + '" species="([^"]+)"').exec(t), s = a && new RegExp('<species [^>]*id="' + a[1] + '"[^>]*>[\\s\\S]*?</species>').exec(t), h = s && /<celldesigner:homodimer>(\d+)</.exec(s[0]); return h ? +h[1] : 1; };
  var wOf = function (t) { var a = new RegExp('<celldesigner:speciesAlias id="' + P + '"[\\s\\S]*?<celldesigner:bounds [^>]*w="([^"]+)"').exec(t); return a ? +a[1] : NaN; };
  var shapes = function () { return page.$eval('#m2-img [data-n="' + P + '"]', function (g) { return g.querySelectorAll('rect[rx="5"]').length; }).catch(function () { return -1; }); };
  await select(P, [0.3, 0.5]);
  ok('CellDesigner: Count shown beside Multimer for a protein', await shown('mcount'));
  ok('CellDesigner: a single protein counts 1', (await page.inputValue('#m2-ed-mcount').catch(function () { return ''; })) === '1');
  var w0 = wOf(t0);
  await type('mcount', '3').catch(function () {});
  var t1 = (await now()).text;
  ok('CellDesigner: Count 3 writes homodimer 3', hd(t1) === 3, 'homodimer ' + hd(t1));
  ok('CellDesigner: its box grown 12 (6 a copy), so the front shape keeps its size', wOf(t1) === w0 + 12, w0 + ' to ' + wOf(t1));
  ok('CellDesigner: drawn as three shapes, as CellDesigner draws homodimer 3', (await shapes()) === 3, 'shapes ' + (await shapes()));
  await select(P, [0.2, 0.3]);
  await type('mcount', '2').catch(function () {});
  ok('CellDesigner: Count 2 writes homodimer 2, two shapes', hd((await now()).text) === 2 && (await shapes()) === 2);
  await select(P, [0.2, 0.3]);
  await type('mcount', '1').catch(function () {});
  var t3 = (await now()).text;
  ok('CellDesigner: Count 1 makes it single again, its box back', hd(t3) === 1 && wOf(t3) === w0 && (await shapes()) === 1, 'homodimer ' + hd(t3) + ', w ' + wOf(t3));
  await undo();
  ok('CellDesigner: undone, homodimer 2 again', hd((await now()).text) === 2);

  // SBGN-ML: a single macromolecule
  await open(base + '#test-glycolysis-sbgn', 'compartment');
  var s0 = (await now()).text, M = null, rs = /<(?:\w+:)?glyph class="macromolecule" id="([^"]+)"/g;
  while (!M && (m = rs.exec(s0))) M = m[1];
  ok('a single macromolecule found on the SBGN-ML map', !!M);
  var glyph = function (t) { var g = new RegExp('<(?:\\w+:)?glyph class="([^"]+)" id="' + M + '"[^>]*>[\\s\\S]*?(?=<(?:\\w+:)?glyph class="(?!unit of information|state variable)|$)').exec(t); return g ? g[0] : ''; };
  var nUnits = function (t) { return (glyph(t).match(/class="unit of information"[\s\S]*?text="N:\d*"/g) || []).length; };
  var nText = function (t) { var u = /class="unit of information"[\s\S]*?text="(N:\d*)"/.exec(glyph(t)); return u ? u[1] : null; };
  var yed = function (e) { var n = new RegExp('<node id="' + M + '"[\\s\\S]*?</node>').exec(e || ''); return n ? n[0] : ''; };
  await select(M, [0.5, 0.6]);
  ok('SBGN-ML: Count shown beside Multimer for a macromolecule', await shown('mcount'));
  await type('mcount', '3').catch(function () {});
  var s1 = await now();
  ok('SBGN-ML: Count 3 writes a macromolecule multimer', /^macromolecule multimer$/.test((/class="([^"]+)"/.exec(glyph(s1.text)) || [])[1] || ''), (/class="([^"]+)"/.exec(glyph(s1.text)) || [])[1]);
  ok('SBGN-ML: with one unit of information N:3', nUnits(s1.text) === 1 && nText(s1.text) === 'N:3', nText(s1.text) + ' x' + nUnits(s1.text));
  var g1; try { g1 = require(path.join(local || path.join(__dirname, '..'), 'renderers/converter/sbgnml_read.js')).graphml(s1.text, { DOMParser: require('@xmldom/xmldom').DOMParser, XMLSerializer: require('@xmldom/xmldom').XMLSerializer }).text; } catch (e) { g1 = 'error ' + e.message; }   // the SBGN-ML saved, read as GraphML (sbgnml_read, the converter's reader the build uses)
  ok('GraphML, as yEd keeps a multimer: mcount 2 and the label N:3', /sbgn\.style\.mcount" value="2"/.test(yed(g1)) && />N:3</.test(g1), yed(g1).replace(/\s+/g, ' ').slice(0, 1500) || g1.slice(0, 200));
  var drawn = await page.$eval('#m2-img [data-n="' + M + '"]', function (g) { return { closed: Array.prototype.filter.call(g.querySelectorAll('path'), function (p) { return /[Zz]\s*$/.test(p.getAttribute('d') || ''); }).length, text: g.textContent }; }).catch(function () { return { closed: 0, text: '' }; });
  ok('SBGN-ML: drawn with N:3 on it', /N:3/.test(drawn.text), drawn.text);
  await select(M, [0.5, 0.6]);
  ok('SBGN-ML: Count reads 3 back', (await page.inputValue('#m2-ed-mcount').catch(function () { return ''; })) === '3');
  await type('mcount', '4').catch(function () {});
  var s2 = (await now()).text;
  ok('SBGN-ML: Count 4 changes the same unit to N:4, no second one', nUnits(s2) === 1 && nText(s2) === 'N:4', nText(s2) + ' x' + nUnits(s2));
  await select(M, [0.5, 0.6]);
  await type('mcount', '1').catch(function () {});
  var s3 = (await now()).text;
  ok('SBGN-ML: Count 1 makes it single, no N: unit left', /^macromolecule$/.test((/class="([^"]+)"/.exec(glyph(s3)) || [])[1] || '') && nUnits(s3) === 0);
  await undo();
  var s4 = (await now()).text;
  ok('SBGN-ML: undone, the multimer with N:4 again', nText(s4) === 'N:4' && /multimer/.test((/class="([^"]+)"/.exec(glyph(s4)) || [])[1] || ''));

  ok('no script error', !errs.length, errs.join(' | '));
  await b.close();
  console.log(bad ? bad + ' wrong' : 'all ok');
  process.exit(bad ? 1 : 0);
})();
