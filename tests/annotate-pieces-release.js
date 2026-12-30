// A tab left open across a release of the name tables (editor/src/annotate.js runOn; book viewer/smart-opening-8,
// improvement 3): the tab read tables.json and pieces.json of one version, then the tables were released again and
// split.js removed that version's pieces. Here the site's real annotation folder is served so: the first read of each
// head as it is, every piece of its version answered 404, and any later read of the heads naming the new state. Annotate
// on the whole map must then write what a fresh tab writes, with no "not reached".
//   case new: the heads name a new version (its pieces the real ones under the new name)
//   case whole: tables.json names no pieces, pieces.json is gone (the whole tables)
// And pieces cut by another layout than this code's PARTS (pieces.js layout): never read, the whole tables at once.
//   case layout: every read of pieces.json names another layout
//   node tests/annotate-pieces-release.js [base address] [--local]
var { chromium } = require('playwright'), fs = require('fs'), path = require('path');
var settle = require('./lib/settle.js');
require('./lib/side-left.js');
var OM = require('./lib/open-map.js');
var base = process.argv[2] && process.argv[2][0] !== '-' ? process.argv[2] : 'https://viewer-source.github.io/';
var local = process.argv.indexOf('--local') > 0, here = path.join(__dirname, '..'), T = path.join(__dirname, 'annotate');
var NEW = 'release0test', LAYOUT = require('../renderers/annotation/pieces.js').layout();
(async function () {
  var b = await chromium.launch(), bad = 0;
  var ok = function (what, v, more) { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + what + (more && !v ? '  ' + more : '')); };
  var ed = local && require('./editor-now.js')(here), aw = local && require('./editor-now.js').annotationWorker(here);
  async function tab(mode) {
    var ctx = await b.newContext({ viewport: { width: 1400, height: 900 }, serviceWorkers: 'block' });
    var page = await ctx.newPage(), errs = [], warns = [], seen = { old: 0, neu: 0, whole: 0, heads: 0 };
    page.on('pageerror', function (e) { errs.push(e.message); });
    if (local) {
      await ctx.route('**/editor/editor.js*', function (r) { r.fulfill({ status: 200, contentType: 'application/javascript', body: ed }); });
      await ctx.route('**/renderers/converter/*.js*', function (r) { var f = path.join(here, 'renderers/converter', new URL(r.request().url()).pathname.split('/').pop()); r.fulfill({ status: 200, contentType: 'application/javascript', body: fs.readFileSync(f, 'utf8') }); });
      await ctx.route('**/annotation/worker.js*', function (r) { r.fulfill({ status: 200, contentType: 'application/javascript', body: aw }); });
      // the site's pieces.json from before the layout was written: given this code's (split.js writes it), as the data's next release will
      if (!mode) await ctx.route(/\/annotation\/pieces\.json(\?.*)?$/, async function (r) { var res = await r.fetch(), j = await res.json(); j.layout = j.layout || LAYOUT; r.fulfill({ response: res, json: j }); });
    }
    var old = null, reads = {};
    if (mode) await ctx.route(/\/annotation\/(tables\.json|pieces\.json|pieces\/.*|[^/]+\.tsv\.gz)(\?.*)?$/, async function (r) {
      var u = new URL(r.request().url()), f = u.pathname.replace(/^.*\/annotation\//, '');
      if (f === 'tables.json' || f === 'pieces.json') {
        var n = reads[f] = (reads[f] || 0) + 1, res = await r.fetch(), j = await res.json();
        if (f === 'pieces.json' && !old) old = j.version;
        if (f === 'pieces.json' && local) j.layout = j.layout || LAYOUT;
        if (mode === 'layout') { if (f === 'pieces.json') j.layout = '0:another'; return r.fulfill({ response: res, json: j }); }
        if (n > 1) seen.heads++;
        if (n === 1) return r.fulfill({ response: res, json: j });
        if (mode === 'whole') { if (f === 'pieces.json') return r.fulfill({ status: 404, body: '' }); delete j.pieces; }
        else if (f === 'pieces.json') j.version = NEW; else j.pieces = NEW;
        return r.fulfill({ response: res, json: j });
      }
      var m = /^pieces\/([^/]+)\/(.+)$/.exec(f);
      if (m && m[1] === NEW) { seen.neu++; return r.fulfill({ response: await r.fetch({ url: u.href.replace('/' + NEW + '/', '/' + old + '/') }) }); }
      if (m && mode === 'layout') { seen.old++; return r.continue(); }
      if (m) { seen.old++; return r.fulfill({ status: 404, body: '' }); }   // the old version's pieces, removed by the release
      if (/^(hgnc|chebi)\.tsv\.gz$/.test(f)) seen.whole++;   // the large tables, read whole only by the fall back
      return r.continue();
    });
    page.on('console', function (c) { if (/not reached/.test(c.text())) warns.push(c.text()); });
    await page.goto(base, { waitUntil: 'load' });
    await OM.byFile(page, base, path.join(T, 'annotate-test.xml'));
    await page.click('.m2-ri[data-win="edit"]');
    await page.waitForFunction(function () { return !!window.m2EditNow && !!window.m2EditNow(); }, null, { timeout: 60000 });
    await settle(page, 4000);   // edit mode's fetch of the map's pieces (it fails quietly in the released cases)
    var now = function () { return page.evaluate(function () { return window.m2EditNow().text; }); };
    var t0 = await now();
    var c = await page.$eval('#m2-img [data-n="ca1"]', function (g) { var r = g.getBoundingClientRect(); return [r.left + r.width - 40, r.top + r.height - 30]; });
    await page.keyboard.press('Escape'); await page.mouse.click(c[0], c[1], { button: 'right' }); await settle(page, 600);
    await page.locator('.m2-cx button', { hasText: /^Annotate$/ }).first().click();
    var done = await page.waitForFunction(function (t) { var said = document.body.innerText; return window.m2EditNow().text !== t || /name tables; not reached/.test(said); }, t0, { timeout: 90000 }).then(function () { return true; }, function () { return false; });
    await settle(page, 800);
    var said = await page.evaluate(function () { return /name tables; not reached/.test(document.body.innerText); });
    var out = { text: await now(), t0: t0, said: said || warns.length > 0, errs: errs, seen: seen, done: done };
    await ctx.close();
    return out;
  }
  var ref = await tab(null);
  ok('fresh tab: Annotate writes', ref.done && ref.text !== ref.t0 && !ref.said, JSON.stringify({ said: ref.said, done: ref.done }));
  var a = await tab('new');
  ok('new version: the old pieces asked and refused', a.seen.old > 0, JSON.stringify(a.seen));
  ok('new version: the heads read again, the new pieces fetched', a.seen.heads >= 1 && a.seen.neu > 0, JSON.stringify(a.seen));
  ok('new version: no "not reached"', !a.said);
  ok('new version: the same map as a fresh tab writes', a.text === ref.text, a.text === a.t0 ? 'nothing written' : 'different text');
  var w = await tab('whole');
  ok('whole tables: the heads read again, the whole tables fetched', w.seen.heads >= 1 && w.seen.whole > 0, JSON.stringify(w.seen));
  ok('whole tables: no "not reached"', !w.said);
  ok('whole tables: the same map as a fresh tab writes', w.text === ref.text, w.text === w.t0 ? 'nothing written' : 'different text');
  var l = await tab('layout');
  ok('another layout: no piece read, the whole tables fetched', l.seen.old === 0 && l.seen.whole > 0, JSON.stringify(l.seen));
  ok('another layout: the same map as a fresh tab writes', l.text === ref.text && !l.said, l.text === l.t0 ? 'nothing written' : 'different text');
  ok('no script error', !ref.errs.length && !a.errs.length && !w.errs.length && !l.errs.length, [].concat(ref.errs, a.errs, w.errs, l.errs).join(' | '));
  await b.close();
  console.log(bad ? bad + ' wrong' : 'all ok');
  process.exit(bad ? 1 : 0);
})();
