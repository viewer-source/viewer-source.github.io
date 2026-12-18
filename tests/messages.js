// The editor's messages out of the Edit window (editor/src/msgs.js): each text in its place by the one table, a window
// where work is in danger or the person must act (once per cause), the red dot on the Edit button while a trouble lasts
// (a press opens a window with the state now), a note by the pointer for one action not done, nothing for a refusal or
// a cancel; every message of the first three in the one list (Settings, Message history). On the root page, Glycolysis
// (GraphML, drawn partly at negative places: the move to zero is by design and said nowhere), no token. Nothing is saved.
//   node tests/messages.js [base address] [--local]   (PAGE=<built page>: served in place of the site's root page)
// --local: the editor of the working tree routed into the live page, to check before a release.
require('./lib/side-left.js');   // written for the Edit window in the list's place (Left)
var { chromium } = require('playwright'), path = require('path');
var M = require('./lib/messages.js');
var base = process.argv[2] && process.argv[2][0] !== '-' ? process.argv[2] : 'https://viewer-source.github.io/';
var local = process.argv.indexOf('--local') > 0, here = path.join(__dirname, '..'), bad = 0;
var ok = function (what, v, more) { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + what + (more && !v ? '  ' + more : '')); };
(async function () {
  var b = await chromium.launch(), ctx = await b.newContext({ viewport: { width: 1400, height: 900 } }), page = await ctx.newPage(), errs = [];
  page.on('pageerror', function (e) { errs.push(e.message); });
  if (process.env.PAGE) await ctx.route(function (u) { return u.origin + u.pathname === base.replace(/\/$/, '') + '/'; }, function (r) { r.fulfill({ status: 200, contentType: 'text/html', body: require('fs').readFileSync(process.env.PAGE, 'utf8') }); });   // PAGE=<built page>: served in place of the site's root page
  if (local) {
    var built = require(path.join(here, 'editor', 'build.js')).files(require(require.resolve('esbuild', { paths: [here] })));
    await ctx.route(/\/editor\/editor\.js(\?|$)/, function (r) { r.fulfill({ contentType: 'application/javascript', body: built.js }); });
    // the page's styles of the messages, from the working tree (the live page may be older)
    var css = require('fs').readFileSync(path.join(here, '_includes', 'atlas-app.html'), 'utf8').split('\n').filter(function (x) { return /^  \.(m2-mdot|m2-mnote|m2-say \{|m2-ri\[data-win="edit"\] \{)|^  \.m2-mnote\[hidden\]/.test(x); }).join('\n');
    await ctx.addInitScript(function (css) { document.addEventListener('DOMContentLoaded', function () { var s = document.createElement('style'); s.textContent = css; document.head.appendChild(s); }); }, css);
  }
  await page.goto(base, { waitUntil: 'load' });
  await page.evaluate(function () { localStorage.clear(); localStorage.setItem('atlas-where-asked', '1'); localStorage.setItem('atlas-say-test', '1'); });   // the viewer's own windows, as a person meets them
  await page.goto(base + '#test-glycolysis-graphml', { waitUntil: 'load' });
  await page.waitForSelector('.m2-ri[data-win="edit"]', { timeout: 30000 }); await page.waitForTimeout(1500);
  await page.mouse.move(700, 500);
  await page.click('.m2-ri[data-win="edit"]');
  await page.waitForFunction(function () { var n = window.m2EditNow && window.m2EditNow(); return n && n.svg; }, null, { timeout: 30000 }); await page.waitForTimeout(2500);
  var say = function (t) { return page.evaluate(function (t) { window.m2Messages.say(t); }, t); };
  var letGo = function () { return page.evaluate(function () { window.m2Messages.letGo(); }); };
  var win = function () { return page.$eval('.m2-say', function (w) { return w.innerText; }).catch(function () { return ''; }); };
  var closeWin = async function () { if (await page.$('.m2-say')) { await page.keyboard.press('Escape'); await page.waitForTimeout(200); } };
  var dot = function () { return page.$eval('#m2-rail .m2-ri[data-win="edit"] .m2-mdot', function (d) { return !d.hidden && !!d.offsetParent; }).catch(function () { return false; }); };
  var note = function () { return page.$eval('.m2-mnote', function (n) { var r = n.getBoundingClientRect(); return n.hidden ? null : { text: n.textContent, x: r.left, y: r.top, red: getComputedStyle(n).color }; }).catch(function () { return null; }); };
  var panel = function () { return page.$eval('#m2-editwin', function (w) { return Array.from(w.querySelectorAll('p')).filter(function (p) { return p.offsetParent && /Everything moved|Not saved|kept in this browser|Saving to the folder/.test(p.textContent); }).length; }); };

  // the move to zero on opening: by design, said nowhere (no note, not listed, no window, nothing in the Edit window)
  var l = await M.list(page), n0 = await note();
  ok('the move to zero not said', l.length === 0 && !(n0 && /Everything moved/.test(n0.text)), JSON.stringify(l));
  ok('no window for it', !(await win()));
  ok('nothing said in the Edit window', (await panel()) === 0);

  // a note by the pointer, gone by itself
  await page.mouse.move(600, 400);
  await say('Image not added (the file is not an image).');
  var n = await note();
  ok('one action not done: a note by the pointer', !!n && /^Image not added/.test(n.text) && Math.abs(n.x - 614) < 40 && Math.abs(n.y - 418) < 40, JSON.stringify(n));
  ok('the note in red', !!n && n.red !== 'rgb(0, 0, 0)', n && n.red);
  await page.waitForTimeout(9000);
  ok('the note gone after a few seconds', !(await note()));

  // a save failing: the dot, no window; gone with the next thing that works
  await say('Not saved to the folder (the disk is full).');
  ok('a save failing: the dot on the Edit button', await dot());
  ok('no window for it', !(await win()));
  ok('the trouble in the dot', /disk is full/.test((await M.marks(page)).save || ''));
  await page.click('#m2-rail .m2-ri[data-win="edit"] .m2-mdot');
  await page.waitForTimeout(300);
  ok('a press on the dot: a window with the state now', /disk is full/.test(await win()), await win());
  ok('the Edit window not toggled by that press', await page.$eval('#m2-editwin', function (w) { return !!w.offsetParent; }));
  await closeWin();
  await letGo();
  ok('the next thing that works: the dot gone', !(await dot()));

  // work in danger: a window, once per cause, the dot while it lasts
  await say('GitHub refused the token. Changes are kept in this browser. Connect with a new token.');
  ok('the token refused: a window', /GitHub refused the token/.test(await win()));
  ok('with All messages', !!(await page.$('.m2-say button:has-text("All messages")')));
  await closeWin();
  ok('the dot while it lasts', await dot());
  await say('Not saved (x).'); await say('GitHub refused the token. Changes are kept in this browser. Connect with a new token.');
  ok('said again: no second window', !(await win()));
  await letGo();

  // the map cannot be edited: a window every time it happens (not within a few seconds)
  await say('Test map cannot be edited: its file did not load (404).');
  ok('cannot edit: a window', /Test map cannot be edited/.test(await win()));
  await page.click('.m2-say button:has-text("All messages")'); await page.waitForTimeout(300);
  var all = await win();
  ok('All messages: the list, newest first', /^Messages/.test(all) && all.indexOf('cannot be edited') < all.indexOf('Image not added'), all.slice(0, 300));
  await closeWin();

  // a refusal or a cancel: nothing, not listed
  var c0 = (await M.list(page)).length;
  await say('No folder chosen (the user aborted a request).');
  ok('a cancel: nothing said, not listed', !(await win()) && !(await dot()) && (await M.list(page)).length === c0 && !(await note()) || ((await note()) || {}).text !== 'No folder chosen (the user aborted a request).');

  // the list from Settings
  await page.click('.m2-ri[data-win="set"]'); await page.waitForTimeout(300);
  var go = await page.$('#m2-setwin .m2-set-msgs-go');
  ok('Settings: Message history, with the count', !!go && /Message history \(\d+\)/.test(await go.textContent()));
  if (go) { await go.click(); await page.waitForTimeout(300); }
  ok('Settings opens the same list', /GitHub refused the token/.test(await win()));
  await closeWin();
  ok('no script error', errs.length === 0, errs.join(' | '));
  await b.close();
  console.log(bad ? bad + ' wrong' : 'all ok'); process.exit(bad ? 1 : 0);
})();
