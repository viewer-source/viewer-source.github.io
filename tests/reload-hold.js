// The developer window's Reloads tick (dev/looks.js, atlas-dev-smooth-reload): a reload in both states, each frame
// looked at from the page's start (book viewer/reload-blinks-15). Ticked: the page stays unpainted (html.m2-hold) until
// its map's picture is in, or the 0.4 s limit has passed (from the hold's start, or the page's parse if later), so no
// half-built frame is seen.
// Not ticked (everyone's default): the page is painted as it is built, before its map. The network and the processor
// are slowed so the map cannot be in at the first frame. Frames before the viewer's first script runs (the site's header
// parsed above it) are said, not counted. No script error.
//   node tests/reload-hold.js [address] [--local]
// --local: the viewer of the working tree routed into the live page (the page's changes since REV, default HEAD)
var { chromium } = require('playwright'), path = require('path'), cp = require('child_process');
var url = process.argv.slice(2).filter(function (a) { return a[0] !== '-'; })[0] || 'https://viewer-source.github.io/';
var local = process.argv.indexOf('--local') > 0, here = path.join(__dirname, '..');
function viewerHunks() {
  var d = cp.execFileSync('git', ['diff', '-U2', process.env.REV || 'HEAD', '--', '_includes/atlas-app.html'], { cwd: here, maxBuffer: 1 << 26 }).toString(), out = [];
  d.split(/\n(?=@@ )/).slice(1).forEach(function (h) {
    var o = [], n = [];
    h.split('\n').slice(1).forEach(function (l) { if (l[0] === ' ') { o.push(l.slice(1)); n.push(l.slice(1)); } else if (l[0] === '-') o.push(l.slice(1)); else if (l[0] === '+') n.push(l.slice(1)); });
    out.push([o.join('\n'), n.join('\n')]);
  });
  return out;
}
(async function () {
  var b = await chromium.launch(), ctx = await b.newContext({ viewport: { width: 1440, height: 900 } }), page = await ctx.newPage(), bad = 0, errs = [];
  page.on('pageerror', function (e) { errs.push(e.message); });
  var ok = function (what, v, more) { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + what + (more ? '  ' + more : '')); };
  if (local) {
    var hunks = viewerHunks();
    await page.route(function (u) { return u.href.split('#')[0] === url.split('#')[0]; }, async function (r) {
      var res = await r.fetch(), t = await res.text(), miss = 0;
      hunks.forEach(function (h) { if (t.indexOf(h[0]) < 0) miss++; else t = t.replace(h[0], function () { return h[1]; }); });
      if (miss) { bad++; console.log('WRONG the viewer\'s changes did not apply to the page (' + miss + ' of ' + hunks.length + ')'); }
      r.fulfill({ response: res, body: t, headers: Object.assign({}, res.headers(), { 'content-type': 'text/html; charset=utf-8' }) });
    });
  }
  await page.addInitScript(function () {   // each frame: painted or held, the map's picture in or not, time since the page was parsed
    window.__frames = []; var parsed = null;
    document.addEventListener('DOMContentLoaded', function () { parsed = performance.now(); });
    (function look() {
      var t = performance.now(), im = document.getElementById('m2-img');
      if (document.documentElement) window.__frames.push({ t: Math.round(t), app: !!window.m2Shown, held: document.documentElement.classList.contains('m2-hold'), pic: !!(im && im.complete && im.naturalWidth > 0 && im.style.visibility !== 'hidden'), sinceParsed: parsed == null ? null : Math.round(t - parsed) });
      if (t < 8000) requestAnimationFrame(look);
    })();
  });
  await page.goto(url, { waitUntil: 'load' });
  await page.waitForTimeout(1500);
  var cdp = await ctx.newCDPSession(page);
  await cdp.send('Network.enable');
  var slow = async function (on) {
    await cdp.send('Network.emulateNetworkConditions', on ? { offline: false, latency: 150, downloadThroughput: 1.5e6, uploadThroughput: 5e5 } : { offline: false, latency: 0, downloadThroughput: -1, uploadThroughput: -1 });
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: on ? 4 : 1 });
  };
  var reload = async function (tick) {
    await page.evaluate(function (v) { if (v) localStorage.setItem('atlas-dev-smooth-reload', '1'); else localStorage.removeItem('atlas-dev-smooth-reload'); }, tick);
    await slow(true);
    await page.reload({ waitUntil: 'load' });
    await page.waitForFunction(function () { var f = window.__frames; return f && f.length && f[f.length - 1].pic; }, null, { timeout: 60000 }).catch(function () {});
    await page.waitForTimeout(500);
    await slow(false);
    return page.evaluate(function () { return window.__frames; });
  };
  // frames before the viewer's first script (the site's header above it parsed, nothing else) are not the hold's: said, not counted
  var on = await reload(true), pre = on.filter(function (f) { return !f.app; }).length; on = on.filter(function (f) { return f.app; });
  console.log('info  ticked: ' + pre + ' frames before the viewer\'s first script ran (only the site\'s header parsed then)');
  var firstOn = on.filter(function (f) { return !f.held; })[0];
  // the limit (atlas-app.html, top): 0.4 s from the hold's start, or the page's parse if that ends later
  var t0 = on.length ? on[0].t : 0, half = on.filter(function (f) { return !f.held && !f.pic && !(f.t - t0 >= 380 && f.sinceParsed != null); });
  ok('ticked: the page held from the viewer\'s first script', on.length > 0 && on[0].held, on.length ? JSON.stringify(on[0]) : 'no frame');
  ok('ticked: no half-built frame within the 0.4 s limit', firstOn && half.length === 0, half.length + ' such frames; first painted ' + JSON.stringify(firstOn));
  var off = await reload(false), firstOff = off.filter(function (f) { return !f.held; })[0], picAt = off.filter(function (f) { return f.pic; })[0];
  ok('not ticked: never held', off.every(function (f) { return !f.held; }), off.filter(function (f) { return f.held; }).length + ' held frames');
  ok('not ticked: the page painted before its map', firstOff && picAt && firstOff.t < picAt.t, 'first painted at ' + (firstOff && firstOff.t) + ' ms, the map at ' + (picAt && picAt.t) + ' ms');
  await page.evaluate(function () { localStorage.removeItem('atlas-dev-smooth-reload'); });
  ok('no script error', errs.length === 0, errs.slice(0, 3).join(' | '));
  await b.close();
  console.log(bad ? bad + ' WRONG' : 'all ok');
  process.exit(bad ? 1 : 0);
})();
