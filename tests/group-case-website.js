// A group renamed in the owner's Website tab, only its case changed: the Website rows of published maps whose public
// version is kept at a commit took their group from the build, so the group split into two headings differing in case,
// one of them without Rename folder, and rows moved between them. The site's data played here: three maps of the group
// Case test, each published at a commit.
//   1. Website: one heading Case test, three rows under it.
//   2. Rename folder on its menu, typed Case Test, a click on a map row ends it: one heading Case
//      Test, the three rows under it, no heading Case test left, every page on GitHub given Case Test.
//   3. The heading's menu offers Rename folder, which opens the name field again.
//   4. The groups and the rows keep their order through the rename.
//   5. The GitHub tab: the groups in the order they had before the rename. No script error.
//   node tests/group-case-website.js [base address]   (PAGE=<built page>: served in place of the site's root page)
var mapAddr = require('./lib/map-id.js');
var settle = require('./lib/settle.js');   // waits for the page's pending work, the fixed time its limit
require('./lib/side-left.js');
var { chromium } = require('playwright'), crypto = require('crypto'), fs = require('fs');
var Q = '?style=site-and-my-maps', base = process.argv[2] || 'https://viewer-source.github.io/';
var gitSha = function (t) { var b = Buffer.from(t, 'utf8'); return crypto.createHash('sha1').update(Buffer.concat([Buffer.from('blob ' + b.length + '\0'), b])).digest('hex'); };
var G0 = 'Case test', G1 = 'Case Test', C0 = 'a'.repeat(40);
var IDS = ['casetest-a', 'casetest-b', 'casetest-c'], PNS = ['casetest-pub-a', 'casetest-pub-b', 'casetest-pub-c'];
var page0 = function (title, g, pn) { return '---\ntitle: "' + title + '"\ntopic: "' + title + '"\ngroup: "' + g + '"\norder: 1\npublic: "' + pn + '"\npublished: "' + C0 + '"\n---\nText.\n'; };
(async function () {
  var b = await chromium.launch(), errs = [], bad = 0;
  var ok = function (what, v, more) { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + what + (more && !v ? '  ' + more : '')); };
  var text = await (await fetch(base + 'downloads/test-glycolysis-celldesigner.xml')).text();
  var idx = await (await fetch(base + 'index.json')).json(), tpl = idx.filter(function (x) { return x.id === 'test-glycolysis-celldesigner'; })[0];
  var F = {}, head = C0, n = 0, trees = {};
  IDS.forEach(function (id, i) { F['maps/' + id + '.xml'] = text; F['maps/' + id + '.md'] = page0('Case test ' + i, G0, PNS[i]); });
  var extra = PNS.map(function (pn, i) { return Object.assign({}, tpl, { id: pn, stem: pn, title: 'Case test ' + i, topic: 'Case test ' + i, group: G0, tag: 'public', published: true, publicAt: C0, editPath: '', order: i + 1 }); });
  var ctx = await b.newContext({ viewport: { width: 1400, height: 900 } }), page = await ctx.newPage();
  page.on('pageerror', function (e) { errs.push(e.message); });
  if (process.env.PAGE) await page.route(function (u) { return u.origin + u.pathname === base.replace(/\/$/, '') + '/'; }, function (r) { r.fulfill({ status: 200, contentType: 'text/html', body: fs.readFileSync(process.env.PAGE, 'utf8') }); });
  await page.route('**/index.json*', async function (route) { var r = await route.fetch(), l = await r.json(); route.fulfill({ response: r, contentType: 'application/json', body: JSON.stringify(extra.concat(l)) }); });   // first, so a group that moved to the end would show
  await page.route('https://api.github.com/**', async function (route) {
    var r = route.request(), u = new URL(r.url()), m = u.pathname.match(/^\/repos\/([^/]+\/[^/]+)(\/.*)?$/), meth = r.method();
    var json = function (s, x) { return route.fulfill({ status: s, contentType: 'application/json', body: JSON.stringify(x) }); };
    if (!m || /\.github\.io$/.test(m[1])) return json(404, {});
    var rest = m[2] || '';
    if (rest === '') return json(200, { permissions: { push: true } });
    if (rest === '/git/ref/heads/main') return json(200, { object: { sha: head } });
    if (/^\/git\/commits\//.test(rest) && meth === 'GET') return json(200, { sha: head, tree: { sha: 't-' + head } });
    if (rest === '/git/trees' && meth === 'POST') { var ts = 'tree' + (++n); trees[ts] = JSON.parse(r.postData()).tree; return json(201, { sha: ts }); }
    if (rest === '/git/commits' && meth === 'POST') { var cs = 'c' + (++n); trees[cs] = trees[JSON.parse(r.postData()).tree]; return json(201, { sha: cs }); }
    if (rest === '/git/refs/heads/main') { head = JSON.parse(r.postData()).sha; (trees[head] || []).forEach(function (x) { if (x.content != null) F[x.path] = x.content; }); return json(200, { object: { sha: head } }); }
    if (rest === '/contents/maps') return json(200, Object.keys(F).map(function (p) { return { name: p.split('/')[1], path: p, type: 'file', sha: gitSha(F[p]) }; }));
    var cf = rest.match(/^\/contents\/(.+)$/), p = cf && decodeURIComponent(cf[1]);
    if (p && F[p] != null) return /raw/.test(r.headers().accept || '') ? route.fulfill({ status: 200, contentType: 'text/plain', body: F[p] }) : json(200, { sha: gitSha(F[p]), content: Buffer.from(F[p]).toString('base64') });
    if (meth !== 'GET') return json(201, { sha: 'x' + (++n) });
    return json(404, { message: 'Not Found' });
  });
  await page.goto(base + Q, { waitUntil: 'load' });
  await page.evaluate(function () { localStorage.setItem('atlas-edit-token', 'test-token'); localStorage.setItem('atlas-space', 'site'); localStorage.setItem('atlas-show-hidden', '1'); });
  await page.goto('about:blank'); await page.goto(await mapAddr.url(base + Q + '#' + PNS[0]), { waitUntil: 'load' });
  await page.waitForSelector('#m2-list .m2-map[data-key~="' + PNS[1] + '"]', { state: 'attached', timeout: 30000 }).catch(function () {});
  await settle(page, 3000);
  if (!(await page.$('#m2-list .m2-map[data-key~="' + PNS[1] + '"]:visible'))) { await page.click('.m2-ri[data-win="list"]').catch(function () {}); await settle(page, 800); }
  var H = function (g) { return '#m2-list .m2-group[data-group="' + g + '"]'; };
  var rows = function () { return page.$$eval('#m2-list .m2-map', function (l) { return l.map(function (x) { return x.dataset.stem + '@' + x.dataset.group; }).filter(function (s) { return /^casetest-pub/.test(s); }).join(' '); }); };
  var heads = function () { return page.$$eval('#m2-list .m2-group[data-group]', function (l) { return l.map(function (x) { return x.dataset.group; }).filter(function (g) { return /^case test$/i.test(g); }).join(' | '); }); };
  var under = function (g) { return PNS.map(function (pn) { return pn + '@' + g; }).join(' '); };
  var order = function () { return page.$$eval('#m2-list .m2-group[data-group]', function (l) { return l.map(function (x) { return x.dataset.group.toLowerCase(); }).join(' | '); }); };
  var tab = async function (sp) { await page.click('#m2-list .m2-space-sw button[data-space="' + sp + '"]'); await settle(page, 2000); };
  await tab('mine'); var ghBefore = await order(); await tab('site');
  // 1
  var before = await rows(), gBefore = await order();
  ok('1. one heading ' + G0, (await heads()) === G0, await heads());
  ok('1. three rows under it', before === under(G0), before);
  // 2
  var name = async function (g) { await page.click(H(g), { button: 'right' }); await settle(page, 400); await page.evaluate(function () { var x = Array.prototype.filter.call(document.querySelectorAll('.m2-cx button'), function (b) { return b.firstChild && b.firstChild.textContent.trim() === 'Rename folder'; })[0]; if (x) x.click(); }); await settle(page, 800); return page.$('#m2-list input.m2-group-edit'); };   // Rename folder on its menu (renaming by the menu only)
  var f = await name(G0);
  ok('2. the name field open', !!f);
  if (f) { await page.keyboard.press('Meta+A'); await page.keyboard.press('Control+A'); await page.keyboard.type(G1); }
  await page.click('#m2-list .m2-map[data-key~="' + PNS[1] + '"]'); await settle(page, 3000);
  var after = await rows();
  ok('2. one heading ' + G1, (await heads()) === G1, await heads());
  ok('2. the three rows under it', after === under(G1), after);
  var pages = IDS.map(function (id) { return (/^group: "(.*)"$/m.exec(F['maps/' + id + '.md']) || [])[1]; });
  ok('2. every page given ' + G1, pages.every(function (g) { return g === G1; }), pages.join(', '));
  // 3
  var items = [];
  if (await page.$(H(G1))) { await page.click(H(G1), { button: 'right' }); await settle(page, 400); items = await page.$$eval('.m2-cx button', function (l) { return l.map(function (x) { return x.firstChild ? x.firstChild.textContent.trim() : ''; }); }); await page.keyboard.press('Escape'); await settle(page, 300); }
  ok('3. Rename folder in the heading\'s menu', items.indexOf('Rename folder') >= 0, items.join(' | '));
  var f2 = (await page.$(H(G1))) && await name(G1);
  ok('3. Rename folder opens the name field again', !!f2);
  if (f2) { await page.keyboard.press('Escape'); await settle(page, 500); }
  // 4
  var gAfter = await order();
  ok('4. the groups in the same order', gAfter === gBefore, gBefore + ' / ' + gAfter);
  ok('4. rows in the same order', after.replace(new RegExp('@' + G1, 'g'), '') === before.replace(new RegExp('@' + G0, 'g'), ''), before + ' / ' + after);
  // 5
  await tab('mine'); var ghAfter = await order();
  ok('5. GitHub: the groups in the same order', ghAfter === ghBefore, ghBefore + ' / ' + ghAfter);
  ok('no script error', !errs.length, errs.join(' | '));
  await b.close();
  console.log(bad ? bad + ' WRONG' : 'all ok');
  process.exit(bad ? 1 : 0);
})();
