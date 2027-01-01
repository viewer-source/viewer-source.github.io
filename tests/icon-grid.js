// The row of icons stands on the Edit window's grid: each icon's centre over the centre of the tool and of the palette's
// glyph in its column (Undo under Maps, Redo under Search, ...), at the panel's usual width and widened, the ? apart: at
// the end of the tools' line when they hold one line (book viewer/interface-recipe-3); the line under
// the icons keeps its place (it meets the list's lit row); the icons keep their 21 px drawing.
// Book: book/icon-alignment-1.md.
//   node tests/icon-grid.js [base] [--local]
//   --local: the working tree's look-view.css and atlas-app.html (their changes since origin/main, or REV) routed into
//   the live style files that include them (picker/*.css) and the page
var { chromium } = require('playwright'), path = require('path'), cp = require('child_process');
var args = process.argv.slice(2), local = args.indexOf('--local') >= 0, here = path.join(__dirname, '..');
var base = args.filter(function (a) { return a[0] !== '-'; })[0] || 'https://viewer-source.github.io/', MAP = 'pz65q4br';
function hunks() {
  var d = cp.execFileSync('git', ['diff', '-U2', process.env.REV || 'origin/main', '--', '_includes/look-view.css', '_includes/atlas-app.html'], { cwd: here, maxBuffer: 1 << 26 }).toString();
  return d.split(/\n(?=@@ )/).slice(1).map(function (h) {
    var o = [], n = [];
    h.split('\n').slice(1).forEach(function (l) { if (l[0] === ' ') { o.push(l.slice(1)); n.push(l.slice(1)); } else if (l[0] === '-') o.push(l.slice(1)); else if (l[0] === '+') n.push(l.slice(1)); });
    return [o.join('\n'), n.join('\n')];
  });
}
(async function () {
  var b = await chromium.launch(), bad = 0;
  var ok = function (what, v, more) { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + what + (more && !v ? '  ' + more : '')); };
  for (var w of [null, 300]) {
    var ctx = await b.newContext({ viewport: { width: 1000, height: 800 } });
    if (w) await ctx.addInitScript(function (w) { try { localStorage.setItem('atlas-list-width:' + location.pathname, String(w)); } catch (e) {} }, w);
    var page = await ctx.newPage();
    if (local) {
      var hs = hunks();
      await page.route(function (u) { return u.origin === new URL(base).origin && (u.pathname === new URL(base).pathname || /\/picker\/[^/]+\.css$/.test(u.pathname)); }, async function (route) {
        var r = await route.fetch(), t = await r.text(), miss = 0;
        hs.forEach(function (h) { if (t.indexOf(h[0]) < 0) miss++; else t = t.replace(h[0], function () { return h[1]; }); });
        if (miss && /default-edit\.css/.test(route.request().url())) console.log('local: ' + miss + ' of ' + hs.length + ' hunks not found in default-edit.css');
        await route.fulfill({ response: r, body: t });
      });
    }
    await page.goto(base + '#' + MAP, { waitUntil: 'networkidle' });
    await page.waitForSelector('#m2-rail .m2-ri[data-win="edit"]', { state: 'visible', timeout: 30000 });
    var lineView = await page.evaluate(function () { var r = document.getElementById('m2-rail').getBoundingClientRect(); return r.x; });
    await page.click('#m2-rail .m2-ri[data-win="edit"]');
    await page.waitForSelector('#m2-editwin .m2-ed-palette button[data-make]', { state: 'visible', timeout: 30000 });
    await page.waitForTimeout(500);
    var m = await page.evaluate(function () {
      var c = function (e) { var r = e.getBoundingClientRect(); return { c: r.x + r.width / 2, t: r.top, sw: e.querySelector('svg') ? e.querySelector('svg').getBoundingClientRect().width : 0 }; };
      var first = function (sel) { var a = [].slice.call(document.querySelectorAll(sel)).filter(function (e) { return e.offsetWidth; }).map(c); return a.filter(function (x) { return Math.abs(x.t - a[0].t) < 2; }); };
      return { rail: first('#m2-rail .m2-ri'), tools: first('#m2-editwin .m2-ed-tools > button:not(#m2-ed-help)'), help: (function () { var h = document.getElementById('m2-ed-help'), r = h.getBoundingClientRect(), t = [].slice.call(h.parentNode.querySelectorAll(':scope > button')).filter(function (e) { return e.offsetWidth; }), p = t[t.length - 2].getBoundingClientRect(), q = t[t.length - 3].getBoundingClientRect(); return { last: t[t.length - 1] === h, one: Math.abs(p.top - r.top) < 2, step: +(r.left - p.right - (p.left - q.right)).toFixed(2) }; })(), pal: first('#m2-editwin .m2-ed-palette button[data-make]'),
        line: document.getElementById('m2-rail').getBoundingClientRect().x, zoom: parseFloat(getComputedStyle(document.documentElement).zoom) || 1 };
    });
    var at = w ? 'widened' : 'usual width', n = Math.min(m.rail.length, m.tools.length);
    var off = function (row) { return m.rail.slice(0, Math.min(n, row.length)).map(function (r, i) { return +((row[i].c - r.c) / m.zoom).toFixed(1); }); };
    var ot = off(m.tools), op = off(m.pal);
    ok(at + ': ' + n + ' icons over the tools of their columns', n >= 6 && ot.every(function (d) { return Math.abs(d) <= 0.3; }), JSON.stringify(ot));
    ok(at + ': the icons over the palette glyphs of their columns', op.every(function (d) { return Math.abs(d) <= 0.3; }), JSON.stringify(op));
    ok(at + ': the ? the last tool', m.help.last);
    if (m.help.one) ok(at + ': the ? one gap after the sign before it, as every tool', Math.abs(m.help.step) < 0.3, String(m.help.step));
    ok(at + ': the icons drawn 21 px', m.rail.every(function (r) { return Math.abs(r.sw / m.zoom - 21) < 0.2; }));
    ok(at + ': the line under the icons where it is in view mode', Math.abs(m.line - lineView) < 0.2, m.line + ' ' + lineView);
    await ctx.close();
  }
  await b.close();
  console.log(bad ? bad + ' WRONG' : 'all ok'); process.exit(bad ? 1 : 0);
})();
