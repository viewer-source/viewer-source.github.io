// The scheme beside Mist and sage in the palette's Colours (create.js SCHEME_MORE): Sage and linen.
// On SREBP signalling as CellDesigner and as SBGN-ML, each in a fresh page: each scheme gives every protein and every
// metabolite its own fill and the compartments its own, the rest as Mist and sage; the choice is kept with the map (the
// field shows it after a reload); one undo takes a choice back. Read from the editor's drawing (the role classes c-<role>).
// Nothing is saved (no token).
//   node tests/colour-schemes-more.js [base address] [viewer folder: its editor served in place of the page's]
var mapAddr = require('./lib/map-id.js');
var settle = require('./lib/settle.js');
require('./lib/side-left.js');
var chromium = require('playwright').chromium, fs = require('fs'), path = require('path');
var base = process.argv[2] || 'https://viewer-source.github.io/', local = process.argv[3], bad = 0;
var ok = function (what, v, more) { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + what + (more ? '  ' + more : '')); };
// name, protein, metabolite, compartment as drawn (a CellDesigner compartment's band at a quarter of its paint)
var SCHEMES = [['Sage and linen', '#c1d7ce', '#f0edde', '#f7f6f3']];
async function open(b, map) {
  var page = await b.newPage({ viewport: { width: 1400, height: 900 } }), errs = [];
  if (local) {
    var ed = require('./editor-now.js')(local);
    await page.route('**/editor/editor.js*', function (r) { r.fulfill({ status: 200, contentType: 'application/javascript', body: ed }); });
    await page.route(/\/renderers\/converter\/(sbgn_edit|cd_make)\.js/, function (r) { var f = /(sbgn_edit|cd_make)\.js/.exec(r.request().url())[0]; r.fulfill({ status: 200, contentType: 'application/javascript', body: fs.readFileSync(path.join(local, 'renderers/converter', f), 'utf8') }); });
  }
  page.on('pageerror', function (e) { errs.push(e.message); });
  page._errs = errs;
  await page.goto(await mapAddr.url(base + '#' + map), { waitUntil: 'load' });
  return page;
}
async function editOn(page) {
  await page.waitForSelector('.m2-ri[data-win="edit"]', { timeout: 30000 });
  await page.click('.m2-ri[data-win="edit"]');
  await page.waitForSelector('#m2-editwin .m2-ed-pmap tr[data-k="cols"] .m2-ed-pdd', { state: 'visible', timeout: 30000 }); await settle(page, 2000);
}
async function run(b, map, kind) {
  var page = await open(b, map);
  await page.evaluate(function () { localStorage.removeItem('atlas-edit-map-choices'); });
  await editOn(page);
  var fills = function () { return page.evaluate(function () {
    var d = new DOMParser().parseFromString(window.m2EditNow().svg, 'image/svg+xml'), o = {};
    Array.from(d.querySelectorAll('[class]')).forEach(function (e) { var m = /\bc-(\w+)/.exec(e.getAttribute('class')); if (m && e.getAttribute('fill')) (o[m[1]] = o[m[1]] || []).push(e.getAttribute('fill').toLowerCase()); });
    return o;
  }); };
  var text = function () { return page.evaluate(function () { return window.m2EditNow().text; }); };
  var field = function () { return page.$eval('#m2-editwin .m2-ed-pmap tr[data-k="cols"] .m2-ed-pdd span', function (s) { return s.textContent; }); };
  var pick = async function (name) { await page.click('#m2-editwin .m2-ed-pmap tr[data-k="cols"] .m2-ed-pdd'); await settle(page, 200); await page.click('body > .m2-ed-pdl button:has-text("' + name + '")'); await settle(page, 2500); };
  var names = await page.evaluate(function () { return null; });
  await page.click('#m2-editwin .m2-ed-pmap tr[data-k="cols"] .m2-ed-pdd'); await settle(page, 200);
  names = await page.$$eval('body > .m2-ed-pdl button > span:first-child', function (l) { return l.map(function (s) { return s.textContent; }); });
  var titles = await page.$$eval('body > .m2-ed-pdl button', function (l) { return l.map(function (b) { return b.title; }); });
  ok(kind + ': every choice\u2019s title filled, no format mark left', titles.length > 0 && titles.every(function (t) { return t && !/%[sd]/.test(t); }), titles.filter(function (t) { return /%[sd]/.test(t); }).join(' | '));
  await page.keyboard.press('Escape'); await page.mouse.click(5, 5); await settle(page, 300);
  var at = names.indexOf('Mist and sage');
  ok(kind + ': Sage and linen after Mist and sage', at >= 0 && names.slice(at + 1, at + 2).join('|') === 'Sage and linen', names.join(', '));
  await pick('Mist and sage'); var fm = await fills();
  for (var s = 0; s < SCHEMES.length; s++) {
    var S = SCHEMES[s], t0 = await text();
    await pick(S[0]); var f = await fills();
    ok(kind + ': ' + S[0] + ', every protein ' + S[1], (f.protein || []).length > 0 && f.protein.every(function (x) { return x === S[1]; }), Array.from(new Set(f.protein || [])).join(' '));
    ok(kind + ': ' + S[0] + ', every metabolite ' + S[2], (f.metabolite || []).length > 0 && f.metabolite.every(function (x) { return x === S[2]; }), Array.from(new Set(f.metabolite || [])).join(' '));
    if (fm.compartment) ok(kind + ': ' + S[0] + ', every compartment ' + S[3], (f.compartment || []).every(function (x) { return x === S[3]; }), Array.from(new Set(f.compartment || [])).join(' '));
    ok(kind + ': ' + S[0] + ', complexes as Mist and sage', JSON.stringify(Array.from(new Set(f.complex || []))) === JSON.stringify(Array.from(new Set(fm.complex || []))), Array.from(new Set(f.complex || [])).join(' '));
    ok(kind + ': ' + S[0] + ', the field shows it', (await field()) === S[0], await field());
    ok(kind + ': ' + S[0] + ', the file changed', (await text()) !== t0);
  }
  await page.keyboard.press('Control+z'); await settle(page, 2500);
  ok(kind + ': one undo, Mist and sage back', (await field()) === 'Mist and sage', await field());
  await pick('Sage and linen');
  var choice = await page.evaluate(function () { return localStorage.getItem('atlas-edit-map-choices'); });
  ok(kind + ': the choice kept with the map', /"cols":"linen"/.test(choice || ''), choice);
  ok(kind + ': no script error', page._errs.length === 0, page._errs.join(' | '));
  await page.close();
}
// a CellDesigner map's compartments (Glycogen liver has them): each compartment alias's paint the scheme's compartment as
// cdrender draws it at a quarter (Sage and linen ffdfdbce as Mist and sage)
async function cdComps(b) {
  var page = await open(b, 'test-glycogen-liver-celldesigner');
  await page.evaluate(function () { localStorage.removeItem('atlas-edit-map-choices'); });
  await editOn(page);
  var pick = async function (name) { await page.click('#m2-editwin .m2-ed-pmap tr[data-k="cols"] .m2-ed-pdd'); await settle(page, 200); await page.click('body > .m2-ed-pdl button:has-text("' + name + '")'); await settle(page, 2500); };
  var paints = function () { return page.evaluate(function () { var t = window.m2EditNow().text, o = {}; (t.match(/<celldesigner:compartmentAlias [\s\S]*?<\/celldesigner:compartmentAlias>/g) || []).forEach(function (a) { var m = /<celldesigner:paint color="([0-9a-fA-F]{8})"/.exec(a); if (m) o[m[1].toLowerCase()] = 1; }); return Object.keys(o); }); };
  var want = [['Sage and linen', 'ffdfdbce']];
  for (var i = 0; i < want.length; i++) { await pick(want[i][0]); var p = await paints(); ok('CellDesigner compartments: ' + want[i][0] + ', every one ' + want[i][1], p.length === 1 && p[0] === want[i][1], p.join(' ')); }
  ok('CellDesigner compartments: no script error', page._errs.length === 0, page._errs.join(' | '));
  await page.close();
}
(async function () {
  var b = await chromium.launch();
  await cdComps(b);
  await run(b, 'test-tag-celldesigner', 'CellDesigner');
  await run(b, 'test-srebp-sbgn', 'SBGN-ML');
  await b.close();
  console.log(bad ? bad + ' wrong' : 'all ok'); process.exit(bad ? 1 : 0);
})();
