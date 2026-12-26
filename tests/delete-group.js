// Delete folder, Restore into the group a map came from, the build's own maps (no page of their own) deleted, Deleted hidden while empty.
// GitHub is played by this script (page.route on api.github.com, a repository held in memory), as tests/deleted.js.
//   1. Nothing deleted: no Deleted heading and no line above it (a first visit shows maps alone); the first delete (2)
//      brings Deleted (1) in, closed, its heading not tinted.
//   2. An SBGN-ML twin deleted on its own: maps/deleted.json says so, its GraphML map stays; the build listing it keeps it
//      in Deleted; Restore takes its line out. Deleted forever: one commit, maps/deleted.json says forever.
//   3. Delete folder on a site group (AsthmaMap): every map's page says deleted:, the group gone, Deleted shows maps only;
//      Restore puts a map back into AsthmaMap.
//   4. Delete folder on a group of the reader's: the group goes, its map into Deleted; Restore brings the group back with
//      it; Cmd+Z after Delete folder brings both back.
//   5. Delete folder on a group of the build's own maps: one write to maps/deleted.json, one for its undo.
//   6. A GraphML map and its twin selected and deleted together: the twin goes with it, no line of its own.
//   7. A click on a group's heading opens or closes it, a click with Shift does nothing (step 7): no heading lit, the map
//      shown kept with its row lit, the arrow in its middle; Cmd+Delete then deletes the map shown, never the folder;
//      Cmd+Z brings it back.
//   node tests/delete-group.js [base address] [--local]
var mapAddr = require('./lib/map-id.js');
var settle = require('./lib/settle.js');   // waits for the page's pending work, the fixed time its limit
var shownId = require('./lib/shown-id.js');   // the map shown, as its list id
require('./lib/side-left.js');   // written for the Edit window in the list's place (Left)
var { chromium } = require('playwright'), fs = require('fs'), path = require('path'), cp = require('child_process'), crypto = require('crypto'), SL = require('./lib/site-list.js');
require('./lib/show-hidden.js');   // the group Tests, left out of the demo's list, shown again for the test
var base = process.argv[2] && process.argv[2][0] !== '-' ? process.argv[2] : 'https://viewer-source.github.io/';
var local = process.argv.indexOf('--local') > 0, here = path.join(__dirname, '..');
var gitSha = function (t) { var b = Buffer.from(t, 'utf8'); return crypto.createHash('sha1').update(Buffer.concat([Buffer.from('blob ' + b.length + '\0'), b])).digest('hex'); };
function editorNow() {
  return require('./editor-now.js')(here);
}
function viewerHunks() {
  var d = cp.execFileSync('git', ['diff', '-U2', process.env.REV || 'HEAD', '--', '_includes/atlas-app.html'], { cwd: here, maxBuffer: 1 << 26 }).toString();
  return d.split(/\n(?=@@ )/).slice(1).map(function (h) {
    var o = [], n = [];
    h.split('\n').slice(1).forEach(function (l) { if (l[0] === ' ') { o.push(l.slice(1)); n.push(l.slice(1)); } else if (l[0] === '-') o.push(l.slice(1)); else if (l[0] === '+') n.push(l.slice(1)); });
    return [o.join('\n'), n.join('\n')];
  });
}
(async function () {
  var b = await chromium.launch(), ctx = await b.newContext({ viewport: { width: 1400, height: 900 } }), page = await ctx.newPage(), errs = [], bad = 0;
  page.on('pageerror', function (e) { errs.push(e.message); });
  page.on('dialog', function (d) { d.accept().catch(function () {}); });
  var ok = function (what, v, more) { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + what + (more ? '  ' + more : '')); };
  if (!local) await SL.routeSetup3(page, base);   // a site of setup 3 (tests/lib/site-list.js)
  if (local) {
    var ed = editorNow(), hunks = viewerHunks();
    await page.route(/\/editor\/editor\.js/, function (r) { r.fulfill({ contentType: 'application/javascript', body: ed }); });
    await page.route(function (u) { return u.href.split('#')[0] === base.split('#')[0]; }, async function (r) {
      var res = await r.fetch(), t = await res.text(), miss = 0;
      hunks.forEach(function (h) { if (t.indexOf(h[0]) < 0) miss++; else t = t.replace(h[0], function () { return h[1]; }); });
      if (miss) console.log('WRONG the viewer\'s changes did not apply to the page (' + miss + ' of ' + hunks.length + ')');
      r.fulfill({ response: res, body: SL.setup3(t), headers: Object.assign({}, res.headers(), { 'content-type': 'text/html; charset=utf-8' }) });
    });
  }
  var SID = 'copy-of-glycolysis-graphml';
  var files = {}, blobs = {}, trees = {}, commits = 0, puts = [];
  files['maps/' + SID + '.graphml'] = '<graphml/>';
  files['maps/' + SID + '.md'] = '---\ntitle: "Copy of Glycolysis"\ntopic: "Copy of Glycolysis"\ngroup: "Testing"\norder: 3\n---\nIts text.\n';
  files['maps/test-glycolysis-graphml.md'] = '---\ntitle: "Glycolysis"\ntopic: "Glycolysis"\ngroup: "GraphML"\norder: 1\n---\n';
  files['maps/test-glycogen-muscle-graphml.md'] = '---\ntitle: "Glycogen metabolism (muscle)"\ntopic: "Glycogen metabolism (muscle)"\ngroup: "GraphML"\norder: 3\n---\n';
  files['maps/test-glycogen-liver-graphml.md'] = '---\ntitle: "Glycogen metabolism (liver)"\ntopic: "Glycogen metabolism (liver)"\ngroup: "GraphML"\norder: 4\n---\n';
  await page.route('https://api.github.com/**', async function (route) {
    var r = route.request(), u = new URL(r.url()), m = u.pathname.match(/^\/repos\/[^/]+\/[^/]+(\/.*)?$/), rest = m ? m[1] || '' : '', meth = r.method();
    var json = function (s, o) { return route.fulfill({ status: s, contentType: 'application/json', body: JSON.stringify(o) }); };
    if (!m) return json(404, {});
    if (/dispatches$/.test(rest)) return route.fulfill({ status: 204, body: '' });
    if (rest === '') return json(200, { permissions: { push: true } });
    if (rest === '/contents/maps') return json(200, Object.keys(files).filter(function (p) { return /^maps\/[^/]+$/.test(p); }).map(function (p) { return { name: p.slice(5), path: p, type: 'file' }; }));
    if (rest === '/git/blobs' && meth === 'POST') { var t = Buffer.from(JSON.parse(r.postData()).content, 'base64').toString('utf8'), s = gitSha(t); blobs[s] = t; return json(201, { sha: s }); }
    if (rest === '/git/ref/heads/main') return json(200, { object: { sha: 'c' + commits } });
    if (/^\/git\/commits\/c\d+$/.test(rest)) return json(200, { tree: { sha: 't' + commits } });
    if (rest === '/git/trees' && meth === 'POST') { var id = 'n' + Object.keys(trees).length; trees[id] = JSON.parse(r.postData()).tree; return json(201, { sha: id }); }
    if (rest === '/git/commits' && meth === 'POST') { var d0 = JSON.parse(r.postData()); trees['c:' + (commits + 1)] = trees[d0.tree]; return json(201, { sha: 'c' + (commits + 1) }); }
    if (rest === '/git/refs/heads/main' && meth === 'PATCH') {
      commits++; (trees['c:' + commits] || []).forEach(function (e) { if (e.sha === null) delete files[e.path]; else files[e.path] = e.content != null ? e.content : blobs[e.sha]; });
      return json(200, {});
    }
    var c = rest.match(/^\/contents\/(.+)$/);
    if (c && meth === 'PUT') {
      var p = decodeURIComponent(c[1]), d = JSON.parse(r.postData());
      puts.push(p);
      if (inFlight || refuseNext) { refuseNext = false; refused++; return json(409, { message: 'test: another write on main' }); }   // as GitHub: two writes on one branch at once, one refused
      inFlight = true; await new Promise(function (ok) { setTimeout(ok, 300); }); inFlight = false;
      if (files[p] != null && d.sha !== gitSha(files[p])) return json(409, { message: 'test: sha does not match' });
      files[p] = Buffer.from(d.content, 'base64').toString('utf8');
      return json(200, { content: { sha: gitSha(files[p]) } });
    }
    if (c) {
      var p2 = decodeURIComponent(c[1]);
      if (files[p2] == null) return json(404, { message: 'Not Found' });
      return json(200, { sha: gitSha(files[p2]), content: Buffer.from(files[p2]).toString('base64') });
    }
    return json(404, { message: 'Not Found' });
  });
  var built = {};   // id -> the deleted date the build would list
  var inFlight = false, refused = 0, refuseNext = false;   // refuseNext: the next write refused once, as when another tab wrote first
  // part 5: four SBGN-ML twins (maps the build makes with no page of their own) as one group, as the external examples were
  var G5 = 'Built here', BUILT_HERE = ['test-acly-sbgn', 'test-aspirin-sbgn', 'test-carnitine-sbgn', 'test-enos-sbgn'];
  await page.route('**/index.json*', async function (route) {
    var res = await route.fetch(), all = JSON.parse(await res.text());
    all.forEach(function (m) { var k = BUILT_HERE.indexOf(m.id); if (k >= 0) { m.group = G5; m.order = 950 + k; } });   // part 5's group of maps made here with no page
    var list = SL.fromPages(all, files);   // the groups of the pages this script holds
    list.forEach(function (m) { m.deleted = built[m.id] || ''; if (/^maps\/.+\//.test(m.editPath || '')) m.pageless = true; });   // as build.py marks the maps it makes with no page   // the site's own deletions left out, so the test starts the same
    list.forEach(function (m) { var t = files['maps/' + m.id + '.md'], w = t && t.match(/^written: "(.*)"$/m); if (t != null) m.written = w ? w[1] : ''; });   // as build.py: the page's written: (the viewer waits for a build that new)
    route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(list) });
  });
  var ids = function () { return page.$$eval('#m2-list .m2-map:not(.m2-binned)', function (l) { return l.map(function (x) { return x.dataset.stem; }); }); };
  var binned = function () { return page.$$eval('#m2-list .m2-binned', function (l) { return l.map(function (x) { return x.dataset.stem; }); }); };
  var head = function () { return page.$eval('#m2-list .m2-bin', function (h) { return h.textContent + (h.classList.contains('m2-shut') ? ' shut' : ' open'); }).catch(function () { return ''; }); };
  var recs = function () { return page.evaluate(function () { return new Promise(function (res) { var q = indexedDB.open('atlas-edit-drafts'); q.onsuccess = function () { try { var g = q.result.transaction('mine').objectStore('mine').getAll(); g.onsuccess = function () { res(g.result); }; } catch (e) { res([]); } }; q.onerror = function () { res([]); }; }); }); };
  var list = async function () { if (!(await page.$('#m2-list .m2-map:visible'))) await page.click('.m2-ri[data-win="list"]'); await page.waitForSelector('#m2-list .m2-map', { state: 'visible', timeout: 30000 }); };
  var menu = async function (sel, item) {
    await list();
    await page.click(sel, { button: 'right' }); await settle(page, 300);
    await page.click('.m2-cx button:text-is("' + item + '")'); await settle(page, 2000);
  };
  // with a map of the reader's and a token the list has the tabs Website | GitHub, the reader's maps under GitHub: that
  // tab chosen where a check looks for them (the list follows the map shown, here a site map)
  var tab = async function (sp) { var t = await page.$('.m2-space-sw button[data-space="' + sp + '"][aria-pressed="false"]'); if (t) { await t.click(); await settle(page, 1000); } };
  var mineTab = function () { return tab('mine'); };
  var openBin = async function () { if (/shut/.test(await head())) { await page.click('#m2-list .m2-bin'); await settle(page, 300); } };
  var hash = function () { return shownId(page); };   // a map of this browser by its list id (its address is its ID)
  var load = async function (h) { await page.goto(await mapAddr.url(base + '#' + (h || 'test-glycolysis-graphml')), { waitUntil: 'load' }); await page.reload({ waitUntil: 'load' });   // the same address with its # alone is no reload
    await page.waitForSelector('.m2-ri[data-win="edit"]', { state: 'attached', timeout: 30000 }); await settle(page, 3000); };
  var title = function (id) { return page.$eval('#m2-list .m2-map[data-key~="' + id + '"] .m2-name', function (x) { return x.textContent; }).catch(function () { return null; }); };

  var mod = process.platform === 'darwin' ? 'Meta' : 'Control';
  var groups = function () { return page.$$eval('#m2-list .m2-group:not(.m2-bin)', function (l) { return l.map(function (x) { return x.dataset.group; }); }); };
  var menuItems = async function (sel) { await list(); await page.click(sel, { button: 'right' }); await settle(page, 300); var t = await page.$$eval('.m2-cx button', function (l) { return l.map(function (x) { return x.textContent; }); }); await page.keyboard.press('Escape'); await settle(page, 200); return t; };
  var binFile = function () { try { return JSON.parse(files['maps/deleted.json'] || '{}'); } catch (e) { return {}; } };
  await page.addInitScript(function () { localStorage.setItem('atlas-edit-token', 'test-token'); });

  // 1. nothing deleted: no Deleted
  await load(); await list();
  ok('1. nothing deleted: no Deleted heading, no line', (await head()) === '' && !(await page.$('#m2-list .m2-bin-line')), await head());

  // 2. a twin alone
  var T = 'test-glycolysis-sbgn', TK = await mapAddr.hash(page, T);   // maps/deleted.json keys a site map by its ID
  var t2 = await menuItems('#m2-list .m2-map[data-key~="' + T + '"]');
  ok('2. Delete map offered on an SBGN-ML twin', t2.indexOf('Delete map') >= 0, t2.join(', '));
  await menu('#m2-list .m2-map[data-key~="' + T + '"]', 'Delete map');
  var tint2 = await page.$eval('#m2-list .m2-bin', function (h) { return getComputedStyle(h).animationName; }).catch(function () { return 'none'; });
  ok('2. the first delete brings Deleted (1) in, closed, its heading not tinted', (await head()) === 'Deleted (1) shut' && tint2 === 'none', (await head()) + ' animation ' + tint2);
  ok('2. maps/deleted.json: the twin in Deleted', !!(binFile()[TK] && binFile()[TK].deleted && binFile()[TK].written), files['maps/deleted.json']);
  await openBin();
  ok('2. in Deleted, its GraphML map still listed', (await binned()).indexOf(T) >= 0 && (await ids()).indexOf('test-glycolysis-graphml') >= 0 && /glycolysis-graphml\.md/.test(Object.keys(files).join(' ')) && !/deleted:/.test(files['maps/test-glycolysis-graphml.md']));
  built[T] = binFile()[TK].deleted;
  await load(); await list(); await openBin();
  ok('2. the build listing it: still in Deleted', (await binned()).indexOf(T) >= 0);
  await menu('#m2-list .m2-binned[data-key~="' + T + '"]', 'Restore');
  ok('2. Restore: its line gone from maps/deleted.json, back in SBGN-ML', !binFile()[TK] && (await ids()).indexOf(T) >= 0, files['maps/deleted.json']);
  delete built[T];
  await menu('#m2-list .m2-map[data-key~="' + T + '"]', 'Delete map');
  await openBin();
  var c2 = commits;
  await menu('#m2-list .m2-binned[data-key~="' + T + '"]', 'Delete forever'); await settle(page, 1500);
  ok('2. Delete forever: one commit, maps/deleted.json says forever, its GraphML map kept', commits === c2 + 1 && binFile()[TK] && binFile()[TK].deleted === 'forever' && files['maps/test-glycolysis-graphml.md'] != null && (await binned()).indexOf(T) < 0, commits - c2 + ' ' + files['maps/deleted.json']);

  // 3. a site group
  files['maps/test-pdh-graphml.md'] = '---\ntitle: "PDH"\ntopic: "PDH"\ngroup: "GraphML"\norder: 2\n---\n';
  ['test-asthmamap-mast-cell-celldesigner', 'test-asthmamap-mast-cell-graphml'].forEach(function (id, i) { files['maps/' + id + '.md'] = '---\ntitle: "Mast cell"\ntopic: "Mast cell"\ngroup: "AsthmaMap"\norder: ' + (i + 11) + '\n---\n'; });   // after the GraphML group's pages, so each group stands in one piece
  await load(); await list();
  var t3 = await menuItems('#m2-list .m2-group[data-group="AsthmaMap"]');
  ok('3. Delete folder offered on a site group', t3.indexOf('Delete folder') >= 0, t3.join(', '));
  await menu('#m2-list .m2-group[data-group="AsthmaMap"]', 'Delete folder'); await settle(page, 3000);
  ok('3. both pages say deleted:', /deleted:/.test(files['maps/test-asthmamap-mast-cell-celldesigner.md']) && /deleted:/.test(files['maps/test-asthmamap-mast-cell-graphml.md']));
  // the GraphML map's SBGN-ML twin goes with it (part 6), so three
  ok('3. the group gone from the list, Deleted (3): its two maps and the GraphML map\'s twin', (await groups()).indexOf('AsthmaMap') < 0 && /^Deleted \(3\)/.test(await head()), (await groups()).join(', ') + ' | ' + await head());
  await openBin();
  await menu('#m2-list .m2-binned[data-key~="test-asthmamap-mast-cell-graphml"]', 'Restore');
  ok('3. Restore: back in AsthmaMap', (await groups()).indexOf('AsthmaMap') >= 0 && (await page.$('#m2-list .m2-map[data-key~="test-asthmamap-mast-cell-graphml"][data-group="AsthmaMap"]')) !== null, (await groups()).join(', '));
  await menu('#m2-list .m2-binned[data-key~="test-asthmamap-mast-cell-celldesigner"]', 'Restore');

  // 4. a group of the reader's
  await page.evaluate(function () { localStorage.setItem('atlas-mine-groups', JSON.stringify(['Mine'])); });
  await load(); await list();
  await menu('#m2-list .m2-empty[data-group="Mine"]', 'New SBGN-ML map'); await settle(page, 1500);
  await page.click('.m2-ri[data-win="list"]'); await settle(page, 800);
  var id4 = await page.$eval('#m2-list .m2-map[data-group="Mine"]', function (x) { return x.getAttribute('data-stem'); }).catch(function () { return null; });   // its list id (the address is its ID, a map in GitHub)
  ok('4. a map of the reader\'s in Mine', (await page.$('#m2-list .m2-map[data-key~="' + id4 + '"][data-group="Mine"]')) !== null);
  var t4 = await menuItems('#m2-list .m2-group[data-group="Mine"]');
  ok('4. Delete folder offered, no Remove group', t4.indexOf('Remove group') < 0 && t4.indexOf('Delete folder') >= 0, t4.join(', '));
  await menu('#m2-list .m2-group[data-group="Mine"]', 'Delete folder');
  ok('4. Mine gone, its map in Deleted', (await groups()).indexOf('Mine') < 0 && (await ids()).indexOf(id4) < 0 && /^Deleted \(1\)/.test(await head()), (await groups()).join(', ') + ' | ' + await head());
  await page.click('#m2-list .m2-map:not(.m2-binned) >> nth=0'); await settle(page, 500);
  await page.keyboard.press(mod + '+z'); await settle(page, 2500);
  await mineTab();
  ok('4. Cmd+Z: Mine back with its map', (await groups()).indexOf('Mine') >= 0 && (await page.$('#m2-list .m2-map[data-key~="' + id4 + '"][data-group="Mine"]')) !== null, (await groups()).join(', '));
  await menu('#m2-list .m2-group[data-group="Mine"]', 'Delete folder');
  await page.reload({ waitUntil: 'load' }); await settle(page, 4000); await list(); await openBin();
  ok('4. after a reload: Mine still gone, the map in Deleted', (await groups()).indexOf('Mine') < 0 && (await binned()).indexOf(id4) >= 0);
  await menu('#m2-list .m2-binned[data-key~="' + id4 + '"]', 'Restore');
  await mineTab();
  ok('4. Restore: Mine back with the map in it', (await groups()).indexOf('Mine') >= 0 && (await page.$('#m2-list .m2-map[data-key~="' + id4 + '"][data-group="Mine"]')) !== null, (await groups()).join(', '));

  // 5. a whole group of the build's own maps: one write, and one for its undo
  await tab('site');   // the site's maps (part 4 left the list on GitHub, the reader's map there)
  var G = G5, inG = await page.$$eval('#m2-list .m2-map[data-group="' + G + '"]', function (l) { return l.map(function (x) { return x.dataset.id; }); });   // maps/deleted.json keys a map by its key in the list
  var p0 = puts.length;
  await menu('#m2-list .m2-group[data-group="' + G + '"]', 'Delete folder'); await settle(page, 2000);
  var bf = binFile(), w5 = puts.slice(p0).filter(function (p) { return p === 'maps/deleted.json'; }).length;
  ok('5. Delete folder on ' + G + ' (' + inG.length + ' maps): one write, every map in maps/deleted.json, the group gone', inG.length > 3 && w5 === 1 && inG.every(function (id) { return bf[id] && bf[id].deleted; }) && (await groups()).indexOf(G) < 0, w5 + ' writes');
  p0 = puts.length;
  await page.click('#m2-list .m2-map:not(.m2-binned) >> nth=0'); await settle(page, 500);
  await page.keyboard.press(mod + '+z'); await settle(page, 3000);
  bf = binFile(); w5 = puts.slice(p0).filter(function (p) { return p === 'maps/deleted.json'; }).length;
  ok('5. Cmd+Z: one write, their lines gone, the group back', w5 === 1 && inG.every(function (id) { return !bf[id]; }) && (await groups()).indexOf(G) >= 0, w5 + ' writes');

  // 6. a GraphML map and its twin selected together: the twin goes with it (no line of its own)
  var GT = 'test-pdh-sbgn';
  await page.click('#m2-list .m2-map[data-key~="test-pdh-graphml"]'); await settle(page, 500);
  await page.click('#m2-list .m2-map[data-key~="' + GT + '"]', { modifiers: [mod] }); await settle(page, 300);
  await page.click('#m2-list .m2-map[data-key~="' + GT + '"]', { button: 'right' }); await settle(page, 300);
  await page.evaluate(function () { Array.prototype.filter.call(document.querySelectorAll('.m2-cx button'), function (x) { return /^Delete \d+ maps$/.test(x.textContent); })[0].click(); }); await settle(page, 2500);
  ok('6. the twin not written on its own, the GraphML map\'s page deleted', !binFile()[GT] && /deleted:/.test(files['maps/test-pdh-graphml.md'] || ''), files['maps/deleted.json']);
  await page.keyboard.press(mod + '+z'); await settle(page, 2500);

  // 7. a click on a group's heading opens or closes it (step 7), no heading lit, the map shown and its lit row kept;
  // a click with Shift does nothing; Cmd+Delete then deletes the map shown, never the folder,
  // Cmd+Z brings it back
  // the reader's map of part 4 let go, so the list has no tabs and Deleted is in sight with the site's maps
  await tab('mine'); await menu('#m2-list .m2-map[data-key~="' + id4 + '"]', 'Delete map'); await openBin();
  await menu('#m2-list .m2-binned[data-key~="' + id4 + '"]', 'Delete forever');
  var AM = ['test-asthmamap-mast-cell-celldesigner', 'test-asthmamap-mast-cell-graphml'], AH = '#m2-list .m2-group[data-group="AsthmaMap"]';
  await load(); await list();
  await page.click('#m2-list .m2-map[data-group="GraphML"]:not(.m2-on) >> nth=0'); await settle(page, 2500);   // not the map shown: a click on its lit row opens its name field
  var lit = function () { return page.$eval(AH, function (h) { return h.classList.contains('m2-on') + ' ' + h.classList.contains('m2-shut'); }).catch(function () { return 'none'; }); };
  var shownLit = function () { return page.$$eval('#m2-list .m2-map.m2-on', function (l) { return l.map(function (x) { return x.dataset.stem; }).join(','); }); };
  var anyHead = function () { return page.$$eval('#m2-list .m2-group.m2-on', function (l) { return l.length; }); };
  var was7 = await lit(), s7 = await shownLit(), h7 = await page.evaluate(function () { return location.hash; });
  await page.click(AH); await settle(page, 600);
  ok('7. a click on the heading: opened or closed, nothing lit', (await lit()) === 'false ' + !/true$/.test(was7) && /^false/.test(was7) && !(await anyHead()), was7 + ' -> ' + await lit());
  var was7b = await lit();
  ok('7. the map shown kept, its row lit', s7 && s7.indexOf(',') < 0 && (await shownLit()) === s7 && (await page.evaluate(function () { return location.hash; })) === h7, s7 + ' -> ' + await shownLit());
  await page.waitForTimeout(3200);   // time must pass: apart from the click before: a second click within 3 s renames (atlas-app.html rowClick)
  await page.click(AH, { modifiers: ['Shift'] }); await settle(page, 300);
  ok('7. Shift with a click: nothing opened or closed, nothing lit but the map shown', (await lit()) === was7b && !(await anyHead()) && (await shownLit()) === s7, await lit() + ' ' + await shownLit());
  var arrowCentred = await page.$eval(AH, function (h) { var r = h.getBoundingClientRect(), g = h.querySelector('.m2-gx').getBoundingClientRect(); return Math.abs((r.top + r.bottom) / 2 - (g.top + g.bottom) / 2); });
  ok('7. the arrow in the heading\'s middle', arrowCentred < 0.5, arrowCentred.toFixed(2) + 'px off');
  await page.keyboard.press(mod + '+Delete'); await settle(page, 2500);
  ok('7. ' + mod + '+Delete after it: the map shown deleted, the folder kept', (await groups()).indexOf('AsthmaMap') >= 0 && AM.every(function (id) { return !/deleted:/.test(files['maps/' + id + '.md'] || ''); }) && /deleted:/.test(files['maps/' + s7 + '.md'] || ''), (await groups()).join(', ') + ' | ' + s7);
  await page.keyboard.press(mod + '+z'); await settle(page, 2500);
  ok('7. ' + mod + '+Z: the map back', !/deleted:/.test(files['maps/' + s7 + '.md'] || ''), s7);

  ok('no page errors', !errs.length, errs.join(' | '));
  console.log(bad ? bad + ' WRONG' : 'all ok');
  await b.close();
  process.exit(bad ? 1 : 0);
})();
