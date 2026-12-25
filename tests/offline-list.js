// The list's outbox (editor/src/own.js opSend, opsDrain; outbox.js store ops): with a token, a change made in the list
// (Rename map, Cut and Paste, Delete map, Rename folder, Delete forever) is kept in this browser before it is sent, so a lost
// connection says no pop-up, the list keeps showing the change (also after a reload), one grey line and a cloud say it
// waits, and it goes to GitHub in the order made when the connection is back. GitHub is played by this script.
//   node tests/offline-list.js [base address] [--local]
// --local: the editor of the working tree routed into the live page.
// Parts: A three changes offline; B a reload offline keeps them; C the connection back sends them in order; D a group
// renamed offline; E Delete forever offline, kept through a reload; F the token refused; G a change GitHub refuses
// when sent later (its page gone meanwhile): let go, the list back as GitHub has it; I Restore offline; J a new map of the
// reader's made and renamed offline, sent once the connection is back; K what still needs the connection (Restore example
// maps, Make a copy of a site map not read): said once, nothing kept; H with nothing waiting, no line.
var mapAddr = require('./lib/map-id.js');
var settle = require('./lib/settle.js');   // waits for the page's pending work, the fixed time its limit
require('./lib/side-left.js');   // written for the Edit window in the list's place (Left)
var { chromium } = require('playwright'), crypto = require('crypto'), path = require('path'), clip = require('./lib/clip.js');
require('./lib/show-hidden.js');   // the group Tests, left out of the demo's list, shown again for the test
var M = require('./lib/messages.js');   // the editor's messages, wherever they are shown
var args = process.argv.slice(2), local = args.indexOf('--local') >= 0;
var base = args.filter(function (a) { return a[0] !== '-'; })[0] || 'https://viewer-source.github.io/';
var here = path.join(__dirname, '..');
var gitSha = function (t) { var b = Buffer.from(t, 'utf8'); return crypto.createHash('sha1').update(Buffer.concat([Buffer.from('blob ' + b.length + '\0'), b])).digest('hex'); };
var bad = 0;
function ok(what, v, more) { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + what + (more ? '  ' + more : '')); }
var GLY = 'test-glycolysis-graphml', MUS = 'test-glycogen-muscle-graphml', LIV = 'test-glycogen-liver-graphml';
(async function () {
  var b = await chromium.launch(), ctx = await b.newContext({ viewport: { width: 1400, height: 900 } }), page = await ctx.newPage();
  var S = { net: 'up', dialogs: [], errs: [], files: {}, blobs: {}, trees: {}, commits: 0, writes: [] }, f = S.files;
  page.on('pageerror', function (e) { S.errs.push(e.message); });
  page.on('dialog', function (d) { S.dialogs.push(d.message().replace(/\s+/g, ' ')); d.accept().catch(function () {}); });
  if (local) {
    var ed = require('./editor-now.js')(here);
    await page.route(/\/editor\/editor\.js/, function (r) { r.fulfill({ contentType: 'application/javascript', body: ed }); });
  }
  var pages = function () {
    f['maps/' + GLY + '.md'] = '---\ntitle: "Glycolysis"\ntopic: "Glycolysis"\ngroup: "Tests"\norder: 1\n---\n';
    f['maps/' + MUS + '.md'] = '---\ntitle: "Glycogen metabolism (muscle)"\ntopic: "Glycogen metabolism (muscle)"\ngroup: "Tests"\norder: 3\n---\n';
    f['maps/' + LIV + '.md'] = '---\ntitle: "Glycogen metabolism (liver)"\ntopic: "Glycogen metabolism (liver)"\ngroup: "Tests"\norder: 4\n---\n';
  };
  pages();
  await page.route('https://api.github.com/**', async function (route) {
    if (S.net === 'down') return route.abort('internetdisconnected');
    var r = route.request(), u = new URL(r.url()), m = u.pathname.match(/^\/repos\/[^/]+\/[^/]+(\/.*)?$/), rest = m ? m[1] || '' : '', meth = r.method();
    var json = function (s, o) { return route.fulfill({ status: s, contentType: 'application/json', body: JSON.stringify(o) }); };
    if (S.net === 'refused') return json(401, { message: 'Bad credentials' });
    if (!m) return json(404, {});
    if (/dispatches$/.test(rest)) return route.fulfill({ status: 204, body: '' });
    if (rest === '') return json(200, { permissions: { push: true } });
    if (meth !== 'GET') S.writes.push(meth + ' ' + rest.split('?')[0]);
    if (rest.split('?')[0] === '/contents/maps') return json(200, Object.keys(f).filter(function (p) { return /^maps\/[^/]+$/.test(p); }).map(function (p) { return { name: p.slice(5), path: p, type: 'file', sha: gitSha(f[p]) }; }));
    if (rest === '/git/blobs' && meth === 'POST') { var t = Buffer.from(JSON.parse(r.postData()).content, 'base64').toString('utf8'), s = gitSha(t); S.blobs[s] = t; return json(201, { sha: s }); }
    if (rest === '/git/ref/heads/main') return json(200, { object: { sha: 'c' + S.commits } });
    if (/^\/git\/commits\/c\d+$/.test(rest)) return json(200, { tree: { sha: 't' + S.commits } });
    if (rest === '/git/trees' && meth === 'POST') { var id = 'n' + Object.keys(S.trees).length; S.trees[id] = JSON.parse(r.postData()).tree; return json(201, { sha: id }); }
    if (rest === '/git/commits' && meth === 'POST') { var d0 = JSON.parse(r.postData()); S.trees['c:' + (S.commits + 1)] = S.trees[d0.tree]; return json(201, { sha: 'c' + (S.commits + 1) }); }
    if (rest === '/git/refs/heads/main' && meth === 'PATCH') {
      S.commits++; (S.trees['c:' + S.commits] || []).forEach(function (e) { if (e.sha === null) delete f[e.path]; else f[e.path] = e.content != null ? e.content : S.blobs[e.sha]; });
      return json(200, {});
    }
    var c = rest.match(/^\/contents\/(.+)$/);
    if (c && meth === 'PUT') {
      var p = decodeURIComponent(c[1]).split('?')[0], d = JSON.parse(r.postData());
      if (f[p] != null && d.sha && d.sha !== gitSha(f[p])) return json(409, { message: 'test: sha does not match' });
      f[p] = Buffer.from(d.content, 'base64').toString('utf8');
      return json(200, { content: { sha: gitSha(f[p]) } });
    }
    if (c) {
      var p2 = decodeURIComponent(c[1]).split('?')[0];
      if (f[p2] == null) {
        var mm = /^maps\/([^/]+)$/.exec(p2), pub = mm && !/\.md$/.test(p2) ? await ctx.request.get(new URL('/downloads/' + mm[1], base).href).catch(function () { return null; }) : null;
        if (pub && pub.ok()) f[p2] = await pub.text(); else return json(404, { message: 'Not Found' });
      }
      if (/raw/.test(r.headers().accept || '')) return route.fulfill({ status: 200, contentType: 'text/plain', body: f[p2] });
      return json(200, { sha: gitSha(f[p2]), content: Buffer.from(f[p2]).toString('base64') });
    }
    return json(404, { message: 'Not Found' });
  });
  await page.route('**/index.json*', async function (route) {   // the site's list as the test's GitHub has it before any change (no build runs)
    var res = await route.fetch(), list = JSON.parse(await res.text());
    // examples marked as the build marks them (setup 2's list has none, so Restore example maps would not be offered: K)
    list.forEach(function (m) { m.deleted = ''; if (/^maps\/.+\//.test(m.editPath || '')) m.pageless = true; if (/^test-(tag|srebp)-(graphml|celldesigner|sbgn)$/.test(m.id)) m.example = true; });
    route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(list) });
  });
  var listSel = function (id) { return '#m2-list .m2-map[data-key~="' + id + '"]'; };
  var toList = async function () { if (!(await page.$('#m2-list .m2-map:visible, #m2-list .m2-bin:visible, #m2-list .m2-spaces button:visible'))) await page.click('.m2-ri[data-win="list"]'); await page.waitForSelector('#m2-list .m2-map, #m2-list .m2-bin, #m2-list .m2-spaces button', { state: 'visible', timeout: 30000 }); };   // the GitHub tab may hold Deleted alone, or nothing but the tabs
  // with the Website and GitHub tabs (the owner connected) a row is under one of them, Deleted under GitHub: the other tab
  // chosen when the row is not in the one shown (Deleted opened there)
  var reach = async function (sel) {
    if (await page.$(sel)) return;
    var t = await page.$('button[data-space][aria-pressed="false"]'); if (!t) return;
    await toList(); await t.click(); await settle(page, 600);
    var h = await page.$eval('#m2-list .m2-bin', function (h) { return h.classList.contains('m2-shut'); }).catch(function () { return false; }); if (h) { await page.click('#m2-list .m2-bin'); await settle(page, 300); }
  };
  var menu = async function (sel, item) {
    await toList(); await reach(sel);
    await page.click(sel, { button: 'right' }); await settle(page, 300);
    var btn = await page.$('.m2-cx button:text-is("' + item + '")');
    if (!btn) { var have = await page.$$eval('.m2-cx button', function (l) { return l.map(function (x) { return x.textContent; }); }); await page.keyboard.press('Escape'); throw new Error('no item ' + item + ' (' + have.join(' / ') + ')'); }
    await btn.click(); await settle(page, 400);
  };
  var typeIn = async function (v) { await settle(page, 300); await page.keyboard.press('Control+A'); await page.keyboard.type(v); await page.keyboard.press('Enter'); await settle(page, 1500); };
  var nameOf = async function (id) { await reach(listSel(id)); return page.$eval(listSel(id) + ' .m2-name', function (x) { return x.textContent.trim(); }).catch(function () { return page.$eval('#m2-list .m2-map[data-key~="' + id + '"]', function (x) { return x.textContent.trim(); }).catch(function () { return '(gone)'; }); }); };
  var binned = async function (id) { await reach('#m2-list .m2-binned[data-key~="' + id + '"]'); return page.$('#m2-list .m2-binned[data-key~="' + id + '"]').then(function (x) { return !!x; }); };
  var shown = async function (id) { await reach(listSel(id)); return page.$(listSel(id)).then(function (x) { return !!x; }); };
  var groupOf = async function (id) { await reach(listSel(id) + ':not(.m2-binned)'); return page.$eval(listSel(id) + ':not(.m2-binned)', function (x) { var g = x.previousElementSibling; while (g && !g.classList.contains('m2-group') && !g.classList.contains('m2-bin')) g = g.previousElementSibling; return g ? (g.getAttribute('data-group') || g.textContent.trim()) : '(top)'; }).catch(function () { return '(gone)'; }); };
  var cloud = async function (id) { await reach(listSel(id)); return page.$(listSel(id) + ' .m2-cloud').then(function (x) { return !!x; }); };
  var line = function () { return page.$eval('#m2-list > .m2-wait', function (s) { return s.textContent; }).catch(function () { return ''; }); };
  var red = function () { return M.status(page); };
  // each change by the file names of its maps (opStems; a page's change its stem), as the list's keys are their IDs
  var ops = function () { return page.evaluate(function () { return new Promise(function (res) { var q = indexedDB.open('atlas-ops', 1); q.onupgradeneeded = function () { q.result.createObjectStore('ops', { keyPath: 'seq', autoIncrement: true }); }; q.onsuccess = function () { var d = q.result; if (!d.objectStoreNames.contains('ops')) { d.close(); return res([]); } var g = d.transaction('ops').objectStore('ops').getAll(); g.onsuccess = function () { d.close(); res(g.result.map(function (o) { return o.kind + ':' + ((o.args && (o.args.stems || (o.args.stem != null && [o.args.stem]))) || o.ids || []).join(','); })); }; }; q.onerror = function () { res([]); }; }); }); };
  var fm = function (id, k) { var x = (f['maps/' + id + '.md'] || '').match(new RegExp('^' + k + ':[ \\t]*([^\\n]*)', 'm')); return x ? x[1].replace(/^"(.*)"$/, '$1') : null; };
  var load = async function (h) {
    await page.goto(await mapAddr.url(base + '#' + (h || GLY)), { waitUntil: 'load' }); await page.reload({ waitUntil: 'load' });   // a goto to the same address is no new page
    await page.waitForSelector('.m2-ri[data-win="edit"]', { state: 'attached', timeout: 30000 }); await settle(page, 3500);
  };
  var online = async function () {   // the connection back: the outbox sent, waited for up to 30 s (on a loaded machine one send took past the settle's 5 s)
    await page.evaluate(function () { dispatchEvent(new Event('online')); }); await settle(page, 5000);
    for (var t = Date.now(); (await ops()).length && Date.now() - t < 30000;) await page.waitForTimeout(500);
    await settle(page, 1000);
  };
  var fresh = async function () { pages(); await page.evaluate(function () { var t = localStorage.getItem('atlas-edit-token'); localStorage.clear(); localStorage.setItem('atlas-edit-token', t || 'test-token'); }); };   // the test's earlier parts left behind (the reader's order, held states)
  var openBin = async function () { var h = await page.$eval('#m2-list .m2-bin', function (h) { return h.classList.contains('m2-shut'); }).catch(function () { return false; }); if (h) { await page.click('#m2-list .m2-bin'); await settle(page, 300); } };

  await page.goto(base, { waitUntil: 'load' });
  await page.evaluate(function () { localStorage.clear(); localStorage.setItem('atlas-edit-token', 'test-token'); indexedDB.deleteDatabase('atlas-outbox'); indexedDB.deleteDatabase('atlas-ops'); });
  await load(); await toList();
  var musGroup0 = await groupOf(MUS);

  console.log('# A: three changes with GitHub cut off');
  S.net = 'down'; S.dialogs.length = 0;
  await menu(listSel(GLY), 'Rename map'); await typeIn('Glycolysis X');
  var to = await page.$$eval('#m2-list .m2-group:not(.m2-link-group):not(.m2-bin)', function (l, g) { var n = l.map(function (h) { return h.dataset.group; }).filter(function (x) { return x && x !== g && x.indexOf('/') < 0; }); return n.indexOf('CellDesigner') >= 0 ? 'CellDesigner' : n[n.length - 1]; }, musGroup0);   // another of the site's groups
  await toList(); await reach(listSel(MUS)); await clip.cutPaste(page, listSel(MUS), to, 1500);   // Cut, Paste on that group's heading
  await menu(listSel(LIV), 'Delete map'); await settle(page, 2500);
  ok('A no pop-up', !S.dialogs.length, S.dialogs.join(' || '));
  ok('A no red line', !(await red()), await red());
  ok('A renamed in the list', (await nameOf(GLY)).indexOf('Glycolysis X') >= 0, await nameOf(GLY));
  ok('A moved in the list', (await groupOf(MUS)) === to, (await groupOf(MUS)) + ' (to ' + to + ')');
  await openBin();
  ok('A in Deleted', await binned(LIV));
  var o = await ops();
  ok('A three changes kept in order', o.join(' ') === 'front:' + GLY + ' front:' + MUS + ' front:' + LIV, o.join(' '));
  if (process.env.DEBUG) console.log('   first: ' + (await page.$eval('#m2-list', function (l) { return l.firstElementChild.outerHTML.slice(0, 300); })) + ' / wait: ' + (await page.$$eval('.m2-wait', function (l) { return l.map(function (x) { return x.id + ':' + x.className + ':' + x.textContent.slice(0, 80); }).join(' | '); })) + ' / errs ' + S.errs.join(' | '));
  ok('A the grey line counts three maps', /^Offline: changes to 3 maps kept in this browser/.test(await line()), await line());
  ok('A a cloud by each', (await cloud(GLY)) && (await cloud(MUS)), 'gly ' + (await cloud(GLY)) + ', mus ' + (await cloud(MUS)));
  ok('A nothing reached GitHub', fm(GLY, 'topic') === 'Glycolysis' && fm(LIV, 'deleted') === null);

  console.log('# B: a reload with GitHub still cut off');
  await load(); await toList(); await openBin();
  ok('B no pop-up', !S.dialogs.length, S.dialogs.join(' || '));
  ok('B still renamed', (await nameOf(GLY)).indexOf('Glycolysis X') >= 0, await nameOf(GLY));
  ok('B still moved', (await groupOf(MUS)) === to, await groupOf(MUS));
  ok('B still in Deleted', await binned(LIV));
  ok('B still kept', (await ops()).length === 3, (await ops()).join(' '));
  ok('B the grey line', /^Offline: changes to 3 maps/.test(await line()), await line());

  console.log('# C: the connection back');
  S.net = 'up'; S.writes.length = 0; await online();
  ok('C sent in the order made', S.writes.join(' ') === ['PUT /contents/maps/' + GLY + '.md', 'PUT /contents/maps/' + MUS + '.md', 'PUT /contents/maps/' + LIV + '.md'].join(' '), S.writes.join(' '));
  ok('C GitHub has the name', fm(GLY, 'topic') === 'Glycolysis X' && fm(GLY, 'title') === 'Glycolysis X', fm(GLY, 'topic'));
  ok('C GitHub has the move', fm(MUS, 'group') === to, fm(MUS, 'group'));
  ok('C GitHub has the delete', !!fm(LIV, 'deleted'), fm(LIV, 'deleted'));
  ok('C nothing left kept', !(await ops()).length, (await ops()).join(' '));
  ok('C no offline line', !/^Offline/.test(await line()), await line());
  ok('C clouds gone', !(await cloud(GLY)) && !(await cloud(MUS)));
  if (process.env.DEBUG) console.log('   C line: ' + (await line()) + ' / ed ' + (await M.waiting(page)));
  ok('C nothing said on sending (a routine outcome)', !/sent to GitHub/.test(await line()), await line());
  ok('C still renamed in the list', (await nameOf(GLY)).indexOf('Glycolysis X') >= 0);

  console.log('# D: a group renamed offline');
  await fresh();
  await load(); await toList();
  if (process.env.DEBUG) console.log('   D start: mus in ' + (await groupOf(MUS)) + ', moved ' + (await page.evaluate(function () { return localStorage.getItem('atlas-moved:' + location.pathname); })));
  S.net = 'down'; S.dialogs.length = 0;
  var gsel = '#m2-list .m2-group[data-group="Tests"]';   // the group of the three pages (setup 2: the site's own groups out of a visitor's list)
  var hasGroup = !!(await page.$(gsel));
  if (!hasGroup) ok('D the group Tests in the list', false, await page.$$eval('#m2-list .m2-group', function (l) { return l.map(function (x) { return x.getAttribute('data-group'); }).join(' / '); }));
  else {
    await menu(gsel, 'Rename folder'); await typeIn('Tests Y');
    ok('D no pop-up', !S.dialogs.length, S.dialogs.join(' || '));
    ok('D renamed in the list', !!(await page.$('#m2-list .m2-group[data-group="Tests Y"]')));
    ok('D kept', (await ops()).some(function (x) { return /^group:/.test(x); }), (await ops()).join(' '));
    S.net = 'up'; await online();
    ok('D GitHub has the group', fm(GLY, 'group') === 'Tests Y' && fm(MUS, 'group') === 'Tests Y', fm(GLY, 'group') + ' / ' + fm(MUS, 'group'));
    ok('D nothing left kept', !(await ops()).length);
  }

  console.log('# E: Delete forever offline');
  await fresh();
  S.net = 'up'; await load(); await toList();
  await openBin();
  if (!(await binned(LIV))) { await menu(listSel(LIV), 'Delete map'); await settle(page, 2500); await openBin(); }   // into Deleted while up
  S.net = 'down'; S.dialogs.length = 0;
  await menu('#m2-list .m2-binned[data-key~="' + LIV + '"]', 'Delete forever'); await settle(page, 2500);
  ok('E no pop-up', !S.dialogs.length, S.dialogs.join(' || '));
  ok('E gone from the list', !(await shown(LIV)));
  ok('E kept', (await ops()).some(function (x) { return x === 'erase:' + LIV; }), (await ops()).join(' '));
  await load(); await toList(); await openBin();
  ok('E still gone after a reload', !(await shown(LIV)));
  S.net = 'up'; await online();
  ok('E GitHub has it gone', f['maps/' + LIV + '.md'] == null);
  ok('E nothing left kept', !(await ops()).length, (await ops()).join(' '));

  console.log('# F: the token refused');
  await fresh();
  await load(); await toList();
  S.net = 'refused'; S.dialogs.length = 0;
  await menu(listSel(GLY), 'Rename map'); await typeIn('Glycolysis Z');
  ok('F no pop-up', !S.dialogs.length, S.dialogs.join(' || '));
  ok('F kept', (await ops()).length === 1, (await ops()).join(' '));
  ok('F renamed in the list', (await nameOf(GLY)).indexOf('Glycolysis Z') >= 0, await nameOf(GLY));
  S.net = 'up'; await page.evaluate(function () { localStorage.setItem('atlas-edit-token', 'test-token-2'); });
  S.writes.length = 0; await load();
  if (process.env.DEBUG) console.log('   F: writes ' + S.writes.join(' ') + ' / ops ' + (await ops()).join(' ') + ' / line ' + (await line()) + ' / red ' + (await red()) + ' / ' + S.dialogs.join(' || '));
  ok('F sent with the token back', fm(GLY, 'topic') === 'Glycolysis Z', fm(GLY, 'topic'));
  ok('F nothing left kept', !(await ops()).length);

  console.log('# G: refused when sent later');
  await fresh(); await load(); await toList();
  S.net = 'down'; S.dialogs.length = 0;
  await menu(listSel(MUS), 'Rename map'); await typeIn('Muscle renamed');
  delete f['maps/' + MUS + '.md'];   // its page gone on GitHub meanwhile
  var g0 = (await M.list(page)).length;
  S.net = 'up'; await online();
  var gSaid = (await M.list(page)).slice(g0).filter(function (e) { return /Not changed on GitHub/.test(e.text); });
  ok('G said once, as a note, no pop-up', gSaid.length === 1 && gSaid[0].where === 'note' && !S.dialogs.length, JSON.stringify(gSaid) + ' / ' + S.dialogs.join(' || '));
  ok('G let go', !(await ops()).length, (await ops()).join(' '));
  ok('G the list back', (await nameOf(MUS)).indexOf('Muscle renamed') < 0, await nameOf(MUS));

  console.log('# I: Restore offline');
  await fresh(); S.net = 'up'; await load(); await toList(); await openBin();
  if (!(await binned(LIV))) { await menu(listSel(LIV), 'Delete map'); await settle(page, 2500); await openBin(); }   // into Deleted while up
  S.net = 'down'; S.dialogs.length = 0;
  await menu('#m2-list .m2-binned[data-key~="' + LIV + '"]', 'Restore'); await settle(page, 2500);
  ok('I no pop-up', !S.dialogs.length, S.dialogs.join(' || '));
  ok('I back in the list', (await shown(LIV)) && !(await binned(LIV)));
  ok('I kept', (await ops()).length >= 1, (await ops()).join(' '));
  await load(); await toList();
  ok('I still back after a reload', (await shown(LIV)) && !(await binned(LIV)));
  S.net = 'up'; await online();
  ok('I GitHub has it back', fm(LIV, 'deleted') === null, fm(LIV, 'deleted'));
  ok('I nothing left kept', !(await ops()).length, (await ops()).join(' '));

  console.log('# J: a new map of the reader\'s made and renamed offline');
  await fresh(); await load(); await toList();
  S.net = 'down'; S.dialogs.length = 0; S.writes.length = 0;
  var before = await page.$$eval('#m2-list .m2-map', function (l) { return l.map(function (x) { return x.dataset.stem; }); });
  await page.click('#m2-list .m2-group:not(.m2-link-group) >> nth=0', { button: 'right' }); await settle(page, 300);   // a heading: a map's menu has its own items only
  await page.click('.m2-cx button:has-text("New SBGN-ML map")'); await settle(page, 3000);
  var made = (await page.$$eval('#m2-list .m2-map', function (l) { return l.map(function (x) { return x.dataset.stem; }); })).filter(function (x) { return before.indexOf(x) < 0; })[0];
  ok('J the new map in the list', !!made, made);
  ok('J no pop-up', !S.dialogs.length, S.dialogs.join(' || '));
  ok('J no red line', !(await red()), await red());
  if (made) {
    await page.keyboard.press('Escape').catch(function () {});
    await menu(listSel(made), 'Rename map'); await typeIn('Offline map');
    ok('J renamed in the list', (await nameOf(made)).indexOf('Offline map') >= 0, await nameOf(made));
    ok('J no red line after the rename', !(await red()), await red());
    ok('J no pop-up for the rename', !S.dialogs.length, S.dialogs.join(' || '));
    ok('J the grey line and its cloud', /^Offline:/.test(await line()) && (await cloud(made)), (await line()) + ' / cloud ' + (await cloud(made)));
    ok('J nothing reached GitHub', !S.writes.length, S.writes.join(' '));
    S.net = 'up'; await online(); await settle(page, 3000);
    var sent = Object.keys(f).filter(function (k) { return /\.sbgn$/.test(k) && /Offline map|offline-map/i.test(k + (f[k.replace(/\.sbgn$/, '.md')] || '')); });
    if (process.env.DEBUG) console.log('   J writes: ' + S.writes.join(' ') + ' / files ' + Object.keys(f).join(' '));
    ok('J sent with its name once the connection is back', sent.length === 1, sent.join(' ') + ' | ' + S.writes.join(' '));
    var shownNow = (await page.$$eval('#m2-list .m2-map', function (l) { return l.map(function (x) { return x.textContent; }).join('|'); })).indexOf('Offline map') >= 0;
    ok('J still in the list, its cloud gone, no red', shownNow && !(await page.$$eval('#m2-list .m2-map', function (l) { return l.some(function (x) { return /Offline map/.test(x.textContent) && x.querySelector('.m2-cloud'); }); })) && !(await red()), 'shown ' + shownNow + ' | ' + (await red()));
  }

  console.log('# K: what still needs the connection, said and not kept');
  await fresh(); await load(); await toList();
  S.net = 'down'; S.dialogs.length = 0;
  await page.click('#m2-list .m2-group:not(.m2-link-group) >> nth=0', { button: 'right' }); await settle(page, 300);   // a heading: a map's menu has its own items only
  var hasEx = !!(await page.$('.m2-cx button:text-is("Restore example maps")'));
  if (!hasEx) { await page.keyboard.press('Escape'); ok('K Restore example maps offered on the list', false); }
  else {
    var k0 = (await M.list(page)).length;
    await page.click('.m2-cx button:text-is("Restore example maps")'); await settle(page, 2500);
    var kSaid = (await M.list(page)).slice(k0).filter(function (e) { return /not restored/.test(e.text); });
    ok('K Restore example maps: said once that it was not done, as a note', kSaid.length === 1 && kSaid[0].where === 'note' && !S.dialogs.length, JSON.stringify(kSaid) + ' / ' + S.dialogs.join(' || '));
    ok('K Restore example maps: nothing kept to send later', !(await ops()).length, (await ops()).join(' '));
  }
  S.dialogs.length = 0;
  var unread = 'test-pdh-graphml';
  if (await shown(unread)) {
    var c0 = (await M.list(page)).length;
    await menu(listSel(unread), 'Make a copy'); await settle(page, 3000);
    if (process.env.DEBUG) console.log('   K copy: ' + S.dialogs.join(' || ') + ' / ops ' + (await ops()).join(' '));
    var cSaid = (await M.list(page)).slice(c0).filter(function (e) { return /No copy made/.test(e.text); });
    ok('K Make a copy of a site map not read: said once that no copy was made, as a note', cSaid.length === 1 && cSaid[0].where === 'note' && !S.dialogs.length, JSON.stringify(cSaid) + ' / ' + S.dialogs.join(' || '));
    ok('K Make a copy: nothing kept to send later', !(await ops()).length, (await ops()).join(' '));
  } else console.log('skip  K Make a copy: ' + unread + ' not in the list');
  S.net = 'up';

  console.log('# H: nothing waiting');
  await fresh(); S.dialogs.length = 0; await load(); await toList();
  ok('H no line', !(await line()), await line());
  ok('H no page errors', !S.errs.length, S.errs.join(' | '));
  await b.close();
  console.log(bad ? bad + ' WRONG' : 'all ok');
  process.exit(bad ? 1 : 0);
})().catch(function (e) { console.error(e); process.exit(1); });
