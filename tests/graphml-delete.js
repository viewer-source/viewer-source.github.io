// Delete on a GraphML map in Full editing (create.js textDel, nodesDelete, arcsDelete; notes/copy-paste.md, Delete on
// GraphML maps), on the root page, as a person does it, with the keys and the right-click menu, on a file yEd wrote
// (the test set's eNOS GraphML, added by Add map from file; its file ends with no line break):
//   1. a macromolecule with lines selected by a click, the Delete key: the node gone from the file with every line at it,
//      nothing added to the file (no deleted mark), its ending kept; Cmd+Z: the file as before (but for places: the map has
//      negative places, shifted out of them at the first change), byte for byte from then on;
//      Cmd+Shift+Z: deleted again; Cmd+Z;
//   2. the right-click menu over it: Cut and Copy at the top, Delete last; the menu's Delete takes it; Cmd+Z;
//   3. Cmd+X on it: gone from the file; Cmd+Z: back; copied, deleted and pasted: the paste under a new id, not the
//      deleted node's; Cmd+Z twice;
//   4. a complex: the Delete key takes it with its members and the lines at them; Cmd+Z;
//   5. a compartment with content: the Delete key changes nothing; its menu has neither Cut nor Delete;
//   6. a line alone, by the right-click menu over it: Delete takes the line, its ends stay; Cmd+Z;
//   7. Layout editing: the Delete key changes nothing, the menu has no Delete.
// Nothing is saved (no token). No script error.
//   node tests/graphml-delete.js [base address] [--local] --data=<clone of the data repository>   (--local: the working
//   tree's editor, renderers and page routed in)
require('./lib/side-left.js');   // written for the Edit window in the list's place (Left)
var path = require('path'), fs = require('fs'), cp = require('child_process'), { chromium } = require('playwright'), editorNow = require('./editor-now.js'), here = path.join(__dirname, '..');
var settle = require('./lib/settle.js');   // waits for the page's pending work, the fixed time its limit
var argv = process.argv.slice(2), local = argv.indexOf('--local') >= 0, data = (argv.filter(function (a) { return a.indexOf('--data=') === 0; })[0] || '').slice(7);
var args = argv.filter(function (a) { return a.slice(0, 2) !== '--'; });
var OM = require('./lib/open-map.js');
var base = args[0] || 'https://viewer-source.github.io/';
if (!data) { console.error('give --data=<clone of the site\'s data repository> (its test set)'); process.exit(2); }
var FILE = path.join(data, 'test-maps', 'test-set', 'maps', 'enos-graphml.graphml');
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
  }
  // the page itself: the viewer's changes when local; Layout editing (part 7) as an include with edit="layout" renders
  // it, the editor's ceiling, as the root page writes its level key 'full' at load and the key alone cannot set it
  var layoutCap = false;
  await page.route(function (u) { return u.href.split('#')[0] === base.split('#')[0]; }, async function (r) {
    var res = await r.fetch(), t = await res.text(), miss = 0;
    if (local) {
      hunks.forEach(function (h) { if (t.indexOf(h[0]) < 0) miss++; else t = t.replace(h[0], function () { return h[1]; }); });
      if (miss) console.log('WRONG the viewer\'s changes did not apply to the page (' + miss + ' of ' + hunks.length + ')');
    }
    if (layoutCap) {
      var cap = t.replace("var EDIT_CAP = 'full';", "var EDIT_CAP = 'layout';");
      if (cap === t) console.log('WRONG no EDIT_CAP in the page: Layout editing cannot be set');
      t = cap;
    }
    r.fulfill({ response: res, body: t, headers: Object.assign({}, res.headers(), { 'content-type': 'text/html; charset=utf-8' }) });
  });
  await page.goto(base, { waitUntil: 'load' });
  await page.evaluate(function () { localStorage.clear(); localStorage.setItem('atlas-edit-level', 'full'); localStorage.setItem('atlas-drag-moves', 'off'); });
  var edit = async function () {
    await page.waitForSelector('.m2-ri[data-win="edit"]', { timeout: 60000 });
    if (!(await page.$('#m2-editwin:visible'))) await page.click('.m2-ri[data-win="edit"]');
    await page.waitForFunction(function () { return !!(window.m2EditNow && window.m2EditNow()); }, null, { timeout: 60000 });
    await settle(page, 2500);
  };
  var text = function () { return page.evaluate(function () { return window.m2EditNow().text; }); };
  // the file's nodes: id, kind (yEd's configuration), group, the node it sits in, children; edges [source, target, id]
  var gm = function () {
    return page.evaluate(function () {
      var d = new DOMParser().parseFromString(window.m2EditNow().text, 'application/xml'), N = {}, E = [];
      Array.prototype.forEach.call(d.getElementsByTagNameNS('*', 'node'), function (n) {
        var own = function (x) { for (var q = x.parentNode; q && q !== n; q = q.parentNode) if (q.localName === 'node') return false; return true; };
        var g = Array.prototype.filter.call(n.getElementsByTagName('*'), function (x) { return x.hasAttribute('configuration') && own(x); })[0], up = n.parentNode && n.parentNode.parentNode && n.parentNode.parentNode.localName === 'node' ? n.parentNode.parentNode.getAttribute('id') : null;
        N[n.getAttribute('id')] = { kind: g ? (g.getAttribute('configuration') || '').split('.').pop() : '', group: n.getAttribute('yfiles.foldertype') === 'group', up: up, kids: n.getElementsByTagNameNS('*', 'node').length };
      });
      Array.prototype.forEach.call(d.getElementsByTagNameNS('*', 'edge'), function (e) { E.push([e.getAttribute('source'), e.getAttribute('target'), e.getAttribute('id')]); });
      return { N: N, E: E };
    });
  };
  var centre = function (gid, attr) {
    return page.evaluate(function (q) {
      var g = document.querySelector('#m2-img [' + q[1] + '="' + q[0] + '"]');
      if (!g) return null;
      if (q[1] === 'data-e') {   // a point on the line, halfway along its longest path
        var ps = Array.prototype.slice.call(g.querySelectorAll('path,line,polyline')).filter(function (p) { return p.getTotalLength; });
        var p = ps.sort(function (a, c) { return c.getTotalLength() - a.getTotalLength(); })[0]; if (!p) return null;
        var L = p.getTotalLength(), pt = p.getPointAtLength(L / 2), M = p.getScreenCTM(); if (!M) return null;
        return [pt.x * M.a + pt.y * M.c + M.e, pt.x * M.b + pt.y * M.d + M.f];
      }
      var r = g.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2];
    }, [gid, attr || 'data-n']);
  };
  var inView = function (p) { return p && p[0] > 420 && p[0] < 1360 && p[1] > 140 && p[1] < 860; };
  var menu = async function (p, keep) {
    await page.keyboard.press('Escape'); await page.mouse.click(p[0], p[1], { button: 'right' }); await settle(page, 250);
    var rows = await page.evaluate(function () {
      var m = document.querySelector('.m2-cx:not(.m2-me-card)'); if (!m) return [];
      return Array.prototype.map.call(m.children, function (c) { return c.classList.contains('m2-sep') ? '|' : c.classList.contains('m2-cx-head') ? null : ((c.querySelector('button') || c).childNodes[0].nodeValue || '').trim(); }).filter(function (x) { return x !== null; });
    });
    if (!keep) { await page.keyboard.press('Escape'); await settle(page, 100); }
    return rows;
  };
  var choose = async function (name) {   // an item of the open menu
    await page.evaluate(function (name) {
      var m = document.querySelector('.m2-cx:not(.m2-me-card)');
      var it = Array.prototype.filter.call(m.children, function (c) { var k = (c.querySelector('button') || c).childNodes[0]; return !!k && (k.nodeValue || '').trim() === name; })[0];
      (it.querySelector('button') || it).click();
    }, name);
    await settle(page, 1500);
  };
  var key = async function (k) { await page.keyboard.press(k); await settle(page, 1500); };
  var pickOne = async function (ids) { for (var i = 0; i < ids.length; i++) { var p = await centre(ids[i]); if (inView(p)) return [ids[i], p]; } return [null, null]; };
  var select = async function (p) { await page.keyboard.press('Escape'); await page.mouse.click(p[0], p[1]); await settle(page, 400); };
  var at = function (M, id) { return M.E.filter(function (e) { return e[0] === id || e[1] === id; }).length; };
  var marked = function (t) { return /<!-- deleted:/.test(t); };

  await OM.byFile(page, base, FILE); await edit();
  var t0 = await text(), M0 = await gm(), raw = fs.readFileSync(FILE, 'utf8');
  ok('the eNOS GraphML opened, as yEd wrote it, ending with no line break', !/\n$/.test(raw) && !/\n$/.test(t0), JSON.stringify(t0.slice(-20)));
  // 1. the Delete key on a macromolecule with lines
  var mm = Object.keys(M0.N).filter(function (id) { return M0.N[id].kind === 'Macromolecule' && !M0.N[id].group && at(M0, id) > 0 && !(M0.N[id].up && M0.N[M0.N[id].up].kind === 'Complex'); });
  var P = await pickOne(mm), pid = P[0];
  ok('a macromolecule with lines in sight, not in a complex', !!pid);
  if (pid) {
    await select(P[1]);
    await key('Delete');
    var t1 = await text(), M1 = await gm();
    ok('Delete: the node gone from the file', !M1.N[pid]);
    ok('with every line at it, the other lines kept', at(M1, pid) === 0 && M1.E.length === M0.E.length - at(M0, pid), M1.E.length + ' of ' + M0.E.length);
    ok('the other nodes kept', Object.keys(M1.N).length === Object.keys(M0.N).length - 1);
    ok('nothing added to the file (no deleted mark)', !marked(t1));
    ok('the file\'s ending kept', t1.slice(-12) === t0.slice(-12), JSON.stringify(t1.slice(-20)));
    await key('Control+z');
    var tz = await text(), Mz = await gm(), shiftOnly = function (a, c) { return a.replace(/\s(x|y)="[^"]*"/g, '') === c.replace(/\s(x|y)="[^"]*"/g, ''); };
    ok('Cmd+Z: the file as before but for places (a map with negative places stays shifted out of them, as at any first change)', JSON.stringify(Mz) === JSON.stringify(M0) && shiftOnly(tz, t0));
    t0 = tz;   // the shifted file: the one every later undo comes back to, byte for byte
    await key('Control+Shift+z');
    ok('Cmd+Shift+Z: deleted again', (await text()) === t1);
    await key('Control+z');
    ok('Cmd+Z: back', (await text()) === t0);
    // 2. the right-click menu
    var mr = await menu(await centre(pid), true);
    var mo = mr[0] === 'Save changes' ? mr.slice(2) : mr;   // Save changes first while changes wait in this browser (the quiet start)
    ok('its menu: Cut and Copy at the top (after Save changes), Delete last', mo[0] === 'Cut' && mo[1] === 'Copy' && mo[mo.length - 1] === 'Delete', mr.join(' / '));
    if (mr.indexOf('Delete') >= 0) {
      await choose('Delete');
      ok('the menu\'s Delete takes it, as the key does', (await text()) === t1);
      await key('Control+z');
      ok('Cmd+Z: back', (await text()) === t0);
    } else await page.keyboard.press('Escape');
    // 3. Cmd+X
    await select(await centre(pid));
    await key('Control+x');
    var tx = await text();
    ok('Cmd+X: gone from the file, as Delete takes it', tx === t1);
    await key('Control+z');
    ok('Cmd+Z: back', (await text()) === t0);
    // 3b. copied, deleted, pasted: the paste takes a new id, never the deleted node's (the three-way join would read it as
    // the old node changed)
    await select(await centre(pid));
    await key('Control+c'); await key('Delete'); await key('Control+v');
    var Mp = await gm(), np = Object.keys(Mp.N).filter(function (id) { return !M0.N[id]; });
    ok('copied, deleted and pasted: one new node, not under the deleted node\'s id', !Mp.N[pid] && np.length === 1, 'new: ' + np.join(' ') + (Mp.N[pid] ? ', ' + pid + ' taken again' : ''));
    await key('Control+z'); await key('Control+z');
    ok('Cmd+Z twice: back', (await text()) === t0);
  }
  // 4. a complex with its members
  var cx = Object.keys(M0.N).filter(function (id) { return M0.N[id].kind === 'Complex' && M0.N[id].group && M0.N[id].kids > 0; });
  var C = await pickOne(cx), cid = C[0];
  ok('a complex with members in sight', !!cid, cx.length + ' complexes with members');
  if (cid) {
    var mem = Object.keys(M0.N).filter(function (id) { for (var u = M0.N[id].up; u; u = M0.N[u] && M0.N[u].up) if (u === cid) return true; return false; });
    var box = await page.evaluate(function (id) { var r = document.querySelector('#m2-img [data-n="' + id + '"]').getBoundingClientRect(); return [r.left, r.top, r.width, r.height]; }, cid);
    var memP = await Promise.all(mem.map(function (m) { return page.evaluate(function (id) { var g = document.querySelector('#m2-img [data-n="' + id + '"]'); if (!g) return null; var r = g.getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom]; }, m); }));
    var spot = null;   // inside the complex, off its members: the complex itself
    for (var y = box[1] + 3; y < box[1] + box[3] - 2 && !spot; y += 2) for (var x = box[0] + 3; x < box[0] + box[2] - 2 && !spot; x += 2)
      if (!memP.some(function (r) { return r && x >= r[0] - 2 && x <= r[2] + 2 && y >= r[1] - 2 && y <= r[3] + 2; })) spot = [x, y];
    ok('a place on the complex off its members', !!spot);
    if (spot) {
      await select(spot);
      await key('Delete');
      var M4 = await gm(), t4 = await text();
      ok('Delete: the complex gone with its ' + mem.length + ' members', !M4.N[cid] && mem.every(function (m) { return !M4.N[m]; }), JSON.stringify(mem.filter(function (m) { return M4.N[m]; })));
      ok('and every line at them', [cid].concat(mem).every(function (m) { return at(M4, m) === 0; }));
      ok('nothing added to the file', !marked(t4));
      await key('Control+z');
      ok('Cmd+Z: the file as before', (await text()) === t0);
    }
  }
  // 5. a compartment with content
  var cm = Object.keys(M0.N).filter(function (id) { return M0.N[id].group && M0.N[id].kind !== 'Complex' && M0.N[id].kids > 0; });
  var Q = await pickOne(cm), qid = Q[0];
  if (qid) {
    var qbox = await page.evaluate(function (id) { var r = document.querySelector('#m2-img [data-n="' + id + '"]').getBoundingClientRect(); return [r.left, r.top, r.width, r.height]; }, qid);
    var qspot = [qbox[0] + 4, qbox[1] + qbox[3] / 2];   // just inside its left side
    var mq = await menu(qspot);
    ok('a compartment with content, its menu: neither Cut nor Delete', mq.indexOf('Cut') < 0 && mq.indexOf('Delete') < 0, mq.join(' / '));
    await page.keyboard.press('Escape'); await page.mouse.click(qbox[0] + 1, qbox[1] + qbox[3] / 2); await settle(page, 400);
    await key('Delete');
    ok('the Delete key changes nothing on it', (await text()) === t0);
  } else console.log('note  no compartment with content in sight on this map');
  // 6. a line alone by its menu
  var lid = null, lp = null;
  for (var li = 0; li < M0.E.length && !lid; li++) { var p_ = await centre(M0.E[li][2], 'data-e'); if (inView(p_)) { var ml = await menu(p_); if (ml.indexOf('Add bend point') >= 0 && ml.indexOf('Delete') >= 0) { lid = M0.E[li]; lp = p_; } } }
  ok('a line in sight with Delete in its menu', !!lid);
  if (lid) {
    await menu(lp, true); await choose('Delete');
    var M6 = await gm(), t6 = await text();
    ok('the line gone, its ends kept', !M6.E.some(function (e) { return e[2] === lid[2]; }) && !!M6.N[lid[0]] && !!M6.N[lid[1]] && M6.E.length === M0.E.length - 1);
    ok('nothing added to the file', !marked(t6));
    await key('Control+z');
    ok('Cmd+Z: the file as before', (await text()) === t0);
  }
  // 7. Layout editing
  if (pid) {
    layoutCap = true;
    await page.reload({ waitUntil: 'load' }); await edit();
    var tl = await text(), pl = await centre(pid);
    var mlay = await menu(pl);
    ok('Layout editing: no Delete in the node\'s menu', mlay.indexOf('Delete') < 0, mlay.join(' / '));
    await select(pl); await key('Delete');
    ok('Layout editing: the Delete key changes nothing', (await text()) === tl);
  }
  ok('no script error', !errs.length, errs.join(' | '));
  await b.close();
  console.log(bad ? bad + ' WRONG' : 'all ok');
  process.exit(bad ? 1 : 0);
})().catch(function (e) { console.error(e); process.exit(2); });
