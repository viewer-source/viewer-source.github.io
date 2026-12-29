// The folder to allow again on a later visit (book/keeping.md): Chrome forgets the folder's permission between visits
// until the person picks Allow on every visit. The pencil's press asks the browser's own question inside the press; no
// window of the editor's, nothing shown while the question is open; allowed, saving goes on with nothing shown; closed or refused, the Edit window's line is grey
// (a routine step, not a fault) and its press asks again. The folder is the browser's private file system (as
// routes.js), the next visit imitated in the page: the handle's permission set back to prompt, Chrome's question
// answered by a stub that notes whether it was called inside the press (navigator.userActivation.isActive).
//   node tests/folder-allow.js [base address] [--local]
require('./lib/show-hidden.js');
require('./lib/side-left.js');
var { chromium } = require('playwright'), path = require('path'), OM = require('./lib/open-map.js');
var settle = require('./lib/settle.js');
var base = process.argv[2] && process.argv[2][0] !== '-' ? process.argv[2] : 'https://viewer-source.github.io/';
var local = process.argv.indexOf('--local') > 0, here = path.join(__dirname, '..');
var A = 'test-glycolysis-graphml';
(async function () {
  var bad = 0, ok = function (what, v, more) { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + what + (more && !v ? '  ' + more : '')); };
  var b = await chromium.launch(), errs = [];
  var ctx = await b.newContext({ viewport: { width: 1400, height: 900 } });
  await ctx.addInitScript(function () { try { localStorage.setItem('atlas-where-asked', '1'); localStorage.setItem('atlas-keep-active', '{"ms":600000}'); } catch (e) {} });
  await ctx.addInitScript(function () {
    window.showDirectoryPicker = function () { return navigator.storage.getDirectory().then(function (r) { return r.getDirectoryHandle('maps', { create: true }); }); };
    window.__perm = 'granted'; window.__answer = 'granted'; window.__asked = [];
    var P = FileSystemHandle.prototype;
    P.queryPermission = function () { return Promise.resolve(window.__perm); };
    P.requestPermission = function () {
      var active = !!(navigator.userActivation && navigator.userActivation.isActive);
      window.__asked.push(active);
      if (!active) return Promise.reject(new DOMException('User activation is required to request permissions.', 'SecurityError'));
      if (window.__perm === 'granted') return Promise.resolve('granted');   // allowed already: Chrome asks nothing
      return new Promise(function (r) {
        var go = function () { window.__perm = window.__answer === 'granted' ? 'granted' : 'prompt'; r(window.__answer); };
        if (window.__hold) window.__release = go; else setTimeout(go, 300);   // held: the question stays open until released
      });
    };
    new MutationObserver(function (l) { l.forEach(function (r) { [].forEach.call(r.addedNodes, function (n) {
      if (n.classList && n.classList.contains('m2-me-veil') && !n.querySelector('.m2-ask-switch')) window.__wins = (window.__wins || 0) + 1;
    }); }); }).observe(document, { childList: true, subtree: true });
  });
  if (local) { var ed = require('./editor-now.js')(here); await ctx.route(/\/editor\/editor\.js/, function (r) { r.fulfill({ contentType: 'application/javascript', body: ed }); }); }
  var p = await ctx.newPage(); p.on('pageerror', function (e) { errs.push(e.message); });
  var line = function () { return p.$eval('#m2-editwin .m2-ed-trouble', function (d) { return d.hidden || !d.offsetParent ? null : { text: d.textContent, red: d.classList.contains('m2-ed-trouble-fault'), colour: getComputedStyle(d).color }; }).catch(function () { return null; }); };
  var st = function () { return p.evaluate(function () { return { asked: window.__asked.slice(), wins: window.__wins || 0 }; }); };
  var editOn = async function () {
    if (!(await p.isVisible('#m2-editwin'))) await p.click('.m2-ri[data-win="edit"]');
    if (await p.isVisible('#m2-ed-this')) await p.click('#m2-ed-this');
    await p.waitForFunction(function () { return !!document.querySelector('.m2-editing'); }, null, { timeout: 15000 }).catch(function () { ok('edit mode reached', false); });
    await settle(p, 1500);
  };
  var editOff = async function () { await p.click('.m2-ri[data-win="list"]'); await settle(p, 1500); };
  var move = async function () { await p.mouse.click(760, 520); await p.keyboard.press('Control+a'); await p.keyboard.press('ArrowRight'); await settle(p, 2500); };
  var files = function () { return p.evaluate(async function () { var d = await (await navigator.storage.getDirectory()).getDirectoryHandle('maps', { create: true }), o = {}; for await (var h of d.values()) if (h.kind === 'file') o[h.name] = (await h.getFile()).lastModified; return o; }); };

  await OM.byAddress(p, base, A); await p.waitForSelector('.m2-ri[data-win="edit"]', { state: 'attached', timeout: 30000 }); await settle(p, 2500);
  await editOn(); await move();
  await p.click('#m2-keepbar [data-k="folder"]'); await settle(p, 3000);
  var f0 = await files();
  ok('a folder chosen: the map written there', Object.keys(f0).some(function (n) { return /\.graphml$/.test(n); }), Object.keys(f0).join(' '));
  await editOff();

  // the next visit, Allow: asked at the pencil, nothing of the editor's shown, saving goes on
  await p.evaluate(function () { window.__perm = 'prompt'; window.__answer = 'granted'; window.__asked = []; window.__wins = 0; });
  await editOn();
  var s = await st();
  ok('the pencil: the browser asked once, inside the press', s.asked.length === 1 && s.asked[0] === true, JSON.stringify(s.asked));
  ok('allowed: no window, no line', s.wins === 0 && !(await line()), s.wins + ' ' + JSON.stringify(await line()));
  await move();
  var f1 = await files();
  ok('allowed: the move saved to the folder', Object.keys(f1).some(function (n) { return /\.graphml$/.test(n) && f1[n] > (f0[n] || 0); }), JSON.stringify([f0, f1]));
  ok('allowed: still no line after the move', !(await line()), JSON.stringify(await line()));
  await editOff();

  // the next visit, the question closed or refused: the line grey, its press asks again
  await p.evaluate(function () { window.__perm = 'prompt'; window.__answer = 'denied'; window.__asked = []; window.__wins = 0; });
  await editOn();
  s = await st();
  var l = await line();
  ok('refused: asked inside the press', s.asked.length === 1 && s.asked[0] === true, JSON.stringify(s.asked));
  ok('refused: the line, grey, no window', !!l && !l.red && s.wins === 0 && /^Press here to keep saving to maps\.$/.test(l.text), JSON.stringify(l) + ' wins ' + s.wins);
  await move();
  l = await line();
  ok('refused: after a move the line stays grey', !!l && !l.red && (await st()).wins === 0, JSON.stringify(l));
  await p.evaluate(function () { window.__answer = 'granted'; });
  await p.click('#m2-editwin .m2-ed-trouble'); await settle(p, 2000);
  s = await st();
  var f2 = await files();
  ok('the line\'s press: asked again inside it, no window', s.asked.length === 2 && s.asked[1] === true && s.wins === 0, JSON.stringify(s));
  ok('allowed from the line: the line gone, the map written', !(await line()) && Object.keys(f2).some(function (n) { return /\.graphml$/.test(n) && f2[n] > (f1[n] || 0); }), JSON.stringify(await line()));
  await editOff();

  // the question still open: nothing of the editor's shown, a move made meanwhile too; the line only once it is refused
  await p.evaluate(function () { window.__perm = 'prompt'; window.__answer = 'denied'; window.__asked = []; window.__wins = 0; window.__hold = true; });
  await editOn(); await move();
  ok('the question open: no line, no window, after a move too', !(await line()) && (await st()).wins === 0, JSON.stringify(await line()));
  await p.evaluate(function () { window.__hold = false; window.__release(); }); await settle(p, 1500);
  l = await line();
  ok('then refused: the grey line', !!l && !l.red, JSON.stringify(l));
  await p.evaluate(function () { window.__answer = 'granted'; });
  await p.click('#m2-editwin .m2-ed-trouble'); await settle(p, 2000);
  await editOff();

  // already allowed (Allow on every visit): the press asks nothing visible, the browser answers at once
  await p.evaluate(function () { window.__perm = 'granted'; window.__asked = []; window.__wins = 0; });
  await editOn(); await move();
  ok('allowed for good: no window, no line', (await st()).wins === 0 && !(await line()));
  await editOff();

  ok('no script errors', !errs.length, errs.join(' / '));
  await b.close();
  console.log(bad ? bad + ' WRONG' : 'all ok');
  process.exit(bad ? 1 : 0);
})().catch(function (e) { console.error(e); process.exit(1); });
