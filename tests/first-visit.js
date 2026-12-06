// First visit, on the Default page (the bar's page, V.keepBar): where maps are saved is asked at the first change in a browser, not at the first edit (book/keeping.md,
// An effortless start: nothing is asked before there is something to keep).
//   0. Editing alone asks nothing; a move (Cmd+A, an arrow key) asks.
//   1. Chrome (folder picker): Work from a folder, Work on GitHub, Work in this browser, in that order; no token field.
//   2. A browser without the folder picker: this browser, GitHub, the folder greyed.
//   3. GitHub leads to the owners step (with the link to the own-site guide once there is one), then the token step; Cancel asks again on the next page, a choice does not.
//   node tests/first-visit.js [base address] [--local]
var { chromium } = require('playwright'), path = require('path');
var base = process.argv[2] && process.argv[2][0] !== '-' ? process.argv[2] : 'https://viewer-source.github.io/';
var local = process.argv.indexOf('--local') > 0, here = path.join(__dirname, '..');
(async function () {
  var bad = 0, ok = function (what, v, more) { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + what + (more ? '  ' + more : '')); };
  var b = await chromium.launch();
  var run = async function (noFolder) {
    var ctx = await b.newContext({ viewport: { width: 1400, height: 900 } }), page = await ctx.newPage(), errs = [];
    page.on('pageerror', function (e) { errs.push(e.message); });
    await page.addInitScript(function () { try { localStorage.setItem('atlas-where-test', '1'); } catch (e) {} });   // a test browser is asked only on request
    if (noFolder) await page.addInitScript(function () { delete window.showDirectoryPicker; delete Window.prototype.showDirectoryPicker; });
    if (local) { var ed = require('./editor-now.js')(here); await page.route(/\/editor\/editor\.js/, function (r) { r.fulfill({ contentType: 'application/javascript', body: ed }); }); }
    var opened = false, before = false, open = async function () {
      if (opened) await page.reload({ waitUntil: 'load' }); else await page.goto(base + '#test-glycolysis-sbgn', { waitUntil: 'load' });
      opened = true;
      await page.waitForSelector('.m2-ri[data-win="edit"]', { state: 'attached', timeout: 30000 }); await page.waitForTimeout(2500);
      if (!(await page.isVisible('#m2-editwin'))) await page.click('.m2-ri[data-win="edit"]');
      if (await page.isVisible('#m2-ed-this')) await page.click('#m2-ed-this');
      await page.waitForTimeout(1500);
      before = !!(await page.$('.m2-ask'));
      if (!before) { await page.keyboard.press('Control+a'); await page.keyboard.press('ArrowRight'); await page.waitForTimeout(1500); }
    };
    var cards = function () { return page.$$eval('.m2-ask-pick .m2-ask-opt > button:first-child', function (l) { return l.map(function (x) { return x.querySelector('b').textContent + (x.disabled ? ' [off]' : ''); }); }); };
    await open();
    var t = noFolder ? 'no folder picker' : 'Chrome';
    var h = await page.textContent('#m2-ask-h').catch(function () { return ''; }), c = await cards();
    ok(t + ': 0. nothing asked at the first edit, before a change', !before);
    ok(t + ': asked at the first change', h === 'Where should your maps be saved?', h);
    ok(t + ': cards in order', noFolder ? /this browser.*GitHub.*folder.*\[off\]/.test(c.join('|')) : /^Work from a folder \(recommended\)\|Work on GitHub\|Work in this browser$/.test(c.join('|')), c.join(' | '));
    ok(t + ': no token field', !(await page.isVisible('#m2-ed-gh')));
    await page.click('.m2-ask-gh'); await page.waitForTimeout(200);
    // a second step: the token asked, nothing else said
    ok(t + ': GitHub: the token step', await page.isVisible('.m2-ask-tok .m2-ask-tin') && !(await page.isVisible('.m2-ask-pick')));
    ok(t + ': the token step says nothing more', (await page.$eval('.m2-ask-tok', function (k) { return k.innerText.replace(/\s+/g, ' ').trim(); })) === 'Work on GitHub Connect Back');
    await page.click('.m2-ask-tok .m2-ask-no'); await page.waitForTimeout(200);
    ok(t + ': Back returns to the choices', await page.isVisible('.m2-ask-pick') && !(await page.isVisible('.m2-ask-tok')));
    await page.click('.m2-ask-gh'); await page.waitForTimeout(200);
    await page.keyboard.press('Escape'); await page.waitForTimeout(300);
    ok(t + ': Esc closes; Switch where maps are saved shown, no token field', !(await page.$('.m2-ask')) && await page.isVisible('#m2-ed-gh-off') && !(await page.isVisible('#m2-ed-gh')));
    await open();
    ok(t + ': cancelled, asked again on the next page', !!(await page.$('.m2-ask')));
    await page.click('.m2-ask-yes'); await page.waitForTimeout(300);
    await open();
    ok(t + ': this browser chosen, not asked again', !(await page.$('.m2-ask')));
    await page.click('#m2-ed-gh-off'); await page.waitForTimeout(300);
    ok(t + ': Switch still says Switch', (await page.textContent('#m2-ask-h')) === 'Switch where maps are saved');
    ok(t + ': no script errors', !errs.length, errs.join(' | '));
    await ctx.close();
  };
  await run(false); await run(true);
  await b.close();
  console.log(bad ? bad + ' WRONG' : 'all ok'); process.exit(bad ? 1 : 0);
})();
