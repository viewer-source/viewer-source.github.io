// Runs the browser tests of tests/browser-list.tsv on a live site, one after another, each to its end.
//   node tests/run-browser-list.js <part 1 to 10 | smoke-1 to smoke-3 | smoke | all> --data=<clone of the site's data repository> [--base=<address>] [--timeout=<minutes per test, default 10>]
// A test that fails and is listed in tests/known-red.tsv is said as known red and does not fail the run; a test listed
// there that passes is said too, so its line is taken off. The exit is 1 when any test not listed there failed. Each
// test's time is printed, for placing tests into parts of even length. On GitHub the result is also written as a table
// into the run's summary. --base fills {base} only: a test whose address is optional runs on its own default.
var fs = require('fs'), path = require('path'), os = require('os'), cp = require('child_process');
var DIR = __dirname, ROOT = path.join(DIR, '..');
var argv = process.argv.slice(2), which = argv.filter(function (a) { return !/^--/.test(a); })[0];
function opt(n, d) { var a = argv.filter(function (x) { return x.indexOf('--' + n + '=') === 0; })[0]; return a ? a.slice(n.length + 3) : d; }
var data = opt('data', ''), base = opt('base', 'https://viewer-source.github.io/'), limit = +opt('timeout', '10') * 60000;
if (!which || !data) { console.log('usage: node tests/run-browser-list.js <part | smoke-N | smoke | all> --data=<clone of the data repository> [--base=<address>]'); process.exit(2); }
data = path.resolve(data);
function rows(file) {
  return fs.readFileSync(path.join(DIR, file), 'utf8').split('\n').filter(function (l) { return l && !/^#/.test(l); }).map(function (l) { return l.split('\t'); }).filter(function (c) { return c[0] !== 'test'; });
}
var list = rows('browser-list.tsv').filter(function (c) {
  if (c[1] === 'manual') return false;
  if (which === 'all') return true;
  if (which === 'smoke') return c[2] !== '-';
  if (/^smoke-\d+$/.test(which)) return c[2] === which.slice(6);
  return c[1] === which;
});
var known = {}; rows('known-red.tsv').forEach(function (c) { known[c[0]] = c; });
if (!list.length) { console.log('no test in ' + which); process.exit(2); }
var gh = !!process.env.GITHUB_ACTIONS, results = [];
list.forEach(function (c) {
  var out = fs.mkdtempSync(path.join(os.tmpdir(), 'browser-test-'));
  var args = (c[3] || '').split(/\s+/).filter(Boolean).map(function (a) { return a.replace(/\{base\}/g, base).replace(/\{data\}/g, data).replace(/\{out\}/g, out); });
  var t0 = Date.now();
  if (gh) console.log('::group::' + c[0] + ' ' + args.join(' '));
  else console.log('== ' + c[0] + ' ' + args.join(' '));
  var r = cp.spawnSync(process.execPath, [path.join('tests', c[0])].concat(args), { cwd: ROOT, stdio: 'inherit', timeout: limit, killSignal: 'SIGKILL' });
  var secs = Math.round((Date.now() - t0) / 1000), ok = r.status === 0, why = r.error && r.error.code === 'ETIMEDOUT' ? 'stopped after ' + limit / 60000 + ' min' : r.signal ? 'killed (' + r.signal + ')' : '';
  if (gh) console.log('::endgroup::');
  var state = ok ? (known[c[0]] ? 'green, known red' : 'ok') : (known[c[0]] ? 'known red' : 'RED');
  console.log(state + '  ' + c[0] + '  ' + secs + ' s' + (why ? '  ' + why : ''));
  if (state === 'RED' && gh) console.log('::error::red: ' + c[0] + (why ? ' (' + why + ')' : ''));
  if (state === 'green, known red' && gh) console.log('::notice::' + c[0] + ' passed: take its line off tests/known-red.tsv');
  results.push({ test: c[0], state: state, secs: secs, why: why });
});
var red = results.filter(function (r) { return r.state === 'RED'; }), kr = results.filter(function (r) { return r.state === 'known red'; }), back = results.filter(function (r) { return r.state === 'green, known red'; });
console.log('\n' + which + ': ' + results.length + ' tests, ' + (results.length - red.length - kr.length) + ' ok, ' + red.length + ' red, ' + kr.length + ' known red' + (back.length ? ', ' + back.length + ' green that are listed as known red' : ''));
red.forEach(function (r) { console.log('  red: ' + r.test); });
back.forEach(function (r) { console.log('  green, take off known-red.tsv: ' + r.test); });
if (process.env.GITHUB_STEP_SUMMARY) {
  var md = ['### Browser tests, ' + which, '', '| Test | Result | Seconds |', '|---|---|---|'];
  results.forEach(function (r) { md.push('| ' + r.test + ' | ' + r.state + (r.why ? ', ' + r.why : '') + ' | ' + r.secs + ' |'); });
  fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, md.join('\n') + '\n');
}
process.exit(red.length ? 1 : 0);
