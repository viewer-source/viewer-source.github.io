// The converter's table of features (its mapconv/rules.py FEATURES, at the commit tests/converter-ref.txt names) against
// the notation matrix's conversion table (notes/notation-matrix/convert.tsv): every row of the converter's table is a
// row of the matrix (by its id, or by its feature's name where the matrix gives no id), and each of its seven
// directions has the code the matrix's cell starts with (K, A, M, S, E, -). A comparison, as the editor's own table is
// held against the matrix by notation-table.js; the converter's table is read by no other tool.
// Under Node, with Python 3 and the converter (tests/lib/converter.js).  node tests/converter-table.js
var fs = require('fs'), path = require('path'), cp = require('child_process');
var conv = require('./lib/converter.js'), bad = 0;
function ok(what, v, more) { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + what + (more && !v ? '  ' + more : '')); }

var notes = path.join(__dirname, '..', '..', 'notes', 'notation-matrix', 'convert.tsv');
var at = conv.found();
if (!at) { console.log('skip  no converter at hand (tests/lib/converter.js)'); process.exit(0); }
var table = JSON.parse(cp.execFileSync('python3', ['-m', 'mapconv.rules', '--table'], { cwd: at, encoding: 'utf8' }));

function cells(line) {   // a tab-separated line, its quoted cells unquoted as the matrix's build reads them
  return line.split('\t').map(function (c) { return /^".*"$/.test(c) ? c.slice(1, -1).replace(/""/g, '"') : c; });
}
var L = fs.readFileSync(notes, 'utf8').split('\n').filter(Boolean).map(cells), head = L[0], rows = {};
L.slice(1).forEach(function (r) {
  var o = {}; head.forEach(function (k, i) { o[k] = r[i] || ''; });
  rows[o.id !== '-' ? o.id : o.feature] = o;
});

var missing = [], differ = [];
Object.keys(table).forEach(function (id) {
  var m = rows[id];
  if (!m) { missing.push(id); return; }
  Object.keys(table[id]).forEach(function (dir) {
    var want = (/^([KAMSE-])/.exec(m[dir].trim()) || [])[1] || '?';
    if (table[id][dir] !== want) differ.push(id.split(',')[0] + ' ' + dir + ': ' + table[id][dir] + ' against ' + want);
  });
});
ok(Object.keys(table).length + ' rows of the converter\'s table, each a row of convert.tsv', !missing.length, missing.join('; '));
ok('every code as convert.tsv has it', !differ.length, differ.join('; '));
var ids = L.slice(1).map(function (r) { return r[0]; }).filter(function (x) { return x !== '-'; });
var none = ids.filter(function (x) { return !table[x]; });
ok('every id of convert.tsv a row of the converter\'s table', !none.length, none.join('; '));
console.log(bad ? bad + ' wrong' : 'all ok');
process.exit(bad ? 1 : 0);
