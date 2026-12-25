// A picture drawn by other renderer code is drawn again on entering edit, never taken as the editor's drawing (core.js
// ofRendererNow, adopt): else the parts drawn after a change come from the renderer as it is now and the rest from the
// code of before (arrowheads of two sizes on one map, the old ones back on Undo). Per file: the map added from the
// computer with its drawing stamped as another renderer's (data-drawn), then E pressed: drawn again, the picture in place
// stamped by the renderer now. The same map added with its own stamp is taken as it is (tests/edit-entry.js). Also the
// build's grouped pictures (render.js) carry the renderers' stamps.
//   node tests/picture-stamp.js [base address] [map files ...] [--local] [--data=<clone of the data repository>]
// --local: the working tree's editor and renderers routed into the live page.
var path = require('path'), fs = require('fs'), { chromium } = require('playwright'), editorNow = require('./editor-now.js');
var settle = require('./lib/settle.js');   // waits for the page's pending work, the fixed time its limit
var args = process.argv.slice(2), local = args.indexOf('--local') >= 0, data = (args.filter(function (a) { return /^--data=/.test(a); })[0] || '').slice(7);
args = args.filter(function (a) { return a.slice(0, 2) !== '--'; });
var base = args[0] && /^https?:/.test(args[0]) ? args.shift() : 'https://viewer-source.github.io/';
var here = path.join(__dirname, '..');
if (!args.length && !data) { console.log('give map files or --data=<clone of the data repository>'); process.exit(2); }
var files = args.length ? args : [path.join(data, 'maps', 'test-srebp-celldesigner.xml'), path.join(data, 'maps', 'test-srebp-graphml.graphml')];
(async function () {
  var bad = 0, ok = function (what, v, more) { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + what + (more ? '  ' + more : '')); };
  // the build's grouped pictures stamped (render.js), with the version the page's renderer gives
  var yr = require(path.join(here, 'renderers', 'yrender', 'yrender.js')), cd = require(path.join(here, 'renderers', 'converter', 'cdrender.js'));
  ok('yrender: a stamp read back as its version', yr.drawnBy(yr.stamp('<svg width="1">')) === yr.version() && yr.drawnBy('<svg width="1">') === null);
  ok('cdrender: a stamp read back as its version', cd.drawnBy(cd.stamp('<svg width="1">')) === cd.version() && cd.version() !== yr.version());
  var b = await chromium.launch();
  for (var i = 0; i < files.length; i++) {
    var f = files[i], ctx = await b.newContext({ viewport: { width: 1400, height: 900 } }), page = await ctx.newPage(), errs = [];
    page.setDefaultTimeout(600000);
    page.on('pageerror', function (e) { errs.push(e.message); });
    if (local) {
      var ed = editorNow(here);
      await page.route(/\/editor\/editor\.js/, function (r) { r.fulfill({ contentType: 'application/javascript', body: ed }); });
      await page.route(/\/renderers\/(converter|yrender|layout)\/[^/?]+\.js/, function (r) {
        var m = new URL(r.request().url()).pathname.match(/\/renderers\/(.+)$/), fp = path.join(here, 'renderers', m[1]);
        if (fs.existsSync(fp)) r.fulfill({ contentType: 'application/javascript', body: fs.readFileSync(fp, 'utf8') }); else r.continue();
      });
    }
    var MARK = 'picture-stamp copy', copy = path.join(require('os').tmpdir(), 'picture-stamp-' + process.pid, path.basename(f));
    fs.mkdirSync(path.dirname(copy), { recursive: true });
    fs.writeFileSync(copy, fs.readFileSync(f, 'utf8').replace(/\s*$/, '\n<!-- ' + MARK + ' -->\n'));
    await page.addInitScript(function () {   // the first stamp (the adding's drawing, drawText) names other code, as a drawing kept from an earlier release
      window.__old = true;
      var wrap = function (o) {
        if (!o || o.__w) return o;
        var s = o.stamp;
        if (s) o.stamp = function (svg) { if (!window.__old) return s.apply(this, arguments); window.__old = false; return String(svg).replace('<svg ', '<svg data-drawn="other-code" '); };
        o.__w = 1; return o;
      };
      ['yrender', 'cdrender'].forEach(function (n) { var v; Object.defineProperty(window, n, { configurable: true, get: function () { return v; }, set: function (x) { v = wrap(x); } }); });
    });
    await page.goto(base, { waitUntil: 'networkidle' });
    await page.waitForSelector('input[type=file][accept*=".sbgn"]', { state: 'attached' });
    await page.setInputFiles('input[type=file][accept*=".sbgn"]', copy);
    await page.waitForFunction(function () { return /^mine-/.test((document.querySelector('#m2-list .m2-map.m2-on') || { dataset: {} }).dataset.stem || ''); }, null, { polling: 200 });
    await settle(page, 3000);
    await page.keyboard.press('e');
    await page.waitForFunction(function () { return document.querySelector('.m2-editing') !== null; }, null, { polling: 100 });
    await settle(page, 2000);
    var s = await page.evaluate(function () {
      var p = document.getElementById('m2-img');
      var stamp = p && p.getAttribute('data-drawn'), now = [window.yrender && window.yrender.version(), window.cdrender && window.cdrender.version()];
      return { stamp: stamp, fresh: now.indexOf(stamp) >= 0, groups: p ? p.querySelectorAll('[data-n]').length : 0 };
    });
    var name = path.basename(f);
        ok(name + ': a picture of other renderer code drawn again on entering edit, by the renderer now', s.fresh && s.groups > 0, 'stamp ' + s.stamp + ', ' + s.groups + ' groups');
    ok(name + ': no page errors', !errs.length, errs.slice(0, 2).join(' | '));
    await ctx.close();
  }
  await b.close();
  console.log(bad ? bad + ' wrong' : 'all right');
  process.exit(bad ? 1 : 0);
})();
