// View mode's heading names CellDesigner's own kinds (the functional consistency review of 9 December 2026, proposal 3):
// on a CellDesigner map from outside (Autophagy, MINERVA's quick set, added by Add map from file: the list's click data,
// own.js clickOf, from the drawing's kind mark, cdrender kindMark), a click on ITPR1, the file's one receptor, opens
// its panel headed by Receptor, Ca2+ by Ion, rapamycin by Drug, CDK5R1 (p25) by Truncated protein, and the right-click
// menu's heading says the same; a generic protein (ATG5) Protein, CellDesigner's word (an SBGN map says Macromolecule:
// tests/click-no-annotation.js). Nothing is saved (no token).
//   node tests/cd-kind-heading.js <the site's data folder> [base] [--local]
//   --local: the working tree's editor and converter, and atlas-app.html's changes since origin/main (or REV), routed in
//   SHOTS=<dir>: a picture of the page after the click on ITPR1, into <dir>
var settle = require('./lib/settle.js'), OM = require('./lib/open-map.js');
var { chromium } = require('playwright'), path = require('path'), fs = require('fs'), cp = require('child_process');
var args = process.argv.slice(2), local = args.indexOf('--local') >= 0; args = args.filter(function (a) { return a !== '--local'; });
var data = args[0], base = args[1] || 'https://viewer-source.github.io/', here = path.join(__dirname, '..');
var FILE = path.join(data || '.', 'test-maps', 'sets', 'quick', 'Autophagy.xml');
function liquid(s) { return s.replace(/\{\{ include\.\w+ \| default: "([^"]*)" \}\}/g, '$1'); }
function pageHunks() {
  var d = cp.execFileSync('git', ['diff', '-U2', process.env.REV || 'origin/main', '--', '_includes/atlas-app.html'], { cwd: here, maxBuffer: 1 << 26 }).toString();
  return d.split(/\n(?=@@ )/).slice(1).map(function (h) {
    var o = [], n = [];
    h.split('\n').slice(1).forEach(function (l) { if (l[0] === ' ') { o.push(l.slice(1)); n.push(l.slice(1)); } else if (l[0] === '-') o.push(l.slice(1)); else if (l[0] === '+') n.push(l.slice(1)); });
    return [liquid(o.join('\n')), liquid(n.join('\n'))];
  });
}
// an element's box in the picture's units: the group of the drawing whose own texts make the name
function locate(page, label) {
  return page.evaluate(async function (label) {
    var img = document.getElementById('m2-img'), t = await (await fetch(img.src)).text();
    var box = document.createElement('div');
    box.style.cssText = 'position:absolute;left:-100000px;top:0;width:10px;height:10px;overflow:hidden;visibility:hidden';
    box.innerHTML = t.replace(/^\s*<\?xml[^>]*>\s*/, '');
    document.body.appendChild(box);
    var svg = box.querySelector('svg'), flat = function (s) { return s.replace(/\s+/g, ''); }, out = null;
    var own = function (g, sel) { return Array.prototype.filter.call(g.querySelectorAll(sel), function (x) { return x.closest('g[data-n]') === g; }); };
    Array.prototype.some.call(svg.querySelectorAll('g[data-n]'), function (g) {
      if (flat(own(g, 'text').map(function (x) { return x.textContent; }).join('')) !== flat(label)) return false;
      var sh = own(g, 'polygon, rect, ellipse, circle, path')[0];
      if (!sh) return false;
      var b = sh.getBBox(), m = sh.getCTM(), xs = [], ys = [];
      [[b.x, b.y], [b.x + b.width, b.y], [b.x, b.y + b.height], [b.x + b.width, b.y + b.height]].forEach(function (c) { xs.push(m.a * c[0] + m.c * c[1] + m.e); ys.push(m.b * c[0] + m.d * c[1] + m.f); });
      var x0 = Math.min.apply(null, xs), y0 = Math.min.apply(null, ys);
      out = { x: x0, y: y0, w: Math.max.apply(null, xs) - x0, h: Math.max.apply(null, ys) - y0, W: +svg.getAttribute('width') };
      return true;
    });
    box.remove();
    return out;
  }, label);
}
(async function () {
  if (!data || !fs.existsSync(FILE)) { console.error('the site\'s data folder needed (test-maps/sets/quick/Autophagy.xml)'); process.exit(2); }
  var b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1500, height: 950 } }), bad = 0, errs = [];
  var ok = function (what, v, more) { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + what + (more && !v ? '  ' + more : '')); };
  p.on('pageerror', function (e) { errs.push(e.message); });
  if (local) {
    var ed = require('./editor-now.js')(here), hunks = pageHunks();
    await p.route(function (u) { return u.origin + u.pathname === new URL(base).origin + new URL(base).pathname; }, async function (route) {
      var r = await route.fetch(), t = await r.text(), miss = 0;
      hunks.forEach(function (h) { if (t.indexOf(h[0]) < 0) miss++; else t = t.replace(h[0], function () { return h[1]; }); });
      if (miss) console.log('local: ' + miss + ' of ' + hunks.length + ' hunks not found in the live page');
      await route.fulfill({ response: r, body: t });
    });
    await p.route(/\/editor\/editor\.js/, function (r) { r.fulfill({ contentType: 'application/javascript', body: ed }); });
    await p.route('**/renderers/converter/*.js*', function (r) { r.fulfill({ status: 200, contentType: 'application/javascript', body: fs.readFileSync(path.join(here, 'renderers/converter', new URL(r.request().url()).pathname.split('/').pop()), 'utf8') }); });
  }
  await OM.byFile(p, base, FILE);
  await p.waitForFunction(function () { return /\.svg|^blob:/.test(document.getElementById('m2-img').src || ''); }, null, { timeout: 60000 });
  await settle(p, 3000);
  var head = function () { return p.evaluate(function () { var h = document.querySelector('#m2-info .m2-info-head h3'); return h && h.offsetParent ? h.textContent : ''; }); };
  var at = async function (bx) { var r = await p.locator('#m2-img').boundingBox(), s = r.width / bx.W; return [r.x + (bx.x + bx.w / 2) * s, r.y + (bx.y + bx.h / 2) * s]; };
  for (var c of [['ITPR1', 'Receptor: ITPR1'], ['Ca2+', 'Ion: Ca2+'], ['rapamycin', 'Drug: rapamycin'], ['CDK5R1 (p25)', 'Truncated protein: CDK5R1 (p25)'], ['ATG5', 'Protein: ATG5']]) {
    var bx = await locate(p, c[0]);
    if (!bx) { ok(c[0] + ' found in the picture', false); continue; }
    var q = await at(bx);
    await p.mouse.click(q[0], q[1]); await settle(p, 500);
    var h = await head();
    ok('a click on ' + c[0] + ' opens "' + c[1] + '"', h === c[1], h);
    if (process.env.SHOTS && c[0] === 'ITPR1') await p.screenshot({ path: path.join(process.env.SHOTS, 'kind-heading.png') });
    await p.keyboard.press('Escape'); await settle(p, 200);
    await p.mouse.click(q[0], q[1], { button: 'right' }); await settle(p, 500);
    var mh = await p.evaluate(function () { var x = [].slice.call(document.querySelectorAll('.m2-cx .m2-cx-head')).filter(function (e) { return e.offsetParent; })[0]; return x ? x.textContent : ''; });
    ok('its right-click menu is headed "' + c[1] + '"', mh === c[1], mh);
    await p.keyboard.press('Escape'); await settle(p, 300);
  }
  ok('no script error', !errs.length, errs.join(' | '));
  await b.close();
  console.log(bad ? bad + ' WRONG' : 'all ok');
  process.exit(bad ? 1 : 0);
})().catch(function (e) { console.error(e); process.exit(1); });
