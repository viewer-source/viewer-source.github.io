// Overlays in view mode, on the eNOS maps of the test set (CellDesigner and GraphML): the rail's the Overlays button, the last
// button of the row before Settings and Full screen (at the default panel width both shown: the icons on top wrap onto a second row, never dropped),
// opens the right panel on Overlays with nothing chosen, keeps it on a second click and closes it by its cross, in the light and the dark theme,
// its sign the colour of its neighbours'; no tabs: a click on an element shows its record alone, the Overlays button brings Overlays back, Overlays in Settings' type (12 px, its title 13 px); a data file added there (13 rows, 11 names on the map), set to Shown on This folder, draws the map and the next one:
// an element in the data filled on its main shape, every other filled shape of it white (state variables, units, a
// multimer's unit) with one dataset and with two (two bands), its labels black, an element not in the data faded;
// the count opens the rows that matched nothing; a click on CYGB shows its values in a section Data above Annotations;
// unticking every dataset gives the map's own picture back; a second file kept beside the first, both kept in this
// browser over a reload (the panel shown again and the map drawn with the ticked one at once), two cards open at once and kept so over the reload, a card's file and type behind its (i), each removed by its x; no request leaves the page
// carrying the data.
//   node tests/overlay-view.js [base] [--local] [--data=<data clone>]
//   --local: the working tree's atlas-app.html (its changes since origin/main, or REV) and overlay/ routed in
var mapAddr = require('./lib/map-id.js');
var settle = require('./lib/settle.js');
var { chromium } = require('playwright'), fs = require('fs'), path = require('path'), cp = require('child_process');
var args = process.argv.slice(2), local = args.indexOf('--local') >= 0, here = path.join(__dirname, '..');
var base = args.filter(function (a) { return a[0] !== '-'; })[0] || 'https://viewer-source.github.io/';
var MAPS = ['test-enos-celldesigner', 'test-enos-graphml'];
var DATA = 'name,day 3,day 7,q\nCAV1,-1.6,-1.2,0.001\neNOS,1.4,0.9,0.003\nNOSTRIN,-0.7,-0.5,0.01\nCaM,0.1,0.05,0.6\nHSP90,0.2,0.3,0.4\n' +
  'AKT1,0.6,0.4,0.02\nDNM2,0.5,0.7,0.03\nN-WASP,,0.2,0.2\nCYGB,1.9,0.8,0.002\nDDAH1,-2.2,-1.0,0.0005\nDDAH2,-0.4,-0.3,0.04\nZZTP53,1.1,0.6,0.01\nZZMYC,-0.9,-0.4,0.02\n';
