// Association shapes by map: a map whose page says association: specific (the As published samples) opens with SBGN's
// association and dissociation circles while the browser keeps no choice; another map with those shapes opens with
// the generic squares; a choice made in Settings holds for every map, and Cmd+Z puts back no choice.
//   node tests/specific-shapes.js [base address]
var { chromium } = require('playwright');
var base = process.argv[2] || 'https://viewer-source.github.io/';
(async function () {
  var b = await chromium.launch(), page = await (await b.newContext({ viewport: { width: 1400, height: 900 } })).newPage();
  var errs = [], bad = 0;
  page.on('pageerror', function (e) { errs.push(e.message); });
  function ok(what, cond, more) { console.log((cond ? 'ok    ' : 'FAIL  ') + what + (more !== undefined ? '  ' + JSON.stringify(more) : '')); if (!cond) bad++; }
  var idx = await (await page.request.get(base + 'index.json')).json();
  var spec = idx.filter(function (m) { return m.specific && m.shapes; }).map(function (m) { return m.id; });
  var plain = idx.filter(function (m) { return !m.specific && m.shapes && !m.deleted; }).map(function (m) { return m.id; })[0];
  ok('maps marked specific', spec.length > 0, spec);
  console.log(plain ? 'a map with the shapes not marked: ' + plain : '-     no public map with the shapes is unmarked: that case left out');
  // the picture shown: an SVG blob with the generic style put in (squares), or the plain picture (circles)
  async function squares(id) {
    await page.goto(base + '#' + id, { waitUntil: 'networkidle' }); await page.waitForTimeout(3000);
    return page.evaluate(async function () {
      var im = Array.prototype.filter.call(document.querySelectorAll('img'), function (i) { return i.naturalWidth > 200 && i.getBoundingClientRect().width > 100; })[0];
      if (!im) return null;
      if (!/^blob:/.test(im.src)) return false;   // shown as it is drawn: the circles
      var t = await (await fetch(im.src)).text();
      return /\.sbgn-generic\{display:inline\}/.test(t);
    });
  }
  await page.goto(base, { waitUntil: 'networkidle' });
  await page.evaluate(function () { localStorage.removeItem('atlas-sbgn-shapes'); });
  for (var i = 0; i < spec.length; i++) ok('no choice kept: ' + spec[i] + ' with circles', (await squares(spec[i])) === false);
  if (plain) ok('no choice kept: ' + plain + ' with squares', (await squares(plain)) === true);
  // Generic chosen in Settings, on a sample: squares there and kept as such
  await squares(spec[0]);
  await page.evaluate(function () { var x = document.querySelector('#m2-set-shapes button[data-shapes="process"]'); x.click(); });
  await page.waitForTimeout(1500);
  ok('Generic chosen: kept as process', (await page.evaluate(function () { return localStorage.getItem('atlas-sbgn-shapes'); })) === 'process');
  ok('Generic chosen: ' + spec[0] + ' with squares', (await squares(spec[0])) === true);
  // Cmd+Z right after the choice: the choice before it, none here
  await page.evaluate(function () { localStorage.removeItem('atlas-sbgn-shapes'); });
  await squares(spec[0]);
  await page.evaluate(function () { var x = document.querySelector('#m2-set-shapes button[data-shapes="process"]'); x.click(); });
  await page.waitForTimeout(1200);
  await page.keyboard.press('Meta+z'); await page.waitForTimeout(1200);
  ok('Cmd+Z: no choice kept again', (await page.evaluate(function () { return localStorage.getItem('atlas-sbgn-shapes'); })) === null);
  ok('Cmd+Z: ' + spec[0] + ' with circles again', (await page.evaluate(async function () {
    var im = Array.prototype.filter.call(document.querySelectorAll('img'), function (i) { return i.naturalWidth > 200 && i.getBoundingClientRect().width > 100; })[0];
    return !!im && (!/^blob:/.test(im.src) || !/\.sbgn-generic\{display:inline\}/.test(await (await fetch(im.src)).text()));
  })));
  if (plain) {
    await page.evaluate(function () { localStorage.setItem('atlas-sbgn-shapes', 'sbgn'); });
    ok('Specific chosen: ' + plain + ' with circles', (await squares(plain)) === false);
  }
  await page.evaluate(function () { localStorage.removeItem('atlas-sbgn-shapes'); });
  ok('no page errors', !errs.length, errs.slice(0, 3));
  console.log(bad ? bad + ' failed' : 'all ok');
  await b.close();
  process.exit(bad ? 1 : 0);
})();
