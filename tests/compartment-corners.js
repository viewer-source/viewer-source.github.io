// A compartment's corner: every rectangular compartment of a map read
// from SBGN-ML is drawn with a corner radius of 16 (yrender COMPARTMENT_R), in view mode (render with sbgn), in the
// site's build (renderers/render.js, the job build.py sends) and in the editor (its own outline, core.js outlineD, read
// here from the live drag's outline of a compartment moved, and the palette's ghost); an oval compartment stays an oval;
// a yEd file's own round rectangle, a group node or a plain node, keeps yEd's 4; a plain SBGN-ML node never takes 16.
//   node tests/compartment-corners.js [--local] [base address]   (--local: the working tree's editor and renderers routed in;
//   without --local the browser part checks the live site)
var fs = require('fs'), path = require('path'), os = require('os'), cp = require('child_process'), here = path.join(__dirname, '..');
var settle = require('./lib/settle.js');   // waits for the page's pending work, the fixed time its limit
var yr = require(path.join(here, 'renderers/yrender/yrender.js')), sr = require(path.join(here, 'renderers/converter/sbgnml_read.js'));
var DP = require('@xmldom/xmldom').DOMParser;
var args = process.argv.slice(2), local = args.indexOf('--local') >= 0; args = args.filter(function (a) { return a !== '--local'; });
var base = args[0] || 'https://viewer-source.github.io/';
var bad = 0, ok = function (what, v, more) { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + what + (more && !v ? '  ' + more : '')); };
var sbgn = function (oval) {
  return '<?xml version="1.0" encoding="UTF-8"?>\n<sbgn xmlns="http://sbgn.org/libsbgn/0.3"><map id="m" language="process description">' +
    '<glyph id="cell" class="compartment">' + (oval ? '<extension><drawing xmlns="https://viewer-source.github.io/ns/drawing" shape="ellipse"/></extension>' : '') +
    '<label text="cytosol"/><bbox x="100" y="50" w="400" h="300"/></glyph>' +
    '<glyph id="p" class="macromolecule" compartmentRef="cell"><label text="RAF"/><bbox x="250" y="180" w="60" h="40"/></glyph></map></sbgn>\n';
};
// the corner radius of the compartment's drawn outline: the path that starts at its box's left side, x 100, read from
// its first point's y less the box's top (an oval starts at its top middle instead)
function corner(svg) {
  var m = svg.match(/<path d="M100 (-?[\d.]+) [^"]*"/);
  return m ? +m[1] - 50 : null;
}
var g0 = sr.graphml(sbgn(false), { DOMParser: DP }).text;
ok('the SBGN-ML compartment is a yEd group node of shape roundrectangle in its GraphML', /<y:GroupNode>[\s\S]*<y:Shape type="roundrectangle"\/>/.test(g0));
ok('yrender.COMPARTMENT_R is 16', yr.COMPARTMENT_R === 16);
var v = yr.render(g0, { DOMParser: DP, sbgn: true, classes: true });
ok('view mode: the compartment drawn with corner 16', corner(v.svg) === 16, 'got ' + corner(v.svg));
ok('view mode: the protein inside keeps its own corner, no 16 on it', !/<path d="M250 196 /.test(v.svg));
var o = yr.render(sr.graphml(sbgn(true), { DOMParser: DP }).text, { DOMParser: DP, sbgn: true });
ok('an oval compartment stays an oval (its outline starts at its top middle)', /<path d="M300 50 C/.test(o.svg) && corner(o.svg) === null);
var y = yr.render(g0, { DOMParser: DP });
ok('the same group node drawn as yEd draws a yEd file (no sbgn): corner 4', corner(y.svg) === 4, 'got ' + corner(y.svg));
// the site's build: renderers/render.js, as build.py starts it, with the job {kind: yed, sbgn: true, groups: true}
var dir = fs.mkdtempSync(path.join(os.tmpdir(), 'corners-')), gf = path.join(dir, 'c.graphml');
fs.writeFileSync(gf, g0);
var out = cp.execFileSync('node', [path.join(here, 'renderers/render.js')], { input: JSON.stringify({ kind: 'yed', src: gf, sbgn: true, groups: true }) + '\n', encoding: 'utf8' });
var bsvg = JSON.parse(out.split('\n')[0]).svg || '';
ok('the build: the compartment drawn with corner 16', corner(bsvg) === 16, 'got ' + corner(bsvg));
var out4 = cp.execFileSync('node', [path.join(here, 'renderers/render.js')], { input: JSON.stringify({ kind: 'yed', src: gf, groups: true }) + '\n', encoding: 'utf8' });
ok('the build of a GraphML map (no sbgn): corner 4', corner(JSON.parse(out4.split('\n')[0]).svg || '') === 4);
// the editor: the compartment of an SBGN-ML file added by Add map from file, dragged; the live outline drawn during the
// drag is the editor's own (outlineD), its arcs of radius 16; a GraphML map's compartment dragged the same way keeps 4
(async function () {
  var { chromium } = require('playwright'), editorNow = require('./editor-now.js');
  var b = await chromium.launch(), page = await b.newPage({ viewport: { width: 1400, height: 900 } }), errs = [];
  page.on('pageerror', function (e) { errs.push(e.message); });
  await page.addInitScript(function () { try { localStorage.setItem('atlas-edit-level', 'full'); localStorage.setItem('atlas-drag-moves', 'off'); } catch (e) {} });
  if (local) {
    var ed = editorNow(here);
    await page.route(/\/editor\/editor\.js(\?|$)/, function (r) { r.fulfill({ contentType: 'application/javascript', body: ed }); });
    await page.route(/\/renderers\/.*\.js/, function (r) { var f = /renderers\/(.*\.js)/.exec(r.request().url())[1], fp = path.join(here, 'renderers', f); if (fs.existsSync(fp)) r.fulfill({ contentType: 'application/javascript', body: fs.readFileSync(fp, 'utf8') }); else r.continue(); });
  }
  var sf = path.join(dir, 'corner-test.sbgn'); fs.writeFileSync(sf, sbgn(false));
  var OM = require('./lib/open-map.js');
  await OM.byFile(page, base, sf);
  await page.waitForSelector('.m2-ri[data-win="edit"]', { timeout: 30000 });
  if (!(await page.$('#m2-editwin:visible'))) await page.click('.m2-ri[data-win="edit"]');
  await page.waitForSelector('#m2-editwin', { state: 'visible', timeout: 30000 }); await settle(page, 3000);
  // a point on the compartment's border away from the corners and from RAF: the middle of its bottom side, 2 units in
  var p = await page.evaluate(function () {
    var g = document.querySelector('#m2-img [data-n="cell"]'); if (!g) return null;
    var r = g.getBoundingClientRect(); return [r.left + r.width * 0.25, r.bottom - 2];
  });
  ok('the editor: the compartment is drawn', !!p);
  if (p) {
    var arcs = function () { return page.evaluate(function () { return Array.prototype.map.call(document.querySelectorAll('path'), function (e) { return e.getAttribute('d') || ''; }).filter(function (d) { return /^M[-\d.]+ [-\d.]+A/.test(d); }).map(function (d) { return +(/A([\d.]+) /.exec(d) || [])[1]; }); }); };
    // the compartment selected by a click on its border, then dragged by it: the live outline is the editor's (outlineD)
    await page.mouse.click(p[0], p[1]); await settle(page, 400);
    await page.mouse.move(p[0], p[1]); await page.mouse.down(); await page.mouse.move(p[0] + 20, p[1] + 10, { steps: 6 }); await settle(page, 400);
    var radii = await arcs();
    await page.mouse.up(); await settle(page, 800);
    ok('the editor: the live outline of the compartment dragged has corners of 16', radii.indexOf(16) >= 0, 'arcs seen: ' + JSON.stringify(radii.slice(0, 8)));
    ok('the editor: no corner of 4 drawn for it', radii.indexOf(4) < 0, 'arcs seen: ' + JSON.stringify(radii.slice(0, 8)));
    // the palette's compartment dragged over the map: its ghost (outlineD) with corners of 16
    var pb = await page.$('#m2-editwin button[data-make="compartment"]');
    if (pb) {
      var q = await pb.boundingBox();
      await page.mouse.move(q.x + q.width / 2, q.y + q.height / 2); await page.mouse.down(); await page.mouse.move(p[0] - 200, p[1] - 150, { steps: 8 }); await settle(page, 400);
      var gr = await page.evaluate(function () { var g = document.querySelector('.m2-ed-palghost path'); var d = g && g.getAttribute('d') || ''; return +(/A([\d.]+) /.exec(d) || [])[1] || null; });
      await page.keyboard.press('Escape'); await page.mouse.up(); await settle(page, 500);
      ok('the editor: the palette\'s compartment dragged shows corners of 16', gr === 16, 'ghost arc ' + gr);
    } else ok('the editor: the palette has a compartment', false);
    var after = await page.evaluate(function () { var g = document.querySelector('#m2-img [data-n="cell"] path'); return g ? g.getAttribute('d') : ''; });
    var m = /^M([-\d.]+) ([-\d.]+) C/.exec(after || ''), bb = await page.evaluate(function () { var g = document.querySelector('#m2-img [data-n="cell"] path'); var q = g && g.getBBox(); return q ? [q.x, q.y] : null; });
    ok('the editor after the drop: the drawing (yrender) starts 16 below the box top', m && bb && Math.abs(+m[2] - bb[1] - 16) < 0.6, 'path ' + (after || '').slice(0, 40) + ' box ' + JSON.stringify(bb));
  }
  ok('no script error', errs.length === 0, errs.slice(0, 3).join(' | '));
  await b.close();
  console.log(bad ? bad + ' wrong' : 'all ok'); process.exit(bad ? 1 : 0);
})().catch(function (e) { console.log('WRONG ' + e.message); process.exit(1); });
