// Overlays per top folder (notes/overlays-per-folder.md): a data file added on a map serves every map of that map's top
// folder and its subfolders and no map outside it; a map in no folder has its own. Played on the demo: a file added on
// the eNOS CellDesigner map (folder Tests) draws the eNOS GraphML map of Tests, not Regulation of glycolysis (folder
// CellDesigner samples), whose panel lists no file; back on Tests drawn again; after a reload the same; the panel's line
// names the folder; keyOf for a subfolder and a map in no folder; the one set of the whole page kept before the change
// (key all) moved to the top folder of the first map shown.
//   node tests/overlay-folder.js [base] [--local]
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
  var csv = path.join(require('os').tmpdir(), 'enos-folder.csv');
  fs.writeFileSync(csv, DATA);
  var shown = function (stem) {   // the map on screen is stem's, its picture loaded
    return page.waitForFunction(function (s) { var i = document.getElementById('m2-img'); return i && new RegExp(s).test(i.dataset.dkBase || i.src || ''); }, stem, { timeout: 30000 }).then(function () { return settle(page, 2000); });
  };
  var drawn = function () {   // the picture on screen carries the overlay's marks
    return page.evaluate(function () { var i = document.getElementById('m2-img'); return fetch(i.src).then(function (r) { return r.text(); }).then(function (t) { return /data-ov="/.test(t); }); });
  };
  var open = async function (stem, reload) {
    if (reload) { await page.goto('about:blank'); await page.goto(await mapAddr.url(base + '#' + stem), { waitUntil: 'load' }); }
    else await page.evaluate(function (h) { location.hash = h; }, await mapAddr.hash(page, stem));
    await shown(stem);
  };
  var panel = async function () {   // the right panel on Overlays: its line and its files
    if (!(await page.$('#m2-info .m2-ov-head'))) { await page.click('#m2-rail .m2-ri[data-win="plug"]'); await page.waitForSelector('#m2-info .m2-ov-head', { timeout: 30000 }); }
    await settle(page, 600);
    return page.evaluate(function () {
      var s = document.querySelector('#m2-info .m2-ov-scope');
      return { say: s ? s.textContent : '', head: (document.querySelector('#m2-info .m2-ov-head') || {}).previousElementSibling ? document.querySelector('#m2-info .m2-ov-head').previousElementSibling.className : '', files: Array.prototype.map.call(document.querySelectorAll('#m2-info .m2-ov-set'), function (x) { return x.dataset.file; }).filter(function (v, i, a) { return a.indexOf(v) === i; }) };
    });
  };
  var rm = async function () {   // the first file's Remove, in its line's details
    if (!(await page.$('#m2-info .m2-ov-remove'))) { await page.click('#m2-info .m2-ov-more'); await settle(page, 300); }
    await page.click('#m2-info .m2-ov-remove');
  };
  await page.goto(base, { waitUntil: 'load' });
  await page.evaluate(function () { localStorage.setItem('atlas-list-width:' + location.pathname, '440'); localStorage.removeItem('atlas-overlays:' + location.pathname); });
  console.log('-- a file added on a map of Tests');
  await open('test-enos-celldesigner', true);
  var p = await panel();
  ok('no line under Overlays naming a folder (' + p.say + ')', p.say === '');
  await page.setInputFiles('#m2-info .m2-ov-file', csv);
  await page.waitForSelector('#m2-info .m2-ov-set', { timeout: 30000 });
  await settle(page, 1500);
  ok('the map it was added on drawn with it', await drawn());
  ok('kept under the top folder', await page.evaluate(function () { return JSON.parse(localStorage.getItem('atlas-overlays:' + location.pathname) || '[]').join(',') === 'folder:Tests'; }));
  await open('test-enos-graphml');
  p = await panel();
  ok('another map of Tests: the file listed (' + p.files.join(',') + ')', p.files.join(',') === 'enos-folder.csv');
  ok('another map of Tests: drawn with it', await drawn());
  await open('glycolysis');
  p = await panel();
  ok('a map of CellDesigner samples: no file listed (' + p.files.join(',') + ')', p.files.length === 0);
  ok('a map of CellDesigner samples: no line naming its folder (' + p.say + ')', p.say === '');
  ok('a map of CellDesigner samples: not drawn with it', !(await drawn()));
  await open('test-enos-sbgn');
  ok('back on Tests (the SBGN-ML map): drawn with it', await drawn());
  console.log('-- after a reload');
  await open('glycolysis', true);
  ok('CellDesigner samples after a reload: not drawn', !(await drawn()));
  await open('test-enos-graphml', true);
  ok('Tests after a reload: drawn at once', await drawn());
  p = await panel();
  ok('Tests after a reload: the file listed', p.files.join(',') === 'enos-folder.csv');
  await open('glycolysis'); await panel();
  await open('test-enos-graphml'); p = await panel();
  ok('after a reload, another folder and back: still listed and ticked', p.files.join(',') === 'enos-folder.csv' && await page.$$eval('#m2-info .m2-ov-set input:checked', function (l) { return l.length; }) === 1);
  console.log('-- keys');
  var keys = await page.evaluate(function () { var k = window.ViewerOverlay.keyOf; return [k('Tests/Sub/Deeper', 'a1b2c3d4'), k('Tests', 'x'), k('', 'a1b2c3d4'), k(null, 'z')]; });
  ok('a subfolder\'s map keeps its top folder\'s files', keys[0].key === keys[1].key && keys[0].key === 'folder:Tests');
  ok('a map in no folder has its own (' + keys[2].key + ')', keys[2].key === 'map:a1b2c3d4' && keys[3].key === 'map:z');
  await rm(); await settle(page, 1200);
  ok('removed: nothing kept', await page.evaluate(function () { return !localStorage.getItem('atlas-overlays:' + location.pathname); }));
  console.log('-- the one set kept before (all)');
  await page.evaluate(function (src) {
    return new Promise(function (res, rej) {
      var r = indexedDB.open('atlas-overlays', 1);
      r.onupgradeneeded = function () { if (!r.result.objectStoreNames.contains('maps')) r.result.createObjectStore('maps'); };
      r.onsuccess = function () {
        var t = r.result.transaction('maps', 'readwrite');
        t.objectStore('maps').put({ files: [{ name: 'old-set.csv', src: new TextEncoder().encode(src), names: null }], ticked: [[0, 0]] }, location.pathname + '|all');
        t.oncomplete = function () { r.result.close(); localStorage.setItem('atlas-overlays:' + location.pathname, '["all"]'); res(); }; t.onerror = rej;
      };
      r.onerror = rej;
    });
  }, DATA);
  await open('test-enos-celldesigner', true);
  ok('the old set drawn on the first map shown', await drawn());
  ok('copied to its top folder, the old record kept (never deleted)', await page.evaluate(function () { var l = JSON.parse(localStorage.getItem('atlas-overlays:' + location.pathname) || '[]'); return l.indexOf('folder:Tests') >= 0 && l.indexOf('all') >= 0; }));
  p = await panel();
  ok('listed there (' + p.files.join(',') + ')', p.files.join(',') === 'old-set.csv');
  await open('glycolysis');
  ok('not on another folder', !(await drawn()));
  await panel(); await settle(page, 800);
  ok('there: listed under Kept for other folders, to add', await page.evaluate(function () {
    var d = document.querySelector('#m2-info .m2-ov-others'); return !!d && /old-set\.csv/.test(d.textContent) && !!d.querySelector('.m2-ov-addhere');
  }));
  await open('test-enos-celldesigner');
  await panel();
  await rm(); await settle(page, 1000);
  if (local) ok('every change of the page applied', missed === 0, missed + ' hunks not found');
  ok('no page errors', !errs.length, errs.slice(0, 2).join(' | '));
  console.log(bad ? bad + ' WRONG' : 'all ok');
  await b.close(); process.exit(bad ? 1 : 0);
})();
