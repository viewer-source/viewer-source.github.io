// The weekly check of Annotate's name tables, no network and no browser (notes/annotation/tables-weekly/brief.md):
// the markers read from answers (tools/annotation/check-sources.js), every way an answer is refused as "check broken",
// never "same"; the warnings (quiet, old, gap); the rebuild's own checks and its rule (tools/annotation/rebuild.js);
// the tables' releases in Annotate's notes line and in Find's circled i (renderers/annotation/tables.js).
//   node tests/annotation-weekly.js
'use strict';
var fs = require('fs'), os = require('os'), path = require('path');
var root = path.join(__dirname, '..', '..');
var CS = require(path.join(root, 'tools/annotation/check-sources.js')), RB = require(path.join(root, 'tools/annotation/rebuild.js'));
var T = require(path.join(__dirname, '..', 'renderers/annotation/tables.js'));
var fails = 0;
function ok(what, cond, got) { console.log((cond ? 'ok   ' : 'FAIL ') + what + (cond ? '' : '  got: ' + got)); if (!cond) fails++; }

// markers
var LM = { 'last-modified': 'Fri, 18 Dec 2026 14:23:49 GMT', etag: '"c4e3"' };
ok('a file: Last-Modified and ETag', JSON.stringify(CS.markerOf('file', LM)) === '{"release":"c4e3","date":"2026-12-18"}', JSON.stringify(CS.markerOf('file', LM)));
ok('UniProt: X-UniProt-Release and its date', JSON.stringify(CS.markerOf('uniprot', { 'x-uniprot-release': '2026_04', 'x-uniprot-release-date': '04-November-2026' })) === '{"release":"2026_04","date":"2026-11-04"}');
ok('GO: the data-version line', JSON.stringify(CS.markerOf('go', {}, 'format-version: 1.2\ndata-version: releases/2026-07-26\nsubsetdef: x')) === '{"release":"releases/2026-07-26","date":"2026-07-26"}');
ok('no marker: null (a page without the header, a date that does not parse)', CS.markerOf('file', {}) === null && CS.markerOf('uniprot', { 'x-uniprot-release': '2026_04', 'x-uniprot-release-date': 'soon' }) === null && CS.markerOf('go', {}, '<html>') === null);

// the answers a check refuses
function asker(map) { return function (url) { return Promise.resolve(map[url] || map['*']); }; }
var HG = CS.SOURCES.hgnc;
var cases = [
  ['a redirect', { status: 302, headers: { location: '/moved' } }, /redirected/],
  ['HTTP 404', { status: 404, headers: {} }, /HTTP 404/],
  ['no answer', { error: 'ECONNRESET' }, /no answer/],
  ['200 without the marker', { status: 200, headers: {} }, /no release marker/]
];
var jobs = cases.map(function (c) { return CS.read(HG, asker({ '*': c[1] })).then(function (r) { ok('broken on ' + c[0], r.broken && c[2].test(r.broken), JSON.stringify(r)); }); });
jobs.push(CS.read(CS.SOURCES.rhea, asker({ [CS.SOURCES.rhea.url]: { status: 200, headers: { 'x-uniprot-release': '2026_04', 'x-uniprot-release-date': '04-November-2026' } }, [CS.SOURCES.rhea.alive]: { status: 503, headers: {} } }))
  .then(function (r) { ok('Rhea: broken when its own address does not answer', r.broken && /own address/.test(r.broken), JSON.stringify(r)); }));
jobs.push(CS.read(CS.SOURCES.go, asker({ '*': { status: 206, headers: {}, body: 'data-version: releases/2026-07-26\n' } }))
  .then(function (r) { ok('GO: a byte range (206) read', r.marker && r.marker.date === '2026-07-26', JSON.stringify(r)); }));

// comparing with a table
var m = { release: 'c4e3', date: '2026-12-18' };
ok('same release: same', CS.compare({ release: 'c4e3', date: '2026-12-18' }, m).state === 'same');
ok('a newer date: newer', CS.compare({ release: 'aaaa', date: '2026-11-01' }, m).state === 'newer');
ok('an older table without its release, built after the source: same', CS.compare({ date: '2026-12-27' }, m).state === 'same');
ok('a source older than the table that records its release: broken', CS.compare({ release: 'bbbb', date: '2026-12-25' }, m).state === 'broken');
ok('a table missing: broken', CS.compare(undefined, m).state === 'broken');

