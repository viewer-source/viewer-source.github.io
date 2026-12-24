// The page's header font is served by the site itself: no request leaves for fonts.googleapis.com or fonts.gstatic.com
// on the root page (the default style) nor with the MINERVA style, Comfortaa comes from the site's /fonts/, its licence
// beside it, and is the font the header's name is drawn in.
//   node tests/font-self.js [base address]
var { chromium } = require('playwright'), settle = require('./lib/settle.js');
var base = (process.argv[2] && process.argv[2][0] !== '-' ? process.argv[2] : 'https://viewer-source.github.io/').replace(/#.*$/, '');
(async function () {
  var b = await chromium.launch(), bad = 0;
  var ok = function (what, v, more) { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + what + (more ? '  ' + more : '')); };
  for (var q of ['', '?style=minerva']) {
    var page = await b.newPage(), hosts = [], own = [];
    page.on('request', function (r) { var u = new URL(r.url()); if (/fonts\.(googleapis|gstatic)\.com$/.test(u.hostname)) hosts.push(u.hostname); if (/\/fonts\//.test(u.pathname) && u.origin === new URL(base).origin) own.push(u.pathname); });
    await page.goto(base + q, { waitUntil: 'load' }); await settle(page, 2500);
    var what = q ? 'MINERVA style' : 'the root page';
    ok(what + ': no request to Google Fonts', !hosts.length, hosts.join(', '));
    if (!q) {
      ok(what + ': Comfortaa from the site\'s /fonts/', own.some(function (p) { return /comfortaa/.test(p); }), own.join(', '));
      ok(what + ': Comfortaa loaded', await page.evaluate(function () { return document.fonts.ready.then(function () { return document.fonts.check('300 16px Comfortaa'); }); }));
      var lic = await page.request.get(base + 'fonts/OFL-Comfortaa.txt');
      ok('its licence beside it', lic.ok() && /SIL Open Font License/.test(await lic.text()));
    }
    await page.close();
  }
  await b.close(); console.log(bad ? bad + ' WRONG' : 'all ok'); process.exit(bad ? 1 : 0);
})();
