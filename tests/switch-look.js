// Another map opened while editing a website map (an arrow key, a click in the list): through the switch the map window
// shows the next map as the viewer's, with no editing look, until editing is on it, as at a reload (book
// viewer/reload-blinks-15; it replaces the look held through the switch, book/website-editing.md):
//   1. every animation frame from the switch on: no website tag (m2-site-edit) and no grid while editing is not on.
//   2. at the end: editing on the next map, tagged.
//   3. editing ended by E: no tag, no grid.
//   4. the Edit window's panel through a switch: empty until editing is on the next map, never the window of the map
//      before, which takes no presses (book viewer/reload-blinks-15; it replaces the panel held as it was,
//      book/panel-steady.md): every frame either editing with the palette, the map's rows and undo and redo, or the Edit
//      window hidden in its place; to a CellDesigner map, its own set at the end; editing ended by E, the palette hidden.
//      The empty time is printed.
//   No script error.
// GitHub played by tests/lib/gh-mock.js (the site's maps are the owner's website maps, each with its working map); the
// website window off.
//   node tests/switch-look.js [base address] [viewer folder: its editor and its page's changes since REV (default HEAD) served in place of the site's]
var mapAddr = require('./lib/map-id.js');
var settle = require('./lib/settle.js');   // waits for the page's pending work, the fixed time its limit
require('./lib/side-left.js');
var { chromium } = require('playwright');
var base = process.argv[2] || 'https://viewer-source.github.io/', local = process.argv[3], bad = 0;
var ok = function (what, v, more) { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + what + (more && !v ? '  ' + more : '')); };
var A = 'sbgn-glycolysis-lines-2', B = 'mapk-cascade-lines-2';   // two website maps next to each other in the list (the CaSQ maps used before were deleted from the site)
(async function () {
  var b = await chromium.launch(), errs = [];
  var ctx = await b.newContext({ viewport: { width: 1400, height: 900 } }), page = await ctx.newPage();
  page.on('pageerror', function (e) { errs.push(e.message); });
  page.on('dialog', function (d) { d.accept().catch(function () {}); });
  if (local) { var ed = require('./editor-now.js')(local); await page.route('**/editor/editor.js*', function (r) { r.fulfill({ status: 200, contentType: 'application/javascript', body: ed }); }); }
  var S = await require('./lib/gh-mock.js')(page, ctx, base);
  if (local) {   // after gh-mock's routes, which would take the page's request first
    var hunks = require('./lib/page-hunks.js')(local, process.env.REV || 'HEAD');   // the page's own changes too (its CSS and script)
    var B0 = new URL(base); if (hunks.length) await page.route(function (u) { return u.origin === B0.origin && u.pathname === B0.pathname; }, async function (r) {
      var res = await r.fetch(), t = await res.text(), miss = 0;
      hunks.forEach(function (h) { if (t.indexOf(h[0]) < 0) miss++; else t = t.replace(h[0], function () { return h[1]; }); });
      if (miss) console.log('WRONG the viewer\'s changes did not apply to the page (' + miss + ' of ' + hunks.length + ')');
      r.fulfill({ response: res, body: t, headers: Object.assign({}, res.headers(), { 'content-type': 'text/html; charset=utf-8' }) });
    }); }
  // signed in, E on a website map edits its working map (atlas-app.html workFor, since 709b4e8a): the owner's two maps
  // as the data repository keeps them, a working file each that names its website map as its public version
  var W = { 'sample-glycolysis-lines-2': [A, 'Glycolysis'], 'sample-mapk-cascade-lines-2': [B, 'MAPK cascade'] };
  S.listing = [];
  for (var w in W) {
    var f = await ctx.request.get(new URL('/downloads/' + W[w][0] + '.sbgn', base).href);
    S.files['maps/' + w + '.sbgn'] = await f.text();
    S.files['maps/' + w + '.md'] = '---\ntitle: "' + W[w][1] + '"\ntopic: "' + W[w][1] + '"\npublic: "' + W[w][0] + '"\npublished: "live"\n---\n';
    S.listing.push('maps/' + w + '.sbgn', 'maps/' + w + '.md');
  }
  await page.goto(await mapAddr.url(base + '?style=site-and-my-maps'), { waitUntil: 'load' });
  await page.evaluate(function () { localStorage.setItem('atlas-edit-token', 'test-token'); localStorage.setItem('atlas-remind-off', '{"site":1}'); });
  await page.goto('about:blank'); await page.goto(await mapAddr.url(base + '?style=site-and-my-maps#' + A), { waitUntil: 'load' }); await settle(page, 6000);
  await page.mouse.click(700, 450); await page.keyboard.press('e');
  await page.waitForFunction(function () { return !!document.querySelector('.m2-editing'); }, null, { timeout: 20000 }).catch(function () {});
  await settle(page, 1500);
  var look = function () { return page.evaluate(function () { var v = document.getElementById('m2-view'), g = document.getElementById('m2-ed-gridcv'); return { frame: v.classList.contains('m2-site-edit'), grid: !!g && g.style.display !== 'none' && g.parentNode === v, editing: !!document.querySelector('.m2-editing') }; }); };
  var l0 = await look();
  ok('0. editing the website map: tagged, the grid shown', l0.frame && l0.grid && l0.editing, JSON.stringify(l0));
  // 1. sampled every animation frame for 4 s from the switch
  var sw = async function (id) {
    return page.evaluate(function (id) {
      return new Promise(function (res) {
        var v = document.getElementById('m2-view'), out = [], t0 = performance.now();
        (function f() {
          var g = document.getElementById('m2-ed-gridcv');
          out.push({ t: Math.round(performance.now() - t0), frame: v.classList.contains('m2-site-edit'), grid: !!g && g.style.display !== 'none' && g.parentNode === v && getComputedStyle(g).visibility !== 'hidden', editing: !!document.querySelector('.m2-editing') });
          if (performance.now() - t0 < 4000) requestAnimationFrame(f); else res(out);
        })();
        location.hash = id;
      });
    }, await mapAddr.hash(page, id));
  };
  for (var i = 0; i < 2; i++) {
    var to = i ? A : B, s = await sw(to), gaps = s.filter(function (x) { return !x.editing && (x.frame || x.grid); }), last = s[s.length - 1];
    ok('1. to ' + to + ': no frame of ' + s.length + ' with the website tag or the grid before editing is on', !gaps.length, gaps.length + ' frames: ' + JSON.stringify(gaps.slice(0, 4)));
    ok('2. editing on ' + to + ' at the end, tagged', last.editing && last.frame && last.grid, JSON.stringify(last));
    await settle(page, 800);
  }
  // 4. the panel through a switch: two SBGN-ML maps, the same setup (PD)
  var P1 = 'test-glycolysis-sbgn', P2 = 'test-aspirin-sbgn', CD = 'test-aspirin-celldesigner';
  var panel = async function (id, ms) {
    return page.evaluate(function (a) {
      return new Promise(function (res) {
        var out = [], t0 = performance.now();
        (function f() {
          var w = document.getElementById('m2-editwin'), pal = w.querySelector('.m2-ed-palette'), pm = w.querySelector('.m2-ed-pmap'), u = document.getElementById('m2-ed-undo'), r = document.getElementById('m2-ed-redo');
          var ep = document.getElementById('m2-epanel'), pr = ep && ep.getBoundingClientRect();
          out.push({ t: Math.round(performance.now() - t0), pal: !!pal && !pal.hidden && pal.offsetHeight > 0, pmap: !!pm && !pm.hidden, undo: !u.disabled && !r.disabled, editing: !!document.querySelector('.m2-editing'), signs: pal ? pal.querySelectorAll('button[data-make]').length : 0,
            shown: getComputedStyle(w).visibility !== 'hidden' && w.getBoundingClientRect().width > 0, pw: pr ? Math.round(pr.width) : -1 });
          if (performance.now() - t0 < a[1]) requestAnimationFrame(f); else res(out);
        })();
        location.hash = a[0];
      });
    }, [await mapAddr.hash(page, id), ms]);
  };
  await panel(P1, 4000); await settle(page, 800);
  var p0 = await panel(P1, 300), at0 = p0[p0.length - 1];
  ok('4. editing ' + P1 + ': the palette, the map rows, undo and redo shown', at0.editing && at0.pal && at0.pmap && at0.undo, JSON.stringify(at0));
  for (var j = 0; j < 2; j++) {
    var tp = j ? P1 : P2, q = await panel(tp, 4000), ql = q[q.length - 1];
    var dead = q.filter(function (x) { return !x.editing && x.shown; }), half = q.filter(function (x) { return x.editing && x.shown && (!x.pal || !x.pmap); });
    var off = q.filter(function (x) { return !x.editing; }), pws = q.map(function (x) { return x.pw; }).filter(function (v, k, l) { return l.indexOf(v) === k; });
    ok('4. to ' + tp + ': no frame of ' + q.length + ' with the Edit window shown before editing is on', !dead.length, dead.length + ' frames: ' + JSON.stringify(dead.slice(0, 4)));
    ok('4. to ' + tp + ': no frame editing without the palette and the map rows', !half.length, half.length + ' frames: ' + JSON.stringify(half.slice(0, 4)));
    ok('4. to ' + tp + ': the panel keeps its width', pws.length === 1, JSON.stringify(pws));
    console.log('      empty panel ' + (off.length ? off[off.length - 1].t - off[0].t : 0) + ' ms (' + off.length + ' frames)');
    ok('4. editing on ' + tp + ' at the end, the panel shown', ql.editing && ql.pal && ql.pmap, JSON.stringify(ql));
    await settle(page, 800);
  }
  var c = await panel(CD, 6000), cl = c[c.length - 1];
  ok('4. to ' + CD + ': editing on, its palette shown', cl.editing && cl.pal && cl.signs > 0, JSON.stringify(cl));
  await panel(P1, 5000); await settle(page, 800);
  // 3. editing ended (E): the look goes with it
  await page.mouse.click(700, 450); await page.keyboard.press('e'); await settle(page, 1500);
  var l3 = await look();
  ok('3. E again: editing ended, no tag, no grid', !l3.editing && !l3.frame && !l3.grid, JSON.stringify(l3));
  var p3 = await page.evaluate(function () { var pal = document.querySelector('#m2-editwin .m2-ed-palette'); return !pal || pal.hidden; });
  ok('3. E again: the palette hidden', p3);
  ok('no script error', !errs.length, errs.join(' | '));
  await b.close();
  console.log(bad ? bad + ' wrong' : 'all ok');
  process.exit(bad ? 1 : 0);
})().catch(function (e) { console.error(e); process.exit(1); });
