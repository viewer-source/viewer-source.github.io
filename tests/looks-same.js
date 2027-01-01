// Nothing visible changes when the interface's values are named (book viewer/interface-looks-3): in all five themes, the
// computed styles of every element of Settings, the Edit window (its palette included) and the icon row, compared
// between the page before (the live page with the changes since <rev> taken back) and after (the live page with the
// working tree's changes); and the same with the default look (crisp) in force, which must change nothing either. A
// screenshot per theme of the page after goes to --out.
//   node tests/looks-same.js --since=<rev> [--out=<folder>] [--names=<file.json>] [base address]
//   (--names: the named values of dev/looks/names.tsv as each theme draws them before, written as JSON)
var mapAddr = require('./lib/map-id.js'), settle = require('./lib/settle.js');
require('./lib/all-themes.js');   // Manga and any theme not offered to visitors, tried on in every page
var { chromium } = require('playwright'), fs = require('fs'), path = require('path'), cp = require('child_process');
var arg = function (k) { var a = process.argv.filter(function (x) { return x.indexOf('--' + k + '=') === 0; })[0]; return a ? a.slice(k.length + 3) : null; };
var base = process.argv.slice(2).filter(function (x) { return x[0] !== '-'; })[0] || 'https://viewer-source.github.io/';
var here = path.join(__dirname, '..'), since = arg('since') || 'HEAD', out = arg('out'), namesOut = arg('names');
var THEMES = process.env.THEMES ? process.env.THEMES.split(',') : ['white', 'fog', 'washi', 'manga', 'dark-flat'];
var PROPS = ['color', 'background-color', 'border-top-color', 'border-bottom-color', 'border-left-color', 'border-top-width', 'border-bottom-width',
  'border-radius', 'font-size', 'width', 'height', 'fill', 'stroke', 'accent-color', 'opacity', 'outline-color', 'box-shadow'];
function hunks(a, b) {   // [old, new] pieces of the page between two states, two lines round each, the Liquid as the live page has it
  var d = cp.execFileSync('git', ['diff', '-U2'].concat(a ? [a] : []).concat(b ? [b] : []).concat(['--', '_includes/atlas-app.html']), { cwd: here, maxBuffer: 1 << 26 }).toString();
  var lq = function (s) { return s.replace(/\{\{ include\.dev \| default: "\/dev\/" \}\}/g, '/dev/'); };
  return d.split(/\n(?=@@ )/).slice(1).map(function (h) {
    var o = [], n = [];
    h.split('\n').slice(1).forEach(function (l) { if (l[0] === ' ') { o.push(l.slice(1)); n.push(l.slice(1)); } else if (l[0] === '-') o.push(l.slice(1)); else if (l[0] === '+') n.push(l.slice(1)); });
    return [lq(o.join('\n')), lq(n.join('\n'))];
  });
}
var names = fs.readFileSync(path.join(here, 'dev/looks/names.tsv'), 'utf8').split('\n').filter(function (l) { return l.trim() && l[0] !== '#'; }).slice(1)
  .map(function (l) { var c = l.split('\t'); return { name: c[0], scope: c[1].trim(), fallback: c[4] || '' }; });