// the whole check: one source broken, one quiet, a table over a year, a gap since the last run
var about = { made: '2026-12-27', tables: {
  hgnc: { date: '2026-12-18', source: 'HGNC' }, groups: { date: '2026-12-18', source: 'HGNC' }, chebi: { date: '2025-10-01', source: 'ChEBI' }, 'chebi-groups': { date: '2026-12-17', source: 'ChEBI' },
  'go-cc': { date: '2026-07-26', source: 'Gene Ontology' }, 'go-bp': { date: '2026-07-26', source: 'Gene Ontology' }, complexes: { date: '2026-10-17', source: 'Complex Portal' },
  rhea: { date: '2026-11-04', source: 'UniProt and Rhea' }, 'rhea-reactions': { date: '2026-11-04', source: 'Rhea' } } };
var answers = {};
answers[CS.SOURCES.hgnc.url] = { status: 200, headers: { 'last-modified': 'Mon, 28 Dec 2026 10:00:00 GMT', etag: '"x2"' } };
answers[CS.SOURCES.chebi.url] = { status: 200, headers: { 'last-modified': 'Thu, 01 Oct 2025 10:00:00 GMT', etag: '"c1"' } };
answers[CS.SOURCES.chebiRelation.url] = { status: 200, headers: { 'last-modified': 'Thu, 17 Dec 2026 17:17:58 GMT', etag: '"r1"' } };
answers[CS.SOURCES.go.url] = { status: 206, headers: {}, body: 'data-version: releases/2026-07-26\n' };
answers[CS.SOURCES.complexes.url] = { status: 302, headers: { location: '/elsewhere' } };
answers[CS.SOURCES.uniprot.url] = { status: 200, headers: { 'x-uniprot-release': '2026_04', 'x-uniprot-release-date': '04-November-2026' } };
answers[CS.SOURCES.rhea.alive] = { status: 200, headers: {} };
jobs.push(CS.check(about, { run: '2026-12-01T03:00Z', sources: {} }, '2026-12-30T03:17Z', asker(answers)).then(function (st) {
  var keys = st.warnings.map(function (w) { return w.key; });
  ok('HGNC newer with its date', st.tables.hgnc.state === 'newer' && st.tables.hgnc.date === '2026-12-28' && st.tables.groups.state === 'newer', JSON.stringify(st.tables.hgnc));
  ok('Complex Portal redirected: broken, never same', st.tables.complexes.state === 'broken' && keys.indexOf('broken:complexes') >= 0, JSON.stringify(st.tables.complexes));
  ok('chebi-groups compared with relation.tsv.gz, its own file', st.tables['chebi-groups'].state === 'same' && st.tables['chebi-groups'].marker.release === 'r1', JSON.stringify(st.tables['chebi-groups']));
  ok('GO and UniProt same', st.tables['go-cc'].state === 'same' && st.tables.rhea.state === 'same' && st.tables['rhea-reactions'].state === 'same');
  ok('ChEBI quiet for longer than 3 months: a warning', keys.indexOf('quiet:chebi') >= 0, keys.join(' '));
  ok('GO quiet 5 months, under its 9: no warning', keys.indexOf('quiet:go') < 0, keys.join(' '));
  ok('a table over 12 months: alarm', keys.indexOf('old:chebi') >= 0 && keys.indexOf('old:hgnc') < 0, keys.join(' '));
  ok('the last run 29 days before: gap', keys.indexOf('gap') >= 0, keys.join(' '));
  ok('one warning per key', keys.length === Object.keys(keys.reduce(function (o, k) { o[k] = 1; return o; }, {})).length, keys.join(' '));
  var L = CS.lines(st).join('\n');
  ok('the printed lines say newer, same and check broken', /hgnc\tHGNC\tnewer: x2 of 2026-12-28/.test(L) && /complexes\tComplex Portal\tcheck broken: redirected/.test(L), L);
  return CS.check(about, st, '2026-12-31T03:17Z', asker(answers)).then(function (st2) {
    ok('broken since its first day, kept from the last run', st2.sources.complexes.since === '2026-12-30', JSON.stringify(st2.sources.complexes));
    // HGNC going back eight days: broken that week and the next, the higher marker kept
    var back = Object.assign({}, answers); back[CS.SOURCES.hgnc.url] = { status: 200, headers: { 'last-modified': 'Sun, 20 Dec 2026 10:00:00 GMT', etag: '"x1"' } };
    return CS.check(about, st2, '2027-01-03T03:17Z', asker(back)).then(function (b1) {
      return CS.check(about, b1, '2027-01-10T03:17Z', asker(back)).then(function (b2) {
        ok('a date going backwards: broken, and still broken the next week (never same)', b1.tables.hgnc.state === 'broken' && b2.tables.hgnc.state === 'broken' && b2.sources.hgnc.marker.date === '2026-12-28', JSON.stringify([b1.tables.hgnc, b2.tables.hgnc, b2.sources.hgnc]));
      });
    });
  });
}));

