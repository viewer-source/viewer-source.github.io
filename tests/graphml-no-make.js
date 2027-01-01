// GraphML takes no new node (no palette): the Edit window
// says so in one plain line where the palette would be, on a yEd file added by Add map from file; an SBGN-ML map added
// the same way has its palette and no such line. No script error.
//   node tests/graphml-no-make.js [base address] --data=<the site's data, cloned> [--local]
var { chromium } = require('playwright'), fs = require('fs'), path = require('path'), os = require('os'), cp = require('child_process');
var settle = require('./lib/settle.js');
var OM = require('./lib/open-map.js');
var base = process.argv[2] && process.argv[2][0] !== '-' ? process.argv[2] : 'https://viewer-source.github.io/';
var local = process.argv.indexOf('--local') > 0 ? path.join(__dirname, '..') : null;
var data = (process.argv.filter(function (a) { return /^--data=/.test(a); })[0] || '').slice(7) || '';
if (!data) { console.error('--data=<the site\'s data, cloned> needed'); process.exit(2); }
var dir = fs.mkdtempSync(path.join(os.tmpdir(), 'graphml-no-make-')), sb = path.join(dir, 'graphml-no-make-pd.sbgn');
fs.writeFileSync(sb, '<?xml version="1.0" encoding="UTF-8"?>\n<sbgn xmlns="http://sbgn.org/libsbgn/0.3">\n  <map id="no_make" language="process description">\n'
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
  var edit = async function () {
    await settle(page, 2500);
    if (!(await page.evaluate(function () { return !!(window.m2EditNow && window.m2EditNow()); }))) await page.click('.m2-ri[data-win="edit"]');
    await page.waitForFunction(function () { return !!window.m2EditNow && !!window.m2EditNow(); }, null, { timeout: 90000 }); await settle(page, 1500);
    return page.evaluate(function () { var n = document.querySelector('#m2-editwin .m2-ed-nomake'); return n && !n.hidden && n.getClientRects().length ? n.textContent : ''; });
  };
  var stop = async function () { await page.keyboard.press('Escape'); await page.click('.m2-ri[data-win="edit"]'); await settle(page, 1500); };
  await OM.byFile(page, base, path.join(data, 'examples/maps/pdh-graphml.graphml'));
  var n = await edit();
  ok('GraphML: the Edit window says no new node can be made', n === 'No new node can be made in a yEd file here; add nodes in yEd.', JSON.stringify(n));
  await stop();
  await OM.byFile(page, base, sb);
  n = await edit();
  ok('SBGN-ML: no such line', !n, n);
  ok('SBGN-ML: its palette shown', await page.evaluate(function () { var p = document.querySelector('#m2-editwin .m2-ed-palette'); return !!p && !p.hidden; }));
  ok('no script error', !errs.length, errs.join(' | '));
  await b.close();
  console.log(bad ? bad + ' WRONG' : 'all ok');
  process.exit(bad ? 1 : 0);
})().catch(function (e) { console.error(e); process.exit(1); });
