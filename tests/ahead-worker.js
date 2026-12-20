// The read-ahead's worker (renderers/converter/sbgn_worker.js, book/loading-order.md, step 3) against the page: every
// call the editor makes there (editor/src/sbgn.js sbOff: gml, membersOut, unique, circlesCheck, roundForm, write) gives,
// on every SBGN-ML map of the demo, byte for byte what the same call gives on the page with the browser's own parser, on
// the map's file and the build's GraphML (editBase). A difference would open a map made ready ahead otherwise than one
// opened at the click.
//   node tests/ahead-worker.js [base address] [--live] [SBGN-ML files ...]
// Files named: those files in place of the demo's maps, each with the GraphML the editor makes of a reader's own file
// (renderers/converter/sbgnml_read.js, as sbgn.js sbOwn), as files from other tools come in by Add map from file.
// The working tree's renderers are routed into the page (the worker and sbgn_edit.js), unless --live. Exit 1 on a difference.
var mapAddr = require('./lib/map-id.js');
var { chromium } = require('playwright'), path = require('path'), fs = require('fs');
var args = process.argv.slice(2), live = args.indexOf('--live') >= 0;
args = args.filter(function (a) { return a.slice(0, 2) !== '--'; });
var files = args.filter(function (a) { return /\.(sbgn|nwt|xml)$/i.test(a); }); args = args.filter(function (a) { return files.indexOf(a) < 0; });
var base = args[0] || 'https://viewer-source.github.io/', here = path.join(__dirname, '..');
var given = files.map(function (f) { return { id: path.basename(f), text: fs.readFileSync(f, 'utf8') }; });
(async function () {
  var b = await chromium.launch(), page = await (await b.newContext()).newPage(), bad = 0;
  if (!live) await page.route(/\/renderers\/[\w\/.-]+\.js(\?|$)/, function (r) {
    var f = path.join(here, 'renderers', r.request().url().split('/renderers/')[1].split('?')[0]);
    if (fs.existsSync(f)) r.fulfill({ contentType: 'application/javascript', body: fs.readFileSync(f, 'utf8') }); else r.continue();
  });
  await page.goto(await mapAddr.url(base + 'index.json'));
  var out = await page.evaluate(async function (given) {
    var maps = given.length ? given : (await (await fetch('index.json', { cache: 'no-cache' })).json()).filter(function (m) {
      var d = m.downloads && m.downloads[0];
      return m.kind === 'map' && m.editBase && d && /\.(sbgn|nwt)$/.test(d.url);
    });
    var load = function (f) { return new Promise(function (res, rej) { var s = document.createElement('script'); s.src = 'renderers/converter/' + f + '.js'; s.onload = res; s.onerror = rej; document.head.appendChild(s); }); };
    await load('sbgn_edit');
    if (given.length) await load('sbgnml_read');
    var se = window.sbgn_edit, w = new Worker('renderers/converter/sbgn_worker.js'), n = 0, calls = {};
    w.onmessage = function (e) { var c = calls[e.data.id]; if (c) { delete calls[e.data.id]; c(e.data); } };
    var off = function (fn, a) { return new Promise(function (res) { var id = ++n; calls[id] = res; w.postMessage({ id: id, fn: fn, args: a }); }); };
    w.onerror = function () { Object.keys(calls).forEach(function (k) { calls[k]({ ok: false, err: 'the worker failed to start' }); }); calls = {}; };   // its file missing: said, not waited for
    var loaded = await new Promise(function (res) { calls[0] = res; w.postMessage({ load: new URL('renderers/converter/sbgn_edit.js', location.href).href }); });
    if (!loaded.ok) return { err: 'the worker did not load sbgn_edit' };
    var onPage = {
      gml: function (t, g) { return se.graphml(se.unique ? se.unique(t, g) : t, g); },
      membersOut: function (t) { return se.membersOut(t); }, unique: function (t, g) { return se.unique(t, g); },
      circlesCheck: function (t) { return se.circlesCheck(t); }, roundForm: function (g) { return se.roundForm(g); }, write: function (t, g) { return se.write(t, g); }
    };
    var res = [];
    for (var i = 0; i < maps.length; i++) {
      var m = maps[i], t, g0, wrong = [];
      if (m.text != null) {   // a reader's own file: its GraphML as sbgn.js sbOwn makes it; a file it does not read is left out
        t = m.text;
        try { g0 = window.sbgnml_read.graphml(t).text; } catch (e) { res.push([m.id, t.length, [], 'not read: ' + (e && e.message || e)]); continue; }
      } else { t = await (await fetch(m.downloads[0].url.replace(/^\//, ''))).text(); g0 = await (await fetch(m.editBase.replace(/^\//, ''))).text(); }
      var g = onPage.gml(t, g0), round = (function () { try { return se.roundForm(g); } catch (e) { return g; } })();
      var cases = [['gml', [t, g0]], ['membersOut', [t]], ['unique', [t, g0]], ['circlesCheck', [t]], ['roundForm', [g]], ['write', [t, round]]];
      for (var j = 0; j < cases.length; j++) {
        var fn = cases[j][0], a = cases[j][1], mine, theirs = await off(fn, a);
        try { mine = { out: onPage[fn].apply(null, a) }; } catch (e) { mine = { err: String(e && e.message || e) }; }
        if ('err' in mine || 'err' in theirs) { if (!('err' in mine && 'err' in theirs)) wrong.push(fn + ' failed ' + ('err' in mine ? 'on the page: ' + mine.err : 'in the worker: ' + theirs.err)); }
        else if (JSON.stringify(mine.out) !== JSON.stringify(theirs.out)) wrong.push(fn + ' differs');
      }
      res.push([m.id, t.length, wrong]);
    }
    w.terminate();
    return { res: res };
  }, given);
  if (out.err) { console.log('WRONG ' + out.err); process.exit(1); }
  var skipped = out.res.filter(function (r) { return r[3]; });
  skipped.forEach(function (r) { console.log('      ' + r[0] + ': ' + r[3] + ' (left out, as the editor refuses it)'); });
  out.res.forEach(function (r) { if (r[2].length) { bad++; console.log('WRONG ' + r[0] + ': ' + r[2].join('; ')); } });
  var n = out.res.length - skipped.length;
  console.log(n + ' SBGN-ML ' + (given.length ? 'files' : 'maps') + ', ' + (n - bad) + ' the same in the worker as on the page' + (bad ? ', ' + bad + ' WRONG' : '') + (skipped.length ? '; ' + skipped.length + ' not read' : ''));
  await b.close();
  process.exit(bad || !(out.res.length - skipped.length) ? 1 : 0);
})().catch(function (e) { console.error(e); process.exit(1); });