// the rebuild's rule and its own checks
var stNewer = { run: '2026-12-30T03:17Z', tables: { hgnc: { state: 'newer', source: 'HGNC', marker: m, date: '2026-12-28' } } };
ok('changes on the gate maps: taken', RB.decide(stNewer, { tables: { hgnc: { date: '2026-12-18' } } }, 3).take);
ok('no change, the table under six months: not taken', !RB.decide(stNewer, { tables: { hgnc: { date: '2026-12-18' } } }, 0).take);
ok('no change, the table over six months: taken (the floor)', RB.decide(stNewer, { tables: { hgnc: { date: '2026-05-01' } } }, 0).take);
var c = RB.changes('a\t1\tchebi:1\na\t2\t\nb\t3\thgnc:5\n', 'a\t1\tchebi:2\na\t2\t\nb\t3\thgnc:5\nb\t4\tgo:GO:1\n');
ok('changes: one rewritten, one new', c.count === 2, JSON.stringify(c));
var tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'weekly-')), A = path.join(tmp, 'a'), B = path.join(tmp, 'b');
[A, B].forEach(function (d) { fs.mkdirSync(d); });
function put(d, rows, cols) {
  var t = '# {"source":"X","date":"2026-12-01"}\n' + Array.from({ length: rows }, function (_, i) { return Array.from({ length: cols }, function (_, j) { return j ? 'f' + j : String(i); }).join('\t'); }).join('\n') + '\n';
  fs.writeFileSync(path.join(d, 'x.tsv'), t); fs.writeFileSync(path.join(d, 'tables.json'), JSON.stringify({ tables: { x: { file: 'x.tsv', rows: rows } } }));
}
put(A, 100, 3); put(B, 95, 3);
ok('5% fewer rows: passes', RB.selfCheck(A, B).length === 0, RB.selfCheck(A, B).join('; '));
put(B, 85, 3);
ok('15% fewer rows: stops', RB.selfCheck(A, B).length === 1 && /fewer/.test(RB.selfCheck(A, B)[0]));
put(B, 100, 4);
ok('another column: stops', RB.selfCheck(A, B).length === 1 && /columns/.test(RB.selfCheck(A, B)[0]));
fs.writeFileSync(path.join(B, 'tables.json'), JSON.stringify({ tables: {} }));
ok('a table missing: stops', /missing/.test(RB.selfCheck(A, B)[0] || ''));

// the notes line's sources and Find's circled i
var ix = T.index({ hgnc: '# {"source":"HGNC","date":"2026-12-18"}\n', chebi: '# {"source":"ChEBI","date":"2026-12-17"}\n', 'go-cc': '# {"source":"Gene Ontology","date":"2026-07-26"}\n',
  'go-bp': '# {"source":"Gene Ontology","date":"2026-07-25"}\n', complexes: '# {"source":"Complex Portal","date":"2026-10-17"}\n', rhea: '# {"source":"UniProt and Rhea","date":"2026-11-04","release":"2026_04"}\n',
  learned: '# {"source":"Annotate","date":"2026-12-27"}\n' });
