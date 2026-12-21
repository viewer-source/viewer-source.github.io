// A CellDesigner map shifted out of negative places while editing, then edit and view switched: the map stays where it
// is on screen. A compartment dropped past the map's left edge moves everything in the file right (no negative places);
// editing keeps the rest of the map still on screen (the endless canvas). Before the fix the switch to view showed the
// picture at its old place on screen with the new places in it, so the map jumped right by the shift, and each later
// switch back to edit kept the jump. The PDH map as kept for tests, added by Add map from file (no token: kept in this
// browser). No script error.
//   node tests/cd-shift-switch.js --data=<clone of the site's data repository> [address] [viewer folder: its editor served in place of the site's]
require('./lib/side-left.js');   // written for the Edit window in the list's place (Left)
var { chromium } = require('playwright'), path = require('path'), om = require('./lib/open-map.js');
var settle = require('./lib/settle.js');   // waits for the page's pending work, the fixed time its limit
var args = process.argv.filter(function (a) { return !/^--/.test(a); }), url = args[2] || 'https://viewer-source.github.io/', local = args[3], fs = require('fs');
(async function () {
  var b = await chromium.launch(), page = await b.newPage({ viewport: { width: 1400, height: 900 } }), errs = [], bad = 0;
  page.on('pageerror', function (e) { errs.push(e.message); });
  if (local) await page.route('**/editor/editor.js*', function (r) { r.fulfill({ status: 200, contentType: 'application/javascript', body: fs.readFileSync(path.join(local, 'editor/editor.js'), 'utf8') }); });
  var ok = function (what, v, more) { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + what + (more && !v ? '  ' + more : '')); };
  // the mitochondrion's left edge on screen, in edit mode from the editor's drawing, in view mode from the picture
  var X = 0;   // the mitochondrion's x in the file as it is now
  var mito = function () { return page.evaluate(function (X) {
    var n = document.querySelector('#m2-img [data-n="ca_n0"]') || [].filter.call(document.querySelectorAll('#m2-map text, #m2-img text'), function (t) { return /MITOCHONDRION/.test(t.textContent); })[0];
    var im = document.getElementById('m2-img');
    if (!n && im && im.tagName === 'IMG') { var r = im.getBoundingClientRect(); return Math.round(r.left + X * r.width / im.naturalWidth); }   // the picture: the file's places from its left edge
    if (!n) return null;
    return Math.round(n.getBoundingClientRect().left);
  }, X); };
  var editOn = async function () { await page.click('.m2-ri[data-win="edit"]'); await page.waitForSelector('#m2-editwin button[data-make="cd:OVAL"]', { state: 'visible', timeout: 30000 }); await settle(page, 3000); };
  var viewOn = async function () { await page.click('.m2-ri[data-win="list"]'); await settle(page, 4000); };
  await om.byFile(page, url, path.join(process.argv.filter(function (a) { return /^--data=/.test(a); })[0].slice(7), 'test-maps/kept-for-tests/pdh-shift-celldesigner.xml'));
  await settle(page, 3000);
  X = parseFloat(/compartmentAlias id="ca_n0"[\s\S]*?bounds x="([^"]*)"/.exec(require('fs').readFileSync(path.join(process.argv.filter(function (a) { return /^--data=/.test(a); })[0].slice(7), 'test-maps/kept-for-tests/pdh-shift-celldesigner.xml'), 'utf8'))[1]);
  var v0 = await mito();
  await editOn();
  var e0 = await mito();
  ok('edit opens with the map where view had it (' + v0 + ', ' + e0 + ')', Math.abs(v0 - e0) <= 2, v0 + ' ' + e0);
  var M = await page.$eval('#m2-img [data-n="ca_n0"]', function (x) { var r = x.getBoundingClientRect(); return [r.left, r.top]; });
  var sg = await page.$eval('#m2-editwin button[data-make="cd:OVAL"]', function (x) { var q = x.getBoundingClientRect(); return [q.left + q.width / 2, q.top + q.height / 2]; });
  await page.mouse.move(sg[0], sg[1]); await page.mouse.down(); await page.mouse.move(600, 500, { steps: 6 }); await page.mouse.move(M[0] - 150, M[1] + 150, { steps: 8 }); await page.mouse.up(); await settle(page, 2500);
  var shifted = await page.evaluate(function () { return /compartmentAlias id="ca_n0"[\s\S]*?bounds x="([^"]*)"/.exec(window.m2EditNow().text)[1]; });
  X = parseFloat(shifted);
  var e1 = await mito();
  ok('dropped past the left edge: the file shifted right (the mitochondrion at x ' + shifted + '), the map still on screen', Math.abs(e1 - e0) <= 2, e0 + ' ' + e1);
  await settle(page, 4000);
  for (var i = 1; i <= 3; i++) {
    await viewOn(); var v = await mito();
    ok('switch ' + i + ' to view: the map where editing left it (' + e1 + ', ' + v + ')', Math.abs(v - e1) <= 2, e1 + ' ' + v);
    await editOn(); var e = await mito();
    ok('switch ' + i + ' back to edit: the map where it was (' + e1 + ', ' + e + ')', Math.abs(e - e1) <= 2, e1 + ' ' + e);
  }
  ok('no script error', !errs.length, errs.join(' | '));
  console.log(bad ? bad + ' wrong' : 'all ok');
  await b.close(); process.exit(bad ? 1 : 0);
})();
