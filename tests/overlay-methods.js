// Overlays, the compact panel (notes/overlays-compact-panel.md, book #/viewer/overlays-13): with no data the area to add
// a file open at once (the upload arrow, one line, the formats; pasting quiet: no link, a paste event on the area adds the cells), Esc and its × close it, + opens it;
// one line per dataset with its name (the file's when the column is value) and its count, the scale said by the menu alone; a file between
// -1 and 1 drawn as given; two ticked on one scale, fitted to the larger; the one menu Scale of the view (As given,
// Fit to the largest value, Log scale, book #/viewer/overlays-scale-3) redraws the map and its method line, kept over a
// reload with the open details. Played on the demo's eNOS CellDesigner map with two stand-in files.
//   node tests/overlay-methods.js [base] [--local] [--data=<the data clone>]
//   --local: the working tree's atlas-app.html (its changes since origin/main, or REV) and overlay/ routed in
var mapAddr = require('./lib/map-id.js');
var settle = require('./lib/settle.js');
var { chromium } = require('playwright'), fs = require('fs'), path = require('path'), cp = require('child_process');
var args = process.argv.slice(2), local = args.indexOf('--local') >= 0, here = path.join(__dirname, '..');
var base = args.filter(function (a) { return a[0] !== '-'; })[0] || 'https://viewer-source.github.io/';
var DATA = 'name,day 3\nCAV1,-1.6\neNOS,1.4\nNOSTRIN,-0.7\nCYGB,1.9\nDDAH1,-2.2\n';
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
  var b = await chromium.launch(), page = await (await b.newContext({ viewport: { width: 1500, height: 950 } })).newPage(), errs = [], bad = 0, missed = 0;
  var ok = function (what, v, more) { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + what + (more && !v ? '  ' + more : '')); };
  page.on('pageerror', function (e) { errs.push(e.message); });
  if (local) {
    var hunks = viewerHunks();
    await page.route(function (u) { return u.href.split('#')[0].split('?')[0] === base.split('#')[0]; }, async function (r) {
      var res = await r.fetch(), t = await res.text();
      hunks.forEach(function (h) { if (t.indexOf(h[0]) >= 0) t = t.replace(h[0], function () { return h[1]; }); else missed++; });
      r.fulfill({ response: res, body: t, headers: Object.assign({}, res.headers(), { 'content-type': 'text/html; charset=utf-8' }) });
    });
    await page.route(/\/overlay\/[a-z]+\.js/, function (r) {
      r.fulfill({ contentType: 'application/javascript', body: fs.readFileSync(path.join(here, 'overlay', new URL(r.request().url()).pathname.split('/').pop()), 'utf8') });
    });
  }
  var tmp = require('os').tmpdir(), narrow = path.join(tmp, 'narrow-set.csv'), wide = path.join(tmp, 'wide-set.csv');
  fs.writeFileSync(narrow, 'name,value\nCAV1,-0.8\neNOS,0.6\nNOSTRIN,-0.3\nCYGB,0.9\nDDAH1,-1\n');
  fs.writeFileSync(wide, 'name,day 3\nCAV1,-1.6\neNOS,1.4\nNOSTRIN,-0.7\nCYGB,1.9\nDDAH1,-2.2\n');
  var pic = function () { return page.evaluate(function () { var i = document.getElementById('m2-img'); return fetch(i.src).then(function (r) { return r.text(); }); }); };
  var lines = function () {
    return page.$$eval('#m2-info .m2-ov-set', function (l) { return l.map(function (x) {
      var q = function (s) { var e = x.querySelector(s); return e ? e.textContent : null; };
      return { file: x.dataset.file, title: q('.m2-ov-title'), method: q('.m2-ov-method'), n: q('.m2-ov-n'), open: !!x.querySelector('.m2-ov-details'),
        colours: null };
    }); });
  };
  var stem = 'test-enos-celldesigner';
  var load = async function () {
    await page.goto('about:blank'); await page.goto(await mapAddr.url(base + '#' + stem), { waitUntil: 'load' });
    await page.waitForFunction(function () { var i = document.getElementById('m2-img'); return i && /\.svg|^blob:/.test(i.src || ''); }, null, { timeout: 30000 });
    await settle(page, 2000);
    if (!(await page.$('#m2-info .m2-ov-head'))) await page.click('#m2-rail .m2-ri[data-win="plug"]');
    await page.waitForSelector('#m2-info .m2-ov-head', { timeout: 30000 }); await settle(page, 800);
  };
  await page.goto(base, { waitUntil: 'load' });
  await page.evaluate(function () { localStorage.setItem('atlas-list-width:' + location.pathname, '440'); localStorage.removeItem('atlas-overlays:' + location.pathname); });
  await load();
  console.log('-- no data yet: the area open at once');
  var st = await page.evaluate(function () {
    var d = document.querySelector('#m2-info .m2-ov-drop'), p = document.querySelector('#m2-info .m2-ov-add');
    return { drop: !!d, pick: !!(d && d.querySelector('.m2-ov-pick svg')), main: d && d.querySelector('.m2-ov-drop-main').textContent,
      sub: d && d.querySelector('.m2-ov-drop-sub').textContent, paste: /paste cells/i.test(document.querySelector('#m2-info').textContent), editable: d && d.isContentEditable, plus: p && p.getAttribute('aria-expanded'),
      h: (document.querySelector('#m2-info .m2-ov-head h4') || {}).textContent, size: d ? [d.offsetWidth, d.offsetHeight] : null };
  });
  ok('no heading Datasets, the + alone (' + st.h + ')', st.h === undefined && st.plus === 'true');
  ok('the area: the upload arrow, one line, the formats, no Paste cells text', st.drop && st.pick && st.main === 'Drop a file or click to choose' && st.sub === 'Excel, CSV or TSV' && !st.paste && st.editable, JSON.stringify(st));
  var chooser = page.waitForEvent('filechooser', { timeout: 5000 }).then(function () { return true; }, function () { return false; });
  await page.click('#m2-info .m2-ov-drop-sub');
  ok('a click on the area away from the arrow opens the file picker', await chooser);
  await page.evaluate(function () { var d = document.querySelector('#m2-info .m2-ov-drop'); var dt = new DataTransfer(); dt.setData('text/plain', 'name\tvalue\nNOS3\t0.5\nCAV1\t-0.4\n'); d.dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true })); });
  await settle(page, 1500);
  ok('cells pasted on the area added as a dataset', await page.evaluate(function () { return Array.prototype.some.call(document.querySelectorAll('#m2-info .m2-ov-set'), function (x) { return x.dataset.file === 'pasted cells'; }); }));
  ok('no text left in the area or the panel from the paste', await page.evaluate(function () { return !/NOS3\s/.test((document.querySelector('#m2-info .m2-ov-drop') || {}).textContent || ''); }));
  if (!(await page.$('#m2-info .m2-ov-remove'))) await page.click('#m2-info .m2-ov-more'); await settle(page, 300); await page.click('#m2-info .m2-ov-remove'); await settle(page, 800);
  ok('the area at least 100 by 100 px (' + st.size + ')', st.size && st.size[0] >= 100 && st.size[1] >= 100);
  await page.keyboard.press('Escape'); await settle(page, 300);
  ok('Esc closes it', !(await page.$('#m2-info .m2-ov-drop')));
  await page.click('#m2-info .m2-ov-add'); await settle(page, 300);
  ok('+ opens it again', !!(await page.$('#m2-info .m2-ov-drop')));
  var looks = async function () { await page.mouse.move(5, 5); await settle(page, 200); return page.$eval('#m2-info .m2-ov-add', function (b) { var c = getComputedStyle(b); return { color: c.color, bg: c.backgroundColor, sign: b.classList.contains('m2-ui-sign') }; }); };
  var lo = await looks(); await page.keyboard.press('Escape'); await settle(page, 300); var lc = await looks();
  var blue = function (c) { var m = c.match(/\d+/g).map(Number); return m[2] > m[0] + 40; };
  ok('the + grey open and closed (the recipe\'s pressed grey when open), the pressed square when open, never blue (' + JSON.stringify([lo, lc]) + ')', lo.sign && !blue(lo.color) && !blue(lc.color) && lo.bg !== lc.bg && /rgba\(0, 0, 0, 0\)|transparent/.test(lc.bg));
  await page.click('#m2-info .m2-ov-add'); await settle(page, 300);
  console.log('-- a file between -1 and 1, then a wider one');
  await page.setInputFiles('#m2-info .m2-ov-file', narrow);
  await page.waitForSelector('#m2-info .m2-ov-set', { timeout: 30000 }); await settle(page, 1500);
  ok('a file read: the area closed', !(await page.$('#m2-info .m2-ov-drop')));
  var L = await lines();
  ok('one line, named by its file as its column is value (' + L[0].title + ')', L.length === 1 && L[0].title === 'narrow-set.csv');
  ok('no method line under the name, the menu says the scale (' + L[0].method + ')', L[0].method === null && (await page.$eval('#m2-info .m2-ov-scale', function (x) { return x.value; })) === 'as given');
  ok('its count on this map (' + L[0].n + ')', /^\d+ of 5$/.test(L[0].n || ''));
  var p1 = await pic();
  await page.click('#m2-info .m2-ov-add'); await settle(page, 200);
  await page.setInputFiles('#m2-info .m2-ov-file', wide);
  await page.waitForFunction(function () { return document.querySelectorAll('#m2-info .m2-ov-set').length === 2; }, null, { timeout: 30000 }); await settle(page, 1500);
  L = await lines();
  ok('both ticked, on one scale: no line repeats it (' + L.map(function (x) { return x.method; }).join(', ') + ')', L[1].title === 'day 3' && L[0].method === null && L[1].method === null);
  ok('details closed by default', !L[0].open && !L[1].open);
  console.log('-- the menu Scale, one for the view (book overlays-scale-3)');
  var opts = await page.$$eval('#m2-info .m2-ov-scale', function (l) { return l.map(function (x) { return { inside: !!x.closest('.m2-ov-set'), o: Array.prototype.map.call(x.options, function (o) { return o.textContent; }).join(' | '), v: x.value }; }); });
  ok('one menu, not in a dataset (' + opts.length + ')', opts.length === 1 && !opts[0].inside);
  var sr = await page.$eval('#m2-info .m2-ov-scalerow', function (r) { var l = document.querySelector('#m2-info .m2-ov-list'), sel = r.querySelector('select');
    var a = r.getBoundingClientRect(), b = sel.getBoundingClientRect(); return { above: !!l && !!(r.compareDocumentPosition(l) & Node.DOCUMENT_POSITION_FOLLOWING), oneRow: Math.abs((a.top + a.bottom) / 2 - (b.top + b.bottom) / 2) < 3 && a.height < 40 }; });
  ok('Scale above the list, its label and menu on one row (' + JSON.stringify(sr) + ')', sr.above && sr.oneRow);
  ok('its three entries, no (automatic) mark (' + (opts[0] || {}).o + ')', opts[0] && opts[0].o === 'Untransformed (\u22121 to 1) | Linear, normalised to the maximum absolute value | Log, normalised to the maximum absolute value' && opts[0].v === 'linear to max');
  var ml = async function () {   // the method lines, in the legend behind the (i) at the heading
    if (!(await page.$('#m2-info .m2-ov-strip'))) { await page.click('#m2-info .m2-ov-key'); await settle(page, 300); }
    return page.$$eval('#m2-info .m2-ov-methodline', function (l) { return l.map(function (x) { return x.textContent; }); });
  };
  var M = await ml();
  ok('the method line under the legend (' + M.join(' / ') + ')', M.length === 1 && /^Colour: linear, normalised to \[\u22121, 1\] by dividing by the largest absolute value \(2\.2\) across 2 datasets; shades 20 to 80% of full colour; values under 1\/20 of 2\.2 white; 0 white\.$/.test(M[0]));
  await page.click('#m2-info .m2-ov-set[data-file="wide-set.csv"] .m2-ov-more'); await settle(page, 400);
  L = await lines();
  ok('▸ opens the details', L[1].open && !L[0].open);
  await page.click('#m2-info .m2-ov-set[data-file="wide-set.csv"] .m2-ov-cardinfo'); await settle(page, 300);   // the type, the file and the counts in words behind the card's (i)
  var dt = await page.evaluate(function () {
    var d = document.querySelector('#m2-info .m2-ov-set[data-file="wide-set.csv"] .m2-ov-details'), q = function (s) { return d.querySelector(s); };
    var bars = Array.prototype.map.call(d.querySelectorAll('.m2-ov-dist span'), function (b) { return +b.dataset.n; });
    return { type: q('.m2-ov-auto') && q('.m2-ov-auto').textContent, change: !!q('.m2-ov-change'), sig: !!q('.m2-ov-sig'), bars: bars, menu: !!q('.m2-ov-scale'),
      file: (q('.m2-ov-distline') || { dataset: {} }).dataset.file, ends: Array.prototype.map.call(d.querySelectorAll('.m2-ov-ends span'), function (x) { return x.textContent; }) };
  });
  ok('no menu Scale inside the details', !dt.menu);
  ok('value type in one grey line with change (' + dt.type + ')', dt.type === 'Numbers read as changes: blue down, red up. Not right? change' && dt.change);
  ok('no Significance row for a file of two columns', !dt.sig);
  ok('the distribution: 13 bars, every element drawn of the rows found counted (' + dt.bars.join(',') + ')', dt.bars.length === 13 && dt.bars.reduce(function (a, b) { return a + b; }, 0) >= +L[1].n.split(' ')[0]);
  ok('the whole file\'s numbers kept for the hover (' + dt.file + ')', dt.file && dt.file.split(',').map(Number).reduce(function (a, b) { return a + b; }, 0) === 5);
  ok('the legend\'s ends are the shared end (' + dt.ends.join(' ') + ')', dt.ends[0] === '\u22122.2' && dt.ends[1] === '0');
  await page.click('#m2-info .m2-ov-change'); await settle(page, 300);
  ok('the choices named for biologists', (await page.$$eval('#m2-info .m2-ov-type', function (l) { return l.map(function (x) { return x.textContent; }).join(' | '); })) === 'changes around 0 | ratios around 1 | amounts');
  await page.click('#m2-info .m2-ov-type[data-type="level"]'); await settle(page, 1200);
  ok('change: read as amounts, drawn white to red', await page.evaluate(function () { var t = document.querySelector('#m2-info .m2-ov-details .m2-ov-auto'); return t && /^Numbers read as amounts: white low to red high\./.test(t.textContent) && document.querySelectorAll('#m2-info .m2-ov-details .m2-ov-swatches span').length === 7; }));
  M = await ml();
  ok('amounts keep their own end: two method lines (' + M.length + ')', M.length === 2);
  await page.click('#m2-info .m2-ov-change'); await settle(page, 300);
  await page.click('#m2-info .m2-ov-type[data-type="log ratio"]'); await settle(page, 1200);
  var p2 = await pic();
  await page.selectOption('#m2-info .m2-ov-scale', 'as given'); await settle(page, 1500);
  L = await lines();
  ok('Untransformed chosen: in the menu, no line repeats it (' + L.map(function (x) { return x.method; }).join(', ') + ')', L[0].method === null && L[1].method === null && (await page.$eval('#m2-info .m2-ov-scale', function (x) { return x.value; })) === 'as given');
  M = await ml();
  ok('its method line (' + M[0] + ')', M.length === 1 && M[0] === 'Colour: untransformed values, full colour at \u22121 and 1; values beyond are held at full colour; 0 white.');
  var p3 = await pic();
  ok('the map drawn again with it', p3 !== p2 && /data-ov="/.test(p3));
  await page.selectOption('#m2-info .m2-ov-scale', 'log'); await settle(page, 1500);
  L = await lines();
  ok('Log scale chosen: in the menu, no line repeats it (' + L.map(function (x) { return x.method; }).join(', ') + ')', L[0].method === null && L[1].method === null && (await page.$eval('#m2-info .m2-ov-scale', function (x) { return x.value; })) === 'log');
  M = await ml();
  ok('its method line (' + M[0] + ')', M.length === 1 && /^Colour: log-transformed, sign\(x\)\u00B7log10\(1\+\|x\|\), then normalised to \[\u22121, 1\] by dividing by the largest absolute value \(2\.2\) across 2 datasets; shades 20 to 80%/.test(M[0]));
  console.log('-- after a reload');
  await load();
  L = await lines();
  ok('the view\'s scale kept (' + L.map(function (x) { return x.method; }).join(', ') + ')', L.length === 2 && L[0].method === null && (await page.$eval('#m2-info .m2-ov-scale', function (x) { return x.value; })) === 'log');
  ok('the last details opened still open', L[1].open && !L[0].open);
  ok('drawn at once with them', /data-ov="/.test(await pic()));
  ok('the area closed while there is data', !(await page.$('#m2-info .m2-ov-drop')));
  await page.click('#m2-info .m2-ov-add'); await settle(page, 200);
  await page.click('#m2-info .m2-ov-drop-x'); await settle(page, 200);
  ok('× closes the area', !(await page.$('#m2-info .m2-ov-drop')));
  for (var k = 0; k < 2; k++) {
    if (!(await page.$('#m2-info .m2-ov-remove'))) await page.click('#m2-info .m2-ov-more');
    await settle(page, 200); await page.click('#m2-info .m2-ov-remove'); await settle(page, 1000);
  }
  ok('every file removed: nothing kept, the area open again', await page.evaluate(function () { return !localStorage.getItem('atlas-overlays:' + location.pathname) && !!document.querySelector('#m2-info .m2-ov-drop'); }));
  console.log('-- a reader\'s own map, in no folder, after a reload');
  var dataDir = (args.filter(function (a) { return /^--data=/.test(a); })[0] || '--data=' + (process.env.VIEWER_DATA || '../data')).slice(7);
  var own = path.join(path.resolve(dataDir), 'test-maps', 'sbgn-ml', 'af', 'libsbgn', 'test-files', 'AF', 'AF_Reference_Card.sbgn');
  if (!fs.existsSync(own)) ok('the data clone (--data=) holds ' + own, false);
  else {
    await page.evaluate(function () { localStorage.removeItem('atlas-overlays:' + location.pathname); });
    await page.setInputFiles('input[type=file][accept*=".sbgn"]', own);
    await page.waitForFunction(function () { return /^mine-/.test((document.querySelector('#m2-list .m2-map.m2-on') || { dataset: {} }).dataset.stem || ''); }, null, { timeout: 60000 });
    await settle(page, 4000);
    var stemOwn = await page.$eval('#m2-list .m2-map.m2-on', function (x) { return x.dataset.stem; });
    if (!(await page.$('#m2-info .m2-ov-head'))) await page.click('#m2-rail .m2-ri[data-win="plug"]');
    await page.waitForSelector('#m2-info .m2-ov-head', { timeout: 30000 });
    if (!(await page.$('#m2-info .m2-ov-drop'))) await page.click('#m2-info .m2-ov-add');
    await page.setInputFiles('#m2-info .m2-ov-file', narrow);
    await page.waitForSelector('#m2-info .m2-ov-set', { timeout: 30000 }); await settle(page, 1200);
    var keyOwn = await page.evaluate(function () { return JSON.parse(localStorage.getItem('atlas-overlays:' + location.pathname) || '[]').join(','); });
    await page.goto('about:blank'); await page.goto(base, { waitUntil: 'load' }); await settle(page, 3000);
    await page.click('#m2-list .m2-map[data-stem="' + stemOwn + '"]'); await settle(page, 4000);
    if (!(await page.$('#m2-info .m2-ov-head'))) await page.click('#m2-rail .m2-ri[data-win="plug"]');
    await page.waitForSelector('#m2-info .m2-ov-head', { timeout: 30000 }); await settle(page, 1200);
    L = await lines();
    ok('the own map\'s dataset still listed after a reload (' + keyOwn + ')', L.length === 1 && L[0].file === 'narrow-set.csv' && keyOwn === 'ds');
    if (!(await page.$('#m2-info .m2-ov-remove'))) await page.click('#m2-info .m2-ov-more');
    await settle(page, 200); await page.click('#m2-info .m2-ov-remove'); await settle(page, 800);
  }
  if (local) ok('every change of the page applied', missed === 0, missed + ' hunks not found');
  ok('no page errors', !errs.length, errs.slice(0, 2).join(' | '));
  console.log(bad ? bad + ' WRONG' : 'all ok');
  await b.close(); process.exit(bad ? 1 : 0);
})();
