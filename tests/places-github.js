// The GitHub tab's list changes written to places.tsv (book/map-places.md; map list chain, piece 2c part 2): each change
// an action on the file's rows (own.js placesDo, places.js apply), sent through the outbox, beside the older records the
// list still reads until the tab switches over. GitHub played by this script (as tests/github-groups.js), places.tsv
// written by places.js from the maps' pages.
//   1. Private three cut and pasted into Private work: its github row in Private work's folder, first there.
//   2. New folder, named Fresh: a folder row of a new six-character ID, at the top level's end.
//   3. Rename folder Fresh to Renamed: the same ID, its name Renamed.
//   4. Delete map on Private one: its row dated; Cmd+Z: the date cleared.
//   5. Make a copy of Private two: a new row in Private work, right after Private two.
//   6. Box/Moved moved out of Box (Move out of this folder): its row at the top, the same ID; Cmd+Z: back in Box.
//   7. Delete folder on the empty Renamed: its row dropped; Cmd+Z: back with its ID.
//   8. Every write a file places.js reads with no problem.
//   9. The list read from the file (piece 2c part 3): Private three drawn first in Private work, its page untouched
//      (still Other); after a reload the same, and the empty folder Box/Moved's parent Box drawn.
//  10. Delete folder on Box (Moved and Private four inside): one write of places.tsv for the step; Cmd+Z: one more.
//  11. A folder dragged among the top level (Other before Private work): its row's position; the headings in the file's order.
//  12. Copy link on Private work: #<its ID> alone (book Map identity, The address is the ID alone).
//  13. Private work renamed Work renamed, the link opened: one of its maps shown at the map's own address, its heading open.
//  14. Box/Moved moved out of Box, its link (#<its ID>): Private four shown.
//  15. An old path link (#folder=Moved) is not read (book Map identity, The address is the ID alone): said under the title.
//   No script error.
//   node tests/places-github.js [base address] [--local]
require('./lib/side-left.js');
var { chromium } = require('playwright'), crypto = require('crypto'), path = require('path'), cp = require('child_process'), clip = require('./lib/clip.js');
var idle = require('./lib/settle.js');   // waits for the page's pending work, the fixed time its limit
var base = process.argv[2] && process.argv[2][0] !== '-' ? process.argv[2] : 'https://viewer-source.github.io/';
var local = process.argv.indexOf('--local') > 0, here = path.join(__dirname, '..');
var gitSha = function (t) { var b = Buffer.from(t, 'utf8'); return crypto.createHash('sha1').update(Buffer.concat([Buffer.from('blob ' + b.length + '\0'), b])).digest('hex'); };
function viewerHunks() {   // the page's changes not yet released, applied to the live page (as tests/delete-group.js)
  var d = cp.execFileSync('git', ['diff', '-U2', process.env.REV || 'HEAD', '--', '_includes/atlas-app.html'], { cwd: here, maxBuffer: 1 << 26 }).toString();
  return d.split(/\n(?=@@ )/).slice(1).map(function (h) {
    var o = [], n = [];
    h.split('\n').slice(1).forEach(function (l) { if (l[0] === ' ') { o.push(l.slice(1)); n.push(l.slice(1)); } else if (l[0] === '-') o.push(l.slice(1)); else if (l[0] === '+') n.push(l.slice(1)); });
    return [o.join('\n'), n.join('\n')];
  });
}
(async function () {
  var b = await chromium.launch(), errs = [], bad = 0;
  var ok = function (what, v, more) { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + what + (more && !v ? '  ' + more : '')); };
  var files = {}, trees = {}, n = 0;
  var ed = local ? require('./editor-now.js')(here) : null, hunks = local ? viewerHunks() : [];
  var mk = async function (sw) {   // sw: the site's worker on (the list's Keep for offline needs it)
    var ctx = await b.newContext(Object.assign({ viewport: { width: 1400, height: 900 } }, sw ? {} : { serviceWorkers: 'block' })), page = await ctx.newPage();
    if (sw) await ctx.addInitScript(function () { try { localStorage.setItem('atlas-sw-test', '1'); } catch (e) {} });
    page.on('pageerror', function (e) { errs.push(e.message); });
    page.on('dialog', function (d) { d.accept().catch(function () {}); });
    await page.route('https://api.github.com/**', async function (route) {
      var r = route.request(), u = new URL(r.url()), m = u.pathname.match(/^\/repos\/([^/]+\/[^/]+)(\/.*)?$/), meth = r.method();
      var json = function (s, x) { return route.fulfill({ status: s, contentType: 'application/json', body: JSON.stringify(x) }); };
      if (!m) return json(404, {});
      var site = /\.github\.io$/.test(m[1]), rest = m[2] || '';
      if (/dispatches$/.test(rest)) return route.fulfill({ status: 204, body: '' });
      if (site) return /runs$/.test(rest) ? json(200, { workflow_runs: [] }) : rest === '' ? json(200, { permissions: { push: true } }) : json(404, { message: 'Not Found' });
      if (u.searchParams.get('ref') === 'click-data') return json(404, { message: 'No commit found for the ref click-data' });
      if (rest === '') return json(200, { permissions: { push: true } });
      if (rest === '/contents/maps') return json(200, Object.keys(files).filter(function (p) { return /^maps\/[^/]+$/.test(p); }).map(function (p) { return { name: p.slice(5), path: p, type: 'file', sha: gitSha(files[p]) }; }));
      if (rest === '/git/ref/heads/main') return json(200, { object: { sha: 'c' + n } });
      if (/^\/git\/commits\/\w+$/.test(rest)) return json(200, { tree: { sha: 't' + n } });
      if (rest === '/git/blobs' && meth === 'POST') { var bt = Buffer.from(JSON.parse(r.postData()).content, 'base64').toString('utf8'), bs = gitSha(bt); trees['b:' + bs] = bt; return json(201, { sha: bs }); }
      if (rest === '/git/trees' && meth === 'POST') { var id = 'n' + Object.keys(trees).length; trees[id] = JSON.parse(r.postData()).tree; return json(201, { sha: id }); }
      if (rest === '/git/commits' && meth === 'POST') { trees['c:' + (n + 1)] = trees[JSON.parse(r.postData()).tree]; return json(201, { sha: 'c' + (n + 1) }); }
      if (rest === '/git/refs/heads/main' && meth === 'PATCH') { n++; (trees['c:' + n] || []).forEach(function (e) { if (e.sha === null) delete files[e.path]; else files[e.path] = e.content != null ? e.content : trees['b:' + e.sha]; }); return json(200, {}); }
      var cf = rest.match(/^\/contents\/(.+)$/);
      if (cf && meth === 'PUT') { var p = decodeURIComponent(cf[1]), d = JSON.parse(r.postData()); if (files[p] != null && d.sha !== gitSha(files[p])) return json(409, { message: 'sha does not match' }); files[p] = Buffer.from(d.content, 'base64').toString('utf8'); return json(200, { content: { sha: gitSha(files[p]) } }); }
      if (cf && meth === 'DELETE') { var pd = decodeURIComponent(cf[1]); delete files[pd]; return json(200, {}); }
      if (cf) {
        var p2 = decodeURIComponent(cf[1].split('?')[0]); if (files[p2] == null) return json(404, { message: 'Not Found' });
        if (/raw/.test(r.headers().accept || '')) return route.fulfill({ status: 200, contentType: 'text/plain', body: files[p2] });
        return json(200, { sha: gitSha(files[p2]), content: Buffer.from(files[p2]).toString('base64') });
      }
      return json(404, { message: 'Not Found' });
    });
    await page.route(new URL(base).origin + '/**', async function (route) {   // the page as a site of private maps (no publish: all)
      if (route.request().resourceType() !== 'document') return route.continue();
      var res = await route.fetch(), t = await res.text(), miss = 0;
      hunks.forEach(function (h) { if (t.indexOf(h[0]) < 0) miss++; else t = t.replace(h[0], function () { return h[1]; }); });
      if (miss) console.log('WRONG the viewer\'s changes did not apply to the page (' + miss + ' of ' + hunks.length + ')');
      t = t.replace(/(var PUBLISH_ALL = !!CLOSED \|\| ONE_REPO \|\| )(null|"[^"]*")( === 'all')/, function (x, a, v, c) { return a + 'null' + c; });
      return route.fulfill({ response: res, body: t, headers: Object.assign({}, res.headers(), { 'content-type': 'text/html; charset=utf-8' }) });
    });
    if (ed) await page.route('**/editor/editor.js*', function (r) { r.fulfill({ status: 200, contentType: 'application/javascript', body: ed }); });
    await page.goto(base, { waitUntil: 'load' });
    await page.evaluate(function () { localStorage.setItem('atlas-edit-token', 'test-token'); localStorage.setItem('atlas-space', 'mine'); });
    await page.reload({ waitUntil: 'load' });
    await page.waitForSelector('.m2-ri[data-win="edit"]', { state: 'attached', timeout: 30000 }); await idle(page, 5000);
    if (!(await page.$('#m2-list .m2-map:visible'))) await page.click('.m2-ri[data-win="list"]');
    await page.waitForSelector('#m2-list .m2-map', { state: 'visible', timeout: 30000 });
    await page.click('.m2-space-sw button[data-space="mine"]'); await idle(page, 2000);   // the list follows the map shown (a site map): the GitHub tab chosen
    return page;
  };
  var tp = await b.newPage();
  await tp.goto(base, { waitUntil: 'load' });
  var gml = await tp.evaluate(function (u) { return fetch(u).then(function (r) { return r.text(); }); }, new URL('/downloads/test-acly-graphml.graphml', base).href);
  await tp.close();
  var pg = function (t, g, o) { return '---\ntitle: ' + JSON.stringify(t) + '\ntopic: ' + JSON.stringify(t) + '\ngroup: ' + JSON.stringify(g) + '\norder: ' + o + '\n---\n'; };
  files['maps/priv-one.graphml'] = gml; files['maps/priv-one.md'] = pg('Private one', 'Private work', 1);
  files['maps/priv-two.graphml'] = gml; files['maps/priv-two.md'] = pg('Private two', 'Private work', 2);
  files['maps/priv-three.graphml'] = gml; files['maps/priv-three.md'] = pg('Private three', 'Other', 3);
  files['maps/priv-four.graphml'] = gml; files['maps/priv-four.md'] = pg('Private four', 'Box/Moved', 4);
  files['maps/groups.json'] = JSON.stringify({ groups: ['Box', 'Box/Moved'] }, null, 1) + '\n';
  var P = require('../places.js'), F = { pw: 'pw0000', ot: 'zt0000', bx: 'bx0000', bm: 'bm0000' };
  files['places.tsv'] = P.write([
    { kind: 'folder', id: F.pw, space: 'github', folder: '', position: 1, name: 'Private work' },
    { kind: 'folder', id: F.ot, space: 'github', folder: '', position: 2, name: 'Other' },
    { kind: 'folder', id: F.bx, space: 'github', folder: '', position: 3, name: 'Box' },
    { kind: 'folder', id: F.bm, space: 'github', folder: F.bx, position: 1, name: 'Moved' },
    { kind: 'map', id: 'priv-one', space: 'github', folder: F.pw, position: 1, name: 'Private one' },
    { kind: 'map', id: 'priv-two', space: 'github', folder: F.pw, position: 2, name: 'Private two' },
    { kind: 'map', id: 'priv-three', space: 'github', folder: F.ot, position: 1, name: 'Private three' },
    { kind: 'map', id: 'priv-four', space: 'github', folder: F.bm, position: 1, name: 'Private four' }]);
  var rows = function () { var g = P.parse(files['places.tsv'] || ''); return g; };
  var row = function (kind, id) { return rows().rows.filter(function (r) { return r.kind === kind && r.id === id && r.space === 'github'; })[0] || null; };
  var folderNamed = function (nm) { return rows().rows.filter(function (r) { return r.kind === 'folder' && r.name === nm && r.space === 'github'; })[0] || null; };
  var inOrder = function (f) { return rows().rows.filter(function (r) { return r.kind === 'map' && r.space === 'github' && (r.folder || '') === f && !r.deleted; }).sort(function (a, b) { return a.position - b.position; }).map(function (r) { return r.id; }); };
  var sound = 0, writes = 0, lastText = files['places.tsv'];
  var watch = function () { if (files['places.tsv'] !== lastText) { lastText = files['places.tsv']; writes++; if (rows().problems.length) sound++; } };
  var kept = function () { try { return JSON.parse(files['maps/groups.json'] || 'null'); } catch (e) { return 'bad'; } };
  var keptNames = function () { var k = kept(); return k && k.groups ? k.groups.map(function (g) { return g.name || g; }) : []; };
  var groupOf = function (id) { var g = /^group:\s*(.*)$/m.exec(files['maps/' + id + '.md'] || ''); return g ? g[1].replace(/^"|"$/g, '') : null; };

  var page = await mk();
  setInterval(watch, 100);
  var wait = function (t) { return idle(page, t || 800); };
  var G = function (p) { return '#m2-list .m2-group[data-group="' + p + '"]'; };
  var heads = function () { return page.$$eval('#m2-list .m2-group[data-group]', function (l) { return l.map(function (x) { return x.getAttribute('data-group'); }); }); };
  var emptyIn = function (g) { return page.$$eval('#m2-list .m2-empty', function (l, g) { return l.some(function (x) { var p = x.previousElementSibling; return p && p.getAttribute('data-group') === g; }); }, g); };
  var move = function (sel, g) { return clip.cutPaste(page, sel, g); };   // Cut, then Paste on group g's heading (tests/lib/clip.js), in place of the Move to submenu
  var menu = async function (sel, names) {
    await page.click(sel, { button: 'right' }); await wait(300);
    for (var i = 0; i < names.length; i++) {
      var hit = await page.evaluateHandle(function (a) {
        var bs = document.querySelectorAll('.m2-cx'), box = a.i === 0 ? bs[0] : bs[bs.length - 1];
        return Array.prototype.filter.call(box.querySelectorAll('button'), function (x) { return x.firstChild && x.firstChild.textContent.trim() === a.n; })[0] || null;
      }, { n: names[i], i: i });
      var el = hit.asElement();
      if (!el) { await page.keyboard.press('Escape'); return false; }
      var arrow = i < names.length - 1 && await el.$('.m2-cx-arrow');
      await (arrow || el).click(); await wait(400);
    }
    await wait(2500); return true;
  };
  var M = function (id) { return '#m2-list .m2-map[data-key~="' + id + '"]'; }, G0 = '#m2-list .m2-group:not(.m2-link-group) >> nth=0';   // New folder: on a heading
  var undo = async function () { await page.keyboard.press((process.platform === 'darwin' ? 'Meta' : 'Control') + '+z'); await wait(3500); };
  var settle = function () { return wait(2500); };

  // 1.
  ok('1. Cut and Paste of Private three into Private work', await move(M('priv-three'), 'Private work')); await settle();
  ok('1. its row in Private work', (row('map', 'priv-three') || {}).folder === F.pw, files['places.tsv']);
  ok('1. first there', inOrder(F.pw)[0] === 'priv-three', inOrder(F.pw).join());
  // 2.
  ok('2. New folder', await menu(G0, ['New folder']));
  await page.keyboard.type('Fresh'); await page.keyboard.press('Enter'); await settle();
  var fr = folderNamed('Fresh');
  ok('2. a folder row Fresh, eight characters, a letter first, at the top', !!fr && /^[a-z][0-9a-z]{7}$/.test(fr.id) && !fr.folder, files['places.tsv']);
  ok('2. at the top level\'s end', !!fr && rows().rows.filter(function (r) { return r.kind === 'folder' && !r.folder && r.space === 'github'; }).every(function (r) { return r.position <= fr.position; }));
  // 3.
  ok('3. Rename folder', await menu(G('Fresh'), ['Rename folder']));
  await page.keyboard.press((process.platform === 'darwin' ? 'Meta' : 'Control') + '+a'); await page.keyboard.type('Renamed'); await page.keyboard.press('Enter'); await settle();
  ok('3. the same ID, named Renamed', !!fr && (row('folder', fr.id) || {}).name === 'Renamed', files['places.tsv']);
  // 4.
  ok('4. Delete map on Private one', await menu(M('priv-one'), ['Delete map'])); await settle();
  ok('4. its row dated', /^\d{4}-\d\d-\d\d$/.test((row('map', 'priv-one') || {}).deleted || ''), files['places.tsv']);
  await page.click(M('priv-three')).catch(function () {}); await wait(300);
  await undo();
  ok('4. undo: the date cleared', !!row('map', 'priv-one') && !row('map', 'priv-one').deleted, files['places.tsv']);
  // 5.
  var before = rows().rows.length;
  ok('5. Make a copy of Private two', await menu(M('priv-two'), ['Make a copy'])); await wait(4000);
  var ord = inOrder(F.pw), k = ord.indexOf('priv-two');
  ok('5. a new row right after Private two', rows().rows.length === before + 1 && k >= 0 && ord[k + 1] && ['priv-one', 'priv-two', 'priv-three'].indexOf(ord[k + 1]) < 0, ord.join());
  // 6.
  ok('6. Move out of this folder on Box/Moved', await menu(G('Box/Moved'), ['Move out of this folder'])); await settle();
  ok('6. its row at the top, the same ID', (row('folder', F.bm) || {}).folder === '', files['places.tsv']);
  ok('6. its map still in it', (row('map', 'priv-four') || {}).folder === F.bm);
  await undo();
  ok('6. undo: back in Box', (row('folder', F.bm) || {}).folder === F.bx, files['places.tsv']);
  // 7.
  ok('7. Delete folder on Renamed', await menu(G('Renamed'), ['Delete folder'])); await settle();
  ok('7. its row dropped', !!fr && !row('folder', fr.id), files['places.tsv']);
  await undo();
  ok('7. undo: back with its ID', !!fr && (row('folder', fr.id) || {}).name === 'Renamed', files['places.tsv']);
  // 9.
  var listed = function () { return page.$$eval('#m2-list .m2-map[data-stem]', function (l) { return l.map(function (x) { return [x.getAttribute('data-stem'), x.getAttribute('data-group') || '']; }); }); };
  var inList = function (g) { return listed().then(function (l) { return l.filter(function (x) { return x[1] === g; }).map(function (x) { return x[0]; }); }); };
  var pw = await inList('Private work');
  ok('9. Private three drawn first in Private work', pw[0] === 'priv-three', pw.join());
  ok('9. its page untouched', groupOf('priv-three') === 'Other', groupOf('priv-three'));
  await page.reload({ waitUntil: 'load' }); await page.waitForSelector('#m2-list .m2-map', { state: 'visible', timeout: 30000 }); await wait(4000);
  if (!(await page.$('.m2-space-sw button[data-space="mine"][aria-pressed="true"]'))) { await page.click('.m2-space-sw button[data-space="mine"]'); await wait(2000); }
  pw = await inList('Private work');
  ok('9. after a reload: the same', pw[0] === 'priv-three' && pw.indexOf('priv-one') > 0, pw.join());
  ok('9. Box and Box/Moved drawn', (await heads()).indexOf('Box') >= 0 && (await heads()).indexOf('Box/Moved') >= 0, (await heads()).join());
  // 10.
  watch(); var w0 = writes;
  ok('10. Delete folder on Box', await menu(G('Box'), ['Delete folder'])); await wait(5000); watch();
  ok('10. one write for the step', writes - w0 === 1, (writes - w0) + ' writes');
  ok('10. Box dated or dropped, Private four dated', (!row('folder', F.bx) || !!row('folder', F.bx).deleted) && !!(row('map', 'priv-four') || {}).deleted, files['places.tsv']);
  w0 = writes; await undo(); await wait(2000); watch();
  ok('10. undo: one write, all back', writes - w0 === 1 && !!row('folder', F.bx) && !row('folder', F.bx).deleted && !(row('map', 'priv-four') || {}).deleted, (writes - w0) + ' writes; ' + files['places.tsv']);
  // 11.
  var hb = await page.$(G('Other')), ha = await page.$(G('Private work'));
  if (hb && ha) {
    var bb = await hb.boundingBox(), ab = await ha.boundingBox();
    await page.mouse.move(bb.x + 40, bb.y + bb.height / 2); await page.mouse.down();
    await page.mouse.move(bb.x + 40, ab.y + 4, { steps: 12 }); await page.mouse.move(ab.x + 40, ab.y + 2, { steps: 4 }); await page.mouse.up(); await settle();
  }
  ok('11. Other before Private work in the file', (row('folder', F.ot) || {}).position < (row('folder', F.pw) || {}).position, files['places.tsv']);
  var hs = await heads();
  ok('11. the headings in that order', hs.indexOf('Other') >= 0 && hs.indexOf('Other') < hs.indexOf('Private work'), hs.join());
  // 12.
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write'], { origin: new URL(base).origin });
  ok('12. Copy link on Private work', await menu(G('Private work'), ['Copy link'])); await wait(500);
  var link = await page.evaluate(function () { return navigator.clipboard.readText(); }).catch(function () { return ''; });
  ok('12. #<its ID> alone', /#pw0000$/.test(link), link);
  var shown = async function () { var h = await page.evaluate(function () { return location.hash.slice(1); }); var g = await page.$eval('#m2-list .m2-map[data-key~="' + h + '"]', function (x) { return x.getAttribute('data-group') || ''; }).catch(function () { return null; }); return [h, g]; };
  var openLink = async function (h) { await page.keyboard.press('Escape'); await page.evaluate(function (h) { location.hash = h; }, h); await wait(2500); return shown(); };
  // 13.
  ok('13. Rename folder', await menu(G('Private work'), ['Rename folder']));
  await page.keyboard.press((process.platform === 'darwin' ? 'Meta' : 'Control') + '+a'); await page.keyboard.type('Work renamed'); await page.keyboard.press('Enter'); await settle();
  var sh = await openLink('pw0000');
  ok('13. its map shown at its own address, in Work renamed', /^priv-/.test(sh[0]) && sh[1] === 'Work renamed', sh.join(' | '));
  // 14.
  await openLink('bm0000');   // Box opened (the link to Work renamed closed the others)
  ok('14. Move out of this folder on Box/Moved', await menu(G('Box/Moved'), ['Move out of this folder'])); await settle();
  sh = await openLink('bm0000');
  ok('14. Private four shown, in Moved', sh[0] === 'priv-four' && sh[1] === 'Moved', sh.join(' | '));
  // 15.
  sh = await openLink('folder=Moved');
  var said15 = await page.$eval('#m2-mapid', function (x) { return x.hidden ? '' : x.textContent; }).catch(function () { return ''; });
  ok('15. an old path link not read, said', said15 === 'No map named folder=Moved.', said15 + ' | ' + sh.join(' | '));
  // 8.
  watch();
  ok('8. every write read with no problem (' + writes + ' writes)', writes > 0 && sound === 0, rows().problems.join('; '));
  ok('no script error', !errs.length, errs.join(' | '));
  console.log(bad ? bad + ' WRONG' : 'all ok');
  await b.close(); process.exit(bad ? 1 : 0);
})().catch(function (e) { console.error(e); process.exit(1); });
