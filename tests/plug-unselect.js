// An item chosen on the map is let go when the right panel turns to Overlays: its record no longer shows, so the pin
// goes too; the same when the item was chosen while Overlays showed and the panel turned back to Overlays.
//   node tests/plug-unselect.js [base] [--local]
//   --local: the working tree's atlas-app.html (its changes since origin/main, or REV) routed in
var mapAddr = require('./lib/map-id.js');
var settle = require('./lib/settle.js');
var { chromium } = require('playwright'), path = require('path'), cp = require('child_process');
var args = process.argv.slice(2), local = args.indexOf('--local') >= 0, here = path.join(__dirname, '..');
var base = args.filter(function (a) { return a[0] !== '-'; })[0] || 'https://viewer-source.github.io/', MAP = 'test-enos-celldesigner';
function liquid(s) { return s.replace(/\{\{ include\.\w+ \| default: "([^"]*)" \}\}/g, '$1'); }
function viewerHunks() {
  var d = cp.execFileSync('git', ['diff', '-U2', process.env.REV || 'origin/main', '--', '_includes/atlas-app.html'], { cwd: here, maxBuffer: 1 << 26 }).toString();
  return d.split(/\n(?=@@ )/).slice(1).map(function (h) {
    var o = [], n = [];
    h.split('\n').slice(1).forEach(function (l) { if (l[0] === ' ') { o.push(l.slice(1)); n.push(l.slice(1)); } else if (l[0] === '-') o.push(l.slice(1)); else if (l[0] === '+') n.push(l.slice(1)); });
    return [liquid(o.join('\n')), liquid(n.join('\n'))];
  });
}
(async function () {
  var b = await chromium.launch(), ctx = await b.newContext({ viewport: { width: 1500, height: 950 } }), errs = [], bad = 0;
  var page = await ctx.newPage();
  var ok = function (what, v, more) { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + what + (more && !v ? '  ' + more : '')); };
  page.on('pageerror', function (e) { errs.push(e.message); });
  if (local) {
    var hunks = viewerHunks();
    await page.route(function (u) { return u.origin + u.pathname === new URL(base).origin + new URL(base).pathname; }, async function (route) {
      var r = await route.fetch(), t = await r.text(), miss = 0;
      hunks.forEach(function (h) { if (t.indexOf(h[0]) < 0) miss++; else t = t.replace(h[0], function () { return h[1]; }); });
      if (miss) console.log('local: ' + miss + ' of ' + hunks.length + ' hunks not found in the live page');
      await route.fulfill({ response: r, body: t });
    });
  }
  var state = function () {
    return page.evaluate(function () {
      var pin = document.getElementById('m2-pin'), h = document.querySelector('#m2-info > .m2-info-head h3');
      return { pin: getComputedStyle(pin).display !== 'none', head: h && h.offsetParent ? h.textContent : '', ovl: !!document.querySelector('#m2-info .m2-ov-head') };
    });
  };
  var plug = async function () { await page.click('#m2-rail .m2-ri[data-win="plug"]'); await page.waitForSelector('#m2-info .m2-ov-head', { timeout: 20000 }).catch(function () {}); await settle(page, 500); return state(); };
  var choose = async function () {   // a click on the drawing until a molecule's record shows with the pin
    var r = await page.locator('#m2-img').boundingBox();
    for (var i = 1; i < 12; i++) for (var j = 1; j < 12; j++) {
      await page.mouse.click(r.x + r.width * i / 12, r.y + r.height * j / 12); await settle(page, 150);
      var s = await state(); if (s.pin && s.head && !/Overlays/.test(s.head)) return s;
    }
    return state();
  };
  await page.goto(await mapAddr.url(base + '#' + MAP), { waitUntil: 'load' });
  await page.waitForFunction(function () { return /\.svg|^blob:/.test(document.getElementById('m2-img').src || ''); }, null, { timeout: 30000 }); await settle(page, 1500);
  var s = await choose();
  ok('an item chosen: its record and the pin show (' + s.head + ')', s.pin && s.head && !s.ovl, JSON.stringify(s));
  s = await plug();
  ok('Overlays pressed: the panel shows Overlays and the pin is gone', s.ovl && !s.pin, JSON.stringify(s));
  s = await choose();
  ok('an item chosen while Overlays was open: its record and the pin show', s.pin && s.head && !s.ovl, JSON.stringify(s));
  s = await plug();
  ok('Overlays pressed again: Overlays shows and the pin is gone', s.ovl && !s.pin, JSON.stringify(s));
  ok('no page errors', !errs.length, errs.join(' | '));
  await b.close();
  console.log(bad ? bad + ' WRONG' : 'all ok');
  process.exit(bad ? 1 : 0);
})();
