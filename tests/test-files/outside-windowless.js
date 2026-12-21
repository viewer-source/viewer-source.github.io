// The outside quick set without a window (book/outside-maps.md, Two sets; the test files' strategy, rule 2: each check
// in one stage): the set's files (the data repository's test-maps/sets/quick.tsv, its copies in test-maps/sets/quick/)
// opened and drawn by the build's renderers as the runner draws the concept files (draw.js), then moved, renamed,
// deleted, saved, read back and undone with the editor's engines (edits.js). Run by tools/test-set/run_set.sh quick
// <roots> --windowless, the quick check's lane before a push; the same files in the browser (outside-files.js) run at
// the block's end with the extended set. A red listed in tests/known-red.tsv as outside-quick/<file> (drawing) or
// outside-quick/<file>:edits is said as known and does not fail. Names and counts only, never a file's content.
//   node tests/test-files/outside-windowless.js <clone of the site's data repository> [quick] [--json=<out>]
var fs = require('fs'), path = require('path');
var args = process.argv.slice(2), pos = args.filter(function (a) { return !a.startsWith('--'); });
var data = pos[0], which = pos[1] || 'quick', jsonOut = (args.find(function (a) { return a.indexOf('--json=') === 0; }) || '').slice(7);
if (!data) { console.log('usage: node tests/test-files/outside-windowless.js <clone of the site\'s data repository> [quick] [--json=<out>]'); process.exit(2); }
var sets = path.join(path.resolve(data), 'test-maps', 'sets'), list = path.join(sets, which + '.tsv');
if (!fs.existsSync(list)) { console.log('missing: ' + list); process.exit(2); }
var L = fs.readFileSync(list, 'utf8').split('\n').filter(function (l) { return l && !/^#/.test(l); }), head = L.shift().split('\t');
var rows = L.map(function (l) { var f = l.split('\t'), r = {}; head.forEach(function (h, i) { r[h] = f[i] || ''; }); return r; });
var copied = rows.filter(function (r) { return r.copy; });
if (copied.length < rows.length) console.log('not copied into the data repository, left to the browser run: ' + (rows.length - copied.length) + ' files');
// the set's format names as draw.js reads them for an .xml file
var FMT = { celldesigner: 'CellDesigner', sbml: 'SBML', sbgnml: 'SBGN-ML', 'graphml-yed': 'GraphML (yEd)' };
var toDraw = copied.map(function (r) {
  return { name: path.basename(r.copy), file: r.copy, kind: 'outside', format: FMT[r.format] || r.format, behaviour: r.expect === 'refused' ? 'refused' : '' };
});
var known = {}, kr = path.join(__dirname, '..', 'known-red.tsv');
if (fs.existsSync(kr)) fs.readFileSync(kr, 'utf8').split('\n').forEach(function (l) { var f = l.split('\t'); if (/^outside-quick\//.test(f[0])) known[f[0].slice(14)] = true; });
var errors = [], t0 = Date.now();
process.exitCode = 1;   // until the end: a run that stops on the way never passes
require('./draw.js')(toDraw, sets).then(function (d) {
  console.log('outside ' + which + ' set drawn without a window: ' + toDraw.length + ' files in ' + ((Date.now() - t0) / 1000).toFixed(1) + ' s');
  Object.keys(d.by).sort().forEach(function (f) { var b = d.by[f]; console.log('  ' + f + ': passed ' + b.passed + ', unsupported ' + b.unsupported + ', red ' + b.red); });
  d.rows.filter(function (x) { return x.result === 'red'; }).forEach(function (x) {
    if (known[x.name]) console.log('  red, known: ' + x.name + ': ' + x.why);
    else { console.log('  red: ' + x.name + ' (' + x.format + '): ' + x.why); errors.push('red: ' + x.name); }
  });
  var t1 = Date.now(), files = toDraw.filter(function (r) { return r.behaviour !== 'refused'; }).map(function (r) { return path.join(sets, r.file); });
  var ed = require('./edits.js')(files);
  console.log('edit actions without a window: ' + ((Date.now() - t1) / 1000).toFixed(1) + ' s; files with nothing to act on ' + ed.skipped.none + ', not read ' + ed.skipped.unread + ', not a format edited ' + ed.skipped.other);
  Object.keys(ed.by).sort().forEach(function (k) { console.log('  ' + k + ': ' + Object.keys(ed.by[k]).map(function (a) { return a + ' ' + ed.by[k][a][0] + ' passed, ' + ed.by[k][a][1] + ' red'; }).join('; ')); });
  ed.red.forEach(function (x) {
    var n = path.basename(x.file) + ':edits';
    if (known[n]) console.log('  red, known: ' + n + ' ' + x.action + ': ' + x.why);
    else { console.log('  red: ' + n + ' ' + x.action + ': ' + x.why); errors.push('red: ' + n + ' ' + x.action); }
  });
  if (jsonOut) fs.writeFileSync(jsonOut, JSON.stringify({ drawn: d.rows, edits: ed, errors: errors }, null, 1));
  if (errors.length) { console.log('errors: ' + errors.length); return; }
  process.exitCode = 0;
  console.log('ok');
}).catch(function (e) { console.log('stopped: ' + (e && e.stack || e)); });
