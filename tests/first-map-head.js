// The page's head asks for the first map's picture and click data before the page's script runs (_layouts/picker.html,
// piece 3 of the smart opening): it finds that map in Liquid, by its own copy of the page's rule (atlas-app.html
// firstMap: the first of the list by order, outside the hidden groups, not deleted). Liquid cannot call the page's
// script, so the two are held together here: on the root address with no map named, and in Website and GitHub
// (?style=site-and-my-maps), the map the head asked for is the map the page shows. A wrong guess costs a visitor about
// 12 KB for nothing and a slower first map, with no error anywhere, so only this test sees it.
//   node tests/first-map-head.js [base address]
var { chromium } = require('playwright');
var base = process.argv.slice(2).filter(function (a) { return a[0] !== '-'; })[0] || 'https://viewer-source.github.io/';
var bad = 0, ok = function (what, v, more) { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + what + (more && !v ? '  ' + more : '')); };
(async function () {
  var b = await chromium.launch();
  for (var way of [['usual', ''], ['Website and GitHub', '?style=site-and-my-maps']]) {
    var ctx = await b.newContext({ viewport: { width: 1400, height: 900 } }), page = await ctx.newPage(), errs = [];
    page.on('pageerror', function (e) { errs.push(e.message); });
    await ctx.addInitScript(function () { try { localStorage.setItem('atlas-remind-off', '{"site":1}'); } catch (e) {} });
    console.log('-- ' + way[0]);
    await page.goto(base + way[1], { waitUntil: 'load' });
    var pre = await page.evaluate(function () { return [].slice.call(document.querySelectorAll('link[rel="preload"][as="image"]')).map(function (l) { return new URL(l.href).pathname; }); });
    ok('the head asked for one map\'s picture', pre.length === 1, JSON.stringify(pre));
    // the picture the page shows once the first map is put
    var shown = await page.waitForFunction(function () {
      var i = document.querySelector('#m2-img img, img#m2-img, #m2-view img');
      var s = i && (i.currentSrc || i.getAttribute('src'));
      return s ? new URL(s, location.href).pathname : null;
    }, null, { timeout: 60000, polling: 100 }).then(function (h) { return h.jsonValue(); }).catch(function () { return null; });
    var shownMap = await page.evaluate(function () { return location.hash.slice(1); });
    ok('the page showed a map', !!shown, 'no picture in 60 s');
    if (pre.length && shown) ok('the map the head asked for is the map the page shows (' + (shownMap || shown) + ')', pre[0] === shown, 'head ' + pre[0] + ', shown ' + shown);
    ok('no script error', !errs.length, errs.slice(0, 3).join(' | '));
    await ctx.close();
  }
  await b.close();
  console.log(bad ? bad + ' wrong' : 'all ok');
  process.exit(bad ? 1 : 0);
})();
