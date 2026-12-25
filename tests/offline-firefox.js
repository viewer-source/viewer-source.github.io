// Offline in Firefox (by default on Glycolysis of the CellDesigner samples, a map a visitor sees in the list): the map shown has its file kept, opened by its address or from the list, and editing it with the
// connection cut opens the editor, with navigator.onLine false and held true (Firefox on a Mac keeps it true with
// Wi-Fi off), staying on the page and after a reload. Live, with the site's worker, in Playwright's Firefox.
//   PLAYWRIGHT_BROWSERS_PATH=<folder with Playwright's Firefox> node tests/offline-firefox.js [base address] [--map=<id>]
// Each run starts from an empty profile. Behind a proxy with its own certificate authority (CA_BUNDLE, a PEM file),
// the authority is put into that profile with certutil, as Firefox refuses a worker on a site it does not trust.
var mapAddr = require('./lib/map-id.js');
var settle = require('./lib/settle.js');   // waits for the page's pending work, the fixed time its limit
require('./lib/side-left.js');   // written for the Edit window in the list's place (Left)
var { firefox } = require('playwright'), fs = require('fs'), os = require('os'), path = require('path'), cp = require('child_process');
var args = process.argv.slice(2);
var base = args.filter(function (a) { return a[0] !== '-'; })[0] || 'https://viewer-source.github.io/';
var ID = (args.filter(function (a) { return /^--map=/.test(a); })[0] || '--map=glycolysis').slice(6);
var bad = 0;
function ok(what, v, more) { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + what + (more ? '  ' + more : '')); }

function profile() {
  var dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ff-offline-'));
  var ca = process.env.CA_BUNDLE;
  if (ca && fs.existsSync(ca)) {
    cp.execFileSync('certutil', ['-N', '-d', 'sql:' + dir, '--empty-password']);
    fs.readFileSync(ca, 'utf8').split(/(?=-----BEGIN CERTIFICATE-----)/).filter(function (c) { return /BEGIN CERT/.test(c); }).forEach(function (c, i) {
      var f = path.join(dir, 'ca-' + i + '.pem');
      fs.writeFileSync(f, c);
      try { cp.execFileSync('certutil', ['-A', '-d', 'sql:' + dir, '-n', 'ca-' + i, '-t', 'C,,', '-i', f], { stdio: 'ignore' }); } catch (e) {}
      fs.unlinkSync(f);
    });
  }
  return dir;
}
function keptOf(page, id) {
  return page.evaluate(function (id) {
    return caches.keys().then(function (ns) { return Promise.all(ns.map(function (n) { return caches.open(n).then(function (c) { return c.keys(); }); })); })
      .then(function (a) { return [].concat.apply([], a).map(function (q) { return new URL(q.url).pathname; }).filter(function (p) { return p.indexOf(id) >= 0; }); });
  }, id);
}
async function fileKept(page, id, ms) {
  var t = Date.now(), k = [];
  while (Date.now() - t < ms) {
    k = await keptOf(page, id);
    if (k.some(function (p) { return /^\/downloads\/.*\.(xml|graphml|sbgn)$/.test(p); })) return { at: Date.now() - t, k: k };
    await settle(page, 1000);
  }
  return { at: -1, k: k };
}

// how: 'address' or 'list'; onLine: 'false' (the browser's own) or 'true' (held); after: 'stay' or 'reload'
async function run(how, onLine, after) {
  var name = how + ', navigator.onLine ' + onLine + ', ' + after;
  var ctx = await firefox.launchPersistentContext(profile(), { viewport: { width: 1400, height: 900 } });
  await ctx.addInitScript(function (held) {
    try { localStorage.setItem('atlas-sw-test', '1'); } catch (e) {}
    if (held) Object.defineProperty(Navigator.prototype, 'onLine', { get: function () { return true; }, configurable: true });
  }, onLine === 'true');
  var page = ctx.pages()[0] || await ctx.newPage(), errs = [];
  page.on('pageerror', function (e) { errs.push(e.message); });
  await page.goto(await mapAddr.url(base + (how === 'address' ? '#' + ID : '')), { waitUntil: 'load' });
  await page.waitForFunction(function () { return navigator.serviceWorker && navigator.serviceWorker.controller; }, null, { timeout: 30000 }).catch(function () {});
  ok(name + ': a worker controls the page', await page.evaluate(function () { return !!(navigator.serviceWorker && navigator.serviceWorker.controller); }));
  if (how === 'list') {
    var row = '#m2-list .m2-map[data-key~="' + ID + '"]';
    await page.waitForSelector('#m2-list .m2-group', { timeout: 30000 });
    if (!(await page.isVisible(row))) {   // in a closed folder (the list opens the first map's alone, a shut one holds no rows): its arrow pressed, as a person opens it
      var g = await page.evaluate(function (id) { return fetch('/index.json').then(function (r) { return r.json(); }).then(function (l) { var m = l.filter(function (x) { return x.id === id; })[0]; return m ? m.group : ''; }); }, ID);
      var parts = String(g).split('/');
      for (var i = 1; i <= parts.length; i++) { var hd = '#m2-list .m2-group.m2-shut[data-group=' + JSON.stringify(parts.slice(0, i).join('/')) + '] .m2-gx'; if (await page.$(hd)) { await page.click(hd); await settle(page, 500); } }
    }
    await page.waitForSelector(row, { timeout: 30000 });
    await page.click(row);
  }
  var f = await fileKept(page, ID, 60000);
  ok(name + ': the map\'s file kept', f.at >= 0, f.at >= 0 ? 'in ' + Math.round(f.at / 1000) + ' s' : f.k.join(', '));
  await ctx.setOffline(true);
  if (after === 'reload') {
    await page.reload({ waitUntil: 'load' }).catch(function () {});
    await page.waitForSelector('.m2-ri[data-win="edit"]', { state: 'attached', timeout: 30000 }).catch(function () {});
    await settle(page, 3000);
  }
  await page.mouse.click(700, 450);
  await page.keyboard.press('e');
  await page.waitForFunction(function () { return document.querySelector('.m2-editing'); }, null, { timeout: 20000 }).catch(function () {});
  var st = await page.evaluate(function () { return { editing: !!document.querySelector('.m2-editing'), said: window.m2Messages ? window.m2Messages.now() : '' }; });
  ok(name + ': offline, Edit opens the editor', st.editing && !/cannot be edited/.test(st.said), st.said);
  ok(name + ': no page error', !errs.length, errs.slice(0, 3).join(' | '));
  await ctx.close();
}

(async function () {
  await run('address', 'false', 'stay');
  await run('list', 'true', 'stay');
  await run('list', 'true', 'reload');
  console.log(bad ? bad + ' WRONG' : 'all ok');
  process.exit(bad ? 1 : 0);
})();