function liquid(s) { return s.replace(/\{\{ include\.\w+ \| default: "([^"]*)" \}\}/g, '$1'); }
function viewerHunks() {
  var d = cp.execFileSync('git', ['diff', '-U2', process.env.REV || 'origin/main', '--', '_includes/atlas-app.html'], { cwd: here, maxBuffer: 1 << 26 }).toString();
  return d.split(/\n(?=@@ )/).slice(1).map(function (h) {
    var o = [], n = [];
    h.split('\n').slice(1).forEach(function (l) { if (l[0] === ' ') { o.push(l.slice(1)); n.push(l.slice(1)); } else if (l[0] === '-') o.push(l.slice(1)); else if (l[0] === '+') n.push(l.slice(1)); });
    return [liquid(o.join('\n')), liquid(n.join('\n'))];
  });
}
(async function () {
  var b = await chromium.launch(), page = await (await b.newContext({ viewport: { width: 1500, height: 950 } })).newPage(), errs = [], bad = 0;
  var ok = function (what, v, more) { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + what + (more && !v ? '  ' + more : '')); };
  page.on('pageerror', function (e) { errs.push(e.message); });
  var sent = [];   // every request after the data was added: none may carry it
  page.on('request', function (r) { sent.push(r.url() + ' ' + (r.postData() || '')); });
  if (local) {
    var hunks = viewerHunks(), missed = 0;
    await page.route(function (u) { return u.href.split('#')[0].split('?')[0] === base.split('#')[0]; }, async function (r) {
      var res = await r.fetch(), t = await res.text();
      hunks.forEach(function (h) { if (t.indexOf(h[0]) >= 0) t = t.replace(h[0], function () { return h[1]; }); else missed++; });
      r.fulfill({ response: res, body: t, headers: Object.assign({}, res.headers(), { 'content-type': 'text/html; charset=utf-8' }) });
    });
    await page.route(/\/overlay\/[a-z]+\.js/, function (r) {
      var f = path.join(here, 'overlay', new URL(r.request().url()).pathname.split('/').pop());
      r.fulfill({ contentType: 'application/javascript', body: fs.readFileSync(f, 'utf8') });
    });
  }
  var csv = path.join(require('os').tmpdir(), 'enos-study.csv');
  fs.writeFileSync(csv, DATA);
  // the picture shown, read back: per element of the data its shapes' fills, its texts' fills, its band count
  var shownPic = function () {
    return page.evaluate(function () {
      var img = document.getElementById('m2-img');
      return fetch(img.src).then(function (r) { return r.text(); }).then(function (t) {
        var d = new DOMParser().parseFromString(t, 'image/svg+xml'), out = { on: [], faded: 0, blob: /^blob:/.test(img.src) };
        var own = function (g, s) { return Array.prototype.filter.call(g.querySelectorAll(s), function (x) { return x.closest('g[data-n]') === g && !x.closest('clipPath'); }); };
        Array.prototype.forEach.call(d.querySelectorAll('g[data-ov]'), function (g) {
          if (g.getAttribute('data-ov') === 'faded') { out.faded++; return; }
          var texts = own(g, 'text'), label = texts.map(function (x) { return x.textContent.trim(); }).join(' ');
          var others = own(g, 'path,rect,ellipse,circle,polygon,polyline').filter(function (x) { return !x.hasAttribute('data-ov-body') && !x.hasAttribute('data-ov-band'); })
            .map(function (x) { return (x.style.fill || x.getAttribute('fill') || '').toLowerCase(); }).filter(function (f) { return f && f !== 'none'; });
          out.on.push({ label: label, others: others, bands: own(g, '[data-ov-band]').map(function (x) { return x.getAttribute('data-ov-band'); }).filter(function (v, i, a) { return a.indexOf(v) === i; }).length, body: own(g, '[data-ov-body]').map(function (x) { return x.style.fill || x.getAttribute('fill'); }),
            texts: texts.map(function (x) { return (x.style.fill || x.getAttribute('fill') || '').toLowerCase(); }) });
        });
        return out;
      });
    });
  };
  var labelAt = function (name, drawn) {   // where an element labelled name is on screen: in the overlay's picture (drawn) or any
    return page.evaluate(function (a) {
      var name = a[0], drawn = a[1];
      var img = document.getElementById('m2-img');
      return fetch(img.src).then(function (r) { return r.text(); }).then(function (t) {
        var box = document.createElement('div'); box.style.cssText = 'position:absolute;left:-100000px;top:0;visibility:hidden'; document.body.appendChild(box);
        var svg = document.importNode(new DOMParser().parseFromString(t, 'image/svg+xml').documentElement, true); box.appendChild(svg);
        var g = Array.prototype.filter.call(svg.querySelectorAll('' + (drawn ? 'g[data-ov="on"]' : 'g[data-n]')), function (x) { return Array.prototype.some.call(x.querySelectorAll('text'), function (s) { return s.textContent.trim() === name; }); })[0];
        if (!g) { box.remove(); return null; }
        var bb = g.getBBox(), m = g.getCTM(), x = m.a * (bb.x + bb.width / 2) + m.e, y = m.d * (bb.y + bb.height / 2) + m.f;
        var vb = svg.viewBox && svg.viewBox.baseVal, W = vb && vb.width || parseFloat(svg.getAttribute('width')), H = vb && vb.height || parseFloat(svg.getAttribute('height'));
        box.remove();
        var r = img.getBoundingClientRect();
        return [r.left + x / W * r.width, r.top + y / H * r.height];
      });
    }, [name, !!drawn]);
  };
  var narrow = async function () {   // at the default panel width: Maps, Search, Edit, About, Overlays, Settings, evenly spaced (no gap before Settings); Full screen, last, shown too (the row wraps, book viewer/panel-icon-rows-1)
    var r = await page.evaluate(function () {
      var rail = document.getElementById('m2-rail'), rr = rail.getBoundingClientRect();
      var seen = function (b) { var q = b && b.getBoundingClientRect(); return !!(b && b.offsetParent && q.width && q.right <= rr.right + 1 && q.bottom <= rr.bottom + 1); };
      var all = Array.prototype.map.call(rail.querySelectorAll('.m2-ri'), function (b) { return b.dataset.win; });
      return { order: all.join(','), row: document.querySelector('.m2').classList.contains('m2-icon-row'),
        full: seen(rail.querySelector('.m2-ri[data-win="full"]')), plug: seen(rail.querySelector('.m2-ri[data-win="plug"]')),
        gap: (function () { var s = rail.querySelector('.m2-ri[data-win="set"]'), p = rail.querySelector('.m2-ri[data-win="plug"]');
          return s && p ? Math.round(s.getBoundingClientRect().left - p.getBoundingClientRect().right) : null; })(),
        step: (function () { var a = rail.querySelector('.m2-ri[data-win="list"]'), q = rail.querySelector('.m2-ri[data-win="search"]');
          return Math.round(q.getBoundingClientRect().left - a.getBoundingClientRect().right); })() };
    });
    ok('Overlays before Settings and Full screen (' + r.order + ')', /,text,info,plug,set,full$/.test(r.order));
    ok('the row at the default width: Overlays and Full screen both shown (the row wraps, none dropped)', r.row && r.plug && r.full, JSON.stringify(r));
    ok('Settings as far from Overlays as the others are from each other, no extra gap (' + r.gap + ' px against ' + r.step + ')', Math.abs(r.gap - r.step) <= 1, JSON.stringify(r));
  };
  var wide = async function (url) {   // the panel widened (as by its separator), so the row holds every tab and the Overlays button can be clicked
    await page.evaluate(function () { localStorage.setItem('atlas-list-width:' + location.pathname, '440'); });
    await page.goto('about:blank'); await page.goto(url, { waitUntil: 'load' });
    await page.waitForSelector('#m2-rail .m2-ri[data-win="search"]', { state: 'attached', timeout: 30000 }); await page.waitForFunction(function () { return /\.svg|^blob:/.test(document.getElementById('m2-img').src || ''); }, null, { timeout: 30000 }); await settle(page, 2500);
  };
  var plugins = async function (theme) {   // the rail's the Overlays button: its place, its sign's colour, the panel it opens and closes
    var r = await page.evaluate(function () {
      var bs = Array.prototype.filter.call(document.querySelectorAll('#m2-rail .m2-ri'), function (b) { return ['leg', 'text'].indexOf(b.dataset.win) < 0; });
      var p = document.querySelector('#m2-rail .m2-ri[data-win="plug"]'), s = document.querySelector('#m2-rail .m2-ri[data-win="search"]');
      var f = p && p.querySelector('svg');
      return { order: bs.map(function (b) { return b.dataset.win; }).join(','), title: p && p.title, shown: !!(p && p.offsetParent),
        colour: p && getComputedStyle(p).color, search: s && getComputedStyle(s).color, fill: f && getComputedStyle(f).stroke,
        theme: document.documentElement.getAttribute('data-theme') || 'white' };
    });
    ok(theme + ': the Overlays button in the rail, before Settings (' + r.order + ')', /^list,search,edit,dl,ext,info,plug,set,full$/.test(r.order) && r.title === 'Overlays' && r.shown);
    ok(theme + ': its sign drawn in the neighbours\' colour (' + r.colour + ', theme ' + r.theme + ')', (theme === 'dark') === (r.theme === 'dark-flat') && r.colour === r.search && r.fill === r.colour, JSON.stringify(r));
    await page.click('#m2-rail .m2-ri[data-win="plug"]'); await settle(page, 300);
    await page.waitForSelector('#m2-info .m2-ov-head', { timeout: 30000 });
    ok(theme + ': the Overlays button opens the panel on Overlays, nothing chosen', await page.evaluate(function () {
      var b = document.querySelector('#m2-rail .m2-ri[data-win="plug"]');
      return document.querySelector('#m2-info h3').textContent === 'Overlays' && !document.querySelector('#m2-info [role="tablist"]') && b.classList.contains('m2-plug-on') && b.getAttribute('aria-pressed') === 'true';
    }));
    ok(theme + ': nothing loaded: the heading and the area to add data open, no dataset', await page.evaluate(function () {
      var d = document.querySelector('#m2-info .m2-ov-drop'), m = d && d.querySelector('.m2-ov-drop-main'), s = d && d.querySelector('.m2-ov-drop-sub');
      return m && s && m.textContent === 'Drop a file or click to choose' && s.textContent === 'Excel, CSV or TSV' &&
        parseFloat(getComputedStyle(s).fontSize) < parseFloat(getComputedStyle(m).fontSize) && !document.querySelector('#m2-info .m2-ov-set') && !document.querySelector('#m2-info .m2-ov-note');
    }));
    ok(theme + ': Overlays in Settings\' type: 12 px, its title 13 px', await page.evaluate(function () {
      var i = document.getElementById('m2-info');
      return i.classList.contains('m2-plug') && getComputedStyle(i).fontSize === '12px' && getComputedStyle(i.querySelector('h3')).fontSize === '13px';
    }));
    await page.click('#m2-rail .m2-ri[data-win="plug"]'); await settle(page, 300);
    ok(theme + ': a second click closes it', await page.evaluate(function () {
      var b = document.querySelector('#m2-rail .m2-ri[data-win="plug"]');
      return !document.querySelector('#m2-info .m2-ov-head') && !b.classList.contains('m2-plug-on');
    }));
    await page.click('#m2-rail .m2-ri[data-win="plug"]'); await settle(page, 300);
    ok(theme + ': no cross in its head (closed by its icon)', await page.evaluate(function () { var x = document.querySelector('#m2-info > .m2-info-head > .m2-info-close'); return !x || !x.offsetParent; }));
    await page.click('#m2-rail .m2-ri[data-win="plug"]'); await settle(page, 300);
    ok(theme + ': its icon closes it', await page.evaluate(function () {
      var b = document.querySelector('#m2-rail .m2-ri[data-win="plug"]');
      return !document.getElementById('m2-info').childNodes.length && !b.classList.contains('m2-plug-on') && b.getAttribute('aria-pressed') === 'false';
    }));
    if (theme === 'light') {   // editing: the Overlays button stays in the rail; pressed, it leaves editing and opens the panel (tests/rail-same-set.js)
      var eb = await page.$('#m2-rail .m2-ri[data-win="edit"]');
      if (eb && await eb.isVisible()) {
        await eb.click(); await page.waitForFunction(function () { return document.querySelector('.m2').classList.contains('m2-editing'); }, null, { timeout: 30000 }); await settle(page, 500);
        ok('editing: the Overlays button still in the rail', await page.$eval('#m2-rail .m2-ri[data-win="plug"]', function (x) { return !!x.offsetParent; }));
        await page.click('#m2-rail .m2-ri[data-win="plug"]'); await page.waitForFunction(function () { return !document.querySelector('.m2').classList.contains('m2-editing'); }, null, { timeout: 30000 });
        await page.waitForSelector('#m2-info .m2-ov-head', { timeout: 30000 }).catch(function () {});
        ok('the Overlays button while editing: view mode, the panel on Overlays', !!(await page.$('#m2-info .m2-ov-head')));
        await page.click('#m2-rail .m2-ri[data-win="plug"]'); await settle(page, 300);
      } else ok('the Edit button shown on the test map', false);
    }
  };
  var white = function (f) { return f === '#ffffff' || f === '#fff' || f === 'white' || f === 'rgb(255, 255, 255)'; };
  var black = function (f) { return f === '#000000' || f === '#000' || f === 'black' || f === 'rgb(0, 0, 0)'; };
  for (var mi = 0; mi < MAPS.length; mi++) {
    var id = MAPS[mi];
    console.log('-- ' + id);
    await page.goto(await mapAddr.url(base + '#' + id), { waitUntil: 'load' });
    await page.waitForSelector('#m2-rail .m2-ri[data-win="search"]', { state: 'attached', timeout: 30000 }); await page.waitForFunction(function () { return /\.svg|^blob:/.test(document.getElementById('m2-img').src || ''); }, null, { timeout: 30000 }); await settle(page, 2500);
    if (mi === 0) {
      ok('no icon Overlays of its own in the column', await page.$$eval('#m2-rail .m2-ri[data-win="ovl"]', function (l) { return l.length; }) === 0);
      await narrow();
      await wide(await mapAddr.url(base + '#' + id));
      await plugins('light');
    }
    if (!(await page.$('#m2-info .m2-ov-head'))) {   // a click on an element shows its record alone, then the Overlays button brings Overlays
      var at0 = await labelAt('CAV1', false);   // not CYGB, clicked below: a second click on the same element lets it go
      ok('CAV1 on the map', !!at0);
      if (at0) { await page.mouse.click(at0[0], at0[1]); await settle(page, 1200); }
      ok('a click opens the element\'s record, no tabs', await page.evaluate(function () {
        var h = document.querySelector('#m2-info h3');
        return !!h && /CAV1/.test(h.textContent) && !document.querySelector('#m2-info [role="tablist"]') && !document.querySelector('#m2-info .m2-ov-head');
      }));
      await page.click('#m2-rail .m2-ri[data-win="plug"]');
    }
    await page.waitForSelector('#m2-info .m2-ov-head', { timeout: 30000 });
    ok('the panel shows Overlays alone, no tabs', await page.evaluate(function () {
      return document.querySelector('#m2-info h3').textContent === 'Overlays' && !document.querySelector('#m2-info [role="tablist"]');
    }));
    var start = sent.length;
    if (mi === 0) {
      await page.setInputFiles('#m2-info .m2-ov-file', csv);
    } else {   // the data stays from the map before
      ok('the dataset stays loaded on the next map', await page.$$eval('#m2-info .m2-ov-set input', function (l) { return l.length; }) === 2);
    }
    await page.waitForFunction(function () { return document.querySelectorAll('#m2-info .m2-ov-set').length === 2 && /^blob:/.test(document.getElementById('m2-img').src); }, null, { timeout: 30000 });
    await settle(page, 1000);
    if (mi === 0) {   // shown on this folder (Tests, both eNOS maps): a new file starts on this map alone
      await page.click('#m2-info .m2-ov-set .m2-ov-more'); await settle(page, 300);
      await page.selectOption('#m2-info .m2-ov-set .m2-ov-shownon', 'folder'); await settle(page, 800);
      await page.click('#m2-info .m2-ov-set .m2-ov-more'); await settle(page, 600);
    }
    var one = await shownPic();
    var named = function (p, n) { return p.on.filter(function (e) { return e.label.split(/\s+/).indexOf(n) >= 0; }); };
    ['eNOS', 'NOSTRIN'].forEach(function (n) {
      var es = named(one, n);
      ok('one dataset: ' + n + ' filled on its main shape (' + es.length + ' drawn)', es.length > 0 && es.every(function (e) { return e.body.length && e.body.every(function (f) { return f && !white(f) && f !== 'none'; }); }), JSON.stringify(es[0]));
      ok('one dataset: every other shape of ' + n + ' white', es.every(function (e) { return e.others.every(white); }), JSON.stringify(es.map(function (e) { return e.others; })));
      ok('one dataset: ' + n + "'s labels black", es.every(function (e) { return e.texts.every(black); }), JSON.stringify(es.map(function (e) { return e.texts; })));
    });
    ok('elements not in the data faded', one.faded > 0, String(one.faded));
    var count = await page.$eval('#m2-info .m2-ov-set .m2-ov-n', function (x) { return x.textContent; });
    ok('the count says how many rows found an element', /^\d+ of 13$/.test(count), count);
    if (!(await page.$('#m2-info .m2-ov-set .m2-ov-count'))) { await page.click('#m2-info .m2-ov-set .m2-ov-more'); await settle(page, 300); }   // the details stay open from the map before
    if (await page.$eval('#m2-info .m2-ov-set .m2-ov-count', function (x) { return x.getAttribute('aria-expanded') !== 'true'; })) {   // stays open from the map before
      await page.click('#m2-info .m2-ov-set .m2-ov-count'); await settle(page, 300);
    }
    var lost = await page.$$eval('#m2-info .m2-ov-lost li', function (l) { return l.map(function (x) { return x.textContent; }); });
    ok('the rows that matched nothing listed with why', lost.indexOf('ZZTP53: not on this map') >= 0 && lost.indexOf('ZZMYC: not on this map') >= 0, lost.join(' | '));
    // two datasets: two bands, the rest still white
    await page.check('#m2-info .m2-ov-set input[data-set="1"]');
    await page.waitForFunction(function () { return document.querySelectorAll('#m2-info .m2-ov-set input:checked').length === 2; });
    await settle(page, 1500);
    var two = await shownPic();
    ['eNOS', 'NOSTRIN'].forEach(function (n) {
      var es = named(two, n);
      ok('two datasets: ' + n + ' in two bands', es.length > 0 && es.every(function (e) { return e.bands === 2; }), JSON.stringify(es.map(function (e) { return e.bands; })));
      ok('two datasets: every other shape of ' + n + ' white', es.every(function (e) { return e.others.every(white); }), JSON.stringify(es.map(function (e) { return e.others; })));
    });
    // a click on CYGB: its values in Data, above Annotations
    var at = await labelAt('CYGB', true);
    ok('CYGB drawn with the data', !!at);
    if (at) {
      await page.mouse.click(at[0], at[1]); await settle(page, 1200);
      var info = await page.evaluate(function () {
        var hs = Array.prototype.map.call(document.querySelectorAll('#m2-info h4'), function (x) { return x.textContent; });
        return { title: (document.querySelector('#m2-info h3') || {}).textContent, hs: hs, data: Array.prototype.map.call(document.querySelectorAll('#m2-info .m2-ov-data li'), function (x) { return x.textContent; }),
          tabs: !!document.querySelector('#m2-info [role="tablist"]') };
      });
      ok('a click on CYGB opens its record', /CYGB/.test(info.title || '') && !info.tabs, JSON.stringify(info));
      ok('its values in Data: day 3 and day 7', info.data.join(' | ') === 'day 3: 1.9, q 0.002 | day 7: 0.8, q 0.002', info.data.join(' | '));
      ok('Data above Annotations', info.hs.indexOf('Data') >= 0 && (info.hs.indexOf('Annotations') < 0 || info.hs.indexOf('Data') < info.hs.indexOf('Annotations')), info.hs.join(','));
      await page.click('#m2-rail .m2-ri[data-win="plug"]'); await settle(page, 300);
      ok('the Overlays button brings Overlays back', !!(await page.$('#m2-info .m2-ov-head')));
    }
    if (mi === MAPS.length - 1) {
      await page.uncheck('#m2-info .m2-ov-set input[data-set="0"]'); await page.uncheck('#m2-info .m2-ov-set input[data-set="1"]'); await settle(page, 1500);
      var none = await shownPic();
      ok('every dataset unticked: the map as it was', none.on.length === 0 && none.faded === 0);
    } else {
      await page.uncheck('#m2-info .m2-ov-set input[data-set="1"]'); await settle(page, 600);
    }
    var leak = sent.slice(start).filter(function (s) { return /ZZTP53|ZZMYC|day%203|day 3/.test(s); });
    ok('no request carries the data (' + (sent.length - start) + ' requests)', !leak.length, leak.slice(0, 2).join(' | '));
  }
  // a second file added: kept beside the first (it replaced it before); both kept in this browser over a reload, the
  // ticked one drawn on the map again; each removed by its x
  console.log('-- kept');
  var csv2 = path.join(require('os').tmpdir(), 'enos-study-b.csv');
  fs.writeFileSync(csv2, 'name,week 2\nCAV1,0.8\neNOS,-1.1\nCYGB,0.4\n');
  await page.setInputFiles('#m2-info .m2-ov-file', csv2);
  await page.waitForFunction(function () { return document.querySelectorAll('#m2-info .m2-ov-set').length === 3; }, null, { timeout: 30000 }).catch(function () {});
  var names = function () { return page.$$eval('#m2-info .m2-ov-set', function (l) { return l.map(function (x) { return x.dataset.file; }).filter(function (v, i, a) { return a.indexOf(v) === i; }); }); };
  var rm = async function () {   // the first file's Remove, in its line's details
    if (!(await page.$('#m2-info .m2-ov-remove'))) { await page.click('#m2-info .m2-ov-more'); await settle(page, 300); }
    await page.click('#m2-info .m2-ov-remove');
  };
  ok('a second file kept beside the first', (await names()).join(',') === 'enos-study.csv,enos-study-b.csv', (await names()).join(','));
  ok('its first dataset ticked, the first file\'s left as they were', await page.$$eval('#m2-info .m2-ov-set input:checked', function (l) { return l.map(function (x) { return x.dataset.file + ':' + x.dataset.set; }).join(','); }) === 'enos-study-b.csv:0');
  var opened = function () { return page.$$eval('#m2-info .m2-ov-set', function (l) { return l.filter(function (x) { return x.querySelector('.m2-ov-details'); }).map(function (x) { return x.dataset.file + ':' + x.dataset.set; }).join(','); }); };
  var opener = async function (file) { if (!(await page.$('#m2-info .m2-ov-set[data-file="' + file + '"][data-set="0"] .m2-ov-details'))) { await page.click('#m2-info .m2-ov-set[data-file="' + file + '"][data-set="0"] .m2-ov-more'); await settle(page, 300); } };
  await opener('enos-study.csv'); await opener('enos-study-b.csv');
  ok('two cards open at once: opening one leaves the other open', (await opened()) === 'enos-study.csv:0,enos-study-b.csv:0', await opened());
  ok('a card compact: its (i) closed, the file and the type behind it', await page.evaluate(function () {
    var d = document.querySelector('#m2-info .m2-ov-set[data-file="enos-study-b.csv"] .m2-ov-details');
    return !!d.querySelector('.m2-ov-swatches') && !!d.querySelector('.m2-ov-count') && !!d.querySelector('.m2-ov-remove') && !d.querySelector('.m2-ov-from') && !d.querySelector('.m2-ov-auto') &&
      d.querySelector('.m2-ov-cardinfo.m2-ui-sign').getAttribute('aria-expanded') === 'false';
  }));
  await page.click('#m2-info .m2-ov-set[data-file="enos-study-b.csv"] .m2-ov-cardinfo'); await settle(page, 300);
  ok('its (i) opened: the file, its rows and the type shown', await page.evaluate(function () {
    var d = document.querySelector('#m2-info .m2-ov-set[data-file="enos-study-b.csv"] .m2-ov-details');
    return !!d.querySelector('.m2-ov-info .m2-ov-from') && /, \d+ rows/.test(d.querySelector(".m2-ov-from").textContent) && !!d.querySelector('.m2-ov-info .m2-ov-auto') && d.querySelector('.m2-ov-cardinfo').getAttribute('aria-expanded') === 'true';
  }));
  await page.click('#m2-info .m2-ov-set[data-file="enos-study-b.csv"] .m2-ov-cardinfo'); await settle(page, 300);
  await settle(page, 800);
  await page.goto('about:blank');
  await page.goto(await mapAddr.url(base + '#' + MAPS[MAPS.length - 1]), { waitUntil: 'load' });   // the map the second file was added on (shown on that map alone)
  await page.waitForSelector('#m2-rail .m2-ri[data-win="search"]', { state: 'attached', timeout: 30000 });
  await page.waitForFunction(function () { return /^blob:/.test(document.getElementById('m2-img').src || ''); }, null, { timeout: 30000 }).catch(function () {});
  await settle(page, 1500);
  var kept = await shownPic();
  ok('after a reload: the map drawn with the ticked dataset at once', kept.on.length > 0 && kept.on.every(function (e) { return e.bands === 0 || e.bands === 1; }), JSON.stringify({ on: kept.on.length, faded: kept.faded }));
  await page.waitForSelector('#m2-info .m2-ov-set', { timeout: 30000 }).catch(function () {});   // the panel shown again, as it was before the reload
  ok('after a reload: both files still listed', (await names()).join(',') === 'enos-study.csv,enos-study-b.csv', (await names()).join(','));
  ok('after a reload: the ticks as they were left', await page.$$eval('#m2-info .m2-ov-set input:checked', function (l) { return l.map(function (x) { return x.dataset.file + ':' + x.dataset.set; }).join(','); }) === 'enos-study-b.csv:0');
  ok('after a reload: both cards still open', (await opened()) === 'enos-study.csv:0,enos-study-b.csv:0', await opened());
  await rm(); await settle(page, 600);
  ok('the x removes its file alone', (await names()).join(',') === 'enos-study-b.csv', (await names()).join(','));
  await rm(); await settle(page, 1500);
  ok('every file removed: the area to add data open, no dataset, the map as it was', !!(await page.$('#m2-info .m2-ov-drop')) && !(await page.$('#m2-info .m2-ov-set')) && (await shownPic()).on.length === 0);
  await page.click('#m2-rail .m2-ri[data-win="plug"]'); await settle(page, 300);
  await page.evaluate(function () { localStorage.setItem('atlas-theme', 'dark-flat'); });
  await page.goto('about:blank');   // the same address with its hash: a new load, not a move inside the page
  await page.goto(await mapAddr.url(base + '#' + MAPS[0]), { waitUntil: 'load' });
  await page.waitForSelector('#m2-rail .m2-ri[data-win="search"]', { state: 'attached', timeout: 30000 }); await settle(page, 2500);
  ok('nothing kept once every file is removed', await page.evaluate(function () { return !localStorage.getItem('atlas-overlays:' + location.pathname); }));
  await plugins('dark');
  await page.evaluate(function () { localStorage.removeItem('atlas-theme'); });
  if (local) ok('every change of the page applied', missed === 0, missed + ' hunks not found');
  ok('no page errors', !errs.length, errs.slice(0, 2).join(' | '));
  console.log(bad ? bad + ' WRONG' : 'all ok');
  await b.close(); process.exit(bad ? 1 : 0);
})();
