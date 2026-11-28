// Publish and Unpublish in the list's right-click menu (own.js publish, unpublish; build.py published): a copy of a map as
// it is now written into the site repository's published/, a map of its own with the public tag, the map itself left
// where it is. GitHub played by this script: the data repository and the site repository in memory, apart.
//   1. Without a token no Publish and no public tag on the published copies; with one a CellDesigner and a GraphML site map have Publish after their own items.
//   2. Publish asks once, with the design's words; one commit on the site repository: published/<id><ext> (the map's
//      text) and published/<id>.md (its name, group, from); nothing written to the data repository.
//   3. The copy right under the map, named "<name> (1)" as Finder's Duplicate (a group is a folder: one name per
//      format), the public tag after it.
//   4. The copy's menu: Rename map, Move to, Make a copy and Unpublish; no Delete map or Publish.
//   5. Undo takes the copy's files off the site and its row out; redo puts both back.
//   6. Unpublish: no dialog, the files off the site, the row out; undo writes them again with the same text; redo takes
//      them off with no row left behind, and a second undo brings one copy back.
//   7. A second Publish of the same map: named "<name> (2)".
//  10. A copy renamed: a name its group has in its format refused (the field red); another written into its page on the
//      site repository (title and topic), nothing in the data repository; undone and redone. A copy moved to another
//      group: its page's group there, the row in that group; undone back. Renamed and moved at once: both kept.
//   8. The copy opened and moved in the editor: saved into the site repository's published/ file, in place.
//   9. A token the site repository refuses (403): said, nothing in the list.
//   No script error.
//   node tests/publish.js [base address] [viewer folder: its editor served in place of the site's]
var { chromium } = require('playwright'), crypto = require('crypto');
var base = process.argv[2] || 'https://viewer-source.github.io/', local = process.argv[3], fs = require('fs'), path = require('path');
var gitSha = function (t) { var b = Buffer.from(t, 'utf8'); return crypto.createHash('sha1').update(Buffer.concat([Buffer.from('blob ' + b.length + '\0'), b])).digest('hex'); };
(async function () {
  var b = await chromium.launch(), errs = [], dialogs = [], bad = 0;
  var ok = function (what, v, more) { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + what + (more && !v ? '  ' + more : '')); };
  var repos = {}, commits = {}, puts = [], refuse = false;
  var R = function (k) { return repos[k] = repos[k] || { files: {}, trees: {}, n: 0 }; };
  var mk = async function (tok) {
    var ctx = await b.newContext({ viewport: { width: 1400, height: 900 } }), page = await ctx.newPage();
    page.on('pageerror', function (e) { errs.push(e.message); });
    if (local) await page.route('**/editor/editor.js*', function (r) { r.fulfill({ status: 200, contentType: 'application/javascript', body: fs.readFileSync(path.join(local, 'editor/editor.js'), 'utf8') }); });
    page.on('dialog', function (d) { dialogs.push(d.message()); d.accept().catch(function () {}); });
    await page.route('https://api.github.com/**', async function (route) {
      var r = route.request(), u = new URL(r.url()), m = u.pathname.match(/^\/repos\/([^/]+\/[^/]+)(\/.*)?$/), meth = r.method();
      var json = function (s, x) { return route.fulfill({ status: s, contentType: 'application/json', body: JSON.stringify(x) }); };
      if (!m) return json(404, {});
      var key = /\.github\.io$/.test(m[1]) ? 'site' : 'data', G = R(key), rest = m[2] || '';
      if (meth !== 'GET' && !/dispatches$/.test(rest)) puts.push(key + ':' + meth + ':' + rest);
      if (refuse && key === 'site') return json(403, { message: 'Resource not accessible by personal access token' });
      if (/dispatches$/.test(rest)) return route.fulfill({ status: 204, body: '' });
      if (rest === '') return json(200, { permissions: { push: true } });
      var dir = rest.match(/^\/contents\/(maps|published)$/);
      if (dir) { var l = Object.keys(G.files).filter(function (p) { return p.indexOf(dir[1] + '/') === 0 && p.split('/').length === 2; }); return l.length || dir[1] === 'maps' ? json(200, l.map(function (p) { return { name: p.split('/')[1], path: p, type: 'file', sha: gitSha(G.files[p]) }; })) : json(404, { message: 'Not Found' }); }
      if (rest === '/git/ref/heads/main') return json(200, { object: { sha: key + G.n } });
      if (/^\/git\/commits\/\w+$/.test(rest)) return json(200, { tree: { sha: key + 't' + G.n } });
      if (rest === '/git/trees' && meth === 'POST') { var id = key + 'n' + Object.keys(G.trees).length; G.trees[id] = JSON.parse(r.postData()).tree; return json(201, { sha: id }); }
      if (rest === '/git/commits' && meth === 'POST') { var d0 = JSON.parse(r.postData()); G.trees['c:' + (G.n + 1)] = { tree: G.trees[d0.tree], message: d0.message }; return json(201, { sha: key + (G.n + 1) }); }
      if (rest === '/git/refs/heads/main' && meth === 'PATCH') {
        G.n++; var c = G.trees['c:' + G.n]; (commits[key] = commits[key] || []).push(c);
        c.tree.forEach(function (e) { if (e.sha === null) delete G.files[e.path]; else G.files[e.path] = e.content; });
        return json(200, {});
      }
      var cf = rest.match(/^\/contents\/(.+)$/);
      if (cf && meth === 'PUT') { var p = decodeURIComponent(cf[1]), d = JSON.parse(r.postData()); if (G.files[p] != null && d.sha !== gitSha(G.files[p])) return json(409, { message: 'sha does not match' }); G.files[p] = Buffer.from(d.content, 'base64').toString('utf8'); return json(200, { content: { sha: gitSha(G.files[p]) } }); }
      if (cf) {
        var p2 = decodeURIComponent(cf[1].split('?')[0]); if (G.files[p2] == null) return json(404, { message: 'Not Found' });
        if (/raw/.test(r.headers().accept || '')) return route.fulfill({ status: 200, contentType: 'text/plain', body: G.files[p2] });
        return json(200, { sha: gitSha(G.files[p2]), content: Buffer.from(G.files[p2]).toString('base64') });
      }
      return json(404, { message: 'Not Found' });
    });
    await page.goto(base, { waitUntil: 'load' });
    if (tok) await page.evaluate(function () { localStorage.setItem('atlas-edit-token', 'test-token'); });
    return page;
  };
  var list = async function (page) { if (!(await page.$('#m2-list .m2-map:visible'))) await page.click('.m2-ri[data-win="list"]'); await page.waitForSelector('#m2-list .m2-map', { state: 'visible', timeout: 30000 }); };
  var load = async function (page, h) { await page.goto(base + '#' + h, { waitUntil: 'load' }); await page.waitForSelector('.m2-ri[data-win="edit"]', { state: 'attached', timeout: 30000 }); await page.waitForTimeout(3000); await list(page); };
  var menuOf = async function (page, id) {
    await list(page); var row = await page.$('#m2-list .m2-map[data-id="' + id + '"]'); await row.scrollIntoViewIfNeeded(); await row.click({ button: 'right' }); await page.waitForTimeout(300);
    var l = await page.$$eval('.m2-cx[role="menu"] > *', function (l) { return l.map(function (x) { return x.tagName === 'BUTTON' ? x.textContent.trim() : '|'; }); });
    await page.keyboard.press('Escape'); await page.waitForTimeout(200); return l;
  };
  var pick = async function (page, id, item) { await list(page); var row = await page.$('#m2-list .m2-map[data-id="' + id + '"]'); await row.scrollIntoViewIfNeeded(); await row.click({ button: 'right' }); await page.waitForTimeout(300); await page.click('.m2-cx button:text-is("' + item + '")'); await page.waitForTimeout(3000); };
  var rows = function (page) { return page.$$eval('#m2-list .m2-map:not(.m2-binned)', function (l) { return l.map(function (x) { var t = x.querySelector('.m2-draft'); return { id: x.dataset.id, group: x.dataset.group || '', name: x.querySelector('.m2-name').textContent, tag: t ? t.textContent : '' }; }); }); };
  var pubFiles = function () { return Object.keys(R('site').files).filter(function (p) { return p.indexOf('published/') === 0; }).sort(); };
  var pre = [], ours = function (x) { return x.tag === 'public' && pre.indexOf(x.id) < 0; };   // the copies this test makes, not those the site already publishes

  // 1. without a token
  var page = await mk(false);
  await load(page, 'test-aspirin-celldesigner');
  var M = await menuOf(page, 'test-aspirin-celldesigner');
  ok('1. no Publish without a token', M.indexOf('Publish') < 0, M.join(' / '));
  var vis = await page.$$eval('#m2-list .m2-map', function (l) { return l.filter(function (x) { return /-public$/.test(x.dataset.id); }).map(function (x) { return !!x.querySelector('.m2-pub'); }); });
  ok('1. without a token the published copies show no public tag', vis.length > 0 && vis.every(function (t) { return !t; }), JSON.stringify(vis));
  await page.context().close();

  // with a token
  page = await mk(true);
  await load(page, 'test-aspirin-celldesigner');
  M = await menuOf(page, 'test-aspirin-celldesigner');
  var own = M.slice(0, M.indexOf('|'));
  ok('1. CellDesigner map: Publish last of the map\'s own items', own[own.length - 1] === 'Publish', M.join(' / '));
  var M2 = await menuOf(page, 'test-acly-graphml');
  ok('1. GraphML map: Publish too', M2.indexOf('Publish') >= 0, M2.join(' / '));
  var before = await rows(page); pre = before.filter(function (x) { return x.tag === 'public'; }).map(function (x) { return x.id; });
  var orig = before.filter(function (x) { return x.id === 'test-aspirin-celldesigner'; })[0];
  var siteText = await page.evaluate(function () { return fetch('/downloads/test-aspirin-celldesigner.xml').then(function (r) { return r.text(); }); });
  dialogs = []; puts = [];
  await pick(page, 'test-aspirin-celldesigner', 'Publish'); await page.waitForTimeout(2000);
  ok('2. one confirm with the design\'s words', dialogs.length === 1 && dialogs[0] === 'A copy of this map as it is now goes on your site. Anyone can see it and download it.', dialogs.join(' | '));
  var pf = pubFiles();
  ok('2. published/<id>.xml and .md in the site repository', pf.join() === 'published/test-aspirin-celldesigner-public.md,published/test-aspirin-celldesigner-public.xml', pf.join());
  ok('2. in one commit', (commits.site || []).length === 1 && commits.site[0].tree.length === 2, JSON.stringify((commits.site || []).map(function (c) { return c.message; })));
  ok('2. the copy holds the map as it is', R('site').files['published/test-aspirin-celldesigner-public.xml'] === siteText);
  var md = R('site').files['published/test-aspirin-celldesigner-public.md'] || '';
  ok('2. its page: "<name> (1)", the group, from', md.indexOf('title: ' + JSON.stringify(orig.name + ' (1)')) >= 0 && md.indexOf('group: ' + JSON.stringify(orig.group)) >= 0 && md.indexOf('from: "test-aspirin-celldesigner"') >= 0, md);
  ok('2. nothing written to the data repository', !puts.some(function (p) { return p.indexOf('data:') === 0; }), puts.join());
  var after = await rows(page), i0 = after.findIndex(function (x) { return x.id === 'test-aspirin-celldesigner'; }), cp = after[i0 + 1] || {};
  ok('3. the copy right under the map, "<name> (1)", tagged public', cp.name === orig.name + ' (1)' && cp.tag === 'public' && cp.group === orig.group && cp.id !== orig.id, JSON.stringify(cp));
  ok('3. the map itself untagged and where it was', after[i0].tag === '' && after[i0].name === orig.name);
  var CM = await menuOf(page, cp.id), cown = CM.slice(0, CM.indexOf('|'));
  ok('4. the copy\'s menu: Rename map, Move to, Make a copy and Unpublish', ['Rename map', 'Move to...', 'Make a copy', 'Unpublish'].every(function (x) { return cown.indexOf(x) >= 0; }), CM.join(' / '));
  ok('4. no Delete map or Publish on it', ['Delete map', 'Publish'].every(function (x) { return CM.indexOf(x) < 0; }), CM.join(' / '));
  // 5. undo and redo
  await page.click('#m2-list .m2-map[data-id="test-aspirin-celldesigner"] .m2-name'); await page.waitForTimeout(500);
  await page.keyboard.press('Control+z'); await page.waitForTimeout(3000);
  ok('5. undo: the copy\'s files off the site', pubFiles().length === 0, pubFiles().join());
  ok('5. undo: its row out', !(await rows(page)).some(function (x) { return ours(x); }));
  await page.keyboard.press('Control+Shift+z'); await page.waitForTimeout(3000);
  ok('5. redo: the files back', pubFiles().length === 2, pubFiles().join());
  var cp5 = (await rows(page)).filter(function (x) { return ours(x); });
  ok('5. redo: the row back', cp5.length === 1, JSON.stringify(cp5));
  // 6. Unpublish and its undo
  dialogs = [];
  await pick(page, cp5[0].id, 'Unpublish'); await page.waitForTimeout(1500);
  ok('6. Unpublish: no dialog', !dialogs.length, dialogs.join(' | '));
  ok('6. the files off the site', pubFiles().length === 0, pubFiles().join());
  ok('6. the row out', !(await rows(page)).some(function (x) { return ours(x); }));
  await page.keyboard.press('Control+z'); await page.waitForTimeout(3000);
  ok('6. undo: written again with the same text', R('site').files['published/test-aspirin-celldesigner-public.xml'] === siteText, pubFiles().join());
  ok('6. undo: the row back', (await rows(page)).filter(function (x) { return ours(x); }).length === 1);
  await page.keyboard.press('Control+Shift+z'); await page.waitForTimeout(3000);
  ok('6. redo: the files off again', pubFiles().length === 0, pubFiles().join());
  ok('6. redo: no public row left behind', !(await rows(page)).some(function (x) { return ours(x); }));
  await page.keyboard.press('Control+z'); await page.waitForTimeout(3000);
  ok('6. undo again: one copy back', pubFiles().length === 2 && (await rows(page)).filter(function (x) { return ours(x); }).length === 1, pubFiles().join());
  // 7. a second copy
  await pick(page, 'test-aspirin-celldesigner', 'Publish'); await page.waitForTimeout(2000);
  var two = (await rows(page)).filter(function (x) { return ours(x) && x.group === orig.group; }).map(function (x) { return x.name; }).sort();
  ok('7. a second copy: "' + orig.name + ' (2)"', two.join('|') === [orig.name + ' (1)', orig.name + ' (2)'].sort().join('|'), two.join(' | '));
  ok('7. its own files', pubFiles().indexOf('published/test-aspirin-celldesigner-public-2.xml') >= 0, pubFiles().join());
  // 10. a copy renamed and moved, as any map
  var c10 = (await rows(page)).filter(function (x) { return x.name === orig.name + ' (2)'; })[0] || {}, md10 = 'published/test-aspirin-celldesigner-public-2.md';
  await pick(page, c10.id, 'Rename map');
  await page.fill('#m2-list input.m2-map-edit', orig.name + ' (1)'); await page.keyboard.press('Enter'); await page.waitForTimeout(400);
  ok('10. a name its group has in its format: the field red', await page.$eval('#m2-list input.m2-map-edit', function (f) { return f.classList.contains('m2-bad'); }).catch(function () { return false; }));
  await page.keyboard.press('Escape'); await page.waitForTimeout(300);
  puts = [];
  await pick(page, c10.id, 'Rename map');
  await page.fill('#m2-list input.m2-map-edit', 'Aspirin on the site'); await page.keyboard.press('Enter'); await page.waitForTimeout(3000);
  var pg = R('site').files[md10] || '';
  ok('10. renamed: title and topic in its page on the site', /^title: "Aspirin on the site"$/m.test(pg) && /^topic: "Aspirin on the site"$/m.test(pg), pg);
  ok('10. renamed: the row', ((await rows(page)).filter(function (x) { return x.id === c10.id; })[0] || {}).name === 'Aspirin on the site');
  ok('10. renamed: nothing written to the data repository', !puts.some(function (p) { return p.indexOf('data:') === 0; }), puts.join());
  await page.click('#m2-list .m2-map[data-id="' + c10.id + '"] .m2-name'); await page.waitForTimeout(500);
  await page.keyboard.press('Control+z'); await page.waitForTimeout(3000);
  ok('10. rename undone: its page\'s name back', /^title: "/m.test(R('site').files[md10] || '') && (R('site').files[md10] || '').indexOf('title: ' + JSON.stringify(orig.name + ' (2)')) >= 0, R('site').files[md10]);
  await page.keyboard.press('Control+Shift+z'); await page.waitForTimeout(3000);
  ok('10. rename redone', (R('site').files[md10] || '').indexOf('title: "Aspirin on the site"') >= 0, R('site').files[md10]);
  var other = [...new Set((await rows(page)).map(function (x) { return x.group; }))].filter(function (g) { return g && g !== orig.group; })[0];
  puts = [];
  await page.click('#m2-list .m2-map[data-id="' + c10.id + '"]', { button: 'right' }); await page.waitForTimeout(300);
  await page.click('.m2-cx button:text-is("Move to...")'); await page.waitForTimeout(400);
  await page.click('.m2-cx button:text-is("' + other + '")'); await page.waitForTimeout(3000);
  ok('10. moved to ' + other + ': the group in its page on the site', (R('site').files[md10] || '').indexOf('group: ' + JSON.stringify(other)) >= 0, R('site').files[md10]);
  ok('10. moved: the row in that group', ((await rows(page)).filter(function (x) { return x.id === c10.id; })[0] || {}).group === other, JSON.stringify((await rows(page)).filter(function (x) { return x.id === c10.id; })));
  ok('10. moved: nothing written to the data repository', !puts.some(function (p) { return p.indexOf('data:') === 0; }), puts.join());
  await page.click('#m2-list .m2-map[data-id="' + c10.id + '"] .m2-name'); await page.waitForTimeout(500);
  await page.keyboard.press('Control+z'); await page.waitForTimeout(3000);
  ok('10. move undone: the group back in its page and the row', (R('site').files[md10] || '').indexOf('group: ' + JSON.stringify(orig.group)) >= 0 && ((await rows(page)).filter(function (x) { return x.id === c10.id; })[0] || {}).group === orig.group, R('site').files[md10]);
  await page.click('#m2-list .m2-map[data-id="' + c10.id + '"]', { button: 'right' }); await page.waitForTimeout(300);
  await page.click('.m2-cx button:text-is("Rename map")'); await page.waitForTimeout(200);
  await page.fill('#m2-list input.m2-map-edit', 'Aspirin quick'); await page.keyboard.press('Enter');
  await page.click('#m2-list .m2-map[data-id="' + c10.id + '"]', { button: 'right' }); await page.waitForTimeout(150);
  await page.click('.m2-cx button:text-is("Move to...")'); await page.waitForTimeout(150);
  await page.click('.m2-cx button:text-is("' + other + '")'); await page.waitForTimeout(4000);
  var q10 = R('site').files[md10] || '';
  ok('10. renamed and moved at once: both in its page on the site', q10.indexOf('title: "Aspirin quick"') >= 0 && q10.indexOf('group: ' + JSON.stringify(other)) >= 0, q10);
  // 8. the copy edited in place
  var c8 = (await rows(page)).filter(function (x) { return ours(x); })[0];
  await page.click('#m2-list .m2-map[data-id="' + c8.id + '"] .m2-name'); await page.waitForTimeout(2000);
  await page.click('.m2-ri[data-win="edit"]'); await page.waitForTimeout(5000);
  var path8 = Object.keys(R('site').files).filter(function (p) { return /^published\/.*\.xml$/.test(p); }).filter(function (p) { return R('site').files[p] === siteText; });
  puts = [];
  var cv = await page.$('#m2-stage svg, #m2-stage canvas, #m2-map svg');
  var bb = cv && await cv.boundingBox();
  if (bb) await page.mouse.click(bb.x + bb.width / 2, bb.y + bb.height / 2);
  await page.keyboard.press('Control+a'); await page.waitForTimeout(300);
  for (var k = 0; k < 3; k++) { await page.keyboard.press('ArrowRight'); await page.waitForTimeout(100); }
  await page.waitForTimeout(8000);
  var siteSaves = puts.filter(function (p) { return /^site:PUT:\/contents\/published\//.test(p); }), dataSaves = puts.filter(function (p) { return /^data:PUT/.test(p); });
  ok('8. the copy\'s move saved into the site repository\'s published/ file', siteSaves.length >= 1 && !dataSaves.length, puts.join() + ' (copies with the site text before: ' + path8.join() + ')');
  await page.context().close();
  // 9. the site repository refusing the token
  page = await mk(true); refuse = true; dialogs = [];
  await load(page, 'test-acly-graphml');
  await pick(page, 'test-acly-graphml', 'Publish'); await page.waitForTimeout(2000);
  ok('9. refused: said, with the repository', dialogs.length === 2 && /^Not published: the token may not write to the site repository/.test(dialogs[1]), dialogs.join(' | '));
  ok('9. nothing in the list', !(await rows(page)).some(function (x) { return ours(x); }));
  ok('no script error', !errs.length, errs.join(' | '));
  await b.close();
  console.log(bad ? bad + ' wrong' : 'all ok');
  process.exit(bad ? 1 : 0);
})();
