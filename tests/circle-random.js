// The random pass of Make a circle (notes/make-a-circle/forgiving.md, Tests, piece 6): on copies of the demo's cycle maps
// (test-maps/circles-forgiving/random-*: citric acid, urea, folate, glucose metabolism; written by
// tools/circles-forgiving/make_cases.py), selections drawn from a fixed seed, planted as the editor's selection (the clicks are circle-loops.js's), the
// right-click a real one: a loop
// found by a random walk along the flow lines (with or without a few extra nodes), a ball of nodes round one node, or a
// walk; the right-click on one node of the selection; Make a circle wherever it is offered. The circles made stay, so
// later ones meet earlier ones (shared molecules, shared processes, refusals). After each Make a circle:
//   one circle more; every earlier circle as it was (members, centre, radius; C1: no member taken off another circle);
//   the loop the menu kept is all selected (the loop from the selected nodes only) and the new circle's members are of
//   that loop; every member of the new circle on it (a shared process by its crossing ports: book/circles-spaces.md,
//   rules 6 and 7); members that moved overlap no other member of it; a main and its joined circles (main-circle.md N1:
//   each circle joined to one earlier circle joined to none; another joined circle of the same main met only at the main's
//   items; two members at most); no node on an earlier circle moved; a node that moved and is no member is a rider (on no
//   circle, reached from a member through nodes on no circle, within one diameter of it before the move); a rider
//   joined to one member alone keeps its distance to it (moved with it, or turned about it); the earlier circles' own
//   lines still theirs (a shift of the whole map out of negative places, core.js noNegative, taken out first); undone, back byte for byte; redone, the same file. Every fifth run: the same nodes selected in
//   the other order give the same loop. At the end of each map: the file as it stands opened again, every circle kept
//   with its members.
// A break is printed with the map, the seed's run number and the selection, to be kept as a scenario file.
// Nothing is saved (no token). No script error.
// The list's run (browser-list.tsv) is a short one, within the runner's 10 minutes: --runs=20 --per=5, five on each map (3 minutes here); the
// whole pass (200, about 3 to 4 hours) by hand at a block's end. The break the whole pass found at its try 377 is kept as a
// fixed case, circle-joints.js part 3.
//   node tests/circle-random.js [base address] [viewer folder] --data=<clone of the site's data repository> [--runs=200] [--per=12] [--seed=6] [--only=<map>]
var { chromium } = require('playwright'), fs = require('fs'), os = require('os'), path = require('path');
var settle = require('./lib/settle.js');   // waits for the page's pending work, the fixed time its limit
var OM = require('./lib/open-map.js'), argv = process.argv.slice(2).filter(function (a) { return !/^--/.test(a); });
var opt = function (k, d) { var a = process.argv.filter(function (x) { return x.indexOf('--' + k + '=') === 0; })[0]; return a ? a.slice(k.length + 3) : d; };
var base = argv[0] || 'https://viewer-source.github.io/', local = argv[1];
var data = opt('data', ''), DIR = path.join(data, 'test-maps', 'circles-forgiving');
if (!data) throw new Error('give --data=<clone of the site\'s data repository> (its scenario maps)');
var RUNS = +opt('runs', 200), SEED = +opt('seed', 6), only = opt('only', '');
var MAPS = ['random-proposal-citric-acid-cycle', 'random-proposal-urea-cycle', 'random-circle-folate-cycle', 'random-circle-glucose-metabolism'];
var PER = +opt('per', 12), TOL = 2;   // 12 Make a circle runs on one copy before the next map is opened (--per: fewer, so a short run reaches every map)
var rnd = (function (a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; var t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; })(SEED);
var pick = function (a) { return a[Math.floor(rnd() * a.length)]; };
(async function () {
  var b = await chromium.launch(), page = await b.newPage({ viewport: { width: 1400, height: 900 } }), errs = [], bad = 0, breaks = [];
  page.on('pageerror', function (e) { errs.push(e.message); });
  page.on('dialog', function (d) { d.dismiss(); });
  var where = '';
  var ok = function (what, v, more) { if (!v) { bad++; breaks.push(where + ': ' + what + (more ? '  ' + more : '')); console.log('WRONG ' + where + ': ' + what + (more ? '  ' + more : '')); } return v; };
  if (local) {
    var ed = require('./editor-now.js')(local);
    await page.route('**/editor/editor.js*', function (r) { r.fulfill({ status: 200, contentType: 'application/javascript', body: ed }); });
    await page.route('**/renderers/converter/*.js*', function (r) { r.fulfill({ status: 200, contentType: 'application/javascript', body: fs.readFileSync(path.join(local, 'renderers/converter', new URL(r.request().url()).pathname.split('/').pop()), 'utf8') }); });
    await page.route('**/renderers/yrender/yrender.js*', function (r) { r.fulfill({ status: 200, contentType: 'application/javascript', body: fs.readFileSync(path.join(local, 'renderers/yrender/yrender.js'), 'utf8') }); });
  }
  var now = function () { return page.evaluate(function () { return window.m2EditNow().ed; }); };
  var circles = function () { return page.evaluate(function () { return window.m2EditCircles ? window.m2EditCircles() : []; }); };
  var ownLines = function () { return page.evaluate(function () { return window.m2EditOwnLines ? window.m2EditOwnLines() : {}; }); };
  var graph = function (noCyc) { return page.evaluate(function (noCyc) {   // the map's top glyphs (box, process or not) and its lines: flow (consumption, production) and all
    var d = new DOMParser().parseFromString(window.m2EditNow().ed, 'text/xml'), G = {}, port = {}, flow = {}, any = {};
    Array.prototype.forEach.call(d.getElementsByTagNameNS('*', 'glyph'), function (g) {
      if (g.parentNode.localName !== 'map') return;
      var cls = g.getAttribute('class'), bb = Array.prototype.filter.call(g.children, function (c) { return c.localName === 'bbox'; })[0];
      if (!bb || /compartment|tag|submap|terminal|text|annotation/.test(cls)) return;
      var id = g.getAttribute('id');
      G[id] = { b: ['x', 'y', 'w', 'h'].map(function (k) { return parseFloat(bb.getAttribute(k)); }), p: /process$|association|dissociation/.test(cls), c: cls };
      port[id] = id; flow[id] = []; any[id] = [];
      Array.prototype.forEach.call(g.getElementsByTagNameNS('*', 'glyph'), function (h) { port[h.getAttribute('id')] = id; });   // a node inside a complex counts as the complex
      Array.prototype.forEach.call(g.getElementsByTagNameNS('*', 'port'), function (p) { port[p.getAttribute('id')] = id; });
    });
    Array.prototype.forEach.call(d.getElementsByTagNameNS('*', 'arc'), function (a) {
      var s = port[a.getAttribute('source')], t = port[a.getAttribute('target')];
      if (!s || !t || s === t) return;
      any[s].push(t); any[t].push(s);
      if (/consumption|production/.test(a.getAttribute('class'))) { flow[s].push(t); flow[t].push(s); }
    });
    var ids = Object.keys(G), cyc = [], seen = {}, steps = 0;   // the simple loops of the flow lines, shortest first (4 to 16 nodes), at most 400
    if (!noCyc) for (var len = 4; len <= 16 && cyc.length < 400; len++) ids.forEach(function (s0, k0) {
      var path = [s0], on = {}; on[s0] = 1;
      (function dfs(v) {
        if (cyc.length >= 400 || ++steps > 400000) return;
        flow[v].forEach(function (u) {
          if (u === s0 && path.length === len) { var key = path.slice().sort().join(); if (!seen[key]) { seen[key] = 1; cyc.push(path.slice()); } return; }
          if (on[u] || ids.indexOf(u) < k0 || path.length >= len) return;
          on[u] = 1; path.push(u); dfs(u); path.pop(); on[u] = 0;
        });
      })(s0);
    });
    return { G: G, flow: flow, any: any, cyc: cyc }; }, !!noCyc); };
  var key = async function (k) { await page.evaluate(function () { if (document.activeElement) document.activeElement.blur(); }); await page.keyboard.press(k); await settle(page, 1200); };
  var nodeAt = function (id) { return page.evaluate(function (id) { var e = document.querySelector('#m2-img [data-n="' + id + '"]'); if (!e) return null; var r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }, id); };
  var openFile = async function (file) {
    var id = (await OM.byFile(page, base, file)).id;
    await OM.byAddress(page, base, id);
    await page.waitForSelector('.m2-ri[data-win="edit"]', { timeout: 60000 });
    if (!(await page.evaluate(function () { return !!(window.m2EditNow && window.m2EditNow()); }))) await page.click('.m2-ri[data-win="edit"]');
    await page.waitForFunction(function () { var n = window.m2EditNow && window.m2EditNow(); return !!n && !!n.text; }, null, { timeout: 60000 }); await settle(page, 2500);
  };
  var fitView = async function () { await page.keyboard.press('Escape'); await page.evaluate(function () { var b = document.querySelector('[data-act="fit"], #m2-fit'); if (b) b.click(); }); await settle(page, 400); };
  var indexOf = null;   // node id -> index in the editor's list, read once per map by planting one selected node at a time
  var select = async function (ids, rc) {   // planted as the editor's selection (m2EditPlant), the view zoomed onto the node right-clicked until it is large enough to click
    await page.keyboard.press('Escape'); await page.mouse.click(1380, 880); await settle(page, 150);
    if (!indexOf) indexOf = await page.evaluate(function () { var o = {}; for (var k = 0; k < 5000; k++) { window.m2EditPlant({ selN: [k] }); var s = window.m2EditSel(); if (!s.length || s[0] == null) break; o[s[0]] = k; } window.m2EditPlant({ selN: [] }); return o; });
    await page.evaluate(function (ix) { window.m2EditPlant({ selN: ix }); }, ids.map(function (id) { return indexOf[id]; }));
    for (var z = 0; z < 14; z++) {
      var r = await page.evaluate(function (id) { var e = document.querySelector('#m2-img [data-n="' + id + '"]'); if (!e) return null; var q = e.getBoundingClientRect(); return [q.left, q.top, q.right, q.bottom]; }, rc);
      if (!r) break;
      var cx = (r[0] + r[2]) / 2, cy = (r[1] + r[3]) / 2;
      if (cx < 320 || cx > 1320 || cy < 100 || cy > 840) { await page.mouse.move(820, 470); await page.mouse.wheel(cx - 820, cy - 470); await settle(page, 200); continue; }   // the wheel pans
      if (Math.min(r[2] - r[0], r[3] - r[1]) >= 14) break;
      await page.mouse.move(cx, cy); await page.keyboard.down('Control'); await page.mouse.wheel(0, -150); await page.keyboard.up('Control'); await settle(page, 200);
    }
    return page.evaluate(function () { return window.m2EditSel(); });
  };
  var menu = async function (rc) {
    var p0 = await nodeAt(rc);
    await page.mouse.click(p0[0], p0[1], { button: 'right' }); await settle(page, 350);
    return !!(await page.$('.m2-cx >> text="Make a circle (experimental)"'));
  };
  var setEq = function (a, z) { return !!a && !!z && a.slice().sort().join() === z.slice().sort().join(); };
  var cen = function (bx) { return [bx[0] + bx[2] / 2, bx[1] + bx[3] / 2]; };
  var onIt = function (c, bx, proc) {   // circle-shared.js: a molecule's centre on the circle; a process's on its rail
    var p = cen(bx), d = Math.hypot(p[0] - c.x, p[1] - c.y);
    if (!proc) return Math.abs(d - c.r) <= TOL;
    var phi = Math.atan2(p[1] - c.y, p[0] - c.x), s = (Math.abs(Math.sin(phi)) >= Math.abs(Math.cos(phi)) ? bx[2] : bx[3]) / 2;
    return Math.abs(d - Math.sqrt(Math.max(0, c.r * c.r - s * s))) <= TOL || Math.abs(d - c.r) <= TOL;
  };
  var portEnds = function () { return page.evaluate(function () {   // the ends of the lines at each process's ports: id -> [{ o: the other glyph, x, y }]
    var d = new DOMParser().parseFromString(window.m2EditNow().ed, 'text/xml'), port = {}, out = {};
    Array.prototype.forEach.call(d.getElementsByTagNameNS('*', 'glyph'), function (g) { if (g.parentNode.localName !== 'map') return; var id = g.getAttribute('id'); port[id] = id; Array.prototype.forEach.call(g.getElementsByTagNameNS('*', 'glyph'), function (h) { port[h.getAttribute('id')] = id; }); });
    Array.prototype.forEach.call(d.getElementsByTagNameNS('*', 'glyph'), function (g) { Array.prototype.forEach.call(g.getElementsByTagNameNS('*', 'port'), function (q) { port[q.getAttribute('id')] = '@' + g.getAttribute('id'); }); });
    var pt = function (a, n) { var e = Array.prototype.filter.call(a.children, function (c) { return c.localName === n; })[0]; return e ? [parseFloat(e.getAttribute('x')), parseFloat(e.getAttribute('y'))] : null; };
    Array.prototype.forEach.call(d.getElementsByTagNameNS('*', 'arc'), function (a) {
      var s = port[a.getAttribute('source')], t = port[a.getAttribute('target')];
      if (s && s[0] === '@') { var P = pt(a, 'start'); (out[s.slice(1)] = out[s.slice(1)] || []).push({ o: t, x: P[0], y: P[1] }); }
      if (t && t[0] === '@') { var Q = pt(a, 'end'); (out[t.slice(1)] = out[t.slice(1)] || []).push({ o: s, x: Q[0], y: Q[1] }); }
    });
    return out;
  }); };
  var same = function (a, z) { return a.every(function (v, k) { return Math.abs(v - z[k]) <= 0.01; }); };
  var overlap = function (a, z) { return a[0] + 1 < z[0] + z[2] && z[0] + 1 < a[0] + a[2] && a[1] + 1 < z[1] + z[3] && z[1] + 1 < a[1] + a[3]; };
  // a selection drawn from the seed: a loop found by a walk (with or without extras), a ball round one node, or a walk
  var draw = function (Gr) {
    var ids = Object.keys(Gr.G).filter(function (id) { return Gr.flow[id].length; }), kind = rnd();
    if (!ids.length) return null;
    var walk = function (n) { var w = [pick(ids)]; for (var k = 0; k < n; k++) { var nb = Gr.flow[w[w.length - 1]]; if (!nb.length) break; w.push(pick(nb)); } return w; };
    var uniq = function (a) { return a.filter(function (v, k) { return a.indexOf(v) === k; }); };
    var cyc = Gr.cyc.filter(function (lp) { return !(Gr.circ || []).some(function (c) { return lp.every(function (v) { return c.m.indexOf(v) >= 0; }); }); });   // a loop on a circle already: not offered (C4), drawn rarely
    if (kind < 0.75 && cyc.length) {   // one of the map's loops, with a few extra nodes beside it or one node short
      var lp = pick(cyc).slice(), r = rnd();
      if (r < 0.3) { var ex = uniq([].concat.apply([], lp.map(function (v) { return Gr.any[v]; }))).filter(function (v) { return lp.indexOf(v) < 0; }); for (var e = 1 + Math.floor(rnd() * 3); e > 0 && ex.length; e--) lp.push(ex.splice(Math.floor(rnd() * ex.length), 1)[0]); }
      else if (r < 0.4) lp.splice(Math.floor(rnd() * lp.length), 1);
      return { how: 'loop', sel: lp, exact: r >= 0.4 };
    }
    if (kind < 0.9) {   // a ball of 1 to 3 lines round one node
      var c = pick(ids), ball = [c], fr = [c];
      for (var r = 1 + Math.floor(rnd() * 3); r > 0; r--) { var nf = []; fr.forEach(function (v) { Gr.flow[v].forEach(function (u) { if (ball.indexOf(u) < 0) { ball.push(u); nf.push(u); } }); }); fr = nf; }
      ball = ball.filter(function (v, k) { return !k || rnd() > 0.15; });
      return ball.length <= 30 ? { how: 'ball', sel: ball } : null;
    }
    return { how: 'walk', sel: uniq(walk(4 + Math.floor(rnd() * 10))) };
  };

  await page.goto(base, { waitUntil: 'load' });
  await page.evaluate(function () { localStorage.setItem('atlas-edit-grid', JSON.stringify({ shown: false, snap: false, step: 10 })); });
  await page.goto(base, { waitUntil: 'load' });

  var cycs = null, refused = {}, lastMap = '';   // the map's loops, read once; loops drawn exactly and not offered, not drawn again on that map
  var made = 0, tried = 0, missed = 0, notOffered = 0, maps = only ? MAPS.filter(function (m) { return m.indexOf(only) >= 0; }) : MAPS;
  for (var round = 0; made < RUNS && round < 400; round++) {
    var mapName = maps[round % maps.length], file = path.join(DIR, mapName + '.sbgn');
    await openFile(file); indexOf = null; if (lastMap !== mapName) { cycs = null; refused = {}; lastMap = mapName; }
    var onMap = 0, fails = 0;
    while (onMap < PER && made < RUNS && fails < 25) {
      tried++;
      var Gr = await graph(!!cycs); if (!cycs) cycs = Gr.cyc; Gr.cyc = cycs.filter(function (lp) { return !refused[lp.slice().sort().join()]; }); Gr.circ = await circles(); var S = draw(Gr);
      if (!S || !S.sel.length || S.sel.some(function (id) { return !Gr.G[id]; })) { fails++; continue; }
      where = mapName + ' try ' + tried + ' ' + S.how + ' [' + S.sel.join(' ') + ']';
      var rc = pick(S.sel), got = await select(S.sel, rc);
      if (!setEq(got, S.sel)) { if (process.env.DBG) console.log('  missed', JSON.stringify(got)); missed++; fails++; continue; }
      var L0 = await circles(), O0 = await ownLines(), t0 = await now();
      if (process.env.DBG) console.log('  ' + S.how + ' ' + S.sel.length + ' selected');
      if (process.env.DBG) console.log('  ' + S.how + (S.exact ? ' exact ' : ' ') + S.sel.map(function (id) { return id.replace(/Vertex_/, '').slice(0, 14); }).join(' ') + ' rc ' + rc);
      if (!(await menu(rc))) { if (S.exact) refused[S.sel.slice().sort().join()] = 1; notOffered++; fails++; await page.keyboard.press('Escape'); await settle(page, 150); continue; }
      fails = 0;
      var loop = await page.evaluate(function () { return window.m2EditLoop; });
      await page.click('.m2-cx >> text="Make a circle (experimental)"'); await settle(page, 1500);
      await page.keyboard.press('Escape'); await page.mouse.click(1380, 880); await settle(page, 250);
      made++; onMap++;
      where += ' right-click ' + rc;
      var L1 = await circles(), G1 = (await graph(true)).G, O1 = await ownLines(), t1 = await now();
      var dd = {}; Object.keys(G1).forEach(function (id) { if (Gr.G[id]) { var k = (G1[id].b[0] - Gr.G[id].b[0]).toFixed(3) + ',' + (G1[id].b[1] - Gr.G[id].b[1]).toFixed(3); dd[k] = (dd[k] || 0) + 1; } });
      var sh = Object.keys(dd).sort(function (a, z) { return dd[z] - dd[a]; })[0].split(',').map(Number);   // the map shifted out of negative places as a whole (core.js noNegative): the shift most nodes share, taken out
      var ct = sh[0] || sh[1] ? TOL : 0.01;   // a circle's centre after the shift: written again from its members, within TOL (0.4 seen)
      if (sh[0] || sh[1]) { console.log('  the map shifted by ' + sh.join(', ') + ' (a node above or left of the map)'); Object.keys(G1).forEach(function (id) { G1[id].b[0] -= sh[0]; G1[id].b[1] -= sh[1]; }); L1.forEach(function (c) { c.x -= sh[0]; c.y -= sh[1]; }); }
      if (!ok('one circle more', L1.length === L0.length + 1, JSON.stringify([L0.length, L1.length]))) { await key('Control+z'); continue; }
      ok('every earlier circle as it was', L0.every(function (c, k) { var d = L1[k]; return setEq(c.m, d.m) && Math.abs(c.x - d.x) < ct && Math.abs(c.y - d.y) < ct && Math.abs(c.r - d.r) < ct; }));
      var nc = L1[L1.length - 1], onOld = {};
      L0.forEach(function (c) { c.m.forEach(function (id) { onOld[id] = 1; }); });
      ok('the loop kept is all selected', loop && loop.every(function (id) { return S.sel.indexOf(id) >= 0; }), JSON.stringify(loop));
      ok('the new circle\'s members are of that loop', loop && nc.m.every(function (id) { return loop.indexOf(id) >= 0; }) && nc.m.length >= 2, JSON.stringify([nc.m, loop]));
      var PE = await portEnds(), off = nc.m.filter(function (id) {   // a shared process (an earlier circle's member) by its crossing ports, the ends of the new circle's own lines at it (circles-spaces.md, rules 6 and 7)
        if (!G1[id]) return false;
        if (G1[id].p && onOld[id]) return !(PE[id] || []).filter(function (e) { return nc.m.indexOf(e.o) >= 0 && !onOld[e.o]; }).every(function (e) { return Math.abs(Math.hypot(e.x - nc.x, e.y - nc.y) - nc.r) <= TOL; });
        return !onIt(nc, G1[id].b, G1[id].p);
      });
      ok('every member on the new circle', !off.length, JSON.stringify(off));
      // each circle's main: the first earlier circle it shares members with, itself joined to none; any other earlier
      // circle it shares with is a joined circle of the same main, and only at the main's items (a crossing item two joined
      // circles share: main-circle.md N1); two circles share two members at most
      var common = function (c, d) { return d.m.filter(function (id) { return c.m.indexOf(id) >= 0; }); }, mainIx = function (k) { for (var j = 0; j < k; j++) if (common(L1[k], L1[j]).length) return j; return -1; }, ups = L1.map(function (c, k) { return L1.filter(function (d, j) { return j < k && common(c, d).length; }).length; });
      var n1 = L1.every(function (c, k) { var m = mainIx(k); if (m < 0) return true; if (mainIx(m) >= 0) return false; return L1.every(function (d, j) { return j >= k || j === m || !common(c, d).length || (mainIx(j) === m && common(c, d).every(function (id) { return L1[m].m.indexOf(id) >= 0; })); }); });
      ok('a main and its joined circles (each circle joined to one earlier circle that is joined to none, another joined circle of it met only at the main\'s items, two circles at two members at most)', n1 && L1.every(function (c, k) { return L1.every(function (d, j) { return j === k || common(c, d).length <= 2; }); }), JSON.stringify([ups, L1.map(function (c, k) { return mainIx(k); })]));
      var mv = Object.keys(G1).filter(function (id) { return Gr.G[id] && !same(Gr.G[id].b, G1[id].b); });
      var mvM = mv.filter(function (id) { return nc.m.indexOf(id) >= 0; }), clash = [];
      mvM.forEach(function (a) { nc.m.forEach(function (z) { if (a !== z && overlap(G1[a].b, G1[z].b)) clash.push(a + '/' + z); }); });
      ok('members moved overlap no other member', !clash.length, JSON.stringify(clash));
      ok('no node on an earlier circle moved', !mv.some(function (id) { return onOld[id]; }), JSON.stringify(mv.filter(function (id) { return onOld[id]; }).map(function (id) { return id + ' ' + [0, 1].map(function (k) { return (G1[id].b[k] - Gr.G[id].b[k]).toFixed(2); }).join(','); })) + ' circles ' + JSON.stringify([L0, L1].map(function (L) { return L.map(function (c) { return [c.x.toFixed(2), c.y.toFixed(2), c.r.toFixed(2), c.m.length]; }); })));
      var bd = function (id) { return Gr.G[id].p && Gr.flow[id].some(function (u) { return mv.indexOf(u) >= 0; }); };   // a process stays on its line, so it follows a moved member it is joined to (live.js beadPose)
      var riders = mv.filter(function (id) { return nc.m.indexOf(id) < 0 && !bd(id); }), notRider = [];
      riders.forEach(function (id) {   // reached from a member through nodes on no circle, within one diameter of it before the move
        if (onOld[id]) return notRider.push(id);
        var seen = {}, fr = [id], hit = null; seen[id] = 1;
        for (var d = 0; d < 9 && fr.length && !hit; d++) {
          var nf = [];
          fr.forEach(function (v) { Gr.any[v].forEach(function (u) { if (seen[u]) return; seen[u] = 1; if (nc.m.indexOf(u) >= 0) { if (!hit) hit = u; } else if (!onOld[u]) nf.push(u); }); });
          fr = nf;
        }
        var far = hit && Math.hypot.apply(null, [0, 1].map(function (k) { return cen(Gr.G[id].b)[k] - cen(Gr.G[hit].b)[k]; })) > 2 * nc.r + 1;
        if (!hit || far) notRider.push(id);
      });
      ok('every other node that moved is a rider', !notRider.length, JSON.stringify(notRider));
      var drift = []; drift = riders.filter(function (id) {   // a rider joined to one member alone keeps its distance to it
        var ms = Gr.any[id].filter(function (u) { return nc.m.indexOf(u) >= 0; });
        if (ms.length !== 1) return false;
        var m = ms[0], d0 = Math.hypot(cen(Gr.G[id].b)[0] - cen(Gr.G[m].b)[0], cen(Gr.G[id].b)[1] - cen(Gr.G[m].b)[1]), d1 = Math.hypot(cen(G1[id].b)[0] - cen(G1[m].b)[0], cen(G1[id].b)[1] - cen(G1[m].b)[1]);
        if (Math.abs(d0 - d1) > 0.5) { drift.push(id + ' of ' + m + ': ' + d0.toFixed(1) + ' -> ' + d1.toFixed(1)); }
        return false;
      }).concat(drift);
      ok('a rider of one member keeps its distance to it', !drift.length, JSON.stringify(drift) + ' circles before ' + JSON.stringify(L0.map(function (c) { return c.m; })));
      ok('the earlier circles\' own lines still theirs', Object.keys(O0).every(function (id) { return O1[id] === O0[id]; }), JSON.stringify(Object.keys(O0).filter(function (id) { return O1[id] !== O0[id]; })));
      await key('Control+z');
      ok('undone, back byte for byte', (await now()) === t0);
      await key('Control+y');
      ok('redone, the same file', (await now()) === t1);
      var keepIt = rnd() < 0.3;
      if (made % 5 === 0) {   // the same nodes in the other order: the same loop (removed again after)
        await key('Control+z');
        await select(S.sel.slice().reverse(), rc);
        var again = (await menu(rc)) && await page.evaluate(function () { return window.m2EditLoop; });
        ok('the same selection again, the same loop', JSON.stringify(again) === JSON.stringify(loop), JSON.stringify([again, loop]));
        await page.keyboard.press('Escape'); await settle(page, 150);
        await key('Control+y');
        ok('redone after the second look, the same file', (await now()) === t1);
      }
      if (!keepIt) { await key('Control+z'); ok('left undone, back byte for byte', (await now()) === t0); }
      if (made % 25 === 0) console.log('... ' + made + ' made, ' + tried + ' tried');
    }
    // the file as it stands, opened again: every circle kept with its members
    where = mapName + ' reopened after ' + onMap + ' circles';
    var Lz = await circles(), dir = fs.mkdtempSync(path.join(os.tmpdir(), 'circle-random-')), f2 = path.join(dir, mapName + '-r' + round + '.sbgn');
    fs.writeFileSync(f2, await now());
    await openFile(f2); indexOf = null; 
    var Lr = await circles();
    ok('every circle kept with its members', Lr.length === Lz.length && Lz.every(function (c, k) { return setEq(c.m, Lr[k].m); }), JSON.stringify([Lz.map(function (c) { return c.m; }), Lr.map(function (c) { return c.m; })]));
  }
  where = 'end';
  console.log(made + ' Make a circle runs (' + tried + ' selections drawn, ' + notOffered + ' not offered, ' + missed + ' selections missed by the clicks), seed ' + SEED);
  ok('at least ' + RUNS + ' Make a circle runs', made >= RUNS);
  ok('no script error', errs.length === 0, errs.slice(0, 5).join(' | '));
  if (breaks.length) console.log('\nBreaks:\n' + breaks.join('\n')); else console.log('0 breaks');
  await page.evaluate(function () { localStorage.removeItem('atlas-edit-grid'); });
  await b.close();
  process.exit(bad ? 1 : 0);
})().catch(function (e) { console.error(e); process.exit(1); });
