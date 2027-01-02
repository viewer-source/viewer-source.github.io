// Signs on their squares, per theme (notes/themes.md, Signs by name): every small button in Settings and the Edit
// window, on an SBGN-ML and a CellDesigner map, is hovered, and the pressed ones read at rest; its sign against the
// square or panel under it must reach 3:1. Written for Dark, where signs written as greys for a white panel vanished.
// Then text, in every theme of the menu: each visible text on the page (the list, the map's title and ID, the zoom
// percent, Settings, the Edit window, the floating map description) and the icon row's signs, against the panels under
// them, 3:1 or more; the map ID and the zoom percent must be among those read, as dark themes can leave a grey
// written for a white panel on a dark one.
// The text pass reads the themes Settings offers, those switched on for visitors in window.m2Themes; a theme marked
// 'off' is not read. Manga is off: its faint grey (--m2-faint #979797 on #fefefe, 2.90:1) is checked again when it is
// switched on for visitors. A visitor theme under 3:1 is caught (a too faint zoom percent in Light reads 1.37:1).
//   node tests/theme-contrast.js [base address] [--themes=dark-flat,default] [--text-themes=dark-flat,white]
var mapAddr = require('./lib/map-id.js');
var settle = require('./lib/settle.js');   // waits for the page's pending work, the fixed time its limit
var { chromium } = require('playwright');
var base = process.argv.slice(2).filter(function (a) { return a[0] !== '-'; })[0] || 'https://viewer-source.github.io/';
var themes = ((process.argv.find(function (a) { return /^--themes=/.test(a); }) || '--themes=dark-flat,default').split('=')[1]).split(',');
var MAPS = ['sbgn-glycolysis-orthogonal', 'glycolysis'];   // an SBGN-ML and a CellDesigner map of the demo
function lum(c) { var m = c.match(/[\d.]+/g).map(Number), f = function (v) { v /= 255; return v <= .03928 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); }; return .2126 * f(m[0]) + .7152 * f(m[1]) + .0722 * f(m[2]); }
function ratio(a, b) { var x = lum(a), y = lum(b); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05); }
function textSeen() {   // in the page: [ratio, what, colour, background] of each visible text and icon sign
  function rgba(s) { var m = s.match(/[\d.]+/g); if (!m) return [0, 0, 0, 0]; m = m.map(Number); return [m[0], m[1], m[2], m.length > 3 ? m[3] : 1]; }
  function over(f, k) { var a = f[3]; return [f[0] * a + k[0] * (1 - a), f[1] * a + k[1] * (1 - a), f[2] * a + k[2] * (1 - a), 1]; }
  function lum(c) { var f = function (v) { v /= 255; return v <= .03928 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); }; return .2126 * f(c[0]) + .7152 * f(c[1]) + .0722 * f(c[2]); }
  function bgOf(e) { var st = []; for (var x = e; x; x = x.parentElement) { var c = rgba(getComputedStyle(x).backgroundColor); if (c[3] > 0) st.push(c); if (c[3] >= 1) break; } var k = [255, 255, 255, 1]; for (var i = st.length - 1; i >= 0; i--) k = over(st[i], k); return k; }
  var out = [];
  document.querySelectorAll('body *').forEach(function (e) {
    if (e.closest('svg') || e.closest('[disabled], [aria-disabled="true"]')) return;   // the map's own drawing, and controls switched off
    var own = [].some.call(e.childNodes, function (n) { return n.nodeType === 3 && n.textContent.trim(); });
    if (!own && !e.matches('.m2-ri')) return;
    var r = e.getBoundingClientRect(), c = getComputedStyle(e); if (r.width < 1 || r.height < 1 || c.visibility !== 'visible' || !(e.offsetParent || c.position === 'fixed')) return;
    var o = 1; for (var x = e; x; x = x.parentElement) o *= +getComputedStyle(x).opacity;
    if (o === 0) return;   // not seen at rest (a note faded in only when it is needed, as the two-finger note over the map)
    var k = bgOf(e), f = rgba(c.color); f = over([f[0], f[1], f[2], f[3] * o], k);
    var a = lum(f), b = lum(k);
    out.push([(Math.max(a, b) + .05) / (Math.min(a, b) + .05), (e.id ? '#' + e.id : e.tagName.toLowerCase() + (e.className && typeof e.className === 'string' ? '.' + e.className.trim().split(/\s+/).join('.') : '')) + ' "' + (e.textContent.trim() || e.title || '').slice(0, 30) + '"', c.color, 'rgb(' + k.slice(0, 3).map(Math.round).join(', ') + ')']);
  });
  return out;
}
async function textPass(b, errs) {
  var bad = 0, p = await b.newPage({ viewport: { width: 1400, height: 900 } });
  p.on('pageerror', function (e) { errs.push(e.message); });
  await p.goto(await mapAddr.url(base + '#glycolysis'), { waitUntil: 'load' }); await settle(p, 5000);
  var all = await p.$$eval('#m2-set-theme option', function (l) { return l.map(function (o) { return o.value; }); });
  var only = process.argv.find(function (a) { return /^--text-themes=/.test(a); }), list = only ? only.split('=')[1].split(',') : all;
  if (all.length < 2) { console.log('WRONG the Theme menu offers ' + all.length + ' themes'); bad++; }
  await p.close();
  for (var th of list) {
    p = await b.newPage({ viewport: { width: 1400, height: 900 } });
    p.on('pageerror', function (e) { errs.push(e.message); });
    await p.addInitScript(function (t) { localStorage.setItem('atlas-tips-seen', '1'); localStorage.setItem('atlas-theme', t); localStorage.setItem('atlas-map-text', 'below'); }, th);
    var low = [], read = {}, look = async function (state) {
      await p.mouse.move(700, 880); await settle(p, 100);
      (await p.evaluate(textSeen)).forEach(function (t) {
        if (/^#m2-mapid|^#m2-zoom/.test(t[1])) read[t[1].split(' ')[0]] = 1;
        if (t[0] < 3) low.push(state + ' ' + t[0].toFixed(2) + ' ' + t[1] + ' (' + t[2] + ' on ' + t[3] + ')');
      });
    };
    for (var id of MAPS) {
      await p.goto(await mapAddr.url(base + '#' + id), { waitUntil: 'load' }); await settle(p, 5000);
      await look(id + ', viewing');
      for (var w of ['set', 'edit']) if (!(await p.$eval('.m2-ri[data-win="' + w + '"]', function (e) { return e.classList.contains('m2-open'); }))) { await p.click('.m2-ri[data-win="' + w + '"]'); await settle(p, w === 'edit' ? 2500 : 600); }
      await look(id + ', editing');
    }
    await p.close(); p = await b.newPage({ viewport: { width: 1400, height: 900 } });   // a page of its own, not editing, the description floating
    p.on('pageerror', function (e) { errs.push(e.message); });
    await p.addInitScript(function (t) { localStorage.setItem('atlas-tips-seen', '1'); localStorage.setItem('atlas-theme', t); localStorage.setItem('atlas-map-text', 'window'); }, th);
    await p.goto(await mapAddr.url(base + '#glycolysis'), { waitUntil: 'load' }); await settle(p, 5000);
    if (await p.isVisible('.m2-ri[data-win="text"]')) { await p.click('.m2-ri[data-win="text"]'); await settle(p, 800); await look('floating description'); }
    else low.push('the (i) of the floating description not shown');
    ['#m2-mapid', '#m2-zoom'].forEach(function (s) { if (!read[s]) low.push(s + ' not read: not on the page'); });
    if (low.length) bad++;
    console.log((low.length ? 'WRONG ' : 'ok    ') + th + ', text: ' + (low.length ? low.length + ' under 3:1\n      ' + low.filter(function (x, i) { return low.indexOf(x) === i; }).join('\n      ') : 'every text and icon 3:1 or more, the map ID and zoom percent among them'));
    await p.close();
  }
  return bad;
}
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
        return page.evaluate(function (i) {   // the square as seen: every see-through layer put over the ones under it (a hover's light wash on a dark panel)
          function rgba(s) { var m = s.match(/[\d.]+/g); if (!m) return [0, 0, 0, 0]; m = m.map(Number); return [m[0], m[1], m[2], m.length > 3 ? m[3] : 1]; }
          var e = document.querySelector('[data-hv="' + i + '"]'), c = getComputedStyle(e), st = [], k = [255, 255, 255];
          for (var x = e; x; x = x.parentElement) { var b = rgba(getComputedStyle(x).backgroundColor); if (b[3] > 0) st.push(b); if (b[3] >= 1) break; }
          for (var j = st.length - 1; j >= 0; j--) { var a = st[j][3]; k = [0, 1, 2].map(function (n) { return st[j][n] * a + k[n] * (1 - a); }); }
          return [c.color, 'rgb(' + k.map(Math.round).join(', ') + ')', e.title || e.getAttribute('aria-label') || e.textContent.trim().slice(0, 20)]; }, i);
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
  bad += await textPass(b, errs);
  if (errs.length) { bad++; console.log('WRONG script errors: ' + errs.slice(0, 3).join(' | ')); } else console.log('ok    no script errors');
  await b.close(); console.log(bad ? bad + ' WRONG' : 'all ok'); process.exit(bad ? 1 : 0);
})();
