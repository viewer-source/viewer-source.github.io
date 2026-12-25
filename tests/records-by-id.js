// The records this browser keeps per map move to the map's ID (book/map-ids-book/key.md, piece 4b-2): a browser that kept
// them under list ids, the page loaded, finds every one, now under the ID, none lost, the list ids' keys gone; a record
// already under the ID wins over the list id's copy, which goes; a record of a map the list does not have stays as it
// was; a second load changes nothing. Signed out, on the live site's maps, the page's changes of the working tree put
// into the live page (as tests/map-ids-gone.js) and the working tree's editor routed in.
//   1. localStorage: atlas-named:<page>, atlas-moved:<page>, atlas-order:<page>, atlas-hidden-maps, atlas-bin-pending,
//      atlas-edit-originals (one under the ID already, one of a map not listed), atlas-edit-map-choices,
//      atlas-edit-palette, atlas-edit-kept, atlas-offline-keep:<page>, atlas-offline-opened:<page>, atlas-space-last,
//      atlas-keep-dl: under the IDs after the load.
//   2. IndexedDB atlas-edit-drafts, store maps: a draft under a list id moved under its ID in one transaction, one under
//      an ID already kept, none lost; the database still at version 3 (the kept versions open it at 3).
//   3. Found: the folder moved here and the name given here shown on the map's row; the map deleted here in Deleted.
//   4. Written under the ID: the tab's records written as the page goes (atlas-list-top, atlas-reload), a palette pick.
//   5. A second load: every store as the first left it. No script error.
//   6. A copy out of GitHub of map A (its record carrying A's ID, its file name on GitHub since renamed, so A is listed
//      beside it): listed under its own key, its records under that key and A's under A's ID, never one key for both
//      (recKey, recOut and recIn read back, a palette of each kept apart); A's address #<ID> opens A (step 4's list-top).
//   node tests/records-by-id.js [base address] [--local]
require('./lib/side-left.js');
var { chromium } = require('playwright'), path = require('path'), cp = require('child_process');
var idle = require('./lib/settle.js');   // waits for the page's pending work, the fixed time its limit
var base = process.argv[2] && process.argv[2][0] !== '-' ? process.argv[2] : 'https://viewer-source.github.io/';
var local = process.argv.indexOf('--local') > 0, here = path.join(__dirname, '..');
function viewerHunks() {   // the page's changes not yet released, applied to the live page (as tests/map-ids-gone.js)
  var d = cp.execFileSync('git', ['diff', '-U2', process.env.REV || 'HEAD', '--', '_includes/atlas-app.html'], { cwd: here, maxBuffer: 1 << 26 }).toString();
  return d.split(/\n(?=@@ )/).slice(1).map(function (h) {
    var o = [], n = [];
    h.split('\n').slice(1).forEach(function (l) { if (l[0] === ' ') { o.push(l.slice(1)); n.push(l.slice(1)); } else if (l[0] === '-') o.push(l.slice(1)); else if (l[0] === '+') n.push(l.slice(1)); });
    var liquid = function (t) { return t.replace(/\{\{ '([^']+)' \| relative_url \}\}/g, '$1'); };
    return [liquid(o.join('\n')), liquid(n.join('\n'))];
  });
}
(async function () {
  var bad = 0, errs = [];
  var ok = function (what, v, more) { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + what + (more && !v ? '  ' + more : '')); };
  var idx = await (await fetch(base + 'index.json?t=' + Date.now())).json();
  var ms = (Array.isArray(idx) ? idx : idx.maps).filter(function (m) { return m.mapId && m.kind !== 'link' && !m.deleted && m.group && !/^Tests/.test(m.group); });
  var at = Math.max(1, Math.min(10, ms.length - 4)), first = ms[0], A = ms[at], B = ms[at + 1], C = ms[at + 2], D = ms[at + 3];   // four maps past the first, as many as the site lists
  var page0 = new URL(base).pathname, COPY = 'mine-4b4ccopy';
  var b = await chromium.launch(), ctx = await b.newContext({ viewport: { width: 1400, height: 900 } }), page = await ctx.newPage();
  page.on('pageerror', function (e) { errs.push(e.message); });
  var hunks = local ? viewerHunks() : [], ed = local ? require('./editor-now.js')(here) : null, miss = 0;
  await page.route(new URL(base).origin + '/**', async function (route) {
    var u = route.request().url();
    if (/\/records-seed\.html$/.test(u)) return route.fulfill({ status: 200, contentType: 'text/html', body: '<!DOCTYPE html><title>seed</title>' });
    if (route.request().resourceType() !== 'document' || !hunks.length) return route.continue();
    var res = await route.fetch(), t = await res.text();
    hunks.forEach(function (h) { if (t.indexOf(h[0]) < 0) miss++; else t = t.replace(h[0], function () { return h[1]; }); });
    return route.fulfill({ response: res, body: t, headers: Object.assign({}, res.headers(), { 'content-type': 'text/html; charset=utf-8' }) });
  });
  await page.addInitScript(function () {   // the viewer's names, as the editor gets them
    var f; Object.defineProperty(window, 'm2Editor', { configurable: true, set: function (x) { f = x; }, get: function () { return f && function (V) { window.__V = V; return f(V); }; } });
  });
  if (ed) await page.route('**/editor/editor.js*', function (r) { r.fulfill({ status: 200, contentType: 'application/javascript', body: ed }); });
  // the seed: every store under list ids, as a browser of the page before 4b-2 kept them
  await page.goto(base + 'records-seed.html');
  var svg = '<svg xmlns="http://www.w3.org/2000/svg" width="40" height="20"><rect width="40" height="20"/></svg>';
  var seed = {
    ['atlas-named:' + page0]: { [A.id]: { was: A.topic, to: 'Renamed here 4b2' } },
    ['atlas-moved:' + page0]: { [A.id]: 'Records by ID 4b2' },
    ['atlas-order:' + page0]: { maps: { 'Records by ID 4b2': [A.id] } },
    'atlas-hidden-maps': [D.id],
    'atlas-bin-pending': { [B.id]: [new Date().toISOString(), Date.now()] },
    'atlas-edit-originals': { [A.id]: { fill: { x: '#123456' }, at: 1 }, [C.id]: { fill: { x: '#old' }, at: 1 }, [C.mapId]: { fill: { x: '#new' }, at: 2 }, 'no-such-map-4b2': { fill: { x: '#kept' }, at: 3 } },
    'atlas-edit-map-choices': { [A.id]: { cols: 'file' } },
    'atlas-edit-palette': { [A.id]: { lang: 'af' }, [C.id]: { lang: 'pd' }, [COPY]: { lang: 'er' } },
    'atlas-edit-kept': { [C.id]: { v: 'x', sha: '0', svg: svg, width: 40, height: 20, x0: 0, y0: 0, at: Date.now() } },
    ['atlas-offline-keep:' + page0]: { maps: { [A.id]: 1 }, groups: {} },
    ['atlas-offline-opened:' + page0]: { [A.id]: 1, [C.id]: 1 },
    'atlas-space-last': { site: A.id },
    'atlas-keep-dl': { [A.id]: 1700000000000 },
    'atlas-edit-drafts': [A.id, B.mapId]
  };
  var copyRec = { id: COPY, title: 'Copy of A 4b4c', group: '', file: 'copy-a-4b4c.graphml', text: '<graphml/>', svg: svg, width: 40, height: 20, at: Date.now(),
    from: { site: 'renamed-on-github-4b4c', path: 'maps/renamed-on-github-4b4c.graphml', sha: null, title: 'Copy of A 4b4c', group: '', mapId: A.mapId } };
  var draftRec = function (m) { return { id: m.id, v: 'x', sha: null, svg: svg, width: 40, height: 20, x0: 0, y0: 0, text: '<graphml/>', at: Date.now() }; };
  await page.evaluate(function (a) {
    localStorage.clear();
    Object.keys(a.seed).forEach(function (k) { localStorage.setItem(k, JSON.stringify(a.seed[k])); });
    return new Promise(function (res, rej) {
      var r = indexedDB.open('atlas-edit-drafts', 3);
      r.onupgradeneeded = function () { ['maps', 'folder', 'mine'].forEach(function (n) { if (!r.result.objectStoreNames.contains(n)) r.result.createObjectStore(n); }); };
      r.onsuccess = function () { var d = r.result, t = d.transaction(['maps', 'mine'], 'readwrite'), st = t.objectStore('maps'), sm = t.objectStore('mine'); st.clear(); st.put(a.dA, a.A); st.put(a.dB, a.Bid); sm.clear(); sm.put(a.cp, a.cp.id); t.oncomplete = function () { d.close(); res(); }; t.onerror = rej; };
      r.onerror = rej;
    });
  }, { seed: seed, A: A.id, Bid: B.mapId, dA: draftRec(A), dB: draftRec(B), cp: copyRec });
  await page.evaluate(function () { localStorage.setItem('atlas-mine', '1'); });
  var state = function () {
    return page.evaluate(function () {
      var o = {}; for (var i = 0; i < localStorage.length; i++) { var k = localStorage.key(i); if (/^atlas-(named|moved|order|hidden-maps|bin-pending|edit-originals|edit-map-choices|edit-palette|edit-kept|offline-keep|offline-opened|space-last|keep-dl)/.test(k)) o[k] = localStorage.getItem(k); }
      return new Promise(function (res) {
        var r = indexedDB.open('atlas-edit-drafts');
        r.onsuccess = function () { var d = r.result, t = d.transaction('maps'), q = t.objectStore('maps').getAllKeys(); q.onsuccess = function () { o.$drafts = q.result.slice().sort(); o.$version = d.version; d.close(); res(o); }; };
        r.onerror = function () { res(o); };
      });
    });
  };
  await page.goto(base + '#' + first.mapId, { waitUntil: 'load' });
  if (local) ok('the page\'s changes put into the live page', miss === 0, miss + ' of ' + hunks.length + ' missed');
  await page.waitForFunction(function () { return typeof window.m2EditNow === 'function'; }, null, { timeout: 60000 }).catch(function () {});
  await idle(page, 8000);
  var s1 = await state(), J = function (k) { try { return JSON.parse(s1[k]); } catch (e) { return undefined; } };
  var keysOnly = function (k, want, gone) {   // the store holds want's keys, none of gone's
    var o = J(k) || {}, ks = Object.keys(o);
    ok(k + ': under the IDs, the list ids gone', want.every(function (x) { return ks.indexOf(x) >= 0; }) && gone.every(function (x) { return ks.indexOf(x) < 0; }), JSON.stringify(ks));
    return o;
  };
  // 1. localStorage
  var nm = keysOnly('atlas-named:' + page0, [A.mapId], [A.id]);
  ok('  its name given here kept', nm[A.mapId] && nm[A.mapId].to === 'Renamed here 4b2', JSON.stringify(nm));
  var mv = keysOnly('atlas-moved:' + page0, [A.mapId], [A.id]);
  ok('  its folder kept', mv[A.mapId] === 'Records by ID 4b2');
  var od = J('atlas-order:' + page0) || {};
  ok('atlas-order: the map under its ID in its folder\'s order', !!od.maps && JSON.stringify(od.maps['Records by ID 4b2']) === JSON.stringify([A.mapId]), JSON.stringify(od));
  ok('atlas-hidden-maps: under its ID', JSON.stringify(J('atlas-hidden-maps')) === JSON.stringify([D.mapId]), s1['atlas-hidden-maps']);
  var bp = keysOnly('atlas-bin-pending', [B.mapId], [B.id]);
  ok('  its date in Deleted kept', Array.isArray(bp[B.mapId]) && bp[B.mapId][0] === seed['atlas-bin-pending'][B.id][0]);
  var orig = keysOnly('atlas-edit-originals', [A.mapId, C.mapId, 'no-such-map-4b2'], [A.id, C.id]);
  ok('  the record under the ID already taken over the list id\'s', orig[C.mapId] && orig[C.mapId].fill.x === '#new');
  ok('  a map the list does not have: its record as it was', orig['no-such-map-4b2'] && orig['no-such-map-4b2'].fill.x === '#kept');
  ok('  the others\' values kept', orig[A.mapId] && orig[A.mapId].fill.x === '#123456');
  var ch = keysOnly('atlas-edit-map-choices', [A.mapId], [A.id]);
  ok('  its choice kept', ch[A.mapId] && ch[A.mapId].cols === 'file');
  var pl = keysOnly('atlas-edit-palette', [A.mapId, C.mapId], [A.id, C.id]);
  ok('  the palettes kept', pl[A.mapId] && pl[A.mapId].lang === 'af' && pl[C.mapId].lang === 'pd');
  keysOnly('atlas-edit-kept', [C.mapId], [C.id]);
  var ok1 = J('atlas-offline-keep:' + page0) || {};
  ok('atlas-offline-keep: under the ID', !!ok1.maps && ok1.maps[A.mapId] === 1 && !(A.id in ok1.maps), s1['atlas-offline-keep:' + page0]);
  var op = J('atlas-offline-opened:' + page0) || {};
  ok('atlas-offline-opened: under the IDs', op[A.mapId] === 1 && op[C.mapId] === 1 && !(A.id in op) && !(C.id in op), s1['atlas-offline-opened:' + page0]);
  var sl = J('atlas-space-last') || {};
  ok('atlas-space-last: the map under its ID', sl.site === A.mapId || sl.site === first.mapId, s1['atlas-space-last']);
  keysOnly('atlas-keep-dl', [A.mapId], [A.id]);
  // 2. IndexedDB
  ok('drafts: under the IDs, the list id\'s gone', JSON.stringify(s1.$drafts) === JSON.stringify([A.mapId, B.mapId].sort()), JSON.stringify(s1.$drafts));
  ok('drafts: the database still at version 3', s1.$version === 3, s1.$version);
  // 3. found
  var row = await page.evaluate(function (id) {
    var r = document.querySelector('#m2-list [data-key~="' + id + '"]'); if (!r) return null;
    var g = r; while (g && !(g.classList && g.classList.contains('m2-group'))) g = g.previousElementSibling;   // its folder's head, the first above it
    return { text: r.textContent, group: (g && g.getAttribute('data-group')) || '' };
  }, A.id);
  ok('found: the name given here on its row', !!row && row.text.indexOf('Renamed here 4b2') >= 0, JSON.stringify(row));
  ok('found: in the folder it was moved to here', !!row && row.group.indexOf('Records by ID 4b2') >= 0, JSON.stringify(row));
  // 4. written under the ID
  await page.evaluate(function (h) { location.hash = h; }, A.mapId); await idle(page, 3000);
  await page.evaluate(function () { dispatchEvent(new Event('pagehide')); });
  var lt = await page.evaluate(function () { try { return JSON.parse(sessionStorage.getItem('atlas-list-top') || 'null'); } catch (e) { return null; } });
  ok('atlas-list-top written under the map\'s ID', !!lt && lt.map === A.mapId, JSON.stringify(lt));
  // 6. a copy out of GitHub listed beside its GitHub map
  var six = await page.evaluate(function (a) {
    var V = window.__V, r = document.querySelector('#m2-list .m2-map[data-id="' + a.copy + '"]');
    if (!V || !V.recKey) return { none: true };
    var back = V.recIn(V.recOut({ [a.id]: 'gh', [a.copy]: 'copy' }));
    return { row: !!r, kc: V.recKey(a.copy), ka: V.recKey(a.id), back: back };
  }, { copy: COPY, id: A.mapId });
  ok('6. the copy out of GitHub listed under its own key', six.row, JSON.stringify(six));
  ok('6. its records under its key, its GitHub map\'s under the ID', six.kc === COPY && six.ka === A.mapId, JSON.stringify(six));
  ok('6. a store written and read back: each map its own record', !!six.back && six.back[A.mapId] === 'gh' && six.back[COPY] === 'copy' && Object.keys(six.back).length === 2, JSON.stringify(six.back));
  var pl6 = J('atlas-edit-palette') || {};
  ok('6. the palettes kept apart', pl6[A.mapId] && pl6[A.mapId].lang === 'af' && pl6[COPY] && pl6[COPY].lang === 'er', JSON.stringify(pl6));
  // 5. a second load
  var before = JSON.stringify(await state());
  await page.reload({ waitUntil: 'load' });
  await page.waitForFunction(function () { return typeof window.m2EditNow === 'function'; }, null, { timeout: 60000 }).catch(function () {});
  await idle(page, 8000);
  var s2 = await state(), after = JSON.stringify(s2);
  var diff = Object.keys(s2).filter(function (k) { return JSON.stringify(s2[k]) !== JSON.stringify(JSON.parse(before)[k]) && k !== 'atlas-space-last'; });
  ok('a second load: every store as the first left it', !diff.length, diff.join(', '));
  ok('no script error', !errs.length, errs.slice(0, 3).join(' | '));
  await b.close();
  console.log(bad ? bad + ' wrong' : 'All checks passed.');
  process.exit(bad ? 1 : 0);
})().catch(function (e) { console.error(e); process.exit(1); });
