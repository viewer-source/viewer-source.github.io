// View mode: a click on an element with no identifiers opens the same panel as an annotated one, its heading
// "<Kind>: <name>", what the map's file holds for it and "No identifiers" in place of Annotations (the build keeps every
// named element in the click data, build.py); an annotated element's panel is unchanged; a compartment opens on its
// outline and its inside stays empty map space. Each element is found in the map's own picture by its name, so the
// test does not lean on the click data it checks.
//   node tests/click-no-annotation.js [base] [--local]
//   --local: the working tree's atlas-app.html (its changes since origin/main, or REV) routed in; the click data stays
//            the site's, so only the panel's part is tried, unless
//   SHOTS=<dir>: a picture of the page after each click, into <dir>
//   --data=<dir>: <dir>/<name>.json served for the site's atlas-data/<name>.json (a local build's click data)
var mapAddr = require('./lib/map-id.js');
var settle = require('./lib/settle.js');
var { chromium } = require('playwright'), path = require('path'), cp = require('child_process');
var args = process.argv.slice(2), local = args.indexOf('--local') >= 0, here = path.join(__dirname, '..');
var base = args.filter(function (a) { return a[0] !== '-'; })[0] || 'https://viewer-source.github.io/';
var dataDir = (args.filter(function (a) { return /^--data=/.test(a); })[0] || '').slice(7), fs = require('fs');
function liquid(s) { return s.replace(/\{\{ include\.\w+ \| default: "([^"]*)" \}\}/g, '$1'); }
function viewerHunks() {
  var d = cp.execFileSync('git', ['diff', '-U2', process.env.REV || 'origin/main', '--', '_includes/atlas-app.html'], { cwd: here, maxBuffer: 1 << 26 }).toString();
  return d.split(/\n(?=@@ )/).slice(1).map(function (h) {
    var o = [], n = [];
    h.split('\n').slice(1).forEach(function (l) { if (l[0] === ' ') { o.push(l.slice(1)); n.push(l.slice(1)); } else if (l[0] === '-') o.push(l.slice(1)); else if (l[0] === '+') n.push(l.slice(1)); });
    return [liquid(o.join('\n')), liquid(n.join('\n'))];
  });
}
// an element's box in the picture's units: the group of the drawing whose own texts make the name; its first shape's box
function locate(page, label, role) {
  return page.evaluate(async function (a) {
    var img = document.getElementById('m2-img'), t = await (await fetch(img.src)).text();
    var box = document.createElement('div');
    box.style.cssText = 'position:absolute;left:-100000px;top:0;width:10px;height:10px;overflow:hidden;visibility:hidden';
    box.innerHTML = t.replace(/^\s*<\?xml[^>]*>\s*/, '');
    document.body.appendChild(box);
    var svg = box.querySelector('svg'), flat = function (s) { return s.replace(/\s+/g, ''); }, out = null;
    var own = function (g, sel) { return Array.prototype.filter.call(g.querySelectorAll(sel), function (x) { return x.closest('g[data-n]') === g; }); };
    Array.prototype.some.call(svg.querySelectorAll('g[data-n]'), function (g) {
      var name = own(g, 'text').map(function (x) { return x.textContent; }).join('');
      if (flat(name) !== flat(a.label)) return false;
      var sh = own(g, a.role ? '.c-' + a.role : 'polygon, rect, ellipse, circle, path')[0] || own(g, 'polygon, rect, ellipse, circle, path')[0];
      if (!sh) return false;
      var b = sh.getBBox(), m = sh.getCTM(), xs = [], ys = [];
      [[b.x, b.y], [b.x + b.width, b.y], [b.x, b.y + b.height], [b.x + b.width, b.y + b.height]].forEach(function (c) { xs.push(m.a * c[0] + m.c * c[1] + m.e); ys.push(m.b * c[0] + m.d * c[1] + m.f); });
      var x0 = Math.min.apply(null, xs), y0 = Math.min.apply(null, ys);
      out = { x: x0, y: y0, w: Math.max.apply(null, xs) - x0, h: Math.max.apply(null, ys) - y0, W: +svg.getAttribute('width') };
      return true;
    });
    box.remove();
    return out;
  }, { label: label, role: role || '' });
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
  if (dataDir) await page.route(/\/atlas-data\/[^/?]+\.json/, async function (route) {
    var f = path.join(dataDir, new URL(route.request().url()).pathname.split('/').pop());
    if (!fs.existsSync(f)) return route.continue();
    await route.fulfill({ status: 200, contentType: 'application/json', body: fs.readFileSync(f) });
  });
  var panel = function () {
    return page.evaluate(function () {
      var info = document.getElementById('m2-info'), h = info.querySelector('.m2-info-head h3');
      return { head: h && h.offsetParent ? h.textContent : '', none: !!info.querySelector('.m2-no-ids'),
        ann: Array.prototype.some.call(info.querySelectorAll('h4'), function (x) { return x.textContent === 'Annotations'; }),
        text: info.innerText.replace(/\s+/g, ' ').slice(0, 200) };
    });
  };
  var open = async function (id) {
    await page.goto(await mapAddr.url(base + '#' + id), { waitUntil: 'load' });
    await page.waitForFunction(function () { return /\.svg|^blob:/.test(document.getElementById('m2-img').src || ''); }, null, { timeout: 30000 });
    await settle(page, 1500);
  };
  // a click at a place of the picture (fx, fy: the share of the box across and down); the panel then
  var shots = 0;
  var click = async function (bx, fx, fy) {
    var r = await page.locator('#m2-img').boundingBox(), s = r.width / bx.W;
    await page.mouse.click(r.x + (bx.x + bx.w * fx) * s, r.y + (bx.y + bx.h * fy) * s);
    await settle(page, 400);
    if (process.env.SHOTS) await page.screenshot({ path: path.join(process.env.SHOTS, 'click-' + (++shots) + '.png') });
    return panel();
  };
  var shut = async function () { await page.keyboard.press('Escape'); await settle(page, 200); };

  await open('fncvwrqj');   // Glycolysis, an SBGN-ML map: 2 PG and hexokinase with no identifiers
  var bx = await locate(page, '2 PG'), p;
  ok('2 PG found in the picture', !!bx);
  if (bx) {
    p = await click(bx, 0.5, 0.5);
    ok('a click on 2 PG opens its panel: "Simple chemical: 2 PG" (SBGN\'s term on an SBGN-ML map)', p.head === 'Simple chemical: 2 PG', JSON.stringify(p));
    ok('its panel says "No identifiers", no Annotations', p.none && !p.ann, JSON.stringify(p));
    ok('its name under the heading, as an annotated one\'s full name', /^Simple chemical: 2 PG 2 PG /.test(p.text), JSON.stringify(p));
    await shut();
  }
  bx = await locate(page, 'hexokinase');
  if (bx) {
    p = await click(bx, 0.5, 0.5);
    ok('a click on hexokinase opens "Macromolecule: hexokinase" with "No identifiers"', p.head === 'Macromolecule: hexokinase' && p.none, JSON.stringify(p));
    await shut();
  } else ok('hexokinase found in the picture', false);
  // an annotated one on another SBGN-ML map: Glycolysis went back to before its identifiers on the owner's word (30 December)
  await open('aqt734mp');   // Regulation of glycolysis, an SBGN-ML map: cAMP with its identifiers
  bx = await locate(page, 'cAMP');
  if (bx) {
    p = await click(bx, 0.5, 0.5);
    ok('an annotated one unchanged: "Simple chemical: cAMP" with its Annotations, no "No identifiers"', p.head === 'Simple chemical: cAMP' && p.ann && !p.none, JSON.stringify(p));
    await shut();
  } else ok('cAMP found in the picture', false);

  await open('w76d8zsk');   // Glycolysis, a CellDesigner map: a complex with no identifiers round two annotated members
  bx = await locate(page, 'PKA-R:cAMP');
  if (bx) {
    p = await click(bx, 0.1, 0.9);   // the complex's foot, under its members
    ok('CellDesigner: a click on the complex PKA-R:cAMP opens "Complex: PKA-R:cAMP" with "No identifiers"', p.head === 'Complex: PKA-R:cAMP' && p.none, JSON.stringify(p));
    await shut();
  } else ok('PKA-R:cAMP found in the picture', false);

  await open('r31jg09h');   // eNOS, a GraphML map: its compartment CYTOSOL
  bx = await locate(page, 'CYTOSOL', 'compartment');
  if (bx) {
    p = await click(bx, 0.5, 1);   // on its outline, at its foot
    ok('GraphML: a click on the outline of CYTOSOL opens "Compartment: CYTOSOL" with "No identifiers"', p.head === 'Compartment: CYTOSOL' && p.none, JSON.stringify(p));
    var pinY = await page.evaluate(function () { var r = document.getElementById('m2-pin').getBoundingClientRect(); return r.bottom; });
    var r0 = await page.locator('#m2-img').boundingBox(), top = r0.y + bx.y * r0.width / bx.W;
    ok('its pin on its top outline, not in its middle', Math.abs(pinY - top) < 12, 'pin foot ' + pinY + ', top ' + top);
    await shut();
    p = await click(bx, 0.03, 0.5);   // inside it, near its left side, no element there
    ok('inside the compartment, away from its outline: no compartment panel', !/^Compartment/.test(p.head), JSON.stringify(p));
  } else ok('CYTOSOL found in the picture', false);
  ok('no page errors', !errs.length, errs.join(' | '));
  await b.close();
  console.log(bad ? bad + ' WRONG' : 'all ok');
  process.exit(bad ? 1 : 0);
})();
