// Themes (Settings, Display, Theme; notes/themes.md): Default keeps the look's own colours; Linen gives the accent
// #71777c and the panels beside the map #faf9f7, while the map window, fields, buttons and what floats over the page
// stay white. Tests from the design: the choice offered, the colours in both themes, no accent blue left in Linen, the
// light square of a palette sign seen against the panel, the choice kept over a reload and set before the page is
// painted, undo and redo of it, the right-click menu the panel colour, the SVG download the same in both themes.
//   node tests/themes.js [base address] [--local] --data=<clone of the data repository>   (default: the root page; --local routes the working tree's viewer in)
var mapAddr = require('./lib/map-id.js');
var idle = require('./lib/settle.js');   // waits for the page's pending work, the fixed time its limit
var { chromium } = require('playwright'), fs = require('fs'), path = require('path'), cp = require('child_process'), OM = require('./lib/open-map.js');
require('./lib/show-hidden.js');   // the group Tests, left out of the demo's list, shown again for the test
var base = process.argv.slice(2).filter(function (a) { return a[0] !== '-'; })[0] || 'https://viewer-source.github.io/';
var local = process.argv.indexOf('--local') > 0, here = path.join(__dirname, '..');
var MAP = 'testing-glycolysis-sbgn',   // from the test set: its address in this browser given by OM.resolve
    SVGMAP = 'test-colour-glycolysis-sbgn',   // a site SBGN-ML map, for the SVG download
    BLUE = 'rgb(65, 131, 196)', LGREY = 'rgb(250, 251, 252)', PDGREY = 'rgb(248, 248, 248)', GREY = 'rgb(113, 119, 124)', LINEN = 'rgb(250, 249, 247)', WHITE = 'rgb(255, 255, 255)';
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
  ok('Settings, Display: Theme, a drop-down with White and blue (default) first, then Fog, Linen, Washi paper fibers, Manga, Cast iron, Cast iron 2, Dark, Automatic', opts.join() === 'White and blue (default),Fog,Linen,Washi paper fibers,Manga,Cast iron,Cast iron 2,Dark,Automatic', opts.join());
  ok('White and blue by default: chosen with nothing kept, no theme on the page', (await page.$eval('#m2-set-theme', function (s) { return s.value; })) === 'white' && (await theme()) === null && (await page.evaluate(function () { return localStorage.getItem('atlas-theme'); })) === null);
  await page.selectOption('#m2-set-theme', 'white'); await idle(page, 300);
  var __fontsWhite = await page.evaluate(function () { var f = function (s) { var c = getComputedStyle(document.querySelector(s)); return [c.fontFamily, c.fontSize, c.fontWeight].join(); }; return f('.m2-item') + '|' + f('.site-name a'); });
  ok('White and blue chosen: no theme on the page, no key kept', (await theme()) === null && (await page.evaluate(function () { return localStorage.getItem('atlas-theme'); })) === null);
  ok('White and blue: the chosen map in the accent blue', (await chosenBg()) === BLUE, await chosenBg());
  ok('White and blue: the hover window dark grey #555, as Fog and Linen', (await tipBg()) === 'rgb(85, 85, 85)', await tipBg());
  ok('White and blue: the list\'s column the page\'s own white', ['rgba(0, 0, 0, 0)', WHITE].indexOf(await bg('.m2-nav')) >= 0, await bg('.m2-nav'));
  var svgD = await svg();

  console.log('-- Linen and blue');
  await openSet(); await page.selectOption('#m2-set-theme', 'linen-blue'); await idle(page, 400);
  ok('Linen and blue chosen: kept in the browser', (await theme()) === 'linen-blue' && (await page.evaluate(function () { return localStorage.getItem('atlas-theme'); })) === 'linen-blue');
  ok('the chosen map in the accent blue', (await chosenBg()) === BLUE, await chosenBg());
  ok('the list\'s column linen', (await bg('.m2-nav')) === LINEN, await bg('.m2-nav'));
  ok('the map window white', (await bg('#m2-view')) === WHITE, await bg('#m2-view'));
  ok('the annotation panel beside the map linen', (await bg('.m2-info')) === LINEN, await bg('.m2-info'));
  ok('the Theme drop-down white on the linen', (await bg('#m2-set-theme')) === WHITE, await bg('#m2-set-theme'));
  await page.click('.m2-ri[data-win="maps"]').catch(function () {}); await idle(page, 300);
  await page.click('.m2-ri[data-win="search"]').catch(function () {}); await idle(page, 400);
  ok('the search field white', (await bg('#m2-search')) === WHITE, await bg('#m2-search'));
  await page.click('.m2-ri[data-win="search"]').catch(function () {}); await idle(page, 300);
  var box = await page.$eval('#m2-view', function (e) { var r = e.getBoundingClientRect(); return { x: r.x + r.width - 60, y: r.y + r.height - 60 }; });
  await page.mouse.click(box.x, box.y, { button: 'right' }); await idle(page, 400);
  var cx = await page.evaluate(function () { var m = [].slice.call(document.querySelectorAll('.m2-cx')).filter(function (e) { return e.offsetParent || getComputedStyle(e).display !== 'none'; })[0]; return m ? getComputedStyle(m).backgroundColor : null; });
  ok('the right-click menu the panel colour (--m2-pop, since 2026-12-15)', cx === LINEN, cx);
  await page.keyboard.press('Escape'); await idle(page, 200);
  var svgL = await svg();
  ok('Download SVG the same file in both themes', svgD && svgL && svgD === svgL, svgD ? svgD.length + ' and ' + (svgL || '').length + ' characters' : 'no download');

  await openSet();
  console.log('-- Linen and blue');
  await page.selectOption('#m2-set-theme', 'linen-blue'); await idle(page, 400);
  ok('Linen and blue: the chosen map blue, the panels and the top bar linen, the map window white', (await theme()) === 'linen-blue' && (await chosenBg()) === BLUE && (await bg('.m2-nav')) === LINEN && (await bg('.wrapper-masthead')) === LINEN && (await bg('#m2-view')) === WHITE, await chosenBg() + ' ' + await bg('.m2-nav'));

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
  console.log('-- Cast iron');
  await page.selectOption('#m2-set-theme', 'cast-iron'); await idle(page, 400);
  var iron = function (sel) { return page.$eval(sel, function (e) { var c = getComputedStyle(e); return [c.backgroundColor, /^url\(/.test(c.backgroundImage), c.backgroundBlendMode]; }); };
  var ir = { nav: await iron('.m2-nav'), body: await iron('body'), view: await iron('#m2-view') };
  ok('Cast iron: the panels and the page iron #2a2c2f with the grain laid over (overlay); the map window Dark\'s #232528, plain, Dark\'s frame', (await theme()) === 'cast-iron' && ir.nav[0] === 'rgb(42, 44, 47)' && ir.body[0] === 'rgb(42, 44, 47)' && ir.view[0] === 'rgb(35, 37, 40)' && ir.nav[1] && ir.body[1] && !ir.view[1] && /overlay/.test(ir.nav[2] + ir.body[2]) && (await page.$eval('#m2-view', function (e) { var c = getComputedStyle(e); return c.boxShadow === 'none' && c.getPropertyValue('--m2-frame').trim() === '#46494e'; })), JSON.stringify(ir));
  ok('Cast iron: the chosen map a lighter iron with light text, the other names light', (await chosenBg()) === 'rgb(85, 89, 95)' && (await page.$eval('.m2-item:not(.m2-on)', function (e) { return getComputedStyle(e).color; })) === 'rgb(236, 237, 237)');
  ok('Cast iron: the map drawn for a dark ground, as in Dark (the dark map rules)', await page.evaluate(function () { return document.querySelectorAll('#m2-img [data-dkf], #m2-img [data-dks], #m2-img [data-dkt]').length > 0 || (document.getElementById('m2-img') || {}).tagName === 'IMG' && !!document.getElementById('m2-img').dataset.dkBase; }));
  ok('Cast iron: fonts as in White and blue (the list\'s and the top bar\'s family, size and weight)', await page.evaluate(function () { var f = function (s) { var c = getComputedStyle(document.querySelector(s)); return [c.fontFamily, c.fontSize, c.fontWeight].join(); }; return f('.m2-item') + '|' + f('.site-name a'); }) === __fontsWhite);
  await idle(page, 1500); ok('Cast iron: the nodes plain as in Dark, no cast grain (owner, 2026-12-28: the theme stays out of the map window)', (await ironNodes()) === false);
  console.log('-- Cast iron 2');
  await page.selectOption('#m2-set-theme', 'cast-iron-2'); await idle(page, 400);
  var i2 = await page.evaluate(function () { var h = document.documentElement, c = function (s) { var e = document.querySelector(s); return e && getComputedStyle(e); }, w = c('#m2-setwin'), v = c('#m2-view'), n = c('.m2-nav');
    return { theme: h.getAttribute('data-theme'), iron: h.getAttribute('data-iron'), kept: localStorage.getItem('atlas-theme'), pick: document.getElementById('m2-set-theme').value,
      grain: getComputedStyle(h).getPropertyValue('--m2-grain'), win: [w.backgroundImage.slice(0, 80), w.backgroundAttachment, w.backgroundSize, w.backgroundBlendMode], nav: [n.backgroundSize, n.backgroundColor], view: [v.backgroundImage, v.backgroundColor, v.boxShadow] }; });
  ok('Cast iron 2: drawn as Cast iron with data-iron 2, kept as cast-iron-2, chosen in the drop-down', i2.theme === 'cast-iron' && i2.iron === '2' && i2.kept === 'cast-iron-2' && i2.pick === 'cast-iron-2', JSON.stringify(i2));
  ok('Cast iron 2: the grain one picture (cast-iron-grain.jpg) laid at 160 px, on the scrolling panels attached to their content', /cast-iron-grain\.jpg/.test(i2.grain) && i2.win[1] === 'local' && i2.win[2] === '160px 160px' && /overlay/.test(i2.win[3]) && i2.nav[0] === '160px 160px' && i2.nav[1] === 'rgb(42, 44, 47)', JSON.stringify(i2.win));
  ok('Cast iron 2: the map window Dark\'s, plain', i2.view[0] === 'none' && i2.view[1] === 'rgb(35, 37, 40)' && i2.view[2] === 'none', JSON.stringify(i2.view));
  await idle(page, 1500); ok('Cast iron 2: the nodes plain as in Dark', (await ironNodes()) === false);
  await page.reload({ waitUntil: 'load' }); await settle(); await openSet();
  ok('Cast iron 2: a reload keeps it, set before the viewer is in the page', (await page.evaluate(function () { return window.__th0 + '|' + document.documentElement.getAttribute('data-iron') + '|' + document.getElementById('m2-set-theme').value; })) === 'cast-iron|2|cast-iron-2');
  console.log('-- Dark flat');
  await page.selectOption('#m2-set-theme', 'dark-flat'); await idle(page, 400);
  var fl = { nav: await iron('.m2-nav'), body: await iron('body'), view: await iron('#m2-view'), top: await page.$eval('.wrapper-masthead', function (e) { return getComputedStyle(e).boxShadow; }) };
  ok('Dark flat: no data-iron left from Cast iron 2', (await page.evaluate(function () { return document.documentElement.getAttribute('data-iron'); })) === null);
  ok('Dark flat: Cast iron\'s colours, the panels and the page #2a2c2f, the map window #232528, no grain, no rim', (await theme()) === 'dark-flat' && fl.nav[0] === 'rgb(42, 44, 47)' && fl.body[0] === 'rgb(42, 44, 47)' && fl.view[0] === 'rgb(35, 37, 40)' && !fl.nav[1] && !fl.body[1] && !fl.view[1] && fl.top === 'none', JSON.stringify(fl));
  ok('Dark flat: the chosen map Cast iron\'s #55595f, flat, the other names light', (await chosenBg()) === 'rgb(85, 89, 95)' && (await page.$eval('.m2-item.m2-on', function (e) { var c = getComputedStyle(e); return c.backgroundImage === 'none' && c.boxShadow === 'none'; })) && (await page.$eval('.m2-item:not(.m2-on)', function (e) { return getComputedStyle(e).color; })) === 'rgb(236, 237, 237)');
  await idle(page, 1500); ok('Dark flat: the nodes plain, no cast grain', (await ironNodes()) === false);
  console.log('-- Washi');
  await page.selectOption('#m2-set-theme', 'washi'); await idle(page, 400);
  var wa = { top: await iron('.wrapper-masthead'), nav: await iron('.m2-nav'), view: await iron('#m2-view') };
  ok('Washi: the top bar #fbfbfa and the panels #fdfdfc with the paper fibres, the map window white with none', (await theme()) === 'washi' && wa.top[0] === 'rgb(251, 251, 250)' && wa.nav[0] === 'rgb(253, 253, 252)' && wa.view[0] === WHITE && wa.top[1] && wa.nav[1] && !wa.view[1], JSON.stringify(wa));
  ok('Washi: the chosen map a soft grey with white text', (await chosenBg()) === 'rgb(93, 97, 104)');
  ok('Washi: the map drawn as in every light theme (the nodes plain, no cast grain)', (await ironNodes()) === false);
  ok('Washi: fonts as in White and blue', await page.evaluate(function () { var f = function (s) { var c = getComputedStyle(document.querySelector(s)); return [c.fontFamily, c.fontSize, c.fontWeight].join(); }; return f('.m2-item') + '|' + f('.site-name a'); }) === __fontsWhite);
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
  await page.selectOption('#m2-set-theme', 'linen-blue'); await idle(page, 300);

  console.log('-- reload, undo, redo');
  await page.reload({ waitUntil: 'load' }); await settle();
  ok('a reload keeps Linen and blue', (await theme()) === 'linen-blue' && (await bg('.m2-nav')) === LINEN);
  ok('Linen and blue set before the viewer is in the page', (await page.evaluate(function () { return window.__th0; })) === 'linen-blue');
  await openSet(); await page.selectOption('#m2-set-theme', 'white'); await idle(page, 300);
  ok('White and blue again: the blue back, no key kept', (await chosenBg()) === BLUE && (await theme()) === null && (await page.evaluate(function () { return localStorage.getItem('atlas-theme'); })) === null);
  await page.mouse.click(5, 880); await page.keyboard.press('Control+KeyZ'); await idle(page, 400);
  ok('Cmd+Z: Linen and blue back, the drop-down with it', (await theme()) === 'linen-blue' && (await page.$eval('#m2-set-theme', function (s) { return s.value; })) === 'linen-blue');
  await page.keyboard.press('Control+Shift+KeyZ'); await idle(page, 400);
  ok('Cmd+Shift+Z: White and blue again', (await theme()) === null && (await page.$eval('#m2-set-theme', function (s) { return s.value; })) === 'white');
  await page.evaluate(function () { localStorage.setItem('atlas-theme', 'gone'); }); await page.reload({ waitUntil: 'load' }); await settle();
  ok('a theme no longer offered falls back to White and blue, the default, its key dropped', (await theme()) === null && (await chosenBg()) === BLUE && (await page.evaluate(function () { return localStorage.getItem('atlas-theme'); })) === null);
  await page.evaluate(function () { localStorage.setItem('atlas-theme', 'pathwaydesigner'); }); await page.reload({ waitUntil: 'load' }); await settle();
  ok('PathwayDesigner, no longer offered: White and blue, the default, its key dropped', (await theme()) === null && (await chosenBg()) === BLUE && (await page.evaluate(function () { return localStorage.getItem('atlas-theme'); })) === null);

  await page.evaluate(function () { localStorage.setItem('atlas-theme', 'linen'); }); await page.reload({ waitUntil: 'load' }); await settle();
  ok('Linen and grey, no longer offered: Linen and blue', (await theme()) === 'linen-blue' && (await page.evaluate(function () { return localStorage.getItem('atlas-theme'); })) === 'linen-blue');
  await page.evaluate(function () { localStorage.setItem('atlas-theme', 'dark'); }); await page.reload({ waitUntil: 'load' }); await settle();
  ok('Dark (experimental), no longer offered: Dark flat', (await theme()) === 'dark-flat' && (await page.evaluate(function () { return localStorage.getItem('atlas-theme'); })) === 'dark-flat');
  await page.evaluate(function () { localStorage.setItem('atlas-theme', 'grey'); }); await page.reload({ waitUntil: 'load' }); await settle();
  ok('White and grey, no longer offered: White and blue, no key kept', (await theme()) === null && (await page.evaluate(function () { return localStorage.getItem('atlas-theme'); })) === null && (await chosenBg()) === BLUE, await chosenBg());
  await page.evaluate(function () { localStorage.setItem('atlas-theme', 'manga-light'); }); await page.reload({ waitUntil: 'load' }); await settle();
  ok('Manga light, no longer offered: Manga', (await theme()) === 'manga' && (await page.evaluate(function () { return localStorage.getItem('atlas-theme'); })) === 'manga');
  await page.evaluate(function () { localStorage.setItem('atlas-theme', 'manga-pale'); }); await page.reload({ waitUntil: 'load' }); await settle();
  ok('Manga very light, no longer offered: Manga', (await theme()) === 'manga' && (await page.evaluate(function () { return localStorage.getItem('atlas-theme'); })) === 'manga');
  console.log('-- Edit window in Linen');
  await page.evaluate(function () { localStorage.setItem('atlas-theme', 'linen-blue'); localStorage.setItem('atlas-info-side', 'left'); localStorage.setItem('atlas-edit-level', 'full'); }); await page.reload({ waitUntil: 'load' }); await settle();
  await page.click('.m2-ri[data-win="edit"]'); await idle(page, 3500);
  var pal = await page.$('#m2-editwin .m2-ed-palette .m2-ed-psigns button:not(.m2-ed-pinfo):not([aria-pressed="true"])');
  if (pal) { await pal.hover(); await idle(page, 200); }
  var sq = pal ? await pal.evaluate(function (e) { return getComputedStyle(e).backgroundColor; }) : null;
  ok('a palette sign under the pointer: a square darker than the panel', sq && sq !== LINEN && sq !== 'rgba(0, 0, 0, 0)' && sq !== 'rgb(241, 243, 244)', sq);
  ok('the Edit window on the linen column', (await bg('.m2-nav')) === LINEN);
  await page.click('.m2-ri[data-win="set"]'); await idle(page, 800);   // Edit panel Right while editing, as a reader does
  await page.click('#m2-set-side button[data-side="right"]'); await idle(page, 3000);
  ok('the Edit panel on the right linen', (await page.$eval('#m2-epanel', function (e) { return !!e.offsetParent; })) && (await bg('#m2-epanel')) === LINEN, await bg('#m2-epanel'));

  console.log('-- a dark style in Linen');
  await page.goto(await mapAddr.url(base + '?style=default-panel-dark#' + MAP), { waitUntil: 'load' }); await idle(page, 4000);
  var tx = await page.evaluate(function () { var e = document.querySelector('.m2-item:not(.m2-on)'); return e && getComputedStyle(e).color; });
  var lum = tx ? tx.match(/\d+/g).slice(0, 3).reduce(function (a, v) { return a + +v; }, 0) / 3 : 255;
  ok('the list\'s text dark on the linen', (await bg('.m2-nav')) === LINEN && lum < 100, tx);
  ok('no script errors', errs.length === 0, errs.slice(0, 3).join(' | '));
  await b.close();
  console.log(bad ? bad + ' WRONG' : 'all ok');
  process.exit(bad ? 1 : 0);
})();
