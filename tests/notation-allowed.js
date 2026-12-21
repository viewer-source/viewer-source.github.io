// Association and dissociation, clone markers: the map's own choice, no tick in Settings, Display:
// a map with SBGN's circles and clone markers opens as its file draws them, also for a browser that had the former
// Display ticks or the older Generic choice kept (their keys let go on loading).
//   node tests/notation-allowed.js [base address] [map id]
var mapAddr = require('./lib/map-id.js');
var settle = require('./lib/settle.js');   // waits for the page's pending work, the fixed time its limit
var { chromium } = require('playwright');
var base = process.argv[2] || 'https://viewer-source.github.io/';
(async function () {
  var b = await chromium.launch(), page = await (await b.newContext({ viewport: { width: 1400, height: 900 } })).newPage();
  var errs = [], bad = 0;
  page.on('pageerror', function (e) { errs.push(e.message); });
  function ok(what, cond, more) { console.log((cond ? 'ok    ' : 'FAIL  ') + what + (more !== undefined ? '  ' + JSON.stringify(more) : '')); if (!cond) bad++; }
  var idx = await (await page.request.get(base + 'index.json')).json();
  var both = process.argv[3] || (idx.filter(function (m) { return m.shapes && m.clones && !m.deleted; })[0] || {}).id;
  ok('a public map with both', !!both, both);
  if (!both) { await b.close(); process.exit(1); }
  // the picture shown: its text, as the page shows it (a blob with a style put in, or the drawing as built)
  async function picture() {
    await settle(page, 2500);
    return page.evaluate(async function () {
      var im = Array.prototype.filter.call(document.querySelectorAll('img'), function (i) { return i.naturalWidth > 200 && i.getBoundingClientRect().width > 100; })[0];
      if (!im) return null;
      return { blob: /^blob:/.test(im.src), text: await (await fetch(im.src)).text() };
    });
  }
  await page.goto(base, { waitUntil: 'networkidle' });
  await page.evaluate(function () { localStorage.setItem('atlas-hide-binding', 'on'); localStorage.setItem('atlas-hide-clones', 'on'); localStorage.setItem('atlas-sbgn-shapes', 'process'); });
  await page.goto(await mapAddr.url(base + '#' + both), { waitUntil: 'networkidle' }); await page.reload({ waitUntil: 'networkidle' });
  var p = await picture();
  ok('drawn as the file says, former ticks kept or not (no style put in)', p && !p.blob && /class="sbgn-association"|class="sbgn-dissociation"/.test(p.text) && /class="sbgn-clone"/.test(p.text));
  ok('the former keys let go', (await page.evaluate(function () { return ['atlas-hide-binding', 'atlas-hide-clones', 'atlas-sbgn-shapes'].map(function (k) { return localStorage.getItem(k); }).join(); })) === ',,');
  await page.click('.m2-ri[data-win="set"]'); await settle(page, 600);
  ok('Settings, Display: no tick for them', await page.evaluate(function () { return !document.getElementById('m2-set-binding') && !document.getElementById('m2-set-clones') && !/as processes|Hide clone markers/.test(document.getElementById('m2-setwin').textContent); }));
  ok('no page errors', !errs.length, errs.slice(0, 3));
  console.log(bad ? bad + ' failed' : 'all ok');
  await b.close();
  process.exit(bad ? 1 : 0);
})();
