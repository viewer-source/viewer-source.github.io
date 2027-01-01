// Themes (Settings, Display, Theme; notes/themes.md): Light keeps the look's own colours; Fog gives the panels
// beside the map and what floats over the page its grey, while the map window, fields and buttons stay white. Tests
// from the design: the choice offered, the colours in each theme, the choice kept over a reload and set before the page
// is painted, undo and redo of it, the right-click menu the panel colour, the SVG download the same in both themes, the
// keys of themes no longer offered opening on the nearest one.
//   node tests/themes.js [base address] [--local] --data=<clone of the data repository>   (default: the root page; --local routes the working tree's viewer in)
var mapAddr = require('./lib/map-id.js');
var idle = require('./lib/settle.js');   // waits for the page's pending work, the fixed time its limit
require('./lib/all-themes.js');   // Manga and any theme not offered to visitors, tried on in every page
var { chromium } = require('playwright'), fs = require('fs'), path = require('path'), cp = require('child_process'), OM = require('./lib/open-map.js');
require('./lib/show-hidden.js');   // the group Tests, left out of the demo's list, shown again for the test
var base = process.argv.slice(2).filter(function (a) { return a[0] !== '-'; })[0] || 'https://viewer-source.github.io/';
var local = process.argv.indexOf('--local') > 0, here = path.join(__dirname, '..');
var MAP = 'testing-glycolysis-sbgn',   // from the test set: its address in this browser given by OM.resolve
    SVGMAP = 'test-colour-glycolysis-sbgn',   // a site SBGN-ML map, for the SVG download
    BLUE = 'rgb(65, 131, 196)', LGREY = 'rgb(250, 251, 252)', PDGREY = 'rgb(249, 249, 249)', GREY = 'rgb(113, 119, 124)', WHITE = 'rgb(255, 255, 255)';
