// Manga's frames (notes/themes.md, Manga's seams): with the icons on the left, the seam between the icon column and the
// left panel is as wide as the seam between the left panel and the map window, whatever window the panel shows (the
// list, Search, Settings, Edit, Info) and at two screen densities; the windows inside the panel and the map's drawing
// cover no frame. Counted in the screen's pixels of the frame grey #8d8d8d across each seam, a pixel apart allowed.
//   node tests/manga-seams.js [base address] [--local]   (--local routes the working tree's viewer in)
var idle = require('./lib/settle.js');
require('./lib/all-themes.js');   // Manga and any theme not offered to visitors, tried on in every page
var { chromium } = require('playwright'), path = require('path'), cp = require('child_process');
var base = process.argv.slice(2).filter(function (a) { return a[0] !== '-'; })[0] || 'https://viewer-source.github.io/';
var local = process.argv.indexOf('--local') > 0, here = path.join(__dirname, '..');
var MAP = 'bfgs043h';   // Vitamin K cycle, warfarin on VKORC1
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
  var b = await chromium.launch(), bad = 0, errs = [];
  var ok = function (what, v, more) { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + what + (more ? '  ' + more : '')); };
  for (var dpr of [2, 1.6]) {
    var ctx = await b.newContext({ viewport: { width: 1250, height: 760 }, deviceScaleFactor: dpr }), page = await ctx.newPage();
    page.on('pageerror', function (e) { errs.push(e.message); });
    if (local) {
      var hunks = viewerHunks();
      if (!hunks.length) console.log('--local: no change to the page against ' + (process.env.REV || 'HEAD') + ': the live page is the one tested');
      await page.route(function (u) { return u.href.split('#')[0].split('?')[0] === base; }, async function (r) {
        var res = await r.fetch(), t = await res.text(), miss = 0;
        hunks.forEach(function (h) {
          if (t.indexOf(h[0]) >= 0) { t = t.replace(h[0], function () { return h[1]; }); return; }
          // a line with Liquid ({{ }}, {% %}, an {% if %} block): what Jekyll made of each taken as it is on the page
          var blk = /\{% if [\s\S]*?\{% endif %\}|\{\{[\s\S]*?\}\}|\{%[\s\S]*?%\}/g, esc = function (s) { return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); };
          var re = new RegExp(h[0].split(blk).map(esc).join('([\\s\\S]*?)')), m = t.match(re);
          if (!m) { miss++; return; }
          var i = 0; t = t.replace(re, function () { return h[1].replace(blk, function () { return m[++i]; }); });
        });
        if (miss) console.log('WRONG the viewer\'s changes did not apply to the page (' + miss + ' of ' + hunks.length + ')');
        r.fulfill({ response: res, body: t, headers: Object.assign({}, res.headers(), { 'content-type': 'text/html; charset=utf-8' }) });
      });
    }
    await page.goto(base); await page.evaluate(function (th) { localStorage.setItem('atlas-theme', th); localStorage.setItem('atlas-icon-bar', 'left'); }, process.env.THEME || 'manga');
    await page.goto(base + '#' + MAP); await page.reload(); await page.waitForSelector('.m2-ri[data-win="set"]', { timeout: 30000 }); await idle(page, 2500);
    for (var w of ['list', 'search', 'set', 'edit']) {
      var sel = '.m2-ri[data-win="' + w + '"] >> visible=true';
      if (!(await page.locator(sel).count())) { ok('density ' + dpr + ': the icon ' + w + ' shown', false); continue; }
      if (w !== 'list') { await page.click(sel); await idle(page, w === 'edit' ? 3500 : 700); }
      var g = await page.evaluate(function () { var n = document.querySelector('.m2-nav').getBoundingClientRect(); return { l: n.left, r: n.right, y: n.top + n.height * 0.6 }; });
      var buf = await page.screenshot({ clip: { x: 0, y: Math.round(g.y), width: Math.round(g.r) + 12, height: 1 }, scale: 'device' });
      var px = await page.evaluate(async function (b64) {   // the frame grey's pixels within 6 page pixels of each seam
        var im = new Image(); im.src = 'data:image/png;base64,' + b64; await im.decode();
        var c = document.createElement('canvas'); c.width = im.width; c.height = 1; var x = c.getContext('2d'); x.drawImage(im, 0, 0);
        return Array.from(x.getImageData(0, 0, im.width, 1).data);
      }, buf.toString('base64'));
      var grey = function (from, to) { var n = 0; for (var i = Math.max(0, Math.round(from * dpr)); i < Math.min(px.length / 4, Math.round(to * dpr)); i++) { var r = px[i * 4], gg = px[i * 4 + 1], bb = px[i * 4 + 2]; if (Math.abs(r - 141) < 30 && Math.abs(gg - 141) < 30 && Math.abs(bb - 141) < 30) n++; } return n; };
      var left = grey(g.l - 6, g.l + 6), right = grey(g.r - 6, g.r + 6);
      ok('density ' + dpr + ', ' + w + ': the icon column\'s seam as wide as the map window\'s', left > 0 && Math.abs(left - right) <= 1, left + ' and ' + right + ' screen pixels');
    }
    await ctx.close();
  }
  ok('no script errors', !errs.length, errs.slice(0, 3).join(' | '));
  await b.close();
  console.log(bad ? bad + ' wrong' : 'all ok'); process.exit(bad ? 1 : 0);
})();
