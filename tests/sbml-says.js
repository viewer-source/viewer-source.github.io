// What an SBML model opened from a file says: Reactome's glycolysis SBML, with no layout, added by Add map from file:
// About this map says the editor drew its layout;
// BioModels' Keating 2019, with its own layout: no such line. Edit on either: the edit panel says that only the layout
// is edited here; on the first, a node selected: a press on its handle and Delete each said by the pointer as that line
// starts, the file unchanged; on an SBGN-ML map added from a file the line is not there. No script error.
//   node tests/sbml-says.js [base address] --data=<the site's data, cloned> [--local]
//   SHOTS=<dir>: a picture of the page after Delete on the model with no layout, into <dir>
var { chromium } = require('playwright'), fs = require('fs'), path = require('path'), os = require('os'), cp = require('child_process');
var settle = require('./lib/settle.js');
var OM = require('./lib/open-map.js');
var base = process.argv[2] && process.argv[2][0] !== '-' ? process.argv[2] : 'https://viewer-source.github.io/';
var local = process.argv.indexOf('--local') > 0 ? path.join(__dirname, '..') : null;
var data = (process.argv.filter(function (a) { return /^--data=/.test(a); })[0] || '').slice(7) || '';
if (!data) { console.error('--data=<the site\'s data, cloned> needed'); process.exit(2); }
var S = path.join(data, 'test-maps/sbml');
var dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sbml-says-')), sb = path.join(dir, 'sbml-says-pd.sbgn');
fs.writeFileSync(sb, '<?xml version="1.0" encoding="UTF-8"?>\n<sbgn xmlns="http://sbgn.org/libsbgn/0.3">\n  <map id="sbml_says" language="process description">\n'
  + '    <glyph id="g1" class="macromolecule"><label text="PFKM"/><bbox x="40" y="60" w="80" h="40"/></glyph>\n  </map>\n</sbgn>\n');
