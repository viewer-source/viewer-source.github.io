// Runs the browser tests of tests/browser-list.tsv on a live site, one after another, each to its end.
//   node tests/run-browser-list.js <part 1 to 10 | smoke-1 to smoke-3 | smoke | all> --data=<clone of the site's data repository> [--base=<address>] [--timeout=<minutes per test, default 10>]
//   node tests/run-browser-list.js --only=<test file, e.g. folder-groups.js> --data=<clone> [--base=...]: that test alone, with its
//   arguments from the list, whatever its part (Compare renderers' input only).
// A test that fails and is listed in tests/known-red.tsv is said as known red and does not fail the run; a test listed
// there that passes is said too, so its line is taken off. The exit is 1 when any test not listed there failed. Each
// test's time is printed, for placing tests into parts of even length. On GitHub the result is also written as a table
// into the run's summary. The data clone is also given to each test as VIEWER_DATA (tests/lib/open-map.js reads it when a
// test has no --data=). --base fills {base} only: a test whose address is optional runs on its own default. In args,
// NAME=value at the start sets an environment variable of that test, and '' gives an empty argument. A test past its
// limit is stopped with its browser (its process group); past --budget (minutes for the whole part, default 70) the
// tests left are said as not run, so a part's results are never lost to the job's own limit. The summary on GitHub is
// written after each test.
var fs = require('fs'), path = require('path'), os = require('os'), cp = require('child_process');
var DIR = __dirname, ROOT = path.join(DIR, '..');
var argv = process.argv.slice(2), which = argv.filter(function (a) { return !/^--/.test(a); })[0];
function opt(n, d) { var a = argv.filter(function (x) { return x.indexOf('--' + n + '=') === 0; })[0]; return a ? a.slice(n.length + 3) : d; }
var only = opt('only', '').replace(/^(viewer\/)?tests\//, ''), data = opt('data', ''), base = opt('base', 'https://viewer-source.github.io/'), limit = +opt('timeout', '10') * 60000, budget = +opt('budget', '70') * 60000, start = Date.now();
if ((!which && !only) || !data) { console.log('usage: node tests/run-browser-list.js <part | smoke-N | smoke | all> | --only=<test file> --data=<clone of the data repository> [--base=<address>]'); process.exit(2); }
if (only) which = only;
data = path.resolve(data);
function rows(file) {
  return fs.readFileSync(path.join(DIR, file), 'utf8').split('\n').filter(function (l) { return l && !/^#/.test(l); }).map(function (l) { return l.split('\t'); }).filter(function (c) { return c[0] !== 'test'; });
}
var list = rows('browser-list.tsv').filter(function (c) {
  if (only) {
    if (c[0] !== only) return false;
    if (c[1] === 'manual') { console.log(only + ' is manual in tests/browser-list.tsv: ' + (c[3] || '')); process.exit(2); }
    return true;
  }
  if (c[1] === 'manual') return false;
  if (which === 'all') return true;
  if (which === 'smoke') return c[2] !== '-';
  if (/^smoke-\d+$/.test(which)) return c[2] === which.slice(6);
  return c[1] === which;
});
var known = {}; rows('known-red.tsv').forEach(function (c) { known[c[0]] = c; });
if (!list.length) { console.log('no test in ' + which); process.exit(2); }
var gh = !!process.env.GITHUB_ACTIONS, results = [];
function summary(r) {
  if (!process.env.GITHUB_STEP_SUMMARY) return;
  if (!results.length || r === results[0]) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, '### Browser tests, ' + which + '\n\n| Test | Result | Seconds |\n|---|---|---|\n');
  fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, '| ' + r.test + ' | ' + r.state + (r.why ? ', ' + r.why : '') + ' | ' + r.secs + ' |\n');
}
// a test run in its own process group, so a timeout stops its browser too
function run(args, env) {
  return new Promise(function (done) {
    var ch = cp.spawn(process.execPath, args, { cwd: ROOT, stdio: 'inherit', detached: true, env: env }), late = false;
    var t = setTimeout(function () { late = true; try { process.kill(-ch.pid, 'SIGKILL'); } catch (e) {} }, limit);
    ch.on('exit', function (code, sig) { clearTimeout(t); try { process.kill(-ch.pid, 'SIGKILL'); } catch (e) {} done({ status: code, signal: sig, late: late }); });
  });
}
(async function () {
  for (var i = 0; i < list.length; i++) {
    var c = list[i];
    if (Date.now() - start > budget) { var nr = { test: c[0], state: 'not run', secs: 0, why: 'the part\'s ' + budget / 60000 + ' min were spent' }; console.log('not run  ' + c[0]); results.push(nr); summary(nr); continue; }
    var out = fs.mkdtempSync(path.join(os.tmpdir(), 'browser-test-')), env = Object.assign({}, process.env, { VIEWER_DATA: data });
    var args = (c[3] || '').split(/\s+/).filter(Boolean).map(function (a) { return a === "''" ? '' : a.replace(/\{base\}/g, base).replace(/\{data\}/g, data).replace(/\{out\}/g, out); });
    while (args.length && /^[A-Z_]+=/.test(args[0])) { var kv = args.shift(); env[kv.split('=')[0]] = kv.slice(kv.indexOf('=') + 1); }
    var t0 = Date.now();
    console.log((gh ? '::group::' : '== ') + c[0] + ' ' + args.join(' '));
    var r = await run([path.join('tests', c[0])].concat(args), env);
    var secs = Math.round((Date.now() - t0) / 1000), ok = r.status === 0, why = r.late ? 'stopped after ' + limit / 60000 + ' min' : r.signal ? 'killed (' + r.signal + ')' : '';
    if (gh) console.log('::endgroup::');
    var state = ok ? (known[c[0]] ? 'green, known red' : 'ok') : (known[c[0]] ? 'known red' : 'RED');
    console.log(state + '  ' + c[0] + '  ' + secs + ' s' + (why ? '  ' + why : ''));
    if (state === 'RED' && gh) console.log('::error::red: ' + c[0] + (why ? ' (' + why + ')' : ''));
    if (state === 'green, known red' && gh) console.log('::notice::' + c[0] + ' passed: take its line off tests/known-red.tsv');
    var res = { test: c[0], state: state, secs: secs, why: why }; results.push(res); summary(res);
  }
  finish();
})();
function finish() {
  var red = results.filter(function (r) { return r.state === 'RED'; }), kr = results.filter(function (r) { return r.state === 'known red'; });
  var back = results.filter(function (r) { return r.state === 'green, known red'; }), left = results.filter(function (r) { return r.state === 'not run'; });
  console.log('\n' + which + ': ' + results.length + ' tests, ' + results.filter(function (r) { return /^(ok|green)/.test(r.state); }).length + ' ok, ' + red.length + ' red, ' + kr.length + ' known red' + (left.length ? ', ' + left.length + ' not run (time)' : '') + (back.length ? ', ' + back.length + ' green that are listed as known red' : ''));
  red.forEach(function (r) { console.log('  red: ' + r.test); });
  left.forEach(function (r) { console.log('  not run: ' + r.test); });
  back.forEach(function (r) { console.log('  green, take off known-red.tsv: ' + r.test); });
  process.exit(red.length || left.length ? 1 : 0);
}
