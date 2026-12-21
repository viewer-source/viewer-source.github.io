// Editing offline a map whose file this browser does not keep (its picture may be kept, so the list does not grey it):
// the Edit window says in one line that the file is not kept and how to have it, never the browser's own error.
//   node tests/offline-edit.js [base address] [--local]
// --local: the editor of the working tree routed into the live page.
var mapAddr = require('./lib/map-id.js');
var settle = require('./lib/settle.js');   // waits for the page's pending work, the fixed time its limit
require('./lib/side-left.js');   // written for the Edit window in the list's place (Left)
var { chromium } = require('playwright'), path = require('path');
var M = require('./lib/messages.js');   // the editor's messages, wherever they are shown
var args = process.argv.slice(2), local = args.indexOf('--local') >= 0;
var base = args.filter(function (a) { return a[0] !== '-'; })[0] || 'https://viewer-source.github.io/';
var bad = 0;
function ok(what, v, more) { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + what + (more ? '  ' + more : '')); }
(async function () {
  var b = await chromium.launch(), ctx = await b.newContext({ viewport: { width: 1400, height: 900 } }), page = await ctx.newPage(), errs = [];
  page.on('pageerror', function (e) { errs.push(e.message); });
  if (local) {
    var ed = require('./editor-now.js')(path.join(__dirname, '..'));
    await page.route(/\/editor\/editor\.js/, function (r) { r.fulfill({ contentType: 'application/javascript', body: ed }); });
  }
  // the browser's offline state played by the page (navigator.onLine) and the map's own files cut off, as offline with
  // the worker keeping the page, the code and the picture but not the file; the code loaded first by editing another map
  await page.addInitScript(function () {
    Object.defineProperty(Navigator.prototype, 'onLine', { get: function () { return !window.__off; }, configurable: true });
  });
  var ID = 'test-colour-glycogen-muscle-sbgn', OTHER = 'test-glycolysis-sbgn';
  var ready = async function () {
    await page.waitForSelector('.m2-ri[data-win="edit"]', { state: 'attached', timeout: 30000 });
    await page.waitForFunction(function () { var i = document.getElementById('m2-img'); return i && i.style.visibility !== 'hidden'; }, null, { timeout: 30000 }).catch(function () {});
  };
  await page.goto(await mapAddr.url(base + '#' + OTHER), { waitUntil: 'load' }); await ready();
  await page.keyboard.press('e');
  await page.waitForFunction(function () { return document.querySelector('.m2-editing'); }, null, { timeout: 30000 }).catch(function () {});
  await settle(page, 3000);
  await page.keyboard.press('e'); await settle(page, 1500);
  await page.route(function (u) { return u.pathname.indexOf(ID) >= 0 && !/\.(svg|png)$|\/data\/|atlas-data\/[^/]+\.json$/.test(u.pathname); }, function (r) { r.abort('internetdisconnected'); });
  await page.route('https://api.github.com/**', function (r) { r.abort('internetdisconnected'); });
  await page.evaluate(function () { window.__off = true; dispatchEvent(new Event('offline')); });
  await page.evaluate(function (id) { location.hash = id; }, await mapAddr.hash(page, ID)); await ready(); await settle(page, 1500);
  await page.keyboard.press('e');
  await page.waitForFunction(function () { return !!window.m2Messages && / is not in this browser/.test(window.m2Messages.now()); }, null, { timeout: 20000 }).catch(function () {});
  var said = await M.status(page), how = await page.evaluate(function () { var l = window.m2Messages && window.m2Messages.list ? window.m2Messages.list() : []; return l.length ? l[l.length - 1].where : ''; });
  ok('the Edit window says the file is not kept offline', / is not in this browser\. Open it once online/.test(said), said);
  ok('it is a window, not a note', how === 'window', how);
  ok('no raw error in it', !/TypeError|Failed to fetch|service worker/.test(said));
  ok('no page error', !errs.length, errs.slice(0, 3).join(' | '));
  await b.close();
  console.log(bad ? bad + ' WRONG' : 'all ok');
  process.exit(bad ? 1 : 0);
})();
