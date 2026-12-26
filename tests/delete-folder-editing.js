// Delete folder on the folder that holds the map being edited (owner: "I cannot delete a folder if I see
// it on the screen ... it's okay to see empty screen if needed for that"). The owner's own maps on GitHub (the GitHub
// tab), played by tests/lib/gh-mock.js: a folder Solo with one map and a folder Pair with two. The Edit window on the
// right (the default), so the list and the map being edited are on screen together, as the owner had them.
//   1. The one map of Solo opened for editing and moved: Solo's right-click has Delete folder; it ends editing, the
//      map in Deleted with deleted: in its page, Solo gone from the list.
//   2. One of Pair's two maps opened for editing: Delete folder takes both, editing ended, Pair gone.
//   3. Cmd+Z brings Pair back with both maps.
//   node tests/delete-folder-editing.js [base address] [viewer folder: its editor served in place of the page's]
var mapAddr = require('./lib/map-id.js');
var settle = require('./lib/settle.js');
var { chromium } = require('playwright');
var base = process.argv[2] || 'https://viewer-source.github.io/', local = process.argv[3], bad = 0;
var ok = function (what, v, more) { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + what + (more ? '  ' + more : '')); };
var mod = process.platform === 'darwin' ? 'Meta' : 'Control';
(async function () {
  var b = await chromium.launch(), errs = [];
  var ctx = await b.newContext({ viewport: { width: 1400, height: 900 } }), page = await ctx.newPage();
  page.on('pageerror', function (e) { errs.push(e.message); });
  page.on('dialog', function (d) { d.accept().catch(function () {}); });
  if (local) { var ed = require('./editor-now.js')(local); await page.route('**/editor/editor.js*', function (r) { r.fulfill({ status: 200, contentType: 'application/javascript', body: ed }); }); }
  var S = await require('./lib/gh-mock.js')(page, ctx, base);
  var idx = await (await ctx.request.get(new URL('index.json', base).href)).json();
  var src = idx.filter(function (x) { return x.id === 'test-glycolysis-graphml'; })[0];
  var text = await (await ctx.request.get(new URL(src.downloads[0].url, base).href)).text();
  S.listing = [];
  [['solo-one', 'Solo'], ['pair-one', 'Pair'], ['pair-two', 'Pair']].forEach(function (m) {
    S.files['maps/' + m[0] + '.graphml'] = text;
    S.files['maps/' + m[0] + '.md'] = '---\ntitle: "' + m[0] + '"\ngroup: "' + m[1] + '"\n---\n';
    S.listing.push('maps/' + m[0] + '.graphml', 'maps/' + m[0] + '.md');
  });
  await page.addInitScript(function () { localStorage.setItem('atlas-edit-token', 'test-token'); localStorage.setItem('atlas-info-side', 'right'); });
  var ids = function () { return page.$$eval('#m2-list .m2-map:not(.m2-binned)', function (l) { return l.map(function (x) { return x.dataset.stem; }); }); };
  var binned = function () { return page.$$eval('#m2-list .m2-binned', function (l) { return l.map(function (x) { return x.dataset.stem; }); }); };
  var groups = function () { return page.$$eval('#m2-list .m2-group:not(.m2-bin)', function (l) { return l.map(function (x) { return x.dataset.group; }); }); };
  var editing = function () { return page.evaluate(function () { return !!document.querySelector('.m2-editing'); }); };
  var list = async function () { if (!(await page.$('#m2-list:visible'))) await page.click('.m2-ri[data-win="list"]'); await page.waitForSelector('#m2-list', { state: 'visible', timeout: 30000 }); await settle(page, 300); };
  var mineTab = async function () { var t = await page.$('.m2-space-sw button[data-space="mine"][aria-pressed="false"]'); if (t) { await t.click(); await settle(page, 800); } };
  var openBin = async function () { var h = await page.$('#m2-list .m2-bin.m2-shut'); if (h) { await h.click(); await settle(page, 300); } };
  var items = async function (sel) { await list(); await page.click(sel, { button: 'right' }); await settle(page, 300); var t = await page.$$eval('.m2-cx button', function (l) { return l.map(function (x) { return x.textContent.trim(); }); }); return t; };
  var editOn = async function () { await page.click('.m2-ri[data-win="edit"]'); await page.waitForSelector('.m2-editing', { timeout: 30000 }); await settle(page, 2500); };
  var move = async function () { await page.mouse.click(700, 500); await page.keyboard.press(mod + '+a'); await settle(page, 200); await page.keyboard.press('ArrowRight'); await settle(page, 150); };
  var open = async function (stem) { await list(); await mineTab(); await page.click('#m2-list .m2-map[data-stem="' + stem + '"]'); await settle(page, 2500); };
  await page.goto(await mapAddr.url(base + '#test-glycolysis-graphml'), { waitUntil: 'load' });
  await page.waitForSelector('.m2-ri[data-win="edit"]', { state: 'attached', timeout: 30000 }); await settle(page, 3000);
  try {
    await open('solo-one'); await editOn(); await move();
    ok('1. still editing with the list in sight', await editing());
    var t1 = await items('#m2-list .m2-group[data-group="Solo"]');
    ok('1. Solo\'s menu has Delete folder while its one map is edited', t1.indexOf('Delete folder') >= 0, t1.join(' | '));
    if (t1.indexOf('Delete folder') >= 0) { await page.click('.m2-cx button:text-is("Delete folder")'); } else await page.keyboard.press('Escape');
    await settle(page, 4000); await list(); await mineTab(); await openBin();
    ok('1. editing ended, the map in Deleted, Solo gone', !(await editing()) && (await binned()).indexOf('solo-one') >= 0 && (await groups()).indexOf('Solo') < 0, (await editing()) + ' ' + (await binned()).join(',') + ' / ' + (await groups()).join(','));
    ok('1. its page says deleted:', /^deleted: /m.test(S.files['maps/solo-one.md'] || ''), S.files['maps/solo-one.md']);
    await open('pair-one'); await editOn(); await move();
    ok('2. still editing with the list in sight', await editing());
    var t2 = await items('#m2-list .m2-group[data-group="Pair"]');
    ok('2. Pair\'s menu has Delete folder while one of its maps is edited', t2.indexOf('Delete folder') >= 0, t2.join(' | '));
    if (t2.indexOf('Delete folder') >= 0) await page.click('.m2-cx button:text-is("Delete folder")'); else await page.keyboard.press('Escape');
    await settle(page, 4000); await list(); await mineTab(); await openBin();
    var bn = await binned(), live = await ids();
    ok('2. editing ended, both maps in Deleted, Pair gone', !(await editing()) && ['pair-one', 'pair-two'].every(function (s) { return bn.indexOf(s) >= 0 && live.indexOf(s) < 0; }) && (await groups()).indexOf('Pair') < 0, bn.join(',') + ' / ' + live.join(','));
    await page.click('#m2-list', { position: { x: 30, y: 5 } }).catch(function () {}); await page.keyboard.press(mod + '+z'); await settle(page, 4000); await list(); await mineTab();
    live = await ids();
    ok('3. Cmd+Z brings Pair back with both maps', (await groups()).indexOf('Pair') >= 0 && live.indexOf('pair-one') >= 0 && live.indexOf('pair-two') >= 0, (await groups()).join(',') + ' / ' + live.join(','));
  } catch (e) { ok('ran to the end', false, e.message.split('\n')[0]); }
  ok('no script errors', !errs.length, errs.slice(0, 3).join(' | '));
  await b.close();
  console.log(bad ? bad + ' WRONG' : 'all ok');
  process.exit(bad ? 1 : 0);
})();
