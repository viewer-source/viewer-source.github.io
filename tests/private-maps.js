// The owner's view of private maps (own.js privRead; the book's Own sites, piece 3): on a site whose _config.yml does not
// say publish: all, the build draws only the published copies; the owner, with a token, sees the data repository's maps
// too, read through GitHub's API and drawn in the browser, as maps of the site. GitHub played by this script (the data
// repository and the site repository in memory); the page served as such a site (its publish line taken out).
//   1. Without a token: the data repository's maps not in the list.
//   2. With a token: a GraphML, a CellDesigner and an SBGN-ML map of maps/ in the list, with the names and the group
//      their pages give, untagged, each drawn (its picture shown when chosen).
//      The text of its page (under its front matter) shown with it, as a built map's.
//   3. Its download is its file, under its own name.
//   4. Its menu: Rename map, Delete map and Move to website, as a map of the site.
//   5. Opened and moved in the editor: saved into its file in the data repository; its row and kept drawing follow from
//      the save itself (own.js privSaved): the maps/ listing not read again, the drawing kept the editor's of the saved text.
//   6. Move to website: public: and published: in the map's own page, nothing in the site repository, one row (tests/publish.js in full).
//   7. Reload: the drawings kept in this browser, no file read again; a page changed on GitHub read again (new name).
//   8. Disconnect: the private maps out of the list, their drawings out of this browser. A token refused at load lets
//      nothing go: the maps stay kept and listed.
//   9. A site with publish: all (the page as it is): the data repository's maps not added by the page.
//  10. Click data (piece 4, the build's branch click-data, atlas-data/<id>.<sha>.json): none before the branch has it
//      (a click on a molecule opens nothing); the branch written while the page is open, taken within the next read
//      (every 30 s), with no reload; then a click on a molecule of each map (GraphML, CellDesigner, SBGN-ML) shows its
//      name in the panel, at the place the browser drew it; after the map is edited its click data, of the file before,
//      is let go; after a reload no click data read again.
//  12. Extra downloads (maps/extra/<id>/, build.py extra): a map's Boolean model there (<id>-sbml.xml, SBML-qual) is in its
//      download row as Boolean model, its own file's bytes; a model of its id beside it in maps/ (<id>.sbml) is not the map (a drawing wins);
//      no file under maps/extra/ in the list as a map.
//  11. Click data no build is writing (a map pushed outside the editor): with none on the branch and no build queued or
//      running, the page starts the site's build once; a reload with the click data still missing starts none (at
//      most once in 20 minutes in a browser); a fresh browser while a build is running starts none; a save's own build
//      is the only one after a save (the page wrote in the last 15 minutes).
//   No script error.
//   node tests/private-maps.js [base address] [viewer folder: its editor served in place of the page's]
var mapAddr = require('./lib/map-id.js');
var settle = require('./lib/settle.js');   // waits for the page's pending work, the fixed time its limit
require('./lib/side-left.js');   // written for the Edit window in the list's place (Left)
var { chromium } = require('playwright'), crypto = require('crypto');
var base = process.argv[2] || 'https://viewer-source.github.io/?style=default-edit';
var local = process.argv[3], edNow = local ? require('./editor-now.js')(local) : null;   // a viewer folder: its editor served in place of the page's
var rowNow = local ? (require('fs').readFileSync(require('path').join(local, '_includes', 'atlas-app.html'), 'utf8').match(/^    if \(url\['Boolean model'\]\).*$/m) || [''])[0] : '';
var gitSha = function (t) { var b = Buffer.from(t, 'utf8'); return crypto.createHash('sha1').update(Buffer.concat([Buffer.from('blob ' + b.length + '\0'), b])).digest('hex'); };
(async function () {
  var b = await chromium.launch(), errs = [], dialogs = [], bad = 0;
  var ok = function (what, v, more) { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + what + (more && !v ? '  ' + more : '')); };
  var repos = {}, commits = {}, puts = [], gets = [], dispatched = 0, running = false, refuse = false, refuseData = false, setup2 = true, noFlag = false, served = 0;
  var R = function (k) { return repos[k] = repos[k] || { files: {}, trees: {}, n: 0 }; };
  var mk = async function (tok) {
    var ctx = await b.newContext(Object.assign({ viewport: { width: 1400, height: 900 } }, edNow ? { serviceWorkers: 'block' } : {})), page = await ctx.newPage();   // a local editor: no worker, which would serve the page's own
    page.on('pageerror', function (e) { errs.push(e.message); });
    page.on('dialog', function (d) { dialogs.push(d.message()); d.accept().catch(function () {}); });
    await page.route('https://api.github.com/**', async function (route) {
      var r = route.request(), u = new URL(r.url()), m = u.pathname.match(/^\/repos\/([^/]+\/[^/]+)(\/.*)?$/), meth = r.method();
      var json = function (s, x) { return route.fulfill({ status: s, contentType: 'application/json', body: JSON.stringify(x) }); };
      if (!m) return json(404, {});
      var key = /\.github\.io$/.test(m[1]) ? 'site' : 'data', G = R(key), rest = m[2] || '';
      if (meth !== 'GET' && !/dispatches$/.test(rest)) puts.push(key + ':' + meth + ':' + rest);
      if (meth === 'GET') gets.push(key + ':' + rest.split('?')[0]);
      if (refuseData && key === 'data') return json(401, { message: 'Bad credentials' });
      if (refuse && key === 'site') return json(403, { message: 'Resource not accessible by personal access token' });
      if (/dispatches$/.test(rest)) { if (key === 'site') dispatched++; return route.fulfill({ status: 204, body: '' }); }
      if (key === 'site' && /^\/actions\/workflows\/build\.yml\/runs$/.test(rest)) return json(200, { workflow_runs: [{ status: running ? 'in_progress' : 'completed' }] });
      if (rest === '/git/trees/click-data') {   // the build's branch in one read, its tree (own.js privRead; ?recursive=1)
        if (!G.click) return json(404, { message: 'Not Found' });
        return json(200, { tree: Object.keys(G.click).map(function (n) { return { path: 'atlas-data/' + n, type: 'blob', sha: gitSha(G.click[n]) }; }), truncated: false });
      }
      if (u.searchParams.get('ref') === 'click-data') {   // the build's branch of the data repository
        var C = G.click || {}, cn = rest.match(/^\/contents\/atlas-data(?:\/(.+))?$/);
        if (!G.click || !cn) return json(404, { message: 'No commit found for the ref click-data' });
        if (!cn[1]) return json(200, Object.keys(C).map(function (n) { return { name: n, path: 'atlas-data/' + n, type: 'file', sha: gitSha(C[n]) }; }));
        var cv = C[decodeURIComponent(cn[1])]; return cv == null ? json(404, { message: 'Not Found' }) : route.fulfill({ status: 200, contentType: 'text/plain', body: cv });
      }
      if (rest === '') return json(200, { permissions: { push: true } });
      var dir = rest.match(/^\/contents\/(maps|published)$/);
      if (dir) { var l = Object.keys(G.files).filter(function (p) { return p.indexOf(dir[1] + '/') === 0 && p.split('/').length === 2; }), sub = Object.keys(G.files).some(function (p) { return p.indexOf(dir[1] + '/extra/') === 0; }) ? [{ name: 'extra', path: dir[1] + '/extra', type: 'dir', sha: 'd' }] : []; return l.length || dir[1] === 'maps' ? json(200, l.map(function (p) { return { name: p.split('/')[1], path: p, type: 'file', sha: gitSha(G.files[p]) }; }).concat(sub)) : json(404, { message: 'Not Found' }); }
      if (rest === '/git/trees/main:maps/extra') return json(200, { tree: Object.keys(G.files).filter(function (p) { return p.indexOf('maps/extra/') === 0; }).map(function (p) { return { path: p.slice(11), type: 'blob', sha: gitSha(G.files[p]) }; }), truncated: false });   // 12. the extras' tree (?recursive=1)
      var bl = rest.match(/^\/git\/blobs\/([0-9a-f]{40})$/);
      if (bl) { var bp = Object.keys(G.files).filter(function (p) { return gitSha(G.files[p]) === bl[1]; })[0]; return bp ? json(200, { sha: bl[1], content: Buffer.from(G.files[bp]).toString('base64'), encoding: 'base64' }) : json(404, { message: 'Not Found' }); }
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
    await page.route(new URL(base).origin + '/**', async function (route) {   // the page as a site with or without publish: all serves it, whichever the site is (by its origin: a pattern from the address with ?style= in it never matched)
      if (route.request().resourceType() !== 'document') return route.continue();
      served++;
      var r = await route.fetch(), t = await r.text(), re = /(var PUBLISH_ALL = !!CLOSED \|\| ONE_REPO \|\| )(null|"[^"]*")( === 'all')/;
      if (!re.test(t)) noFlag = true;
      if (rowNow && t.indexOf(rowNow) < 0) t = t.replace("    if (url.Annotation) dl.appendChild(file('Data'", rowNow + "\n    if (url.Annotation) dl.appendChild(file('Data'");   // 12: the download row's Boolean model, the working tree's, on a page released before it
      return route.fulfill({ response: r, body: t.replace(re, function (x, a, v, c) { return a + (setup2 ? 'null' : '"all"') + c; }) });
    });
    if (edNow) await page.route('**/editor/editor.js*', function (r) { r.fulfill({ status: 200, contentType: 'application/javascript', body: edNow }); });   // after the page's route, which lets other files through
    await page.addInitScript(function () {   // 5: the website note (keepBar siteAsk) counted whenever it comes, however briefly
      window.__siteNote = 0;
      new MutationObserver(function (l) { l.forEach(function (r) { r.addedNodes.forEach(function (n) { if (n.nodeType === 1 && (n.matches('.m2-sitewarn') || n.querySelector('.m2-sitewarn'))) window.__siteNote++; }); }); }).observe(document, { childList: true, subtree: true });
    });
    await page.goto(base, { waitUntil: 'load' });
    if (tok) await page.evaluate(function () { localStorage.setItem('atlas-edit-token', 'test-token'); localStorage.setItem('atlas-space', 'mine'); });   // the owner's maps are in the GitHub tab
    return page;
  };
  var list = async function (page) { if (!(await page.$('#m2-list .m2-map:visible'))) await page.click('.m2-ri[data-win="list"]'); await page.waitForSelector('#m2-list .m2-map', { state: 'visible', timeout: 30000 }); };
  var load = async function (page, h) { await page.goto(await mapAddr.url(base + '#' + h), { waitUntil: 'load' }); await page.waitForSelector('.m2-ri[data-win="edit"]', { state: 'attached', timeout: 30000 }); await settle(page, 3000); await list(page); };
  var menuOf = async function (page, id) {
    await list(page); var row = await page.$('#m2-list .m2-map[data-key~="' + id + '"]'); await row.scrollIntoViewIfNeeded(); await row.click({ button: 'right' }); await settle(page, 300);
    var l = await page.$$eval('.m2-cx[role="menu"] > *', function (l) { return l.map(function (x) { return x.tagName === 'BUTTON' ? x.textContent.trim() : x.classList.contains('m2-cx-sub') ? x.firstChild.textContent.trim() : '|'; }); });
    await page.keyboard.press('Escape'); await settle(page, 200); return l;
  };
  var pick = async function (page, id, item) { await list(page); var row = await page.$('#m2-list .m2-map[data-key~="' + id + '"]'); await row.scrollIntoViewIfNeeded(); await row.click({ button: 'right' }); await settle(page, 300); await page.click('.m2-cx button:text-is("' + item + '")'); await settle(page, 3000); };
  var rows = function (page) { return page.$$eval('#m2-list .m2-map:not(.m2-binned)', function (l) { return l.map(function (x) { var t = x.querySelector('.m2-draft'); return { id: x.dataset.stem, group: x.dataset.group || '', name: x.querySelector('.m2-name').textContent, tag: t ? t.textContent : '' }; }); }); };
  // the page opened afresh (a goto to its own address with a hash only would not load it again)
  load = async function (page) { await page.reload({ waitUntil: 'load' }); await page.waitForSelector('.m2-ri[data-win="edit"]', { state: 'attached', timeout: 30000 }); await settle(page, 3000); await list(page); };
  var D = function () { return R('data').files; };
  // the owner's maps kept in this browser (own.js privKeep): under private-maps the ids, each map its own record private-maps:<id>
  // (one value per map since the GitHub reads fix; before, every map in one record's maps); a read that fails answers null, never hangs
  var recOf = function (pg, id) { return pg.evaluate(function (id) { return new Promise(function (res) { var r = indexedDB.open('atlas-edit-drafts', 3); r.onerror = function () { res(null); }; r.onsuccess = function () { try { var q = r.result.transaction('folder', 'readonly').objectStore('folder').get('private-maps' + (id ? ':' + id : '')); q.onsuccess = function () { r.result.close(); res(q.result || null); }; q.onerror = function () { res(null); }; } catch (e) { res(null); } }; }); }, id || ''); };
  var stored = async function (page) { var k = await recOf(page, ''); return k ? (k.ids || []).slice().sort() : null; };
  // the data repository: three maps of maps/ (files of the demo), their pages naming them into a group of their own
  var tp = await b.newPage(), get = function (u) { return tp.evaluate(function (u) { return fetch(u).then(function (r) { return r.text(); }); }, new URL(u, base).href); };
  await tp.goto(base, { waitUntil: 'load' });
  var gml = await get('/downloads/test-acly-graphml.graphml'), cdx = await get('/downloads/test-aspirin-celldesigner.xml');
  var sbe = { downloads: [{ url: '/downloads/test-colour-glycolysis-sbgn.sbgn' }] };   // an SBGN-ML map of the demo's own
  var sbx = sbe ? await get(sbe.downloads[0].url) : '';
  var clickOf = { 'priv-one': await get('/atlas-data/test-acly-graphml.json'), 'priv-two': await get('/atlas-data/test-aspirin-celldesigner.json'), 'priv-three': await get('/atlas-data/test-colour-glycolysis-sbgn.json') };   // the build's click data of the very files
  await tp.close();
  var page0 = function (t, g) { return '---\ntitle: ' + JSON.stringify(t) + '\ntopic: ' + JSON.stringify(t) + '\ngroup: ' + JSON.stringify(g) + '\norder: 1\n---\n'; };
  Object.assign(R('data').files, { 'maps/priv-one.graphml': gml, 'maps/priv-one.md': page0('Private one', 'Private work') + 'A text under the map.\n\nSource: a paper. [doi:10.1/x](https://doi.org/10.1/x){:target="_blank" rel="noopener"}\n\n## References\n\n1. First reference.\n1. Second reference.\n',
    'maps/priv-two.xml': cdx, 'maps/priv-two.md': page0('Private two', 'Private work') });
  if (sbx) Object.assign(R('data').files, { 'maps/priv-three.sbgn': sbx, 'maps/priv-three.md': page0('Private three', 'Private work') });
  var ids = ['priv-one', 'priv-two'].concat(sbx ? ['priv-three'] : []);
  ok('setup: an SBGN-ML map of the site to copy', !!sbx);

  // 1. without a token
  var page = await mk(false), page2;
  await load(page, '');
  ok('the page served without publish: all', served > 0 && !noFlag, 'served ' + served);   // the line found and set
  ok('1. no private map without a token', !(await rows(page)).some(function (x) { return /^priv-/.test(x.id); }));
  await page.context().close();

  // 2. with a token
  page = await mk(true);
  await load(page, ''); await settle(page, 4000);
  var L = (await rows(page)).filter(function (x) { return /^priv-/.test(x.id); });
  ok('2. the three private maps in the list', L.map(function (x) { return x.id; }).sort().join() === ids.slice().sort().join(), JSON.stringify(L));
  ok('2. their names and group from their pages, untagged', L.every(function (x) { return x.group === 'Private work' && /^Private (one|two|three)$/.test(x.name) && !x.tag; }), JSON.stringify(L));
  for (var i = 0; i < ids.length; i++) {
    await page.click('#m2-list .m2-map[data-key~="' + ids[i] + '"] .m2-name'); await settle(page, 2500);
    var pic = await page.evaluate(function () { var i = Array.prototype.filter.call(document.querySelectorAll('#m2-stage img, #m2-map img, img'), function (x) { return x.src.indexOf('blob:') === 0 && x.naturalWidth > 0 && x.getBoundingClientRect().width > 200; })[0]; return i ? i.naturalWidth : 0; });
    ok('2. ' + ids[i] + ' drawn when chosen', pic > 0);
    var tx = await page.evaluate(function () { var b = document.getElementById('m2-text'); return { t: b.textContent, a: (b.querySelector('a') || {}).href || '', ol: Array.prototype.map.call(b.querySelectorAll('ol > li'), function (x) { return x.textContent; }).join('|') }; });
    if (ids[i] === 'priv-one') ok('2. its page\'s text shown with the map, its link a link', /A text under the map\./.test(tx.t) && /Source: a paper\./.test(tx.t) && tx.a === 'https://doi.org/10.1/x' && !/\{:/.test(tx.t), JSON.stringify(tx));
    if (ids[i] === 'priv-one') ok('2. its numbered References a list, one item each', tx.ol === 'First reference.|Second reference.', JSON.stringify(tx));
    else ok('2. ' + ids[i] + ': a page with no text, none shown', !tx.t.trim(), JSON.stringify(tx));
  }
  // 3. downloads
  var dl = await page.evaluate(function () { return Array.prototype.map.call(document.querySelectorAll('a[download], a[href^="blob:"]'), function (a) { return (a.getAttribute('download') || '') + '|' + a.getAttribute('href'); }); });
  ok('3. the map\'s download its file under its own name', dl.some(function (x) { return /\/priv-(one|two|three)\.(graphml|xml|sbgn)/.test(x); }), dl.join(' ; '));
  // 11. the build started for click data no build is writing
  ok('11. no click data and no build on its way: the site\'s build started once', dispatched === 1 && gets.indexOf('site:/actions/workflows/build.yml/runs') >= 0, 'started ' + dispatched);
  await load(page); await settle(page, 4000);
  ok('11. a reload with the click data still missing: no second build (once in 20 minutes)', dispatched === 1, 'started ' + dispatched);
  running = true;
  var page11 = await mk(true); await load(page11, ''); await settle(page11, 6000);
  ok('11. a fresh browser while a build is running: none started', dispatched === 1, 'started ' + dispatched);
  await page11.context().close(); running = false;
  // 10. click data: a molecule of the map shown clicked at its box's centre, the panel read
  var clickNode = async function (page, id) {
    await page.click('#m2-list .m2-map[data-key~="' + id + '"] .m2-name'); await settle(page, 2500);
    var n = JSON.parse(clickOf[id]).nodes.filter(function (x) { return x.label && x.class !== 'Process' && x.box[2] > 20 && !/</.test(x.label); })[0];
    await page.evaluate(function () { var s = document.querySelector('.m2-zoom-fit, [data-act="fit"]'); if (s) s.click(); });
    var at = await page.evaluate(function (b) {
      var i = Array.prototype.filter.call(document.querySelectorAll('img'), function (x) { return x.src.indexOf('blob:') === 0 && x.naturalWidth > 0 && x.getBoundingClientRect().width > 200; })[0];
      if (!i) return null; var r = i.getBoundingClientRect(), k = r.width / i.naturalWidth;
      return [r.left + (b[0] + b[2] / 2) * k, r.top + (b[1] + b[3] / 2) * k];
    }, n.box);
    if (!at) return { label: n.label, text: '(no picture)' };
    await page.mouse.click(at[0], at[1]); await settle(page, 900);
    var t = await page.evaluate(function () { var i = document.getElementById('m2-info'); return i && i.getBoundingClientRect().width > 0 ? i.textContent : ''; });
    await page.keyboard.press('Escape'); await settle(page, 200);
    return { label: n.label, text: t };
  };
  var c0 = await clickNode(page, 'priv-one');
  ok('10. no click data before the build wrote it: the panel shows nothing', c0.text.indexOf(c0.label) < 0, c0.label + ' | ' + c0.text.slice(0, 120));
  ok('10. the branch asked for', gets.some(function (g) { return g === 'data:/git/trees/click-data'; }), gets.filter(function (g) { return /atlas/.test(g); }).join());
  R('data').click = {};
  ids.forEach(function (id) { var ext = id === 'priv-one' ? '.graphml' : id === 'priv-two' ? '.xml' : '.sbgn'; R('data').click[id + '.' + gitSha(D()['maps/' + id + ext]) + '.json'] = clickOf[id]; });
  R('data').click['priv-gone.0000000000000000000000000000000000000000.json'] = '{"nodes":[],"lines":[]}';   // a map no longer there: taken by none
  await settle(page, 34000);
  for (var c = 0; c < ids.length; c++) {
    var c1 = await clickNode(page, ids[c]);
    ok('10. ' + ids[c] + ': its click data taken without a reload, a molecule shows its name', !!c1.label && c1.text.indexOf(c1.label) >= 0, c1.label + ' | ' + c1.text.slice(0, 120));
  }
  // 4. menu
  var M = await menuOf(page, 'priv-one');
  ok('4. Rename map, Delete map, Move to website on a private map', ['Rename map', 'Delete map', 'Move to website'].every(function (x) { return M.indexOf(x) >= 0; }), M.join(' / '));
  // 5. edited: saved into maps/priv-one.graphml
  await page.click('#m2-list .m2-map[data-key~="priv-one"] .m2-name'); await settle(page, 2000);
  await page.click('.m2-ri[data-win="edit"]'); await settle(page, 5000);
  var svgOf = async function () { var m = await recOf(page, 'priv-one'); return m ? m.svg : null; };
  var svg0 = await svgOf();
  puts = []; gets = [];
  await page.evaluate(function () { localStorage.removeItem('atlas-click-build'); });   // 11: only the page's recent write keeps it from starting one
  var d5 = dispatched;
  var cv = await page.$('#m2-stage svg, #m2-stage canvas, #m2-map svg'), bb = cv && await cv.boundingBox();
  if (bb) await page.mouse.click(bb.x + bb.width / 2, bb.y + bb.height / 2);
  await page.keyboard.press('Control+a'); await settle(page, 300);
  for (var k = 0; k < 3; k++) { await page.keyboard.press('ArrowRight'); await settle(page, 100); }
  await settle(page, 8000);
  ok('11. after the save one build, the save\'s own (the page wrote in the last 15 minutes)', dispatched - d5 === 1, 'started ' + (dispatched - d5));
  ok('5. the move saved into maps/priv-one.graphml of the data repository', puts.some(function (p) { return p === 'data:PUT:/contents/maps/priv-one.graphml'; }) && D()['maps/priv-one.graphml'] !== gml, puts.join());
  var m5 = await recOf(page, 'priv-one'), kept5 = m5 ? m5.sha : null;
  ok('5. after the save the maps/ listing not read again (the save gives the row)', gets.indexOf('data:/contents/maps') < 0, gets.join());
  // a save's own version is not kept in this browser: GitHub's listing may name the one before for a while (own.js privKeep,
  // the GitHub reads fix); the record stays the listed version until a listing names the save (checked after the reload, 7)
  var svg5 = await svgOf();
  ok('5. after the save: its kept record still the listed version (the save\'s own kept once listed)', kept5 === gitSha(gml) && svg5 === svg0, kept5);
  if (sbx) {   // an SBGN-ML map of the owner's: its editing starts after a moment between view and editing, the editor's map already current
    await page.click('.m2-ri[data-win="list"]'); await settle(page, 1500);
    await page.click('#m2-list .m2-map[data-key~="priv-three"] .m2-name'); await settle(page, 2500);
    if (!(await page.$('.m2-editing'))) await page.click('.m2-ri[data-win="edit"]');
    await settle(page, 5000);
  }
  ok('5. no website note on the owner\'s private maps while editing them', (await page.evaluate(function () { return window.__siteNote; })) === 0, 'shown ' + (await page.evaluate(function () { return window.__siteNote; })) + ' times');
  await page.click('.m2-ri[data-win="list"]'); await settle(page, 1500);
  // 6. Move to website
  await pick(page, 'priv-two', 'Move to website'); await settle(page, 2500);
  // one public version per map (tests/publish.js in full): two lines in the map's own page, nothing in the site repository
  var pf = Object.keys(R('site').files).filter(function (p) { return p.indexOf('published/') === 0; }).sort();
  ok('6. Move to website: nothing written to the site repository', !pf.length, pf.join());
  ok('6. its page says public: and published:', /^public: "private-two"$/m.test(R('data').files['maps/priv-two.md'] || '') && /^published: "/m.test(R('data').files['maps/priv-two.md'] || ''), R('data').files['maps/priv-two.md']);
  ok('6. still one row', (await rows(page)).filter(function (x) { return x.id === 'priv-two'; }).length === 1);
  // 7. reload: kept drawings; a changed page read again
  ok('7. the drawings kept in this browser', JSON.stringify(await stored(page)) === JSON.stringify(ids.slice().sort()), JSON.stringify(await stored(page)));
  R('data').files['maps/priv-three.md'] = page0('Private three renamed', 'Private work');
  if (!sbx) R('data').files['maps/priv-two.md'] = page0('Private three renamed', 'Private work');
  gets = [];
  await load(page, ''); await settle(page, 5000);
  var raw = gets.filter(function (g) { return /^data:\/contents\/maps\/priv-/.test(g); });
  var changedOne = sbx ? 'priv-three' : 'priv-two';
  ok('7. after a reload only the changed map read again', raw.every(function (g) { return g.indexOf(changedOne) >= 0 || g.indexOf('priv-one') >= 0; }) && !raw.some(function (g) { return /priv-two\.xml$/.test(g) && sbx; }), raw.join());
  var m7 = await recOf(page, 'priv-one'), c7 = await recOf(page, 'priv-two'), svg7 = m7 && m7.svg;
  ok('7. after a reload: priv-one kept as the saved file, its drawing the moved one', !!m7 && m7.sha === gitSha(D()['maps/priv-one.graphml']) && !!svg7 && svg7 !== svg0 && / width="[\d.]+" height="[\d.]+"/.test(svg7), m7 && m7.sha);
  ok('10. after the reload the click data of the file before let go, the other map\'s kept', !!m7 && !m7.click && !!c7 && !!c7.click, JSON.stringify([!!(m7 && m7.click), !!(c7 && c7.click)]));
  ok('10. after a reload no click data read again', !gets.some(function (g) { return /^data:\/contents\/atlas-data\//.test(g); }), gets.filter(function (g) { return /atlas-data/.test(g); }).join());
  var r7 = await rows(page);
  ok('7. its new name shown', r7.some(function (x) { return x.id === changedOne && x.name === 'Private three renamed'; }), JSON.stringify(r7.filter(function (x) { return /^priv-/.test(x.id); })));
  // 7b. an address naming a private map, after a reload
  // published at 6, so it has its short ID, the only address the page reads for it (book/map-identity.md, The address is the ID alone)
  var id7 = (/^map-id: "([0-9a-z]{6,})"$/m.exec(R('data').files['maps/priv-two.md'] || '') || [])[1], a7 = '#' + (id7 || 'priv-two');
  await page.goto(base + a7, { waitUntil: 'load' }); await page.reload({ waitUntil: 'load' }); await settle(page, 8000);
  var h7 = await page.evaluate(function () { return location.hash; });
  var pic7 = await page.evaluate(function () { return Array.prototype.some.call(document.querySelectorAll('img'), function (x) { return x.src.indexOf('blob:') === 0 && /priv-two\.svg/.test(x.src) && x.getBoundingClientRect().width > 200; }); });
  ok('7. #priv-two by its ID after a reload: that map shown', !!id7 && h7 === a7 && pic7, a7 + ' ' + h7);
  // 8. Disconnect
  await page.evaluate(function () { var t = document.querySelector('#m2-ed-gh-off'); if (t) t.click(); });
  await settle(page, 800);
  var sw = await page.$$eval('.m2-ask-opt b', function (l) { return l.map(function (x) { return x.textContent.trim(); }); });
  if (await page.$('.m2-ask-yes')) {   // Work in this browser: the maps copied here, then the token goes
    await page.click('.m2-ask-yes'); await page.waitForSelector('.m2-ask-done:not([hidden])', { timeout: 60000 }).catch(function () {});
    await page.click('.m2-ask-ok').catch(function () {});
  }
  await settle(page, 3000);
  var tokenGone = await page.evaluate(function () { return !localStorage.getItem('atlas-edit-token'); });
  ok('8. disconnected (the switch window)', tokenGone, sw.join(' / '));
  ok('8. the private maps out of the list', !(await rows(page)).some(function (x) { return /^priv-/.test(x.id) && x.tag !== 'public'; }), JSON.stringify((await rows(page)).filter(function (x) { return /^priv-/.test(x.id); })));
  ok('8. their drawings out of this browser', (await stored(page)) === null, JSON.stringify(await stored(page)));
  // 8b. a token GitHub refuses at page load
  page2 = await mk(true);
  await load(page2, ''); await settle(page2, 4000);
  ok('8. connected again: the drawings kept', JSON.stringify(await stored(page2)) === JSON.stringify(ids.slice().sort()));
  refuseData = true;
  await page2.reload({ waitUntil: 'load' }); await settle(page2, 6000);
  // a refused token lets nothing go: the kept maps stay in this browser and in the list, the list's first line says why
  // (own.js privRead, core.js listFailSet); Disconnect alone lets them go (above)
  ok('8. a token refused at load: the private maps still kept in this browser', JSON.stringify(await stored(page2)) === JSON.stringify(ids.slice().sort()), JSON.stringify(await stored(page2)));
  ok('8. and still in the list', (await rows(page2)).some(function (x) { return /^priv-/.test(x.id) && x.tag !== 'public'; }), JSON.stringify((await rows(page2)).filter(function (x) { return /^priv-/.test(x.id); })));
  refuseData = false;
  await page2.context().close();
  await page.context().close();
  // 12. extra downloads: priv-three (SBGN-ML) with its Boolean model in maps/extra/ and a model of its id beside it
  var tp12 = await b.newPage(); await tp12.goto(base, { waitUntil: 'load' });
  var model = await tp12.evaluate(function (u) { return fetch(u).then(function (r) { return r.ok ? r.text() : ''; }); }, new URL('/downloads/sbml-sbmlnetwork-repressilator.xml', base).href);   // an SBML model the site draws (the group SBML)
  await tp12.close();
  ok('12. setup: an SBML model of the site to put beside the map', /<sbml\b/.test(model));
  var qual = '<?xml version="1.0" encoding="UTF-8"?>\n<sbml xmlns="http://www.sbml.org/sbml/level3/version1/core" xmlns:qual="http://www.sbml.org/sbml/level3/version1/qual/version1" level="3" version="1" qual:required="true">\n<model id="m"><qual:listOfQualitativeSpecies/></model></sbml>\n';
  Object.assign(R('data').files, { 'maps/extra/priv-three/priv-three-sbml.xml': qual, 'maps/priv-three.sbml': model, 'maps/extra/priv-three/priv-five.sbgn': sbx });
  page = await mk(true);
  await load(page, ''); await settle(page, 6000);
  var r12 = (await rows(page)).filter(function (x) { return /^priv-/.test(x.id); });
  ok('12. no file under maps/extra/ in the list', !r12.some(function (x) { return /priv-five|-sbml$/.test(x.id); }), JSON.stringify(r12));
  await page.click('#m2-list .m2-map[data-key~="priv-three"] .m2-name'); await settle(page, 3000);
  var dl12 = await page.$$eval('#m2-downloads a', function (l) { return l.map(function (a) { return { t: a.textContent.trim(), h: a.getAttribute('href') || '', d: a.getAttribute('download') || '' }; }); });
  ok('12. priv-three drawn from its SBGN-ML file, not the model beside it', dl12.length && /SBGN-ML/.test(dl12[0].t) && /priv-three\.sbgn$/.test(dl12[0].h), JSON.stringify(dl12));
  var x12 = dl12.filter(function (x) { return /priv-three-sbml\.xml$/.test(x.h); })[0];
  ok('12. its Boolean model in the download row', !!x12 && /^Boolean model/.test(x12.t), JSON.stringify(dl12));
  var b12 = x12 ? await page.evaluate(function (u) { return fetch(u.split('#')[0]).then(function (r) { return r.text(); }); }, x12.h) : '';
  ok('12. the download is the file itself', b12 === qual, b12.length + ' / ' + qual.length);
  await page.context().close();
  ['maps/extra/priv-three/priv-three-sbml.xml', 'maps/priv-three.sbml', 'maps/extra/priv-three/priv-five.sbgn'].forEach(function (k) { delete R('data').files[k]; });
  // 9. a site with publish: all
  setup2 = false;
  page = await mk(true);
  await page.evaluate(function () { localStorage.setItem('atlas-space', 'site'); });   // the Website tab: the GitHub tab holds the data repository's maps on any site
  await load(page, ''); await settle(page, 4000);
  ok('9. the page served with publish: all', !noFlag && await page.evaluate(function () { return /PUBLISH_ALL = [^;]*"all" === 'all'/.test(document.documentElement.innerHTML); }));
  ok('9. publish: all: the Website tab gets no map the build did not draw', !(await rows(page)).some(function (x) { return /^priv-/.test(x.id) && x.tag !== 'public'; }), JSON.stringify((await rows(page)).filter(function (x) { return /^priv-/.test(x.id); })));
  await page.context().close();
  ok('no script error', !errs.length, errs.join(' | '));
  await b.close();
  console.log(bad ? bad + ' wrong' : 'all ok');
  process.exit(bad ? 1 : 0);
})();
