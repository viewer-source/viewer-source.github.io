// What the menus, keys and the map's tools do to a process on its line (Settings, Proposed extensions, Process on its line;
// sbgn_edit beadOn, beadsFit, beadSides, reversible), on Testing Glycolysis SBGN-ML and the AsthmaMap mast cell GraphML of the test set, Put on line first
// (4 and 5 on SBGN-ML only, as a GraphML map offers no Make reversible):
//   1. its menu: Take off line, no Turn process, no Put on line; Cut, Copy, Change identity, Make reversible, Select all of
//      this kind, Delete;
//   2. Snap map to grid, Remove all bend points, Repack all complexes: still on its line, each undone;
//   3. selected with all of its kind, arrow keys: it slides along its line, never off it;
//   4. Make reversible: still on its line, its mark kept in the file, its two lines on opposite sides; Make irreversible:
//      the same; each one undo step (before: the mark dropped, the process left level);
//   5. a reversible process not on its line: Put on line offered and it stands on its line;
//   6. the node at one end deleted: the mark gone, Turn process offered again; undone: back on its line;
//   7. copied with its two neighbours (an area dragged with Shift) and pasted: the copy on its own line, by its own two lines
//      (before: a free process); copied alone and pasted: a free process, no mark left in the file.
//   8. sides, on small maps made here and run by the page's sbgn_edit and graphml_edit: a reversible process's third production
//      toward its line in goes to the in tip, also when its ends lie at the centre or a residue off it (before: the out tip); an
//      process off its line with an end a residue off the centre still offers Make irreversible and Put on line; an
//      irreversible process's extra production drawn on the in side goes to the out tip (before: the in tip); a mark naming a
//      production as the line in of an irreversible process frees it (before: kept, drawn with an inward arrow); Make
//      irreversible on its line turns its line in, not its line out, and it stays on its line (before: freed); a GraphML
//      process copied alone keeps no mark and no empty style properties (before: the mark kept).
// Nothing is saved (no token). No script error.
//   node tests/bead-menus.js [base address] [viewer folder: its editor, renderers and page served in place of the site's] --data=<the site's data, cloned>
var { chromium } = require('playwright'), fs = require('fs'), path = require('path'), cp = require('child_process');
var OM = require('./lib/open-map.js'), argv = process.argv.slice(2).filter(function (a) { return !/^--/.test(a); });
var base = argv[0] || 'https://viewer-source.github.io/', local = argv[1];
(async function () {
  var b = await chromium.launch(), bad = 0, errs = [];
  var ok = function (what, v, more) { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + what + (more && !v ? '  ' + more : '')); };
  var page;
  var start = async function (exp) {
    page = await b.newPage({ viewport: { width: 1400, height: 900 } });
    page.on('pageerror', function (e) { errs.push(e.message); });
    if (local) {
      var ed = require('./editor-now.js')(local);
      await page.route('**/editor/editor.js*', function (r) { r.fulfill({ status: 200, contentType: 'application/javascript', body: ed }); });
      await page.route('**/renderers/converter/*.js*', function (r) { var f = path.join(local, 'renderers/converter', new URL(r.request().url()).pathname.split('/').pop()); if (fs.existsSync(f)) r.fulfill({ status: 200, contentType: 'application/javascript', body: fs.readFileSync(f, 'utf8') }); else r.continue(); });
      await page.route('**/renderers/yrender/yrender.js*', function (r) { r.fulfill({ status: 200, contentType: 'application/javascript', body: fs.readFileSync(path.join(local, 'renderers/yrender/yrender.js'), 'utf8') }); });
      var d = cp.execFileSync('git', ['diff', '-U2', process.env.REV || 'HEAD', '--', '_includes/atlas-app.html'], { cwd: local, maxBuffer: 1 << 26 }).toString();
      var hunks = d.split(/\n(?=@@ )/).slice(1).map(function (h) {   // the working tree's page: its hunks applied to the page served
        var o = [], n = [];
        h.split('\n').slice(1).forEach(function (l) { if (l[0] === ' ') { o.push(l.slice(1)); n.push(l.slice(1)); } else if (l[0] === '-') o.push(l.slice(1)); else if (l[0] === '+') n.push(l.slice(1)); });
        return [o.join('\n'), n.join('\n')]; });
      var tick = (fs.readFileSync(path.join(local, '_includes/atlas-app.html'), 'utf8').match(/<div class="m2-set-nrow"><label[^>]*><input type="checkbox" id="m2-set-bead">.*?<\/div><div class="m2-set-nrow"><label[^>]*><input type="checkbox" id="m2-set-ring">.*?<\/div>(?=<p class="m2-set-padk")/) || [''])[0];   // Proposed extensions' two rows
      await page.route(function (u) { return u.href.split('#')[0] === base.split('#')[0]; }, async function (r) {
        var res = await r.fetch(), t = await res.text();
        hunks.forEach(function (h) { if (t.indexOf(h[0]) >= 0) t = t.replace(h[0], function () { return h[1]; }); });
        if (t.indexOf('id="m2-set-bead"') < 0 && tick) t = t.replace('<p class="m2-set-padk" title="When editing starts on a CellDesigner map">', function (m) { return tick + m; });   // the Settings line as Jekyll gave it, which no hunk of the source matches
        r.fulfill({ response: res, body: t, headers: Object.assign({}, res.headers(), { 'content-type': 'text/html; charset=utf-8' }) }); });
    }
    await page.goto(base, { waitUntil: 'load' });
    await page.evaluate(function (exp) { localStorage.clear(); localStorage.setItem('atlas-edit-level', 'full'); localStorage.setItem('atlas-proposed-bead', exp ? 'on' : 'off'); }, exp);
    await page.reload({ waitUntil: 'load' });   // the settings as the page reads them on opening
  };
  var open = async function (ref) {
    var id = await OM.resolve(page, base, ref); await OM.byAddress(page, base, id);
    await page.waitForSelector('.m2-ri[data-win="edit"]', { timeout: 60000 });
    if (!(await page.evaluate(function () { return !!(window.m2EditNow && window.m2EditNow()); }))) await page.click('.m2-ri[data-win="edit"]');
    await page.waitForFunction(function () { var n = window.m2EditNow && window.m2EditNow(); return !!n && !!n.text && !!window.sbgn_edit; }, null, { timeout: 60000 }); await page.waitForTimeout(2500);
  };
  var now = function () { return page.evaluate(function () { return window.m2EditNow().ed; }); };
  // the map as GraphML (an SBGN-ML file read as the editor reads it), for sbgn_edit's own measures
  var G = function () { return page.evaluate(function () { var s = window.m2EditState(), t = null; Object.keys(s).forEach(function (k) { if (s[k] && typeof s[k].text === 'string') t = s[k].text; }); return t; }); };
  var menuAt = async function (p) { await page.keyboard.press('Escape'); await page.mouse.click(p[0], p[1], { button: 'right' }); await page.waitForTimeout(400);
    if (process.env.SHOT) await page.screenshot({ path: path.join(require('os').tmpdir(), 'bead-menu-' + Date.now() + '.png') });
    return page.$$eval('.m2-cx button', function (l) { return l.map(function (x) { return [x.textContent.replace(/[⌘].*$|Ctrl\+.*$/, '').trim(), x.disabled]; }); }); };
  var has = function (m, label) { return m.some(function (q) { return q[0] === label && !q[1]; }); };
  var click = async function (label) { await page.click('.m2-cx >> text="' + label + '"'); await page.waitForTimeout(1500); };
  var undo = async function () { await page.keyboard.press('Escape'); await page.evaluate(function () { if (document.activeElement) document.activeElement.blur(); }); await page.keyboard.press('Control+z'); await page.waitForTimeout(1500); };
  // a node's centre in map units, from the GraphML, and on screen by the drawing's transform
  var centre = function (g, id) { return page.evaluate(function (a) {
    var d = new DOMParser().parseFromString(a[0], 'text/xml'), r = null;
    Array.prototype.forEach.call(d.getElementsByTagName('node'), function (n) { if (n.getAttribute('id') === a[1]) r = n.getElementsByTagNameNS('*', 'Geometry')[0]; });
    return r ? [parseFloat(r.getAttribute('x')) + parseFloat(r.getAttribute('width')) / 2, parseFloat(r.getAttribute('y')) + parseFloat(r.getAttribute('height')) / 2] : null; }, [g, id]); };
  var toScreen = function (P) { return page.evaluate(function (P) {
    var g = document.querySelector('#m2-img [data-e]') || document.querySelector('#m2-img [data-n]'), m = g.getScreenCTM();   // as the drawing places its lines
    return [m.a * P[0] + m.c * P[1] + m.e, m.b * P[0] + m.d * P[1] + m.f]; }, P); };
  // a process with one line in and one out, wholly on screen (with its two neighbours when near), whose line is long enough to slide on: [id, kin, kout]
  var pick = function (near) { return page.evaluate(function (near) {
    var SE = window.sbgn_edit, s = window.m2EditState(), g = null; Object.keys(s).forEach(function (k) { if (s[k] && typeof s[k].text === 'string') g = s[k].text; });
    var d = new DOMParser().parseFromString(g, 'text/xml'), best = null, E = {};
    Array.prototype.forEach.call(d.getElementsByTagName('edge'), function (e) { E[e.getAttribute('id')] = [e.getAttribute('source'), e.getAttribute('target')]; });
    var inView = function (id) { var el = document.querySelector('#m2-img [data-n="' + id + '"]'); if (!el) return false; var bb = el.getBoundingClientRect(); return bb.left > 420 && bb.right < 1050 && bb.top > 150 && bb.bottom < 750 && bb.width > 6; };
    Array.prototype.forEach.call(d.getElementsByTagName('node'), function (n) {
      var id = n.getAttribute('id'), pr = !best && SE.beadPair(g, id, []);
      if (!pr) return;
      var r = SE.beadRail(SE.beadOn(g, id, pr.kin, pr.kout), id), far = [pr.kin, pr.kout].map(function (k) { return E[k][0] === id ? E[k][1] : E[k][0]; });
      if (r && Math.hypot(r.b[0] - r.a[0], r.b[1] - r.a[1]) >= 30 && inView(id) && (!near || far.every(inView))) best = [id, pr.kin, pr.kout];
    });
    return best; }, !!near); };
  var drawn = function (id) { return page.evaluate(function (id) { var e = document.querySelector('#m2-img [data-n="' + id + '"]'); if (!e) return null; var r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }, id); };   // a node's middle as drawn on screen
  var rail = function (g, id) { return page.evaluate(function (a) { return window.sbgn_edit.beadRail(a[0], a[1]); }, [g, id]); };
  var off = function (r, c) { var ab = [r.b[0] - r.a[0], r.b[1] - r.a[1]], L = Math.hypot(ab[0], ab[1]); return Math.abs((c[0] - r.a[0]) * ab[1] - (c[1] - r.a[1]) * ab[0]) / L; };
  // a GraphML bead's two lines end where they meet its level box's outline (book/process-on-line-3.html, GraphML): the
  // ends' distances from its centre against the outline along their direction (why: the ends and the outline instead)
  var onOutline = function (g, id, kin, kout, why) {
    var X = require('@xmldom/xmldom'), d = new X.DOMParser().parseFromString(g, 'text/xml'), B = null, E = [];
    Array.prototype.forEach.call(d.getElementsByTagName('node'), function (n) { if (n.getAttribute('id') === id) { var q = n.getElementsByTagNameNS('*', 'Geometry')[0]; B = [+q.getAttribute('width'), +q.getAttribute('height')]; } });
    Array.prototype.forEach.call(d.getElementsByTagName('edge'), function (e) {
      if (e.getAttribute('id') !== kin && e.getAttribute('id') !== kout) return;
      var p = e.getElementsByTagNameNS('*', 'Path')[0], o = e.getAttribute('target') === id ? [+p.getAttribute('tx'), +p.getAttribute('ty')] : [+p.getAttribute('sx'), +p.getAttribute('sy')], L = Math.hypot(o[0], o[1]);
      var R = L ? Math.min(Math.abs(o[0]) > 1e-9 ? B[0] / 2 * L / Math.abs(o[0]) : Infinity, Math.abs(o[1]) > 1e-9 ? B[1] / 2 * L / Math.abs(o[1]) : Infinity) : 0;
      E.push([L, R]);
    });
    return why ? E : E.length === 2 && E.every(function (q) { return q[0] > 0.5 && Math.abs(q[0] - q[1]) < 0.05; });
  };
  var along = function (r, c) { var ab = [r.b[0] - r.a[0], r.b[1] - r.a[1]], L2 = ab[0] * ab[0] + ab[1] * ab[1]; return ((c[0] - r.a[0]) * ab[0] + (c[1] - r.a[1]) * ab[1]) / L2; };


  var run = async function (ref, gml) {
  var F = gml ? 'GraphML: ' : 'SBGN-ML: ', MARK = gml ? /style\.bead/ : /bead="[^"]+"/, END = gml ? '</node>' : '</glyph>';
  await start(true); await open(ref);
  var P = await pick(true) || await pick();   // its two neighbours on screen too (clicked and dragged round in 6 and 7), else one wholly on screen
  ok(F + 'a process with one line in and one out found on screen', !!P);
  if (!P) { await page.close(); return; }
  var pos = async function (id) { var g = await G(), r = await rail(g, id), c = await centre(g, id); return r && c ? { off: off(r, c), along: along(r, c) } : null; };
  var onIt = function (q) { return !!q && q.off < 0.5; };
  var marked = async function (id) { var t = await now(), i = t.indexOf('id="' + id + '"'); return i >= 0 && MARK.test(t.slice(i, t.indexOf(END, i))); };
  var sides = function (id, kin, kout) { return G().then(function (g) { return page.evaluate(function (a) {
    var d = new DOMParser().parseFromString(a[0], 'text/xml'), o = {};
    Array.prototype.forEach.call(d.getElementsByTagName('edge'), function (e) { var id = e.getAttribute('id'); if (id !== a[2] && id !== a[3]) return; var p = e.getElementsByTagNameNS('*', 'Path')[0]; o[id] = e.getAttribute('target') === a[1] ? [+p.getAttribute('tx'), +p.getAttribute('ty')] : [+p.getAttribute('sx'), +p.getAttribute('sy')]; });
    var u = o[a[2]], v = o[a[3]]; return u && v ? u[0] * v[0] + u[1] * v[1] : null; }, [g, id, kin, kout]); }); };
  var beadOf = function (id) { return G().then(function (g) { return page.evaluate(function (a) { return window.sbgn_edit.beadOf(a[0], a[1]); }, [g, id]); }); };
  await menuAt(await drawn(P[0])); await click('Put on line');
  ok(F + 'Put on line: on its line', onIt(await pos(P[0])));
  // 1.
  var m = await menuAt(await drawn(P[0])), names = m.map(function (q) { return q[0]; }).join(' / ');
  ok(F + '1. Take off line offered, no Turn process, no Put on line', has(m, 'Take off line') && !names.match(/Turn process|Put on line/), names);
  ['Cut', 'Copy', 'Select all of this kind'].concat(gml ? [] : ['Make reversible']).forEach(function (w) { ok(F + '1. ' + w + ' offered', has(m, w), names); });
  ok(F + '1. Delete offered' + (gml ? '' : ', Change identity too'), /Delete/.test(names) && (gml || /Change identity/.test(names)), names);   // a GraphML map's process has no Change identity, on its line or not
  // 2.
  var empty = async function () { for (var p of [[440, 880], [1380, 880], [1380, 140], [1000, 880]]) { var mm = await menuAt(p); if (has(mm, 'Snap map to grid')) return p; } return null; };
  for (var t of ['Snap map to grid', 'Remove all bend points', 'Repack all complexes']) {
    var E = await empty(); if (!E) { ok(F + '2. empty map space found', false); break; }
    var mm = await menuAt(E); if (!has(mm, t)) { console.log('      (' + t + ' not offered on this map)'); continue; }
    await click(t); ok(F + '2. ' + t + ': still on its line', onIt(await pos(P[0])), JSON.stringify(await pos(P[0])));
    await undo();
  }
  // 3.
  m = await menuAt(await drawn(P[0])); await click('Select all of this kind');
  var a0 = (await pos(P[0])).along;
  for (var k = 0; k < 3; k++) { await page.keyboard.press('ArrowRight'); await page.waitForTimeout(150); }
  for (k = 0; k < 3; k++) { await page.keyboard.press('ArrowDown'); await page.waitForTimeout(150); }
  await page.waitForTimeout(1500);
  var q3 = await pos(P[0]);
  ok(F + '3. arrow keys: still on its line', onIt(q3), JSON.stringify(q3));
  for (k = 0; k < 6; k++) { var q = await pos(P[0]); if (q && Math.abs(q.along - a0) < 0.01) break; await undo(); }   // the keys' steps, however many, never past Put on line
  ok(F + '3. undone: where it was', onIt(await pos(P[0])) && Math.abs((await pos(P[0])).along - a0) < 0.01, JSON.stringify(await pos(P[0])));
  // 4. (an SBGN-ML process; a GraphML map offers no Make reversible)
  m = await menuAt(await drawn(P[0]));
  if (has(m, 'Make reversible')) {
  await click('Make reversible');
  var b4 = await beadOf(P[0]), q4 = await pos(P[0]);
  ok(F + '4. Make reversible: still on its line', onIt(q4), JSON.stringify(q4));
  ok(F + '4. its mark kept in the file', await marked(P[0]));
  ok(F + '4. its two lines on opposite sides', b4 && (await sides(P[0], b4.kin, b4.kout)) < 0, JSON.stringify(b4));
  m = await menuAt(await drawn(P[0])); ok(F + '4. Make irreversible offered', has(m, 'Make irreversible'), m.map(function (q) { return q[0]; }).join(' / '));
  await click('Make irreversible');
  var b4b = await beadOf(P[0]);
  ok(F + '4. Make irreversible: still on its line, the mark kept', onIt(await pos(P[0])) && await marked(P[0]));
  ok(F + '4. its two lines on opposite sides', b4b && (await sides(P[0], b4b.kin, b4b.kout)) < 0, JSON.stringify(b4b));
  await undo();
  ok(F + '4. one undo: reversible again, on its line', onIt(await pos(P[0])) && !!(await beadOf(P[0])) && has(await menuAt(await drawn(P[0])), 'Make irreversible'));
  await undo();
  ok(F + '4. two undos: irreversible, on its line', onIt(await pos(P[0])) && has(await menuAt(await drawn(P[0])), 'Make reversible'));
  // 5.
  m = await menuAt(await drawn(P[0])); await click('Take off line');
  ok(F + '5. taken off its line', !(await beadOf(P[0])));
  m = await menuAt(await drawn(P[0])); await click('Make reversible');
  m = await menuAt(await drawn(P[0]));
  ok(F + '5. a reversible process: Put on line offered', has(m, 'Put on line'), m.map(function (q) { return q[0]; }).join(' / '));
  if (has(m, 'Put on line')) { await click('Put on line'); var b5 = await beadOf(P[0]); ok(F + '5. on its line, its two lines on opposite sides', onIt(await pos(P[0])) && b5 && (await sides(P[0], b5.kin, b5.kout)) < 0, JSON.stringify(b5)); await undo(); }
  await undo(); await undo();
  ok(F + '5. undone: on its line, irreversible', onIt(await pos(P[0])) && has(await menuAt(await drawn(P[0])), 'Make reversible'));
  } else ok(F + '4. no Make reversible on a GraphML map', gml, m.map(function (q) { return q[0]; }).join(' / '));
  // 6.
  var g6 = await G(), other = await page.evaluate(function (a) { var d = new DOMParser().parseFromString(a[0], 'text/xml'), r = null; Array.prototype.forEach.call(d.getElementsByTagName('edge'), function (e) { if (e.getAttribute('id') === a[1]) r = e.getAttribute('source') === a[2] ? e.getAttribute('target') : e.getAttribute('source'); }); return r; }, [g6, P[1], P[0]]);
  var dn = await drawn(other); await page.keyboard.press('Escape'); await page.mouse.click(dn[0], dn[1]); await page.waitForTimeout(400); await page.keyboard.press('Delete'); await page.waitForTimeout(1500);
  m = await menuAt(await drawn(P[0]));
  ok(F + '6. the node at one end deleted: the mark gone, Turn process offered', !(await marked(P[0])) && has(m, 'Turn process'), m.map(function (q) { return q[0]; }).join(' / '));
  await undo();
  ok(F + '6. undone: on its line again', onIt(await pos(P[0])) && await marked(P[0]));
  // 7.
  var g7 = await G(), nb = await page.evaluate(function (a) { var d = new DOMParser().parseFromString(a[0], 'text/xml'), r = []; Array.prototype.forEach.call(d.getElementsByTagName('edge'), function (e) { if (e.getAttribute('id') === a[1] || e.getAttribute('id') === a[2]) r.push(e.getAttribute('source') === a[3] ? e.getAttribute('target') : e.getAttribute('source')); }); return r; }, [g7, P[1], P[2], P[0]]);
  var bx = await page.evaluate(function (ids) { var r = [1e9, 1e9, -1e9, -1e9]; ids.forEach(function (id) { var q = document.querySelector('#m2-img [data-n="' + id + '"]').getBoundingClientRect(); r = [Math.min(r[0], q.left), Math.min(r[1], q.top), Math.max(r[2], q.right), Math.max(r[3], q.bottom)]; }); return r; }, [P[0]].concat(nb));
  await page.keyboard.press('Escape');
  await page.keyboard.down('Shift'); await page.mouse.move(bx[0] - 12, bx[1] - 12); await page.mouse.down(); await page.mouse.move((bx[0] + bx[2]) / 2, (bx[1] + bx[3]) / 2, { steps: 5 }); await page.mouse.move(bx[2] + 12, bx[3] + 12, { steps: 5 }); await page.mouse.up(); await page.keyboard.up('Shift'); await page.waitForTimeout(500);
  var newNodes = async function (before) { var g = await G(), a = before.match(/<node id="[^"]+"/g), c = g.match(/<node id="[^"]+"/g); return c.filter(function (x) { return a.indexOf(x) < 0; }).map(function (x) { return x.slice(10, -1); }); };
  await page.keyboard.press('Control+c'); await page.waitForTimeout(400); await page.keyboard.press('Control+v'); await page.waitForTimeout(2000);
  var pc = (await newNodes(g7)).filter(function (id) { return id.indexOf(P[0]) === 0; })[0], b7 = pc && await beadOf(pc);
  ok(F + '7. copied with its neighbours: the copy on its own line', !!b7 && b7.kin !== P[1] && b7.kout !== P[2] && onIt(await pos(pc)), JSON.stringify([pc, b7]));
  ok(F + '7. its mark in the file', !!pc && await marked(pc));
  await undo();
  await page.keyboard.press('Escape'); var dq = await drawn(P[0]); await page.mouse.click(dq[0], dq[1]); await page.waitForTimeout(400);
  await page.keyboard.press('Control+c'); await page.waitForTimeout(400); await page.keyboard.press('Control+v'); await page.waitForTimeout(2000);
  var pa = (await newNodes(g7)).filter(function (id) { return id.indexOf(P[0]) === 0; })[0], fileNow = await now(), at7 = pa ? fileNow.indexOf('id="' + pa + '"') : -1;
  ok(F + '7. copied alone: a free process, no mark in the file', !!pa && !(await beadOf(pa)) && at7 >= 0 && !MARK.test(fileNow.slice(at7, fileNow.indexOf(END, at7))), pa);
  await undo();
  await page.close();
  };
  await run('testing-glycolysis-sbgn', false);
  await run('asthmamap-mast-cell-graphml', true);
  // 8. (on a GraphML map, whose page holds graphml_edit too)
  await start(true); await open('asthmamap-mast-cell-graphml');
  if (!(await page.evaluate(function () { return !!window.graphml_edit; }))) await page.addScriptTag(local ? { content: fs.readFileSync(path.join(local, 'renderers/converter/graphml_edit.js'), 'utf8') } : { url: base.split('#')[0].replace(/\/?$/, '/') + 'renderers/converter/graphml_edit.js' });   // bundled into the editor, so loaded beside it as the site serves it
  var r8 = await page.evaluate(function (M) {
    var SE = window.sbgn_edit, GE = window.graphml_edit;
    var node = function (id, cfg, x, y, w) { return '<node id="' + id + '"><data key="ng"><y:GenericNode configuration="com.yworks.sbgn.' + cfg + '"><y:Geometry height="' + w + '" width="' + w + '" x="' + x + '" y="' + y + '"/><y:Fill color="#FFFFFF" transparent="false"/><y:BorderStyle color="#000000" type="line" width="1.0"/></y:GenericNode></data></node>'; };
    var edge = function (id, s, t, o, head) { return '<edge id="' + id + '" source="' + s + '" target="' + t + '"><data key="eg"><y:PolyLineEdge><y:Path sx="' + o[0] + '" sy="' + o[1] + '" tx="' + o[2] + '" ty="' + o[3] + '"/><y:LineStyle color="#000000" type="line" width="1.0"/><y:Arrows source="none" target="' + (head || 'none') + '"/><y:BendStyle smoothed="false"/></y:PolyLineEdge></data></edge>'; };
    var doc = function (es, three) { return '<?xml version="1.0" encoding="UTF-8"?>\n<graphml xmlns="http://graphml.graphdrawing.org/xmlns" xmlns:y="http://www.yworks.com/xml/graphml"><key for="node" id="ng" yfiles.type="nodegraphics"/><key for="edge" id="eg" yfiles.type="edgegraphics"/><graph edgedefault="directed" id="G">' + node('P', 'Process', 91, 91, 18) + node('A', 'SimpleChemical', 0, 90, 20) + node('B', 'SimpleChemical', 200, 90, 20) + (three ? node('C', 'SimpleChemical', 0, 150, 20) : '') + es.join('') + '</graph></graphml>'; };
    var sx = function (t, id) { var m = new RegExp('<edge id="' + id + '"[\\s\\S]*?<y:Path sx="([^"]*)"').exec(t); return m ? +m[1] : null; };
    var path0 = function (t, id, v) { return t.replace(new RegExp('(<edge id="' + id + '"[\\s\\S]*?<y:Path )[^>]*>'), '$1sx="' + v + '" sy="0.0" tx="0.0" ty="0.0"/>'); };
    var o = {};
    var rv = doc([edge('pa', 'P', 'A', [0, 0, 0, 0], 'delta'), edge('pb', 'P', 'B', [0, 0, 0, 0], 'delta'), edge('pc', 'P', 'C', [0, 0, 0, 0], 'delta')], true);
    var on = SE.beadOn(rv, 'P', 'pa', 'pb'); o.revCentre = sx(on, 'pc');
    o.revResidue = sx(SE.beadsFit(path0(path0(on, 'pb', '0.00001'), 'pc', '0.00001'), null), 'pc');
    var rs = doc([edge('pa', 'P', 'A', [0, 0.3, 0, 0], 'delta'), edge('pb', 'P', 'B', [0, 0, 0, 0], 'delta')]), rr = SE.reversibility(rs, 'P');
    o.offResidue = !!rr && rr.rev === 1 && SE.beadCan(rs, 'P');
    var ir = doc([edge('ap', 'A', 'P', [0, 0, -18, 0]), edge('pb', 'P', 'B', [18, 0, 0, 0], 'delta'), edge('pc', 'P', 'C', [-18, 0, 0, 0], 'delta')], true);
    o.irrExtra = sx(SE.beadOn(ir, 'P', 'ap', 'pb'), 'pc');
    var stale = ir.replace('<y:GenericNode configuration="com.yworks.sbgn.Process">', '<y:GenericNode configuration="com.yworks.sbgn.Process"><y:StyleProperties><y:Property class="java.lang.String" name="' + M + '" value="pc pb 0.5"/></y:StyleProperties>');
    o.staleKept = !!SE.beadOf(SE.beadsFit(stale, null), 'P');
    var two = SE.beadOn(doc([edge('pa', 'P', 'A', [-19, 0, 0, 0], 'delta'), edge('pb', 'P', 'B', [19, 0, 0, 0], 'delta')]), 'P', 'pa', 'pb');
    var irr = SE.beadsFit(SE.reversible(two, 'P', false, ['n1']), null), b = SE.beadOf(irr, 'P');
    o.irrBead = b && b.kin === 'n1' && b.kout === 'pb';
    var one = SE.beadOn(doc([edge('ap', 'A', 'P', [0, 0, -18, 0]), edge('pb', 'P', 'B', [18, 0, 0, 0], 'delta')]), 'P', 'ap', 'pb');
    var r = GE.clipIn(one, GE.clipOut(one, ['P']), { dx: 10, dy: 10 }), at = r.text.indexOf('<node id="' + r.ids.P + '"'), piece = r.text.slice(at, r.text.indexOf('</node>', at));
    o.pasteMark = piece.indexOf(M) >= 0; o.pasteStyle = piece.indexOf('StyleProperties') >= 0;
    return o;
  }, 'com.yworks.sbgn.style.bead');
  ok('8. a reversible process: its third production toward its line in at the in tip, ends at the centre', r8.revCentre < 0, r8.revCentre);
  ok('8. the same with its ends a residue off the centre', r8.revResidue < 0, r8.revResidue);
  ok('8. off its line, an end a residue off the centre: Make irreversible and Put on line still offered', r8.offResidue);
  ok('8. an irreversible process: its extra production on the in side goes to the out tip', r8.irrExtra > 0, r8.irrExtra);
  ok('8. a mark naming a production as the line in of an irreversible process: freed', !r8.staleKept);
  ok('8. Make irreversible on its line: its line in turned, still on its line', r8.irrBead);
  ok('8. a GraphML process copied alone: no mark, no empty style properties', !r8.pasteMark && !r8.pasteStyle, JSON.stringify(r8));
  await page.close();
  ok('no script error', !errs.length, errs.join(' | '));
  await b.close();
  console.log(bad ? bad + ' WRONG' : 'all ok'); process.exit(bad ? 1 : 0);
})();
