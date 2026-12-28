// Overlays, how a shape is filled (book #/viewer/overlays-14), on the asthma mast cell map of the test set in its three
// formats (CellDesigner, GraphML, SBGN-ML), with two datasets ticked:
//   1. a multimer's front shape is opaque: FCER1G (PFKFB2 on the SBGN-ML glycolysis map), in the second dataset only, drawn as copies stacked, has its front
//      shape in two bands, the first with no value; read as pixels in the picture shown (its texts and the front copy's
//      state variables taken out), every pixel inside the front shape is the band's colour or white, so no outline or
//      band of a copy behind shows through it;
//   2. a named kind of the role white (CellDesigner's Unknown and Phenotype, SBGN's unspecified entity and phenotype,
//      on the asthma map in its three formats): while not measured, one with a colour of its own (an Unknown) is filled
//      #F2F2F2, opaque, its border and label in the faded grey; a white bordered one (a phenotype) is drawn as a faded
//      element (no fill, grey border and label); a white fill-only one (a text label drawn as an Unknown) and a process,
//      a gate or a source and sink are left as drawn; with Overlays off each has its own look back.
//   node tests/overlay-fill.js [base] [--local]
//   --local: the working tree's overlay/ routed in
var mapAddr = require('./lib/map-id.js');
var settle = require('./lib/settle.js');
var { chromium } = require('playwright'), fs = require('fs'), path = require('path');
var args = process.argv.slice(2), local = args.indexOf('--local') >= 0, here = path.join(__dirname, '..');
var base = args.filter(function (a) { return a[0] !== '-'; })[0] || 'https://viewer-source.github.io/';
var MAPS = ['test-asthmamap-mast-cell-celldesigner', 'test-asthmamap-mast-cell-graphml', 'test-glycolysis-sbgn', 'test-asthmamap-mast-cell-sbgn'];
var MULTI = { 'test-asthmamap-mast-cell-celldesigner': 'FCER1G', 'test-asthmamap-mast-cell-graphml': 'FCER1G', 'test-glycolysis-sbgn': 'PFKFB2' };   // a multimer in the second dataset only
var DATA = 'name,first,second\nFCER1G,,0.8\nPFKFB2,,0.8\nLYN,-0.6,0.5\nSYK,0.7,-0.4\nhexokinase,0.5,0.6\n';
var GREY = '#f2f2f2', FADED = '#a6a6a6';
(async function () {
  var b = await chromium.launch(), page = await (await b.newContext({ viewport: { width: 1500, height: 950 } })).newPage(), errs = [], bad = 0;
  var ok = function (what, v, more) { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + what + (more && !v ? '  ' + more : '')); };
  page.on('pageerror', function (e) { errs.push(e.message); });
  if (local) {
    await page.route(/\/overlay\/[a-z]+\.js/, function (r) {
      var f = path.join(here, 'overlay', new URL(r.request().url()).pathname.split('/').pop());
      r.fulfill({ contentType: 'application/javascript', body: fs.readFileSync(f, 'utf8') });
    });
  }
  var csv = path.join(require('os').tmpdir(), 'overlay-fill.csv');
  fs.writeFileSync(csv, DATA);
  var open = async function (id) {
    await page.goto('about:blank');
    await page.goto(await mapAddr.url(base + '#' + id), { waitUntil: 'load' });
    await page.waitForSelector('#m2-rail .m2-ri[data-win="search"]', { state: 'attached', timeout: 30000 });
    await page.waitForFunction(function () { return /\.svg|^blob:/.test(document.getElementById('m2-img').src || ''); }, null, { timeout: 30000 });
    await settle(page, 2500);
  };
  // the picture shown, read in the page: the elements of the not-faded kinds and the multimer's front shape, as pixels
  var read = function (name) {
    return page.evaluate(function (name) {
      var img = document.getElementById('m2-img');
      return fetch(img.src).then(function (r) { return r.text(); }).then(function (t) {
        var box = document.createElement('div'); box.style.cssText = 'position:absolute;left:-100000px;top:0;visibility:hidden'; document.body.appendChild(box);
        var svg = document.importNode(new DOMParser().parseFromString(t, 'image/svg+xml').documentElement, true); box.appendChild(svg);
        var own = function (g, s) { return Array.prototype.filter.call(g.querySelectorAll(s), function (x) { return x.closest('g[data-n]') === g && !x.closest('clipPath'); }); };
        var col = function (x, k) {
          var v = (x.style[k] || x.getAttribute(k) || '').toLowerCase().replace(/\s/g, ''), m = /^rgb\((\d+),(\d+),(\d+)\)$/.exec(v);
          if (m) v = '#' + [m[1], m[2], m[3]].map(function (c) { return ('0' + Number(c).toString(16)).slice(-2); }).join('');
          return v === 'white' || v === '#fff' ? '#ffffff' : v === '#000' || v === 'black' ? '#000000' : v;
        };
        var role = function (x) { var m = /(?:^| )c-([A-Za-z]+)/.exec(x.getAttribute('class') || ''); return m ? m[1].toLowerCase() : ''; };
        var KINDS = { protein: 1, hlprotein: 1, complex: 1, metabolite: 1, gene: 1, compartment: 1 };
        var out = { others: [], front: null, on: !!svg.querySelector('g[data-ov]') };
        Array.prototype.forEach.call(svg.querySelectorAll('g[data-n]'), function (g) {   // the kinds no data role names
          var cs = own(g, '[class^="c-"], [class*=" c-"]');
          if (!cs.length || KINDS[role(cs[0])]) return;
          var shapes = own(g, 'path,rect,ellipse,circle,polygon,polyline'), texts = own(g, 'text');
          var label = texts.map(function (x) { return x.textContent.trim(); }).join(' ').trim();
          out.others.push({ label: label, ov: g.getAttribute('data-ov'), fills: shapes.map(function (x) { return col(x, 'fill'); }),
            strokes: shapes.map(function (x) { return col(x, 'stroke'); }), texts: texts.map(function (x) { return col(x, 'fill'); }),
            opacity: shapes.map(function (x) { return x.style.fillOpacity || x.getAttribute('fill-opacity') || '1'; }) });
        });
        var gs = Array.prototype.filter.call(svg.querySelectorAll('g[data-ov="on"]'), function (g) { return own(g, 'text').some(function (x) { return x.textContent.trim() === name; }) && own(g, '[data-ov-body]').length > 1; });
        if (!gs.length) { box.remove(); return out; }
        var g = gs[0], bodies = own(g, '[data-ov-body]'), front = bodies[bodies.length - 1];
        var rb = function (x) { var bb = x.getBBox(), m = x.getCTM(), s = svg.getCTM(), k = m.a / s.a; return [(m.e - s.e) / s.a + bb.x * k, (m.f - s.f) / s.d + bb.y * k, bb.width * k, bb.height * k]; };
        var fb = rb(front), cover = [];   // the front copy's own marks on top of the body (state variables, units): not the body's pixels
        var after = false;
        own(g, 'path,rect,ellipse,circle,polygon,polyline').forEach(function (x) {
          if (x === front) { after = true; return; }
          if (after && !x.hasAttribute('data-ov-band') && !x.closest('[clip-path]')) { var q = rb(x); if (q[2] < fb[2] * 0.9 || q[3] < fb[3] * 0.9) cover.push(q); }
        });
        var bands = own(g, '[data-ov-band]').filter(function (x) { return x.closest('[clip-path]').nextSibling && x.closest('[clip-path]').previousSibling === front; }).map(function (x) { return x.getAttribute('fill').toLowerCase(); });
        Array.prototype.forEach.call(svg.querySelectorAll('text'), function (x) { x.remove(); });
        var vb = svg.viewBox.baseVal, S = 4, pad = 2, X0 = fb[0] - pad, Y0 = fb[1] - pad, W = fb[2] + 2 * pad, H = fb[3] + 2 * pad;
        svg.setAttribute('viewBox', [vb.x + X0, vb.y + Y0, W, H].join(' ')); svg.setAttribute('width', W * S); svg.setAttribute('height', H * S);
        var src = new XMLSerializer().serializeToString(svg); box.remove();
        return new Promise(function (res) {
          var im = new Image();
          im.onload = function () {
            var c = document.createElement('canvas'); c.width = W * S; c.height = H * S;
            var x2 = c.getContext('2d'); x2.fillStyle = '#ff00ff'; x2.fillRect(0, 0, c.width, c.height); x2.drawImage(im, 0, 0);
            var d = x2.getImageData(0, 0, c.width, c.height).data, hex = function (i) { return '#' + [d[i], d[i + 1], d[i + 2]].map(function (v) { return ('0' + v.toString(16)).slice(-2); }).join(''); };
            var want = bands.map(function (f) { return f === 'none' ? '#ffffff' : f; }).concat(['#ffffff']), near = function (h, w) {
              return Math.abs(parseInt(h.slice(1, 3), 16) - parseInt(w.slice(1, 3), 16)) + Math.abs(parseInt(h.slice(3, 5), 16) - parseInt(w.slice(3, 5), 16)) + Math.abs(parseInt(h.slice(5, 7), 16) - parseInt(w.slice(5, 7), 16)) <= 12; };
            var n = 0, wrong = 0, seen = {}, inset = 2.5, r = 6;   // inside the outline by 2.5 units, the rounded corners left out
            for (var py = 0; py < c.height; py++) for (var px = 0; px < c.width; px++) {
              var ux = X0 + px / S, uy = Y0 + py / S;
              if (ux < fb[0] + inset || ux > fb[0] + fb[2] - inset || uy < fb[1] + inset || uy > fb[1] + fb[3] - inset) continue;
              var cx = Math.min(ux - fb[0], fb[0] + fb[2] - ux), cy = Math.min(uy - fb[1], fb[1] + fb[3] - uy);
              if (cx < r && cy < r) continue;
              if (cover.some(function (q) { return ux > q[0] - 2 && ux < q[0] + q[2] + 2 && uy > q[1] - 2 && uy < q[1] + q[3] + 2; })) continue;
              var bx = Math.floor((ux - fb[0]) / (fb[2] / bands.length));   // the band this pixel is in, and the pixel's colour there
              if (Math.abs((ux - fb[0]) - Math.round((ux - fb[0]) / (fb[2] / bands.length)) * (fb[2] / bands.length)) < 1) continue;   // the seam between bands
              n++;
              var h = hex((py * c.width + px) * 4), w2 = [want[Math.min(bx, bands.length - 1)]];
              if (!w2.some(function (w) { return near(h, w); })) { wrong++; seen[h] = (seen[h] || 0) + 1; }
            }
            res(Object.assign(out, { front: { bands: bands, n: n, wrong: wrong, seen: Object.keys(seen).sort(function (a, b2) { return seen[b2] - seen[a]; }).slice(0, 5).map(function (k) { return k + ' x' + seen[k]; }) } }));
          };
          im.onerror = function () { res(Object.assign(out, { front: { error: 'not drawn' } })); };
          im.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(src);
        });
      });
    }, name);
  };
  var plain = {};
  for (var mi = 0; mi < MAPS.length; mi++) {   // first each map with no data: its own look
    await open(MAPS[mi]);
    if (mi === 0) { await page.evaluate(function () { localStorage.setItem('atlas-list-width:' + location.pathname, '440'); }); await open(MAPS[mi]); }
    var off = await read('FCER1G');
    ok(MAPS[mi] + ', no data: the map as drawn, no element marked', !off.on);
    plain[MAPS[mi]] = off.others;
  }
  for (mi = 0; mi < MAPS.length; mi++) {
    var id = MAPS[mi];
    console.log('-- ' + id);
    await open(id);
    if (!(await page.$('#m2-info .m2-ov-head'))) await page.click('#m2-rail .m2-ri[data-win="plug"]');
    await page.waitForSelector('#m2-info .m2-ov-head', { timeout: 30000 });
    if (mi === 0) await page.setInputFiles('#m2-info .m2-ov-file', csv);
    await page.waitForFunction(function () { return document.querySelectorAll('#m2-info .m2-ov-set').length === 2; }, null, { timeout: 30000 });
    if (mi === 0) {   // shown on this folder (Tests, every map here): a new file starts on this map alone
      await page.click('#m2-info .m2-ov-set .m2-ov-more'); await page.waitForTimeout(300);
      await page.selectOption('#m2-info .m2-ov-set .m2-ov-shownon', 'folder'); await page.waitForTimeout(800);
      await page.click('#m2-info .m2-ov-set .m2-ov-more'); await page.waitForTimeout(400);
    }
    if (await page.$eval('#m2-info .m2-ov-set input[data-set="1"]', function (x) { return !x.checked; })) await page.check('#m2-info .m2-ov-set input[data-set="1"]');
    if (await page.$eval('#m2-info .m2-ov-set input[data-set="0"]', function (x) { return !x.checked; })) await page.check('#m2-info .m2-ov-set input[data-set="0"]');
    await page.waitForFunction(function () { return document.querySelectorAll('#m2-info .m2-ov-set input:checked').length === 2 && /^blob:/.test(document.getElementById('m2-img').src); }, null, { timeout: 30000 });
    await settle(page, 1500);
    if (mi === 0) {   // the legend under the panel's (i): closed by default, open the colours with their end numbers, the bands named, the faded key
      var foot = async function () { return page.evaluate(function () {
        var st = document.querySelector('#m2-info .m2-ov-keywin'), k = document.querySelector('#m2-info .m2-ov-key'), ft = document.querySelector('#m2-info .m2-ov-foot');
        var w = st && st.getBoundingClientRect(), l = document.querySelector('#m2-info .m2-ov-list'), lr = l && l.getBoundingClientRect();
        return { key: !!k, open: k ? k.getAttribute('aria-expanded') : null, shown: !!(st && st.offsetParent), over: !!(w && lr && w.top < lr.bottom && w.bottom > lr.top && getComputedStyle(st).position === 'absolute'),
          bars: st ? st.querySelectorAll('.m2-ov-swatches, .m2-ov-ends').length : 0, foot: ft ? ft.textContent : '', x: !!(st && st.querySelector('.m2-ov-keyx')),
          bands: st ? (st.querySelector('.m2-ov-bands') || {}).textContent || '' : '', faded: st ? (st.querySelector('.m2-ov-faded') || {}).textContent || '' : '', method: st ? st.querySelectorAll('.m2-ov-methodline').length : 0, boxes: st ? st.querySelectorAll('.m2-ov-faded span, .m2-ov-faded input').length : -1 };
      }); };
      var f0 = await foot();
      ok('the legend behind an (i) at the heading, closed by default; the faded line always at the panel\'s foot', f0.key && f0.open === 'false' && !f0.shown && f0.foot === 'Faded: not in any ticked dataset.', JSON.stringify(f0));
      await page.click('#m2-info .m2-ov-key'); await settle(page, 400);
      var f1 = await foot();
      ok('(i) open: a small window over the panel, words only, no colour bars, its \u00d7', f1.open === 'true' && f1.shown && f1.over && f1.bars === 0 && f1.x, JSON.stringify(f1));
      ok('(i) open: the bands\' order, two datasets ticked (' + f1.bands + ')', /^Each element's bands, left to right: .+, .+\.$/.test(f1.bands));
      ok('(i) open: the faded key and the method line', f1.faded === 'Faded: not in any ticked dataset.' && f1.boxes === 0 && f1.method >= 1, JSON.stringify(f1));
      await page.click('#m2-info .m2-ov-keyx'); await settle(page, 400);
      ok('its \u00d7 closes it', !(await foot()).shown);
      await page.click('#m2-info .m2-ov-key'); await settle(page, 400);
      await page.click('#m2-info .m2-ov-key'); await settle(page, 400);
      var f2 = await foot();
      ok('(i) again: the legend closed', f2.open === 'false' && !f2.shown, JSON.stringify(f2));
      for (var k = 0; k < 2; k++) {
        await page.click('#m2-info .m2-ov-set:nth-of-type(' + (k + 1) + ') .m2-ov-more').catch(function () {});
        await page.evaluate(function (k) { var b = document.querySelectorAll('#m2-info .m2-ov-set .m2-ov-more')[k]; if (b && !document.querySelectorAll('#m2-info .m2-ov-set')[k].querySelector('.m2-ov-details')) b.click(); }, k);
        await settle(page, 400);
        var card = await page.evaluate(function (k) {
          var d = document.querySelectorAll('#m2-info .m2-ov-set')[k].querySelector('.m2-ov-details');
          return d ? { sw: d.querySelectorAll('.m2-ov-swatches span').length, dist: d.querySelectorAll('.m2-ov-dist span').length, ends: Array.prototype.map.call(d.querySelectorAll('.m2-ov-ends span'), function (x) { return x.textContent; }) } : null;
        }, k);
        ok('dataset ' + (k + 1) + '\'s card: its colours with the distribution and end numbers (' + (card && card.ends.join(' ')) + ')', card && card.sw > 0 && card.dist === card.sw && card.ends.length === 3 && card.ends[0] && card.ends[2], JSON.stringify(card));
      }
    }
    var mm = MULTI[id], r = await read(mm || '');
    if (process.env.DUMP) console.log(JSON.stringify(r, null, 1));
    var f = r.front;
    if (!mm) {}
    else if (!f) ok(mm + ' drawn as a multimer with the data', false);
    else {
      ok(mm + '\'s front shape in two bands, the first with no value: ' + (f.bands || []).join(', '), f.bands && f.bands.length === 2, JSON.stringify(f));
      ok('a band with no value is white, never empty', f.bands && f.bands.indexOf('none') < 0, JSON.stringify(f.bands));
      ok('every pixel inside the front shape its band\'s colour or white (' + f.n + ' read)', f.n > 200 && f.wrong === 0, f.wrong + ' other: ' + (f.seen || []).join(', '));
    }
    // the kinds Overlays did not fade, while not measured
    var was = plain[id], now = r.others;
    var GATE = /^(and|or|not|&|\||!|\\+|\/+|\?)$/i, named = function (p) { return p && p.label && !GATE.test(p.label); };
    var coloured = function (p) { return p.fills.some(function (x) { return x && x !== 'none' && x !== '#ffffff'; }); };
    var bordered = function (p) { return p.strokes.some(function (s) { return s && s !== 'none'; }); };
    var unk = now.filter(function (e, i) { var p = was[i]; return named(p) && coloured(p); });
    var lbl = now.filter(function (e, i) { var p = was[i]; return named(p) && !coloured(p) && !bordered(p); });
    var bord = now.filter(function (e, i) { var p = was[i]; return named(p) && !coloured(p) && bordered(p); });
    var rest = now.filter(function (e, i) { return !named(was[i]); });   // processes, gates, sources and sinks
    console.log('      (' + now.length + ' of these kinds: ' + unk.length + ' with a colour, ' + lbl.length + ' white fill-only, ' + bord.length + ' white bordered, ' + rest.length + ' with no name)');
    if (unk.length) {
      ok('a quiet kind with a colour (Unknown) filled ' + GREY + ', opaque, its border grey: ' + unk.map(function (e) { return e.label; }).join(', '), unk.every(function (e) { return e.ov === 'faded' && e.fills.filter(function (x) { return x && x !== 'none'; }).every(function (x) { return x === GREY; }) && e.opacity.every(function (o) { return o === '1'; }) && e.strokes.every(function (s) { return !s || s === 'none' || s === FADED; }); }), JSON.stringify(unk.slice(0, 2)));
      ok('its label in the faded grey', unk.every(function (e) { return e.texts.every(function (x) { return x === FADED; }); }), JSON.stringify(unk.map(function (e) { return e.texts; })));
    }
    if (lbl.length) ok('a white fill-only one (a text label) left as drawn', lbl.every(function (e) { return !e.ov; }), JSON.stringify(lbl.slice(0, 2)));
    if (bord.length) ok('a white bordered kind (phenotype) faded: filled white and opaque (no back copy seen through it), grey border and label: ' + bord.map(function (e) { return e.label; }).join(', '), bord.every(function (e) {
      return e.ov === 'faded' && e.fills.every(function (x) { return !x || x === 'none' || x === '#ffffff'; }) && e.fills.some(function (x) { return x === '#ffffff'; }) && e.opacity.every(function (o) { return o === '1'; }) && e.strokes.every(function (s) { return !s || s === 'none' || s === FADED; }) && e.texts.every(function (x) { return x === FADED; });
    }), JSON.stringify(bord.filter(function (e) { return e.ov !== 'faded' || e.fills.some(function (x) { return x && x !== 'none' && x !== '#ffffff'; }); }).slice(0, 2)));
    if (rest.length) ok('a process, a gate or a source and sink left as drawn (' + rest.length + ')', rest.every(function (e, k) { return !e.ov; }));
    if (/asthmamap/.test(id)) ok('the map has an Unknown with a colour to read', unk.length > 0);
    if (mi === MAPS.length - 1) {   // Overlays off: each kind with its own look again
      await page.uncheck('#m2-info .m2-ov-set input[data-set="0"]'); await page.uncheck('#m2-info .m2-ov-set input[data-set="1"]');
      await page.waitForFunction(function () { return !/^blob:/.test(document.getElementById('m2-img').src); }, null, { timeout: 30000 }).catch(function () {}); await settle(page, 1500);
      var back = await read('');
      var fl = function (l) { return JSON.stringify(l.map(function (e) { return e.fills; })); };
      ok('every dataset unticked: these kinds with their own fills again', !back.on && fl(back.others) === fl(was), JSON.stringify({ on: back.on, n: back.others.length, was: was.length }));
      await page.click('#m2-info .m2-ov-set .m2-ov-more'); await settle(page, 300); await page.click('#m2-info .m2-ov-remove'); await settle(page, 600);   // a dataset's own chevron: a group's comes first
    }
  }
  ok('no page errors', !errs.length, errs.slice(0, 2).join(' | '));
  console.log(bad ? bad + ' WRONG' : 'all ok');
  await b.close(); process.exit(bad ? 1 : 0);
})();
