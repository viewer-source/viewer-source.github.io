// The list of the browser tests (tests/browser-list.tsv): every test that opens a page in a browser, with the part of the
// end-of-block run it belongs to (1 to 10, run by Compare renderers on the live site), its place in the smoke set run
// after every release (1 to 3, or -), and the arguments it is run with, or "manual" and why it cannot run there.
// Arguments use {base} (the live site's address), {data} (a clone of the site's data repository) and {out} (an empty
// folder of its own); NAME=value at their start sets an environment variable, '' is an empty argument.
//   node tests/browser-list.js check   prints a line for each browser test not in the list and each line naming no test
//   node tests/browser-list.js write   adds the browser tests not yet listed (arguments read from their usage line, the
//                                      part with the fewest tests) and drops lines naming no test; lines kept as written
// A browser test is a file of tests/ that requires the browser library; tests/lib/ and the runner are not tests.
var fs = require('fs'), path = require('path');
var DIR = __dirname, LIST = path.join(DIR, 'browser-list.tsv'), PARTS = 10;
var HEAD = ['test', 'part', 'smoke', 'args'];
// own jobs in Compare renderers, or a run of their own: never in a part
var OWN = {
  'routes.js': 'its own job in Compare renderers',
  'loading-order.js': 'its own job in Compare renderers',
  'pairs.js': 'its own job in Compare renderers',
  'outside-files.js': 'run by the test sets (tools/test-set/run_set.sh)',
  'offline-firefox.js': 'Firefox only: Other browsers, browser firefox',
  'combine-live.js': 'needs python-libcombine',
  'test-files/browser.js': 'its own job in Compare renderers (test files: the editor\'s test files, TEST_FILES_TOKEN)'
};
function browserTests() {
  return fs.readdirSync(DIR).filter(function (f) {
    return /\.js$/.test(f) && f !== 'run-browser-list.js' && f !== 'browser-list.js' && /require\(['"]playwright['"]\)/.test(fs.readFileSync(path.join(DIR, f), 'utf8'));
  }).concat(fs.existsSync(path.join(DIR, 'test-files', 'browser.js')) ? ['test-files/browser.js'] : []).sort();   // the test files' browser part, in its folder
}
function read() {
  if (!fs.existsSync(LIST)) return [];
  return fs.readFileSync(LIST, 'utf8').split('\n').filter(function (l) { return l && !/^#/.test(l) && l.split('\t')[0] !== 'test'; }).map(function (l) {
    var c = l.split('\t'); return { test: c[0], part: c[1], smoke: c[2] || '-', args: c[3] || '' };
  });
}
// the arguments a test needs, from its first usage line: required ones filled in, optional ones left out except
// --data=, which only adds what the test can check
function argsOf(f) {
  if (OWN[f]) return { manual: OWN[f] };
  var src = fs.readFileSync(path.join(DIR, f), 'utf8'), m = new RegExp('node tests/' + f.replace('.', '\\.') + '([^\\n]*)').exec(src);
  var use = m ? m[1].replace(/\s{2,}\S.*$/, '').replace(/\s*\(--local.*$/, '') : '';
  var parts = use.match(/\[[^\]]*\]?|--[\w-]+=<[^>]*>|<[^>]*>|\S+/g) || [], out = [];
  for (var i = 0; i < parts.length; i++) {
    var p = parts[i];
    if (/^\[--data=/.test(p)) { out.push('--data={data}'); continue; }
    if (/^\[/.test(p) || /^--(local|live)$/.test(p)) continue;
    if (/^--data=</.test(p)) { out.push('--data={data}'); continue; }
    if (/^<(base|page|site) address>$/.test(p)) { out.push('{base}'); continue; }
    if (/^<(clone of the (site's )?data repository|data clone|the site's data folder|the site's data, cloned)>$/.test(p)) { out.push('{data}'); continue; }
    if (/^<out folder>$/.test(p)) { out.push('{out}'); continue; }
    if (/^</.test(p) || /^--\w+=</.test(p)) return { manual: 'needs ' + p };
  }
  return { args: out.join(' ') };
}
function write(rows) {
  var lines = ['# The browser tests and where each runs (tests/browser-list.js). part: 1 to 10 in the end-of-block run, or manual;',
    '# smoke: 1 to 3 in the run after every release, or -; args: {base} {data} {out}, or why it is manual.', HEAD.join('\t')];
  rows.sort(function (a, b) { return a.test < b.test ? -1 : 1; }).forEach(function (r) { lines.push([r.test, r.part, r.smoke, r.args].join('\t')); });
  fs.writeFileSync(LIST, lines.join('\n') + '\n');
}
var cmd = process.argv[2], tests = browserTests(), rows = read(), have = {};
rows.forEach(function (r) { have[r.test] = r; });
if (cmd === 'check') {
  var bad = [];
  tests.forEach(function (t) { if (!have[t]) bad.push('tests/' + t + ': a browser test in no line of tests/browser-list.tsv (node tests/browser-list.js write)'); });
  rows.forEach(function (r) { if (tests.indexOf(r.test) < 0) bad.push('tests/browser-list.tsv: ' + r.test + ' is no browser test of tests/'); });
  rows.forEach(function (r) {
    if (!/^([1-9]|10|manual)$/.test(r.part)) bad.push('tests/browser-list.tsv: ' + r.test + ' has part ' + r.part + ' (1 to 10 or manual)');
    if (!/^([123]|-)$/.test(r.smoke)) bad.push('tests/browser-list.tsv: ' + r.test + ' has smoke ' + r.smoke + ' (1 to 3 or -)');
  });
  bad.forEach(function (l) { console.log(l); });
  process.exit(bad.length ? 1 : 0);
} else if (cmd === 'write') {
  rows = rows.filter(function (r) { return tests.indexOf(r.test) >= 0; });
  var count = {}; for (var p = 1; p <= PARTS; p++) count[p] = 0;
  rows.forEach(function (r) { if (count[r.part] !== undefined) count[r.part]++; });
  tests.filter(function (t) { return !have[t]; }).forEach(function (t) {
    var a = argsOf(t);
    if (a.manual) { rows.push({ test: t, part: 'manual', smoke: '-', args: a.manual }); return; }
    var least = 1; for (var q = 2; q <= PARTS; q++) if (count[q] < count[least]) least = q;
    count[least]++; rows.push({ test: t, part: String(least), smoke: '-', args: a.args });
  });
  write(rows);
  console.log(rows.length + ' browser tests listed, ' + rows.filter(function (r) { return r.part === 'manual'; }).length + ' manual');
} else {
  console.log('usage: node tests/browser-list.js check|write');
  process.exit(2);
}
