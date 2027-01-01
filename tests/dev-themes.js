// Themes offered to visitors (the page's window.m2Themes, book viewer/developer-window-1): a theme marked off is not in
// Settings' Theme, and a browser that kept it falls back to Light before the page is painted; the developer window's
// tool Themes lists every theme, shows any of them (kept over a reload), tries one offered or not in this browser with
// the command that makes it the release, and Back to the release's; its rows moved by a handle (dragged, or the arrow
// keys) give Settings' order, tried here the same way; ?dev=0 drops what it kept.
//   node tests/dev-themes.js [base address] [--local]   (--local: the working tree's page changes and dev/ files)
var mapAddr = require('./lib/map-id.js'), settle = require('./lib/settle.js');
var { chromium } = require('playwright'), fs = require('fs'), path = require('path'), cp = require('child_process');
var base = process.argv[2] && process.argv[2][0] !== '-' ? process.argv[2] : 'https://viewer-source.github.io/';
var local = process.argv.indexOf('--local') > 0, here = path.join(__dirname, '..');
function hunks() {
  var d = cp.execFileSync('git', ['diff', '-U2', process.env.REV || 'HEAD', '--', '_includes/atlas-app.html'], { cwd: here, maxBuffer: 1 << 26 }).toString();
  return d.split(/\n(?=@@ )/).slice(1).map(function (h) {
    var o = [], n = [];
    h.split('\n').slice(1).forEach(function (l) { if (l[0] === ' ') { o.push(l.slice(1)); n.push(l.slice(1)); } else if (l[0] === '-') o.push(l.slice(1)); else if (l[0] === '+') n.push(l.slice(1)); });
    var lq = function (s) { return s.replace(/\{\{ include\.dev \| default: "\/dev\/" \}\}/g, '/dev/'); };
    return [lq(o.join('\n')), lq(n.join('\n'))];
  });
}
(async function () {
  var bad = 0, ok = function (what, v, more) { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + what + (more && !v ? '  ' + more : '')); };
  var b = await chromium.launch(), ctx = await b.newContext({ viewport: { width: 1400, height: 900 } }), page = await ctx.newPage(), errs = [];
  page.on('pageerror', function (e) { errs.push(e.message); });
  if (local) {
    var hs = hunks(), root = base.split('#')[0];
    await ctx.route(function (u) { return u.href.split('#')[0].split('?')[0] === root; }, async function (r) {
      var res = await r.fetch(), t = await res.text(), miss = 0;
      hs.forEach(function (h) { if (t.indexOf(h[0]) >= 0) t = t.replace(h[0], function () { return h[1]; }); else miss++; });
      if (miss) console.log('note  ' + miss + ' of ' + hs.length + ' changes not found in the live page');
      r.fulfill({ response: res, body: t, headers: Object.assign({}, res.headers(), { 'content-type': 'text/html; charset=utf-8' }) });
    });
    await ctx.route(/\/dev\/[\w./-]+(\?.*)?$/, function (r) {
      var p = new URL(r.request().url()).pathname.replace(/^.*\/dev\//, 'dev/'), f = path.join(here, p);
      if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' });
      r.fulfill({ status: 200, contentType: /\.js$/.test(p) ? 'application/javascript' : 'text/plain', body: fs.readFileSync(f, 'utf8') });
    });
  }
  var addr = await mapAddr.url(base + '#test-glycolysis-sbgn'), withQ = function (q) { return addr.replace(/(#|$)/, q + '$1'); };
  var go = async function (u) { await page.goto(u, { waitUntil: 'load' }); await page.waitForSelector('#m2-setwin', { state: 'attached', timeout: 30000 }); await settle(page, 1200); };
  var offered = function () { return page.$$eval('#m2-set-theme option', function (l) { return l.map(function (o) { return o.value; }).filter(function (v) { return v !== 'auto'; }).join(','); }); };   // the themes (Automatic, always last, aside)
  await go(addr);
  var list = await page.evaluate(function () { return window.m2Themes; });
  var offKeys = list.filter(function (x) { return x[2] === 'off'; }).map(function (x) { return x[0]; });
  ok('the release marks Manga not offered', offKeys.indexOf('manga') >= 0, JSON.stringify(list));
  ok('Settings offers every theme but those marked off', await offered() === list.filter(function (x) { return x[2] !== 'off'; }).map(function (x) { return x[0]; }).join(','), await offered());
  await page.evaluate(function () { localStorage.setItem('atlas-theme', 'manga'); });
  await page.reload({ waitUntil: 'load' }); await page.waitForSelector('#m2-setwin', { state: 'attached', timeout: 30000 }); await settle(page, 1200);
  ok('a visitor who kept Manga: Light, before anything is painted, the key gone', (await page.getAttribute('html', 'data-theme')) === null && (await page.evaluate(function () { return localStorage.getItem('atlas-theme'); })) === null);
  await page.keyboard.press('Control+Shift+D'); await page.waitForSelector('#m2-dev', { state: 'visible', timeout: 15000 });
  await page.selectOption('#m2-dev .m2-dev-tool', 'Themes'); await settle(page, 300);
  var rows = await page.$$eval('#m2-dev .m2-dev-theme-row', function (l) { return l.map(function (r) { return r.dataset.theme + ':' + r.querySelector('input').checked; }); });
  ok('the tool Themes lists every theme, ticked when offered', rows.join() === list.map(function (x) { return x[0] + ':' + (x[2] !== 'off'); }).join(), rows.join());
  await page.click('#m2-dev .m2-dev-theme-row[data-theme="manga"] .m2-ui-radio'); await settle(page, 500);
  ok('Manga shown from the tool, though not offered', (await page.getAttribute('html', 'data-theme')) === 'manga');
  ok('Settings shows it chosen', (await page.$eval('#m2-set-theme', function (s) { return s.value; })) === 'manga');
  await page.reload({ waitUntil: 'load' }); await page.waitForSelector('#m2-setwin', { state: 'attached', timeout: 30000 }); await settle(page, 1200);
  ok('a reload: Manga kept, as shown from the developer window', (await page.getAttribute('html', 'data-theme')) === 'manga');
  if (!(await page.isVisible('#m2-dev'))) { await page.keyboard.press('Control+Shift+D'); await page.waitForSelector('#m2-dev', { state: 'visible', timeout: 15000 }); }
  ok('a reload: on the tool Themes, the one used last', (await page.$eval('#m2-dev .m2-dev-tool', function (s) { return s.value; })) === 'Themes');
  await page.click('#m2-dev .m2-dev-theme-row[data-theme="manga"] input'); await settle(page, 300);
  ok('Manga ticked: offered in Settings in this browser', (await offered()).split(',').indexOf('manga') >= 0, await offered());
  var t = await page.textContent('#m2-dev .m2-dev-body');
  ok('the tool says it is tried here and gives the command', /tried here; the release: not offered/.test(t) && /node tests\/looks\.js themes manga=on --write/.test(t), t.slice(0, 300));
  await page.click('#m2-dev .m2-dev-acts button:text-is("Back to the release\'s")'); await settle(page, 300);
  ok('Back to the release\'s: Manga not ticked, nothing tried', !(await page.$eval('#m2-dev .m2-dev-theme-row[data-theme="manga"] input', function (c) { return c.checked; })) && (await page.evaluate(function () { return localStorage.getItem('atlas-dev-themes'); })) === null);
  await page.click('#m2-dev .m2-dev-theme-row[data-theme="white"] .m2-ui-radio'); await settle(page, 300);
  ok('Light shown: Settings offers the release\'s themes again', await offered() === list.filter(function (x) { return x[2] !== 'off'; }).map(function (x) { return x[0]; }).join(','), await offered());
  // the order: a row dragged by its handle, one moved by the arrow keys; Settings lists them so, kept over a reload,
  // the command carries it, Back to the release's and ?dev=0 drop it
  var rowKeys = function () { return page.$$eval('#m2-dev .m2-dev-theme-row', function (l) { return l.map(function (r) { return r.dataset.theme; }).join(); }); };
  var rel = list.map(function (x) { return x[0]; }), relOffered = list.filter(function (x) { return x[2] !== 'off'; }).map(function (x) { return x[0]; });
  var g = await page.$('#m2-dev .m2-dev-theme-row[data-theme="dark-flat"] .m2-dev-grip'), gb = await g.boundingBox();
  var fb = await (await page.$('#m2-dev .m2-dev-theme-row[data-theme="' + rel[0] + '"]')).boundingBox();
  await page.mouse.move(gb.x + gb.width / 2, gb.y + gb.height / 2); await page.mouse.down();
  for (var s = 1; s <= 8; s++) await page.mouse.move(gb.x + gb.width / 2, gb.y + gb.height / 2 + (fb.y + 4 - gb.y - gb.height / 2) * s / 8);
  await page.mouse.up(); await settle(page, 300);
  var want = ['dark-flat'].concat(rel.filter(function (k) { return k !== 'dark-flat'; }));
  ok('Dark dragged by its handle to the top', await rowKeys() === want.join(), await rowKeys());
  ok('Settings lists the themes in that order', await offered() === want.filter(function (k) { return relOffered.indexOf(k) >= 0; }).join(), await offered());
  await page.focus('#m2-dev .m2-dev-theme-row[data-theme="dark-flat"] .m2-dev-grip'); await page.keyboard.press('ArrowDown'); await settle(page, 300);
  want = [want[1], 'dark-flat'].concat(want.slice(2));
  ok('the arrow key down on its handle: Dark one place lower, the handle still focused', await rowKeys() === want.join() && await page.evaluate(function () { var a = document.activeElement; return !!a && a.classList.contains('m2-dev-grip') && a.closest('.m2-dev-theme-row').dataset.theme === 'dark-flat'; }), await rowKeys());
  t = await page.textContent('#m2-dev .m2-dev-body');
  ok('the tool says the order is tried here and gives it in the command', /Order tried here; the release: /.test(t) && t.indexOf('node tests/looks.js themes order=' + want.join(',') + ' --write') >= 0, t.slice(0, 400));
  await page.reload({ waitUntil: 'load' }); await page.waitForSelector('#m2-setwin', { state: 'attached', timeout: 30000 }); await settle(page, 1200);
  ok('a reload: the order kept in Settings', await offered() === want.filter(function (k) { return relOffered.indexOf(k) >= 0; }).join(), await offered());
  if (!(await page.isVisible('#m2-dev'))) { await page.keyboard.press('Control+Shift+D'); await page.waitForSelector('#m2-dev', { state: 'visible', timeout: 15000 }); }
  await page.click('#m2-dev .m2-dev-acts button:text-is("Back to the release\'s")'); await settle(page, 300);
  ok('Back to the release\'s: the release\'s order, in the tool and in Settings', await rowKeys() === rel.join() && await offered() === relOffered.join() && (await page.evaluate(function () { return localStorage.getItem('atlas-dev-theme-order'); })) === null, await rowKeys() + ' / ' + await offered());
  await page.focus('#m2-dev .m2-dev-theme-row[data-theme="' + rel[0] + '"] .m2-dev-grip'); await page.keyboard.press('ArrowDown'); await settle(page, 300);
  ok('the first moved down by one: kept', (await page.evaluate(function () { return localStorage.getItem('atlas-dev-theme-order'); })) !== null);
  await page.keyboard.press('ArrowUp'); await settle(page, 300);
  ok('the release\'s order again: nothing kept, no command', (await page.evaluate(function () { return localStorage.getItem('atlas-dev-theme-order'); })) === null && !(await page.$('#m2-dev .m2-dev-acts')));
  await page.keyboard.press('ArrowDown'); await settle(page, 300);
  await page.click('#m2-dev .m2-dev-theme-row[data-theme="manga"] .m2-ui-radio'); await settle(page, 300);
  await go(withQ('?dev=0'));
  ok('?dev=0: Manga dropped, Light', (await page.getAttribute('html', 'data-theme')) === null);
  ok('?dev=0: the order tried dropped, Settings in the release\'s order', await offered() === relOffered.join() && (await page.evaluate(function () { return localStorage.getItem('atlas-dev-theme-order'); })) === null, await offered());
  ok('no page errors', !errs.length, errs.slice(0, 3).join(' | '));
  await b.close();
  console.log(bad ? bad + ' wrong' : 'all ok');
  process.exit(bad ? 1 : 0);
})();
