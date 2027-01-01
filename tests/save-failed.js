// A save that fails, then leaving the editor and going back: the moves are not lost. GitHub is played by this script
// (page.route on api.github.com, files from a clone of the site's data repository): the first save is refused
// with 500, the next ones go through. On the root page, Glycolysis (GraphML) moved by the arrow keys:
// the save refused (a 5xx, as a lost connection since the outbox, 71f3095d) and said as a state, the grey line
// that the changes are kept in this browser while offline (nothing in red); leaving the editor keeps the line above the
// list; going back starts from the moved file and saves it. Then the same with GitHub changed meanwhile (another tab
// added to the file): since b2816439 the versions are joined, not written over: GitHub's change and the new move both
// in the file saved, silently, as the two changed different items.
//   node tests/save-failed.js <base address> <clone of the site's data repository>
var mapAddr = require('./lib/map-id.js');
var settle = require('./lib/settle.js');   // waits for the page's pending work, the fixed time its limit
require('./lib/side-left.js');   // written for the Edit window in the list's place (Left)
var { chromium } = require('playwright'), fs = require('fs'), path = require('path');
var M = require('./lib/messages.js');   // the editor's messages, wherever they are shown
var base = process.argv[2] || 'https://viewer-source.github.io/';
var data = process.argv[3];   // a clone of the site's data repository
if (!data) { console.log('usage: node tests/save-failed.js <base address> <clone of the data repository>'); process.exit(2); }
(async function () {
  var b = await chromium.launch(), page = await b.newPage({ viewport: { width: 1400, height: 900 } }), errs = [], bad = 0;
  page.on('pageerror', function (e) { errs.push(e.message); });
  var ok = function (what, v, more) { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + what + (more ? '  ' + more : '')); };
  var sha = {}, puts = [], failNext = 1, body = {};
  await page.route('https://api.github.com/**', async function (route) {
    var r = route.request(), u = new URL(r.url()), m = u.pathname.match(/^\/repos\/[^/]+\/[^/]+(\/.*)?$/), rest = m ? m[1] || '' : '';
    var json = function (s, o) { return route.fulfill({ status: s, contentType: 'application/json', body: JSON.stringify(o) }); };
    if (!m) return json(404, {});
    if (rest === '') return json(200, { permissions: { push: true } });
    var c = rest.match(/^\/contents\/(.+)$/);
    if (c && r.method() === 'PUT') {
      var p = decodeURIComponent(c[1]), d = JSON.parse(r.postData());
      puts.push(p);
      if (failNext > 0) { failNext--; return json(500, { message: 'test: refused' }); }
      if (sha[p] && d.sha !== sha[p]) return json(409, { message: 'test: sha does not match' });   // as GitHub: a save on an older version refused
      body[p] = Buffer.from(d.content, 'base64').toString('utf8'); sha[p] = 'saved' + puts.length;
      return json(200, { content: { sha: sha[p] } });
    }
    if (c) {
      var p2 = decodeURIComponent(c[1]), f = path.join(data, p2);
      var text = body[p2] != null ? body[p2] : fs.existsSync(f) && fs.statSync(f).isFile() ? fs.readFileSync(f, 'utf8') : null;
      if (text == null) return json(404, { message: 'Not Found' });
      if (!sha[p2]) sha[p2] = 'start';
      if (/raw/.test(r.headers().accept || '')) return route.fulfill({ status: 200, contentType: 'text/plain', body: text });
      return json(200, { sha: sha[p2], content: Buffer.from(text).toString('base64') });
    }
    if (/dispatches$/.test(rest)) return route.fulfill({ status: 204, body: '' });
    return json(404, { message: 'Not Found' });
  });
  var status = function () { return M.status(page); };
  // the changes waiting: while editing, the dot's trouble (msgs.js, read by M.waiting); editing left, the line above the list (.m2-wait)
  var waiting = async function () { var l = await page.evaluate(function () { return Array.from(document.querySelectorAll('.m2-wait')).filter(function (x) { return x.offsetParent && !x.hidden; }).map(function (x) { return x.textContent; }).join(' | '); }); return l || M.waiting(page); };
  var OFF = /Offline: changes to 1 map kept in this browser/;
  var now = function () { return page.evaluate(function () { var n = window.m2EditNow(); return n ? n.text : null; }); };
  var edit = async function () {
    await page.click('.m2-ri[data-win="edit"]');
    await page.waitForFunction(function () { return !!(window.m2EditNow && window.m2EditNow()); }, null, { timeout: 30000 }); await settle(page, 1500);
  };
  var leave = async function () { await page.click('.m2-ri[data-win="list"]'); await settle(page, 800); };
  var moveOne = async function () {
    var c = await page.$$eval('#m2-img [data-n]', function (l) { for (var g of l) { var r = g.getBoundingClientRect(); if (r.width > 20 && r.left > 300 && r.top > 100 && r.right < 1380 && r.bottom < 880) return [r.left + r.width / 2, r.top + r.height / 2]; } return null; });
    await page.mouse.click(c[0], c[1]); await settle(page, 300);
    for (var i = 0; i < 3; i++) { await page.keyboard.press('Shift+ArrowRight'); await settle(page, 120); }
    await settle(page, 400);
  };
  await page.goto(base, { waitUntil: 'load' });
  await page.evaluate(function () { localStorage.setItem('atlas-edit-token', 'test-token'); });
  await page.goto(await mapAddr.url(base + '#test-glycolysis-graphml'), { waitUntil: 'load' }); await page.waitForSelector('.m2-ri[data-win="edit"]', { timeout: 30000 });
  await settle(page, 1500);
  await edit();
  var t0 = await now();
  await moveOne();
  var moved = await now();
  ok('a node moved', moved && moved !== t0);
  await settle(page, 5000);
  ok('the save refused and said in the grey line, not in red', puts.length === 1 && OFF.test(await waiting()) && !(await status()), puts.length + ' | ' + (await waiting()) + ' | ' + (await status()));
  await leave();
  ok('leaving the editor keeps the line', OFF.test(await waiting()), await waiting());
  await edit();
  ok('going back starts from the moved file', (await now()) === moved);
  await settle(page, 5000);
  var p = puts[0];
  ok('and saves it', puts.length === 2 && body[p] != null, puts.length + ' | ' + (await status()));
  ok('the file saved has the moves', body[p] === moved);

  // GitHub changed meanwhile
  failNext = 1;
  await moveOne();
  var moved2 = await now();
  await settle(page, 5000);
  await leave();
  ok('a second refused save, the line kept', OFF.test(await waiting()), await waiting());
  var other = moved.replace(/<\/graphml>\s*$/, '<!-- another tab -->\n</graphml>\n');
  sha[p] = 'someone-else'; body[p] = other;   // another tab saved meanwhile
  await edit(); await settle(page, 6000);
  ok('GitHub changed meanwhile: its change not written over', /<!-- another tab -->/.test(body[p] || ''));
  ok('and the second move joined in', moved2 !== moved && (body[p] || '').replace('<!-- another tab -->\n', '').replace(/\n$/, '') === moved2.replace(/\n$/, ''));
  ok('silently, nothing waiting', !(await status()) && !(await waiting()), (await status()) + ' | ' + (await waiting()));
  ok('no script error', !errs.length, errs.join(' | '));
  await b.close(); process.exit(bad ? 1 : 0);
})();
