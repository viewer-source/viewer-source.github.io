// Joining a circle only where it is free, and the ring's gap with the node as it is dragged (the owner's recording on
// the folate cycle), on the urea cycle on a circle (the test set's circle-urea-cycle-sbgn: eight members, a line
// of the circle's own between each two), opened by Add map from file:
//   1. oxaloacetate dragged onto the middle of the line from ARG1's process to ornithine (a line of the circle): not
//      caught during the drag (no ring lit), not a member after the drop;
//   2. that line deleted: the stretch is free; oxaloacetate dragged onto it is caught (the ring lit), the light ring's
//      gap closes up to it where it is shown during the drag, and it is a member after the drop;
//   3. oxaloacetate, now a member, slid along its stretch: during the drag the gap is where it is shown, not where the
//      drag began.
// Nothing is saved (no token). No script error.
//   node tests/circle-join.js [base address] [viewer folder: its editor and converter served in place of the page's] --data=<the site's data, cloned>
var { chromium } = require('playwright'), fs = require('fs'), path = require('path');
var settle = require('./lib/settle.js');   // waits for the page's pending work, the fixed time its limit
var OM = require('./lib/open-map.js'), argv = process.argv.slice(2).filter(function (a) { return !/^--/.test(a); });
var base = argv[0] || 'https://viewer-source.github.io/', local = argv[1];
(async function () {
  var b = await chromium.launch(), ctx = await b.newContext({ viewport: { width: 1400, height: 900 } }), page = await ctx.newPage(), errs = [], bad = 0;
  await ctx.addInitScript(function () { try { localStorage.setItem('atlas-drag-moves', 'off'); } catch (e) {} });
  page.on('pageerror', function (e) { errs.push(e.message); });
  page.on('dialog', function (d) { d.dismiss(); });
  var ok = function (what, v, more) { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + what + (more && !v ? '  ' + more : '')); };
  if (local) {
    var ed = require('./editor-now.js')(local);
    await page.route('**/editor/editor.js*', function (r) { r.fulfill({ status: 200, contentType: 'application/javascript', body: ed }); });
    await page.route('**/renderers/converter/*.js*', function (r) { var f = path.join(local, 'renderers/converter', new URL(r.request().url()).pathname.split('/').pop()); if (fs.existsSync(f)) r.fulfill({ status: 200, contentType: 'application/javascript', body: fs.readFileSync(f, 'utf8') }); else r.continue(); });
  }
  await OM.open(page, base, 'circle-urea-cycle-sbgn');
  await page.waitForSelector('.m2-ri[data-win="edit"]', { timeout: 60000 });
  if (!(await page.evaluate(function () { return !!(window.m2EditNow && window.m2EditNow()); }))) await page.click('.m2-ri[data-win="edit"]');
  await page.waitForFunction(function () { var n = window.m2EditNow && window.m2EditNow(); return !!n && !!n.text && n.text.indexOf('pARG') >= 0; }, null, { timeout: 60000 });
  await settle(page, 2500);
  var nodeAt = function (id) { return page.evaluate(function (id) { var r = document.querySelector('#m2-img [data-n="' + id + '"]').getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }, id); };
  var ring = function () { return page.evaluate(function () { var c = document.querySelector('#m2-edit-layer .m2-ed-ring'), m = c.getScreenCTM(); return [m.a * +c.getAttribute('cx') + m.e, m.d * +c.getAttribute('cy') + m.f, m.a * +c.getAttribute('r')]; }); };
  var lit = function () { return page.evaluate(function () { return !!document.querySelector('#m2-img .m2-ed-ringsel'); }); };
  var members = async function () { return ((await page.evaluate(function () { return window.m2EditCircles(); }))[0] || { m: [] }).m; };
  // the light ring's stretch ends within 6 px of node id's shown box: how many
  var endsAt = function (id) { return page.evaluate(function (id) {
    var r = document.querySelector('#m2-img [data-n="' + id + '"]').getBoundingClientRect(), n = 0;
    document.querySelectorAll('#m2-edit-layer .m2-ed-ringgap').forEach(function (p) {
      if (p.tagName !== 'path') return;
      var L = p.getTotalLength(), m = p.getScreenCTM();
      [p.getPointAtLength(0), p.getPointAtLength(L)].forEach(function (q) {
        var x = m.a * q.x + m.c * q.y + m.e, y = m.b * q.x + m.d * q.y + m.f;
        var dx = Math.max(r.left - x, 0, x - r.right), dy = Math.max(r.top - y, 0, y - r.bottom);
        if (Math.hypot(dx, dy) <= 6) n++;
      });
    });
    return n; }, id); };
  var dragTo = async function (from, to, during) {   // pressed on from, moved in steps to to, during(): read before the release
    await page.mouse.move(from[0], from[1]); await page.mouse.down();
    for (var k = 1; k <= 20; k++) { await page.mouse.move(from[0] + (to[0] - from[0]) * k / 20, from[1] + (to[1] - from[1]) * k / 20); await settle(page, 30); }
    await settle(page, 300);
    var v = during ? await during() : null;
    await page.mouse.up(); await settle(page, 1500);
    return v;
  };
  var C = await ring(), at = function (deg) { return [C[0] + C[2] * Math.cos(deg * Math.PI / 180), C[1] + C[2] * Math.sin(deg * Math.PI / 180)]; };
  var deg = function (P) { return Math.atan2(P[1] - C[1], P[0] - C[0]) * 180 / Math.PI; };
  var pa = deg(await nodeAt('pARG')), po = deg(await nodeAt('orn')), dd = ((po - pa) % 360 + 360) % 360, midA = pa + dd / 2;   // the stretch from ARG1's process round to ornithine
  // 1. onto the line: not caught
  var o0 = await nodeAt('oaa');
  await page.mouse.click(o0[0], o0[1]); await settle(page, 400);
  var l1 = await dragTo(o0, at(midA), lit);
  ok('1. over a line of the circle: not caught during the drag', !l1);
  ok('1. not a member after the drop', (await members()).indexOf('oaa') < 0, JSON.stringify(await members()));
  // 2. the line deleted, the stretch free
  await page.keyboard.press('Escape'); await page.mouse.click(1300, 860); await settle(page, 400);
  var lp = await page.evaluate(function () { var p = document.querySelector('#m2-img [data-e="a8"] path'), q = p.getPointAtLength(p.getTotalLength() * 0.3), m = p.getScreenCTM(); return [m.a * q.x + m.c * q.y + m.e, m.b * q.x + m.d * q.y + m.f]; });
  await page.mouse.click(lp[0], lp[1]); await settle(page, 500); await page.mouse.click(lp[0], lp[1]); await settle(page, 600);
  await page.keyboard.press('Delete'); await settle(page, 1500);
  ok('2. the line deleted', !/<arc id="a8"/.test(await page.evaluate(function () { return window.m2EditNow().ed; })));
  await page.keyboard.press('Escape'); await page.mouse.click(1300, 860); await settle(page, 400);
  var o1 = await nodeAt('oaa');
  await page.mouse.click(o1[0], o1[1]); await settle(page, 400);
  await dragTo(o1, o0);   // back where it was, off the circle
  var r2 = await dragTo(o0, at(midA), async function () { return { lit: await lit(), ends: await endsAt('oaa') }; });
  ok('2. over the free stretch: caught during the drag', r2.lit);
  ok('2. the ring closes up to it where it is shown (' + r2.ends + ' ends at it)', r2.ends >= 2);
  ok('2. a member after the drop', (await members()).indexOf('oaa') >= 0, JSON.stringify(await members()));
  // 3. slid along its stretch
  var o2 = await nodeAt('oaa'), a2 = deg(o2);
  var r3 = await dragTo(o2, at(a2 + dd / 8), async function () { var p = await nodeAt('oaa'); return { moved: Math.hypot(p[0] - o2[0], p[1] - o2[1]), ends: await endsAt('oaa') }; });
  ok('3. slid (' + r3.moved.toFixed(0) + ' px): the gap where it is shown (' + r3.ends + ' ends at it)', r3.moved > 10 && r3.ends >= 2);
  ok('no script error', !errs.length, errs.join(' | '));
  console.log(bad ? bad + ' wrong' : 'all ok');
  await b.close(); process.exit(bad ? 1 : 0);
})().catch(function (e) { console.error(e); process.exit(2); });
