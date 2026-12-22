// The quick check's reading of a test's usage line (tests/test-files/usage.js, quick.js argvOf): the viewer folder's
// place counted among the places only, an option's <...> with its spaces one token, so a browser test whose usage
// line starts with --data=<clone of the data repository> is served the working tree in its viewer folder's place, not
// run on the live site with an empty folder. Fixed cases, then every test's own usage line: each place before its
// viewer folder a whole [...] or <...>.
//   node tests/quick-usage.js
var fs = require('fs'), path = require('path'), U = require('./test-files/usage.js'), bad = 0;
var ok = function (what, v, more) { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + what + (more && !v ? '  ' + more : '')); };
[[' --data=<clone of the data repository> [base address] [viewer folder: its editor]', 1],
 [' [base address] [viewer folder: its editor and renderers]', 1],
 [' <the converter\'s repository> [viewer folder]', 1],
 [' --data=<a b> <the test files> [base address] [viewer folder]', 2],
 [' [address] [--local] --data=<clone of the data repository>', -1]].forEach(function (c) {
  ok('slot ' + c[1] + ' of' + c[0], U.slot(c[0]) === c[1], 'got ' + U.slot(c[0]));
});
var dir = __dirname, n = 0, wrong = [];
fs.readdirSync(dir).filter(function (f) { return /\.js$/.test(f); }).forEach(function (f) {
  var m = fs.readFileSync(path.join(dir, f), 'utf8').match(/^\/\/\s+node tests\/\S+(.*)$/m), k = m ? U.slot(m[1]) : -1;
  if (k < 0) return;
  n++;
  if (!U.places(m[1]).slice(0, k).every(function (x) { return /^\[[^\]]*\]$/.test(x) || /^<[^>]*>$/.test(x); })) wrong.push(f);
});
ok('every usage line with a viewer folder (' + n + ') read as whole places before it', n > 40 && !wrong.length, wrong.join(', '));
var cb = fs.readFileSync(path.join(dir, 'curved-bends-live.js'), 'utf8').match(/^\/\/\s+node tests\/\S+(.*)$/m)[1];
ok('curved-bends-live: its viewer folder second, after the base address', U.slot(cb) === 1, 'got ' + U.slot(cb));
console.log(bad ? bad + ' wrong' : 'all ok');
process.exit(bad ? 1 : 0);
