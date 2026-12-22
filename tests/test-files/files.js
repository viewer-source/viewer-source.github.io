// The concept files and cards of one format, for the quick check: the slow windowless tests take them in place of the
// whole demo (the test files' notes/test-files-book/plan.md, C1b). Prints one path a line; a file with a <name>.message.txt
// beside it (a refusal, or a file drawn only in the browser) and a file no reader opens as its format are left out.
//   node tests/test-files/files.js <the test files' folder> sbgn|celldesigner|graphml|sbml
var fs = require('fs'), path = require('path');
var FOLDERS = { sbgn: ['sbgn-pd', 'sbgn-af'], celldesigner: ['celldesigner'], graphml: ['graphml'], sbml: ['sbml'] };
var EXT = { sbgn: /\.sbgn$/, celldesigner: /\.xml$/, graphml: /\.graphml$/, sbml: /\.(xml|sbml)$/ };
// QUICK_TEST=<test> in the environment: that test's known reds on the concept files (tests/known-red.tsv, lines
// quick/<test>/<folder>/<file>) are left out of its list and said, so a new red in the same test still shows.
function knownFor(test) {
  var f = path.join(__dirname, '..', 'known-red.tsv'), K = {};
  if (!test || !fs.existsSync(f)) return K;
  fs.readFileSync(f, 'utf8').split('\n').forEach(function (l) { var c = l.split('\t')[0], pre = 'quick/' + test + '/'; if (c.indexOf(pre) === 0) K[c.slice(pre.length)] = true; });
  return K;
}
function list(root, kind) {
var out = [], K = knownFor(process.env.QUICK_TEST), left = [];
FOLDERS[kind].forEach(function (d) {
  var dir = path.join(root, d);
  if (!fs.existsSync(dir)) return;
  fs.readdirSync(dir).sort().forEach(function (f) {
    if (!EXT[kind].test(f)) return;
    var p = path.join(dir, f), base = f.replace(/\.[^.]+$/, '');
    if (fs.existsSync(path.join(dir, base + '.message.txt'))) return;
    var head = fs.readFileSync(p, 'utf8').slice(0, 2000);
    if (!/^\s*(<\?xml|<)/.test(head)) return;
    if (kind === 'celldesigner' && !/celldesigner/.test(head)) return;
    if (K[d + '/' + f]) { left.push(d + '/' + f); return; }
    out.push(p);
  });
});
if (left.length) console.error('known red, left out of ' + process.env.QUICK_TEST + ': ' + left.join(', '));
return out;
}
// In a test: the files of --concepts=<the test files' folder> when it is given, else null (the test's own list).
function fromArgs(kind) {
  var a = process.argv.find(function (x) { return x.indexOf('--concepts=') === 0; });
  return a ? list(a.slice(11), kind) : null;
}
module.exports = { list: list, fromArgs: fromArgs };
if (require.main === module) {
  var root = process.argv[2], kind = process.argv[3];
  if (!root || !FOLDERS[kind]) { console.error('usage: node tests/test-files/files.js <the test files\' folder> sbgn|celldesigner|graphml|sbml'); process.exit(2); }
  var out = list(root, kind);
  if (!out.length) { console.error('no ' + kind + ' files under ' + root); process.exit(1); }
  console.log(out.join('\n'));
}
