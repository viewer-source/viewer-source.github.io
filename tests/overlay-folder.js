// Overlays, each dataset's scope (notes/overlays-compact-panel.md, Scope per dataset): a file added on a map shows on
// that map alone, its card's Shown on at This map; set to This folder it shows on every map of the map's top folder and
// not outside; set to Every map in this list it shows on a map of another folder; a reload keeps each file's scope; a
// map in no folder has no This folder; a file not shown here listed under Kept for other folders with no folder named.
// The records of before: one kept per top folder read once into the one store, folder-scoped, the record left as it was;
// the one set of the whole page (all) shown at the first map's folder. Played on the demo: Tests (the eNOS maps) and
// CellDesigner samples (Regulation of glycolysis).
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
  var card = async function (file) {   // the file's card open
    var at = '#m2-info .m2-ov-set[data-file="' + file + '"]';
    if (!(await page.$(at + ' .m2-ov-details'))) { await page.click(at + ' .m2-ov-more'); await settle(page, 300); }
    return at;
  };
  var scope = async function (file, v) { var at = await card(file); await page.selectOption(at + ' .m2-ov-shownon', v); await settle(page, 1500); };
  var options = async function (file) { var at = await card(file); return page.$$eval(at + ' .m2-ov-shownon option', function (l) { return l.map(function (o) { return o.textContent + (o.selected ? '*' : ''); }).join(' / '); }); };
  var kept = function () { return page.evaluate(function () { var d = document.querySelector('#m2-info .m2-ov-others'); return d ? d.textContent : ''; }); };
  var csvB = path.join(require('os').tmpdir(), 'enos-own.csv');
  fs.writeFileSync(csvB, DATA);
  await page.goto(base, { waitUntil: 'load' });
  await page.evaluate(function () { localStorage.setItem('atlas-list-width:' + location.pathname, '440'); localStorage.removeItem('atlas-overlays:' + location.pathname); });
  console.log('-- a file added on a map of Tests: this map');
  await open('test-enos-celldesigner', true);
  var p = await panel();
  ok('no line under Overlays naming a folder (' + p.say + ')', p.say === '');
  await page.setInputFiles('#m2-info .m2-ov-file', csv);
  await page.waitForSelector('#m2-info .m2-ov-set', { timeout: 30000 });
  await settle(page, 1500);
  ok('the map it was added on drawn with it', await drawn());
  ok('its card: Shown on This map, three choices (' + await options('enos-folder.csv') + ')', (await options('enos-folder.csv')) === 'This map* / This folder / Every map in this list');
  ok('kept in the one store', await page.evaluate(function () { return JSON.parse(localStorage.getItem('atlas-overlays:' + location.pathname) || '[]').join(',') === 'ds'; }));
  await open('test-enos-graphml');
  p = await panel();
  ok('another map of Tests: not listed (' + p.files.join(',') + ')', p.files.length === 0);
  ok('another map of Tests: not drawn', !(await drawn()));
  var k = await kept();
  ok('there: under Kept for other folders, no folder named (' + k + ')', /enos-folder\.csv \(another map\)/.test(k) && !/Tests/.test(k));
  console.log('-- set to This folder');
  await open('test-enos-celldesigner'); await panel();
  await scope('enos-folder.csv', 'folder');
  await open('test-enos-graphml');
  p = await panel();
  ok('another map of Tests: listed and drawn', p.files.join(',') === 'enos-folder.csv' && await drawn());
  await open('glycolysis');
  p = await panel();
  ok('a map of CellDesigner samples: not listed, not drawn', p.files.length === 0 && !(await drawn()));
  ok('there: under Kept for other folders as another folder (' + await kept() + ')', /enos-folder\.csv \(another folder\)/.test(await kept()) && !/Tests/.test(await kept()));
  console.log('-- set to Every map in this list');
  await open('test-enos-sbgn'); await panel();
  await scope('enos-folder.csv', 'list');
  await open('glycolysis');
  p = await panel();
  ok('a map of another folder: listed and drawn', p.files.join(',') === 'enos-folder.csv' && await drawn());
  console.log('-- a second file, this map, and a reload');
  await open('test-enos-celldesigner'); await panel();
  await page.setInputFiles('#m2-info .m2-ov-file', csvB);
  await page.waitForFunction(function () { return document.querySelectorAll('#m2-info .m2-ov-set').length === 2; }, null, { timeout: 30000 }).catch(function () {});
  await settle(page, 1200);
  await open('test-enos-celldesigner', true);
  p = await panel();
  ok('after a reload, its map: both files (' + p.files.join(',') + ')', p.files.join(',') === 'enos-folder.csv,enos-own.csv');
  ok('after a reload: the scopes kept (' + await options('enos-folder.csv') + '; ' + await options('enos-own.csv') + ')', (await options('enos-folder.csv')) === 'This map / This folder / Every map in this list*' && (await options('enos-own.csv')) === 'This map* / This folder / Every map in this list');
  await open('test-enos-graphml'); p = await panel();
  ok('after a reload, another map of Tests: the list-wide file alone (' + p.files.join(',') + ')', p.files.join(',') === 'enos-folder.csv' && await drawn());
  await open('glycolysis', true); p = await panel();
  ok('after a reload, another folder: the list-wide file drawn at once', p.files.join(',') === 'enos-folder.csv' && await drawn());
  console.log('-- keys');
  var keys = await page.evaluate(function () { var k = window.ViewerOverlay.keyOf; return [k('Tests/Sub/Deeper', 'a1b2c3d4'), k('Tests', 'x'), k('', 'a1b2c3d4'), k(null, 'z')]; });
  ok('a subfolder\'s map has its top folder', keys[0].key === keys[1].key && keys[0].key === 'folder:Tests' && keys[0].folder === 'Tests' && keys[0].map === 'a1b2c3d4');
  ok('a map in no folder has its own (' + keys[2].key + ')', keys[2].key === 'map:a1b2c3d4' && keys[3].key === 'map:z' && keys[2].folder === '');
  await open('test-enos-celldesigner'); await panel();
  await rm(); await settle(page, 1000); await rm(); await settle(page, 1200);
  ok('removed: nothing kept', await page.evaluate(function () { return !localStorage.getItem('atlas-overlays:' + location.pathname); }));
  var put = function (k, name) {   // a record of before, as the earlier code kept it
    return page.evaluate(function (a) {
      return new Promise(function (res, rej) {
        var r = indexedDB.open('atlas-overlays', 1);
        r.onupgradeneeded = function () { if (!r.result.objectStoreNames.contains('maps')) r.result.createObjectStore('maps'); };
        r.onsuccess = function () {
          var t = r.result.transaction('maps', 'readwrite');
          t.objectStore('maps').put({ files: [{ name: a.name, src: new TextEncoder().encode(a.src), names: null }], ticked: [[0, 0]] }, location.pathname + '|' + a.k);
          t.oncomplete = function () { r.result.close(); localStorage.setItem('atlas-overlays:' + location.pathname, JSON.stringify([a.k])); res(); }; t.onerror = rej;
        };
        r.onerror = rej;
      });
    }, { k: k, name: name, src: DATA });
  };
  var record = function (k) { return page.evaluate(function (k) { return new Promise(function (res) { var r = indexedDB.open('atlas-overlays', 1); r.onsuccess = function () { var q = r.result.transaction('maps').objectStore('maps').get(location.pathname + '|' + k); q.onsuccess = function () { r.result.close(); res(!!q.result); }; }; }); }, k); };
  console.log('-- a record of before, per top folder');
  await put('folder:Tests', 'kept-folder.csv');
  await open('test-enos-graphml', true);
  p = await panel();
  ok('read once into the store: listed and drawn on a map of Tests', p.files.join(',') === 'kept-folder.csv' && await drawn());
  ok('its card: Shown on This folder', /This folder\*/.test(await options('kept-folder.csv')));
  ok('the store listed, the record of before kept (never deleted)', (await page.evaluate(function () { return localStorage.getItem('atlas-overlays:' + location.pathname); })) === '["ds"]' && await record('folder:Tests'));
  await open('test-enos-celldesigner'); p = await panel();
  ok('the other map of Tests: listed', p.files.join(',') === 'kept-folder.csv' && await drawn());
  await open('glycolysis'); p = await panel();
  ok('another folder: not listed, not drawn', p.files.length === 0 && !(await drawn()));
  await open('test-enos-celldesigner', true); p = await panel();
  ok('a reload: once, not read again', p.files.join(',') === 'kept-folder.csv');
  await rm(); await settle(page, 1200);
  console.log('-- the one set kept before (all)');
  await put('all', 'old-set.csv');
  await open('test-enos-celldesigner', true);
  ok('the old set drawn on the first map shown', await drawn());
  p = await panel();
  ok('listed there (' + p.files.join(',') + ')', p.files.join(',') === 'old-set.csv');
  await open('glycolysis');
  ok('not on another folder', !(await drawn()));
  await panel(); await settle(page, 800);
  ok('there: listed under Kept for other folders, to add', await page.evaluate(function () {
    var d = document.querySelector('#m2-info .m2-ov-others'); return !!d && /old-set\.csv \(another folder\)/.test(d.textContent) && !!d.querySelector('.m2-ov-addhere');
  }));
  await open('test-enos-celldesigner');
  await panel();
  await rm(); await settle(page, 1000);
  if (local) ok('every change of the page applied', missed === 0, missed + ' hunks not found');
  ok('no page errors', !errs.length, errs.slice(0, 2).join(' | '));
  console.log(bad ? bad + ' WRONG' : 'all ok');
  await b.close(); process.exit(bad ? 1 : 0);
})();
