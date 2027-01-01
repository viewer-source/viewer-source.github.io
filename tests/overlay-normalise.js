// Overlays, the normalisation of each group and lone dataset (book #/viewer/overlays-normalisation-11, step 9's design
// with the owner's later words): one choice per group (Normalise separately, the default, "(default)" after it in the
// open menus; Normalise on a shared scale; Already normalised) and per lone dataset (without the shared-scale line),
// always in sight as a frameless grey line under the name, the same words in the ⋯ menu's Normalise, tooltips naming
// the datasets, the legend window's method line and Download with normalised values. Separately: each dataset by its
// own largest absolute value; shared: the group's datasets by the largest over all of them, ticked or not; Already
// normalised: the values as they are, offered only while every value lies within ±1.01 (greyed with its reason
// otherwise, shown on touch by a tap or a long press), a group set to it that gets a file beyond goes back to
// separately, undone with the addition. A dataset moved out of a group keeps its setting translated; a dataset of zeros
// is said in the legend window; Cmd+Z takes a change back. The demo's eNOS CellDesigner map, stand-in files.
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
var SEP = 'Normalise separately', SHARED = 'Normalise on a shared scale', NONE = 'Already normalised', BEYOND = 'Values beyond \u00B11: not normalised';
(async function () {
  var b = await chromium.launch(), ctx = await b.newContext({ viewport: { width: 1500, height: 950 }, acceptDownloads: true }), page = await ctx.newPage(), errs = [], bad = 0, missed = 0;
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
  var tmp = require('os').tmpdir(), F = function (n, s) { var p = path.join(tmp, n); fs.writeFileSync(p, s); return p; };
  // A's largest 0.4, B's 1, C's 0.75 (step 4's company table); the lone raw file's largest 5.8; a file prepared to ±1
  // with the owner's margin (1.0000000002 and 1.009 within it); one with 1.02 beyond it; one of zeros
  var tc = F('time-course.csv', 'name,A 2 h,B 8 h,C 24 h\nCAV1,0.4,1,0.75\neNOS,-0.2,-0.5,0.3\nNOSTRIN,0.1,0.25,-0.6\nCYGB,-0.3,0.6,0.2\n');
  var fc = F('fold-change.csv', 'name,value\nCAV1,5.8\neNOS,-2.9\nNOSTRIN,0.6\nCYGB,-0.3\n');
  var pr = F('prepared.csv', 'name,value\nCAV1,1.0000000002\neNOS,-1.009\nNOSTRIN,0.5\nCYGB,-0.25\n');
  var over = F('late-point.csv', 'name,D 48 h\nCAV1,1.02\neNOS,0.3\n');
  var zz = F('knockdown.csv', 'name,value\nCAV1,0\neNOS,0\n');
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
  var G = '#m2-info .m2-ov-group[data-group="time-course.csv"]', L = '#m2-info .m2-ov-list > .m2-ov-set[data-file="fold-change.csv"]', P = '#m2-info .m2-ov-list > .m2-ov-set[data-file="prepared.csv"]';
  var lineOf = async function (sel) { await page.mouse.move(2, 2); await settle(page, 150); return page.evaluate(function (s) { var x = document.querySelector(s + ' > .m2-ov-normrow .m2-ov-norm'); return x ? { text: x.textContent.trim(), title: x.title } : null; }, sel); };
  var menuNow = function () { return page.evaluate(function () { var m = document.querySelectorAll('.m2-cx'); m = m[m.length - 1]; return m ? Array.prototype.map.call(m.querySelectorAll('button'), function (b) { var n = b.querySelector('.m2-cx-aside'); return { t: Array.prototype.filter.call(b.childNodes, function (c) { return c.nodeType === 3; }).map(function (c) { return c.textContent; }).join('').trim(), note: n ? n.textContent : '', noteGrey: n ? Number(getComputedStyle(n).opacity) < 1 : false, noteIn: n ? (function () { var r = n.getBoundingClientRect(), q = b.getBoundingClientRect(); return r.top >= q.top - 1 && r.bottom <= q.bottom + 1 && r.left >= q.left && r.right <= q.right; })() : false, on: b.getAttribute('aria-checked'), title: b.title, dim: b.classList.contains('m2-cx-dim'), w: Math.round(m.getBoundingClientRect().width) }; }) : null; }); };
  var pick = async function (t) { await page.evaluate(function (t) { var m = document.querySelectorAll('.m2-cx'); m = m[m.length - 1]; Array.prototype.filter.call(m.querySelectorAll('button'), function (b) { return Array.prototype.filter.call(b.childNodes, function (c) { return c.nodeType === 3; }).map(function (c) { return c.textContent; }).join('').trim() === t; })[0].click(); }, t); await settle(page, 900); };
  var openLine = async function (sel) { await page.click(sel + ' > .m2-ov-normrow .m2-ov-norm'); await settle(page, 300); return menuNow(); };
  var esc = async function () { await page.keyboard.press('Escape'); await settle(page, 200); };
  var ends = function (row) {
    return page.evaluate(function (r) {
      var x = document.querySelector(r); if (!x) return null;
      var d = x.querySelector('.m2-ov-details'); if (!d) return 'shut';
      var dl = d.querySelector('.m2-ov-distline');
      return { ends: Array.prototype.map.call(d.querySelectorAll('.m2-ov-ends span'), function (s) { return s.textContent; }), file: dl ? dl.dataset.file : '' };
    }, row);
  };
  var opened = async function (row) {
    if ((await ends(row)) === 'shut') { await page.click(row + ' .m2-ov-more'); await settle(page, 500); }
    if (!(await page.$(row + ' .m2-ov-info'))) { await page.click(row + ' .m2-ov-cardinfo'); await settle(page, 400); }
    return ends(row);
  };
  var tickRow = async function (row) { if (!(await page.$eval(row + ' input[type=checkbox]', function (x) { return x.checked; }))) { await page.click(row + ' input[type=checkbox]'); await settle(page, 900); } };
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
  var add = async function (file) { await ovAdd(page); await page.setInputFiles('#m2-info .m2-ov-file', file); await settle(page, 1500); };
  var rowA = G + ' .m2-ov-set[data-set="0"]', rowB = G + ' .m2-ov-set[data-set="1"]';
  var SEP_G = SEP + ' (default): each of the 3 datasets of time-course.csv (A 2 h, B 8 h, C 24 h) is scaled by its own largest value; their colours cannot be compared with each other.';
  var SHARED_G = SHARED + ': the 3 datasets of time-course.csv (A 2 h, B 8 h, C 24 h) are scaled by their largest value together, so the same colour means the same value in each.';

  await page.goto(base, { waitUntil: 'load' });
  await page.evaluate(function () { localStorage.removeItem('atlas-overlays:' + location.pathname); });
  await load();
  await page.setInputFiles('#m2-info .m2-ov-file', tc); await settle(page, 1500);
  await add(fc);

  console.log('-- the normal case: the grey line, nothing else');
  var gl = await lineOf(G), ll = await lineOf(L);
  ok('the group\'s line under its name says "' + SEP + '", no bracket on the card', gl && gl.text === SEP, JSON.stringify(gl));
  ok('the lone dataset\'s line says "' + SEP + '"', ll && ll.text === SEP, JSON.stringify(ll));
  ok('the group\'s tooltip names its datasets', gl && gl.title === SEP_G, gl && gl.title);
  ok('the lone dataset\'s tooltip names it', ll && ll.title === SEP + ' (default): fold-change.csv is scaled by its own largest value.', ll && ll.title);
  ok('the grey line is the quiet kind, no frame', await page.$eval(L + ' > .m2-ov-normrow .m2-ov-norm', function (x) { var c = getComputedStyle(x); return x.classList.contains('m2-ui-quiet') && c.borderTopWidth === '0px'; }));
  ok('a dataset inside a group has no line of its own', !(await page.$(rowA + ' .m2-ov-norm')));
  ok('no warning, no greyed option on the cards', !(await page.$('#m2-info .m2-ov-list .m2-ov-say, #m2-info .m2-ov-list [disabled]:not(input)')));
  await tickRow(rowB);
  var eA = await opened(rowA), eB = await opened(rowB), eL = await opened(L);
  ok('separately: A by its own largest, 0.4 (' + (eA && eA.ends) + ')', eA && eA.ends[2] === '0.4', JSON.stringify(eA));
  ok('separately: B by its own largest, 1', eB && eB.ends[2] === '1', JSON.stringify(eB));
  ok('separately: the lone file by its own largest, 5.8', eL && eL.ends[2] === '5.8', JSON.stringify(eL));
  ok('A\'s 0.4 at full colour', eA && Number(eA.file.split(',')[12]) === 1, eA && eA.file);
  var M = await methods();
  ok('the method lines in the tooltips\' words, one per dataset normalised separately', M.indexOf(SEP + ': A 2 h of time-course.csv is scaled by its own largest value. Linear, largest absolute value 0.4.') >= 0 && M.indexOf(SEP + ': fold-change.csv is scaled by its own largest value. Linear, largest absolute value 5.8.') >= 0, JSON.stringify(M));

  console.log('-- the group\'s menu: three choices; the lone dataset\'s: two');
  var gm = await openLine(G);
  ok('the group\'s menu: ' + [SEP, SHARED, NONE].join(' / '), gm && JSON.stringify(gm.map(function (x) { return x.t; })) === JSON.stringify([SEP, SHARED, NONE]), JSON.stringify(gm));
  ok('"(default)" after the default only, in the menu\'s lighter grey', gm && gm[0].note === '(default)' && gm[0].noteGrey && gm[0].noteIn && !gm[1].note && !gm[2].note, JSON.stringify(gm));
  ok('the one in force marked', gm && gm[0].on === 'true' && gm[1].on === 'false' && gm[2].on === 'false', JSON.stringify(gm));
  ok('the tooltips name the group\'s datasets', gm && gm[0].title === SEP_G && gm[1].title === SHARED_G && gm[2].title === NONE + ': the values of the 3 datasets of time-course.csv (A 2 h, B 8 h, C 24 h) are drawn as they are.', JSON.stringify(gm && gm.map(function (x) { return x.title; })));
  ok('the group\'s values lie within ±1: Already normalised offered', gm && !gm[2].dim, JSON.stringify(gm));
  console.log('      the open menu ' + (gm && gm[0].w) + ' px wide');
  await pick(SHARED);
  gl = await lineOf(G);
  ok('chosen: the group\'s line says "' + SHARED + '", its tooltip the shared sentence', gl && gl.text === SHARED && gl.title === SHARED_G, JSON.stringify(gl));
  eA = await opened(rowA); eB = await opened(rowB);
  ok('shared: A by the group\'s largest, 1', eA && eA.ends[2] === '1', JSON.stringify(eA));
  ok('shared: A\'s 0.4 the third shade, not full', eA && Number(eA.file.split(',')[9]) === 1 && Number(eA.file.split(',')[12]) === 0, eA && eA.file);
  M = await methods();
  ok('the method line: the shared sentence, Linear, largest absolute value 1', M.indexOf(SHARED_G + ' Linear, largest absolute value 1.') >= 0, JSON.stringify(M));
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

  console.log('-- Already normalised only within ±1.01');
  var lm = await openLine(L);
  ok('the lone dataset\'s menu: ' + SEP + ' / ' + NONE, lm && JSON.stringify(lm.map(function (x) { return x.t; })) === JSON.stringify([SEP, NONE]), JSON.stringify(lm));
  ok('fold-change.csv has 5.8: Already normalised greyed, its reason as tooltip', lm && lm[1].dim && lm[1].title === BEYOND, JSON.stringify(lm));
  await pick(NONE); ll = await lineOf(L);
  ok('a click on the greyed line changes nothing', ll && ll.text === SEP, JSON.stringify(ll));
  ok('the click showed its reason, as a tap would', await page.evaluate(function (t) { var x = document.querySelector('.m2-cx-tip'); return !!x && x.textContent === t; }, BEYOND));
  await esc();
  await add(pr);
  lm = await openLine(P);
  ok('prepared.csv with 1.0000000002 and -1.009, inside the margin: Already normalised offered', lm && !lm[1].dim && lm[1].title === NONE + ': the values of prepared.csv are drawn as they are.', JSON.stringify(lm));
  await pick(NONE);
  var pl = await lineOf(P), eP = await opened(P);
  ok('chosen: "' + NONE + '"', pl && pl.text === NONE, JSON.stringify(pl));
  ok('as given: the ends at 1 with no beyond mark, 1.0000000002 and -1.009 at full colour, 0.5 and -0.25 as given (' + (eP && eP.file) + ')', eP && eP.ends[2] === '1' && eP.file === '1,0,0,0,1,0,0,0,0,1,0,0,1', JSON.stringify(eP));
  ok('no warning on the card', !(await page.$(P + ' .m2-ov-say')));
  M = await methods();
  ok('the method line: "' + NONE + ': the values of prepared.csv are drawn as they are. Linear."', M.indexOf(NONE + ': the values of prepared.csv are drawn as they are. Linear.') >= 0, JSON.stringify(M));
  var dl = page.waitForEvent('download', { timeout: 5000 });
  await page.hover(P + ' .m2-ov-line'); await page.click(P + ' .m2-ov-dots'); await settle(page, 300);
  var dm = await menuNow();
  ok('the lone dataset\'s ⋯ has Normalise', dm && dm.some(function (x) { return x.t === 'Normalise'; }), JSON.stringify(dm));
  await pick('Download with normalised values');
  var d = await dl, txt = fs.readFileSync(await d.path(), 'utf8');
  var nos = (txt.split('\n').filter(function (l) { return /^NOSTRIN,/.test(l); })[0] || '').split(',');
  ok('Download with normalised values: the values as given (NOSTRIN 0.5 stays 0.5), its method line', nos[2] === '0.5' && txt.indexOf('"# ' + NONE + ': the values of prepared.csv are drawn as they are. Linear."') === 0, txt.slice(0, 200));

  console.log('-- on touch: a long press shows the sentence');
  await page.click(P + ' > .m2-ov-normrow .m2-ov-norm'); await settle(page, 300);
  await page.evaluate(function () { var m = document.querySelectorAll('.m2-cx'); m = m[m.length - 1]; var b = m.querySelectorAll('button')[0]; b.dispatchEvent(new PointerEvent('pointerdown', { pointerType: 'touch', bubbles: true })); });
  await settle(page, 800);
  ok('a long press on a line shows its tooltip\'s sentence', await page.evaluate(function (t) { var x = document.querySelector('.m2-cx-tip'); return !!x && x.textContent === t; }, SEP + ' (default): prepared.csv is scaled by its own largest value.'));
  await page.evaluate(function () { var m = document.querySelectorAll('.m2-cx'); m = m[m.length - 1]; var b = m.querySelectorAll('button')[0]; b.dispatchEvent(new PointerEvent('pointerup', { pointerType: 'touch', bubbles: true })); b.click(); });
  await settle(page, 600);
  ok('the long press chose nothing', (await lineOf(P)).text === NONE);
  await esc();
  ok('the sentence goes with its menu', !(await page.$('.m2-cx-tip')));

  console.log('-- a file beyond ±1.01 joining a group set to Already normalised');
  gm = await openLine(G); await pick(NONE);
  ok('the group set to "' + NONE + '"', (await lineOf(G)).text === NONE);
  await page.hover(G + ' .m2-ov-ghead'); await page.click(G + ' .m2-ov-ghead .m2-ov-dots'); await settle(page, 300); await pick('Add dataset');
  await page.setInputFiles('#m2-info .m2-ov-file', over); await settle(page, 1500);
  gl = await lineOf(G);
  ok('late-point.csv (1.02) in the group: the group back to "' + SEP + '", no message on the card', gl && gl.text === SEP && !(await page.$(G + ' .m2-ov-say')), JSON.stringify(gl));
  gm = await openLine(G);
  ok('its open menu greys Already normalised, with its reason', gm && gm[2].dim && gm[2].title === BEYOND, JSON.stringify(gm));
  await esc();
  await key();
  gl = await lineOf(G);
  ok('undo of the addition brings back "' + NONE + '"', gl && gl.text === NONE && !(await page.$('#m2-info [data-file="late-point.csv"]')), JSON.stringify(gl));

  console.log('-- the ⋯ menu\'s Normalise, the same words');
  await page.hover(G + ' .m2-ov-ghead'); await page.click(G + ' .m2-ov-ghead .m2-ov-dots'); await settle(page, 300);
  await pick('Normalise'); await settle(page, 300);
  var sub = await menuNow();
  ok('its Normalise: the same three, the one in force marked, "(default)" after the first', sub && JSON.stringify(sub.map(function (x) { return x.t; })) === JSON.stringify([SEP, SHARED, NONE]) && sub[2].on === 'true' && sub[0].note === '(default)', JSON.stringify(sub));
  await pick(SHARED);
  ok('chosen from the ⋯: the line says "' + SHARED + '"', (await lineOf(G)).text === SHARED);
  await page.hover(rowA + ' .m2-ov-line'); await page.click(rowA + ' .m2-ov-dots'); await settle(page, 300);
  var am = await menuNow();
  ok('a dataset inside a group: no Normalise of its own', am && !am.some(function (x) { return x.t === 'Normalise'; }), JSON.stringify(am));
  await esc();

  console.log('-- a move keeps the setting, translated');
  await page.hover(rowA + ' .m2-ov-line'); await page.click(rowA + ' .m2-ov-dots'); await settle(page, 300); await pick('Take out of group');
  var ol = await lineOf('#m2-info .m2-ov-list > .m2-ov-set[data-file="time-course.csv"][data-set="0"]');
  ok('taken out of a group on a shared scale: "' + SEP + '" on its own line', ol && ol.text === SEP, JSON.stringify(ol));
  await openLine(G); await pick(NONE);
  await page.hover(rowB + ' .m2-ov-line'); await page.click(rowB + ' .m2-ov-dots'); await settle(page, 300); await pick('Take out of group');
  ol = await lineOf('#m2-info .m2-ov-list > .m2-ov-set[data-file="time-course.csv"][data-set="1"]');
  ok('taken out of a group already normalised: "' + NONE + '" kept', ol && ol.text === NONE, JSON.stringify(ol));

  console.log('-- kept over a reload');
  await load();
  ok('the choices kept over a reload', (await lineOf(G)).text === NONE && (await lineOf(P)).text === NONE && (await lineOf(L)).text === SEP);

  console.log('-- a dataset of zeros');
  await add(zz);
  M = await methods();
  ok('the legend window says "All values are 0 in knockdown.csv: drawn white."', M.indexOf('All values are 0 in knockdown.csv: drawn white.') >= 0, JSON.stringify(M));

  ok('no page error', !errs.length, errs.join(' | '));
  if (local) ok('every hunk routed in', !missed, missed + ' missed');
  await b.close();
  console.log(bad ? bad + ' wrong' : 'all ok');
  process.exit(bad ? 1 : 0);
})().catch(function (e) { console.error(e); process.exit(1); });
