// Copy and paste between maps of the same format (create.js clip* and textClip*, sbcreate.js sbClipOut and sbClipIn, cdcreate.js), on the root page,
// Full editing, as a person does it, with the keys and the right-click menu:
//   1. a glyph of an SBGN-ML map selected, Cmd+C (Ctrl+C), Cmd+V: a new glyph in the file one grid step right and down of
//      the copied one, of the same class, label, state variables, notes and annotation, a free id, selected; Cmd+V again:
//      one grid step on;
//   2. Cmd+Z twice: the file as before the pastes; Cmd+Shift+Z: the first paste back;
//   3. Cmd+X on the glyph: gone from the file; Cmd+V: back at its own place; Cmd+Z twice: as before;
//   4. the right-click menu: Cut and Copy at the top over a glyph, Paste at the top on empty space; inside a compartment
//      with content Copy and no Cut, and its copy pasted on its own map lands beside its original, not inside it;
//   5. another SBGN-ML map opened from the list (the clipboard kept): Cmd+V puts the copy centred in the part shown, selected;
//   6. a CellDesigner map: Cmd+V of the SBGN-ML copy pastes nothing and says why;
//   7. on that CellDesigner map a species copied and pasted is a new alias of its species one grid step off (no new
//      species), selected; again one grid step on; undone; Cmd+X takes the alias, Cmd+Z brings it back; the right-click
//      menu over a species: Cut and Copy at the top;
//   8. a reaction's two ends copied, another CellDesigner map opened: Cmd+V pastes both aliases and the reaction, centred
//      in the part shown; undone;
//   9. that copy on an SBGN-ML map: nothing pasted, said why;
//  10. a node of a GraphML map copied and pasted: a new node one grid step right and down of it (a map with negative places shifted out of
//      them at the change, as at any first change), its text the copied one but for its id and places; again one grid
//      step on; undone; Cmd+X takes it, as the Delete key does, and Cmd+Z brings it back; the right-click menu over it:
//      Cut and Copy at the top;
//  11. two nodes with the edge between them to another GraphML map: both and the edge pasted, centred in the part shown;
//      undone;
//  12. that copy on an SBGN-ML map: nothing pasted, said why.
// Nothing is saved (no token). No script error.
//   node tests/clip-live.js [base address] [--local] --data=<clone of the data repository>   (--local: the working tree's
//   editor, renderers and page routed in; Testing Glycolysis from its test set, added as a person adds a file)
var mapAddr = require('./lib/map-id.js');
var settle = require('./lib/settle.js');   // waits for the page's pending work, the fixed time its limit
require('./lib/show-hidden.js');   // the group Tests, left out of the demo's list, shown again for the test
require('./lib/side-left.js');   // written for the Edit window in the list's place (Left)
var path = require('path'), fs = require('fs'), cp = require('child_process'), { chromium } = require('playwright'), editorNow = require('./editor-now.js'), here = path.join(__dirname, '..');
var args = process.argv.slice(2), local = args.indexOf('--local') >= 0; args = args.filter(function (a) { return a.slice(0, 2) !== '--'; });
var OM = require('./lib/open-map.js');
var base = args[0] || 'https://viewer-source.github.io/';
var MAP1 = 'testing-glycolysis-sbgn', MAP2 = 'test-glycogen-muscle-sbgn', MAP_CD = 'test-acly-celldesigner', MAP_CD2 = 'test-aspirin-celldesigner', MAP_G = 'test-acly-graphml', MAP_G2 = 'test-aspirin-graphml';
function viewerHunks() {   // the page's changes in the working tree, put into the live page (as tests/menus.js)
  var d = cp.execFileSync('git', ['diff', '-U2', process.env.REV || 'HEAD', '--', '_includes/atlas-app.html'], { cwd: here, maxBuffer: 1 << 26 }).toString();
  return d.split(/\n(?=@@ )/).slice(1).map(function (h) {
    var o = [], n = [];
    h.split('\n').slice(1).forEach(function (l) { if (l[0] === ' ') { o.push(l.slice(1)); n.push(l.slice(1)); } else if (l[0] === '-') o.push(l.slice(1)); else if (l[0] === '+') n.push(l.slice(1)); });
    return [o.join('\n'), n.join('\n')];
  });
}
(async function () {
  var b = await chromium.launch(), bad = 0, errs = [];
  var ok = function (what, v, more) { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + what + (more && !v ? '  ' + more : '')); };
  var ctx = await b.newContext({ viewport: { width: 1400, height: 900 } }), page = await ctx.newPage();
  page.on('pageerror', function (e) { errs.push(e.message); });
  if (local) {
    var ed = editorNow(here), hunks = viewerHunks();
    await page.route(/\/editor\/editor\.js/, function (r) { r.fulfill({ contentType: 'application/javascript', body: ed }); });
    await page.route(/\/renderers\/(converter|yrender|layout)\/[^/?]+\.js/, function (r) {
      var m = new URL(r.request().url()).pathname.match(/\/renderers\/(.+)$/), fp = path.join(here, 'renderers', m[1]);
      if (fs.existsSync(fp)) r.fulfill({ contentType: 'application/javascript', body: fs.readFileSync(fp, 'utf8') }); else r.continue();
    });
    await page.route(function (u) { return u.href.split('#')[0] === base.split('#')[0]; }, async function (r) {
      var res = await r.fetch(), t = await res.text(), miss = 0;
      hunks.forEach(function (h) { if (t.indexOf(h[0]) < 0) miss++; else t = t.replace(h[0], function () { return h[1]; }); });
      if (miss) console.log('WRONG the viewer\'s changes did not apply to the page (' + miss + ' of ' + hunks.length + ')');
      r.fulfill({ response: res, body: t, headers: Object.assign({}, res.headers(), { 'content-type': 'text/html; charset=utf-8' }) });
    });
  }
  await page.goto(base, { waitUntil: 'load' });
  await page.evaluate(function () { localStorage.clear(); localStorage.setItem('atlas-edit-level', 'full'); });
  var edit = async function () {
    await page.waitForSelector('.m2-ri[data-win="edit"]', { timeout: 60000 });
    if (!(await page.$('#m2-editwin:visible'))) await page.click('.m2-ri[data-win="edit"]');
    await page.waitForFunction(function () { return !!(window.m2EditNow && window.m2EditNow()); }, null, { timeout: 60000 });
    await settle(page, 2500);
  };
  // the file's top glyphs: id, class, label, box, a fingerprint of what it carries (its children's names and texts)
  var glyphs = function () {
    return page.evaluate(function () {
      var t = window.m2EditNow().text, d = new DOMParser().parseFromString(t, 'application/xml'), map = d.getElementsByTagNameNS('*', 'map')[0], out = {};
      Array.prototype.forEach.call(map.children, function (g) {
        if (g.localName !== 'glyph') return;
        var bb = Array.prototype.filter.call(g.children, function (c) { return c.localName === 'bbox'; })[0], lab = Array.prototype.filter.call(g.children, function (c) { return c.localName === 'label'; })[0];
        var carry = Array.prototype.filter.call(g.children, function (c) { return /^(notes|annotation|extension)$/.test(c.localName); }).map(function (c) { return c.localName + ':' + c.textContent.replace(/\s+/g, ' ').trim().length; }).join(',');
        var svs = Array.prototype.filter.call(g.children, function (c) { return c.localName === 'glyph'; }).map(function (c) { return c.getAttribute('class'); }).join(',');
        out[g.getAttribute('id')] = { cls: g.getAttribute('class'), label: lab ? lab.getAttribute('text') : '', box: bb ? ['x', 'y', 'width', 'height'].map(function (k) { return +bb.getAttribute(k); }) : null, carry: carry, svs: svs };
      });
      return out;
    });
  };
  var text = function () { return page.evaluate(function () { return window.m2EditNow().text; }); };
  var centre = function (gid) {
    return page.evaluate(function (gid) {
      var g = document.querySelector('#m2-img [data-n="' + gid + '"]') || Array.prototype.filter.call(document.querySelectorAll('#m2-img [data-n]'), function (q) { return (q.getAttribute('data-n') || '').split('__').pop() === gid; })[0];
      if (!g) return null;
      var r = g.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2];
    }, gid);
  };
  var inView = function (p) { return p && p[0] > 380 && p[0] < 1380 && p[1] > 120 && p[1] < 880; };
  var empty = function () {
    return page.evaluate(function () {
      var img = document.querySelector('#m2-img').getBoundingClientRect(), bs = Array.prototype.map.call(document.querySelectorAll('#m2-img [data-n]'), function (g) { return g.getBoundingClientRect(); });
      for (var y = Math.max(img.top, 160) + 60; y < Math.min(img.bottom, 860) - 60; y += 20) for (var x = Math.max(img.left, 400) + 60; x < Math.min(img.right, 1340) - 60; x += 20)
        if (!bs.some(function (r) { return x > r.left - 40 && x < r.right + 40 && y > r.top - 40 && y < r.bottom + 40; })) return [x, y];
      return null;
    });
  };
  var menu = async function (p) {
    await page.keyboard.press('Escape'); await page.mouse.click(p[0], p[1], { button: 'right' }); await settle(page, 200);
    var rows = await page.evaluate(function () {
      var m = document.querySelector('.m2-cx:not(.m2-me-card)'); if (!m) return [];
      return Array.prototype.map.call(m.children, function (c) { return c.classList.contains('m2-sep') ? '|' : c.classList.contains('m2-cx-head') ? null : ((c.querySelector('button') || c).childNodes[0].nodeValue || '').trim(); }).filter(function (x) { return x != null; });
    });
    await page.keyboard.press('Escape'); await settle(page, 100);
    return rows[0] === 'Save changes' && rows[1] === '|' ? rows.slice(2) : rows;   // Save changes first while changes wait in this browser: the items under test after it
  };
  var key = async function (k) { await page.keyboard.press(k); await settle(page, 1500); };
  var fresh = function (now, was) { return Object.keys(now).filter(function (id) { return !was[id]; }); };
  var same = function (a, c) { return a.cls === c.cls && a.label === c.label && a.carry === c.carry && a.svs === c.svs && a.box[2] === c.box[2] && a.box[3] === c.box[3]; };

  // 1. copy and paste on one map
  var id1 = await OM.resolve(page, base, MAP1);
  await page.goto('about:blank'); await OM.byAddress(page, base, id1); await edit();
  var G0 = await glyphs(), t0 = await text();
  var pick = Object.keys(G0).filter(function (id) { return G0[id].cls === 'macromolecule' && G0[id].carry; })[0] || Object.keys(G0).filter(function (id) { return G0[id].cls === 'macromolecule'; })[0];
  var at = pick && await centre(pick);
  ok('a macromolecule to copy (' + (pick && G0[pick].label) + ')', !!at);
  await page.mouse.click(at[0], at[1]); await settle(page, 400);
  await key('Control+c');
  ok('Cmd+C changes nothing', (await text()) === t0);
  await key('Control+v');
  var G1 = await glyphs(), n1 = fresh(G1, G0);
  ok('Cmd+V: one new glyph in the file', n1.length === 1, JSON.stringify(n1));
  var p1 = n1[0] && G1[n1[0]];
  ok('the new glyph is the copy (class, label, state variables, notes and annotation, size)', !!p1 && same(p1, G0[pick]), JSON.stringify([p1, G0[pick]]));
  var off1 = p1 ? [p1.box[0] - G0[pick].box[0], p1.box[1] - G0[pick].box[1]] : null;
  ok('one grid step right and down of the copied one, so it shows', !!off1 && off1[0] > 0 && off1[0] === off1[1], JSON.stringify(off1));
  ok('with a free id', !!n1[0] && n1[0] !== pick);
  await key('Delete');   // what Delete takes is what is selected
  var Gd = await glyphs();
  ok('the pasted glyph selected (Delete takes it, the copied one stays)', !!n1[0] && !Gd[n1[0]] && !!Gd[pick]);
  await key('Control+z');
  await key('Control+v');
  var G2 = await glyphs(), n2 = fresh(G2, G1), p2 = n2[0] && G2[n2[0]];
  var step = p2 && p1 ? [p2.box[0] - p1.box[0], p2.box[1] - p1.box[1]] : null;
  ok('Cmd+V again: one grid step on', !!step && !!off1 && step[0] === off1[0] && step[1] === off1[1], JSON.stringify(step));
  // 2. undo and redo
  await key('Control+z'); await key('Control+z');
  ok('Cmd+Z twice: the file as before the pastes', (await text()) === t0);
  await key('Control+Shift+z');
  var G3 = await glyphs();
  ok('Cmd+Shift+Z: the first paste back', fresh(G3, G0).length === 1);
  await key('Control+z');
  // 3. cut
  at = await centre(pick);
  await page.mouse.click(at[0], at[1]); await settle(page, 400);
  await key('Control+x');
  var G4 = await glyphs();
  ok('Cmd+X: the glyph gone from the file', !G4[pick]);
  await key('Control+v');
  var G4b = await glyphs(), n4 = fresh(G4b, G4), p4 = n4[0] && G4b[n4[0]];
  ok('Cmd+V after Cmd+X: the glyph back at its own place', n4.length === 1 && !!p4 && p4.box[0] === G0[pick].box[0] && p4.box[1] === G0[pick].box[1], JSON.stringify(p4 && p4.box));
  await key('Control+z'); await key('Control+z');
  ok('Cmd+Z twice: back', (await text()) === t0);
  // 4. the right-click menu
  var mg = await menu(await centre(pick));
  ok('over a glyph: Edit label first (54ddbc4), then Cut, Copy, a line under them', mg[0] === 'Edit label' && mg[1] === 'Cut' && mg[2] === 'Copy' && mg[3] === '|', mg.join(' / '));
  var e0 = await empty(), me = e0 ? await menu(e0) : [];
  ok('on empty space: Paste at the top, a line under it; Add circle near the end, never beside it', me[0] === 'Paste' && me[1] === '|' && me.indexOf('Add circle (experimental)') !== 1, me.join(' / '));
  // 5. another map, reached by the list (the clipboard kept)
  var id2 = await OM.resolve(page, base, MAP2);
  var go = async function (id) {   // another map in the same page (its address in the list's link), the clipboard kept
    await page.evaluate(function (id) { location.hash = '#' + id; }, await mapAddr.hash(page, id)); await settle(page, 3000);
    var on = await page.evaluate(function () { var e = document.querySelector('#m2-list .m2-item.m2-on'); return e ? (e.getAttribute('data-key') || '').split(/\s+/) : []; });   // every name the row goes by
    if (on.indexOf(id) < 0) { console.log('-     ' + id + ': the list shows ' + on.join(' ')); return false; }
    await edit(); return true;
  };
  var item = await go(id2);
  ok('the second map opened', item);
  if (item) {
    var H0 = await glyphs();
    await key('Control+v');
    var H1 = await glyphs(), h1 = fresh(H1, H0);
    ok('Cmd+V on another map: the copy pasted', h1.length === 1 && same(H1[h1[0]], G0[pick]), JSON.stringify(h1));
    ok('centred in the part shown', inView(h1[0] && await centre(h1[0])), JSON.stringify(h1[0] && await centre(h1[0])));
    // 4b. on that map, a compartment with content, by its menu: Copy and no Cut (Delete keeps it), pasted on its own map
    // not into itself
    var G0c = await glyphs(), t0c = await text(), comp = Object.keys(G0c).filter(function (id) { return G0c[id].cls === 'compartment'; })[0];
    var cin = comp && await page.evaluate(function (cid) {   // a point inside the compartment off every other node
      var all = Array.prototype.slice.call(document.querySelectorAll('#m2-img [data-n]')), me = all.filter(function (g) { return (g.getAttribute('data-n') || '').split('__').pop() === cid; })[0];
      if (!me) return null;
      var r = me.getBoundingClientRect(), os = all.filter(function (g) { return g !== me; }).map(function (g) { return g.getBoundingClientRect(); });
      for (var y = r.top + 12; y < r.bottom - 12; y += 6) for (var x = r.left + 12; x < r.right - 12; x += 6)
        if (x > 380 && x < 1380 && y > 120 && y < 880 && !os.some(function (q) { return x > q.left - 4 && x < q.right + 4 && y > q.top - 4 && y < q.bottom + 4; })) return [x, y];
      return null;
    }, comp);
    if (cin) {
      var mc = await menu(cin);
      ok('inside a compartment with content: Copy, no Cut', mc.indexOf('Copy') >= 0 && mc.indexOf('Cut') < 0, mc.join(' / '));
      await page.mouse.click(cin[0], cin[1], { button: 'right' }); await settle(page, 200);
      await page.click('.m2-cx button:text-is("Copy")'); await settle(page, 500);
      var K0 = await glyphs();
      await key('Control+v');
      var K1 = await glyphs(), k1 = fresh(K1, K0), kc = k1.filter(function (id) { return K1[id].cls === 'compartment'; })[0];
      var ref = kc && await page.evaluate(function (id) { var d = new DOMParser().parseFromString(window.m2EditNow().text, 'application/xml'); var g = Array.prototype.filter.call(d.getElementsByTagNameNS('*', 'glyph'), function (x) { return x.getAttribute('id') === id; })[0]; return g ? g.getAttribute('compartmentRef') || '' : null; }, kc);
      ok('the compartment pasted on its own map, with its content, not inside its original', !!kc && k1.length > 1 && ref !== comp, JSON.stringify([kc, k1.length, ref]));
      await key('Control+z');
      ok('and undone', (await text()) === t0c);
      // Cmd+X on the compartment selected by its edge: Delete keeps a compartment with content, so the cut is a copy and
      // its paste lands one step off, never exactly on the original
      var edge = await page.evaluate(function (cid) {
        var me = Array.prototype.filter.call(document.querySelectorAll('#m2-img [data-n]'), function (g) { return (g.getAttribute('data-n') || '').split('__').pop() === cid; })[0];
        var r = me && me.getBoundingClientRect(); return r ? [r.left + 2, r.top + r.height / 2] : null;
      }, comp);
      await page.keyboard.press('Escape'); await page.mouse.click(edge[0], edge[1]); await settle(page, 400);
      var sx = await page.evaluate(function () { return window.m2EditSel(); });
      if (sx.length === 1 && sx[0] === comp) {
        await key('Control+x');
        ok('Cmd+X on a compartment with content: nothing removed', (await text()) === t0c);
        var X0 = await glyphs();
        await key('Control+v');
        var X1 = await glyphs(), xn = fresh(X1, X0), xc = xn.filter(function (id) { return X1[id].cls === 'compartment'; })[0];
        var at = function (G, id) { return G[id] && G[id].box ? G[id].box.join(',') : JSON.stringify(G[id]); };
        ok('and its paste lands off the original, as a copy\'s', !!xc && at(X1, xc) !== at(X0, comp), at(X1, xc) + ' / ' + at(X0, comp));
        await key('Control+z');
        ok('undone', (await text()) === t0c);
      } else console.log('-     the compartment not selected by its edge (' + sx.join(' ') + '): Cmd+X not checked');
    } else console.log('-     no compartment in sight with room inside: not checked');
  }
  // 6. a CellDesigner map: nothing pasted, said why
  var id3 = await OM.resolve(page, base, MAP_CD);
  item = await go(id3);
  if (item) {
    var c0 = await text();
    await key('Control+v');
    var said = await page.evaluate(function () { return window.m2Messages ? window.m2Messages.list().map(function (m) { return m.text; }).join(' | ') : ''; });
    ok('a CellDesigner map: nothing pasted', (await text()) === c0);
    ok('and said why', /^Copy-paste works between maps of the same format\.$/m.test(said), said.slice(-300));
  } else ok('the CellDesigner map opened', false);
  // 7. a CellDesigner map's own copy and paste
  var cd = function () {   // the file's aliases (id, species, box, kind), its species and reactions counted
    return page.evaluate(function () {
      var d = new DOMParser().parseFromString(window.m2EditNow().text, 'application/xml'), NS = 'http://www.sbml.org/2001/ns/celldesigner', A = {};
      ['speciesAlias', 'complexSpeciesAlias', 'compartmentAlias'].forEach(function (k) {
        Array.prototype.forEach.call(d.getElementsByTagNameNS(NS, k), function (a) {
          var b = a.getElementsByTagNameNS(NS, 'bounds')[0];
          A[a.getAttribute('id')] = { kind: k, species: a.getAttribute('species'), member: !!a.getAttribute('complexSpeciesAlias'), box: b ? ['x', 'y', 'w', 'h'].map(function (q) { return +b.getAttribute(q); }) : null };
        });
      });
      var ends = Array.prototype.map.call(d.getElementsByTagNameNS('*', 'reaction'), function (r) {
        var br = r.getElementsByTagNameNS(NS, 'baseReactant'), bp = r.getElementsByTagNameNS(NS, 'baseProduct'), ty = r.getElementsByTagNameNS(NS, 'reactionType')[0];
        return br.length === 1 && bp.length === 1 ? [br[0].getAttribute('alias'), bp[0].getAttribute('alias'), ty ? ty.textContent : ''] : null;
      }).filter(Boolean);
      return { A: A, species: d.getElementsByTagNameNS('*', 'species').length, reactions: d.getElementsByTagNameNS('*', 'reaction').length, ends: ends };
    });
  };
  var said = function () { return page.evaluate(function () { return window.m2Messages ? window.m2Messages.list().map(function (m) { return m.text; }).join(' | ') : ''; }); };
  if (item) {
    var C0 = await cd(), ct0 = await text();
    var sp = Object.keys(C0.A).filter(function (id) { return C0.A[id].kind === 'speciesAlias' && !C0.A[id].member && C0.A[id].box; }), cpick = null, cat = null;
    for (var si = 0; si < sp.length && !cat; si++) { var c_ = await centre(sp[si]); if (inView(c_)) { cpick = sp[si]; cat = c_; } }
    ok('a CellDesigner species in sight to copy', !!cat);
    if (cat) {
      await page.keyboard.press('Escape'); await page.mouse.click(cat[0], cat[1]); await settle(page, 400);
      await key('Control+c');
      ok('CellDesigner: Cmd+C changes nothing', (await text()) === ct0);
      await key('Control+v');
      var C1 = await cd(), cn1 = fresh(C1.A, C0.A), q1 = cn1[0] && C1.A[cn1[0]];
      ok('CellDesigner: Cmd+V: one new alias', cn1.length === 1, JSON.stringify(cn1));
      ok('a new alias of the same species, no new species', !!q1 && q1.species === C0.A[cpick].species && C1.species === C0.species, JSON.stringify([q1, C1.species, C0.species]));
      var coff = q1 ? [q1.box[0] - C0.A[cpick].box[0], q1.box[1] - C0.A[cpick].box[1]] : null;
      ok('one grid step right and down of the copied one', !!coff && coff[0] > 0 && Math.abs(coff[0] - coff[1]) < 1e-6, JSON.stringify(coff));
      await key('Delete');
      var Cd = await cd();
      ok('the pasted alias selected (Delete takes it, the copied one stays)', !!cn1[0] && !Cd.A[cn1[0]] && !!Cd.A[cpick]);
      await key('Control+z');
      await key('Control+v');
      var C2 = await cd(), cn2 = fresh(C2.A, C1.A), q2 = cn2[0] && C2.A[cn2[0]];
      var cstep = q2 && q1 ? [q2.box[0] - q1.box[0], q2.box[1] - q1.box[1]] : null;
      ok('CellDesigner: Cmd+V again: one grid step on', !!cstep && !!coff && Math.abs(cstep[0] - coff[0]) < 1e-6 && Math.abs(cstep[1] - coff[1]) < 1e-6, JSON.stringify(cstep));
      await key('Control+z'); await key('Control+z');
      ok('CellDesigner: Cmd+Z twice: the file as before the pastes', (await text()) === ct0);
      cat = await centre(cpick);
      await page.keyboard.press('Escape'); await page.mouse.click(cat[0], cat[1]); await settle(page, 400);
      await key('Control+x');
      ok('CellDesigner: Cmd+X: the alias gone from the file', !(await cd()).A[cpick]);
      await key('Control+z');
      ok('CellDesigner: Cmd+Z: back', (await text()) === ct0);
      var mcd = await menu(await centre(cpick));
      ok('CellDesigner, over a species: Edit label first, then Cut, Copy, a line under them', mcd[0] === 'Edit label' && mcd[1] === 'Cut' && mcd[2] === 'Copy' && mcd[3] === '|', mcd.join(' / '));
    }
    // 8. a reaction's two ends to another CellDesigner map
    var pair = null;
    for (var ri = 0; ri < C0.ends.length && !pair; ri++) {
      var e_ = C0.ends[ri];
      if (!C0.A[e_[0]] || !C0.A[e_[1]] || C0.A[e_[0]].member || C0.A[e_[1]].member) continue;
      var pa = await centre(e_[0]), pb = await centre(e_[1]);
      if (inView(pa) && inView(pb)) pair = [e_, pa, pb];
    }
    ok('a reaction with both ends in sight', !!pair);
    if (pair) {
      await page.keyboard.press('Escape');
      await page.mouse.click(pair[1][0], pair[1][1]); await settle(page, 300);
      await page.keyboard.down('Shift'); await page.mouse.click(pair[2][0], pair[2][1]); await page.keyboard.up('Shift'); await settle(page, 400);
      await key('Control+c');
      var id4 = await OM.resolve(page, base, MAP_CD2);
      item = await go(id4);
      ok('the second CellDesigner map opened', item);
      if (item) {
        var D0 = await cd(), dt0 = await text();
        await key('Control+v');
        var D1 = await cd(), dn = fresh(D1.A, D0.A);
        ok('CellDesigner, another map: the two aliases pasted', dn.length === 2, JSON.stringify(dn));
        ok('and the reaction between them', D1.reactions - D0.reactions >= 1 && D1.ends.some(function (e) { return dn.indexOf(e[0]) >= 0 && dn.indexOf(e[1]) >= 0; }), JSON.stringify([D0.reactions, D1.reactions]));
        var mid = dn.length && await centre(dn[0]);
        ok('centred in the part shown', inView(mid), JSON.stringify(mid));
        await key('Control+z');
        ok('and undone', (await text()) === dt0);
        // 9. the CellDesigner copy on an SBGN-ML map
        item = await go(id2);
        if (item) {
          var s0 = await text();
          await key('Control+v');
          ok('a CellDesigner copy on an SBGN-ML map: nothing pasted', (await text()) === s0);
          var sd = await said();
          ok('and said why', /Copy-paste works between maps of the same format\./.test(sd), sd.slice(-300));
        }
      }
    }
  }
  // 10. a GraphML map's own copy and paste
  var gm = function () {   // the file's nodes (id, the shown box, its text without id and places, a group or not) and edges
    return page.evaluate(function () {
      var t = window.m2EditNow().text, d = new DOMParser().parseFromString(t, 'application/xml'), N = {}, E = [], Y = 'http://www.yworks.com/xml/graphml';
      var ser = new XMLSerializer();
      Array.prototype.forEach.call(d.getElementsByTagNameNS('*', 'node'), function (n) {
        var g = n.getElementsByTagNameNS(Y, 'Geometry')[0], act = n.getElementsByTagNameNS(Y, 'Realizers')[0];
        if (act) g = act.children[+(act.getAttribute('active') || 0)].getElementsByTagNameNS(Y, 'Geometry')[0];
        N[n.getAttribute('id')] = { box: g ? ['x', 'y', 'width', 'height'].map(function (k) { return +g.getAttribute(k); }) : null, group: n.getAttribute('yfiles.foldertype') === 'group',
          up: n.parentNode && n.parentNode.parentNode && n.parentNode.parentNode.localName === 'node' ? n.parentNode.parentNode.getAttribute('id') : null,
          body: ser.serializeToString(n).replace(/\s(id)="[^"]*"/g, '').replace(/<y:(Geometry|Point)\s[^>]*>/g, '') };
      });
      Array.prototype.forEach.call(d.getElementsByTagNameNS('*', 'edge'), function (e) { E.push([e.getAttribute('source'), e.getAttribute('target'), e.getAttribute('id')]); });
      return { N: N, E: E };
    });
  };
  var idG = await OM.resolve(page, base, MAP_G);
  item = await go(idG);
  ok('the GraphML map opened', item);
  if (item) {
    var M0 = await gm(), gt0 = await text(), gpick = null, gat = null;
    var gn = Object.keys(M0.N).filter(function (id) { return !M0.N[id].group && M0.N[id].box && /sbgn\.Macromolecule/.test(M0.N[id].body); });
    for (var gi = 0; gi < gn.length && !gat; gi++) { var g_ = await centre(gn[gi]); if (inView(g_)) { gpick = gn[gi]; gat = g_; } }
    ok('a GraphML macromolecule in sight to copy', !!gat);
    if (gat) {
      await page.keyboard.press('Escape'); await page.mouse.click(gat[0], gat[1]); await settle(page, 400);
      await key('Control+c');
      ok('GraphML: Cmd+C changes nothing', (await text()) === gt0);
      await key('Control+v');
      var M1 = await gm(), gn1 = fresh(M1.N, M0.N), r1 = gn1[0] && M1.N[gn1[0]];
      var gsh = M1.N[gpick] ? [M1.N[gpick].box[0] - M0.N[gpick].box[0], M1.N[gpick].box[1] - M0.N[gpick].box[1]] : [0, 0];   // a map with negative places is shifted out of them at its first change
      ok('GraphML: Cmd+V: one new node', gn1.length === 1, JSON.stringify(gn1));
      ok('its text the copied one but for its id and places', !!r1 && r1.body === M0.N[gpick].body, r1 && (function (a, b) { var i = 0; while (i < a.length && a[i] === b[i]) i++; return a.slice(Math.max(0, i - 80), i + 80) + ' VS ' + b.slice(Math.max(0, i - 80), i + 80); })(r1.body, M0.N[gpick].body));
      var goff = r1 && M1.N[gpick] ? [r1.box[0] - M1.N[gpick].box[0], r1.box[1] - M1.N[gpick].box[1]] : null;
      ok('one grid step right and down of the copied one', !!goff && goff[0] > 0 && Math.abs(goff[0] - goff[1]) < 1e-6, JSON.stringify(goff));
      await key('Control+v');
      var M2 = await gm(), gn2 = fresh(M2.N, M1.N), r2 = gn2[0] && M2.N[gn2[0]];
      var gstep = r2 && M2.N[gn1[0]] ? [r2.box[0] - M2.N[gn1[0]].box[0], r2.box[1] - M2.N[gn1[0]].box[1]] : null;
      ok('GraphML: Cmd+V again: one grid step on', !!gstep && !!goff && Math.abs(gstep[0] - goff[0]) < 1e-6 && Math.abs(gstep[1] - goff[1]) < 1e-6, JSON.stringify(gstep));
      await key('Control+z'); await key('Control+z');
      var M3 = await gm();
      ok('GraphML: Cmd+Z twice: the map\'s nodes as before the pastes', JSON.stringify(Object.keys(M3.N).sort()) === JSON.stringify(Object.keys(M0.N).sort()), JSON.stringify(fresh(M3.N, M0.N)));
      var gt1 = await text();
      gat = await centre(gpick);
      await page.keyboard.press('Escape'); await page.mouse.click(gat[0], gat[1]); await settle(page, 400);
      await key('Control+x');
      var M4 = await gm();
      ok('GraphML: Cmd+X takes the node, as Delete takes it', !M4.N[gpick] && Object.keys(M4.N).length === Object.keys(M3.N).length - 1);
      await key('Control+z');
      ok('GraphML: Cmd+Z: back', (await text()) === gt1);
      var mg = await menu(await centre(gpick));
      ok('GraphML, over a node: Cut and Copy at the top, a line under them', mg[0] === 'Cut' && mg[1] === 'Copy' && mg[2] === '|', mg.join(' / '));
    }
    // 11. two nodes and the edge between them to another GraphML map
    var gpair = null;
    for (var ei = 0; ei < M0.E.length && !gpair; ei++) {
      var ee = M0.E[ei], A_ = M0.N[ee[0]], B_ = M0.N[ee[1]];
      if (!A_ || !B_ || A_.group || B_.group || A_.up || B_.up || ee[0] === ee[1]) continue;
      var qa = await centre(ee[0]), qb = await centre(ee[1]);
      if (inView(qa) && inView(qb)) gpair = [ee, qa, qb];
    }
    ok('GraphML: an edge with both ends in sight', !!gpair);
    if (gpair) {
      await page.keyboard.press('Escape');
      await page.mouse.click(gpair[1][0], gpair[1][1]); await settle(page, 300);
      await page.keyboard.down('Shift'); await page.mouse.click(gpair[2][0], gpair[2][1]); await page.keyboard.up('Shift'); await settle(page, 400);
      await key('Control+c');
      item = await go(await OM.resolve(page, base, MAP_G2));
      ok('the second GraphML map opened', item);
      if (item) {
        var P0 = await gm();
        await key('Control+v');
        var P1 = await gm(), pn = fresh(P1.N, P0.N);
        ok('GraphML, another map: the two nodes pasted', pn.length >= 2, JSON.stringify(pn));
        ok('and the edge between them', P1.E.some(function (e) { return pn.indexOf(e[0]) >= 0 && pn.indexOf(e[1]) >= 0; }));
        var gmid = pn.length && await centre(pn[0]);
        ok('centred in the part shown', inView(gmid), JSON.stringify(gmid));
        await key('Control+z');
        var P2 = await gm();
        ok('and undone', JSON.stringify(Object.keys(P2.N).sort()) === JSON.stringify(Object.keys(P0.N).sort()) && P2.E.length === P0.E.length);
        // 12. the GraphML copy on an SBGN-ML map
        item = await go(id2);
        if (item) {
          var u0 = await text();
          await key('Control+v');
          ok('a GraphML copy on an SBGN-ML map: nothing pasted', (await text()) === u0);
          var ud = await said();
          ok('and said why', /Copy-paste works between maps of the same format\./.test(ud), ud.slice(-300));
        }
      }
    }
  }
  ok('no script error', !errs.length, errs.join(' | '));
  await b.close();
  console.log(bad ? bad + ' wrong' : 'all ok');
  process.exit(bad ? 1 : 0);
})().catch(function (e) { console.log('WRONG ' + (e && e.stack || e)); process.exit(1); });