function viewerHunks() {   // [old, new] pieces of the page's copy of the viewer changed since HEAD
  var d = cp.execFileSync('git', ['diff', '-U2', process.env.REV || 'HEAD', '--', '_includes/atlas-app.html'], { cwd: here, maxBuffer: 1 << 26 }).toString(), out = [];
  d.split(/\n(?=@@ )/).slice(1).forEach(function (h) {
    var o = [], n = [];
    h.split('\n').slice(1).forEach(function (l) { if (l[0] === ' ') { o.push(l.slice(1)); n.push(l.slice(1)); } else if (l[0] === '-') o.push(l.slice(1)); else if (l[0] === '+') n.push(l.slice(1)); });
    out.push([o.join('\n'), n.join('\n')]);
  });
  return out;
}
(async function () {
  var b = await chromium.launch(), ctx = await b.newContext({ viewport: { width: 1400, height: 900 }, acceptDownloads: true }), page = await ctx.newPage();
  var errs = [], bad = 0;
  page.on('pageerror', function (e) { errs.push(e.message); });
  var ok = function (what, v, more) { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + what + (more ? '  ' + more : '')); };
  if (local) {
    var hunks = viewerHunks();
    if (!hunks.length) console.log('--local: no change to the page against ' + (process.env.REV || 'HEAD') + ': the live page is the one tested');
    await page.route(function (u) { return u.href.split('#')[0].split('?')[0] === base; }, async function (r) {
      var res = await r.fetch(), t = await res.text(), miss = 0;
      hunks.forEach(function (h) {
        if (t.indexOf(h[0]) >= 0) { t = t.replace(h[0], function () { return h[1]; }); return; }
        // a line with Liquid ({{ }}, {% %}, an {% if %} block): what Jekyll made of each taken as it is on the page
        var blk = /\{% if [\s\S]*?\{% endif %\}|\{\{[\s\S]*?\}\}|\{%[\s\S]*?%\}/g, esc = function (s) { return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); };
        var re = new RegExp(h[0].split(blk).map(esc).join('([\\s\\S]*?)')), m = t.match(re);
        if (!m) { miss++; return; }
        var i = 0; t = t.replace(re, function () { return h[1].replace(blk, function () { return m[++i]; }); });
      });
      if (miss) console.log('WRONG the viewer\'s changes did not apply to the page (' + miss + ' of ' + hunks.length + ')');
      r.fulfill({ response: res, body: t, headers: Object.assign({}, res.headers(), { 'content-type': 'text/html; charset=utf-8' }) });
    });
  }
  await page.addInitScript(function () {   // the theme as the viewer's first element is put in the page
    new MutationObserver(function (m, o) { if (document.querySelector('.m2')) { window.__th0 = document.documentElement.getAttribute('data-theme'); o.disconnect(); } }).observe(document, { childList: true, subtree: true });
  });
  var settle = async function () { await page.waitForSelector('.m2-ri[data-win="set"]', { timeout: 30000 }); await idle(page, 2500); };
  var openSet = async function () { if (!(await page.$eval('#m2-set-theme', function (x) { return !!x.offsetParent; }))) { await page.click('.m2-ri[data-win="set"]'); await idle(page, 600); } };
  var bg = function (sel) { return page.$eval(sel, function (e) { return getComputedStyle(e).backgroundColor; }); };
  var theme = function () { return page.evaluate(function () { return document.documentElement.getAttribute('data-theme'); }); };
  var tipBg = function () { return page.evaluate(function () { var t = document.getElementById('m2-tip'); if (!t) { t = document.createElement('div'); t.id = 'm2-tip'; document.body.appendChild(t); } return getComputedStyle(t).backgroundColor; }); };
  var chosenBg = function () { return page.evaluate(function () { var e = document.querySelector('.m2-item.m2-on'); return e && getComputedStyle(e).backgroundColor; }); };
  var svg = async function () {   // the SVG download is offered for a site map only (a map added from a file has none): read on SVGMAP, then back to MAP
    await OM.byAddress(page, base, SVGMAP); await idle(page, 2500);
    var dl = page.waitForEvent('download', { timeout: 15000 }).catch(function () { return null; });
    if (await page.isVisible('.m2-ri[data-win="dl"]')) { await page.click('.m2-ri[data-win="dl"]'); await idle(page, 600); }   // none in the viewer's own look (--m2-no-dl): the window's link is clicked unseen
    await page.evaluate(function () { var a = [].slice.call(document.querySelectorAll('#m2-dlwin a[download], #m2-downloads a[download]')).filter(function (x) { return /\.svg(\?|$)/.test(x.getAttribute('href')); })[0]; if (a) a.click(); });
    var d = await dl, t = d ? fs.readFileSync(await d.path(), 'utf8') : null;
    await OM.byAddress(page, base, MAP); await idle(page, 2500);
    return t;
  };
  var blues = function () {   // elements of the page (not the map) showing the accent blue as fill, edge or text
    return page.evaluate(function (B) {
      return [].slice.call(document.querySelectorAll('body *')).filter(function (e) {
        if (e.closest('#m2-view svg, #m2-img, #m2-edit-layer')) return false;
        var s = getComputedStyle(e); return [s.backgroundColor, s.borderTopColor, s.color, s.fill, s.accentColor].indexOf(B) >= 0 && e.offsetParent;
      }).map(function (e) { return e.tagName + '.' + e.className; });
    }, BLUE);
  };

  await page.goto(base, { waitUntil: 'load' }); await page.evaluate(function () { localStorage.clear(); });
  MAP = await OM.resolve(page, base, MAP);   // after the storage is cleared
  await OM.byAddress(page, base, MAP); await settle(); await openSet();
  console.log('-- Default');
  var opts = await page.$$eval('#m2-set-theme option', function (os) { return os.map(function (o) { return o.textContent; }); });
  ok('Settings, Display: Theme, a drop-down with Light first, then Fog, Washi (paper fibers), Manga, Manga (grey), Dark', opts.join() === 'Light,Fog,Washi (paper fibers),Manga,Manga (grey),Dark', opts.join());
  ok('Light by default: chosen with nothing kept, no theme on the page', (await page.$eval('#m2-set-theme', function (s) { return s.value; })) === 'white' && (await theme()) === null && (await page.evaluate(function () { return localStorage.getItem('atlas-theme'); })) === null);
  await page.selectOption('#m2-set-theme', 'white'); await idle(page, 300);
  var __fontsWhite = await page.evaluate(function () { var f = function (s) { var c = getComputedStyle(document.querySelector(s)); return [c.fontFamily, c.fontSize, c.fontWeight].join(); }; return f('.m2-item') + '|' + f('.site-name a'); });
  ok('Light chosen: no theme on the page, no key kept', (await theme()) === null && (await page.evaluate(function () { return localStorage.getItem('atlas-theme'); })) === null);
  ok('Light: the chosen map in the accent blue', (await chosenBg()) === BLUE, await chosenBg());
  ok('Light: the hover window dark grey #555, as Fog', (await tipBg()) === 'rgb(85, 85, 85)', await tipBg());
  ok('Light: the list\'s column the page\'s own white', ['rgba(0, 0, 0, 0)', WHITE].indexOf(await bg('.m2-nav')) >= 0, await bg('.m2-nav'));
  var svgD = await svg();

  console.log('-- Fog, the panels and pop-ups');
  await openSet(); await page.selectOption('#m2-set-theme', 'fog'); await idle(page, 400);
  ok('Fog chosen: kept in the browser', (await theme()) === 'fog' && (await page.evaluate(function () { return localStorage.getItem('atlas-theme'); })) === 'fog');
  ok('the chosen map in the accent blue', (await chosenBg()) === BLUE, await chosenBg());
  ok('the list\'s column Fog\'s grey', (await bg('.m2-nav')) === PDGREY, await bg('.m2-nav'));
  ok('the map window white', (await bg('#m2-view')) === WHITE, await bg('#m2-view'));
  ok('the annotation panel beside the map Fog\'s grey', (await bg('.m2-info')) === PDGREY, await bg('.m2-info'));
  ok('the Theme drop-down white on the grey', (await bg('#m2-set-theme')) === WHITE, await bg('#m2-set-theme'));
  await page.click('.m2-ri[data-win="maps"]').catch(function () {}); await idle(page, 300);
  await page.click('.m2-ri[data-win="search"]').catch(function () {}); await idle(page, 400);
  ok('the search field white', (await bg('#m2-search')) === WHITE, await bg('#m2-search'));
  await page.click('.m2-ri[data-win="search"]').catch(function () {}); await idle(page, 300);
  var box = await page.$eval('#m2-view', function (e) { var r = e.getBoundingClientRect(); return { x: r.x + r.width - 60, y: r.y + r.height - 60 }; });
  await page.mouse.click(box.x, box.y, { button: 'right' }); await idle(page, 400);
  var cx = await page.evaluate(function () { var m = [].slice.call(document.querySelectorAll('.m2-cx')).filter(function (e) { return e.offsetParent || getComputedStyle(e).display !== 'none'; })[0]; return m ? getComputedStyle(m).backgroundColor : null; });
  ok('the right-click menu the panel colour (--m2-pop, since 2026-12-15)', cx === PDGREY, cx);
  await page.keyboard.press('Escape'); await idle(page, 200);
  var svgL = await svg();
  ok('Download SVG the same file in both themes', svgD && svgL && svgD === svgL, svgD ? svgD.length + ' and ' + (svgL || '').length + ' characters' : 'no download');

  await openSet();
  console.log('-- Fog');
  await page.selectOption('#m2-set-theme', 'fog'); await idle(page, 400);
  ok('Fog: the chosen map in the accent blue, kept as fog', (await theme()) === 'fog' && (await chosenBg()) === BLUE && (await page.evaluate(function () { return localStorage.getItem('atlas-theme'); })) === 'fog', await chosenBg());
  ok('Fog: the map window white', (await bg('#m2-view')) === WHITE, await bg('#m2-view'));
  ok('Fog: the Theme drop-down white on the panel', (await bg('#m2-set-theme')) === WHITE, await bg('#m2-set-theme'));
  console.log('-- Fog, the panels neutral');
  await page.selectOption('#m2-set-theme', 'fog'); await idle(page, 400);
  ok('Fog: the chosen map blue, the panels and pop-ups neutral grey, the map window white', (await theme()) === 'fog' && (await chosenBg()) === BLUE && (await bg('.m2-nav')) === PDGREY && (await page.evaluate(function () { var d = document.createElement('div'); d.className = 'm2-cx'; document.body.appendChild(d); var c = getComputedStyle(d).backgroundColor; d.remove(); return c; })) === PDGREY && (await bg('#m2-view')) === WHITE, await bg('.m2-nav'));
  console.log('-- Fog\'s top bar');
  await page.selectOption('#m2-set-theme', 'fog'); await idle(page, 400);
  ok('Fog: the top bar in its panels\' grey, the site name not white', (await bg('.wrapper-masthead')) === PDGREY && (await page.$eval('.site-name a', function (e) { return getComputedStyle(e).color; })) !== WHITE, await bg('.wrapper-masthead'));
  var ironNodes = function () { return page.evaluate(async function () { var i = document.getElementById('m2-img'); if (!i) return null; if (i.localName === 'svg') { var g = i.querySelector('[data-dkf="g"]'); return !!g && /m2-iron/.test(getComputedStyle(g).fill); } var t = await (await fetch(i.src)).text(); return /<pattern[^>]*id="m2-iron"/.test(t) && /data-dkf="g"/.test(t); }); };
  var iron = function (sel) { return page.$eval(sel, function (e) { var c = getComputedStyle(e); return [c.backgroundColor, /^url\(/.test(c.backgroundImage), c.backgroundBlendMode]; }); };
  console.log('-- Cast iron and Automatic, no longer in Settings');
  for (var ci of ['cast-iron', 'cast-iron-2', 'cast-iron-brushed']) {
    await page.evaluate(function (k) { localStorage.setItem('atlas-theme', k); }, ci); await page.reload({ waitUntil: 'load' }); await settle(); await openSet();
    ok('a kept ' + ci + ' opens as Dark, set before the viewer is in the page, the key renamed', (await page.evaluate(function () { return window.__th0 + '|' + document.getElementById('m2-set-theme').value + '|' + localStorage.getItem('atlas-theme'); })) === 'dark-flat|dark-flat|dark-flat');
  }
  ok('no grain picture left on the page', (await page.evaluate(function () { return getComputedStyle(document.documentElement).getPropertyValue('--m2-grain').trim(); })) === '');
  await page.evaluate(function () { localStorage.setItem('atlas-theme', 'auto'); }); await page.reload({ waitUntil: 'load' }); await settle(); await openSet();
  ok('a kept auto (the phone menu\'s Automatic) on a light device: Light drawn, Settings shows Light, the key kept for the phone menu', (await page.evaluate(function () { return window.__th0 + '|' + document.getElementById('m2-set-theme').value + '|' + localStorage.getItem('atlas-theme'); })) === 'null|white|auto');
  console.log('-- Dark flat');
  await page.selectOption('#m2-set-theme', 'dark-flat'); await idle(page, 400);
  var fl = { nav: await iron('.m2-nav'), body: await iron('body'), view: await iron('#m2-view'), top: await page.$eval('.wrapper-masthead', function (e) { return getComputedStyle(e).boxShadow; }) };
  ok('Dark flat: the panels and the page #2a2c2f, the map window #232528, no grain, no rim', (await theme()) === 'dark-flat' && fl.nav[0] === 'rgb(42, 44, 47)' && fl.body[0] === 'rgb(42, 44, 47)' && fl.view[0] === 'rgb(35, 37, 40)' && !fl.nav[1] && !fl.body[1] && !fl.view[1] && fl.top === 'none', JSON.stringify(fl));
  ok('Dark flat: the chosen map #55595f, flat, the other names light', (await chosenBg()) === 'rgb(85, 89, 95)' && (await page.$eval('.m2-item.m2-on', function (e) { var c = getComputedStyle(e); return c.backgroundImage === 'none' && c.boxShadow === 'none'; })) && (await page.$eval('.m2-item:not(.m2-on)', function (e) { return getComputedStyle(e).color; })) === 'rgb(236, 237, 237)');
  await idle(page, 1500); ok('Dark flat: the nodes plain, no cast grain', (await ironNodes()) === false);
  console.log('-- Washi');
  await page.selectOption('#m2-set-theme', 'washi'); await idle(page, 400);
  var wa = { top: await iron('.wrapper-masthead'), nav: await iron('.m2-nav'), view: await iron('#m2-view') };
  ok('Washi: the top bar #fbfbfa and the panels #fdfdfc with the paper fibres, the map window white with none', (await theme()) === 'washi' && wa.top[0] === 'rgb(251, 251, 250)' && wa.nav[0] === 'rgb(253, 253, 252)' && wa.view[0] === WHITE && wa.top[1] && wa.nav[1] && !wa.view[1], JSON.stringify(wa));
  ok('Washi: the chosen map a soft grey with white text', (await chosenBg()) === 'rgb(93, 97, 104)');
  ok('Washi: the map drawn as in every light theme (the nodes plain, no cast grain)', (await ironNodes()) === false);
  ok('Washi: fonts as in Light', await page.evaluate(function () { var f = function (s) { var c = getComputedStyle(document.querySelector(s)); return [c.fontFamily, c.fontSize, c.fontWeight].join(); }; return f('.m2-item') + '|' + f('.site-name a'); }) === __fontsWhite);
  console.log('-- Manga');
  await page.selectOption('#m2-set-theme', 'manga'); await idle(page, 400);
  var mp = { top: await iron('.wrapper-masthead'), nav: await iron('.m2-nav'), view: await iron('#m2-view') };
  ok('Manga: the top bar and the panels #fefefc with the screentone, the map window white with none', (await theme()) === 'manga' && mp.top[0] === 'rgb(254, 254, 252)' && mp.nav[0] === 'rgb(254, 254, 252)' && mp.view[0] === WHITE && mp.top[1] && mp.nav[1] && !mp.view[1], JSON.stringify(mp));
  ok('Manga: the chosen map and the hover window dark grey #4a4a4a', (await chosenBg()) === 'rgb(74, 74, 74)' && (await tipBg()) === 'rgb(74, 74, 74)', (await chosenBg()) + ' ' + (await tipBg()));
  ok('Manga: frames #a8a8a8, lines #dad8d0, dots at 35%', await page.evaluate(function () { var c = getComputedStyle(document.documentElement); return c.getPropertyValue('--m2-frame').trim() === '#a8a8a8' && c.getPropertyValue('--m2-line').trim() === '#dad8d0' && /27%2C\.35/.test(c.getPropertyValue('--m2-tone-side')); }));
  ok('Manga: Map size\'s empty part the warm line grey #dad8d0', (await page.$eval('#m2-set-size', function (e) { return getComputedStyle(e).getPropertyValue('--m2-track').trim(); })) === '#dad8d0');
  ok('Manga: the map drawn as in every light theme', (await ironNodes()) === false);
  ok('Manga: the line under the top bar is its frame\'s bottom, no second line', await page.$eval('.wrapper-masthead', function (e) { var c = getComputedStyle(e); return c.borderBottomColor === 'rgb(168, 168, 168)' && !/0px 0px 0px [\d.]+px inset/.test(c.boxShadow) && /0px 1.6px 0px 0px inset/.test(c.boxShadow); }));
  var fw = await page.evaluate(function () { var w = function (s, p) { var n = (getComputedStyle(document.querySelector(s), p).boxShadow.replace(/rgba?\([^)]*\)/g, '').match(/-?[\d.]+px/g) || []).map(function (x) { return Math.abs(parseFloat(x)); }).filter(Boolean); return n.length ? Math.max.apply(null, n) : null; }; return [w('.wrapper-masthead'), w('.m2-nav', '::after'), w('#m2-view', '::after')]; });
  ok('Manga: the frames of the top bar, the left panel and the map window 1.6 px', fw.every(function (v) { return v === 1.6; }), JSON.stringify(fw));
  console.log('-- Manga (grey)');
  await page.selectOption('#m2-set-theme', 'manga-grey'); await idle(page, 400);
  var mg = { top: await iron('.wrapper-masthead'), nav: await iron('.m2-nav'), view: await iron('#m2-view') };
  ok('Manga (grey): the top bar and the panels #fefefe with the screentone, the map window white with none', (await theme()) === 'manga-grey' && mg.top[0] === 'rgb(254, 254, 254)' && mg.nav[0] === 'rgb(254, 254, 254)' && mg.view[0] === WHITE && mg.top[1] && mg.nav[1] && !mg.view[1], JSON.stringify(mg));
  ok('Manga (grey): the chosen map and the hover window dark grey #4a4a4a', (await chosenBg()) === 'rgb(74, 74, 74)' && (await tipBg()) === 'rgb(74, 74, 74)', (await chosenBg()) + ' ' + (await tipBg()));
  ok('Manga (grey): Manga\'s greys at the same luminance, no hue (muted #6b6b6b, faint #979797, lines #d8d8d8, soft #f0f0f0), frames #a8a8a8, dots at 35%', await page.evaluate(function () { var c = getComputedStyle(document.documentElement), v = function (n) { return c.getPropertyValue(n).trim(); }; return v('--m2-muted') === '#6b6b6b' && v('--m2-faint') === '#979797' && v('--m2-line') === '#d8d8d8' && v('--m2-soft-solid') === '#f0f0f0' && v('--m2-frame') === '#a8a8a8' && /27%2C\.35/.test(v('--m2-tone-side')); }));
  ok('Manga (grey): Map size\'s empty part the line grey #d8d8d8', (await page.$eval('#m2-set-size', function (e) { return getComputedStyle(e).getPropertyValue('--m2-track').trim(); })) === '#d8d8d8');
  var fwg = await page.evaluate(function () { var w = function (s, p) { var n = (getComputedStyle(document.querySelector(s), p).boxShadow.replace(/rgba?\([^)]*\)/g, '').match(/-?[\d.]+px/g) || []).map(function (x) { return Math.abs(parseFloat(x)); }).filter(Boolean); return n.length ? Math.max.apply(null, n) : null; }; return [w('.wrapper-masthead'), w('.m2-nav', '::after'), w('#m2-view', '::after')]; });
  ok('Manga (grey): Manga\'s frames of 1.6 px', fwg.every(function (v) { return v === 1.6; }), JSON.stringify(fwg));
  await page.selectOption('#m2-set-theme', 'fog'); await idle(page, 300);

  console.log('-- reload, undo, redo');
  await page.reload({ waitUntil: 'load' }); await settle();
  ok('a reload keeps Fog', (await theme()) === 'fog' && (await bg('.m2-nav')) === PDGREY);
  ok('Fog set before the viewer is in the page', (await page.evaluate(function () { return window.__th0; })) === 'fog');
  await openSet(); await page.selectOption('#m2-set-theme', 'white'); await idle(page, 300);
  ok('Light again: the blue back, no key kept', (await chosenBg()) === BLUE && (await theme()) === null && (await page.evaluate(function () { return localStorage.getItem('atlas-theme'); })) === null);
  await page.mouse.click(5, 880); await page.keyboard.press('Control+KeyZ'); await idle(page, 400);
  ok('Cmd+Z: Fog back, the drop-down with it', (await theme()) === 'fog' && (await page.$eval('#m2-set-theme', function (s) { return s.value; })) === 'fog');
  await page.keyboard.press('Control+Shift+KeyZ'); await idle(page, 400);
  ok('Cmd+Shift+Z: Light again', (await theme()) === null && (await page.$eval('#m2-set-theme', function (s) { return s.value; })) === 'white');
  await page.evaluate(function () { localStorage.setItem('atlas-theme', 'gone'); }); await page.reload({ waitUntil: 'load' }); await settle();
  ok('a theme no longer offered falls back to Light, the default, its key dropped', (await theme()) === null && (await chosenBg()) === BLUE && (await page.evaluate(function () { return localStorage.getItem('atlas-theme'); })) === null);
  await page.evaluate(function () { localStorage.setItem('atlas-theme', 'pathwaydesigner'); }); await page.reload({ waitUntil: 'load' }); await settle();
  ok('PathwayDesigner, no longer offered: Light, the default, its key dropped', (await theme()) === null && (await chosenBg()) === BLUE && (await page.evaluate(function () { return localStorage.getItem('atlas-theme'); })) === null);

  for (var lk of ['linen', 'linen-blue']) {
    await page.evaluate(function (k) { localStorage.setItem('atlas-theme', k); }, lk); await page.reload({ waitUntil: 'load' }); await settle();
    ok('a kept ' + lk + ' (Linen, no longer offered) opens as Fog, the key renamed', (await theme()) === 'fog' && (await page.evaluate(function () { return localStorage.getItem('atlas-theme'); })) === 'fog');
  }
  await page.evaluate(function () { localStorage.setItem('atlas-theme', 'dark'); }); await page.reload({ waitUntil: 'load' }); await settle();
  ok('Dark (experimental), no longer offered: Dark flat', (await theme()) === 'dark-flat' && (await page.evaluate(function () { return localStorage.getItem('atlas-theme'); })) === 'dark-flat');
  await page.evaluate(function () { localStorage.setItem('atlas-theme', 'grey'); }); await page.reload({ waitUntil: 'load' }); await settle();
  ok('White and grey, no longer offered: Light, no key kept', (await theme()) === null && (await page.evaluate(function () { return localStorage.getItem('atlas-theme'); })) === null && (await chosenBg()) === BLUE, await chosenBg());
  await page.evaluate(function () { localStorage.setItem('atlas-theme', 'manga-light'); }); await page.reload({ waitUntil: 'load' }); await settle();
  ok('Manga light, no longer offered: Manga', (await theme()) === 'manga' && (await page.evaluate(function () { return localStorage.getItem('atlas-theme'); })) === 'manga');
  await page.evaluate(function () { localStorage.setItem('atlas-theme', 'manga-pale'); }); await page.reload({ waitUntil: 'load' }); await settle();
  ok('Manga very light, no longer offered: Manga', (await theme()) === 'manga' && (await page.evaluate(function () { return localStorage.getItem('atlas-theme'); })) === 'manga');
  console.log('-- Edit window in Fog');
  await page.evaluate(function () { localStorage.setItem('atlas-theme', 'fog'); localStorage.setItem('atlas-info-side', 'left'); localStorage.setItem('atlas-edit-level', 'full'); }); await page.reload({ waitUntil: 'load' }); await settle();
  await page.click('.m2-ri[data-win="edit"]'); await idle(page, 3500);
  var pal = await page.$('#m2-editwin .m2-ed-palette .m2-ed-psigns button:not(.m2-ed-pinfo):not([aria-pressed="true"])');
  if (pal) { await pal.hover(); await idle(page, 200); }
  var sq = pal ? await pal.evaluate(function (e) { return getComputedStyle(e).backgroundColor; }) : null;
  ok('a palette sign under the pointer: a square darker than the panel', sq && sq !== PDGREY && sq !== 'rgba(0, 0, 0, 0)' && sq !== 'rgb(241, 243, 244)', sq);
  ok('the Edit window on the grey column', (await bg('.m2-nav')) === PDGREY);
  await page.click('.m2-ri[data-win="set"]'); await idle(page, 800);   // Edit panel Right while editing, as a reader does
  await page.click('#m2-set-side button[data-side="right"]'); await idle(page, 3000);
  ok('the Edit panel on the right grey', (await page.$eval('#m2-epanel', function (e) { return !!e.offsetParent; })) && (await bg('#m2-epanel')) === PDGREY, await bg('#m2-epanel'));

  console.log('-- a dark style in Fog');
  await page.goto(await mapAddr.url(base + '?style=default-panel-dark#' + MAP), { waitUntil: 'load' }); await idle(page, 4000);
  var tx = await page.evaluate(function () { var e = document.querySelector('.m2-item:not(.m2-on)'); return e && getComputedStyle(e).color; });
  var lum = tx ? tx.match(/\d+/g).slice(0, 3).reduce(function (a, v) { return a + +v; }, 0) / 3 : 255;
  var navBg = await bg('.m2-nav');
  ok('the list\'s text dark on the grey', navBg === PDGREY && lum < 100, tx + ' on ' + navBg);
  ok('no script errors', errs.length === 0, errs.slice(0, 3).join(' | '));
  await b.close();
  console.log(bad ? bad + ' WRONG' : 'all ok');
  process.exit(bad ? 1 : 0);
})();