function pageHunks(dir) {
  var rev = process.env.REV; if (!rev) try { rev = cp.execFileSync('git', ['merge-base', 'HEAD', 'origin/main'], { cwd: dir }).toString().trim(); } catch (e) { rev = 'HEAD'; }
  return require('./lib/page-hunks.js')(dir, rev);
}
(async function () {
  var b = await chromium.launch(), ctx = await b.newContext({ viewport: { width: 1400, height: 900 }, serviceWorkers: 'block' });
  var page = await ctx.newPage(), errs = [], bad = 0;
  page.on('pageerror', function (e) { errs.push(e.message); });
  page.on('dialog', function (d) { d.dismiss(); });
  var ok = function (what, v, more) { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + what + (more && !v ? '  ' + more : '')); };
  if (local) {
    var ed = require('./editor-now.js')(local), hunks = pageHunks(local);
    await page.route(function (u) { return u.href.split('#')[0].split('?')[0] === base.split('#')[0]; }, async function (r) {
      var res = await r.fetch(), t = await res.text(), miss = 0;
      hunks.forEach(function (h) { if (t.indexOf(h[0]) < 0) miss++; else t = t.replace(h[0], function () { return h[1]; }); });
      if (miss) console.log('WRONG the page\'s changes did not apply to the live page (' + miss + ' of ' + hunks.length + ')');
      r.fulfill({ response: res, body: t, headers: Object.assign({}, res.headers(), { 'content-type': 'text/html; charset=utf-8' }) });
    });
    await page.route('**/editor/editor.js*', function (r) { r.fulfill({ status: 200, contentType: 'application/javascript', body: ed }); });
    await page.route('**/renderers/converter/*.js*', function (r) { r.fulfill({ status: 200, contentType: 'application/javascript', body: fs.readFileSync(path.join(local, 'renderers/converter', new URL(r.request().url()).pathname.split('/').pop()), 'utf8') }); });
  }
  var about = function () { return page.evaluate(function () { return (document.getElementById('m2-text') || {}).textContent || ''; }); };
  var edit = async function () {
    await settle(page, 2500);
    if (!(await page.evaluate(function () { return !!(window.m2EditNow && window.m2EditNow()); }))) await page.click('.m2-ri[data-win="edit"]');
    await page.waitForFunction(function () { return !!window.m2EditNow && !!window.m2EditNow(); }, null, { timeout: 90000 }); await settle(page, 1500);
    return page.evaluate(function () { var n = document.querySelector('#m2-editwin .m2-ed-lvl'); return n && !n.hidden && n.getClientRects().length ? n.textContent : ''; });
  };
  var stop = async function () { await page.keyboard.press('Escape'); await page.click('.m2-ri[data-win="edit"]'); await settle(page, 1500); };
  await OM.byFile(page, base, path.join(S, 'reactome-R-HSA-70171-glycolysis.sbml'));
  await settle(page, 2000);
  ok('no layout: About says the editor drew it', /Layout drawn by the editor \(the file had none\)\./.test(await about()), await about());
  var n = await edit();
  ok('no layout: the edit panel says only the layout is edited', /^Only the layout is edited here/.test(n), n);
  // a node selected (zoomed in on it): a press on its corner handle leaves its size and says so by the pointer; Delete
  // leaves it and says so; both as the panel's line starts
  var said = function () { return page.evaluate(function () { return window.m2Messages.list().map(function (m) { return m.text; }); }); };
  var nb = await page.evaluate(function () { return Array.from(document.querySelectorAll('#m2-img [data-n]')).map(function (g) { var r = g.getBoundingClientRect(); return [g.getAttribute('data-n'), r.left, r.top, r.width, r.height]; }).filter(function (q) { return q[3] > 20 && q[3] < 200 && q[1] > 300 && q[2] > 100; })[0]; });
  await page.mouse.move(nb[1] + nb[3] / 2, nb[2] + nb[4] / 2); await page.keyboard.down('Control');
  for (var zi = 0; zi < 8; zi++) { await page.mouse.wheel(0, -100); await settle(page, 150); }
  await page.keyboard.up('Control'); await settle(page, 1500);
  nb = await page.evaluate(function (id) { var r = document.querySelector('#m2-img [data-n="' + id + '"]').getBoundingClientRect(); return [id, r.left, r.top, r.width, r.height]; }, nb[0]);
  await page.mouse.click(nb[1] + nb[3] / 2, nb[2] + nb[4] / 2); await settle(page, 800);
  var hd = await page.evaluate(function () { return Array.from(document.querySelectorAll('rect.m2-ed-handle')).map(function (r) { var b = r.getBoundingClientRect(); return [b.left + b.width / 2, b.top + b.height / 2]; }); });
  var t0 = await page.evaluate(function () { return window.m2EditNow().text; });
  var rb = hd.sort(function (u, v) { return (v[0] + v[1]) - (u[0] + u[1]); })[0];
  ok('no layout: a node selected shows its handles', hd.length === 8, hd.length);
  if (rb) { await page.mouse.move(rb[0], rb[1]); await page.mouse.down(); await page.mouse.move(rb[0] + 30, rb[1] + 20, { steps: 5 }); await page.mouse.up(); await settle(page, 1200); }
  var s1 = await said();
  ok('no layout: a press on its handle says the size stays', s1.indexOf('Only the layout is edited here: sizes stay as they are.') >= 0, s1.join(' | '));
  ok('no layout: the node keeps its size', (await page.evaluate(function () { return window.m2EditNow().text; })) === t0);
  await page.keyboard.press('Escape'); await settle(page, 400);
  nb = await page.evaluate(function (id) { var r = document.querySelector('#m2-img [data-n="' + id + '"]').getBoundingClientRect(); return [id, r.left, r.top, r.width, r.height]; }, nb[0]);   // the press off the node may have moved the view
  await page.mouse.click(nb[1] + nb[3] / 2, nb[2] + nb[4] / 2); await settle(page, 600);
  ok('no layout: the node selected again', (await page.$$('rect.m2-ed-handle')).length === 8);
  var t1 = await page.evaluate(function () { return window.m2EditNow().text; });
  await page.keyboard.press('Delete'); await settle(page, 1200);
  var s2 = await said();
  ok('no layout: Delete says nothing is deleted', s2.indexOf('Only the layout is edited here: nothing is deleted.') >= 0, s2.join(' | '));
  if (process.env.SHOTS) await page.screenshot({ path: path.join(process.env.SHOTS, 'sbml-delete.png') });
  ok('no layout: Delete leaves the node', (await page.evaluate(function () { return window.m2EditNow().text; })) === t1);
  await stop();
  await OM.byFile(page, base, path.join(S, 'biomodels-MODEL1904090001-keating2019.xml'));
  await settle(page, 2000);
  ok('its own layout: no such line in About', !/Layout drawn by the editor/.test(await about()), await about());
  n = await edit();
  ok('its own layout: the edit panel says only the layout is edited', /^Only the layout is edited here/.test(n), n);
  await stop();
  await OM.byFile(page, base, sb);
  n = await edit();
  ok('SBGN-ML: no such line in the edit panel', !n, n);
  ok('no script error', !errs.length, errs.join(' | '));
  await b.close();
  console.log(bad ? bad + ' WRONG' : 'all ok');
  process.exit(bad ? 1 : 0);
})().catch(function (e) { console.error(e); process.exit(1); });
