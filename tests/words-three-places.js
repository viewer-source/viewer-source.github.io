// The words of the three places review E did not read item by item (book viewer/release-review-fixes-words-2): the
// molecule's panel in view mode, the developer window and the texts shown when signed in to GitHub.
//   1. The panel names each database as Properties does (ChEBI, HGNC symbol, UniProt, NCBI Gene; never in capitals)
//      and heads the list Identifiers, as Properties and its own "No identifiers" do.
//   2. The developer window: the menus' list names no "node"; Themes says a tick is this browser's; the Looks' hovers
//      name Settings' lines as Settings shows them (New maps start with, no Circles) and say folder, not group.
//   3. GitHub's hourly limit said one way (the allowance is spent) in the list's line (GitHub played by
//      tests/lib/gh-mock.js, no real token), in the editor's other messages and in the closed sites' sign-in; the
//      message of a map GitHub did not take says what happened, then what to do, the reason last (a map too large keeps
//      the form of the list of maps not sent, each name with its own reason).
//   4. Find's grey line under a match learned from curated maps says on how many ("9 curated maps", a map in two
//      formats once, the count read from the site's learned table) and "on it" for the one the item already has, on one
//      line at the right panel's narrowest (200 px: 120 px for the line).
//   node tests/words-three-places.js [base address] [--local]   (--local: the working tree's page changes, editor and dev/ files)
var mapAddr = require('./lib/map-id.js'), settle = require('./lib/settle.js'), hunks = require('./lib/page-hunks.js'), path = require('path');
var { chromium } = require('playwright'), fs = require('fs');
var base = process.argv[2] && process.argv[2][0] !== '-' ? process.argv[2] : 'https://viewer-source.github.io/', bad = 0;
var local = process.argv.indexOf('--local') > 0, here = path.join(__dirname, '..');
var ok = function (what, v, more) { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + what + (more && !v ? '  ' + more : '')); };
var src = fs.readFileSync(__dirname + '/click-no-annotation.js', 'utf8');
eval(src.slice(src.indexOf('function locate'), src.indexOf('(async function () {')));   // locate(page, label): an element's box in the map's picture
async function routes(ctx) {   // --local: the page's changes since origin/main (or REV), the built editor and dev/ from the working tree
  if (!local) return;
  var hs = hunks(here, process.env.REV), root = base.split('#')[0];
  await ctx.route(function (u) { return u.href.split('#')[0].split('?')[0] === root; }, async function (r) {
    var res = await r.fetch(), t = await res.text();
    hs.forEach(function (h) { if (t.indexOf(h[0]) >= 0) t = t.replace(h[0], function () { return h[1]; }); });
    r.fulfill({ response: res, body: t, headers: Object.assign({}, res.headers(), { 'content-type': 'text/html; charset=utf-8' }) });
  });
  await ctx.route(/\/(dev\/[\w./-]+|editor\/editor\.js)(\?.*)?$/, function (r) {
    var p = new URL(r.request().url()).pathname.replace(/^.*\/(dev|editor)\//, '$1/'), f = path.join(here, p);
    if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' });
    r.fulfill({ status: 200, contentType: /\.js$/.test(p) ? 'application/javascript' : 'text/plain', body: fs.readFileSync(f, 'utf8') });
  });
}
(async function () {
  var b = await chromium.launch(), errs = [];
  var ctx = await b.newContext({ viewport: { width: 1500, height: 950 } }); await routes(ctx); var page = await ctx.newPage();
  page.on('pageerror', function (e) { errs.push(e.message); });
  var open = async function (id) {
    await page.goto(await mapAddr.url(base + '#' + id), { waitUntil: 'load' });
    await page.waitForFunction(function () { return /\.svg|^blob:/.test(document.getElementById('m2-img').src || ''); }, null, { timeout: 30000 });
    await settle(page, 1500);
  };
  var panelOf = async function (id, label) {
    await open(id);
    var bx = await locate(page, label);
    if (!bx) return null;
    var r = await page.locator('#m2-img').boundingBox(), s = r.width / bx.W;
    await page.mouse.click(r.x + (bx.x + bx.w / 2) * s, r.y + (bx.y + bx.h / 2) * s); await settle(page, 1200);
    return page.evaluate(function () {
      var info = document.getElementById('m2-info');
      return { hs: [].map.call(info.querySelectorAll('h4'), function (x) { return x.textContent; }), links: [].map.call(info.querySelectorAll('a'), function (x) { return x.textContent; }) };
    });
  };
  // 1. the panel
  var p = await panelOf('aqt734mp', 'cAMP');   // Regulation of glycolysis, SBGN-ML: cAMP with its ChEBI
  ok('1. cAMP\'s panel heads its list Identifiers, no Annotations', !!p && p.hs.indexOf('Identifiers') >= 0 && p.hs.indexOf('Annotations') < 0, JSON.stringify(p));
  ok('1. cAMP\'s link reads ChEBI: CHEBI:58165', !!p && p.links.indexOf('ChEBI: CHEBI:58165') >= 0, JSON.stringify(p));
  p = await panelOf('inos-pathway', 'IFNG');   // iNOS pathway, CellDesigner: IFNG with five databases
  ok('1. IFNG\'s links read HGNC symbol, NCBI Gene, Ensembl, RefSeq, UniProt as Properties names them',
    !!p && ['HGNC symbol: IFNG', 'NCBI Gene: 3458', 'Ensembl: ENSG00000111537', 'RefSeq: NM_000619', 'UniProt: P01579'].every(function (t) { return p.links.indexOf(t) >= 0; }), JSON.stringify(p));
  ok('1. no database name in capitals', !!p && !p.links.some(function (t) { return /^[A-Z][A-Z ]+[A-Z]: /.test(t) && !/^(HGNC|KEGG|HMDB|DOI|PMC|EC|GO) ?/.test(t); }), JSON.stringify(p));
  // 2. the developer window
  await page.mouse.click(700, 500); await page.keyboard.press('Control+Shift+D');
  await page.waitForFunction(function () { return window.M2Dev && window.M2Dev.isOpen(); }, null, { timeout: 15000 }).catch(function () {});
  await settle(page, 800);
  var names = await page.evaluate(function () { return (window.m2Menus && window.m2Menus.list ? window.m2Menus.list : []).map(function (m) { return m.name; }); });
  if (!names.length) names = await page.$$eval('#m2-dev .m2-me *', function (l) { return l.map(function (x) { return x.childElementCount ? '' : x.textContent; }).filter(Boolean); });
  ok('2. the menus\' list names no "node"', names.length > 0 && !names.some(function (n) { return /\bnodes?\b/i.test(n); }), names.filter(function (n) { return /node/i.test(n); }).join(' | ') || 'no names read');
  await page.$eval('#m2-dev select.m2-dev-tool', function (s) { s.value = [].filter.call(s.options, function (o) { return o.text === 'Themes'; })[0].value; s.dispatchEvent(new Event('change', { bubbles: true })); });
  await settle(page, 800);
  var th = await page.$eval('#m2-dev', function (d) { return d.innerText; });
  ok('2. Themes: a tick is this browser\'s Settings, not everyone\'s', /offered in this browser's Settings/.test(th) && !/to everyone/.test(th), th.slice(0, 300));
  var tsv = local ? fs.readFileSync(path.join(here, 'dev/looks/names.tsv'), 'utf8') : await (await ctx.request.get(new URL('dev/looks/names.tsv', base).href)).text();
  ok('2. Looks\' hovers: Settings\' lines as Settings shows them, folder not group', /\(Limits, New maps start with, Padding\)/.test(tsv) && !/Circles\)/.test(tsv) && !/group chevrons/.test(tsv) && /folder chevrons/.test(tsv));
  await ctx.close();
  // 3. signed in: GitHub's hourly allowance spent for the owner's list
  ctx = await b.newContext({ viewport: { width: 1400, height: 900 } }); await routes(ctx); page = await ctx.newPage();
  page.on('pageerror', function (e) { errs.push(e.message); });
  await require('./lib/gh-mock.js')(page, ctx, base);
  var said = [];
  await page.exposeFunction('m2WordsSaid', function (t) { said.push(t); });
  await page.addInitScript(function () {
    localStorage.setItem('atlas-edit-token', 'test-token');
    new MutationObserver(function () { document.querySelectorAll('.m2-say, .m2-mnote, .m2-wait').forEach(function (e) { if (e.textContent) window.m2WordsSaid(e.textContent); }); }).observe(document, { subtree: true, childList: true, characterData: true });
  });
  await page.route('https://api.github.com/**', function (route) {
    route.fulfill({ status: 403, contentType: 'application/json', headers: { 'x-ratelimit-remaining': '0', 'x-ratelimit-reset': String(Math.floor(Date.now() / 1000) + 1800), 'access-control-expose-headers': 'x-ratelimit-remaining, x-ratelimit-reset' }, body: '{"message":"API rate limit exceeded"}' });
  });
  await page.goto(await mapAddr.url(base + '#test-glycolysis-graphml'), { waitUntil: 'load' });
  await page.waitForSelector('.m2-map', { timeout: 30000 }); await settle(page, 6000);
  if (!(await page.$('#m2-list:visible'))) await page.click('.m2-ri[data-win="list"]');
  var tab = await page.$('.m2-space-sw button[data-space="mine"]'); if (tab) { await tab.click(); await settle(page, 1500); }
  var line = await page.evaluate(function () { var w = document.querySelector('#m2-list > p.m2-wait'); return w ? w.textContent : ''; });
  ok('3. the GitHub tab\'s line: "GitHub\'s hourly allowance is spent, so ... Read again at"', /^GitHub's hourly allowance is spent, so .*Read again at \d/.test(line), JSON.stringify(line));
  var all = said.concat([line]).join(' | ');
  ok('3. no other wording of the limit said', !/limit reached|used up|for (this|your) token is/.test(all), all.slice(0, 400));
  var ed = local ? fs.readFileSync(path.join(here, 'editor/editor.js'), 'utf8') : await (await ctx.request.get(new URL('editor/editor.js', base).href)).text();
  var pg = local ? fs.readFileSync(path.join(here, '_includes/atlas-app.html'), 'utf8') : await (await ctx.request.get(base)).text();
  ok('3. the editor\'s messages say the limit one way', !/hourly limit reached|allowance for (this|your) token/.test(ed) && /GitHub(\\'|')s hourly allowance is spent; GitHub is asked again at/.test(ed));
  ok('3. a closed site\'s sign-in says the allowance, not "busy", when it is spent', /remaining'\) === '0' \? 'GitHub\\'s hourly allowance is spent\. Try again at '/.test(pg));
  ok('3. a map not sent for a reason of GitHub\'s: what happened, what to do, the reason last', /['"]Not on GitHub: kept in this browser, sent again with your next change \(['"] \+/.test(ed));
  await ctx.close();
  // 4. Find's grey line, in the Edit window at the right panel's narrowest
  ctx = await b.newContext({ viewport: { width: 1400, height: 900 } }); await routes(ctx); page = await ctx.newPage();
  page.on('pageerror', function (e) { errs.push(e.message); });
  var gz = await (await ctx.request.get(new URL('annotation/learned.tsv.gz', base).href)).body();
  var atp = require('zlib').gunzipSync(gz).toString().split('\n').map(function (l) { return l.split('\t'); }).filter(function (c) { return c[0] === 'ATP' && c[1] === 'molecule' && c[2] === 'chebi:CHEBI:15422'; })[0];
  var nMaps = atp ? atp[3].split('|').map(function (m) { return m.replace(/-(celldesigner|sbgn|graphml|sbml)\b.*$/, ''); }).filter(function (x, i, a) { return a.indexOf(x) === i; }).length : 0;
  await page.goto(await mapAddr.url(base + '#test-glycolysis-sbgn'), { waitUntil: 'load' });
  await page.waitForSelector('.m2-ri[data-win="edit"]', { timeout: 60000 });
  await page.click('.m2-ri[data-win="edit"]'); await page.waitForSelector('#m2-editwin button[data-make]', { state: 'visible', timeout: 30000 }); await settle(page, 2000);
  await page.evaluate(function () { document.querySelector('.m2').style.setProperty('--m2-info-w', '200px'); }); await settle(page, 800);
  var at = await page.evaluate(function () { var g = [].filter.call(document.querySelectorAll('[data-n]'), function (x) { return x.tagName === 'g' && x.textContent.trim() === 'ATP' && x.getBoundingClientRect().width > 10; })[0]; if (!g) return null; var r = g.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; });
  var fl = null;
  if (at) {
    await page.mouse.click(at[0], at[1]); await settle(page, 1200);
    if (await page.$eval('.m2-ed-padd', function (r) { return r.hidden; }).catch(function () { return false; })) { await page.click('.m2-ed-pplus'); await settle(page, 300); }   // the + opens Add and Find
    var fb = page.locator('.m2-ed-prefs button:visible').filter({ hasText: /^Find$/ }).first();
    if (await fb.count()) { await fb.click(); await page.waitForSelector('.m2-ed-pfw', { timeout: 20000 }).catch(function () {}); await settle(page, 800); }
    fl = await page.evaluate(function () { var e = document.querySelector('.m2-ed-pfw'); if (!e) return null; var lh = parseFloat(getComputedStyle(e).lineHeight) || 16; return { t: e.textContent, h: e.getBoundingClientRect().height, lh: lh, w: document.querySelector('#m2-epanel, #m2-editwin').getBoundingClientRect().width }; });
  }
  ok('4. ATP\'s match: "' + nMaps + ' curated maps · on it" (the count of the site\'s learned table)', !!fl && nMaps > 1 && fl.t === nMaps + ' curated maps · on it', JSON.stringify(fl) + ' maps ' + nMaps);
  ok('4. the line on one row with the right panel at its narrowest', !!fl && fl.h < fl.lh * 1.6, JSON.stringify(fl));
  ok('no script error', !errs.length, errs.join(' | '));
  await b.close();
  console.log(bad ? bad + ' WRONG' : 'all ok');
  process.exit(bad ? 1 : 0);
})();
