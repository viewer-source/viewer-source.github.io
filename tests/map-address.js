// A map's address is its ID alone, the same for maps in GitHub as on the website, and for folders (book/map-identity.md,
// Decided: B, an ID for every map; The address is the ID alone, 20 December 2026). GitHub played by this script, as
// tests/places-github.js (its frame copied), places.tsv with folder IDs, Private one's page with map-id.
//   1. Private one opened from the list: the address #<its ID>, the line under the title ID <its ID>.
//   2. Renamed (Rename map): the address the same; its page's map-id unchanged.
//   3. Moved into Other (Cut, Paste): the address the same.
//   4. Its old address, the file name (#priv-one), is not read: Private one not opened, the line under the title naming the address.
//   5. Opened afresh by #<its ID> after a reload: Private one, the GitHub tab.
//   6. Make a copy: the new page in GitHub has a map-id of its own (six characters, not Private one's, no folder's);
//      the copy opened: #<the copy's ID>, ID <the copy's ID> under its title.
//   7. Copy link on the folder Other: #<its folder ID> alone; opened, Other's first map shown.
//   8. Move to website: the page keeps the same map-id, no version; the address still #<its ID>.
//   9. Settings has no Address choice.
//   No script error.
//   node tests/map-address.js [base address] [--local]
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
  var b = await chromium.launch(), errs = [], bad = 0, MID = 'p1qrst';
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
  files['maps/priv-one.graphml'] = gml; files['maps/priv-one.md'] = pg('Private one', 'Private work', 1).replace(/\n---\n$/, '\nmap-id: "' + MID + '"\n---\n');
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

  var MID0 = MID, cur = function () { return page.evaluate(function () { return location.hash.slice(1); }); };
  var idLine = function () { return page.$eval('#m2-mapid', function (p) { return p.hidden ? '' : p.textContent; }).catch(function () { return ''; }); };
  var pageId = function (id) { var g = /^map-id:\s*"?([0-9a-z]+)"?\s*$/m.exec(files['maps/' + id + '.md'] || ''); return g ? g[1] : null; };
  var mapsIds = function () { return Object.keys(files).filter(function (p) { return /^maps\/.+\.md$/.test(p); }).map(function (p) { return p.slice(5, -3); }); };
  // 1.
  await page.click(M('priv-two')); await wait(1500);
  await page.click(M('priv-one')); await wait(2000);
  ok('1. #<its ID>', (await cur()) === MID, await cur());
  ok('1. ID <its ID> under the title', (await idLine()).indexOf('ID ' + MID) === 0, await idLine());
  // 2.
  ok('2. Rename map', await menu(M('priv-one'), ['Rename map']));
  await page.keyboard.press((process.platform === 'darwin' ? 'Meta' : 'Control') + '+a'); await page.keyboard.type('Renamed one'); await page.keyboard.press('Enter'); await settle();
  ok('2. renamed in its page', /topic: "Renamed one"/.test(files['maps/priv-one.md'] || ''), files['maps/priv-one.md']);
  ok('2. the address the same', (await cur()) === MID, await cur());
  ok('2. its map-id unchanged', pageId('priv-one') === MID, files['maps/priv-one.md']);
  // 3.
  ok('3. Cut and Paste into Other', await clip.cutPaste(page, M('priv-one'), 'Other')); await settle();
  ok('3. moved (places.tsv)', (row('map', 'priv-one') || {}).folder === F.ot, files['places.tsv']);
  ok('3. the address the same', (await cur()) === MID, await cur());
  // 4.
  await page.click(M('priv-two')); await wait(1500);
  await page.evaluate(function () { location.hash = 'priv-one'; }); await wait(2500);
  var on4 = await page.$eval('#m2-list .m2-map.m2-on', function (x) { return x.getAttribute('data-stem'); }).catch(function () { return null; });
  ok('4. #priv-one does not open Private one', on4 !== 'priv-one', on4);
  var said4 = await page.$eval('#m2-mapid', function (x) { return x.hidden ? '' : x.textContent; }).catch(function () { return ''; });
  ok('4. "No map named priv-one." under the title', said4 === 'No map named priv-one.', said4);
  // 5.
  await page.evaluate(function () { location.hash = ''; }); await page.reload({ waitUntil: 'load' });
  await page.goto(base + '#' + MID, { waitUntil: 'load' }); await page.waitForSelector('#m2-list .m2-map', { state: 'attached', timeout: 30000 }); await wait(6000);
  var on5 = await page.$eval('#m2-list .m2-map.m2-on', function (x) { return x.getAttribute('data-stem'); }).catch(function () { return null; });
  ok('5. #<its ID> afresh: Private one', on5 === 'priv-one' && (await page.$eval('#m2-title', function (t) { return t.textContent; })) === 'Renamed one', on5);
  ok('5. the GitHub tab', !!(await page.$('.m2-space-sw button[data-space="mine"][aria-pressed="true"]')));
  // 6.
  var had = mapsIds();
  ok('6. Make a copy', await menu(M('priv-one'), ['Make a copy']));
  await wait(5000);
  var nw = mapsIds().filter(function (x) { return had.indexOf(x) < 0; })[0], cid = nw && pageId(nw), fids = rows().rows.filter(function (r) { return r.kind === 'folder'; }).map(function (r) { return r.id; });
  ok('6. its page has a map-id of its own', !!cid && /^[a-hjkmnp-tv-z][0-9a-hjkmnp-tv-z]{7}$/.test(cid) && cid !== MID && fids.indexOf(cid) < 0, nw + ': ' + files['maps/' + nw + '.md']);
  ok('6. the copy shown at #<its ID>', (await cur()) === cid, (await cur()) + ' / ' + cid);
  ok('6. ID <its ID> under its title', (await idLine()).indexOf('ID ' + cid) === 0, await idLine());
  // 7.
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write'], { origin: new URL(base).origin });
  ok('7. Copy link on Other', await menu(G('Other'), ['Copy link'])); await wait(500);
  var link = await page.evaluate(function () { return navigator.clipboard.readText(); }).catch(function () { return ''; });
  ok('7. #<its folder ID> alone', new RegExp('#' + F.ot + '$').test(link), link);
  await page.keyboard.press('Escape');
  await page.click(M('priv-two')); await wait(1500);
  await page.evaluate(function (h) { location.hash = h; }, F.ot); await wait(3000);
  var on7 = await cur();
  ok('7. opened: a map of Other shown at its address', on7 === MID || on7 === cid, on7);
  // 8.
  await page.click(M('priv-one')).catch(function () {}); await wait(1500);
  ok('8. Move to website', await menu(M('priv-one'), ['Move to website'])); await wait(5000);
  ok('8. on the website, the same map-id, no version', pageId('priv-one') === MID && /^published: "live"$/m.test(files['maps/priv-one.md'] || '') && !/map-id-version/.test(files['maps/priv-one.md'] || ''), files['maps/priv-one.md']);
  ok('8. the address still #<its ID>', (await cur()) === MID, await cur());
  // 9.
  if (!local) ok('9. no Address in Settings', !(await page.$('#m2-set-addr')));   // its line is drawn by the site's build (Liquid): checked live only
  ok('no script error', !errs.length, errs.join(' | '));
  console.log(bad ? bad + ' WRONG' : 'all ok');
  await b.close(); process.exit(bad ? 1 : 0);
})().catch(function (e) { console.error(e); process.exit(1); });
