// A reader's own maps with a GitHub token: GitHub is where they are kept, never a folder or this browser alone. GitHub
// is played by this script (page.route on api.github.com, a repository held in memory, blob shas as git makes them).
//   1. A map made without a token stays in this browser; once a token is in, the page opening sends it to GitHub.
//   2. New SBGN-ML map with a token: its file and page committed at once, Choose a folder not offered, a node made is
//      saved to that file, the record knows the sha saved; after a reload, editing goes on saving there (no refusal).
//   3. The site's build listing the map: kept from this browser while its src is of an older save or while it is
//      edited, the site's entry not shown twice; once the build is of the last save, the site's map takes its place.
//   4. Sending refused by a GitHub error 5xx: kept, said by the grey line, never in red (the outbox);
//      the next change sends it.
//   5. New CellDesigner map with a token: committed at once, no folder offered, a protein placed saved to its file;
//      5b. Make a copy of it: the copy committed at once.
//   6. Disconnected while editing: the moves kept in this browser; the page opened connected again sends them.
//   node tests/own-to-github.js [base address] [viewer folder: its editor served in place of the page's]
var mapAddr = require('./lib/map-id.js');
var settle = require('./lib/settle.js');   // waits for the page's pending work, the fixed time its limit
require('./lib/side-left.js');   // written for the Edit window in the list's place (Left)
var { chromium } = require('playwright'), fs = require('fs'), path = require('path'), crypto = require('crypto');
require('./lib/show-hidden.js');   // the group Tests, left out of the demo's list, shown again for the test
var M = require('./lib/messages.js');   // the editor's messages, wherever they are shown
var base = process.argv[2] || 'https://viewer-source.github.io/', local = process.argv[3];
var gitSha = function (t) { var b = Buffer.from(t, 'utf8'); return crypto.createHash('sha1').update(Buffer.concat([Buffer.from('blob ' + b.length + '\0'), b])).digest('hex'); };
(async function () {
  var b = await chromium.launch(), page = await b.newPage({ viewport: { width: 1400, height: 900 } }), errs = [], bad = 0;
  if (local) {   // the editor as Jekyll builds it (editor.js with its sources put in), from a working tree
    var ed = require('./editor-now.js')(local);
    await page.route('**/editor/editor.js*', function (r) { r.fulfill({ status: 200, contentType: 'application/javascript', body: ed }); });
  }
  page.on('pageerror', function (e) { errs.push(e.message); });
  var ok = function (what, v, more) { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + what + (more ? '  ' + more : '')); };
  // the data repository in memory: files (path -> text), blobs, a tree waiting for its commit
  var files = {}, blobs = {}, trees = {}, commits = 0, puts = [], refuseBlobs = false, listed = null;
  await page.route('https://api.github.com/**', async function (route) {
    var r = route.request(), u = new URL(r.url()), m = u.pathname.match(/^\/repos\/[^/]+\/[^/]+(\/.*)?$/), rest = m ? m[1] || '' : '', meth = r.method();
    var json = function (s, o) { return route.fulfill({ status: s, contentType: 'application/json', body: JSON.stringify(o) }); };
    if (!m) return json(404, {});
    if (/dispatches$/.test(rest)) return route.fulfill({ status: 204, body: '' });
    if (rest === '') return json(200, { permissions: { push: true } });
    if (rest === '/contents/maps') return json(200, Object.keys(files).filter(function (p) { return /^maps\/[^/]+$/.test(p); }).map(function (p) { return { name: p.slice(5), type: 'file' }; }));
    if (rest === '/git/blobs' && meth === 'POST') {
      if (refuseBlobs) return json(500, { message: 'test: refused' });
      var t = Buffer.from(JSON.parse(r.postData()).content, 'base64').toString('utf8'), s = gitSha(t);
      blobs[s] = t; return json(201, { sha: s });
    }
    if (rest === '/git/ref/heads/main') return json(200, { object: { sha: 'c' + commits } });
    if (/^\/git\/commits\/c\d+$/.test(rest)) return json(200, { tree: { sha: 't' + commits } });
    if (rest === '/git/trees' && meth === 'POST') { if (refuseBlobs) return json(500, { message: 'test: refused' }); var id = 'n' + Object.keys(trees).length; trees[id] = JSON.parse(r.postData()).tree; return json(201, { sha: id }); }
    if (rest === '/git/commits' && meth === 'POST') { var d0 = JSON.parse(r.postData()); trees['c:' + (commits + 1)] = trees[d0.tree]; return json(201, { sha: 'c' + (commits + 1) }); }
    if (rest === '/git/refs/heads/main' && meth === 'PATCH') {
      commits++; (trees['c:' + commits] || []).forEach(function (e) { files[e.path] = e.content != null ? e.content : blobs[e.sha]; });
      return json(200, {});
    }
    var c = rest.match(/^\/contents\/(.+)$/);
    if (c && meth === 'PUT') {
      var p = decodeURIComponent(c[1]), d = JSON.parse(r.postData());
      puts.push(p);
      if (files[p] != null && d.sha !== gitSha(files[p])) return json(409, { message: 'test: sha does not match' });
      files[p] = Buffer.from(d.content, 'base64').toString('utf8');
      return json(200, { content: { sha: gitSha(files[p]) } });
    }
    if (c) {
      var p2 = decodeURIComponent(c[1]);
      if (files[p2] == null) return json(404, { message: 'Not Found' });
      if (/raw/.test(r.headers().accept || '')) return route.fulfill({ status: 200, contentType: 'text/plain', body: files[p2] });
      return json(200, { sha: gitSha(files[p2]), content: Buffer.from(files[p2]).toString('base64') });
    }
    return json(404, { message: 'Not Found' });
  });
  // the site's list: the demo's, with the map the build would add once listed is set (its src: the file's sha drawn)
  await page.route('**/index.json*', async function (route) {
    var res = await route.fetch(), list = JSON.parse(await res.text());
    if (listed) list = list.filter(function (m) { return m.id !== listed.id; });   // the live site may hold a map of that name already (a reader's New map): this build's entry takes its place
    if (listed) list.unshift({ id: listed.id, title: 'Unnamed map', topic: 'Unnamed map', group: '', kind: 'map', draft: false, tag: '', tab: '', page: '',
      image: '/downloads/test-colour-test.svg', width: 1065, height: 738, scale: 1, annotation: '/atlas-data/test-colour-test.json', v: 'test' + listed.src.slice(0, 6), src: listed.src,
      legend: 'sbgn', colours: true, sbgn: null, editPath: 'maps/' + listed.id + '.sbgn', editBase: null, downloads: [] });
    var lid = listed && /^map-id: "?([0-9a-z]+)"?$/m.exec(files['maps/' + listed.id + '.md'] || '');   // its page's map-id, as build.py lists it (the ID the map took with it)
    if (lid) list[0].mapId = lid[1];
    route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(list) });
  });
  var status = function () { return M.status(page); };
  var recs = function () { return page.evaluate(function () { return new Promise(function (res) { var q = indexedDB.open('atlas-edit-drafts'); q.onsuccess = function () { try { var g = q.result.transaction('mine').objectStore('mine').getAll(); g.onsuccess = function () { res(g.result); }; } catch (e) { res([]); } }; q.onerror = function () { res([]); }; }); }); };
  var listMenu = async function (item) {
    if (!(await page.$('#m2-list .m2-map:visible'))) await page.click('.m2-ri[data-win="list"]');
    await page.waitForSelector('#m2-list .m2-map', { state: 'visible', timeout: 30000 });
    await page.click('#m2-list .m2-group:not(.m2-link-group) >> nth=0', { button: 'right' }); await settle(page, 300);   // the list's items: on a heading, not on a map
    await page.click('.m2-cx button:has-text("' + item + '")'); await settle(page, 2500);
  };
  var palette = async function () { await page.waitForSelector('#m2-editwin button[data-make="macromolecule"]', { state: 'visible', timeout: 30000 }); await settle(page, 1000); };
  var make = async function (x, y) { await page.click('#m2-editwin button[data-make="macromolecule"]'); await page.mouse.click(x, y); await settle(page, 900); await page.keyboard.press('Escape'); };
  var edit = async function () { if (!(await page.$('#m2-editwin button[data-make="macromolecule"]:visible'))) await page.click('.m2-ri[data-win="edit"]'); await palette(); };
  var refresh = async function () { await page.evaluate(function () { document.dispatchEvent(new Event('visibilitychange')); }); await settle(page, 2500); };
  var edit5 = async function () { if (!(await page.$('#m2-editwin button[data-make="cd:PROTEIN"]:visible'))) await page.click('.m2-ri[data-win="edit"]'); await page.waitForSelector('#m2-editwin button[data-make="cd:PROTEIN"]', { state: 'visible', timeout: 30000 }); await settle(page, 1000); };
  var hash = function () { return page.evaluate(function () { return location.hash.slice(1); }); };
  // the map shown, as its list id: a map that reached GitHub is addressed by its ID (map identity), its record keeps both
  var shown = async function () { var h = await hash(), r = (await recs()).filter(function (x) { return x.id === h || x.mapId === h; })[0]; return r ? r.id : h; };

  // 1. made without a token, sent once a token is in
  await page.goto(await mapAddr.url(base + '#test-glycolysis-graphml'), { waitUntil: 'load' }); await page.waitForSelector('.m2-ri[data-win="edit"]', { timeout: 30000 }); await settle(page, 1500);
  await listMenu('New SBGN-ML map'); await palette();
  ok('1. no token: the new map kept in this browser, nothing on GitHub', commits === 0 && (await recs()).length === 1 && !(await recs())[0].site);
  await page.evaluate(function () { localStorage.setItem('atlas-edit-token', 'test-token'); });
  await page.reload({ waitUntil: 'load' }); await page.waitForSelector('.m2-ri[data-win="edit"]', { timeout: 30000 }); await settle(page, 4000);
  var r1 = (await recs())[0];
  ok('1. with a token the page sends it: its file and page committed', files['maps/unnamed-map.sbgn'] != null && files['maps/unnamed-map.md'] != null && r1 && r1.site === 'unnamed-map' && r1.sha === gitSha(files['maps/unnamed-map.sbgn']), JSON.stringify(Object.keys(files)));

  // 2. New SBGN-ML map with a token
  var c0 = commits;
  await listMenu('New SBGN-ML map'); await palette();
  var id2 = await shown(), r2 = (await recs()).filter(function (r) { return r.id === id2; })[0];
  ok('2. New map with a token: committed at once', commits === c0 + 1 && r2 && r2.site === 'unnamed-map-2' && files['maps/unnamed-map-2.sbgn'] != null, id2 + ' ' + JSON.stringify(r2 && r2.site));
  ok('2. no folder asked for', !(await M.marks(page)).folder);
  await make(800, 400); await settle(page, 5000);
  var f2 = files['maps/unnamed-map-2.sbgn'] || '';
  ok('2. a node made is saved to its file on GitHub', /class="macromolecule"/.test(f2) && puts.indexOf('maps/unnamed-map-2.sbgn') >= 0, puts.join(' ') + ' | ' + (await status()));
  r2 = (await recs()).filter(function (r) { return r.id === id2; })[0];
  ok('2. the record knows the save (sha, text)', r2 && r2.sha === gitSha(f2) && r2.saved === f2 && r2.text === f2);
  await page.reload({ waitUntil: 'load' }); await page.waitForSelector('.m2-ri[data-win="edit"]', { timeout: 30000 }); await settle(page, 2500);
  await edit();
  ok('2. after a reload it opens for editing (no refusal)', !/cannot be edited/.test(await status()), await status());
  var n0 = puts.length;
  await make(800, 600); await settle(page, 5000);
  var f2b = files['maps/unnamed-map-2.sbgn'] || '';
  ok('2. and goes on saving there', puts.length > n0 && (f2b.match(/class="macromolecule"/g) || []).length === 2 && !/Not saved/.test(await status()), (await status()));

  // 3. the build lists it
  var lid2 = null;   // its address once the site's map is shown: the ID its page carries (the address is the ID alone)
  listed = { id: 'unnamed-map-2', src: gitSha(f2) };   // a build of the earlier save
  await refresh();
  var names = await page.$$eval('#m2-list .m2-map', function (l) { return l.map(function (x) { return x.dataset.stem; }); });
  ok('3. a build of an older save: still the reader\'s, the site\'s entry not shown', names.indexOf(id2) >= 0 && names.indexOf('unnamed-map-2') < 0, names.slice(0, 4).join(' '));
  listed = { id: 'unnamed-map-2', src: gitSha(f2b) };   // the build of the last save, while it is edited
  await refresh();
  names = await page.$$eval('#m2-list .m2-map', function (l) { return l.map(function (x) { return x.dataset.stem; }); });
  ok('3. while edited: still the reader\'s', names.indexOf(id2) >= 0 && names.indexOf('unnamed-map-2') < 0, names.slice(0, 4).join(' '));
  await page.click('.m2-ri[data-win="list"]'); await settle(page, 1500);
  await refresh(); await settle(page, 1500);
  names = await page.$$eval('#m2-list .m2-map', function (l) { return l.map(function (x) { return x.dataset.stem; }); });
  ok('3. editing left, the build of the last save: the site\'s map in its place, shown', names.indexOf(id2) < 0 && names.indexOf('unnamed-map-2') >= 0 && [(lid2 = /^map-id: "?([0-9a-z]+)"?$/m.exec(files['maps/unnamed-map-2.md'] || '')) ? lid2[1] : '', 'unnamed-map-2'].indexOf(await hash()) >= 0, (await hash()) + ' | ' + names.slice(0, 4).join(' '));

  // 4. sending refused, then sent after the next change
  refuseBlobs = true; c0 = commits;
  await listMenu('New SBGN-ML map'); await palette(); await settle(page, 1000);
  var edWait = await M.waiting(page);
  ok('4. sending refused (GitHub 5xx): kept, the grey line, nothing in red', commits === c0 && !(await M.status(page)).trim() && /kept in this browser/.test(edWait), (await status()) + ' | ' + edWait);
  refuseBlobs = false;
  await make(800, 400); await settle(page, 6000);
  var id4 = await shown(), r4 = (await recs()).filter(function (r) { return r.id === id4; })[0];
  ok('4. the next change sends it, with the node', r4 && r4.site && /class="macromolecule"/.test(files[r4.path] || ''), JSON.stringify(r4 && [r4.site, r4.path]) + ' | ' + (await status()));

  // 5. New CellDesigner map with a token
  c0 = commits;
  await page.click('.m2-ri[data-win="list"]'); await settle(page, 800);
  await listMenu('New CellDesigner map'); await settle(page, 2000);
  var id5 = await shown(), r5 = (await recs()).filter(function (r) { return r.id === id5; })[0];
  ok('5. New CellDesigner map with a token: committed at once', commits === c0 + 1 && r5 && /\.xml$/.test(r5.path || '') && /celldesigner/.test(files[r5.path] || ''), JSON.stringify(r5 && r5.path));

  await edit5();
  ok('5. no folder asked for on it either', !(await M.marks(page)).folder);
  var n5 = puts.length, nc5 = commits;
  await page.click('#m2-editwin button[data-make="cd:PROTEIN"]'); await page.mouse.click(800, 400); await settle(page, 900); await page.keyboard.press('Escape'); await settle(page, 5000);
  r5 = (await recs()).filter(function (r) { return r.id === id5; })[0];
  ok('5. a protein placed is saved to its file on GitHub', (puts.length > n5 || commits > nc5) && /class>PROTEIN<|"PROTEIN"/.test(files[r5.path] || '') && r5.sha === gitSha(files[r5.path]), puts.slice(n5).join(' ') + ' | ' + (await status()));
  // 5b. Make a copy of it with a token: the copy committed at once
  await page.click('.m2-ri[data-win="list"]'); await settle(page, 800);
  c0 = commits;
  await page.click('#m2-list .m2-map[data-key~="' + id5 + '"]', { button: 'right' }); await settle(page, 300);
  await page.click('.m2-cx button:text-is("Make a copy")'); await settle(page, 3000);
  var id5c = await shown(), r5c = (await recs()).filter(function (r) { return r.id === id5c; })[0];
  ok('5b. Make a copy with a token: the copy committed at once, as the original is now', id5c !== id5 && commits > c0 && r5c && r5c.site && /\.xml$/.test(r5c.path || '') && /PROTEIN/.test(files[r5c.path] || ''), id5c + ' ' + JSON.stringify(r5c && [r5c.site, r5c.path]));

  // 6. Work in this browser while editing (the switch window): the maps copied here, the move made next kept in this
  // browser on the map's copy; Work on GitHub with the token again sends it to the map's file (own.js moveBack)
  var at4 = ((await recs()).filter(function (r) { return r.id === id4; })[0] || {}).mapId || id4;   // its address: the ID it got on GitHub
  await page.goto(await mapAddr.url(base + '#' + at4), { waitUntil: 'load' }); await page.waitForSelector('.m2-ri[data-win="edit"]', { timeout: 30000 }); await settle(page, 2500);
  await edit();
  var path4 = ((await recs()).filter(function (r) { return r.id === id4; })[0] || {}).path;
  await page.click('#m2-ed-gh-off'); await settle(page, 300); await page.click('.m2-ask-yes');
  await page.waitForSelector('.m2-ask-ok', { state: 'visible', timeout: 60000 }).catch(function () {}); await page.click('.m2-ask-ok').catch(function () {}); await settle(page, 1500);
  var id6 = await shown();
  await edit(); await make(1000, 500); await settle(page, 3000);
  var count = function (t) { return ((t || '').match(/class="macromolecule"/g) || []).length; };
  var r6 = (await recs()).filter(function (r) { return r.id === id6; })[0];
  ok('6. in this browser: the same map shown (its copy), the move kept here, not on GitHub', !!path4 && !!r6 && r6.from && r6.from.path === path4 && count(r6.text) === 2 && count(files[path4]) === 1, id6 + ' ' + (r6 && count(r6.text)) + ' ' + count(files[path4]));
  await page.click('#m2-ed-gh-off'); await settle(page, 300); await page.click('.m2-ask-gh');
  await page.waitForSelector('.m2-ask-tin', { state: 'visible', timeout: 10000 }); await page.fill('.m2-ask-tin', 'test-token'); await page.keyboard.press('Enter');
  await settle(page, 6000); await page.click('.m2-ask-ok').catch(function () {}); await settle(page, 1500);
  var r6b = (await recs()).filter(function (r) { return r.path === path4; })[0];
  ok('6. on GitHub again: sent to the map\'s file, the record knows it', count(files[path4]) === 2 && !!r6b && r6b.saved === r6b.text && r6b.sha === gitSha(files[path4]), count(files[path4]) + ' | ' + (await status()));

  ok('no script errors', errs.length === 0, errs.join(' | '));
  await b.close();
  console.log(bad ? bad + ' WRONG' : 'all ok');
  process.exit(bad ? 1 : 0);
})();
