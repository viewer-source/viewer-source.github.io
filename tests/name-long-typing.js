// A long name typed into a small glyph stays in view while typed (create.js typeIn, the name field's growth): on an
// SBGN-ML and a CellDesigner map, a double click on a small named glyph opens its name field; a name much longer than
// the glyph typed into it widens the field round the glyph's middle so the whole text fits (no part scrolled out of the
// field), transparent past the glyph (no box over the shape: the text runs past it as drawn); Enter writes the name; the field shrinks back when the text fits again (a short name
// typed over). No script error. Nothing is saved (no token).
//   node tests/name-long-typing.js [base address] [--local] [--shots=<folder>]   (--local: the working tree's editor
//   and renderers routed in)
require('./lib/side-left.js');
var { chromium } = require('playwright');
var settle = require('./lib/settle.js');
require('./lib/show-hidden.js');
var path = require('path'), fs = require('fs'), editorNow = require('./editor-now.js'), here = path.join(__dirname, '..');
var OM = require('./lib/open-map.js');
var argv = process.argv.slice(2), local = argv.indexOf('--local') >= 0;
var shots = (argv.filter(function (a) { return /^--shots=/.test(a); })[0] || '').slice(8);
var args = argv.filter(function (a) { return a[0] !== '-'; });
var base = args[0] || 'https://viewer-source.github.io/';
var LONG = 'fructose 2,6-bisphosphate long name';
(async function () {
  var b = await chromium.launch(), page, errs = [], bad = 0;
  var ok = function (what, v, more) { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + what + (more && !v ? '  ' + more : '')); };
  var open = async function (id) {
    if (page) await page.close();
    page = await b.newPage({ viewport: { width: 1400, height: 900 } });
    page.on('pageerror', function (e) { errs.push(e.message); });
    if (local) {
      var ed = editorNow(here);
      await page.route(/\/editor\/editor\.js/, function (r) { r.fulfill({ contentType: 'application/javascript', body: ed }); });
      await page.route(/\/renderers\/(converter|yrender|layout)\/[^/?]+\.js/, function (r) {
        var m = new URL(r.request().url()).pathname.match(/\/renderers\/(.+)$/), fp = path.join(here, 'renderers', m[1]);
        if (fs.existsSync(fp)) r.fulfill({ contentType: 'application/javascript', body: fs.readFileSync(fp, 'utf8') }); else r.continue();
      });
    }
    await OM.byAddress(page, base, id);
    await page.waitForSelector('.m2-ri[data-win="edit"]', { timeout: 60000 });
    await settle(page, 2500); if (!(await page.$('#m2-editwin:visible'))) await page.click('.m2-ri[data-win="edit"]');
    await page.waitForSelector('#m2-editwin', { state: 'visible', timeout: 30000 }); await settle(page, 4000);
  };
  var field = function () { return page.$$eval('input.m2-ed-type', function (l) { return l.map(function (x) { var r = x.getBoundingClientRect(); return { v: x.value, w: r.width, l: r.left, sw: x.scrollWidth, cw: x.clientWidth, bg: x.style.background, bs: x.style.boxShadow, ts: x.style.textShadow }; })[0] || null; }); };
  // the glyphs in view, not groups, smallest first: their middles and widths in the page
  var small = function () { return page.evaluate(function () {
    return Array.prototype.map.call(document.querySelectorAll('#m2-img [data-n]'), function (g) { var r = g.getBoundingClientRect(); return { id: g.getAttribute('data-n'), x: r.left + r.width / 2, y: r.top + r.height / 2, w: r.width, h: r.height }; })
      .filter(function (q) { return q.w > 20 && q.w < 140 && q.h > 10 && q.x > 400 && q.x < 1350 && q.y > 80 && q.y < 860; })
      .sort(function (a, b) { return a.w - b.w; });
  }); };
  var one = async function (id) {
    await open(id);
    var cs = await small(), f = null, g = null;
    for (var k = 0; k < cs.length && k < 25 && !f; k++) {
      await page.keyboard.press('Escape'); await page.mouse.click(10, 880); await settle(page, 200);
      await page.mouse.dblclick(cs[k].x, cs[k].y); await settle(page, 700);
      f = await field(); g = cs[k];
      if (f && f.w > g.w * 1.6) { await page.keyboard.press('Escape'); await settle(page, 300); f = null; }   // a group's band, not this glyph's name
    }
    ok(id + ': a double click on a small glyph opens its name field', !!f);
    if (!f) return;
    await page.keyboard.press('Control+a'); await page.keyboard.type(LONG); await settle(page, 300);
    var f2 = await field();
    ok(id + ': the field widened past the glyph for the long name', f2.w > g.w + 10, JSON.stringify(f2) + ' glyph ' + g.w);
    ok(id + ': the whole typed text fits in the field (nothing scrolled out of view)', f2.sw <= f2.cw + 1, f2.sw + ' > ' + f2.cw);
    ok(id + ': the widened field round the glyph\'s middle', Math.abs(f2.l + f2.w / 2 - g.x) < 3, (f2.l + f2.w / 2) + ' vs ' + g.x);
    ok(id + ': transparent past the glyph, no frame, the letters in a white halo', /^(none|transparent|rgba\(0, 0, 0, 0\))$/.test(f2.bg) && !f2.bs && /255, 255, 255|#fff/.test(f2.ts), f2.bg + ' ' + f2.bs + ' ' + f2.ts);
    if (shots) { fs.mkdirSync(shots, { recursive: true }); await page.screenshot({ path: path.join(shots, id + '-typing.png'), clip: { x: Math.max(0, g.x - 250), y: Math.max(0, g.y - 80), width: 500, height: 160 } }); }
    await page.keyboard.press('Control+a'); await page.keyboard.type('X'); await settle(page, 300);
    var f3 = await field();
    ok(id + ': back to the glyph\'s width when the text fits', Math.abs(f3.w - f.w) < 2, f3.w + ' vs ' + f.w);
    await page.keyboard.press('Control+a'); await page.keyboard.type(LONG); await page.keyboard.press('Enter'); await settle(page, 1500);
    var has = await page.evaluate(function (s) { var t = window.m2EditNow().text; return t.indexOf(s) >= 0 || window.cdrender.plainName(t, true).indexOf(s) >= 0; }, LONG);   // a CellDesigner file keeps its codes (_space_)
    ok(id + ': Enter writes the long name', has);
    if (shots) await page.screenshot({ path: path.join(shots, id + '-after.png'), clip: { x: Math.max(0, g.x - 250), y: Math.max(0, g.y - 80), width: 500, height: 160 } });
  };
  try {
    await one('test-glycolysis-sbgn');
    await one('test-glycolysis-celldesigner');
  } catch (e) { bad++; console.log('WRONG ' + e.message); }
  ok('no script error', !errs.length, errs.join(' | '));
  await b.close();
  console.log(bad ? bad + ' wrong' : 'all ok');
  process.exit(bad ? 1 : 0);
})();
