// First visit, on the Default page: a quiet start (book/keeping.md, A quiet start): nothing is asked or shown at the first
// change; where maps are saved is asked when the person saves (Cmd+S, or Save changes first on the map's right-click);
// the bar at the map's top comes after about ten minutes of editing.
//   0. A change (Cmd+A, an arrow key) asks nothing and shows no bar.
//   1. Save changes is the right-click's first item, a line under it.
//   2. Cmd+S asks: Chrome (folder picker): Work from a folder, Work on GitHub, Work in this browser, in that order, each card's line whole; a
//      browser without the folder picker: this browser, GitHub, the folder greyed. No token field.
//   3. GitHub leads to the token step, which says the token's kind (a link to GitHub's page that makes one), the
//      repositories and permissions, and warns of a classic token under the field; Back returns; Esc closes; Cmd+S asks again; this browser chosen, Cmd+S saves
//      and asks nothing (Switch where maps are saved stays at the Edit window's end).
//   4. Ten minutes of editing (the count set just under it): the next change brings the bar.
//   node tests/first-visit.js [base address] [--local]   (PAGE=<built page>: served in place of the site's root page)
var mapAddr = require('./lib/map-id.js');
var settle = require('./lib/settle.js');   // waits for the page's pending work, the fixed time its limit
require('./lib/side-left.js');   // written for the Edit window in the list's place (Left)
var { chromium } = require('playwright'), path = require('path'), fs = require('fs');
var base = process.argv[2] && process.argv[2][0] !== '-' ? process.argv[2] : 'https://viewer-source.github.io/';
var local = process.argv.indexOf('--local') > 0, here = path.join(__dirname, '..');
(async function () {
  var bad = 0, ok = function (what, v, more) { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + what + (more && !v ? '  ' + more : '')); };
  var b = await chromium.launch(), ed = local ? require('./editor-now.js')(here) : null;
  var run = async function (noFolder) {
    var ctx = await b.newContext({ viewport: { width: 1400, height: 900 } }), page = await ctx.newPage(), errs = [];
    page.on('pageerror', function (e) { errs.push(e.message); });
    await page.addInitScript(function () { try { localStorage.setItem('atlas-where-test', '1'); } catch (e) {} });   // a test browser is asked only on request
    if (noFolder) await page.addInitScript(function () { delete window.showDirectoryPicker; delete Window.prototype.showDirectoryPicker; });
    if (process.env.PAGE) await page.route(function (u) { return u.origin + u.pathname === base.replace(/\/$/, '') + '/'; }, function (r) { r.fulfill({ status: 200, contentType: 'text/html', body: fs.readFileSync(process.env.PAGE, 'utf8') }); });
    if (ed) await page.route(/\/editor\/editor\.js/, function (r) { r.fulfill({ contentType: 'application/javascript', body: ed }); });
    var t = noFolder ? 'no folder picker' : 'Chrome';
    var bar = function () { return page.isVisible('#m2-keepbar'); };
    var move = async function () { await page.keyboard.press('Control+a'); await page.keyboard.press('ArrowRight'); await settle(page, 2000); };
    var save = async function () { await page.keyboard.press('Control+s'); await settle(page, 400); };
    var head = function () { return page.textContent('#m2-ask-h', { timeout: 2000 }).catch(function () { return ''; }); };
    var cards = function () { return page.$$eval('.m2-ask-pick .m2-ask-opt > button:first-child', function (l) { return l.map(function (x) { return x.querySelector('b').textContent + (x.disabled ? ' [off]' : ''); }); }); };
    await page.goto(await mapAddr.url(base + '#test-glycolysis-sbgn'), { waitUntil: 'load' });
    await page.waitForSelector('.m2-ri[data-win="edit"]', { state: 'attached', timeout: 30000 }); await settle(page, 2500);
    if (!(await page.isVisible('#m2-editwin'))) await page.click('.m2-ri[data-win="edit"]');
    if (await page.isVisible('#m2-ed-this')) await page.click('#m2-ed-this');
    await settle(page, 1500);
    ok(t + ': nothing asked at the first edit', !(await page.$('.m2-ask')));
    await move();
    ok(t + ': 0. nothing asked at the first change', !(await page.$('.m2-ask')));
    ok(t + ': 0. no bar at the first change', !(await bar()));
    var r = await page.$eval('#m2-view', function (v) { var b = v.getBoundingClientRect(); return { x: b.left + 30, y: b.bottom - 30 }; });
    await page.mouse.click(r.x, r.y, { button: 'right' }); await settle(page, 300);
    var first = await page.$$eval('.m2-cx > *', function (l) { return l.slice(0, 2).map(function (x) { return x.classList.contains('m2-sep') ? '|' : (x.firstChild && x.firstChild.textContent || ''); }); }).catch(function () { return []; });
    ok(t + ': 1. Save changes first on the right-click, a line under it', first[0] === 'Save changes' && first[1] === '|', first.join(' / '));
    await page.keyboard.press('Escape'); await settle(page, 200);
    await save();
    var h = await head(), c = await cards();
    ok(t + ': 2. Cmd+S asks where to save', h === 'Where should your maps be saved?', h);
    ok(t + ': 2. cards in order', noFolder ? /this browser.*GitHub.*folder.*\[off\]/.test(c.join('|')) : /^Work from a folder \(recommended\)\|Work on GitHub\|Work in this browser$/.test(c.join('|')), c.join(' | '));
    ok(t + ': 2. no token field', !(await page.isVisible('#m2-ed-gh')));
    var cut = await page.$$eval('.m2-ask-pick .m2-ask-opt > button:first-child span', function (l) { return l.filter(function (s) { return s.scrollWidth > s.clientWidth + 1; }).map(function (s) { return s.textContent; }); });
    ok(t + ': 2. every card\'s line shown whole', !cut.length, cut.join(' | '));
    await page.click('.m2-ask-gh'); await settle(page, 200);
    ok(t + ': 3. GitHub: the token step', await page.isVisible('.m2-ask-tok .m2-ask-tin') && !(await page.isVisible('.m2-ask-pick')));
    var o = new URL(base).hostname.split('.')[0], HOW = 'A fine-grained token for ' + o + '/' + o + '-data and ' + o + '/' + o + '.github.io, with Contents and Actions read and write. It stays in this browser.';
    var tokText = function () { return page.$eval('.m2-ask-tok', function (k) { return k.innerText.replace(/\s+/g, ' ').trim(); }); };
    ok(t + ': 3. the token step says the token\'s kind, its repositories and permissions, and nothing more', (await tokText()) === 'Work on GitHub ' + HOW + ' Connect Back', await tokText());
    ok(t + ': 3. its kind links to GitHub\'s page that makes one', (await page.$eval('.m2-ask-tok .m2-ask-how a', function (a) { return a.href + ' ' + a.target; })) === 'https://github.com/settings/personal-access-tokens/new _blank');
    await page.fill('.m2-ask-tok .m2-ask-tin', 'ghp_' + 'x'.repeat(36));
    ok(t + ': 3. a classic token is warned of under the field', await page.isVisible('.m2-ask-tok .m2-tok-classic') && /classic token/.test(await tokText()));
    await page.fill('.m2-ask-tok .m2-ask-tin', 'github_pat_' + 'x'.repeat(30));
    ok(t + ': 3. a fine-grained one is not', !(await page.isVisible('.m2-ask-tok .m2-tok-classic')));
    await page.fill('.m2-ask-tok .m2-ask-tin', '');
    await page.click('.m2-ask-tok .m2-ask-no'); await settle(page, 200);
    ok(t + ': 3. Back returns to the choices', await page.isVisible('.m2-ask-pick') && !(await page.isVisible('.m2-ask-tok')));
    await page.keyboard.press('Escape'); await settle(page, 300);
    ok(t + ': 3. Esc closes', !(await page.$('.m2-ask')));
    await save();
    ok(t + ': 3. Cmd+S asks again after a cancel', (await head()) === 'Where should your maps be saved?');
    await page.click('.m2-ask-yes'); await settle(page, 300);
    ok(t + ': 3. this browser chosen: closed, still no bar', !(await page.$('.m2-ask')) && !(await bar()));
    await save();
    ok(t + ': 3. Cmd+S then saves, nothing asked', !(await page.$('.m2-ask')));
    await save();
    ok(t + ': 3. nor at the next Cmd+S', !(await page.$('.m2-ask')));
    await page.evaluate(function () { localStorage.setItem('atlas-keep-active', JSON.stringify({ ms: 599950, last: Date.now() })); });
    ok(t + ': 4. just under ten minutes: no bar', !(await bar()));
    await move();
    ok(t + ': 4. ten minutes reached: the bar at the next change', await bar(), await page.evaluate(function () { return localStorage.getItem('atlas-keep-active') + ' ' + !!document.getElementById('m2-keepbar') + ' ' + (window.V ? 1 : 0); }));
    ok(t + ': no script errors', !errs.length, errs.join(' | '));
    await ctx.close();
  };
  await run(false); await run(true);
  await b.close();
  console.log(bad ? bad + ' WRONG' : 'all ok'); process.exit(bad ? 1 : 0);
})();