(async function () {
  var bad = 0, ok = function (what, v, more) { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + what + (more && !v ? '\n      ' + more : '')); };
  var b = await chromium.launch(), addr = await mapAddr.url(base + '#test-glycolysis-sbgn'), root = base.split('#')[0];
  // the page before: the live page (HEAD) with HEAD's changes since <rev> taken back; after: the working tree's put in
  var back = hunks(since, 'HEAD').map(function (h) { return [h[1], h[0]]; }), now = hunks(null, null);
  async function measure(theme, fixes, look) {
    var ctx = await b.newContext({ viewport: { width: 1400, height: 860 } }), page = await ctx.newPage(), miss = 0;
    await page.addInitScript(function (t) { try { localStorage.setItem('atlas-where-test', '1'); if (t === 'white') localStorage.removeItem('atlas-theme'); else localStorage.setItem('atlas-theme', t); } catch (e) {} }, theme);
    await ctx.route(function (u) { return u.href.split('#')[0].split('?')[0] === root; }, async function (r) {
      var res = await r.fetch(), t = await res.text();
      fixes.forEach(function (h) { if (t.indexOf(h[0]) >= 0) t = t.replace(h[0], function () { return h[1]; }); else miss++; });
      r.fulfill({ response: res, body: t, headers: Object.assign({}, res.headers(), { 'content-type': 'text/html; charset=utf-8' }) });
    });
    await ctx.route(/\/dev\/[\w./-]+(\?.*)?$/, function (r) {
      var p = new URL(r.request().url()).pathname.replace(/^.*\/dev\//, 'dev/'), f = path.join(here, p);
      if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' });
      r.fulfill({ status: 200, contentType: /\.js$/.test(p) ? 'application/javascript' : 'text/plain', body: fs.readFileSync(f, 'utf8') });
    });
    await page.goto(addr, { waitUntil: 'load' }); await page.waitForSelector('.m2-ri[data-win="edit"]', { state: 'attached', timeout: 30000 }); await settle(page, 2500);
    if (!(await page.isVisible('#m2-editwin'))) await page.click('.m2-ri[data-win="edit"]');
    if (await page.isVisible('#m2-ed-this')) await page.click('#m2-ed-this');
    await settle(page, 1000);
    await page.click('.m2-ri[data-win="set"]'); await settle(page, 1000);
    if (look) {
      await page.keyboard.press('Control+Shift+D'); await page.waitForSelector('#m2-dev', { state: 'visible', timeout: 10000 });
      await page.evaluate(function (l) { window.M2Dev.use(l); window.M2Dev.close(); }, look); await settle(page, 600);
    }
    var got = await page.evaluate(function (a) {
      var res = {}, ns = a.ns;
      ['#m2-setwin', '#m2-editwin', '#m2-rail'].forEach(function (w) {
        var top = document.querySelector(w); if (!top) return;
        [top].concat(Array.prototype.slice.call(top.querySelectorAll('*'))).forEach(function (e, i) {
          if (e.closest('#m2-dev')) return;
          var cs = getComputedStyle(e); res[w + ' ' + i + ' ' + e.tagName.toLowerCase() + (e.className && e.className.baseVal === undefined ? '.' + String(e.className).trim().split(/\s+/)[0] : '')] = a.props.map(function (p) { return cs.getPropertyValue(p); }).join('|');
        });
      });
      var named = ns.map(function (n) {
        var e = n.scope === ':root' ? document.documentElement : document.querySelector(n.scope.split(',')[0].trim());
        var cs = getComputedStyle(e), v = cs.getPropertyValue(n.name).trim();
        if (!v && n.fallback === 'inherited') { var r = ns.filter(function (x) { return x.name === n.name && x.scope === ':root'; })[0]; if (r) { n = r; cs = getComputedStyle(document.documentElement); } }
        var m = !v && /^var\((--[\w-]+)\)$/.exec(n.fallback);
        return v || (m ? cs.getPropertyValue(m[1]).trim() : '');
      });
      return { styles: res, named: named, theme: document.documentElement.getAttribute('data-theme') };
    }, { props: PROPS, ns: names });
    if (out && fixes === now && !look) await page.screenshot({ path: path.join(out, 'theme-' + theme + '.png') });
    await ctx.close();
    got.miss = miss; return got;
  }
  if (out) fs.mkdirSync(out, { recursive: true });
  var table = {};
  for (var t of THEMES) {
    var A = await measure(t, back), B = await measure(t, now), C = await measure(t, now, 'crisp');
    table[t] = {}; names.forEach(function (n, i) { table[t][n.scope + '|' + n.name] = A.named[i]; });
    var cmp = function (X, Y) {
      var ks = Object.keys(X.styles), diff = [];
      if (ks.length !== Object.keys(Y.styles).length) diff.push('element counts ' + ks.length + ' and ' + Object.keys(Y.styles).length);
      ks.forEach(function (k) { if (Y.styles[k] !== undefined && X.styles[k] !== Y.styles[k]) {
        var x = X.styles[k].split('|'), y = Y.styles[k].split('|'), d = PROPS.filter(function (p, i) { return x[i] !== y[i]; }).map(function (p) { var i = PROPS.indexOf(p); return p + ' ' + x[i] + ' -> ' + y[i]; });
        diff.push(k + ': ' + d.join(', '));
      } });
      return diff;
    };
    var d1 = cmp(A, B), d2 = cmp(A, C);
    ok(t + ': before and after the naming, ' + Object.keys(A.styles).length + ' elements the same' + (A.miss + B.miss ? ' (' + (A.miss + B.miss) + ' changes not found in the live page)' : ''), !d1.length && !A.miss && !B.miss, d1.slice(0, 8).join('\n      '));
    ok(t + ': with the default look crisp in force, the same', !d2.length, d2.slice(0, 8).join('\n      '));
  }
  if (namesOut) fs.writeFileSync(namesOut, JSON.stringify(table, null, 1));
  await b.close();
  console.log(bad ? bad + ' wrong' : 'all ok');
  process.exit(bad ? 1 : 0);
})();
