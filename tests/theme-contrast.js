// Signs on their squares, per theme (notes/themes.md, Signs by name): every small button in Settings and the Edit
// window, on an SBGN-ML and a CellDesigner map, is hovered, and the pressed ones read at rest; its sign against the
// square or panel under it must reach 3:1. Written for Dark, where signs written as greys for a white panel vanished.
//   node tests/theme-contrast.js [base address] [--themes=dark-flat,default]
var mapAddr = require('./lib/map-id.js');
var settle = require('./lib/settle.js');   // waits for the page's pending work, the fixed time its limit
var { chromium } = require('playwright');
var base = process.argv.slice(2).filter(function (a) { return a[0] !== '-'; })[0] || 'https://viewer-source.github.io/';
var themes = ((process.argv.find(function (a) { return /^--themes=/.test(a); }) || '--themes=dark-flat,default').split('=')[1]).split(',');
var MAPS = ['sbgn-glycolysis-orthogonal', 'glycolysis'];   // an SBGN-ML and a CellDesigner map of the demo
function lum(c) { var m = c.match(/[\d.]+/g).map(Number), f = function (v) { v /= 255; return v <= .03928 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); }; return .2126 * f(m[0]) + .7152 * f(m[1]) + .0722 * f(m[2]); }
function ratio(a, b) { var x = lum(a), y = lum(b); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05); }
(async function () {
  var b = await chromium.launch(), bad = 0, errs = [];
  for (var th of themes) {
    var page = await b.newPage({ viewport: { width: 1400, height: 900 } });
    page.on('pageerror', function (e) { errs.push(e.message); });
    await page.addInitScript(function (t) { localStorage.setItem('atlas-tips-seen', '1'); localStorage.setItem('atlas-theme', t === 'default' ? 'white' : t); }, th);
    for (var id of MAPS) {
      await page.goto(await mapAddr.url(base + '#' + id), { waitUntil: 'load' }); await settle(page, 5000);
      for (var w of ['set', 'edit']) if (!(await page.$eval('.m2-ri[data-win="' + w + '"]', function (e) { return e.classList.contains('m2-open'); }))) { await page.click('.m2-ri[data-win="' + w + '"]'); await settle(page, w === 'edit' ? 2500 : 600); }
      var n = await page.evaluate(function () {
        document.querySelectorAll('[data-hv]').forEach(function (e) { e.removeAttribute('data-hv'); });
        var l = [].slice.call(document.querySelectorAll('#m2-editwin button, #m2-setwin button, .m2-ri')).filter(function (e) { var r = e.getBoundingClientRect(); return e.offsetParent && r.width < 60; });
        l.forEach(function (e, i) { e.setAttribute('data-hv', i); }); return l.length;
      });
      var low = [], seen = function () {
        return page.evaluate(function (i) { var e = document.querySelector('[data-hv="' + i + '"]'), c = getComputedStyle(e), bg = c.backgroundColor, x = e;
          while (/rgba\(0, 0, 0, 0\)|transparent/.test(bg) && x.parentElement) { x = x.parentElement; bg = getComputedStyle(x).backgroundColor; }
          return [c.color, bg, e.title || e.getAttribute('aria-label') || e.textContent.trim().slice(0, 20)]; }, i);
      };
      for (var i = 0; i < n; i++) {
        var el = await page.$('[data-hv="' + i + '"]');
        var pressed = await el.evaluate(function (e) { return e.getAttribute('aria-pressed') === 'true' || e.classList.contains('m2-on'); });
        if (pressed) { await page.mouse.move(700, 880); await settle(page, 60); var s0 = await seen(); if (ratio(s0[0], s0[1]) < 3) low.push('pressed ' + ratio(s0[0], s0[1]).toFixed(2) + ' ' + s0[2]); }
        try { await el.hover({ timeout: 1000 }); } catch (e) { continue; }
        await settle(page, 60); var s = await seen();
        if (ratio(s[0], s[1]) < 3) low.push('hover ' + ratio(s[0], s[1]).toFixed(2) + ' ' + s[2] + ' (' + s[0] + ' on ' + s[1] + ')');
      }
      if (low.length) bad++;
      console.log((low.length ? 'WRONG ' : 'ok    ') + th + ', ' + id + ': ' + n + ' buttons, ' + (low.length ? low.length + ' under 3:1\n      ' + low.join('\n      ') : 'every sign 3:1 or more'));
    }
    await page.close();
  }
  if (errs.length) { bad++; console.log('WRONG script errors: ' + errs.slice(0, 3).join(' | ')); } else console.log('ok    no script errors');
  await b.close(); console.log(bad ? bad + ' WRONG' : 'all ok'); process.exit(bad ? 1 : 0);
})();
