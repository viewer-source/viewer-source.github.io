// The read-ahead's worker (renderers/converter/sbgn_worker.js, book/loading-order.md, step 3) against the page: every
// call the editor makes there (editor/src/sbgn.js sbOff: gml, membersOut, unique, circlesCheck, roundForm, write) gives,
// on every SBGN-ML map of the demo, byte for byte what the same call gives on the page with the browser's own parser, on
// the map's file and the build's GraphML (editBase). A difference would open a map made ready ahead otherwise than one
// opened at the click.
//   node tests/ahead-worker.js [base address] [--live]
// The working tree's renderers are routed into the page (the worker and sbgn_edit.js), unless --live. Exit 1 on a difference.
var { chromium } = require('playwright'), path = require('path'), fs = require('fs');
var args = process.argv.slice(2), live = args.indexOf('--live') >= 0;
args = args.filter(function (a) { return a.slice(0, 2) !== '--'; });
var base = args[0] || 'https://viewer-source.github.io/', here = path.join(__dirname, '..');
(async function () {
  var b = await chromium.launch(), page = await (await b.newContext()).newPage(), bad = 0;
  if (!live) await page.route(/\/renderers\/[\w\/.-]+\.js(\?|$)/, function (r) {
    var f = path.join(here, 'renderers', r.request().url().split('/renderers/')[1].split('?')[0]);
    if (fs.existsSync(f)) r.fulfill({ contentType: 'application/javascript', body: fs.readFileSync(f, 'utf8') }); else r.continue();
  });
  await page.goto(base + 'index.json');
  var out = await page.evaluate(async function () {
    var maps = (await (await fetch('index.json', { cache: 'no-cache' })).json()).filter(function (m) {
      var d = m.downloads && m.downloads[0];
      return m.kind === 'map' && m.editBase && d && /\.(sbgn|nwt)$/.test(d.url);
    });
    await new Promise(function (res, rej) { var s = document.createElement('script'); s.src = 'renderers/converter/sbgn_edit.js'; s.onload = res; s.onerror = rej; document.head.appendChild(s); });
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
      var m = maps[i], t = await (await fetch(m.downloads[0].url.replace(/^\//, ''))).text(), g0 = await (await fetch(m.editBase.replace(/^\//, ''))).text(), wrong = [];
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
  });
  if (out.err) { console.log('WRONG ' + out.err); process.exit(1); }
  out.res.forEach(function (r) { if (r[2].length) { bad++; console.log('WRONG ' + r[0] + ': ' + r[2].join('; ')); } });
  console.log(out.res.length + ' SBGN-ML maps, ' + (out.res.length - bad) + ' the same in the worker as on the page' + (bad ? ', ' + bad + ' WRONG' : ''));
  await b.close();
  process.exit(bad || !out.res.length ? 1 : 0);
})().catch(function (e) { console.error(e); process.exit(1); });
