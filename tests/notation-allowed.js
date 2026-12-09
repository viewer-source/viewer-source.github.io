// Association and dissociation, clone markers allowed (Settings, Display): ticked by default, a map with SBGN's circles
// and clone markers opens as its file draws them; unticked, the circles give way to the generic square and the markers
// are hidden on every map; Cmd+Z puts the tick back; a former choice Generic is kept as unticked.
//   node tests/notation-allowed.js [base address] [map id]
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
    await page.waitForTimeout(2500);
    return page.evaluate(async function () {
      var im = Array.prototype.filter.call(document.querySelectorAll('img'), function (i) { return i.naturalWidth > 200 && i.getBoundingClientRect().width > 100; })[0];
      if (!im) return null;
      return { blob: /^blob:/.test(im.src), text: await (await fetch(im.src)).text() };
    });
  }
  await page.goto(base, { waitUntil: 'networkidle' });
  await page.evaluate(function () { localStorage.removeItem('atlas-hide-binding'); localStorage.removeItem('atlas-hide-clones'); localStorage.setItem('atlas-sbgn-shapes', 'sbgn'); });
  await page.goto(base + '#' + both, { waitUntil: 'networkidle' }); await page.reload({ waitUntil: 'networkidle' });
  var p = await picture();
  ok('default: drawn as the file says (no style put in)', p && !p.blob && /class="sbgn-association"|class="sbgn-dissociation"/.test(p.text) && /class="sbgn-clone"/.test(p.text));
  ok('the former Specific or Generic choice let go', (await page.evaluate(function () { return localStorage.getItem('atlas-sbgn-shapes'); })) === null);
  await page.click('.m2-ri[data-win="set"]'); await page.waitForTimeout(600);
  ok('both ticked in Settings', await page.evaluate(function () { return document.getElementById('m2-set-binding').checked && document.getElementById('m2-set-clones').checked; }));
  await page.click('#m2-set-binding'); await page.waitForTimeout(300);
  p = await picture();
  ok('Association and dissociation unticked: squares', p && p.blob && /\.m2-nb \.sbgn-generic\{display:inline\}/.test(p.text) && /class="m2-pic[^"]*m2-nb/.test(p.text));
  ok('kept', (await page.evaluate(function () { return localStorage.getItem('atlas-hide-binding'); })) === 'on');
  await page.click('#m2-set-clones'); await page.waitForTimeout(300);
  p = await picture();
  ok('Clone markers unticked: hidden', p && p.blob && /\.m2-nc \.sbgn-clone\{display:none\}/.test(p.text) && /class="m2-pic[^"]*m2-nc/.test(p.text));
  await page.keyboard.press('Meta+z'); await page.waitForTimeout(800);
  ok('Cmd+Z: Clone markers ticked again', (await page.evaluate(function () { return localStorage.getItem('atlas-hide-clones'); })) === null);
  await page.keyboard.press('Meta+z'); await page.waitForTimeout(800);
  ok('Cmd+Z: Association and dissociation ticked again', (await page.evaluate(function () { return localStorage.getItem('atlas-hide-binding'); })) === null);
  p = await picture();
  ok('drawn as the file says again', p && (!p.blob || !/display:none/.test(p.text.slice(0, 4000))));
  // the former choice Generic: kept as Association and dissociation unticked
  await page.evaluate(function () { localStorage.removeItem('atlas-hide-binding'); localStorage.setItem('atlas-sbgn-shapes', 'process'); });
  await page.reload({ waitUntil: 'networkidle' });
  ok('a former Generic kept as unticked', (await page.evaluate(function () { return [localStorage.getItem('atlas-hide-binding'), localStorage.getItem('atlas-sbgn-shapes')]; })).join() === 'on,');
  await page.evaluate(function () { localStorage.removeItem('atlas-hide-binding'); });
  ok('no page errors', !errs.length, errs.slice(0, 3));
  console.log(bad ? bad + ' failed' : 'all ok');
  await b.close();
  process.exit(bad ? 1 : 0);
})();
