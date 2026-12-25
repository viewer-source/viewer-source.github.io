// Groups on the GitHub tab that stay when emptied (own.js keptGroups, maps/groups.json in the data repository): a group of the
// owner's maps exists through its maps' group: lines, and also through the data repository's maps/groups.json, so the last
// map moved out or deleted leaves its heading with No maps yet. GitHub played by this script (as tests/private-maps.js:
// the data repository in memory, the page served as a site of private maps).
//   1. The only map of Other moved by Cut and Paste into Private work: Other stays, No maps yet; groups.json names Other.
//   2. The last map of Private work deleted: Private work stays, empty.
//   3. Undo of the delete: the map back in Private work.
//   4. New folder on the GitHub tab, named Fresh: groups.json names it at once.
//   5. A map moved into Fresh: its page says group: Fresh (the group is the data repository's, not this browser's).
//   6. Reload in a fresh browser (no localStorage): Other, Fresh and the emptied Private work shown, read from groups.json.
//   7. Rename folder Other to Renamed: groups.json follows.
//   7b. New folder, then Esc: nothing written, the groups as before.
//   8. Delete folder on the empty Renamed: gone from the list and from groups.json; undo brings it back.
//   8b. A group moved to where an empty kept group of its name sits (the owner's case: SBGN samples - Figure to SBGN,
//      dragged to the top level, where groups.json still named an empty one, not drawn in the Website tab): it goes there,
//      its map's page says the new path, groups.json names the path once and the old path no more.
//   9. The Website tab shows none of these groups.
//  10. With the site's worker on: a GitHub-tab map's right-click has no Keep for offline (its file and drawing are kept in
//      this browser by the private maps' read; the item did nothing).
//   No script error.
//   node tests/github-groups.js [base address] [--local]
require('./lib/side-left.js');
var { chromium } = require('playwright'), crypto = require('crypto'), path = require('path'), cp = require('child_process'), clip = require('./lib/clip.js');
var settle = require('./lib/settle.js');   // waits for the page's pending work, the fixed time its limit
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
    await page.waitForSelector('.m2-ri[data-win="edit"]', { state: 'attached', timeout: 30000 }); await settle(page, 5000);
    if (!(await page.$('#m2-list .m2-map:visible'))) await page.click('.m2-ri[data-win="list"]');
    await page.waitForSelector('#m2-list .m2-map', { state: 'visible', timeout: 30000 });
    await page.click('.m2-space-sw button[data-space="mine"]'); await settle(page, 2000);   // the list follows the map shown (a site map): the GitHub tab chosen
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
  files['maps/groups.json'] = JSON.stringify({ groups: ['Box', 'Box/Moved', 'Moved'] }, null, 1) + '\n';   // Moved: empty, kept (8b)
  var kept = function () { try { return JSON.parse(files['maps/groups.json'] || 'null'); } catch (e) { return 'bad'; } };
  var keptNames = function () { var k = kept(); return k && k.groups ? k.groups.map(function (g) { return g.name || g; }) : []; };
  var groupOf = function (id) { var g = /^group:\s*(.*)$/m.exec(files['maps/' + id + '.md'] || ''); return g ? g[1].replace(/^"|"$/g, '') : null; };

  var page = await mk();
  var wait = function (t) { return settle(page, t || 800); };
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
  ok('setup: the GitHub tab with the two groups', (await heads()).join() === ['Private work', 'Other'].join() || ((await heads()).indexOf('Other') >= 0 && (await heads()).indexOf('Private work') >= 0), (await heads()).join());

  // 1.
  ok('1. Cut and Paste of Private three', await move(M('priv-three'), 'Private work'));
  ok('1. Private three in Private work on GitHub', groupOf('priv-three') === 'Private work', groupOf('priv-three'));
  ok('1. Other still a heading', (await heads()).indexOf('Other') >= 0, (await heads()).join());
  ok('1. Other says No maps yet', await emptyIn('Other'));
  ok('1. groups.json names Other', keptNames().indexOf('Other') >= 0, files['maps/groups.json']);

  // 2.
  await move(M('priv-three'), 'Other');
  ok('2. setup: Private three back in Other', groupOf('priv-three') === 'Other', groupOf('priv-three'));
  ok('2. Delete map on Private one', await menu(M('priv-one'), ['Delete map']));
  ok('2. Delete map on Private two', await menu(M('priv-two'), ['Delete map']));
  ok('2. Private work stays, empty', (await heads()).indexOf('Private work') >= 0 && await emptyIn('Private work'), (await heads()).join());
  // 3.
  await page.click('#m2-list .m2-map[data-key~="priv-three"]'); await wait(300);
  await page.keyboard.press((process.platform === 'darwin' ? 'Meta' : 'Control') + '+z'); await wait(3000);
  ok('3. undo: Private two back in Private work', groupOf('priv-two') === 'Private work' && !!(await page.$(M('priv-two'))), files['maps/priv-two.md']);

  // 4.
  ok('4. New folder', await menu(G0, ['New folder']));
  await page.keyboard.type('Fresh'); await page.keyboard.press('Enter'); await wait(2500);
  ok('4. Fresh a heading', (await heads()).indexOf('Fresh') >= 0, (await heads()).join());
  ok('4. groups.json names Fresh', keptNames().indexOf('Fresh') >= 0, files['maps/groups.json']);
  // 5.
  ok('5. Cut and Paste into Fresh', await move(M('priv-two'), 'Fresh'));
  ok('5. its page says group: Fresh', groupOf('priv-two') === 'Fresh', files['maps/priv-two.md']);

  // 6.
  await page.context().close();
  page = await mk();
  ok('6. fresh browser: Other and Fresh shown', (await heads()).indexOf('Other') >= 0 && (await heads()).indexOf('Fresh') >= 0, (await heads()).join());
  ok('6. fresh browser: Private work shown empty (its maps moved to Fresh and deleted)', (await heads()).indexOf('Private work') >= 0 && await emptyIn('Private work'), (await heads()).join());

  // 7.
  await move(M('priv-three'), 'Fresh');
  ok('7. Rename folder on Other', await menu(G('Other'), ['Rename folder']));
  await page.keyboard.press((process.platform === 'darwin' ? 'Meta' : 'Control') + '+a'); await page.keyboard.type('Renamed'); await page.keyboard.press('Enter'); await wait(2500);
  ok('7. Renamed shown, Other gone', (await heads()).indexOf('Renamed') >= 0 && (await heads()).indexOf('Other') < 0, (await heads()).join());
  ok('7. groups.json follows', keptNames().indexOf('Renamed') >= 0 && keptNames().indexOf('Other') < 0, files['maps/groups.json']);

  var gj = files['maps/groups.json'];
  await menu(G0, ['New folder']); await page.keyboard.press('Escape'); await wait(2500);
  ok('7b. New folder left with Esc: no New folder, groups.json unchanged', (await heads()).indexOf('New folder') < 0 && files['maps/groups.json'] === gj, (await heads()).join());
  // 8.
  ok('8. Delete folder on Renamed', await menu(G('Renamed'), ['Delete folder']));
  ok('8. gone from the list and groups.json', (await heads()).indexOf('Renamed') < 0 && keptNames().indexOf('Renamed') < 0, (await heads()).join() + ' ' + files['maps/groups.json']);
  await page.keyboard.press((process.platform === 'darwin' ? 'Meta' : 'Control') + '+z'); await wait(3000);
  ok('8. undo: Renamed back', (await heads()).indexOf('Renamed') >= 0 && keptNames().indexOf('Renamed') >= 0, (await heads()).join() + ' ' + files['maps/groups.json']);

  // 8b.
  var pasted = await move(G('Box/Moved'), '');
  await wait(2500);
  var kn = keptNames(), hs8 = await heads();
  ok('8b. Cut Box/Moved, Paste at the top level (an empty Moved kept there)', pasted === true, String(pasted));
  ok('8b. its map\'s page says group: Moved', groupOf('priv-four') === 'Moved', files['maps/priv-four.md']);
  ok('8b. groups.json names Moved once, Box/Moved no more', kn.filter(function (g) { return g === 'Moved'; }).length === 1 && kn.indexOf('Box/Moved') < 0, files['maps/groups.json']);
  ok('8b. one Moved heading, no Box/Moved', hs8.filter(function (g) { return g === 'Moved'; }).length === 1 && hs8.indexOf('Box/Moved') < 0, hs8.join());

  // 9.
  await page.click('.m2-space-sw button[data-space="site"]'); await wait(1500);
  var hs = await heads();
  ok('9. Website tab: none of these groups', ['Renamed', 'Fresh', 'Private work'].every(function (g) { return hs.indexOf(g) < 0; }), hs.join());

  // 10.
  await page.context().close();
  page = await mk(true); await page.reload({ waitUntil: 'load' }); await settle(page, 6000);
  if (!(await page.$('.m2-space-sw button[data-space="mine"][aria-pressed="true"]'))) { await page.click('.m2-space-sw button[data-space="mine"]'); await settle(page, 2000); }
  var items = async function (sel) {
    await page.click(sel, { button: 'right' }); await settle(page, 400);
    var l = await page.$$eval('.m2-cx[role="menu"] button', function (l) { return l.map(function (x) { return x.textContent.trim(); }); });
    await page.keyboard.press('Escape'); await settle(page, 200); return l;
  };
  var sw = await page.evaluate(function () { return !!(navigator.serviceWorker && navigator.serviceWorker.controller); });
  var pi = await items(M('priv-three'));
  ok('10. setup: the site\'s worker on', sw);
  ok('10. a GitHub-tab map: no Keep for offline (it is kept in this browser already)', !pi.some(function (x) { return /offline/.test(x); }), pi.join(' | '));
  ok('no script error', errs.length === 0, errs.join(' | '));
  await b.close();
  console.log(bad ? bad + ' wrong' : 'all ok');
  process.exit(bad ? 1 : 0);
})().catch(function (e) { console.error(e); process.exit(1); });
