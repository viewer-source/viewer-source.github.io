// The panel on the right is one place: the Edit window and the Overlays panel (and any plugin's part) open at one width,
// the same on every switch, and a width dragged on either separator is the width of both, kept over a reload; with two
// different widths kept from before, the wider one. A rail button shows its panel: Overlays pressed while the Edit window
// shows switches to Overlays, Edit pressed while Overlays shows switches to the Edit window, Overlays pressed while its
// own panel shows closes it, as its cross (61639c21); the pencil is the one mode switch, so pressed while editing it leaves
// edit mode and the right panel closes: the panel open before Edit (Overlays, here) is not brought back;
// Overlays pressed while editing still leaves edit mode with its panel shown. Only the button of the panel in view looks pressed.
//   node tests/right-panel-switch.js [base] [--local]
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
  // two widths kept from before, as by the two separators: the Edit window's 300, the annotations' 270
  await ctx.addInitScript(function () { try { if (!sessionStorage.getItem('rp-seeded')) { sessionStorage.setItem('rp-seeded', '1'); localStorage.setItem('atlas-edit-width:' + location.pathname, '300'); localStorage.setItem('atlas-info-width:' + location.pathname, '270'); } } catch (e) {} });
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
      var w = function (s) { var x = document.querySelector(s); if (!x || !x.offsetParent) return 0; var r = x.getBoundingClientRect(); return r.width > 20 && r.height > 20 ? r.width : 0; };
      var g = document.querySelector('.m2'), info = document.getElementById('m2-info');
      var pressed = function (k) { var x = document.querySelector('#m2-rail .m2-ri[data-win="' + k + '"]'); return !!x && /\bm2-(open|plug-on)\b/.test(x.className); };
      return { edit: w('#m2-epanel'), info: info.childNodes.length ? w('#m2-info') : 0, editing: g.classList.contains('m2-editing'),
        ovl: !!document.querySelector('#m2-info .m2-ov-head') && w('#m2-info') > 0, pe: pressed('edit'), pp: pressed('plug') };
    });
  };
  var click = async function (k) {
    await page.click('#m2-rail .m2-ri[data-win="' + k + '"]');
    if (k === 'edit') await page.waitForFunction(function () { var g = document.querySelector('.m2'); return g.classList.contains('m2-editing') === g.classList.contains('m2-win-edit'); }, null, { timeout: 30000 }).catch(function () {});
    else await page.waitForFunction(function () { return !document.querySelector('.m2').classList.contains('m2-editing'); }, null, { timeout: 30000 }).catch(function () {});
    await settle(page, 700);
    return state();
  };
  await page.goto(await mapAddr.url(base + '#' + MAP), { waitUntil: 'load' });
  await page.waitForFunction(function () { return /\.svg|^blob:/.test(document.getElementById('m2-img').src || ''); }, null, { timeout: 30000 }); await settle(page, 1500);
  var widths = [], steps = [['edit', 'edit'], ['plug', 'ovl'], ['edit', 'edit'], ['plug', 'ovl'], ['plug', 'none'], ['plug', 'ovl'], ['edit', 'edit'], ['edit', 'none'], ['edit', 'edit'], ['plug', 'ovl']];
  for (var i = 0; i < steps.length; i++) {
    var s = await click(steps[i][0]); if (steps[i][1] === 'ovl') { await page.waitForSelector('#m2-info .m2-ov-head', { timeout: 20000 }).catch(function () {}); s = await state(); }
    var want = steps[i][1], shown = want === 'edit' ? s.edit : s.info;
    var label = (i + 1) + '. ' + (steps[i][0] === 'plug' ? 'Overlays' : 'Edit') + ' pressed: ';
    if (want === 'none') { ok(label + (steps[i][0] === 'edit' ? 'edit mode left, no panel (the one from before Edit not brought back)' : 'its own panel showing, the press closes it'), !s.info && !s.edit && !s.editing && !s.pp && !s.pe, JSON.stringify(s)); continue; }
    ok(label + (want === 'edit' ? 'the Edit window shows, editing' : 'the Overlays panel shows, view mode'), want === 'edit' ? s.edit > 0 && s.editing && !s.info : s.ovl && !s.editing && !s.edit, JSON.stringify(s));
    ok(label + 'only its button pressed', want === 'edit' ? s.pe && !s.pp : s.pp && !s.pe, JSON.stringify(s));
    if (shown) widths.push(Math.round(shown));
  }
  var lo = Math.min.apply(null, widths), hi = Math.max.apply(null, widths);
  ok('one width on every switch (' + widths.join(',') + ')', widths.length === steps.filter(function (x) { return x[1] !== 'none'; }).length && hi - lo <= 1);
  ok('the wider of the two widths kept from before (300 at the page zoom)', Math.abs(hi - 300 * (await page.evaluate(function () { return parseFloat(getComputedStyle(document.documentElement).zoom) || 1; }))) <= 2, String(hi));
  // the Overlays panel: no cross in its head; its icon closes it (book viewer/interface-recipe-5)
  ok('no cross in the Overlays panel\'s head', await page.evaluate(function () { var x = document.querySelector('#m2-info > .m2-info-head > .m2-info-close'); return !x || !x.offsetParent; }));
  await page.click('#m2-rail .m2-ri[data-win="plug"]'); await settle(page, 400); var c = await state(); ok('its icon closes the Overlays panel', !c.info && !c.pp, JSON.stringify(c));
  // a width dragged on the Edit window's separator is the Overlays panel's too, and kept over a reload
  await click('edit');
  var sp = await page.$('#m2-split-e'), bb = await sp.boundingBox();
  await page.mouse.move(bb.x + bb.width / 2, bb.y + 40); await page.mouse.down(); await page.mouse.move(bb.x + bb.width / 2 - 30, bb.y + 40, { steps: 6 }); await page.mouse.move(bb.x + bb.width / 2 - 60, bb.y + 40, { steps: 6 }); await page.mouse.up(); await settle(page, 400);
  var d1 = await state(), d2 = await click('plug');
  ok('dragged wider on the Edit window, the Overlays panel as wide (' + Math.round(d1.edit) + ', ' + Math.round(d2.info) + ')', d1.edit - hi > 30 && Math.abs(d1.edit - d2.info) <= 1);
  await page.reload({ waitUntil: 'load' }); await page.waitForFunction(function () { return /\.svg|^blob:/.test(document.getElementById('m2-img').src || ''); }, null, { timeout: 30000 }); await settle(page, 1500);
  var r = await state();   // the Overlays panel shown before the reload opens again by itself (ovlKeep); a press now would close it
  if (!r.info) { r = await click('plug'); await page.waitForSelector('#m2-info .m2-ov-head', { timeout: 20000 }).catch(function () {}); r = await state(); }
  ok('the width kept over a reload (' + Math.round(r.info) + ')', Math.abs(r.info - d2.info) <= 1, JSON.stringify(r));
  // the key E the same way: Overlays open, E into edit mode, E out of it, no panel
  await page.keyboard.press('e');
  await page.waitForFunction(function () { return document.querySelector('.m2').classList.contains('m2-editing'); }, null, { timeout: 30000 }).catch(function () {}); await settle(page, 700);
  await page.keyboard.press('e');
  await page.waitForFunction(function () { return !document.querySelector('.m2').classList.contains('m2-editing'); }, null, { timeout: 30000 }).catch(function () {}); await settle(page, 700);
  var k = await state(); ok('the key E out of edit mode: no panel (Overlays open before not brought back)', r.ovl && !k.info && !k.edit && !k.editing && !k.pp, JSON.stringify(k));
  ok('no page errors', !errs.length, errs.join(' | '));
  await b.close();
  console.log(bad ? bad + ' WRONG' : 'all ok');
  process.exit(bad ? 1 : 0);
})();
