// The panels' text buttons in the drop-downs' look (book viewer/interface-recipe-3, fix 1; its built step 4): on an SBGN-ML
// map (Glycolysis) and a CellDesigner map (iNOS pathway) of the demo, Settings and the Edit window are opened and every
// text button in sight (.m2-ui-text: Upload, Switch where maps are saved, Edit right-click menus, the two-way switches) is read against the drop-down
// of the same window: its text colour, its edge colour, its height and its corners must be the drop-down's; a silent action
// (.m2-ui-silent, the experiment of book viewer/button-highlights-1) has no edge and no fill at rest instead of the edge. A chosen side
// of a Settings switch is blue, the written exception (tests/recipe-exceptions.tsv): its colours are not read, its height
// and corners are. A joined switch's inner corners are square on purpose: only its outer corners are read.
// Steps 4 and 5 too: Settings' order and Map size row, section names in the list's folder grey, names of items in one grey
// in Settings and the Edit window, an Edit tick in #5f6368, no Angle step, the search field framed as a drop-down, Overlays
// with no cross in its head. The layout of step 3 is read with it: Settings' controls start at one place (the label column), the Edit tools on one
// line with the ? last, Grid size, Style and Colours start at one place. No script error.
//   node tests/panel-buttons-look.js [base address] [viewer folder: its editor and page's changes served in place of the site's]
var { chromium } = require('playwright'), fs = require('fs'), path = require('path');
var settle = require('./lib/settle.js'), OM = require('./lib/open-map.js'), hunks = require('./lib/page-hunks.js');
var argv = process.argv.slice(2).filter(function (a) { return !/^--/.test(a); });
var base = argv[0] || 'https://viewer-source.github.io/', local = argv[1];
var MAPS = [['fncvwrqj', 'SBGN-ML', 'Glycolysis'], ['pgrxmagx', 'CellDesigner', 'iNOS pathway']];
(async function () {
  var b = await chromium.launch(), bad = 0, errs = [];
  var ok = function (what, v, more) { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + what + (more && !v ? '  ' + more : '')); };
  var page = await b.newPage({ viewport: { width: 1400, height: 900 } });
  page.on('pageerror', function (e) { errs.push(e.message); });
  if (local) {   // the working tree's editor and the page's changes (atlas-app.html and recipe.css, its hunks applied to the page served)
    var ed = require('./editor-now.js')(local), H = hunks(local, process.env.REV), cp = require('child_process');
    var R0 = cp.execFileSync('git', ['show', (process.env.REV || 'HEAD') + ':./_includes/recipe.css'], { cwd: local }).toString(), R1 = fs.readFileSync(path.join(local, '_includes/recipe.css'), 'utf8');
    if (R0 !== R1) H.unshift([R0.trim(), R1.trim()]);   // recipe.css is put into the page whole: replaced whole
    await page.route('**/editor/editor.js*', function (r) { r.fulfill({ status: 200, contentType: 'application/javascript', body: ed }); });
    await page.route(function (u) { return u.href.split('#')[0] === base.split('#')[0]; }, async function (r) {
      var res = await r.fetch(), t = await res.text(), miss = 0;
      H.forEach(function (h) { if (t.indexOf(h[0]) >= 0) t = t.replace(h[0], function () { return h[1]; }); else miss++; });
      if (miss) console.log('note: ' + miss + ' of ' + H.length + ' hunks of the page not applied');
      r.fulfill({ response: res, body: t, headers: Object.assign({}, res.headers(), { 'content-type': 'text/html; charset=utf-8' }) }); });
  }
  // the look of an element: text colour, edge colour, height, its four corners
  var look = function (sel, ref) { return page.evaluate(function (a) {
    var L = function (e) { var s = getComputedStyle(e); return { text: s.color, edge: s.borderTopColor, h: Math.round(e.getBoundingClientRect().height * 10) / 10,
      c: [s.borderTopLeftRadius, s.borderTopRightRadius, s.borderBottomRightRadius, s.borderBottomLeftRadius], left: Math.round(e.getBoundingClientRect().left),
      name: e.textContent.trim(), on: e.classList.contains('m2-on'), silent: e.classList.contains('m2-ui-silent'), bg: s.backgroundColor, first: !e.previousElementSibling, last: !e.nextElementSibling,
      joined: !!e.closest('#m2-setwin .m2-set-row:not(.m2-set-one)') }; };
    var r = document.querySelector(a[1]);
    return { ref: r && r.offsetParent ? L(r) : null, all: Array.from(document.querySelectorAll(a[0])).filter(function (e) { return e.offsetParent; }).map(L) };
  }, [sel, ref]); };
  var compare = function (where, R) {
    ok(where + ': a drop-down to compare with', !!R.ref);
    ok(where + ': text buttons in sight', R.all.length > 0);
    if (!R.ref) return;
    R.all.forEach(function (x) {
      var miss = [];
      if (!x.on && x.text !== R.ref.text) miss.push('text ' + x.text + ' (drop-down ' + R.ref.text + ')');
      if (x.silent) { if (x.edge !== 'rgba(0, 0, 0, 0)' || x.bg !== 'rgba(0, 0, 0, 0)') miss.push('a silent action framed or filled at rest: edge ' + x.edge + ', fill ' + x.bg); }
      else if (!x.on && x.edge !== R.ref.edge) miss.push('edge ' + x.edge + ' (drop-down ' + R.ref.edge + ')');
      if (Math.abs(x.h - R.ref.h) > .6) miss.push('height ' + x.h + ' (drop-down ' + R.ref.h + ')');
      var outer = x.joined ? (x.first ? [0, 3] : x.last ? [1, 2] : []) : [0, 1, 2, 3];
      outer.forEach(function (i) { if (x.c[i] !== R.ref.c[0]) miss.push('corner ' + i + ' ' + x.c[i] + ' (drop-down ' + R.ref.c[0] + ')'); });
      ok(where + ': "' + x.name + '" in the drop-downs\u2019 look', !miss.length, miss.join('; '));
    });
  };
  for (var m = 0; m < MAPS.length; m++) {
    var M = MAPS[m], at = M[1] + ' (' + M[2] + ')';
    await page.goto('about:blank'); await OM.byAddress(page, base, M[0]);
    if (!m) { await page.evaluate(function () { localStorage.setItem('atlas-edit-level', 'full'); }); await OM.byAddress(page, base, M[0]); }
    await page.waitForSelector('.m2-ri[data-win="edit"]', { timeout: 30000 }); await settle(page, 1500);
    // Settings
    await page.click('.m2-ri[data-win="set"], .m2-ri[title="Settings"]'); await settle(page, 800);
    var SL = await look('#m2-setwin .m2-ui-text', '#m2-set-theme');
    if (SL.all.length) compare(at + ', Settings', SL);   // none in sight since Edit right-click menus moved to the developer window; any that comes back is compared
    else ok(at + ', Settings: no text button in sight (Edit right-click menus in the developer window)', !(await page.$('#m2-set-menus')));
    var S = await page.evaluate(function () {
      var x = function (s) { var e = document.querySelector(s); return e && e.offsetParent ? Math.round(e.getBoundingClientRect().left) : null; };
      var t = document.querySelector('#m2-setwin .m2-set-tools .m2-set-title');
      return { title: t ? t.textContent : '', theme: x('#m2-set-theme'), env: x('#m2-set-within'), side: x('#m2-set-side'), bar: x('#m2-set-bar'), comp: x('#m2-set-pad-comp'),
        envName: (document.querySelector('#m2-setwin .m2-set-env > span') || {}).textContent };
    });
    ok(at + ', Settings: its title, Settings, beside the ?', S.title === 'Settings', S.title);
    ok(at + ', Settings: Environment named so, in its drop-down\u2019s row', S.envName === 'Environment', S.envName);
    var starts = [S.theme, S.env, S.side, S.bar, S.comp].filter(function (v) { return v !== null; });
    ok(at + ', Settings: every drop-down and switch starts at one place (' + starts.length + ' read)', starts.length >= 3 && starts.every(function (v) { return Math.abs(v - starts[0]) <= 1; }), starts.join());
    // steps 4 and 5 (book viewer/interface-recipe-4, -5): the order, Map size on one row, the greys, no Angle step, the search field's frame
    var F = await page.evaluate(function () {
      var w = document.getElementById('m2-setwin'), c = function (e) { return e ? getComputedStyle(e).color : null; };
      var order = Array.from(w.children).map(function (e) { var m = (e.className || '').match(/m2-set-(sizerow|disp|list|gest|not|edit|menus|notices)\b/); return m ? m[1] : null; }).filter(Boolean);
      var row = w.querySelector('.m2-set-sizerow'), parts = row ? Array.from(row.children).map(function (e) { var r = e.getBoundingClientRect(); return r.top + r.height / 2; }) : [];
      var disp = Array.from(w.querySelectorAll('.m2-set-disp > *')).filter(function (e) { return e.offsetParent; }).map(function (e) { return e.className.replace(/.*m2-set-(bar|side|names|k)\b.*/, '$1'); });
      var grp = document.querySelector('#m2-list .m2-group'), s = document.getElementById('m2-search'), sel = document.getElementById('m2-set-theme');
      return { order: order.join(), oneRow: parts.length === 3 && Math.max.apply(null, parts) - Math.min.apply(null, parts) < 3, ticks: !!w.querySelector('.m2-set-ticks'), disp: disp.join(),
        section: c(w.querySelector('.m2-set-disp > .m2-set-k')), folder: c(grp), name: c(w.querySelector('.m2-set-env > span')), angle: !!document.getElementById('m2-set-cang') || !!document.getElementById('m2-set-circles'),
        search: s ? [getComputedStyle(s).borderTopColor, getComputedStyle(s).borderTopLeftRadius] : null, dd: [getComputedStyle(sel).borderTopColor, getComputedStyle(sel).borderTopLeftRadius] };
    });
    ok(at + ', Settings: Map size, Display, List, Gestures, Notation, Editing, Warnings (Menus in the developer window)', /^sizerow,disp,list,gest,not,edit(,notices)?$/.test(F.order), F.order);
    ok(at + ', Settings: Display holds Theme, then Icons, then Annotations', /^k,names,bar,side$/.test(F.disp), F.disp);
    ok(at + ', Settings: Map size on one row, no marks under it', F.oneRow && !F.ticks, JSON.stringify(F));
    ok(at + ', Settings: section names in the list\u2019s folder grey', !!F.folder && F.section === F.folder, F.section + ' / ' + F.folder);
    ok(at + ', Settings: no Angle step, no Circles line', !F.angle);
    ok(at + ', the search field in the drop-downs\u2019 edge and corners', F.search && F.search[0] === F.dd[0] && F.search[1] === F.dd[1], JSON.stringify([F.search, F.dd]));
    var nameSet = F.name;
    await page.click('.m2-ri[data-win="set"], .m2-ri[title="Settings"]'); await settle(page, 500);
    // the Edit window
    if (!(await page.$('#m2-editwin .m2-ed-palette:visible'))) await page.click('.m2-ri[data-win="edit"]');
    await page.waitForSelector('#m2-editwin .m2-ed-pmap .m2-ed-pdd', { state: 'visible', timeout: 30000 }); await settle(page, 1000);
    var E = await look('#m2-editwin .m2-ui-text', '#m2-editwin .m2-ed-pmap .m2-ed-pdd');
    ok(at + ', Edit: Switch where maps are saved in sight, the window\u2019s width', E.all.some(function (x) { return x.name === 'Switch where maps are saved'; }) && await page.$eval('#m2-ed-gh-off', function (e) { var p = e.parentNode.getBoundingClientRect(), r = e.getBoundingClientRect(), s = getComputedStyle(e.parentNode); return Math.abs(r.width - (p.width - parseFloat(s.paddingLeft) - parseFloat(s.paddingRight))) < 2 || Math.abs(r.width - parseFloat(getComputedStyle(e.parentNode.querySelector('.m2-ed-tools')).width)) < 2; }));
    if (M[1] === 'CellDesigner') ok(at + ', Edit: Upload in sight', E.all.some(function (x) { return x.name === 'Upload'; }));
    compare(at + ', Edit', E);
    var T = await page.evaluate(function () {
      var tools = Array.from(document.querySelectorAll('#m2-editwin .m2-ed-tools .m2-ui-sign')).filter(function (e) { return e.offsetParent; });
      var tops = tools.map(function (e) { return Math.round(e.getBoundingClientRect().top); }), x = function (e) { return e && e.offsetParent ? Math.round(e.getBoundingClientRect().left) : null; };
      var rail = Array.from(document.querySelectorAll('#m2-rail .m2-ri')).filter(function (e) { return e.offsetParent; }).map(function (e) { return Math.round(e.getBoundingClientRect().top); });
      return { tops: tops, rail: rail, lastId: tools.length ? tools[tools.length - 1].id : '', grid: x(document.getElementById('m2-ed-gsize')),
        rows: Array.from(document.querySelectorAll('#m2-editwin .m2-ed-pmap tr[data-k]')).filter(function (r) { return r.offsetParent && r.querySelector('.m2-ed-pdd'); }).map(function (r) { return x(r.querySelector('.m2-ed-pdd')); }) };
    });
    ok(at + ', Edit: the tools wrap as the icons on top do (' + T.tops.length + ' tools, ' + T.rail.length + ' icons)', T.tops.length >= 6 && T.tops.every(function (v, i) { return i === 0 || v >= T.tops[i - 1]; }) && T.tops.filter(function (v) { return v === T.tops[0]; }).length === Math.min(T.tops.length, T.rail.filter(function (v) { return v === T.rail[0]; }).length), T.tops.join() + ' / ' + T.rail.join());
    ok(at + ', Edit: the ? at the line\u2019s end', T.lastId === 'm2-ed-help', T.lastId);
    var G = await page.evaluate(function () {
      var th = Array.from(document.querySelectorAll('#m2-editwin .m2-ed-pmap tr[data-k] th')).filter(function (e) { return e.offsetParent; })[0], cb = document.querySelector('#m2-editwin input[type="checkbox"]');
      return { name: th ? getComputedStyle(th).color : null, tick: cb ? getComputedStyle(cb).accentColor : null };
    });
    ok(at + ', the names in one grey in Settings and the Edit window (' + G.name + ')', !!G.name && G.name === nameSet, G.name + ' / ' + nameSet);
    ok(at + ', Edit: a ticked box in #5f6368', G.tick === 'rgb(95, 99, 104)', String(G.tick));
    var cols = [T.grid].concat(T.rows).filter(function (v) { return v !== null; });
    ok(at + ', Edit: Grid size, Style and Colours start at one place', cols.length >= 3 && cols.every(function (v) { return Math.abs(v - cols[0]) <= 1; }), cols.join());
  }
  // Overlays: no cross in its head, the + at the end of the title row, the drop zone's own cross
  await page.click('.m2-ri[data-win="plug"]'); await page.waitForSelector('#m2-info .m2-ov-head', { timeout: 30000 }); await settle(page, 800);
  var O = await page.evaluate(function () {
    var h = document.querySelector('#m2-info > .m2-info-head'), x = h && h.querySelector(':scope > .m2-info-close'), plus = h && h.querySelector('.m2-ov-add'), hr = h.getBoundingClientRect(), pr = plus && plus.getBoundingClientRect();
    return { cross: !!x && !!x.offsetParent, plusEnd: !!pr && hr.right - pr.right < 12, dropX: !!document.querySelector('#m2-info .m2-ov-drop .m2-ov-drop-x') };
  });
  ok('Overlays: no cross in the head, the + at the row\u2019s end, the drop zone with its own cross', !O.cross && O.plusEnd && O.dropX, JSON.stringify(O));
  await page.click('.m2-ri[data-win="plug"]'); await settle(page, 500);
  ok('Overlays: closed by its icon', await page.evaluate(function () { return !document.querySelector('#m2-info .m2-ov-head'); }));
  ok('no script error', !errs.length, errs.join(' | '));
  await b.close();
  console.log(bad ? bad + ' WRONG' : 'all ok');
  process.exit(bad ? 1 : 0);
})().catch(function (e) { console.error(e); process.exit(2); });
