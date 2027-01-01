// Select all of this kind by the kind drawn: on a CellDesigner map from outside (Autophagy,
// MINERVA's quick set, added by Add map from file), Select all of this kind on ITPR1, the file's one receptor, selects
// the receptors only, and on a generic protein the generic proteins only (no receptor, ion channel or truncated
// protein among them). Nothing is saved (no token).
//   node tests/cd-kind-select.js <the site's data folder> [base] [viewer folder: its editor routed in]
var settle = require('./lib/settle.js'), OM = require('./lib/open-map.js');
var { chromium } = require('playwright'), path = require('path');
var argv = process.argv.slice(2), data = argv[0], base = argv[1] || 'https://viewer-source.github.io/', local = argv[2];
var FILE = path.join(data || '.', 'test-maps', 'sets', 'quick', 'Autophagy.xml');
(async function () {
  var b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1400, height: 900 } }), bad = 0, errs = [];
  var ok = function (what, v, more) { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + what + (more && !v ? '  ' + more : '')); };
  p.on('pageerror', function (e) { errs.push(e.message); });
  if (local) { var ed = require('./editor-now.js')(local); await p.route(/\/editor\/editor\.js/, function (r) { r.fulfill({ contentType: 'application/javascript', body: ed }); }); }
  await OM.byFile(p, base, FILE); await settle(p, 2000);
  await p.click('.m2-ri[data-win="edit"]');
  await p.waitForFunction(function () { var n = window.m2EditNow && window.m2EditNow(); return !!n && !!n.text; }, null, { timeout: 90000 }); await settle(p, 4000);
  var t = await p.evaluate(function () { return window.m2EditNow().text; });
  // the aliases of each protein type, from the file: alias -> type
  var type = {}, prot = {};
  (t.match(/<celldesigner:protein [^>]*>/g) || []).forEach(function (x) { prot[/\sid="([^"]+)"/.exec(x)[1]] = (/\stype="([^"]+)"/.exec(x) || [])[1] || 'GENERIC'; });
  var spRef = {};   // species and a complex's included species: their protein's type
  (t.match(/<(?:celldesigner:)?species [\s\S]*?<\/(?:celldesigner:)?species>/g) || []).forEach(function (s) { var id = /\sid="([^"]+)"/.exec(s)[1], r = /<celldesigner:proteinReference>([^<]+)</.exec(s); if (r) spRef[id] = prot[r[1]]; });
  (t.match(/<celldesigner:(?:speciesAlias|complexSpeciesAlias) [^>]*>/g) || []).forEach(function (a) { var id = /\sid="([^"]+)"/.exec(a)[1], sp = /\sspecies="([^"]+)"/.exec(a)[1]; if (spRef[sp]) type[id] = spRef[sp]; });
  async function selectKind(label) {
    var X = await p.evaluate(function (s) {
      var R = new RegExp(s), v = document.getElementById('m2-view').getBoundingClientRect();
      var g = [].slice.call(document.querySelectorAll('#m2-img [data-n]')).filter(function (g) { return g.getAttribute('data-n').indexOf('__') < 0 && R.test((g.textContent || '').trim()); })[0];
      if (!g) return null;
      g.scrollIntoView && 0; var r = g.getBoundingClientRect(); return { id: g.getAttribute('data-n'), x: r.left + r.width / 2, y: r.top + r.height / 2, inView: r.left > v.left && r.right < v.right && r.top > v.top && r.bottom < v.bottom };
    }, label);
    if (!X) return null;
    await p.keyboard.press('Escape'); await p.mouse.click(X.x, X.y, { button: 'right' }); await settle(p, 500);
    var bt = await p.$$('.m2-cx button'), hit = false;
    for (var x of bt) { if ((await x.textContent()).trim().indexOf('Select all of this kind') === 0) { await x.click(); hit = true; break; } }
    await settle(p, 800);
    return { id: X.id, hit: hit, sel: await p.evaluate(function () { return window.m2EditSel(); }) };
  }
  var r = await selectKind('^ITPR1$');
  ok('ITPR1 found and its menu has Select all of this kind', !!r && r.hit, JSON.stringify(r && { id: r.id, hit: r.hit }));
  if (r) {
    var kinds = {}; r.sel.forEach(function (id) { kinds[type[id] || 'other'] = (kinds[type[id] || 'other'] || 0) + 1; });
    ok('ITPR1 is a receptor in the file', type[r.id] === 'RECEPTOR', type[r.id]);
    ok('the receptors only', Object.keys(kinds).length === 1 && kinds.RECEPTOR >= 1, JSON.stringify(kinds));
  }
  var gid = Object.keys(type).filter(function (a) { return type[a] === 'GENERIC'; })[0];
  var gname = gid && await p.evaluate(function (id) { var g = document.querySelector('#m2-img [data-n="' + id + '"]'); return g ? (g.textContent || '').trim() : null; }, gid);
  if (gname) {
    var r2 = await selectKind('^' + gname.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '$');
    var k2 = {}; (r2 ? r2.sel : []).forEach(function (id) { k2[type[id] || 'other'] = (k2[type[id] || 'other'] || 0) + 1; });
    ok('on a generic protein: generic proteins only', !!r2 && Object.keys(k2).length === 1 && k2.GENERIC > 1, JSON.stringify(k2));
  } else ok('a generic protein found', false);
  ok('no script error', !errs.length, errs.join(' | '));
  await b.close();
  console.log(bad ? bad + ' WRONG' : 'all ok');
  process.exit(bad ? 1 : 0);
})();
