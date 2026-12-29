// The quick check (the test files' notes/test-files-book/strategy.md, stage 1; plan.md, C5): one command a session runs
// before each push, up to 10 minutes on one machine, about 5 aimed at. It runs at once, in lanes side by side:
//   - the windowless heap on every concept file and card: each drawn again as its picture beside it (pictures.js), the
//     runner (run.js --draw --edits: read, drawn, saved, read back, the edit actions and undo) and the eleven slow Node
//     tests on the concept files (quick-windowless.sh); the outside quick set (45 files other tools wrote, the data
//     repository's test-maps/sets/quick.tsv) drawn and edited the same way, with its MINERVA check
//     (tools/test-set/run_set.sh quick --windowless; the data clone sits beside the others);
//   - the cards (12 on 21 December) in the browser, each opened once in the Edit window and compared frame by frame (browser.js --cards);
//   - one medium real map another tool wrote opened, a node dragged, saved, read back, undone, downloaded (real-map.js),
//     of the format the change touches (SBGN-ML when it touches none or several);
//   - the browser regular tests (tests/heaps.tsv) of the areas the change touches (tests/test-files/areas.tsv: a changed
//     path under viewer/ names its areas, a path no area holds names every area), the tests tools/tests-for.js names
//     first, then the most areas shared, then the quickest; chosen by their seconds in the last full run until the lanes
//     are full at the aim (--aim, 5 minutes), the rest said as left to the full run. Each served the working tree
//     (--local or the viewer folder, as its usage line says); a test that can only test the live site is left to the
//     full run, said.
// Every browser part runs the working tree's editor and renderers in the live page, so the check tests the change before
// it is pushed. It prints each part's time, the five slowest, the total; past 10 minutes it names the slowest to move to
// the full run. A red listed in tests/known-red.tsv is said as known and does not fail; a red browser part is run again
// alone once at the end, and green alone it is said as flaky; any other red fails (exit 1).
//   node tests/test-files/quick.js <the test files' folder> --data=<clone of the site's data repository>
//        [<commit range>] [--aim=<minutes, default 5>] [--lanes=<browser lanes, default 2>] [--no-browser]
// From the viewer's folder. The commit range is the change (abc^..abc); without one, the working tree and the commits not
// yet on origin/main, as tools/tests-for.js reads it. The data clone's maps/, test-maps/, cache/ and parked/ are linked
// beside the viewer when missing, as the Node tests read them there (run-all.sh), and the links taken away at the end
// (the release check reads viewer/ and stops on them).
var fs = require('fs'), path = require('path'), os = require('os'), cp = require('child_process');
var VIEWER = path.join(__dirname, '..', '..'), TESTS = path.join(VIEWER, 'tests'), REPO = path.join(VIEWER, '..');
var args = process.argv.slice(2), pos = args.filter(function (a) { return !a.startsWith('--'); });
function opt(n, d) { var a = args.find(function (x) { return x.indexOf('--' + n + '=') === 0; }); return a ? a.slice(n.length + 3) : d; }
var root = pos[0], range = pos[1], data = opt('data', process.env.VIEWER_DATA || ''), aim = +opt('aim', '5') * 60, lanes = +opt('lanes', '2');
var noBrowser = args.indexOf('--no-browser') >= 0, BASE = 'https://viewer-source.github.io/', LIMIT = 600;
if (!root || !data || !fs.existsSync(path.join(root, 'concepts.tsv'))) { console.log('usage: node tests/test-files/quick.js <the test files\' folder> --data=<clone of the site\'s data repository> [<commit range>] [--aim=<minutes>] [--lanes=<n>] [--no-browser]'); process.exit(2); }
root = path.resolve(root); data = path.resolve(data);
var linked = [];
['maps', 'test-maps', 'cache', 'parked'].forEach(function (d) { var p = path.join(VIEWER, d); if (!fs.existsSync(p) && fs.existsSync(path.join(data, d))) { fs.symlinkSync(path.join(data, d), p); linked.push(p); } });
function unlink() { linked.forEach(function (p) { try { fs.unlinkSync(p); } catch (e) {} }); linked = []; }
process.on('exit', unlink); process.on('SIGINT', function () { unlink(); process.exit(130); });

