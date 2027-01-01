// The CellDesigner palette (editor/src/cdcreate.js) on a page with the editor, by default the root page on a
// CellDesigner demo map: its signs shown in place of PD and AF; species (an antisense RNA drawn as RNA's parallelogram
// mirrored), a compartment and a complex placed by a click
// and by a drag from the palette; a protein placed on a complex its member; a state transition drawn between two species, undone
// and redone with the species made before it; an AND gate by three clicks onto the reaction's square; an inhibition onto
// the square; the gate's menu (no NOT for two inputs); the gate's line out and an input line deleted together; a reduced physical stimulation between two species; a name typed in place; the right-click menus' other kinds, a species' through Change identity's window;
// a species deleted with its reaction; New CellDesigner map making species and a reaction on an empty map. Nothing is
// saved (no token). No script error anywhere.
//   node tests/cd-palette.js [address] [--local]   (--local: the working tree's editor and renderers routed in)
var mapAddr = require('./lib/map-id.js'), OM = require('./lib/open-map.js');   // the acly map from the test set (kept-for-tests), as a person adds a file
var settle = require('./lib/settle.js');   // waits for the page's pending work, the fixed time its limit
require('./lib/side-left.js');   // written for the Edit window in the list's place (Left)
var { chromium } = require('playwright');
var M = require('./lib/messages.js');   // the editor's messages, wherever they are shown
var path = require('path'), fs = require('fs'), editorNow = require('./editor-now.js'), here = path.join(__dirname, '..');
var args = process.argv.slice(2), local = args.indexOf('--local') >= 0; args = args.filter(function (a) { return a !== '--local'; });
var url = args[0] || 'https://viewer-source.github.io/#test-acly-celldesigner';
(async function () {
  var b = await chromium.launch(), page = await b.newPage({ viewport: { width: 1400, height: 900 } }), errs = [], bad = 0;
  page.on('pageerror', function (e) { errs.push(e.message); });
  if (local) {   // the working tree's editor and renderers routed in
    var ed = editorNow(here);
    await page.route(/\/editor\/editor\.js/, function (r) { r.fulfill({ contentType: 'application/javascript', body: ed }); });
    await page.route(/\/renderers\/(converter|yrender|layout)\/[^/?]+\.js/, function (r) {
      var m = new URL(r.request().url()).pathname.match(/\/renderers\/(.+)$/), fp = path.join(here, 'renderers', m[1]);
      if (fs.existsSync(fp)) r.fulfill({ contentType: 'application/javascript', body: fs.readFileSync(fp, 'utf8') }); else r.continue();
    });
  }
  var ok = function (what, v, why) { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + what + (v || !why ? '' : ' ' + why)); };
  var ids = function () { return page.$$eval('#m2-img [data-n]', function (l) { return l.map(function (x) { return x.getAttribute('data-n'); }); }); };
  var es = function () { return page.$$eval('#m2-img [data-e]', function (l) { return Array.from(new Set(l.map(function (x) { return x.getAttribute('data-e'); }))); }); };
  var at = function (id) { return page.$eval('#m2-img [data-n="' + id + '"]', function (g) { var r = g.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }); };
  var status = function () { return M.status(page); };
  var sign = function (k) { return page.click('#m2-editwin button[data-make="' + k + '"]'); };
  var made = async function (k, x, y) { var a = await ids(); await sign(k); await page.mouse.click(x, y); await settle(page, 700); return (await ids()).filter(function (i) { return a.indexOf(i) < 0; })[0]; };
  var drag = async function (A, B) { await page.mouse.move(A[0], A[1]); await page.mouse.down(); await page.mouse.move(A[0] + 8, A[1] + 25, { steps: 4 }); await page.mouse.move(B[0], B[1], { steps: 8 }); await page.mouse.up(); await settle(page, 800); };
  var line = async function (A, B, k) {   // a line drawn with its sign picked in the palette
    await page.keyboard.press('Escape'); await sign(k); await drag(A, B); await page.keyboard.press('Escape');
  };
  var menu = async function (P) { for (var n = 0; n < 2 && (await page.$('.m2-cx')); n++) await page.keyboard.press('Escape');   // a list open beside a menu: Escape closes the list, then the menu
    await page.mouse.click(P[0], P[1], { button: 'right' }); await settle(page, 300); return page.$$eval('.m2-cx button', function (l) { return l.map(function (x) { return x.textContent; }); }); };
  var del = function (l) { return l.findIndex(function (t) { return /^Delete(Delete|\u232B|$)/.test(t); }); };   // Delete, its key shown after it (Del, or the Mac's delete sign)
  var start = async function (u) {
    await page.goto(await OM.url(page, u), { waitUntil: 'load' }); await page.waitForSelector('.m2-ri[data-win="edit"]', { timeout: 30000 });
    if (!(await page.$('#m2-editwin button[data-make="cd:PROTEIN"]:visible'))) await page.click('.m2-ri[data-win="edit"]');
    await page.waitForSelector('#m2-editwin button[data-make="cd:PROTEIN"]', { state: 'visible', timeout: 30000 }); await settle(page, 1500);
  };
  await start(url);
  ok('25 CellDesigner signs, no PD and AF', (await page.$$eval('#m2-editwin .m2-ed-psigns button', function (l) { return l.filter(function (x) { return x.offsetParent; }).length; })) === 25 && !(await page.$('#m2-editwin button[data-lang="pd"]:visible')));
  var palOrder = await page.$$eval('#m2-editwin .m2-ed-prow button[data-make]', function (l) { return l.map(function (b) { return b.dataset.make.replace(/^cd:/, ''); }).join(' '); });
  ok('the palette in the SBGN-ML palette\u2019s order: species, gates, reactions, modifiers as SBGN\u2019s modulations', palOrder === 'PROTEIN SIMPLE_MOLECULE GENE RNA ANTISENSE_RNA UNKNOWN COMPLEX DEGRADED PHENOTYPE COMPARTMENT OVAL G_AND G_OR G_NOT G_UNKNOWN STATE_TRANSITION KNOWN_TRANSITION_OMITTED UNKNOWN_TRANSITION ADD_REACTANT ADD_PRODUCT CATALYSIS PHYSICAL_STIMULATION INHIBITION TRIGGER MODULATION', palOrder);
  var p = await made('cd:PROTEIN', 1150, 250), m = await made('cd:SIMPLE_MOLECULE', 1150, 420), r = await made('cd:RNA', 1000, 180), g = await made('cd:GENE', 1300, 180);
  var c = await made('cd:COMPARTMENT', 900, 790);
  ok('species and a compartment placed by clicks', !!(p && m && r && g && c));
  var as = await made('cd:ANTISENSE_RNA', 1150, 110), asPts = as && await page.$eval('#m2-img [data-n="' + as + '"] polygon', function (x) { return x.getAttribute('points').trim().split(/[\s,]+/).map(Number); }).catch(function () { return null; });
  ok('an antisense RNA placed: RNA\u2019s parallelogram mirrored, its top from the left corner', !!asPts && asPts.length === 8 && asPts[0] === Math.min(asPts[0], asPts[2], asPts[4], asPts[6]) && asPts[1] === Math.min(asPts[1], asPts[3], asPts[5], asPts[7]) && asPts[4] === Math.max(asPts[0], asPts[2], asPts[4], asPts[6]), String(asPts));
  var before = await ids(), sg = await page.$eval('#m2-editwin button[data-make="cd:COMPLEX"]', function (x) { var q = x.getBoundingClientRect(); return [q.left + q.width / 2, q.top + q.height / 2]; });
  await page.mouse.move(sg[0], sg[1]); await page.mouse.down(); await page.mouse.move(600, 500, { steps: 6 }); await page.mouse.move(1280, 450, { steps: 10 }); await page.mouse.up(); await settle(page, 800);
  var cx = (await ids()).filter(function (i) { return before.indexOf(i) < 0; })[0];
  ok('a complex dropped from the palette', /^csa/.test(cx || ''));
  await sign('cd:PROTEIN'); var C = await at(cx); await page.mouse.click(C[0], C[1]); await settle(page, 1500);
  ok('a protein placed on the complex is its member', new RegExp('<celldesigner:speciesAlias id="[^"]+"[^>]*complexSpeciesAlias="' + cx + '"').test(await page.evaluate(function () { return window.m2EditNow().text; }))); await page.keyboard.press('Escape');
  var e0 = await es(); await line(await at(p), await at(m), 'cd:STATE_TRANSITION');
  var rx = (await es()).filter(function (i) { return e0.indexOf(i) < 0; }), rid = rx[0] && rx[0].split('|')[0];
  ok('a state transition drawn between two species', rx.length === 2);
  for (var u = 0; u < 3; u++) { await page.keyboard.press('Control+z'); await settle(page, 800); }
  ok('undo takes back the reaction, the protein in the complex, then the complex', !(await es()).some(function (i) { return i.indexOf(rid + '|') === 0; }) && (await ids()).indexOf(cx) < 0 && (await ids()).indexOf(p) >= 0);
  for (var u2 = 0; u2 < 3; u2++) { await page.keyboard.press('Control+y'); await settle(page, 800); }
  ok('redo gives them back', (await es()).some(function (i) { return i.indexOf(rid + '|') === 0; }) && (await ids()).indexOf(cx) >= 0);
  await sign('cd:G_AND'); await page.mouse.click.apply(page.mouse, await at(r)); await settle(page, 200); await page.mouse.click.apply(page.mouse, await at(g)); await settle(page, 200);
  ok('the gate\'s inputs taken with nothing said', (await status()) === '');
  await page.mouse.click.apply(page.mouse, await at(rid + '|proc')); await settle(page, 900);
  ok('an AND gate made on the reaction', (await ids()).indexOf(rid + '|g0') >= 0);
  var q = await made('cd:PROTEIN', 1320, 330); await sign('cd:INHIBITION'); e0 = await es(); await drag(await at(q), await at(rid + '|proc'));
  ok('an inhibition onto the square', (await es()).filter(function (i) { return e0.indexOf(i) < 0; }).some(function (i) { return /\|m\d+$/.test(i); }));
  await sign('cd:PHYSICAL_STIMULATION'); e0 = await es(); await drag(await at(g), await at(q));
  var red = (await es()).filter(function (i) { return e0.indexOf(i) < 0; });
  ok('a reduced physical stimulation between two species', red.length === 1);
  // the gate's line out and one input's line deleted together leave the inhibition; a NOT gate
  // offered only where it would have one input
  var lineAt = function (id) { return page.evaluate(function (id) {   // the middle of the line's longest drawn part, on screen
    var all = []; document.querySelectorAll('#m2-img [data-e="' + id + '"]').forEach(function (g) { all.push(g); g.querySelectorAll('*').forEach(function (c) { all.push(c); }); });
    var q = all.filter(function (x) { return x.getTotalLength; }).sort(function (u, v) { return v.getTotalLength() - u.getTotalLength(); })[0], pt = q.getPointAtLength(q.getTotalLength() / 2), m = q.getScreenCTM();
    return [m.a * pt.x + m.c * pt.y + m.e, m.b * pt.x + m.d * pt.y + m.f]; }, id); };
  var gl = await menu(await at(rid + '|g0')); await page.keyboard.press('Escape');
  ok('a two-input gate is not offered as NOT', gl.indexOf('Make OR gate') >= 0 && gl.indexOf('Make NOT gate') < 0);
  var inp = (await es()).filter(function (i) { return i.indexOf(rid + '|m') === 0; });
  await page.mouse.click(10, 880); await page.mouse.click.apply(page.mouse, await lineAt(rid + '|m0')); await page.keyboard.down('Shift'); await page.mouse.click.apply(page.mouse, await lineAt(rid + '|m2')); await page.keyboard.up('Shift');
  await settle(page, 200); await page.keyboard.press('Delete'); await settle(page, 900);
  var left = (await es()).filter(function (i) { return i.indexOf(rid + '|m') === 0; });
  ok('gate line out and an input line deleted together: the gate gone, the inhibition kept', inp.length === 4 && left.length === 1 && (await ids()).indexOf(rid + '|g0') < 0);
  await page.keyboard.press('Control+z'); await settle(page, 800);
  ok('undo gives the gate back', (await ids()).indexOf(rid + '|g0') >= 0);
  await page.mouse.dblclick.apply(page.mouse, await at(p)); await settle(page, 300);
  var f = await page.$('.m2-ed-type'); ok('the name field opens empty on an unnamed species', !!f && (await f.inputValue()) === '');
  if (f) { await page.keyboard.type('MEK1'); await page.keyboard.press('Enter'); await settle(page, 800); }
  ok('the name written', /MEK1/.test(await page.$eval('#m2-img [data-n="' + p + '"]', function (x) { return x.textContent; })));
  var ci = function () { return page.$$eval('.m2-ci button', function (l) { return l.map(function (x) { return x.textContent + (x.getAttribute('aria-checked') === 'true' ? '*' : ''); }); }); };
  var l1 = await menu(await at(p)); await page.click('.m2-cx button:has-text("Change identity")').catch(function () {}); await settle(page, 300);
  var k1 = await ci(); await page.click('.m2-ci button:has-text("Gene")').catch(function () {}); await settle(page, 800);
  var l2 = await menu(await at(p)); await page.click('.m2-cx button:has-text("Change identity")').catch(function () {}); await settle(page, 300);
  var k2 = await ci(); await page.keyboard.press('Escape'); await settle(page, 200);
  ok('the species menu has one Change identity, above Delete, Delete the last of its items', l1.indexOf('Change identity\u25B6') >= 0 && l1.indexOf('Change identity\u25B6') < del(l1) && l1.indexOf('Select all of this kind') < del(l1) && !l1.some(function (t) { return /^Make (protein|gene|rna|simple|unknown|phenotype|degraded)/i.test(t); }));
  ok('its window lists the eight kinds, the own checked, and retypes', k1.length === 8 && k1[0] === 'Protein*' && k2.indexOf('Gene*') >= 0 && k2.indexOf('Protein') >= 0);
  ok('Escape closes the list', !(await page.$('.m2-ci')));
  await menu(await at(p)); await page.click('.m2-cx button:has-text("Change identity")').catch(function () {}); await settle(page, 300);
  var k3 = !!(await page.$('.m2-ci')); await page.keyboard.press('Control+z'); await settle(page, 800);
  ok('any other key closes it too (an undo), and the retype is one undo step', k3 && !(await page.$('.m2-ci')) && (await menu(await at(p)), await page.click('.m2-cx button:has-text("Change identity")').catch(function () {}), await settle(page, 300), (await ci())[0] === 'Protein*'));
  await page.keyboard.press('Escape');
  var l3 = await menu(await at(rid + '|proc')); await page.click('.m2-cx button:has-text("Change identity")').catch(function () {}); await settle(page, 300);
  var k4 = await ci(); await page.keyboard.press('Escape');
  ok('the square offers its reaction types in Change identity, above Delete, its own marked', l3.indexOf('Change identity\u25B6') >= 0 && l3.indexOf('Change identity\u25B6') < del(l3) && !l3.some(function (x) { return /^Make (state|unknown|known)/.test(x); }) && JSON.stringify(k4) === JSON.stringify(['State transition*', 'Known transition omitted', 'Unknown transition']), JSON.stringify([l3, k4]));
  var arcIs = async function (id) {   // a modulation's right-click menu and its Change identity window: [menu, kinds], the own one marked *
    var l = await menu(await lineAt(id)); await page.click('.m2-cx button:has-text("Change identity")').catch(function () {}); await settle(page, 300);
    return [l, await ci()];
  };
  var inh = null, a1 = null, ms = (await es()).filter(function (i) { return i.indexOf(rid + '|m') === 0; });
  for (var mi = 0; mi < ms.length && !inh; mi++) { var t1 = await arcIs(ms[mi]); if (t1[1].indexOf('Inhibition*') >= 0) { inh = ms[mi]; a1 = t1; } else await page.keyboard.press('Escape'); }
  a1 = a1 || [[], []]; await page.click('.m2-ci button:has-text("Catalysis")').catch(function () {}); await settle(page, 800);
  var a2 = inh ? await arcIs(inh) : [[], []]; await page.keyboard.press('Escape');
  ok('a modifier: Change identity above Delete, its five kinds, the own greyed, retyped', a1[0].indexOf('Change identity\u25B6') >= 0 && a1[0].indexOf('Change identity\u25B6') < del(a1[0]) && !a1[0].some(function (t) { return /^Make /.test(t); })
    && a1[1].length === 5 && a1[1].indexOf('Inhibition*') >= 0 && a2[1].indexOf('Catalysis*') >= 0);
  var a3 = await arcIs(red[0]); await page.keyboard.press('Escape');
  ok('reduced notation: its four kinds, no catalysis, the own greyed', a3[1].length === 4 && a3[1].indexOf('Physical stimulation*') >= 0 && a3[1].indexOf('Catalysis') < 0);
  await page.mouse.click(10, 880); await page.mouse.click.apply(page.mouse, await at(m)); await settle(page, 200); await page.keyboard.press('Delete'); await settle(page, 900);
  ok('a species deleted with its reaction', (await ids()).indexOf(m) < 0 && !(await es()).some(function (i) { return i.indexOf(rid + '|') === 0; }));
  // New CellDesigner map, from a fresh page (a map with changes not saved keeps the editor on it)
  await page.goto('about:blank'); await page.goto(await OM.url(page, url.replace(/#.*/, '')), { waitUntil: 'load' }); await page.waitForSelector('.m2-ri[data-win="edit"]', { timeout: 30000 }); await settle(page, 1500);
  var it = await page.$('#m2-list .m2-group:not(.m2-link-group)'), bb = await it.boundingBox(); await menu([bb.x + 20, bb.y + bb.height / 2]);   // the list's items: on a heading
  await page.click('.m2-cx button:has-text("New CellDesigner map")'); await settle(page, 3500);
  ok('New CellDesigner map opens empty with the palette', (await ids()).length === 0 && !!(await page.$('#m2-editwin button[data-make="cd:PROTEIN"]:visible')));
  var a = await made('cd:PROTEIN', 700, 300), z = await made('cd:GENE', 950, 300); e0 = await es(); await line(await at(a), await at(z), 'cd:STATE_TRANSITION');
  ok('species and a reaction on the new map', !!a && !!z && (await es()).length === 2);
  ok('no script error', !errs.length); errs.forEach(function (e) { console.log('  ' + e); });
  await b.close();
  process.exit(bad ? 1 : 0);
})();
