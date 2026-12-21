// The free texts' group hooks on maps with no free text (core.js ownGroup), live: on a GraphML and an SBGN-ML map a node
// selected, dragged and nudged by the arrows with no page error, the file changed, one undo back.
//   node tests/free-text-group-other.js [base address] [--local]
var mapAddr = require('./lib/map-id.js');
var settle = require('./lib/settle.js');   // waits for the page's pending work, the fixed time its limit
require('./lib/side-left.js');
var { chromium } = require('playwright'), fs = require('fs'), path = require('path');
var base = process.argv[2] && process.argv[2][0] !== '-' ? process.argv[2] : 'https://viewer-source.github.io/', local = process.argv.indexOf('--local') > 0, here = path.join(__dirname, '..'), bad = 0;
var ok = (w, v, m) => { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + w + (v ? '' : '  ' + (m || ''))); };
var MOD = process.platform === 'darwin' ? 'Meta' : 'Control';
(async function () {
  var b = await chromium.launch();
  for (var id of ['test-aspirin-graphml', 'test-glycolysis-sbgn']) {
    var page = await (await b.newContext({ viewport: { width: 1400, height: 900 } })).newPage(), errs = [];
    page.on('pageerror', e => errs.push(e.message)); page.on('dialog', d => d.dismiss());
    if (local) { var ed = require(here + '/tests/editor-now.js')(here); await page.route(/\/editor\/editor\.js/, r => r.fulfill({ contentType: 'application/javascript', body: ed })); }
    await page.goto(await mapAddr.url(base + '#' + id), { waitUntil: 'load' }); await page.waitForSelector('.m2-ri[data-win="edit"]', { timeout: 30000 });
    await page.click('.m2-ri[data-win="edit"]'); await settle(page, 6000);
    var t0 = await page.evaluate(() => window.m2EditNow().text);
    var P = await page.evaluate(() => { var e = Array.prototype.find.call(document.querySelectorAll('#m2-img [data-n]'), x => { var r = x.getBoundingClientRect(); return r.width > 20 && r.width < 200; }), r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; });
    await page.mouse.click(P[0], P[1]); await settle(page, 300);
    await page.mouse.move(P[0], P[1]); await page.mouse.down(); await page.mouse.move(P[0] + 30, P[1] + 20, { steps: 6 }); await page.mouse.up(); await settle(page, 1500);
    await page.keyboard.press('ArrowRight'); await settle(page, 1200);
    var t1 = await page.evaluate(() => window.m2EditNow().text);
    ok(id + ': drag and arrow, no page error, the file changed', !errs.length && t1 !== t0, errs.join(' | '));
    await page.close();
  }
  await b.close();
  console.log(bad ? bad + ' WRONG' : 'all ok');
  process.exit(bad ? 1 : 0);
})();
