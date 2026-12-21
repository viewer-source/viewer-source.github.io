// Keys given back to the map and kept to their mode (found by a functional consistency review):
// 1. a Settings tick box clicked, then the arrows step the list, E switches to edit (view mode)
// 2. a theme chosen, then the arrows step the list and the theme stays
// 3. edit mode: a glyph selected, Properties' Multimer clicked, then the arrows move the glyph
// 4. view mode: Cmd+A after a click on the map leaves the page's text unselected
// 5. view mode after editing: Cmd+S is not taken by the editor (as before any editing)
//   node tests/keys-back.js [base address] [--local] --data=<clone of the data repository>
// --local: the working tree's editor and the page's changes since HEAD (or REV, the commit live now) routed in
require('./lib/side-left.js');   // written for the Edit window in the list's place (Left)
var { chromium } = require('playwright'), path = require('path'), cp = require('child_process'), OM = require('./lib/open-map.js');
var settle = require('./lib/settle.js');   // waits for the page's pending work, the fixed time its limit
var args = process.argv.slice(2), local = args.indexOf('--local') >= 0, here = path.join(__dirname, '..');
var base = args.filter(function (a) { return a.slice(0, 2) !== '--'; })[0] || 'https://viewer-source.github.io/';
function pageHunks() {   // [old, new] pieces of the page's include changed since HEAD
  var d = cp.execFileSync('git', ['diff', '-U2', process.env.REV || 'HEAD', '--', '_includes/atlas-app.html'], { cwd: here, maxBuffer: 1 << 26 }).toString(), out = [];
  d.split(/\n(?=@@ )/).slice(1).forEach(function (h) {
    var o = [], n = [];
    h.split('\n').slice(1).forEach(function (l) { if (l[0] === ' ') { o.push(l.slice(1)); n.push(l.slice(1)); } else if (l[0] === '-') o.push(l.slice(1)); else if (l[0] === '+') n.push(l.slice(1)); });
    out.push([o.join('\n'), n.join('\n')]);
  });
  return out;
}
(async function () {
  var b = await chromium.launch(), ctx = await b.newContext({ viewport: { width: 1400, height: 900 } }), page = await ctx.newPage(), errs = [], bad = 0;
  page.setDefaultTimeout(60000);
  page.on('pageerror', function (e) { errs.push(e.message); });
  page.on('dialog', function (d) { d.accept().catch(function () {}); });
  var ok = function (what, v, more) { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + what + (more ? '  ' + more : '')); };
  if (local) {
    var ed = require('./editor-now.js')(here), hunks = pageHunks();
    await page.route(/\/editor\/editor\.js/, function (r) { r.fulfill({ contentType: 'application/javascript', body: ed }); });
    await page.route(function (u) { return u.href.split('#')[0].split('?')[0] === base.split('#')[0]; }, async function (r) {
      var res = await r.fetch(), t = await res.text(), miss = 0;
      hunks.forEach(function (h) { if (t.indexOf(h[0]) < 0) miss++; else t = t.replace(h[0], function () { return h[1]; }); });
      if (miss) console.log('WRONG the page\'s changes did not apply (' + miss + ' of ' + hunks.length + ')');
      r.fulfill({ response: res, body: t, headers: Object.assign({}, res.headers(), { 'content-type': 'text/html; charset=utf-8' }) });
    });
  }
  var hash = function () { return page.evaluate(function () { return decodeURIComponent(location.hash.slice(1)); }); };
  var editing = function () { return page.evaluate(function () { return document.querySelector('.m2').classList.contains('m2-editing'); }); };
  var text = function () { return page.evaluate(function () { var n = window.m2EditNow && window.m2EditNow(); return n ? n.text : ''; }); };
  var press = async function (k, w) { await page.keyboard.press(k); await settle(page, w || 1500); };
  var settings = async function () { if (!(await page.isVisible('#m2-set-theme'))) { await page.click('.m2-ri[data-win="set"]'); await settle(page, 500); } };
  var glyph = function () { return page.$$eval('#m2-img [data-n]', function (l) { var vr = document.getElementById('m2-view').getBoundingClientRect(); for (var g of l) { var r = g.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2; if (r.width < 40 || r.width > 130 || x < vr.left + 60 || x > vr.right - 160 || y < vr.top + 80 || y > vr.bottom - 40) continue; return [x, y]; } return null; }); };
  var empty = function () { return page.evaluate(function () { var v = document.getElementById('m2-view').getBoundingClientRect(); for (var y = v.top + 30; y < v.bottom - 20; y += 23) for (var x = v.left + 30; x < v.right - 20; x += 23) { var e = document.elementFromPoint(x, y); if (e && (e.id === 'm2-view' || e.id === 'm2-img' || (e.tagName === 'svg' && e.closest('#m2-img'))) && !e.closest('[data-n],[data-e]')) return [x, y]; } return null; }); };

  var id = await OM.resolve(page, base, 'testing-glycolysis-sbgn');
  await OM.byAddress(page, base, id); await page.waitForSelector('.m2-ri[data-win="edit"]', { state: 'attached' }); await settle(page, 2500);

  // 1. a Settings tick box
  await settings();
  await page.click('#m2-set-grab'); await settle(page, 300); await page.click('#m2-set-grab'); await settle(page, 300);
  var h0 = await hash(); await press('ArrowDown');
  ok('1. a Settings tick box clicked, then ArrowDown steps the list', (await hash()) !== h0);
  await press('ArrowUp'); await press('e', 2500);
  ok('1. ... and E switches to editing', await editing());
  if (await editing()) await press('e', 2000);

  // 2. a theme chosen
  await settings();
  await page.click('#m2-set-theme'); await page.selectOption('#m2-set-theme', { index: 1 }); await settle(page, 400);
  var th = await page.$eval('#m2-set-theme', function (s) { return s.value; }); h0 = await hash();
  await press('ArrowDown');
  ok('2. a theme chosen, then ArrowDown steps the list', (await hash()) !== h0);
  ok('2. ... and the theme stays', (await page.$eval('#m2-set-theme', function (s) { return s.value; })) === th);
  await page.selectOption('#m2-set-theme', 'default'); await page.evaluate(function () { document.activeElement.blur(); });
  await press('ArrowUp');

  // 4. Cmd+A in view mode
  var e = await empty(); await page.mouse.click(e[0], e[1]); await settle(page, 300);
  await press('ControlOrMeta+a', 600);
  var n = await page.evaluate(function () { return String(window.getSelection()).length; });
  ok('4. view mode, Cmd+A after a click on the map selects no page text', n === 0, n + ' characters');
  await page.evaluate(function () { window.getSelection().removeAllRanges(); });

  // 3. Properties' Multimer, then the arrows move the glyph
  await press('e', 2500);
  await page.waitForFunction(function (id) { var x = window.m2EditNow && window.m2EditNow(); return !!(x && x.id === id); }, id).catch(function () {});
  var g = null, multi = false;
  var all = await page.$$eval('#m2-img [data-n]', function (l) { return l.map(function (x) { var r = x.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2, r.width]; }); });
  for (var c of all) {
    if (c[2] < 30 || c[2] > 140 || c[0] < 350 || c[0] > 1250 || c[1] < 150 || c[1] > 850) continue;
    await page.mouse.click(c[0], c[1]); await settle(page, 300);
    if (await page.isVisible('#m2-ed-multimer')) { g = c; multi = true; break; }
  }
  if (!multi) ok('3. a glyph with Properties\' Multimer', false);
  else {
    await page.click('#m2-ed-multimer'); await settle(page, 600); await page.click('#m2-ed-multimer'); await settle(page, 800);
    var t0 = await text(); await press('ArrowRight');
    ok('3. edit mode, Multimer clicked, then ArrowRight moves the glyph', (await text()) !== t0);
  }
  await press('Escape', 400);

  // 5. Cmd+S in view mode after editing
  await press('e', 2500);
  await page.evaluate(function () { window.__dp = []; window.addEventListener('keydown', function (e) { if (e.key === 's') window.__dp.push(e.defaultPrevented); }); });
  await press('ControlOrMeta+s', 600);
  ok('5. view mode after editing: Cmd+S not taken by the editor', (await page.evaluate(function () { return window.__dp.pop(); })) === false);

  ok('no script error', !errs.length, errs.slice(0, 3).join(' | '));
  await b.close();
  console.log(bad ? bad + ' WRONG' : 'all ok');
  process.exit(bad ? 1 : 0);
})();
