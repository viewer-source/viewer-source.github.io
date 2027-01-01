// An Activity Flow activity's kind under Change identity: on EGFR signalling (SBGN-ML AF), the
// right-click on an activity holds Change identity (no Make ... activity items of its own), its unit items worded as
// PD's (Add unit of information, never "... text"); Change identity lists Activity and the five activities with a unit,
// its own greyed; choosing Metabolite activity makes it one (greyed there next time), one undo takes it back. Nothing is
// saved (no token).
//   node tests/af-change-identity.js [base] [viewer folder: its editor routed in]
var mapAddr = require('./lib/map-id.js');
var settle = require('./lib/settle.js');
var { chromium } = require('playwright');
var argv = process.argv.slice(2), base = argv[0] || 'https://viewer-source.github.io/', local = argv[1];
(async function () {
  var b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1400, height: 900 } }), bad = 0, errs = [];
  var ok = function (what, v, more) { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + what + (more && !v ? '  ' + more : '')); };
  p.on('pageerror', function (e) { errs.push(e.message); });
  if (local) { var ed = require('./editor-now.js')(local); await p.route(/\/editor\/editor\.js/, function (r) { r.fulfill({ contentType: 'application/javascript', body: ed }); }); }
  await p.goto(await mapAddr.url(base + '#egfr-signalling-lines-2'), { waitUntil: 'load' });
  await p.waitForSelector('.m2-ri[data-win="edit"]', { timeout: 30000 }); await settle(p, 1500);
  await p.click('.m2-ri[data-win="edit"]');
  await p.waitForFunction(function () { var n = window.m2EditNow && window.m2EditNow(); return !!n && !!n.text; }, null, { timeout: 60000 }); await settle(p, 2500);
  var at = await p.evaluate(function () {
    var g = [].slice.call(document.querySelectorAll('#m2-img [data-n]')).filter(function (g) { return g.getAttribute('data-n').indexOf('__') < 0 && /^EGFR$/.test((g.textContent || '').trim()); })[0];
    if (!g) return null; var r = g.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2];
  });
  ok('EGFR drawn', !!at); if (!at) { await b.close(); process.exit(1); }
  var t0 = await p.evaluate(function () { return window.m2EditNow().text; });
  var items = async function () { await p.keyboard.press('Escape'); await p.mouse.click(at[0], at[1], { button: 'right' }); await settle(p, 500); return p.evaluate(function () { var m = document.querySelector('.m2-cx:not(.m2-ci)'); return m ? [].map.call(m.querySelectorAll('button'), function (x) { return x.textContent.trim(); }) : []; }); };
  var it = await items();
  ok('Change identity on an activity', it.some(function (x) { return /^Change identity/.test(x); }), JSON.stringify(it));
  ok('no Make ... activity items of its own', !it.some(function (x) { return /^Make .* activity/.test(x); }), JSON.stringify(it));
  ok('the unit items worded as PD\'s', it.some(function (x) { return /^(Add|Edit) unit of information$/.test(x.replace(/[A-Z][a-z]*\+.*$/, '').trim()); }) && !it.some(function (x) { return /information text/.test(x); }), JSON.stringify(it));
  var open = async function () { var bt = await p.$$('.m2-cx:not(.m2-ci) button'); for (var x of bt) if (/^Change identity/.test((await x.textContent()).trim())) { await x.hover(); await x.click(); break; } await settle(p, 500); return p.evaluate(function () { var m = document.querySelector('.m2-ci'); return m ? [].map.call(m.querySelectorAll('button'), function (x) { return [x.textContent.trim(), x.disabled]; }) : []; }); };
  var kinds = await open();
  ok('its kinds: Activity and the five with a unit', kinds.length === 6 && kinds[0][0] === 'Activity' && kinds.some(function (k) { return k[0] === 'Metabolite activity'; }), JSON.stringify(kinds));
  ok('its own greyed', kinds.filter(function (k) { return k[1]; }).length === 1, JSON.stringify(kinds));
  await p.locator('.m2-ci button').filter({ hasText: /^Metabolite activity$/ }).click(); await settle(p, 1500);
  ok('the file changed', (await p.evaluate(function () { return window.m2EditNow().text; })) !== t0);
  await items(); var k2 = await open();
  ok('Metabolite activity now its own', k2.some(function (k) { return k[0] === 'Metabolite activity' && k[1]; }), JSON.stringify(k2));
  await p.keyboard.press('Escape'); await p.keyboard.press('Escape'); await p.mouse.click(5, 5); await settle(p, 300);
  await p.keyboard.press('Control+z'); await settle(p, 1500);
  ok('one undo takes it back', (await p.evaluate(function () { return window.m2EditNow().text; })) === t0);
  ok('no script error', !errs.length, errs.join(' | '));
  await b.close();
  console.log(bad ? bad + ' WRONG' : 'all ok');
  process.exit(bad ? 1 : 0);
})();