ok('a protein: HGNC', T.sourcesOf(['uniprot:P23219', 'hgnc:9604', 'ncbigene:5742'], 'protein', 'exact', ix) === 'HGNC 2026-12-18', T.sourcesOf(['uniprot:P23219', 'hgnc:9604'], 'protein', 'exact', ix));
ok('a compartment: GO cellular component; a phenotype: biological process', T.sourcesOf(['go:GO:0005829'], 'compartment', 'exact', ix) === 'Gene Ontology 2026-07-26' && T.sourcesOf(['go:GO:0006915'], 'phenotype', 'exact', ix) === 'Gene Ontology 2026-07-25');
ok('a complex: Complex Portal', T.sourcesOf(['complexportal:CPX-1'], 'complex', 'complex1', ix) === 'Complex Portal 2026-10-17');
ok('by its reaction: ChEBI and UniProt\'s release', T.sourcesOf(['chebi:CHEBI:15843'], 'molecule', 'reaction', ix) === 'ChEBI 2026-12-17, UniProt 2026_04', T.sourcesOf(['chebi:CHEBI:15843'], 'molecule', 'reaction', ix));
ok('learned names named with their date', T.sourcesOf(['hgnc:9604'], 'protein', 'learned', ix) === 'HGNC 2026-12-18, learned names 2026-12-27', T.sourcesOf(['hgnc:9604'], 'protein', 'learned', ix));
var dl = T.datesLine({ tables: { hgnc: { source: 'HGNC', date: '2026-12-18' }, groups: { source: 'HGNC', date: '2026-12-18' }, chebi: { source: 'ChEBI', date: '2025-10-01' },
  rhea: { source: 'UniProt and Rhea', date: '2026-11-04', release: '2026_04' }, 'rhea-reactions': { source: 'Rhea', date: '2026-11-04', release: '2026_04' }, side: { source: 'Annotate', date: '2026-12-30' } } }, '2026-12-30');
ok('Find\'s circled i: each source once, a release named, one over a year marked, Annotate\'s own left out', dl === 'Names are matched against tables kept on this site: HGNC of 2026-12-18, ChEBI of 2025-10-01 (over a year old), UniProt and Rhea 2026_04 of 2026-11-04, Rhea, released with UniProt 2026_04 of 2026-11-04.', dl);

// a rebuild's cause: the same newer releases give the same key, week after week
var st1 = { tables: { hgnc: { state: 'newer', marker: { release: 'x2' } }, chebi: { state: 'same' } } }, st1b = { tables: { chebi: { state: 'same' }, hgnc: { state: 'newer', marker: { release: 'x2' } } } };
ok('the cause: one key for the same newer releases, another for another release', RB.cause(st1) === RB.cause(st1b) && RB.cause(st1) !== RB.cause({ tables: { hgnc: { state: 'newer', marker: { release: 'x3' } } } }) && /^[0-9a-f]{8}$/.test(RB.cause(st1)));
// a rebuild that breaks (no data repository) still writes its summary, so its stop gets an issue
var work = path.join(tmp, 'work'), sf = path.join(tmp, 'status.json');
fs.writeFileSync(sf, JSON.stringify(st1));
var code = RB.main({ data: path.join(tmp, 'nowhere'), status: sf, work: work });
ok('a broken rebuild: exit 1 and a summary saying it stopped', code === 1 && /^Stopped: the rebuild broke/.test(fs.readFileSync(path.join(work, 'summary.md'), 'utf8')), code);

// one issue per problem: opened, updated in place, closed when gone; a rebuild's issue left open
var IS = require(path.join(root, 'tools/annotation/issues.js'));
var probs = [{ key: 'broken:complexes', title: 't1', body: 'redirected' }, { key: 'quiet:chebi', title: 't2', body: 'quiet' }];
var open = [{ number: 7, body: 'redirected\n\n<!-- name-tables: broken:complexes -->' }, { number: 8, body: 'old text\n\n<!-- name-tables: quiet:chebi -->' },
  { number: 9, body: 'x\n\n<!-- name-tables: gap -->' }, { number: 10, body: 'ready\n\n<!-- name-tables: rebuild:2026-12-30 -->' }];
var acts = IS.plan(open, probs, '2026-12-30').map(function (a) { return a.act + (a.number || ''); }).join(' ');
ok('issues: the same text left, a changed one updated, a gone one closed, the rebuild\'s kept, none opened twice', acts === 'update8 close9', acts);
ok('issues: a new problem opened', IS.plan([], probs, '2026-12-30').filter(function (a) { return a.act === 'open'; }).length === 2);

Promise.all(jobs).then(function () {
  console.log(fails ? 'annotation-weekly: ' + fails + ' failed' : 'annotation-weekly: all passed');
  process.exit(fails ? 1 : 0);
});
