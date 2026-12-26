// The side panels at the browser window's bottom: with Map description as a floating panel the map window reaches the
// window's bottom (m2-to-foot), and so do the panels beside it: the left panel (the list, Settings, the Edit window) and
// the Edit panel on the right, their content scrolling on under the edge, in every theme and with the icons on top or on
// the left, annotations and editing on either side; the themes that frame the panels (Manga, Cast iron) draw no line
// along that bottom, as the map window's edge is not drawn there. Below the map (the default) the windows taking the
// list's place reach as far as the list does.
//   node tests/panels-foot.js [page address] [--local]   (--local routes the working tree's viewer in)
var mapAddr = require('./lib/map-id.js');
var settle = require('./lib/settle.js');   // waits for the page's pending work, the fixed time its limit
var engine = require('playwright')[process.env.BROWSER || 'chromium'], path = require('path'), cp = require('child_process');
var NOISE = require('./lib/noise.js');
var URL0 = process.argv.slice(2).filter(function (a) { return a[0] !== '-'; })[0] || 'https://viewer-source.github.io/#test-glycolysis-sbgn';
var local = process.argv.indexOf('--local') > 0, here = path.join(__dirname, '..');
var THEMES = ['white', 'fog', 'linen-blue', 'washi', 'manga', 'manga-pale', 'cast-iron', 'dark-flat'];
function viewerHunks() {   // [old, new] pieces of the page's copy of the viewer changed since HEAD
  var d = cp.execFileSync('git', ['diff', '-U2', process.env.REV || 'HEAD', '--', '_includes/atlas-app.html'], { cwd: here, maxBuffer: 1 << 26 }).toString(), out = [];
  d.split(/\n(?=@@ )/).slice(1).forEach(function (h) {
    var o = [], n = [];
    h.split('\n').slice(1).forEach(function (l) { if (l[0] === ' ') { o.push(l.slice(1)); n.push(l.slice(1)); } else if (l[0] === '-') o.push(l.slice(1)); else if (l[0] === '+') n.push(l.slice(1)); });
    out.push([o.join('\n'), n.join('\n')]);
  });
  return out;
}
(async function () {
  var b = await engine.launch(), bad = 0, hunks = local ? viewerHunks() : [];
  var ok = function (what, v, more) { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + what + (more && !v ? '  ' + more : '')); };
  var url = await mapAddr.url(URL0), origin = new URL(url).origin;
  // the frames drawn along a panel's bottom: Manga's 2 px all round, Cast iron's dark rim on the right and the bottom
  var boxed = function (sh) { return /0px 0px 0px [\d.]+px inset|-2px -2px 0px/.test(sh || ''); };   // Manga's 2 px or Manga very light's 1.1 px
  for (var mtext of ['window', 'below']) for (var bar of ['top', 'left']) for (var side of ['right', 'left']) {
    var ctx = await b.newContext({ viewport: { width: 1300, height: 600 } }), page = await ctx.newPage(), errs = [];
    page.on('pageerror', function (e) { if (!NOISE.test(e.message)) errs.push(e.message); });
    if (local) await page.route(origin + '/**', async function (r) {
      if (r.request().resourceType() !== 'document') return r.continue();
      var res = await r.fetch(), t = await res.text(), miss = 0;
      hunks.forEach(function (h) { if (t.indexOf(h[0]) < 0) miss++; else t = t.replace(h[0], function () { return h[1]; }); });
      if (miss) console.log('WRONG the viewer\'s changes did not apply to the page (' + miss + ' of ' + hunks.length + ')');
      r.fulfill({ response: res, body: t, headers: Object.assign({}, res.headers(), { 'content-type': 'text/html; charset=utf-8' }) });
    });
    await page.goto(url, { waitUntil: 'load' });
    await page.waitForSelector('.m2-ri[data-win="set"]', { timeout: 30000 }); await settle(page, 2000);
    var openSet = async function () { if (!(await page.$eval('#m2-setwin', function (x) { return !!x.offsetParent; }))) { await page.click('.m2-ri[data-win="set"]'); await settle(page, 300); } };
    await openSet();
    await page.$eval('#m2-set-mtext', function (s, v) { s.value = v; s.dispatchEvent(new Event('change')); }, mtext); await settle(page, 300); await openSet();
    await page.evaluate(function (a) { var x = document.querySelector('#m2-set-bar [data-bar="' + a + '"]'); if (x) x.click(); }, bar); await settle(page, 300); await openSet();
    await page.evaluate(function (a) { var x = document.querySelector('#m2-set-side [data-side="' + a + '"]'); if (x) x.click(); }, side); await settle(page, 300); await openSet();
    var tag = mtext + ', icons ' + bar + ', annotations and editing ' + side + ': ';
    for (var th of THEMES) {
      await openSet(); await page.selectOption('#m2-set-theme', th); await settle(page, 200);
      var r = await page.evaluate(function () {
        var s = document.getElementById('m2-setwin'); s.scrollTop = 1e5;
        var R = function (q) { var e = document.querySelector(q); if (!e || !e.offsetParent) return null; return { b: e.getBoundingClientRect().bottom, sh: getComputedStyle(e).boxShadow + ' ' + getComputedStyle(e, '::after').boxShadow }; };   // a frame drawn over the contents (Manga's ::after) counted too
        var list = document.getElementById('m2-list');
        return { win: innerHeight, foot: document.querySelector('.m2').classList.contains('m2-to-foot'), nav: R('.m2-nav'), set: R('#m2-setwin'), view: R('#m2-view'), long: s.scrollHeight > s.clientHeight, listFoot: parseFloat(list.style.maxHeight) || 0 };
      });
      var j = JSON.stringify(r);
      if (mtext === 'window') {
        ok(tag + th + ': the map window to the bottom (m2-to-foot)', r.foot && r.view.b >= r.win - 0.01, j);
        ok(tag + th + ': the left panel to the bottom', r.nav && r.nav.b >= r.win - 0.01, j);
        ok(tag + th + ': Settings, longer than the window, scrolled to its end, runs on under the bottom', r.long && r.set && r.set.b >= r.win - 0.01, j);
        ok(tag + th + ': no frame drawn along the bottom of the panel or the map window', !boxed(r.nav && r.nav.sh) && !boxed(r.view.sh), j);
      } else {
        ok(tag + th + ': Settings as far down as the map window', r.set && r.set.b >= Math.min(r.win, r.view.b) - 0.01, j);
      }
    }
    // the Edit window: on the right in a panel of its own, on the left in Settings' place
    await page.setViewportSize({ width: 1300, height: 440 });   // short, so the Edit window is longer than the room
    await page.click('.m2-ri[data-win="edit"]'); await settle(page, 600);
    var e = await page.evaluate(function () {
      var right = !!document.querySelector('#m2-epanel #m2-editwin'), box = right ? document.getElementById('m2-epanel-in') : document.getElementById('m2-editwin'), panel = right ? document.getElementById('m2-epanel') : document.querySelector('.m2-nav');
      box.scrollTop = 1e5;
      return { win: innerHeight, right: right, box: box.getBoundingClientRect().bottom, long: box.scrollHeight > box.clientHeight, panel: panel.getBoundingClientRect().bottom, sh: getComputedStyle(panel).boxShadow, view: document.getElementById('m2-view').getBoundingClientRect().bottom };
    });
    ok(tag + 'the Edit window ' + (side === 'right' ? 'on the right' : 'in the list\'s place'), e.right === (side === 'right'), JSON.stringify(e));
    var foot = mtext === 'window' ? e.win : Math.min(e.win, e.view);
    ok(tag + 'the Edit window, longer than the window, runs on to the bottom', e.long && e.box >= foot - 0.01 && e.panel >= foot - 0.01, JSON.stringify(e));
    ok(tag + 'no page errors', !errs.length, errs.slice(0, 3).join(' | '));
    await ctx.close();
  }
  await b.close();
  console.log(bad ? bad + ' wrong' : 'all ok');
  process.exit(bad ? 1 : 0);
})().catch(function (e) { console.log('WRONG ' + (e && e.stack || e)); process.exit(1); });
