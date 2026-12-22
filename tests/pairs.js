// The table of pairs (atlas-app.html PAIRS; book/settings-dependencies.md, its specification; notes/settings-logic-build.md,
// piece 5), read from the page and checked as it stands, so a row added to the table is tested with no new test:
//   1. every tick box is paired: each tick box of Settings' Notation (data-w, data-n) and of the edit panel's Notation
//      fold (data-pair) is named in the table, and each limit (sbgn, cdc) has a row against every other one of them and
//      against fan, bead and ring ("independent" and "undecided" are rows too); a tick box elsewhere in Settings is one
//      of those listed here as not notation; a row's effect is one the readers know;
//   2. each when set alone (Settings' limits, the map's own Strict SBGN and CellDesigner compatible, the Activity Flow
//      tab, which on this Process Description map changes nothing the table holds) and each target checked where it shows: the edit panel (hide: not shown; pale: not clickable; set: ticked,
//      not clickable, its hover naming Settings, Environment), Settings (a held row ticked and pale), drawing (fan: the
//      AND gate's hover names several lines out; bead: Put on line on a process; ring: Add circle on empty space); a
//      target the table does not touch under that when is as it was with none;
//   3. every when taken back: each target as it was.
// On colour-glycolysis-sbgn (kept for tests), which breaks neither limit. Nothing is saved (no token). No script error.
//   node tests/pairs.js [base address] [viewer folder: its editor, renderers and page served in place of the site's]
var { chromium } = require('playwright'), fs = require('fs'), path = require('path'), cp = require('child_process');
var settle = require('./lib/settle.js');   // waits for the page's pending work, the fixed time its limit
var OM = require('./lib/open-map.js'), argv = process.argv.slice(2).filter(function (a) { return !/^--/.test(a); });
var base = argv[0] || 'https://viewer-source.github.io/', local = argv[1];
var TIP = 'Set in Settings, Preferred environment';
var EFFECTS = ['hide', 'pale', 'refuse', 'set', 'independent', 'undecided'];
var LIMITS = ['sbgn', 'cdc'], DRAWN = ['fan', 'bead', 'ring'];
var IMPLIES = { withinSbgn: ['sbgn'], withinCdc: ['cdc'] };   // Settings' limit puts the map's limit in force (create.js sbgnStrict, compat)
// Settings' tick boxes outside Notation: not notation, so no row (a new one fails until it is listed here or paired)
var NOT_NOTATION = ['m2-set-grab', 'm2-set-formats', 'm2-set-cgrid', 'rm:bar', 'rm:site', 'rm:safari'];
(async function () {
  var b = await chromium.launch(), bad = 0, errs = [];
  var ok = function (what, v, more) { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + what + (more && !v ? '  ' + more : '')); };
  var page = await b.newPage({ viewport: { width: 1400, height: 900 } });
  page.on('pageerror', function (e) { errs.push(e.message); });
  if (local) {   // the working tree's editor, renderers and page (its hunks applied to the page served)
    var ed = require('./editor-now.js')(local);
    await page.route('**/editor/editor.js*', function (r) { r.fulfill({ status: 200, contentType: 'application/javascript', body: ed }); });
    await page.route('**/renderers/converter/*.js*', function (r) { var f = path.join(local, 'renderers/converter', new URL(r.request().url()).pathname.split('/').pop()); if (fs.existsSync(f)) r.fulfill({ status: 200, contentType: 'application/javascript', body: fs.readFileSync(f, 'utf8') }); else r.continue(); });
    var d = cp.execFileSync('git', ['diff', '-U2', process.env.REV || 'HEAD', '--', '_includes/atlas-app.html'], { cwd: local, maxBuffer: 1 << 26 }).toString();
    var hunks = d.split(/\n(?=@@ )/).slice(1).map(function (h) {
      var o = [], n = [];
      h.split('\n').slice(1).forEach(function (l) { if (l[0] === ' ') { o.push(l.slice(1)); n.push(l.slice(1)); } else if (l[0] === '-') o.push(l.slice(1)); else if (l[0] === '+') n.push(l.slice(1)); });
      return [o.join('\n'), n.join('\n')]; });
    await page.route(function (u) { return u.href.split('#')[0] === base.split('#')[0]; }, async function (r) {
      var res = await r.fetch(), t = await res.text(), miss = 0;
      hunks.forEach(function (h) { if (t.indexOf(h[0]) >= 0) t = t.replace(h[0], function () { return h[1]; }); else miss++; });
      var src = fs.readFileSync(path.join(local, '_includes/atlas-app.html'), 'utf8'), A = '<div class="m2-set-not"', Z = '<div class="m2-set-edit"';   // Settings, Notation as the source has it: Jekyll's line matches no hunk
      var ns = src.slice(src.indexOf(A), src.indexOf(Z, src.indexOf(A))), a = t.indexOf(A), z = t.indexOf(Z, a);
      if (a >= 0 && z > a && ns) t = t.slice(0, a) + ns + t.slice(z);
      if (miss) console.log('note: ' + miss + ' of ' + hunks.length + ' hunks of the page not applied');
      r.fulfill({ response: res, body: t, headers: Object.assign({}, res.headers(), { 'content-type': 'text/html; charset=utf-8' }) }); });
  }
  await page.goto(base, { waitUntil: 'load' });
  await page.evaluate(function () { localStorage.clear(); localStorage.setItem('atlas-edit-level', 'full'); localStorage.setItem('atlas-ed-notation-open', 'on'); });
  await page.reload({ waitUntil: 'load' });
  var id = await OM.resolve(page, base, 'colour-glycolysis-sbgn'); await OM.byAddress(page, base, id);
  await page.waitForSelector('.m2-ri[data-win="edit"]', { timeout: 60000 });
  if (!(await page.evaluate(function () { return !!(window.m2EditNow && window.m2EditNow()); }))) await page.click('.m2-ri[data-win="edit"]');
  await page.waitForFunction(function () { var n = window.m2EditNow && window.m2EditNow(); return !!n && !!n.text && !!window.sbgn_edit; }, null, { timeout: 60000 }); await settle(page, 2500);

  // 1. every tick box paired
  var T = await page.evaluate(function () { return window.m2PairsTable ? window.m2PairsTable() : null; });
  ok('1. the table of pairs read from the page', Array.isArray(T) && T.length > 0);
  if (!T) { await b.close(); console.log((bad ? bad + ' WRONG' : 'all ok')); process.exit(1); }
  var boxes = await page.evaluate(function () {
    var set = Array.prototype.map.call(document.querySelectorAll('#m2-setwin input[type="checkbox"]'), function (i) {
      var not = !!i.closest('.m2-set-not'), rm = i.closest('[data-rm]');
      return { not: not, key: i.dataset.w || i.dataset.n || null, name: i.id || (rm ? 'rm:' + rm.getAttribute('data-rm') : '?' + (i.closest('label') || i).textContent.trim()) };
    });
    var fold = document.querySelector('#m2-editwin .m2-ed-pfoldin') || document.querySelector('.m2-ed-pfoldin');
    var pan = fold ? Array.prototype.map.call(fold.querySelectorAll('input[type="checkbox"]'), function (i) { return { key: i.dataset.pair || null, name: (i.closest('label') || i).textContent.trim() }; }) : null;
    return { set: set, pan: pan };
  });
  ok('1. the edit panel’s Notation fold found', !!boxes.pan && boxes.pan.length > 0);
  var named = {}; T.forEach(function (r) { named[r[0]] = 1; named[r[1]] = 1; });
  var bad1 = T.filter(function (r) { return r.length !== 3 || EFFECTS.indexOf(r[2]) < 0; });
  ok('1. every row [when, target, effect], its effect one of ' + EFFECTS.join(', '), !bad1.length, JSON.stringify(bad1));
  var ticks = {};
  boxes.set.filter(function (x) { return !x.not; }).forEach(function (x) { ok('1. Settings’ tick box ' + x.name + ' outside Notation is listed as not notation', NOT_NOTATION.indexOf(x.name) >= 0); });
  boxes.set.filter(function (x) { return x.not; }).forEach(function (x) {
    ok('1. Settings, Notation: tick box ' + x.name + ' has a key (data-w or data-n)', !!x.key);
    if (x.key) ticks[x.key] = 1;
  });
  (boxes.pan || []).forEach(function (x) {
    ok('1. edit panel, Notation: tick box "' + x.name + '" has a key (data-pair)', !!x.key);
    if (x.key) ticks[x.key] = 1;
  });
  Object.keys(ticks).forEach(function (k) { ok('1. tick box ' + k + ' named in the table', !!named[k]); });
  LIMITS.forEach(function (w) {
    Object.keys(ticks).concat(DRAWN).filter(function (t) { return t !== w; }).forEach(function (t) {
      var rs = T.filter(function (r) { return r[0] === w && r[1] === t; });
      ok('1. ' + w + ' against ' + t + ': decided (' + (rs.map(function (r) { return r[2]; }).join(', ') || 'no row') + ')', rs.length > 0);
    });
  });
  var und = T.filter(function (r) { return r[2] === 'undecided'; });
  if (und.length) console.log('note: undecided: ' + und.map(function (r) { return r[0] + ' against ' + r[1]; }).join('; '));

  // what each target shows now: the edit panel's row, Settings' row, and whether drawing offers it
  var spots = await page.evaluate(function () {
    var SE = window.sbgn_edit, s = window.m2EditState(), g = null; Object.keys(s).forEach(function (k) { if (s[k] && typeof s[k].text === 'string') g = s[k].text; });
    var d = new DOMParser().parseFromString(g, 'text/xml'), proc = null;
    Array.prototype.forEach.call(d.getElementsByTagName('node'), function (n) {
      var el = document.querySelector('#m2-img [data-n="' + n.getAttribute('id') + '"]');
      if (proc || !el || !SE.beadCan(g, n.getAttribute('id'), {})) return;
      var r = el.getBoundingClientRect();
      if (r.left > 420 && r.right < 1050 && r.top > 150 && r.bottom < 750 && r.width > 6) proc = [r.left + r.width / 2, r.top + r.height / 2];
    });
    var W = document.getElementById('m2-img').getBoundingClientRect(), all = Array.prototype.map.call(document.querySelectorAll('#m2-img [data-n], #m2-img [data-e]'), function (e) { return e.getBoundingClientRect(); }), empty = null;
    for (var y = W.top + 120; y < W.bottom - 60 && !empty; y += 23) for (var x = W.left + 120; x < W.right - 120 && !empty; x += 23)
      if (!all.some(function (r) { return x > r.left - 25 && x < r.right + 25 && y > r.top - 25 && y < r.bottom + 25; })) empty = [x, y];
    return { proc: proc, empty: empty };
  });
  ok('2. a process with one line in and one out, and an empty spot, found on screen', !!spots.proc && !!spots.empty, JSON.stringify(spots));
  var menuAt = async function (p) { await page.keyboard.press('Escape'); await page.mouse.click(p[0], p[1], { button: 'right' }); await settle(page, 400);
    var m = await page.$$eval('.m2-cx button', function (l) { return l.map(function (x) { return x.textContent.replace(/[⌘].*$|Ctrl\+.*$/, '').trim(); }); });
    await page.keyboard.press('Escape'); await settle(page, 200); return m; };
  var look = async function () {
    var o = await page.evaluate(function () {
      var pan = {}, set = {}, fold = document.querySelector('#m2-editwin .m2-ed-pfoldin') || document.querySelector('.m2-ed-pfoldin');
      Array.prototype.forEach.call(fold.querySelectorAll('input[data-pair]'), function (i) {
        var blk = i.closest('.m2-ed-pblk'), sec = i.closest('.m2-ed-psec'), l = i.closest('label');
        var shown = !!blk && !blk.hidden && !(sec && sec.hidden) && !!blk.getClientRects().length;
        pan[i.dataset.pair] = { shown: shown, ticked: i.checked, pale: i.disabled && blk.classList.contains('m2-ed-poff'), tip: l ? l.title : '' };
      });
      Array.prototype.forEach.call(document.querySelectorAll('#m2-setwin .m2-set-not input[data-n], #m2-setwin .m2-set-not input[data-w]'), function (i) {
        var r = i.closest('.m2-set-nrow');
        set[i.dataset.n || i.dataset.w] = { ticked: i.checked, pale: !!r && r.classList.contains('m2-set-npale') };
      });
      var g = document.querySelector('#m2-editwin [data-make="and"]') || document.querySelector('[data-make="and"]');
      return { pan: pan, set: set, fan: g ? /several lines out/.test(g.title) : null };
    });
    o.bead = spots.proc ? (await menuAt(spots.proc)).indexOf('Put on line (experimental)') >= 0 : null;
    o.ring = spots.empty ? (await menuAt(spots.empty)).indexOf('Add circle (experimental)') >= 0 : null;
    return o;
  };
  var effects = function (whens, target) {   // the effects the table gives target where whens hold
    var e = {}; T.forEach(function (r) { if (r[1] === target && whens.indexOf(r[0]) >= 0) e[r[2]] = true; }); return e;
  };
  var base0 = await look();
  ok('2. with no when: every panel tick box read', Object.keys(base0.pan).length === (boxes.pan || []).length, JSON.stringify(Object.keys(base0.pan)));
  ok('2. with no when: the AND gate in the palette, Put on line and Add circle read', base0.fan != null && base0.bead != null && base0.ring != null, JSON.stringify([base0.fan, base0.bead, base0.ring]));
  ok('2. with no when: no panel row pale or held', Object.keys(base0.pan).every(function (k) { return !base0.pan[k].pale && base0.pan[k].tip !== TIP; }), JSON.stringify(base0.pan));
  ok('2. with no when: several lines out, Put on line and Add circle offered', base0.fan && base0.bead && base0.ring);

  var blur = function () { return page.evaluate(function () { if (document.activeElement) document.activeElement.blur(); }); };
  var undo = async function () { await page.keyboard.press('Escape'); await blur(); await page.keyboard.press('Control+z'); };
  var WHENS = {   // how each when is set alone, and taken back
    withinSbgn: { on: function () { return page.evaluate(function () { document.querySelector('#m2-setwin input[data-w="sbgn"]').click(); }); }, off: undo },   // undone: what Strict SBGN set with it (its held values) goes too
    withinCdc: { on: function () { return page.evaluate(function () { document.querySelector('#m2-setwin input[data-w="cdc"]').click(); }); }, off: undo },
    sbgn: { own: 'sbgn', on: function () { return page.evaluate(function () { document.querySelector('#m2-editwin .m2-ed-psbgn input').click(); }); }, off: undo },
    cdc: { own: 'cdc', on: function () { return page.evaluate(function () { document.querySelector('#m2-editwin .m2-ed-pcdc input').click(); }); }, off: undo },
    af: { on: function () { return page.evaluate(function () { document.querySelector('#m2-editwin [data-lang="af"]').click(); }); }, off: function () { return page.evaluate(function () { document.querySelector('#m2-editwin [data-lang="pd"]').click(); }); } }
  };
  var asWas = function (a, b) { return JSON.stringify(a) === JSON.stringify(b); };
  for (var w of Object.keys(WHENS)) {
    var W = WHENS[w], all = w === 'af' ? [] : [w].concat(IMPLIES[w] || []);   // the AF tab on this Process Description map: the map stays PD, so no af row holds (create.js mapLang); the af rows on an Activity Flow map: limits-by-map.js
    var setAll = all.filter(function (x) { return x === 'sbgn' || x === 'cdc'; }).filter(function () { return /^within/.test(w); });   // Settings reads its own limits only
    await W.on(); await settle(page, 900);
    var o = await look();
    Object.keys(base0.pan).forEach(function (t) {
      if (t === W.own) return;   // the tick just clicked
      var e = effects(all, t), p = o.pan[t], p0 = base0.pan[t], say = '2. ' + w + ': the panel’s ' + t;
      if (e.hide) ok(say + ' hidden (hide)', !p.shown, JSON.stringify(p));
      else if (e.set) ok(say + ' ticked, not clickable, hover "' + TIP + '" (set)', p.shown && p.ticked && p.pale && p.tip === TIP, JSON.stringify(p));
      else if (e.pale) ok(say + ' not clickable (pale)', p.shown && p.pale, JSON.stringify(p));
      else ok(say + ' as with no when', p.shown === p0.shown && p.pale === p0.pale && p.tip === p0.tip, JSON.stringify([p, p0]));
    });
    Object.keys(base0.set).forEach(function (t) {
      if (w === 'withinSbgn' && t === 'sbgn' || w === 'withinCdc' && t === 'cdc') return;   // the limit just ticked
      var e = effects(setAll, t), s = o.set[t], s0 = base0.set[t], say = '2. ' + w + ': Settings’ ' + t;
      if (e.hide || e.pale) ok(say + ' ticked and pale (' + (e.hide ? 'hide' : 'pale') + ')', s.ticked && s.pale, JSON.stringify(s));
      else ok(say + ' as with no when', asWas(s, s0), JSON.stringify([s, s0]));
    });
    DRAWN.forEach(function (t) {
      var e = effects(all, t), say = '2. ' + w + ': ' + { fan: 'a gate’s several lines out', bead: 'Put on line', ring: 'Add circle' }[t];
      if (o[t] == null) { ok(say + ' read', w === 'af' && t === 'fan', 'not found'); return; }   // the AF palette's gates may differ
      if (e.refuse) ok(say + ' not offered (refuse)', o[t] === false);
      else ok(say + ' offered as with no when', o[t] === base0[t]);
    });
    await W.off(); await settle(page, 900);
    var o2 = await look();
    ok('3. ' + w + ' taken back: the panel, Settings and drawing as with no when', asWas(o2.pan, base0.pan) && asWas(o2.set, base0.set) && o2.fan === base0.fan && o2.bead === base0.bead && o2.ring === base0.ring,
      JSON.stringify({ pan: o2.pan, set: o2.set, d: [o2.fan, o2.bead, o2.ring] }));
  }
  ok('no script error', !errs.length, errs.join(' | '));
  await b.close();
  console.log(bad ? bad + ' WRONG' : 'all ok');
  process.exit(bad ? 1 : 0);
})().catch(function (e) { console.error(e); process.exit(1); });
