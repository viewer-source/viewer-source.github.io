// An Activity Flow map left after editing shows the picture view mode draws: each biological activity a sharp rectangle
// with its unit of information in its entity's shape (yrender actUnit, its group marked data-act), never the editor's
// plain look (activities as their entities). Both AF views of the palette are left: SBGN AF view keeps the activities;
// Reduced notation view turns the file to Process Description, so view mode then draws the entities, as the editor did. A node moved first, so the editor's picture is kept for view mode until the site's build catches up. Full
// editing, no token (the move kept as a draft in this browser).
//   node tests/af-leave-view.js [base address] [--local] [map id]   (--local: the working tree's editor and renderers routed in)
var path = require('path'), fs = require('fs'), { chromium } = require('playwright'), editorNow = require('./editor-now.js'), OM = require('./lib/open-map.js');
var settle = require('./lib/settle.js');   // waits for the page's pending work, the fixed time its limit
var args = process.argv.slice(2), local = args.indexOf('--local') >= 0; args = args.filter(function (a) { return a.slice(0, 2) !== '--'; });
var base = args[0] || 'https://viewer-source.github.io/', id = args[1] || 'egfr-signalling-redrawn', here = path.join(__dirname, '..');
(async function () {
  var b = await chromium.launch(), bad = 0, errs = [];
  var ok = function (what, v, more) { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + what + (more ? '  ' + more : '')); };
  for (var look of ['rn', 'sbgn']) {
    var ctx = await b.newContext({ viewport: { width: 1400, height: 900 } }), page = await ctx.newPage();
    page.on('pageerror', function (e) { errs.push(e.message); });
    if (local) {
      var ed = editorNow(here);
      await page.route(/\/editor\/editor\.js/, function (r) { r.fulfill({ contentType: 'application/javascript', body: ed }); });
      await page.route(/\/renderers\/(converter|yrender|layout)\/[^/?]+\.js/, function (r) {
        var m = new URL(r.request().url()).pathname.match(/\/renderers\/(.+)$/), fp = path.join(here, 'renderers', m[1]);
        if (fs.existsSync(fp)) r.fulfill({ contentType: 'application/javascript', body: fs.readFileSync(fp, 'utf8') }); else r.continue();
      });
    }
    await page.goto(base, { waitUntil: 'load' });
    await page.evaluate(function () { localStorage.clear(); localStorage.setItem('atlas-edit-level', 'full'); });
    var s = await OM.byAddress(page, base, id);
    var acts = function () {   // the activities marked in the picture on screen (an inline drawing, or an image's SVG file read again)
      return page.evaluate(async function () {
        var im = document.querySelector('#m2-img'); if (!im) return -1;
        if (im.tagName.toLowerCase() !== 'img') return im.querySelectorAll('[data-act]').length;
        var t = await (await fetch(im.currentSrc || im.src)).text();
        return (t.match(/ data-act=/g) || []).length;
      });
    };
    await settle(page, 2500);
    var before = await acts();
    ok(look + ': view mode before editing draws the activities in SBGN\'s look', before > 0, before + ' marked');
    await page.click('.m2-ri[data-win="edit"]');
    await page.waitForFunction(function (id) { var n = window.m2EditNow && window.m2EditNow(); return !!(n && n.id === id); }, s.id, { timeout: 60000 }); await settle(page, 1500);
    if (look === 'rn') { await page.evaluate(function () { var r = document.querySelector('.m2-ed-plook [data-look="rn"]'); if (r) r.click(); }); await settle(page, 1500); }
    var c = await page.$$eval('#m2-img [data-n]', function (l) { for (var g of l) { var r = g.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2; if (r.width > 20 && r.width < 200 && r.left > 350 && r.top > 120 && r.right < 1050 && r.bottom < 850 && (document.elementFromPoint(x, y) || {}).id === 'm2-view') return [x, y]; } return null; });
    if (c) { await page.mouse.click(c[0], c[1]); await settle(page, 400); await page.keyboard.press('Shift+ArrowRight'); await settle(page, 1500); }
    ok(look + ': a node moved in the editor', !!c);
    await page.click('.m2-ri[data-win="edit"]');
    await page.waitForFunction(function () { return !(window.m2EditNow && window.m2EditNow()); }, null, { timeout: 30000 }); await settle(page, 2500);
    var after = await acts();
    if (look === 'sbgn') ok('sbgn: view mode after leaving draws the activities in SBGN\'s look, as before editing', after === before, after + ' marked, ' + before + ' before');
    else ok('rn: view mode after leaving draws the entities, as the Reduced notation view drew them (the file turned)', after === 0, after + ' marked, ' + before + ' before');
    await page.screenshot({ path: path.join(require('os').tmpdir(), 'af-leave-' + look + '.png') });
    await ctx.close();
  }
  ok('no page errors', !errs.length, errs.slice(0, 3).join(' | '));
  await b.close();
  console.log(bad ? bad + ' WRONG' : 'all ok');
  process.exit(bad ? 1 : 0);
})();
