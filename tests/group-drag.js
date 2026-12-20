// Several things selected, a drag on a line moves them all (core.js groupPress): on Testing Glycolysis in SBGN-ML, CellDesigner and GraphML, in edit mode, the working tree's
// editor routed into the live page. Case 1: everything selected (Cmd+A), a drag from the middle of a line, off every
// node: every node moved by the same step as the pointer, the selection kept whole, one undo step puts all back; the
// same from a line's end where it meets its node (no end moved alone). Case
// 2: one line selected alone, the same drag: the nodes stay, the line gets a new bend point (its own gesture, as
// before). Case 3: two nodes and the lines between them selected (Shift with clicks), a drag from one of those lines:
// both nodes moved. Case 4 (the case seen): everything copied, deleted (where Delete takes it) and pasted, a drag from a
// line of the paste moves the whole paste, the rest stays; on CellDesigner also from a modifier's line (Aspirin's
// inhibitions), which the paste selects with its reactions. Nothing is saved (no token). No script error.
//   node tests/group-drag.js [base address]      (run from viewer/, after node editor/build.js; OLD=1: the committed editor,
//   to see a case fail before a change; MAPS=<id>,<id>: those maps only)
var mapAddr = require('./lib/map-id.js');
require('./lib/side-left.js');   // written for the Edit window in the list's place (Left)
var { chromium } = require('playwright'), fs = require('fs'), path = require('path');
var base = process.argv[2] || 'https://viewer-source.github.io/';
var MAPS = process.env.MAPS ? process.env.MAPS.split(',') : ['test-glycolysis-sbgn', 'test-glycolysis-celldesigner', 'test-glycolysis-graphml', 'test-aspirin-celldesigner'];
var ED = process.env.OLD ? require('child_process').execSync('git show HEAD:viewer/editor/editor.js', { maxBuffer: 1 << 28 }).toString() : fs.readFileSync(path.join(__dirname, '..', 'editor', 'editor.js'), 'utf8');
(async function () {
  var b = await chromium.launch(), page = await b.newPage({ viewport: { width: 1400, height: 900 } }), errs = [], bad = 0;
  await page.route(/\/editor\/editor\.js(\?|$)/, function (r) { r.fulfill({ contentType: 'application/javascript', body: ED }); });
  page.on('pageerror', function (e) { errs.push(e.message); });
  await page.addInitScript(function () { try { localStorage.setItem('atlas-edit-level', 'full'); } catch (e) {} });
  var ok = function (what, v, more) { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + what + (more && !v ? '  ' + more : '')); };
  var mod = process.platform === 'darwin' ? 'Meta' : 'Control';
  var now = function () { return page.evaluate(function () { return window.m2EditNow().text; }); };
  var rects = function () { return page.$$eval('#m2-img [data-n]', function (l) { var o = {}; l.forEach(function (g) { var r = g.getBoundingClientRect(); o[g.getAttribute('data-n')] = [r.left, r.top, r.right, r.bottom]; }); return o; }); };
  // lines' middles on screen, each off every node by 8 px, inside the map's window; with the line's ends (nearest nodes)
  var middles = function () { return page.evaluate(function () {
    var v = document.querySelector('#m2-view').getBoundingClientRect(), ns = Array.prototype.slice.call(document.querySelectorAll('#m2-img [data-n]')).map(function (g) { return [g.getAttribute('data-n'), g.getBoundingClientRect()]; });
    var off = function (x, y) { return ns.every(function (n) { var r = n[1]; return x < r.left - 8 || x > r.right + 8 || y < r.top - 8 || y > r.bottom + 8; }); };
    var near = function (x, y) { var best = null; ns.forEach(function (n) { var r = n[1], d = Math.max(r.left - x, 0, x - r.right) + Math.max(r.top - y, 0, y - r.bottom); if (!best || d < best[1]) best = [n[0], d]; }); return best[0]; };
    var out = [];
    document.querySelectorAll('#m2-img g[data-e]').forEach(function (g) {
      var p = g.querySelector('path, line, polyline'); if (!p || !p.getTotalLength) return;
      var L = p.getTotalLength(); if (L < 30) return;
      var m = p.getScreenCTM(), at = function (t) { var q = p.getPointAtLength(L * t); return [m.a * q.x + m.c * q.y + m.e, m.b * q.x + m.d * q.y + m.f]; };
      var c = at(0.5), s = at(0), t = at(1), en = at(2 / L);   // en: 2 px into the line from its start
      if (c[0] < v.left + 40 || c[0] > v.right - 40 || c[1] < v.top + 40 || c[1] > v.bottom - 40 || !off(c[0], c[1])) return;
      out.push({ e: g.getAttribute('data-e'), at: c, end: en, s: near(s[0], s[1]), t: near(t[0], t[1]) });
    });
    return out; }); };
  var clear = async function () { await page.keyboard.press('Escape'); await page.mouse.click(8, 890); await page.waitForTimeout(200); };
  var dragFrom = async function (P, d) { await page.mouse.move(P[0], P[1]); await page.mouse.down(); await page.mouse.move(P[0] + d[0] / 2, P[1] + d[1] / 2, { steps: 5 }); await page.mouse.move(P[0] + d[0], P[1] + d[1], { steps: 5 }); await page.mouse.up(); await page.waitForTimeout(3000); };
  // the nodes not moved by one common step near the pointer's (the grid may snap it by up to a step); stay: those left
  // where they were are allowed (a process glyph moves only with its whole reaction)
  var shifted = function (R0, R1, ids, d, stay) {
    var by = function (k) { var a = R0[k], c = R1[k]; return c ? [c[0] - a[0], c[1] - a[1]] : null; }, ref = null;
    ids.forEach(function (k) { var v = by(k); if (!ref && v && (Math.abs(v[0]) > 1 || Math.abs(v[1]) > 1)) ref = v; });
    if (!ref || Math.abs(ref[0] - d[0]) > 20 || Math.abs(ref[1] - d[1]) > 20) return ids;
    return ids.filter(function (k) { var v = by(k); if (!v) return true; if (stay && Math.abs(v[0]) <= 1 && Math.abs(v[1]) <= 1) return false; return Math.abs(v[0] - ref[0]) > 1 || Math.abs(v[1] - ref[1]) > 1; });
  };
  var still = function (R0, R1) { return Object.keys(R0).filter(function (k) { if (/\|proc$/.test(k)) return false;   // a CellDesigner process glyph sits midway on its bent line
 var a = R0[k], c = R1[k]; return !c || Math.abs(c[0] - a[0]) > 1 || Math.abs(c[1] - a[1]) > 1; }); };
  var D = [60, 40];

  for (var h of MAPS) {
    await page.goto('about:blank'); await page.goto(await mapAddr.url(base + '#' + h), { waitUntil: 'load' });
    await page.waitForSelector('.m2-ri[data-win="edit"]', { timeout: 60000 });
    await page.click('.m2-ri[data-win="edit"]');
    await page.waitForFunction(function () { return !!window.m2EditNow() && document.querySelectorAll('#m2-img [data-n]').length > 0; }, null, { timeout: 30000 }); await page.waitForTimeout(3000);
    var ms = await middles();
    ok(h + ': a line with its middle off every node on screen', ms.length > 0);
    if (!ms.length) continue;
    var M = ms[0];
    // a first change may move the whole map out of negative places (a format's own opening): made and undone first,
    // so each case's undo is compared with the map as edited
    await clear(); await page.mouse.move(700, 450); await page.keyboard.press(mod + '+a'); await page.keyboard.press('ArrowRight'); await page.waitForTimeout(1500);
    await page.keyboard.press(mod + '+z'); await page.waitForTimeout(1500);

    // 1: everything selected, a drag from a line's middle moves everything
    await clear(); await page.mouse.move(700, 450); await page.keyboard.press(mod + '+a'); await page.waitForTimeout(400);
    var t0 = await now(), R0 = await rects(), all = Object.keys(R0);
    await dragFrom(M.at, D);
    var R1 = await rects(), wrong = shifted(R0, R1, all.filter(function (k) { return !/\|proc$/.test(k); }), D);
    ok(h + ', all selected: every node moved by one step with the line pressed (' + all.length + ')', !wrong.length, wrong.length + ' not moved: ' + wrong.slice(0, 5).map(function (k) { return k + ' by ' + (R1[k] ? [Math.round(R1[k][0] - R0[k][0]), Math.round(R1[k][1] - R0[k][1])] : 'gone'); }).join(' '));
    ok(h + ', all selected: the file changed', (await now()) !== t0);
    await page.keyboard.press(mod + '+z'); await page.waitForTimeout(1500);
    ok(h + ', all selected: one undo puts it back', (await now()) === t0);

    // 1b: everything selected, a drag from a line's end where it meets its node: the group moves, the end stays on it
    await clear(); await page.mouse.move(700, 450); await page.keyboard.press(mod + '+a'); await page.waitForTimeout(400);
    t0 = await now(); R0 = await rects();
    var hd = function (Q) { return Object.keys(R0).some(function (k) { var r = R0[k], xs = [r[0], (r[0] + r[2]) / 2, r[2]], ys = [r[1], (r[1] + r[3]) / 2, r[3]];   // a selected node's eight handles resize it
      return xs.some(function (x) { return ys.some(function (y) { return Math.abs(x - Q[0]) < 9 && Math.abs(y - Q[1]) < 9; }); }); }); };
    var ME = (await middles()).find(function (q) { return !hd(q.end); });
    ok(h + ': a line\'s end away from the handles', !!ME);
    if (ME) await dragFrom(ME.end, D);
    R1 = await rects(); wrong = shifted(R0, R1, all.filter(function (k) { return !/\|proc$/.test(k); }), D);
    ok(h + ', all selected, a line\'s end pressed: every node moved by one step', !wrong.length, wrong.length + ' not moved');
    await page.keyboard.press(mod + '+z'); await page.waitForTimeout(1500);
    ok(h + ', all selected, a line\'s end pressed: undone', (await now()) === t0);

    // 2: one line alone: its own drag, a new bend point, the nodes stay
    await clear(); M = (await middles())[0];
    await page.mouse.click(M.at[0], M.at[1]); await page.waitForTimeout(400);
    t0 = await now(); R0 = await rects();
    await dragFrom(M.at, D);
    R1 = await rects(); var moved = still(R0, R1);
    ok(h + ', one line selected: no node moved', !moved.length, moved.join(' '));
    ok(h + ', one line selected: the line changed (a new bend point)', (await now()) !== t0);
    await page.keyboard.press(mod + '+z'); await page.waitForTimeout(1500);
    ok(h + ', one line selected: undone', (await now()) === t0);

    // 3: two nodes and a line between them (Shift with clicks), a drag from the line moves both nodes
    await clear(); M = (await middles()).find(function (q) { return q.s !== q.t; });
    if (!M) { ok(h + ': a line between two nodes', false); continue; }
    R0 = await rects();
    var cen = function (k) { var r = R0[k]; return [(r[0] + r[2]) / 2, (r[1] + r[3]) / 2]; };
    await page.mouse.click(cen(M.s)[0], cen(M.s)[1]); await page.waitForTimeout(300);
    await page.keyboard.down('Shift');
    await page.mouse.click(cen(M.t)[0], cen(M.t)[1]); await page.waitForTimeout(300);
    await page.mouse.click(M.at[0], M.at[1]); await page.waitForTimeout(300);
    await page.keyboard.up('Shift');
    var nsel = await page.$$eval('.m2-ed-handle', function (l) { return l.length / 8; });
    t0 = await now();
    await dragFrom(M.at, D);
    R1 = await rects(); wrong = shifted(R0, R1, [M.s, M.t], D, true);
    ok(h + ', two nodes and their line: its nodes moved with the line pressed (a process glyph may stay)', !wrong.length, wrong.map(function (k) { return k + ' by ' + (R1[k] ? [Math.round(R1[k][0] - R0[k][0]), Math.round(R1[k][1] - R0[k][1])] : 'gone'); }).join(' ') + ' (' + nsel + ' selected, ' + JSON.stringify(M) + ')');
    await page.keyboard.press(mod + '+z'); await page.waitForTimeout(1500);
    ok(h + ', two nodes and their line: undone', (await now()) === t0);

    // 4: the case seen (a paste): everything copied and pasted, the paste selected; a drag from one of its lines moves
    // the whole paste, what else is there stays. A paste on its own map lands on its original, which a press would find
    // first: the originals are deleted before the paste (GraphML's Delete takes nothing: the paste lies over them there,
    // drawn last, and is the one pressed)
    await clear(); await page.mouse.move(700, 450); await page.keyboard.press(mod + '+a'); await page.keyboard.press(mod + '+c');
    await page.keyboard.press('Delete'); await page.waitForTimeout(2000); all = Object.keys(await rects());
    await page.keyboard.press(mod + '+v'); await page.waitForTimeout(3000);
    R0 = await rects(); t0 = await now();
    var olds = all.filter(function (k) { return R0[k]; }), news = Object.keys(R0).filter(function (k) { return olds.indexOf(k) < 0 && !/\|proc$/.test(k); });
    var oldE = ms.map(function (q) { return q.e; }), P4 = (await middles()).find(function (q) { return !olds.length || oldE.indexOf(q.e) < 0; });   // the originals gone: any line is the paste's
    ok(h + ', pasted: nodes pasted and a line of the paste on screen', news.length > 0 && !!P4, news.length + ' new');
    // 4b, first, as the paste left it: a modifier's line of the paste (CellDesigner: inhibition, catalysis), selected
    // with it, moves it whole too
    var PM = (await middles()).find(function (q) { return /\|m\d+$/.test(q.e); });
    if (PM && news.length && !olds.length) {   // the originals deleted (Cmd+A below takes only the paste)
      R0 = await rects(); t0 = await now();
      await dragFrom(PM.at, D);
      R1 = await rects(); wrong = shifted(R0, R1, news, D);
      var moved = (await now()) !== t0;   // the file changed: the paste moved, not the map (the originals gone, a map moved looks the same)
      ok(h + ', pasted: a modifier\'s line pressed moves the whole paste', moved && !wrong.length, (moved ? '' : 'the map moved, not the paste; ') + wrong.length + ' not moved, pressed ' + PM.e);
      if ((await now()) !== t0) { await page.keyboard.press(mod + '+z'); await page.waitForTimeout(1500); }
      else await dragFrom([PM.at[0] + D[0], PM.at[1] + D[1]], [-D[0], -D[1]]);   // the map moved: moved back
      await page.keyboard.press(mod + '+a'); await page.waitForTimeout(400);   // the paste selected again, for the case below
      R0 = await rects(); t0 = await now();
    }
    if (news.length && P4) {
      await dragFrom(P4.at, D);
      R1 = await rects(); wrong = shifted(R0, R1, news, D);
      ok(h + ', pasted: the whole paste moved with its line pressed (' + news.length + ')', !wrong.length, wrong.length + ' not: ' + wrong.slice(0, 5).map(function (k) { return k + ' by ' + (R1[k] ? [Math.round(R1[k][0] - R0[k][0]), Math.round(R1[k][1] - R0[k][1])] : 'gone'); }).join(' ') + ' pressed ' + JSON.stringify(P4));
      var gone = still(R0, R1).filter(function (k) { return olds.indexOf(k) >= 0; });
      ok(h + ', pasted: the rest stayed', !gone.length, gone.slice(0, 5).join(' '));
      await page.keyboard.press(mod + '+z'); await page.waitForTimeout(1500);
      ok(h + ', pasted: the move undone', (await now()) === t0);
    }
  }
  ok('no script error', !errs.length, errs.join(' | '));
  await b.close();
  console.log(bad ? bad + ' wrong' : 'all ok');
  process.exit(bad ? 1 : 0);
})();
