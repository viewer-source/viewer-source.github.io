// Find's readings (renderers/annotation/find.js readings, readOn; book viewer/annotating-processes-8): when the tables
// give no candidate, the name read again: phosphate shorthand, a line-break hyphen, "ERK1/2" as two names (never after
// a hyphen: COX-1/2). The readings alone, then Find on the site's real tables (a clone of the site's data repository).
//   node tests/find-readings.js --data=<clone of the site's data repository>
'use strict';
var fs = require('fs'), path = require('path'), zlib = require('zlib');
var A = path.join(__dirname, '../renderers/annotation'), T = require(path.join(A, 'tables.js')), F = require(path.join(A, 'find.js'));
var data = (process.argv.find(function (a) { return /^--data=/.test(a); }) || '').slice(7);
var bad = 0, ok = function (what, v, more) { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + what + (!v && more ? '  ' + more : '')); };
var R = F.readings ? F.readings : function () { return 'none'; }, J = JSON.stringify;
[['molecule', 'glucose 6P', { one: 'glucose 6-phosphate' }], ['molecule', 'fructose 1,6P', { one: 'fructose 1,6-bisphosphate' }],
 ['molecule', 'β-D-fructose-1,6P2', { one: 'β-D-fructose 1,6-bisphosphate' }], ['molecule', 'β-D-fructose-6P', { one: 'β-D-fructose 6-phosphate' }],
 ['molecule', 'DHA-P', { one: 'DHA phosphate' }], ['molecule', 'phospho- creatine', { one: 'phosphocreatine' }],
 ['protein', 'glucose-6P isomerase', { one: 'glucose-6-phosphate isomerase' }], ['protein', 'triose-P isomerase', { one: 'triose phosphate isomerase' }],
 ['protein', 'ERK1/2', { pair: ['ERK1', 'ERK2'] }], ['protein', 'INPP4A/B', { pair: ['INPP4A', 'INPP4B'] }], ['protein', 'COX-1/2', null],
 ['molecule', 'ERK1/2', null], ['protein', 'aldolase', null], ['molecule', 'ATP', null]
].forEach(function (c) { var g = R(c[0], c[1]); ok('reading ' + c[0] + ' "' + c[1] + '" -> ' + J(c[2]), J(g) === J(c[2]), 'got ' + J(g)); });
if (!data) { console.log('(no --data: Find on the tables skipped)'); }
else {
  var texts = {};
  T.NAMES.filter(function (n) { return n !== 'learned'; }).forEach(function (n) { var f = path.join(data, 'annotation', n + '.tsv.gz'); if (fs.existsSync(f)) texts[n] = zlib.gunzipSync(fs.readFileSync(f)).toString('utf8'); });
  var ix = T.index(texts); ix.learned = T.index({}, []).learned;
  var find = function (kind, l) { return F.find({ id: 'x', kind: kind, label: l, keys: [] }, l, ix, { items: [], procs: [] }); };
  var names = function (r) { return (r.rows || []).map(function (x) { return x.name; }); };
  var r = find('protein', 'ERK1/2');
  ok('ERK1/2: a family of MAPK3 and MAPK1, read as ERK1 and ERK2, nothing ticked', r.mode === 'family' && J(names(r)) === J(['MAPK3', 'MAPK1']) && /read as ERK1 and ERK2/.test(r.head), J(r).slice(0, 300));
  r = find('protein', 'IRS1/2');
  ok('IRS1/2: IRS1 and IRS2 offered, nothing written', r.mode === 'family' && J(names(r)) === J(['IRS1', 'IRS2']), J(r).slice(0, 300));
  r = find('molecule', 'β-D-fructose-6P');
  ok('β-D-fructose-6P: beta-D-fructofuranose 6-phosphate first, read as', r.mode === 'list' && names(r)[0] === 'beta-D-fructofuranose 6-phosphate' && /read as/.test(r.head), J(r).slice(0, 300));
  r = find('protein', 'COX-1/2');
  ok('COX-1/2: no pair reading (it gave PTGER2)', names(r).indexOf('PTGER2') < 0 && !/read as/.test(r.head || ''), J(r).slice(0, 300));
  r = find('protein', 'aldolase');
  ok('aldolase: still none offline (the search online is for it)', r.mode === 'none', J(r).slice(0, 200));
  r = find('protein', 'IRS1');
  ok('IRS1: a sure answer, as before', r.mode === 'sure');
}
// what Search online sends (online.js queries): a protein's name as written, only a pair read; a chemical read, then as written
var ON = require(path.join(A, 'online.js'));
ok('online: AKT1-P sent to UniProt as written (no phosphate reading for a protein)', J(ON.queries('protein', 'AKT1-P').sent) === J(['AKT1-P']), J(ON.queries('protein', 'AKT1-P')));
ok('online: ERK1/2 sent as ERK1 and ERK2', J(ON.queries('protein', 'ERK1/2').sent) === J(['ERK1', 'ERK2']));
ok('online: AMPKα sent as AMPK alpha', J(ON.queries('protein', 'AMPKα').sent) === J(['AMPK alpha']));
ok('online: glucose 6P sent read, then as written', J(ON.queries('molecule', 'glucose 6P').sent) === J(['glucose 6-phosphate', 'glucose 6P']));
ok('online: no service for a compartment', ON.queries('compartment', 'cytosol') === null);
console.log(bad ? bad + ' WRONG' : 'all ok');
process.exit(bad ? 1 : 0);
