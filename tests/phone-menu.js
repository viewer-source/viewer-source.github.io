// The phone's menu: on a narrow window a ⋮ at the top bar's right opens Theme (Light, Dark, Automatic), Map size and
// Gestures; a choice applies at once, the menu stays open, a tap outside closes it; none on
// a wide window. Automatic draws Dark while the device is dark and Light while it is light, and follows a change of the
// device's setting; Settings offers its themes and Automatic last, and shows Automatic when it is kept; Fog chosen in
// Settings stays drawn in a narrow window, the menu still Light, Dark, Automatic; a kept Cast iron opens as Dark.
//   node tests/phone-menu.js [base address] [--local] [--shots=<folder>]
var mapAddr = require('./lib/map-id.js');
var settle = require('./lib/settle.js');
var { chromium, devices } = require('playwright'), path = require('path'), cp = require('child_process');
var NOISE = require('./lib/noise.js');
var shots = (process.argv.find(function (a) { return /^--shots=/.test(a); }) || '').slice(8);
var args = process.argv.slice(2).filter(function (a) { return !/^--/.test(a); });
var base = args[0] || 'https://viewer-source.github.io/', MAP = 'test-glycolysis-sbgn';
var local = process.argv.indexOf('--local') > 0, here = path.join(__dirname, '..');
function viewerHunks() {
  var d = cp.execFileSync('git', ['diff', '-U2', process.env.REV || 'HEAD', '--', '_includes/atlas-app.html'], { cwd: here, maxBuffer: 1 << 26 }).toString();
  var out = [];
  d.split(/\n(?=@@ )/).slice(1).forEach(function (h) {
    var o = [], n = [];
    h.split('\n').slice(1).forEach(function (l) {
      if (l[0] === ' ') { o.push(l.slice(1)); n.push(l.slice(1)); } else if (l[0] === '-') o.push(l.slice(1)); else if (l[0] === '+') n.push(l.slice(1));
    });
    out.push([o.join('\n'), n.join('\n')]);
  });
  return out;
}
var bad = 0, errs = [];
function ok(what, v, more) { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + what + (more && !v ? '  ' + more : '')); }
(async function () {
  var b = await chromium.launch();
  var open = async function (opts, init) {
    var ctx = await b.newContext(opts), page = await ctx.newPage();
    page.on('pageerror', function (e) { if (!NOISE.test(e.message)) errs.push(e.message); });
    if (init) await page.addInitScript(init.f, init.a);
    if (local) {
      var hunks = viewerHunks();
      await page.route(function (u) { return u.href.split('#')[0] === base.split('#')[0]; }, async function (r) {
        var res = await r.fetch(), t = await res.text(), miss = 0;
        hunks.forEach(function (h) { if (t.indexOf(h[0]) < 0) miss++; else t = t.replace(h[0], function () { return h[1]; }); });
        if (miss) console.log('WRONG the viewer\'s changes did not apply to the page (' + miss + ' of ' + hunks.length + ')');
        r.fulfill({ response: res, body: t, headers: Object.assign({}, res.headers(), { 'content-type': 'text/html; charset=utf-8' }) });
      });
    }
    await page.goto(await mapAddr.url(base + '#' + MAP), { waitUntil: 'load' });
    await page.waitForFunction(function () { var i = document.getElementById('m2-img'); return i && document.getElementById('m2-title').textContent; }, null, { timeout: 30000 });
    await settle(page, 1500);
    return { ctx: ctx, page: page };
  };
  var st = function (page) { return page.evaluate(function () {
    var b = document.getElementById('m2-pm-btn'), m = document.getElementById('m2-pm');
    var picks = m ? Array.from(m.querySelectorAll('[data-theme-pick]')).map(function (x) { return x.textContent + (x.getAttribute('aria-checked') === 'true' ? '*' : ''); }) : [];
    var offered = window.m2ThemeList().filter(function (x) { return window.m2ThemeOffered(x[0]); }).map(function (x) { return x[1]; }).concat(['Automatic']);
    return { offered: 'Light,Dark,Automatic', settings: offered.join(','), btn: !!b && getComputedStyle(b).display !== 'none', open: !!m && !m.hidden, theme: document.documentElement.getAttribute('data-theme'), kept: localStorage.getItem('atlas-theme'), picks: picks.join(','),
      text: m ? m.innerText.replace(/\s+/g, ' ').trim() : '', size: (document.getElementById('m2-pm-size') || {}).value, setSize: document.getElementById('m2-set-size').value };
  }); };
  var phone = Object.assign({}, devices['iPhone 13']);
  var want = function (s, on) { return s.offered.split(',').map(function (n) { return n + (n === on ? '*' : ''); }).join(','); };   // the menu's themes, the one ticked marked *
  // 1. a phone, light device
  var P = await open(phone), page = P.page;
  var s = await st(page);
  ok('phone: the ⋮ shown, menu closed', s.btn && !s.open, JSON.stringify(s));
  await page.tap('#m2-pm-btn'); await settle(page, 300);
  s = await st(page);
  ok('a tap opens the menu', s.open);
  ok('the menu holds Theme: Light, Dark, Automatic, Map size and Gestures, nothing else', s.text === 'THEME ' + s.offered.split(',').join(' ') + ' MAP SIZE ' + (await page.$eval('#m2-set-size-v', function (e) { return e.textContent; })) + ' Gestures', s.text);
  ok('Light ticked by default', s.picks === want(s, 'Light'), s.picks);
  if (shots) await page.screenshot({ path: shots + '/menu-light.png' });
  await page.tap('#m2-pm [data-theme-pick="dark-flat"]'); await settle(page, 400);
  s = await st(page);
  ok('Dark: drawn at once, kept, menu still open, ticked', s.theme === 'dark-flat' && s.kept === 'dark-flat' && s.open && s.picks === want(s, 'Dark'), JSON.stringify(s));
  if (shots) await page.screenshot({ path: shots + '/menu-dark.png' });
  await page.tap('#m2-pm [data-theme-pick="auto"]'); await settle(page, 400);
  s = await st(page);
  ok('Automatic on a light device: Light drawn, auto kept', s.theme === null && s.kept === 'auto' && s.picks === want(s, 'Automatic'), JSON.stringify(s));
  await page.emulateMedia({ colorScheme: 'dark' }); await settle(page, 400);
  s = await st(page);
  ok('the device turns dark: Dark drawn, Automatic still chosen', s.theme === 'dark-flat' && s.kept === 'auto' && s.picks === want(s, 'Automatic'), JSON.stringify(s));
  if (shots) await page.screenshot({ path: shots + '/menu-auto-night.png' });
  await page.emulateMedia({ colorScheme: 'light' }); await settle(page, 400);
  ok('and light again: Light', (await st(page)).theme === null);
  var box = await page.$eval('#m2-pm-size', function (e) { var r = e.getBoundingClientRect(); return [r.left, r.top + r.height / 2, r.width]; });
  await page.mouse.click(box[0] + box[2] * 0.9, box[1]); await settle(page, 400);
  s = await st(page);
  ok('Map size: the slider sets Settings\' Map size', s.size === s.setSize && +s.setSize > 0, JSON.stringify(s));
  await page.tap('#m2-view', { position: { x: 100, y: 300 } }); await settle(page, 300);
  ok('a tap outside closes the menu', !(await st(page)).open);
  await page.tap('#m2-pm-btn'); await settle(page, 200); await page.tap('#m2-pm .m2-pm-tips'); await settle(page, 400);
  ok('Gestures opens Gestures and keys, the menu closed', await page.$eval('#m2-tips', function (e) { return !e.hidden; }) && !(await st(page)).open);
  if (shots) await page.screenshot({ path: shots + '/gestures.png' });
  await page.reload({ waitUntil: 'load' }); await settle(page, 1500);
  ok('Automatic kept over a reload', (await st(page)).kept === 'auto');
  await P.ctx.close();
  // 2. a phone, dark device, Automatic kept: Dark from the first frame
  P = await open(Object.assign({}, phone, { colorScheme: 'dark' }), { f: function () { localStorage.setItem('atlas-theme', 'auto'); }, a: null });
  ok('Automatic on a dark device: Dark from the start', (await st(P.page)).theme === 'dark-flat');
  await P.ctx.close();
  // 3. one list at every width: Settings offers Automatic last and shows it when kept; a wide window keeps it
  P = await open({ viewport: { width: 1300, height: 860 } }, { f: function () { localStorage.setItem('atlas-theme', 'auto'); }, a: null }); page = P.page;
  s = await st(page);
  ok('wide window, Automatic kept, light device: no ⋮, Light drawn', !s.btn && s.theme === null && s.kept === 'auto', JSON.stringify(s));
  var SL = await page.$eval('#m2-set-theme', function (e) { return { names: [].map.call(e.options, function (o) { return o.textContent; }).join(','), values: [].map.call(e.options, function (o) { return o.value; }), value: e.value }; });
  ok('Settings offers its themes and Automatic last (' + s.settings + '), no Cast iron, and shows Automatic', SL.names === s.settings && SL.values.indexOf('cast-iron') < 0 && SL.value === 'auto', JSON.stringify(SL));
  await page.emulateMedia({ colorScheme: 'dark' }); await settle(page, 400);
  ok('the device turns dark: Dark drawn, Settings still shows Automatic', await page.evaluate(function () { return document.documentElement.getAttribute('data-theme') === 'dark-flat' && document.getElementById('m2-set-theme').value === 'auto'; }));
  await page.emulateMedia({ colorScheme: 'light' }); await settle(page, 300);
  await page.setViewportSize({ width: 600, height: 860 }); await settle(page, 500);
  await page.click('#m2-pm-btn'); await settle(page, 300);
  s = await st(page);
  ok('narrowed: the ⋮ menu has Automatic ticked', s.btn && s.open && s.picks === want(s, 'Automatic'), JSON.stringify(s));
  await P.ctx.close();
  // 3b. a theme of Settings alone (Fog): chosen on a wide window, still drawn in a narrow one, the menu unchanged
  P = await open({ viewport: { width: 1300, height: 860 } }); page = P.page;
  var fog = await page.$eval('#m2-set-theme', function (e) { var o = [].filter.call(e.options, function (o) { return !/^(white|dark-flat|auto)$/.test(o.value); })[0]; return o ? [o.value, o.textContent] : null; });
  if (fog) {
    await page.click('.m2-ri[data-win="set"]'); await page.waitForSelector('#m2-set-theme:visible'); await page.selectOption('#m2-set-theme', fog[0]); await settle(page, 400);
    await page.setViewportSize({ width: 600, height: 860 }); await settle(page, 500);
    await page.click('#m2-pm-btn'); await settle(page, 300);
    s = await st(page);
    ok(fog[1] + ' chosen in Settings: drawn in the narrow window, its menu Light, Dark, Automatic, none ticked', s.theme === fog[0] && s.picks === want(s, ''), JSON.stringify(s));
  } else ok('a theme beside Light and Dark offered in Settings', false);
  await P.ctx.close();
  // 4. Cast iron, gone: a kept cast-iron opens as Dark, the key renamed, on a phone too
  P = await open(phone, { f: function () { localStorage.setItem('atlas-theme', 'cast-iron'); }, a: null }); page = P.page;
  s = await st(page);
  ok('a kept cast-iron opens as Dark, the key renamed', s.theme === 'dark-flat' && s.kept === 'dark-flat', JSON.stringify(s));
  await P.ctx.close();
  ok('no page errors', !errs.length, errs.join(' | '));
  console.log(bad ? bad + ' WRONG' : 'all ok');
  await b.close(); process.exit(bad ? 1 : 0);
})();
