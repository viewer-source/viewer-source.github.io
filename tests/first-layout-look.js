// Screenshots of SBML models without a layout as the editor draws them after Add map from file (the first layout):
// for a look, not a judgement. node tests/first-layout-look.js <out folder> <files ...> [--base=address] [--local]
var path = require('path'), fs = require('fs'), { chromium } = require('playwright');
var settle = require('./lib/settle.js');   // waits for the page's pending work, the fixed time its limit
var args = process.argv.slice(2), local = args.indexOf('--local') >= 0, base = 'https://viewer-source.github.io/';
args = args.filter(function (a) { var m = a.match(/^--base=(.+)$/); if (m) base = m[1]; return a !== '--local' && !m; });
var out = args.shift(), here = path.join(__dirname, '..');
(async function () {
  var b = await chromium.launch();
  for (var f of args) {
    var ctx = await b.newContext({ viewport: { width: 1600, height: 1000 }, deviceScaleFactor: 1 }), p = await ctx.newPage();
    if (local) {
      var ed = require('./editor-now.js')(here);
      await p.route(/\/editor\/editor\.js/, function (r) { r.fulfill({ contentType: 'application/javascript', body: ed }); });
      await p.route(/\/renderers\/(converter|yrender|layout)\/[^?]+\.(js|py)/, function (r) {
        var m = new URL(r.request().url()).pathname.match(/\/renderers\/(.+)$/), fp = path.join(here, 'renderers', m[1]);
        if (fs.existsSync(fp)) r.fulfill({ contentType: 'application/javascript', body: fs.readFileSync(fp, 'utf8') }); else r.continue();
      });
    }
    await p.goto(base, { waitUntil: 'networkidle' });
    await p.setInputFiles('input[type=file][accept*=".sbml"]', f);
    var t0 = Date.now();
    await p.waitForFunction(function () { return /^mine-/.test((document.querySelector('#m2-list .m2-map.m2-on') || { dataset: {} }).dataset.stem || ''); }, null, { timeout: 120000 });
    await settle(p, 2500);
    var name = path.basename(f).replace(/\.[^.]+$/, '');
    await p.screenshot({ path: path.join(out, name + '.png') });
    console.log(name, 'shown after', Date.now() - t0, 'ms');
    await ctx.close();
  }
  await b.close();
})();
