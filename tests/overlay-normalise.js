// Overlays, the normalisation of each group and lone dataset (book #/viewer/overlays-normalisation-9, the design built;
// -4 and -5 for the situations): one choice per group (Normalise separately, the default; Normalise on a shared scale;
// No normalisation: as given) and per lone dataset (the same without the shared-scale line), always in sight as a small
// frameless menu in grey text on its own line under the name, the same words in the ⋯ menu's Normalise, the tooltips
// (each opening with its label), the legend window's method line and Download with normalised values. Separately: each
// dataset by its own largest absolute value; shared: the group's datasets by the largest over all of them, ticked or
// not; none: the values as given, beyond ±1 at full colour. A dataset moved out of a group keeps its setting
// translated (shared becomes separately); a dataset of zeros is said in the legend window; Cmd+Z takes a change back.
// Played on the demo's eNOS CellDesigner map with a file of three time points and two lone files.
//   node tests/overlay-normalise.js [base] [--local]
//   --local: the working tree's atlas-app.html (its changes since origin/main, or REV) and overlay/ routed in
var mapAddr = require('./lib/map-id.js');
var settle = require('./lib/settle.js'), ovAdd = require('./lib/ov-add.js');
var { chromium } = require('playwright'), fs = require('fs'), path = require('path'), cp = require('child_process');
var args = process.argv.slice(2), local = args.indexOf('--local') >= 0, here = path.join(__dirname, '..');
var base = args.filter(function (a) { return a[0] !== '-'; })[0] || 'https://viewer-source.github.io/';
function liquid(s) { return s.replace(/\{\{ include\.\w+ \| default: "([^"]*)" \}\}/g, '$1'); }
function viewerHunks() {
  var d = cp.execFileSync('git', ['diff', '-U2', process.env.REV || 'origin/main', '--', '_includes/atlas-app.html'], { cwd: here, maxBuffer: 1 << 26 }).toString();
  return d.split(/\n(?=@@ )/).slice(1).map(function (h) {
    var o = [], n = [];
    h.split('\n').slice(1).forEach(function (l) { if (l[0] === ' ') { o.push(l.slice(1)); n.push(l.slice(1)); } else if (l[0] === '-') o.push(l.slice(1)); else if (l[0] === '+') n.push(l.slice(1)); });
    return [liquid(o.join('\n')), liquid(n.join('\n'))];
  });
}
var SEP = 'Normalise separately', SHARED = 'Normalise on a shared scale', NONE = 'No normalisation: as given';
(async function () {
  var b = await chromium.launch(), page = await (await b.newContext({ viewport: { width: 1500, height: 950 }, acceptDownloads: true })).newPage(), errs = [], bad = 0, missed = 0;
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
  var tmp = require('os').tmpdir(), tc = path.join(tmp, 'time-course.csv'), fc = path.join(tmp, 'fold-change.csv'), zz = path.join(tmp, 'knockdown.csv');
  // A's largest 0.4, B's 1, C's 0.75 (step 4's company table); the lone file's largest 5.8, one value beyond 1 as given
  fs.writeFileSync(tc, 'name,A 2 h,B 8 h,C 24 h\nCAV1,0.4,1,0.75\neNOS,-0.2,-0.5,0.3\nNOSTRIN,0.1,0.25,-0.6\nCYGB,-0.3,0.6,0.2\n');
  fs.writeFileSync(fc, 'name,value\nCAV1,5.8\neNOS,-2.9\nNOSTRIN,0.6\nCYGB,-0.3\n');
  fs.writeFileSync(zz, 'name,value\nCAV1,0\neNOS,0\n');
  var stem = 'test-enos-celldesigner';
  var panel = async function () {
    if (!(await page.$('#m2-info .m2-ov-list, #m2-info .m2-ov-drop'))) await page.click('#m2-rail .m2-ri[data-win="plug"]');
    await page.waitForSelector('#m2-info .m2-ov-list, #m2-info .m2-ov-drop', { timeout: 30000 }); await settle(page, 600);
  };
  var load = async function () {
    await page.goto('about:blank'); await page.goto(await mapAddr.url(base + '#' + stem), { waitUntil: 'load' });
    await page.waitForFunction(function () { var i = document.getElementById('m2-img'); return i && /\.svg|^blob:/.test(i.src || ''); }, null, { timeout: 30000 });
    await settle(page, 2000); await panel();
  };
  var G = '#m2-info .m2-ov-group[data-file="time-course.csv"]', L = '#m2-info .m2-ov-list > .m2-ov-set[data-file="fold-change.csv"]';
  var lineOf = function (sel) { return page.evaluate(function (s) { var x = document.querySelector(s + ' > .m2-ov-normrow .m2-ov-norm'); return x ? { text: x.textContent.trim(), title: x.title } : null; }, sel); };
  var menuNow = function () { return page.evaluate(function () { var m = document.querySelectorAll('.m2-cx'); m = m[m.length - 1]; return m ? Array.prototype.map.call(m.querySelectorAll('button'), function (b) { return { t: b.textContent.replace(/\u25B6$/, '').trim(), on: b.getAttribute('aria-checked'), title: b.title }; }) : null; }); };
  var pick = async function (t) { await page.evaluate(function (t) { var m = document.querySelectorAll('.m2-cx'); m = m[m.length - 1]; Array.prototype.filter.call(m.querySelectorAll('button'), function (b) { return b.textContent.replace(/\u25B6$/, '').trim() === t; })[0].click(); }, t); await settle(page, 900); };
  var openLine = async function (sel) { await page.click(sel + ' > .m2-ov-normrow .m2-ov-norm'); await settle(page, 300); return menuNow(); };
  var ends = function (row) {   // a dataset's details opened: its ends and the file's counts per colour
    return page.evaluate(function (r) {
      var x = document.querySelector(r); if (!x) return null;
      var d = x.querySelector('.m2-ov-details');
      if (!d) return 'shut';
      return { ends: Array.prototype.map.call(d.querySelectorAll('.m2-ov-ends span'), function (s) { return s.textContent; }), file: (d.querySelector('.m2-ov-distline') || {}).dataset ? d.querySelector('.m2-ov-distline').dataset.file : '' };
    }, row);
  };
  var opened = async function (row) {   // its details opened, and their (i), where the file's counts are
    if ((await ends(row)) === 'shut') { await page.click(row + ' .m2-ov-more'); await settle(page, 500); }
    if (!(await page.$(row + ' .m2-ov-info'))) { await page.click(row + ' .m2-ov-cardinfo'); await settle(page, 400); }
    return ends(row);
  };
  var tickRow = async function (row) { var c = await page.$eval(row + ' input[type=checkbox]', function (x) { return x.checked; }); if (!c) { await page.click(row + ' input[type=checkbox]'); await settle(page, 900); } };
  var methods = async function () {
    await page.click('#m2-info .m2-ov-key, .m2-info-head .m2-ov-key'); await settle(page, 400);
    var r = await page.$$eval('#m2-info .m2-ov-keywin p', function (l) { return l.map(function (x) { return x.textContent; }); });
    await page.click('#m2-info .m2-ov-keyx'); await settle(page, 300);
    return r;
  };
  var key = async function (redo) {
    await page.evaluate(function () { if (document.activeElement && document.activeElement.blur) document.activeElement.blur(); });
    await page.keyboard.press(redo ? 'Control+Shift+KeyZ' : 'Control+KeyZ'); await settle(page, 900); await panel();
  };
  var rowA = G + ' .m2-ov-set[data-set="0"]', rowB = G + ' .m2-ov-set[data-set="1"]';

  await page.goto(base, { waitUntil: 'load' });
  await page.evaluate(function () { localStorage.removeItem('atlas-overlays:' + location.pathname); });
  await load();
  await page.setInputFiles('#m2-info .m2-ov-file', tc); await settle(page, 1500);
  await ovAdd(page); await page.setInputFiles('#m2-info .m2-ov-file', fc); await settle(page, 1500);

  console.log('-- the normal case: the grey line, nothing else');
  var gl = await lineOf(G), ll = await lineOf(L);
  ok('the group\'s line under its name says "' + SEP + '"', gl && gl.text === SEP, JSON.stringify(gl));
  ok('the lone dataset\'s line says "' + SEP + '"', ll && ll.text === SEP, JSON.stringify(ll));
  ok('the closed line\'s tooltip opens with its label', gl && gl.title.indexOf(SEP + ': each dataset is scaled by its own largest absolute value') === 0, gl && gl.title);
  ok('the grey line is the quiet kind, no frame', await page.$eval(L + ' > .m2-ov-normrow .m2-ov-norm', function (x) { var c = getComputedStyle(x); return x.classList.contains('m2-ui-quiet') && c.borderTopWidth === '0px'; }));
  ok('a dataset inside a group has no line of its own', !(await page.$(rowA + ' .m2-ov-norm')));
  ok('no warning, no greyed option on the cards', !(await page.$('#m2-info .m2-ov-list .m2-ov-say, #m2-info .m2-ov-list [disabled]:not(input)')));
  await tickRow(rowB);
  var eA = await opened(rowA), eB = await opened(rowB), eL = await opened(L);
  ok('separately: A by its own largest, 0.4 (' + (eA && eA.ends) + ')', eA && eA.ends[2] === '0.4', JSON.stringify(eA));
  ok('separately: B by its own largest, 1 (' + (eB && eB.ends) + ')', eB && eB.ends[2] === '1', JSON.stringify(eB));
  ok('separately: the lone file by its own largest, 5.8 (' + (eL && eL.ends) + ')', eL && eL.ends[2] === '5.8', JSON.stringify(eL));
  ok('A\'s 0.4 at full colour (the last of the file\'s counts)', eA && Number(eA.file.split(',')[12]) === 1, eA && eA.file);
  var M = await methods();
  ok('the legend\'s method lines, one per setting: "A 2 h: ' + SEP + ', linear (largest absolute value 0.4)"', M.indexOf('A 2 h: ' + SEP + ', linear (largest absolute value 0.4)') >= 0 && M.indexOf('fold-change.csv: ' + SEP + ', linear (largest absolute value 5.8)') >= 0, JSON.stringify(M));

  console.log('-- the group\'s menu: three choices; the lone dataset\'s: two');
  var gm = await openLine(G);
  ok('the group\'s menu: ' + [SEP, SHARED, NONE].join(' / '), gm && JSON.stringify(gm.map(function (x) { return x.t; })) === JSON.stringify([SEP, SHARED, NONE]), JSON.stringify(gm));
  ok('the one in force marked', gm && gm[0].on === 'true' && gm[1].on === 'false' && gm[2].on === 'false', JSON.stringify(gm));
  ok('each choice\'s tooltip opens with its label', gm && gm.every(function (x) { return x.title.indexOf(x.t + ': ') === 0; }), JSON.stringify(gm));
  ok('the shared tooltip as page 9', gm && gm[1].title === SHARED + ': the datasets of the group are scaled by the largest absolute value over all of them, so the same colour means the same value in each.', gm && gm[1].title);
  ok('the as-given tooltip as page 9', gm && gm[2].title === NONE + ': the values are drawn as they are in the file; use this when they were prepared beforehand, as MINERVA\'s \u22121 to 1.', gm && gm[2].title);
  await pick(SHARED);
  gl = await lineOf(G);
  ok('chosen: the group\'s line says "' + SHARED + '"', gl && gl.text === SHARED, JSON.stringify(gl));
  eA = await opened(rowA); eB = await opened(rowB);
  ok('shared: A by the group\'s largest, 1 (' + (eA && eA.ends) + ')', eA && eA.ends[2] === '1', JSON.stringify(eA));
  ok('shared: A\'s 0.4 now the third shade, not full (' + (eA && eA.file) + ')', eA && Number(eA.file.split(',')[9]) === 1 && Number(eA.file.split(',')[12]) === 0, eA && eA.file);
  ok('shared: B unchanged at 1', eB && eB.ends[2] === '1', JSON.stringify(eB));
  M = await methods();
  ok('the method line: "time-course.csv: ' + SHARED + ', linear (largest absolute value 1)"', M.indexOf('time-course.csv: ' + SHARED + ', linear (largest absolute value 1)') >= 0, JSON.stringify(M));
  await page.click(rowB + ' input[type=checkbox]'); await settle(page, 900);
  eA = await opened(rowA);
  ok('shared counts datasets ticked or not: B unticked, A still by 1', eA && eA.ends[2] === '1', JSON.stringify(eA));

  console.log('-- undo');
  await key();
  ok('Cmd+Z: B ticked again', await page.$eval(rowB + ' input[type=checkbox]', function (x) { return x.checked; }));
  await key();
  gl = await lineOf(G);
  ok('Cmd+Z takes the choice back: "' + SEP + '"', gl && gl.text === SEP, JSON.stringify(gl));
  eA = await opened(rowA);
  ok('and A by its own 0.4 again', eA && eA.ends[2] === '0.4', JSON.stringify(eA));
  await key(true);
  gl = await lineOf(G);
  ok('Cmd+Shift+Z: "' + SHARED + '" again', gl && gl.text === SHARED, JSON.stringify(gl));

  console.log('-- the lone dataset: two choices; as given');
  var lm = await openLine(L);
  ok('the lone dataset\'s menu: ' + SEP + ' / ' + NONE, lm && JSON.stringify(lm.map(function (x) { return x.t; })) === JSON.stringify([SEP, NONE]), JSON.stringify(lm));
  await pick(NONE);
  ll = await lineOf(L); eL = await opened(L);
  ok('chosen: "' + NONE + '"', ll && ll.text === NONE, JSON.stringify(ll));
  ok('as given: the ends at 1 (' + (eL && eL.ends) + ')', eL && /^1/.test(eL.ends[2]), JSON.stringify(eL));
  ok('as given: 5.8 and -2.9 at full colour, 0.6 and -0.3 as given (' + (eL && eL.file) + ')', eL && eL.file === '1,0,0,0,1,0,0,0,0,0,1,0,1', eL && eL.file);
  ok('no warning on the card', !(await page.$(L + ' .m2-ov-say')));
  M = await methods();
  ok('the method line: "fold-change.csv: ' + NONE + ', linear"', M.indexOf('fold-change.csv: ' + NONE + ', linear') >= 0, JSON.stringify(M));
  ok('the legend window counts the values beyond \u00B11', M.some(function (m) { return m === '2 values beyond \u00B11 in fold-change.csv, held at full colour.'; }), JSON.stringify(M));
  var dl = page.waitForEvent('download', { timeout: 5000 });
  await page.hover(L + ' .m2-ov-line'); await page.click(L + ' .m2-ov-dots'); await settle(page, 300);
  var dm = await menuNow();
  ok('the lone dataset\'s ⋯ has Normalise', dm && dm.some(function (x) { return x.t === 'Normalise'; }), JSON.stringify(dm));
  await pick('Download with normalised values');
  var d = await dl, txt = fs.readFileSync(await d.path(), 'utf8');
  var nos = (txt.split('\n').filter(function (l) { return /^NOSTRIN,/.test(l); })[0] || '').split(',');
  ok('Download with normalised values: the values as given (NOSTRIN 0.6 stays 0.6), its method line', nos[2] === '0.6' && txt.indexOf('"# fold-change.csv: ' + NONE + ', linear"') === 0, txt.slice(0, 200));

  console.log('-- the ⋯ menu\'s Normalise, the same words');
  await page.hover(G + ' .m2-ov-ghead'); await page.click(G + ' .m2-ov-ghead .m2-ov-dots'); await settle(page, 300);
  var gdm = await menuNow();
  ok('the group\'s ⋯ has Normalise', gdm && gdm.some(function (x) { return x.t === 'Normalise'; }), JSON.stringify(gdm));
  await pick('Normalise'); await settle(page, 300);
  var sub = await menuNow();
  ok('its Normalise: the same three, the one in force marked', sub && JSON.stringify(sub.map(function (x) { return x.t; })) === JSON.stringify([SEP, SHARED, NONE]) && sub[1].on === 'true', JSON.stringify(sub));
  await pick(NONE);
  gl = await lineOf(G);
  ok('chosen from the ⋯: the line says "' + NONE + '"', gl && gl.text === NONE, JSON.stringify(gl));
  await page.hover(rowA + ' .m2-ov-line'); await page.click(rowA + ' .m2-ov-dots'); await settle(page, 300);
  var am = await menuNow();
  ok('a dataset inside a group: no Normalise of its own', am && !am.some(function (x) { return x.t === 'Normalise'; }), JSON.stringify(am));
  await page.keyboard.press('Escape'); await settle(page, 200);

  console.log('-- a move keeps the setting, translated');
  var gm2 = await openLine(G); await pick(SHARED);
  await page.hover(rowA + ' .m2-ov-line'); await page.click(rowA + ' .m2-ov-dots'); await settle(page, 300); await pick('Take out of group');
  var out = '#m2-info .m2-ov-list > .m2-ov-set[data-file="time-course.csv"][data-set="0"]';
  var ol = await lineOf(out);
  ok('taken out of a group on a shared scale: "' + SEP + '" on its own line', ol && ol.text === SEP, JSON.stringify(ol));
  var gmB = await openLine(G); await pick(NONE);
  await page.hover(rowB + ' .m2-ov-line'); await page.click(rowB + ' .m2-ov-dots'); await settle(page, 300); await pick('Take out of group');
  ol = await lineOf('#m2-info .m2-ov-list > .m2-ov-set[data-file="time-course.csv"][data-set="1"]');
  ok('taken out of a group as given: "' + NONE + '" kept', ol && ol.text === NONE, JSON.stringify(ol));

  console.log('-- kept over a reload');
  await load();
  gl = await lineOf(G); ll = await lineOf(L);
  ok('the group\'s and the lone dataset\'s choices kept over a reload', gl && gl.text === NONE && ll && ll.text === NONE, JSON.stringify([gl, ll]));

  console.log('-- a dataset of zeros');
  await ovAdd(page); await page.setInputFiles('#m2-info .m2-ov-file', zz); await settle(page, 1500);
  M = await methods();
  ok('the legend window says "All values are 0 in knockdown.csv: drawn white."', M.indexOf('All values are 0 in knockdown.csv: drawn white.') >= 0, JSON.stringify(M));

  ok('no page error', !errs.length, errs.join(' | '));
  if (local) ok('every hunk routed in', !missed, missed + ' missed');
  await b.close();
  console.log(bad ? bad + ' wrong' : 'all ok');
  process.exit(bad ? 1 : 0);
})().catch(function (e) { console.error(e); process.exit(1); });