function tsv(file) {
  var L = fs.readFileSync(file, 'utf8').split('\n').filter(function (l) { return l && !/^#/.test(l); }), head = L.shift().split('\t');
  return L.map(function (l) { var f = l.split('\t'), r = {}; head.forEach(function (h, i) { r[h] = f[i] || ''; }); return r; });
}
function git(a) { return cp.execFileSync('git', a, { cwd: REPO, encoding: 'utf8', maxBuffer: 1 << 28 }); }

// the change: its paths under viewer/, tests left out
var changed;
if (range) changed = git(['diff', '--name-only', range, '--', 'viewer']);
else { var up = 'HEAD'; try { up = git(['merge-base', 'HEAD', 'origin/main']).trim(); } catch (e) {} changed = git(['diff', '--name-only', up, '--', 'viewer']) + git(['ls-files', '--others', '--exclude-standard', '--', 'viewer']); }
changed = changed.split('\n').filter(Boolean).map(function (p) { return p.replace(/^viewer\//, ''); });
var code = changed.filter(function (p) { return !/^tests\//.test(p) && !/\.md$/.test(p); });
var testsChanged = changed.filter(function (p) { return /^tests\/[^/]+\.js$/.test(p); }).map(function (p) { return p.slice(6); });
var AREAS = tsv(path.join(TESTS, 'test-files', 'areas.tsv')), areas = {};
code.forEach(function (p) {
  var hit = AREAS.filter(function (a) { return a.sources.split(',').map(function (s) { return s.trim(); }).some(function (s) { return s && (s.slice(-1) === '/' ? p.indexOf(s) === 0 : p === s); }); });
  (hit.length ? hit : AREAS).forEach(function (a) { areas[a.area] = 1; });
});
var touched = Object.keys(areas).sort();
// the real map by the format the change touches
var fmts = ['celldesigner', 'graphml', 'sbgn'].filter(function (f) { return areas[f]; });
var realFormat = fmts.length === 1 ? fmts[0] : 'sbgn';

// the browser regular tests of those areas, ranked: named by tests-for first, then shared areas, then the quickest
var heaps = tsv(path.join(TESTS, 'heaps.tsv')), list = {}; tsv(path.join(TESTS, 'browser-list.tsv')).forEach(function (r) { list[r.test] = r; });
var named = {};
if (code.length) {
  try {
    var out = cp.execFileSync(process.execPath, [path.join(REPO, 'tools', 'tests-for.js'), '--all'].concat(range ? [range] : []), { cwd: REPO, encoding: 'utf8', maxBuffer: 1 << 26 });
    out.split('\n').forEach(function (l, i) { var m = l.match(/^\s+node tests\/([\w.-]+\.js)/); if (m) named[m[1]] = i + 1; });
  } catch (e) {}
}
testsChanged.forEach(function (t) { named[t] = named[t] || 0.5; });   // a browser test changed in this change runs first
var regular = heaps.filter(function (r) { return r.heap === 'browser regular' || (named[r.test] === 0.5 && list[r.test] && list[r.test].part !== 'manual'); });
var candidates = regular.map(function (r) {
  var shared = r.areas.split(',').filter(function (a) { return areas[a]; }).length;
  return { test: r.test, secs: +r.seconds || 60, shared: shared, named: named[r.test] || 0, areas: r.areas };
}).filter(function (c) { return (c.shared || c.named) && c.test !== 'panel-buttons-look.js'; });   // panel-buttons-look.js runs in every quick check (below)
candidates.sort(function (a, b) { return (b.named ? 1 : 0) - (a.named ? 1 : 0) || (a.named && b.named ? a.named - b.named : 0) || b.shared - a.shared || a.secs - b.secs || (a.test < b.test ? -1 : 1); });

// how a browser test is served the working tree, from its usage line: [argv] or null (it tests the live site only)
function usage(t) { var txt = fs.readFileSync(path.join(TESTS, t), 'utf8'), m = txt.match(/^\/\/\s+node tests\/\S+(.*)$/m); return { txt: txt, line: m ? m[1] : '' }; }
function argvOf(t, out) {
  var u = usage(t), row = list[t] || { args: '' }, env = {};
  var given = (row.args || '').replace(/\{base\}/g, BASE).replace(/\{data\}/g, data).replace(/\{out\}/g, out);
  var parts = (given.match(/'[^']*'|\S+/g) || []).map(function (p) { return p.replace(/^'(.*)'$/, '$1'); });
  while (parts.length && /^[A-Z_]+=/.test(parts[0])) { var kv = parts.shift().split('='); env[kv[0]] = kv.slice(1).join('='); }
  if (/['"]--local['"]/.test(u.txt)) return { argv: parts.concat(['--local']), env: env };
  var k = require('./usage.js').slot(u.line);   // the viewer folder's place in the usage line
  if (k < 0) return null;
  var posArgs = parts.filter(function (p) { return !/^--/.test(p); }), opts = parts.filter(function (p) { return /^--/.test(p); });
  for (var i = posArgs.length; i < k; i++) posArgs.push('');   // an empty slot: the test's own default (its address is often a map's)
  posArgs[k] = VIEWER;
  return { argv: posArgs.concat(opts), env: env };
}

var known = {}; tsv(path.join(TESTS, 'known-red.tsv')).forEach(function (r) { known[r.test] = r; });
var t0 = Date.now(), times = [], reds = [], knownReds = [], notes = [], rerun = {};
function run(name, argv, env, cwd, limit) {
  return new Promise(function (done) {
    var s = Date.now(), outText = '', ch = cp.spawn(argv[0], argv.slice(1), { cwd: cwd || VIEWER, detached: true, env: Object.assign({}, process.env, { VIEWER_DATA: data }, env || {}) });
    var late = setTimeout(function () { try { process.kill(-ch.pid, 'SIGKILL'); } catch (e) {} outText += '\nstopped at its limit of ' + limit + ' s'; }, (limit || LIMIT) * 1000);
    ch.stdout.on('data', function (d) { outText += d; }); ch.stderr.on('data', function (d) { outText += d; });
    ch.on('close', function (c) {
      clearTimeout(late);
      var secs = (Date.now() - s) / 1000;
      times.push({ name: name, secs: secs });
      done({ name: name, ok: c === 0, secs: secs, out: outText });
    });
  });
}
function lastLines(t, n) { return t.split('\n').filter(function (l) { return l.trim() && !/^::/.test(l); }).slice(-n).join('\n    '); }
function report(r, knownName) {
  var state = r.ok ? 'ok' : (knownName && known[knownName] ? 'red, known' : 'red');
  console.log(r.name + ': ' + state + ', ' + r.secs.toFixed(0) + ' s');
  if (state === 'red') { reds.push(r.name); var rl = r.out.split('\n').filter(function (l) { return /^\s*(red|WRONG|stopped)\b/.test(l); }); console.log('    ' + (rl.length ? rl.slice(0, 12).map(function (l) { return l.trim().slice(0, 240); }).join('\n    ') : lastLines(r.out, 8))); }
  if (state === 'red, known') knownReds.push(r.name);
}

(async function () {
  console.log('Changed under viewer/: ' + (changed.length ? changed.length + ' paths' : 'nothing') + '; areas: ' + (touched.length ? touched.join(', ') : 'none') + (code.length ? '' : ' (no code changed: the fixed parts only, and any changed browser test)'));
  var node = process.execPath, tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'quick-'));
  // two windowless lanes: the pictures and the runner, then the slow Node tests split in two by their seconds on the
  // concept files (about 2 to 2.5 minutes each); they share no state. Measured 22 December on 4 cores: the first lane
  // 184 s and the second 268 s with sbgn-names (55 s alone) in the second, which reached 377 to 450 s on a loaded
  // machine against the 600 s limit; sbgn-names is in the first
  var slow = async function (names) {
    var r = await run('slow windowless tests: ' + names, ['sh', 'tests/test-files/quick-windowless.sh', root], { ONLY: names });
    report(r);
    r.out.split('\n').forEach(function (l) { var m = l.match(/^([\w-]+): (ok|red), (\d+) s$/); if (m) times.push({ name: '  ' + m[1] + ' (in quick-windowless)', secs: +m[3], inner: true }); });
  };
  var windowless = Promise.all([
    (async function () {
      report(await run('interface recipe (recipe.js)', [node, 'tests/recipe.js']));   // classes and values, under a second
      report(await run('pictures (pictures.js)', [node, 'tests/test-files/pictures.js', root]));
      report(await run('runner (run.js --draw --edits)', [node, 'tests/test-files/run.js', root, '--draw', '--edits']));
      await slow('sbgn-create sbgn-icon-props cd-make-main cd-live sbgn-names');
    })(),
    (async function () {
      await slow('sbgn-connect membership clip cd-modifier-spot sbgn-edit clip-graphml');
      // the outside quick set without a window and its MINERVA check (book/outside-maps.md, Two sets); its browser run
      // is the block's end, with the extended set
      report(await run('outside quick set, windowless (run_set.sh quick --windowless)', ['sh', path.join(REPO, 'tools', 'test-set', 'run_set.sh'), 'quick', path.dirname(data), '--windowless']));
    })()
  ]);
  var browser = Promise.resolve();
  var chosen = [], left = [], liveOnly = [];
  if (!noBrowser) {
    // the browser lanes: the cards and the real map first, then the area tests by their seconds, as long as the lane
    // with the least left finishes by the aim
    var load = [45, 20].concat(new Array(Math.max(0, lanes - 2)).fill(0)).slice(0, Math.max(lanes, 1));
    if (lanes < 2) load = [65];
    candidates.forEach(function (c) {
      var a = argvOf(c.test, tmp);
      if (!a) { liveOnly.push(c.test); return; }
      var i = load.indexOf(Math.min.apply(null, load));
      if (load[i] + c.secs * 1.3 > aim && !(c.named === 0.5)) { left.push(c); return; }   // GitHub's seconds, about a third slower here beside the windowless lane
      load[i] += c.secs * 1.3; c.a = a; chosen.push(c);
    });
    var queue = [
      { name: 'cards in the browser (browser.js --cards)', argv: [node, 'tests/test-files/browser.js', root, '--local', '--cards'], knownAs: null },
      { name: 'real map, ' + realFormat + ' (real-map.js)', argv: [node, 'tests/test-files/real-map.js', root, realFormat, '--local'], knownAs: null },
      // the panels' text buttons in the drop-downs' look, Settings and the Edit window on both formats (book viewer/interface-recipe-4), always, as recipe.js
      { name: 'panel buttons look (panel-buttons-look.js)', argv: [node, 'tests/panel-buttons-look.js', BASE, VIEWER], env: range ? { REV: range.split('..')[0] } : null, knownAs: 'panel-buttons-look.js' }
    ].concat(chosen.map(function (c) { return { name: c.test, argv: [node, path.join('tests', c.test)].concat(c.a.argv), env: c.a.env, knownAs: c.test }; }));
    var nCards = fs.readdirSync(root).filter(function (d) { return fs.statSync(path.join(root, d)).isDirectory(); }).reduce(function (n, d) { return n + fs.readdirSync(path.join(root, d)).filter(function (f) { return /^card.*\.frames\.json$/.test(f); }).length; }, 0);
    console.log('Browser: the ' + nCards + ' cards, the real map, ' + chosen.length + ' area tests in ' + lanes + ' lanes' + (left.length ? '; ' + left.length + ' left to the full run (over the aim)' : '') + (liveOnly.length ? '; ' + liveOnly.length + ' test only the live site, left to the full run' : ''));
    browser = Promise.all(new Array(Math.max(lanes, 1)).fill(0).map(async function () {
      while (queue.length) { var q = queue.shift(), r = await run(q.name, q.argv, q.env); rerun[q.name] = q; report(r, q.knownAs); }
    }));
  }
  await Promise.all([windowless, browser]);
  // a red browser test run again alone once, the lanes done (as Playwright's retries): passing alone, it is said as
  // flaky under the check's load and does not fail; red again, it is red
  var again = reds.filter(function (n) { return rerun[n]; }), flaky = [];
  for (var i = 0; i < again.length; i++) {
    var q = rerun[again[i]], r = await run(q.name + ' (again, alone)', q.argv, q.env);
    if (r.ok) { reds.splice(reds.indexOf(q.name), 1); flaky.push(q.name); console.log(q.name + ': ok alone, ' + r.secs.toFixed(0) + ' s (red beside the other lanes: flaky under load)'); }
    else console.log(q.name + ': red again alone, ' + r.secs.toFixed(0) + ' s');
  }
  fs.rmSync(tmp, { recursive: true, force: true });
  var total = (Date.now() - t0) / 1000;
  console.log('');
  console.log('Five slowest: ' + times.slice().sort(function (a, b) { return b.secs - a.secs; }).slice(0, 5).map(function (x) { return x.name.trim() + ' ' + x.secs.toFixed(0) + ' s'; }).join('; '));
  if (left.length) console.log('Left to the full run (over the aim): ' + left.map(function (c) { return c.test; }).join(', '));
  if (liveOnly.length) console.log('Left to the full run (they test the live site only): ' + liveOnly.join(', '));
  if (flaky.length) console.log('Flaky under load (red beside the other lanes, green alone; for the full run to watch): ' + flaky.join(', '));
  if (knownReds.length) console.log('Red, known (tests/known-red.tsv): ' + knownReds.join(', '));
  console.log('Quick check: ' + (total / 60).toFixed(1) + ' minutes (' + total.toFixed(0) + ' s)' + (total > LIMIT ? '; past 10 minutes: move the slowest above to the full run' : ''));
  console.log(reds.length ? 'red: ' + reds.join(', ') : 'ok');
  process.exitCode = reds.length ? 1 : 0;
})().catch(function (e) { console.log('stopped: ' + (e.stack || e)); process.exitCode = 1; });
