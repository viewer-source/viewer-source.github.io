// First visit: where maps are saved is asked at the first edit in a browser, before any change.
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
    var opened = false, open = async function () {
      if (opened) await page.reload({ waitUntil: 'load' }); else await page.goto(base + '#test-glycolysis-sbgn', { waitUntil: 'load' });
      opened = true;
      await page.waitForSelector('.m2-ri[data-win="edit"]', { state: 'attached', timeout: 30000 }); await page.waitForTimeout(2500);
      if (!(await page.isVisible('#m2-editwin'))) await page.click('.m2-ri[data-win="edit"]');
      if (await page.isVisible('#m2-ed-this')) await page.click('#m2-ed-this');
      await page.waitForTimeout(1500);
    };
    var cards = function () { return page.$$eval('.m2-ask-pick .m2-ask-opt > button:first-child', function (l) { return l.map(function (x) { return x.querySelector('b').textContent + (x.disabled ? ' [off]' : ''); }); }); };
    await open();
    var t = noFolder ? 'no folder picker' : 'Chrome';
    var h = await page.textContent('#m2-ask-h').catch(function () { return ''; }), c = await cards();
    ok(t + ': asked at the first edit', h === 'Where should your maps be saved?', h);
    ok(t + ': cards in order', noFolder ? /this browser.*GitHub.*folder.*\[off\]/.test(c.join('|')) : /^Work from a folder \(recommended\)\|Work on GitHub\|Work in this browser$/.test(c.join('|')), c.join(' | '));
    ok(t + ': no token field', !(await page.isVisible('#m2-ed-gh')));
    await page.click('.m2-ask-gh'); await page.waitForTimeout(200);
    ok(t + ': GitHub, the owners step', await page.isVisible('.m2-ask-own') && /only for its owners/.test(await page.textContent('.m2-ask-own')));
    // the guide to a site of one's own: shown, opening the template in a new tab, once the editor names it (ownSite())
    var guide = /function ownSite\(\) \{ return '([^']*)'; \}/.exec(require('fs').readFileSync(path.join(here, 'editor', 'src', 'core.js'), 'utf8'))[1];
    var link = await page.$eval('.m2-ask-own', function (o) { var a = o.querySelector('a.m2-ask-guide'); return a ? a.getAttribute('href') + ' ' + a.target : ''; });
    ok(t + ': the own-site guide ' + (guide ? 'linked' : 'not linked yet'), guide ? link === guide + ' _blank' : !link, link);
    await page.click('.m2-ask-owner'); await page.waitForTimeout(200);
    ok(t + ': then the token step', await page.isVisible('.m2-ask-tok .m2-ask-tin'));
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
