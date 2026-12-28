// The Edit window on the right is as narrow on its right as on its left: its content starts the panel's padding after the
// panel's left line and ends the same distance before the panel's right edge, the 6 px scrollbar inside that room, with
// the panel scrolling (a short browser window) and not; the room kept the same in both, so nothing moves when it starts
// to scroll. Nothing in the window passes its right edge (the palette's last column, Style and Colours). No script error.
//   node tests/edit-sides.js [address] [--css=<file of rules added to the page, to try a change before its release>]
var engine = require('playwright')[process.env.BROWSER || 'chromium'];
var settle = require('./lib/settle.js');
var OM = require('./lib/open-map.js'), fs = require('fs');
var args = process.argv.slice(2), argv = args.filter(function (a) { return !/^--/.test(a); }), css = (args.filter(function (a) { return /^--css=/.test(a); })[0] || '').slice(6);
var url = argv[0] || 'https://viewer-source.github.io/#testing-glycolysis-sbgn', base = url.split('#')[0], ref = url.split('#')[1] || '';
(async function () {
  var b = await engine.launch(), bad = 0, errs = [], seen = {};
  var ok = function (what, v, more) { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + what + (more && !v ? '  ' + more : '')); };
  async function measure(h) {
    var page = await b.newPage({ viewport: { width: 1400, height: h } }); page.on('pageerror', function (e) { errs.push(e.message); });
    await OM.open(page, base, ref);
    await page.evaluate(function () { localStorage.setItem('atlas-edit-level', 'full'); localStorage.setItem('atlas-info-side', 'right'); localStorage.removeItem('atlas-info-w:' + location.pathname); });
    await page.reload({ waitUntil: 'load' });
    if (css) await page.addStyleTag({ content: fs.readFileSync(css, 'utf8') });
    await page.waitForSelector('.m2-ri[data-win="edit"]', { timeout: 30000 });
    await page.click('.m2-ri[data-win="edit"]');
    await page.waitForSelector('#m2-epanel #m2-editwin button[data-make]', { state: 'visible', timeout: 30000 }); await settle(page, 1200);
    var m = await page.evaluate(function () {
      var p = document.getElementById('m2-epanel'), pin = document.getElementById('m2-epanel-in'), w = document.getElementById('m2-editwin');
      var pr = p.getBoundingClientRect(), ps = getComputedStyle(p), wr = w.getBoundingClientRect(), z = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--zoom')) || 1;
      var line = pr.left + parseFloat(ps.borderLeftWidth) * z;
      var out = [].filter.call(w.querySelectorAll('button, select, input, .m2-ed-pdd, .m2-ed-gsf'), function (e) { return e.offsetParent && e.getBoundingClientRect().right > wr.right + .5; }).map(function (e) { return e.outerHTML.slice(0, 60); });
      return { left: (wr.left - line) / z, right: (pr.right - wr.right) / z, sb: pin.offsetWidth - pin.clientWidth, scrolls: pin.scrollHeight > pin.clientHeight, width: wr.width / z, out: out };
    });
    await page.close(); return m;
  }
  var tall = await measure(900), short = await measure(420);
  [['not scrolling', tall], ['scrolling', short]].forEach(function (c) {
    var m = c[1];
    ok(c[0] + ': right as narrow as left (' + m.left.toFixed(1) + ' and ' + m.right.toFixed(1) + ' px)', Math.abs(m.left - m.right) <= 1, JSON.stringify(m));
    ok(c[0] + ': nothing passes the window\'s right edge', !m.out.length, JSON.stringify(m.out));
  });
  ok('the short window scrolls, the tall one not', short.scrolls && !tall.scrolls, JSON.stringify([tall, short]));
  ok('the window keeps its width when the panel starts to scroll', Math.abs(tall.width - short.width) <= .5, tall.width + ' ' + short.width);
  ok('no script error', !errs.length, errs.join(' | '));
  await b.close();
  console.log(bad ? bad + ' WRONG' : 'all ok'); process.exit(bad ? 1 : 0);
})();
