// The notation's table (renderers/converter/notation.js FEATURES) against what reads or repeats it:
//   the notation matrix (notes/notation-matrix: every id of editor.tsv and convert.tsv a row of the table, every row of the
//     table in editor.tsv, and its CellDesigner code the first letter of convert.tsv's sbgn_cd cell)
//   the table of pairs (_includes/atlas-app.html PAIRS): its rows of Strict SBGN and CellDesigner compatible against the
//     table's own targets are exactly the table's pairRows
//   sbgn_edit.js: SV_ON, UI_ON and MULTI the table's AUX
//   nothing lost to CellDesigner (M, S, E) that CellDesigner compatible allows without its reason in why.cdc
//   the palette's signs and the check's detectors (release/feature-rows.js, run by release/check.js)
// Under Node, no browser.  node tests/notation-table.js [viewer folder]
var fs = require('fs'), path = require('path');
var dir = path.resolve(process.argv[2] || path.join(__dirname, '..')), notes = path.join(dir, '..', 'notes', 'notation-matrix');
var N = require(path.join(dir, 'renderers', 'converter', 'notation.js')), bad = 0;
function ok(what, v, more) { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + what + (more && !v ? '  ' + more : '')); }
var ids = {}; N.FEATURES.forEach(function (r) { ids[r.id] = r; });
ok('every row has a unique id', Object.keys(ids).length === N.FEATURES.length);

function tsv(f) {
  var L = fs.readFileSync(path.join(notes, f), 'utf8').split('\n').filter(Boolean).map(function (l) { return l.split('\t'); }), h = L[0];
  return L.slice(1).map(function (r) { var o = {}; h.forEach(function (k, i) { o[k] = r[i] || ''; }); return o; });
}
if (fs.existsSync(notes)) {
  var ed = tsv('editor.tsv'), cv = tsv('convert.tsv'), inEd = {};
  [['editor.tsv', ed], ['convert.tsv', cv]].forEach(function (q) {
    var unknown = [];
    q[1].forEach(function (r) { (r.id === '-' ? [] : r.id.split(',')).forEach(function (x) { if (!ids[x]) unknown.push(x); if (q[0] === 'editor.tsv') inEd[x] = 1; }); });
    ok(q[0] + ': every id a row of the table', !unknown.length, unknown.join(', '));
  });
  var missing = N.FEATURES.filter(function (r) { return !inEd[r.id]; }).map(function (r) { return r.id; });
  ok('every row of the table in editor.tsv', !missing.length, missing.join(', '));
  var differ = [];
  cv.forEach(function (r) {
    var code = (/^([KAMSE])\b/.exec(r.sbgn_cd) || [])[1];
    if (!code || r.id === '-') return;
    r.id.split(',').forEach(function (x) { if (ids[x] && ids[x].cd !== code) differ.push(x + ' ' + ids[x].cd + ' against ' + code); });
  });
  ok('CellDesigner codes as convert.tsv has them', !differ.length, differ.join('; '));
} else console.log('skip  the notation matrix (notes/notation-matrix) is not beside this viewer folder');

var page = fs.readFileSync(path.join(dir, '_includes', 'atlas-app.html'), 'utf8'), m = /var PAIRS = \[([\s\S]*?)\n  \];/.exec(page), pairs = [];
if (m) m[1].replace(/\['(\w+)', '(\w+)', '(\w+)'\]/g, function (x, a, b, c) { pairs.push([a, b, c]); return x; });
var targets = {}; N.pairRows().forEach(function (p) { targets[p[1]] = 1; });
var mine = pairs.filter(function (p) { return (p[0] === 'sbgn' || p[0] === 'cdc') && targets[p[1]]; }).map(String).sort(), want = N.pairRows().map(String).sort();
ok('the table of pairs: its limit rows are the table\'s (' + want.length + ')', m && mine.join(' ') === want.join(' '), 'PAIRS ' + mine.join(' ') + ' | table ' + want.join(' '));

var se = fs.readFileSync(path.join(dir, 'renderers', 'converter', 'sbgn_edit.js'), 'utf8');
function alt(name) { var q = new RegExp(name + ' = /\\^\\(([^)]*)\\)').exec(se); return q ? q[1].split('|').sort().join() : null; }
ok('sbgn_edit SV_ON is the table\'s state variables', alt('SV_ON') === N.AUX.stateVariable.slice().sort().join(), alt('SV_ON'));
ok('sbgn_edit UI_ON is the table\'s units', alt('UI_ON') === N.AUX.unit.slice().sort().join(), alt('UI_ON'));
ok('sbgn_edit MULTI is the table\'s multimers', alt('MULTI') === N.AUX.multimer.slice().sort().join(), alt('MULTI'));

var lost = N.FEATURES.filter(function (r) { return /^[MSE]$/.test(r.cd || '') && (N.says(r, 'cdc', 'pd') !== 'refuse' || (r.offered && r.offered.af !== 'no' && N.says(r, 'cdc', 'af') !== 'refuse')) && !(r.why && r.why.cdc); }).map(function (r) { return r.id; });
ok('nothing lost to CellDesigner allowed under CellDesigner compatible without a reason', !lost.length, lost.join(', '));

var rel = path.join(dir, '..', 'release', 'feature-rows.js');
if (fs.existsSync(rel)) { var fr = require(rel).featureRows(dir); ok('palette signs and detectors each with a row', !fr.length, fr.join('; ')); }
console.log(bad ? bad + ' wrong' : 'all ok');
process.exit(bad ? 1 : 0);
