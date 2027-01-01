// Adding maps at the edges (release review D and A, wave 2), no token: the maps kept in this browser.
//   rows:   a refused file's row shows its whole name, the reason on a line under it, in the error colour (D3, D4)
//   node tests/list-add-edges.js [base address] [--local] [--part=rows,...] [--pic=<dir>]
// --local: the editor and the viewer of the working tree routed into the live page (as tests/add-files.js).
var mapAddr = require('./lib/map-id.js');
var settle = require('./lib/settle.js');
require('./lib/side-left.js');
var { chromium } = require('playwright'), path = require('path'), cp = require('child_process'), clip = require('./lib/clip.js');
var base = process.argv[2] && process.argv[2][0] !== '-' ? process.argv[2] : 'https://viewer-source.github.io/';
var local = process.argv.indexOf('--local') > 0, here = path.join(__dirname, '..');
var partArg = process.argv.filter(function (x) { return /^--part=/.test(x); })[0], parts = partArg ? partArg.slice(7).split(',') : null;
var want = function (p) { return !parts || parts.indexOf(p) >= 0; };
var picArg = process.argv.filter(function (x) { return /^--pic=/.test(x); })[0], picDir = picArg ? picArg.slice(6) : null;   // --pic=<dir>: a picture of the list at each part's end, for the book
async function pic(page, name) { if (picDir) { require('fs').mkdirSync(picDir, { recursive: true }); await page.screenshot({ path: path.join(picDir, name + '.png'), clip: { x: 0, y: 0, width: 340, height: 300 } }); } }
function viewerHunks() {
  var d = cp.execFileSync('git', ['diff', '-U2', process.env.REV || 'HEAD', '--', '_includes/atlas-app.html'], { cwd: here, maxBuffer: 1 << 26 }).toString();
  return d.split(/\n(?=@@ )/).slice(1).map(function (h) {
    var o = [], n = [];
    h.split('\n').slice(1).forEach(function (l) { if (l[0] === ' ') { o.push(l.slice(1)); n.push(l.slice(1)); } else if (l[0] === '-') o.push(l.slice(1)); else if (l[0] === '+') n.push(l.slice(1)); });
    return [o.join('\n'), n.join('\n')];
  });
}
var bad = 0, ok = function (what, v, more) { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + what + (more ? '  ' + more : '')); };
var ed = local ? require('./editor-now.js')(here) : null, hunks = local ? viewerHunks() : [];
async function open(ctx, hash) {   // a page of the site (the working tree's with --local), the list shown
  var page = await ctx.newPage(), errs = [], said = [];
  page.on('pageerror', function (e) { errs.push(e.message); });
  page.on('dialog', function (d) { said.push(d.message()); d.accept().catch(function () {}); });
  if (local) {
    await page.route(/\/editor\/editor\.js/, function (r) { r.fulfill({ contentType: 'application/javascript', body: ed }); });
    await page.route(function (u) { return u.href.split('#')[0] === base.split('#')[0]; }, async function (r) {
      var res = await r.fetch(), t = await res.text();
      hunks.forEach(function (h) { if (t.indexOf(h[0]) >= 0) t = t.replace(h[0], function () { return h[1]; }); });
      r.fulfill({ response: res, body: t, headers: Object.assign({}, res.headers(), { 'content-type': 'text/html; charset=utf-8' }) });
    });
  }
  await page.goto(await mapAddr.url(base + (hash || '#test-glycolysis-graphml')), { waitUntil: 'load' });
  await page.waitForSelector('.m2-ri[data-win="edit"]', { state: 'attached', timeout: 30000 }); await settle(page, 3000);
  await listShown(page);
  page.errs = errs; page.said = said;
  return page;
}
async function listShown(page) {
  if (!(await page.$('#m2-list .m2-map:visible'))) await page.click('.m2-ri[data-win="list"]');
  await page.waitForSelector('#m2-list .m2-map', { state: 'visible', timeout: 30000 });
}
async function pick(page, files, wait) {   // Add map from file, the files given as { name, buffer }
  await listShown(page);
  await clip.menuOn(page, '');
  var ch = page.waitForEvent('filechooser');
  await page.click('.m2-cx button:text-is("Add map from file")');
  await (await ch).setFiles(files.map(function (f) { return { name: f.name, mimeType: f.type || 'text/xml', buffer: f.buffer }; }));
  await settle(page, wait || 6000);
}
var names = function (page) { return page.$$eval('#m2-list .m2-map .m2-name', function (l) { return l.map(function (x) { return x.textContent; }); }); };
(async function () {
  var b = await chromium.launch();
  if (want('rows')) {
    var ctx = await b.newContext({ viewport: { width: 1400, height: 900 } }), page = await open(ctx);
    var long = 'a-broken-file-with-a-long-name.graphml';
    await pick(page, [{ name: long, buffer: Buffer.from('not a map') }]);
    var r = await page.evaluate(function () {
      var row = document.querySelector('#m2-list .m2-wait-bad');
      if (!row) return null;
      var n = row.querySelector('.m2-name'), w = row.querySelector('.m2-wait-why'), probe = document.createElement('span');
      probe.style.color = 'var(--m2-error)'; row.appendChild(probe); var err = getComputedStyle(probe).color; probe.remove();
      return { name: n.textContent, whole: n.scrollWidth <= n.clientWidth + 1, under: w.getBoundingClientRect().top >= n.getBoundingClientRect().bottom - 1, colour: getComputedStyle(row).color, err: err, why: w.textContent };
    });
    ok('rows: the refused file has its red row', !!r, JSON.stringify(r));
    if (r) {
      ok('rows: its whole name shown (D3)', r.whole && r.name === long.replace(/\.graphml$/, ''), JSON.stringify(r));
      ok('rows: the reason on a line under the name (D3)', r.under, r.why);
      ok('rows: the row in the error colour (D4)', r.colour === r.err, r.colour + ' against ' + r.err);
    }
    await pic(page, 'rows');
    ok('rows: no script errors', !page.errs.length, page.errs.join(' | '));
    await ctx.close();
  }
  await b.close();
  console.log(bad ? bad + ' WRONG' : 'all ok'); process.exit(bad ? 1 : 0);
})();
