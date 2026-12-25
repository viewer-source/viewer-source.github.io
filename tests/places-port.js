// places.js as the one port for IDs (book Map IDs, step 4, The build): the one maker, the one list of IDs not to give,
// a new table's form and the Node verbs the Python tools call, no browser:
//   1. newId: eight characters of Crockford's base32 in small letters, a letter first, never one of taken; from a
//      secure generator (Node's crypto here) when no rnd is given; folderId is the same maker.
//   2. taken(rows, moved, extra): every row's ID (a folder's, a map's in the newer form, deleted forever included),
//      both columns of the redirect list ({old: new} or [[old, new]]) and the IDs in extra; an ID held only as an old
//      ID in moved.tsv is never made (a generator that offers it first gets the next one).
//   3. A new table is in the register's form: rows written from an empty table, and an empty table plus one folder,
//      in eight columns; a new map row there carries its ID; a table read in the older form keeps it.
//   4. node places.js newid FILE [MOVED] [N]: N new IDs, none of the table's, moved.tsv's or stdin's.
//   5. node places.js apply FILE [MOVED] < actions: a new map's row given an ID, '@name' values one new ID each
//      (a new folder and the maps put into it), an 'id' action fills a map row with none in place, every other byte of
//      the table kept; refused (exit 1, the file unchanged) when the list would be wrong; a file that is not there
//      starts in the register's form; --dry writes nothing.
//   6. node places.js read - reads stdin; with a data repository's places.tsv (node tests/places-port.js
//      DATA/places.tsv), read then written back is the file byte for byte.
//   node tests/places-port.js [places.tsv]
var P = require('../places.js'), fs = require('fs'), path = require('path'), os = require('os'), cp = require('child_process'), bad = 0;
function ok(what, v, more) { console.log((v ? 'ok    ' : 'WRONG ') + what + (more && !v ? '  ' + more : '')); if (!v) bad++; }
var FORM = /^[a-hjkmnp-tv-z][0-9a-hjkmnp-tv-z]{7}$/, JS = path.join(__dirname, '..', 'places.js');
function node(args, input) { return cp.spawnSync('node', [JS].concat(args), { input: input || '', encoding: 'utf8' }); }

// 1
ok('newId is a function of places.js', typeof P.newId === 'function');
if (typeof P.newId !== 'function') { console.log(bad + ' wrong'); process.exit(1); }
var many = {}, all = true;
for (var i = 0; i < 2000; i++) { var t = P.newId(many); if (!FORM.test(t) || many[t]) all = false; many[t] = 1; }
ok('2000 IDs of the form, none twice', all);
var seq = [0.5, 0, 0, 0, 0, 0, 0, 0, 0.5, 0.1, 0.1, 0.1, 0.1, 0.1, 0.1, 0.1], k = 0, rnd = function () { return seq[k++ % seq.length]; };
var first = P.newId({}, rnd); k = 0;
var tk = {}; tk[first] = 1;
ok('an ID in taken is never made', P.newId(tk, rnd) !== first);
ok('folderId is the same maker', P.folderId === P.newId);
var src = fs.readFileSync(JS, 'utf8');
ok('no Math.random in places.js', !/Math\.random/.test(src));

// 2
var rows = P.parse(['kind\tid\tspace\tfolder\tposition\tname\tdeleted\tfile',
  'folder\tf0000001\tgithub\t\t1\tA\t\t',
  'map\tm0000001\tgithub\tf0000001\t1\tOne\t\tone',
  'map\tm0000002\twebsite\t\t1\tGone\tforever\tgone'].join('\n') + '\n').rows;
var T = P.taken(rows, { o0000001: 'm0000001' }, ['x0000001']);
ok('taken: a folder, a map, a map deleted forever, moved.tsv both columns, extra',
  T.f0000001 && T.m0000001 && T.m0000002 && T.o0000001 && T.x0000001, JSON.stringify(T));
ok('taken: moved.tsv as pairs', P.taken([], [['o0000002', 'n0000002']]).o0000002 && P.taken([], [['o0000002', 'n0000002']]).n0000002);
var moved = P.taken(rows, { q0000001: 'm0000001' });
// a generator offering the old ID first: its letters as rnd values
var abc = '0123456789abcdefghjkmnpqrstvwxyz';
function rndOf(ids) { var vals = []; ids.forEach(function (id) { vals.push((abc.indexOf(id[0]) - 10 + 0.5) / 22); for (var j = 1; j < 8; j++) vals.push((abc.indexOf(id[j]) + 0.5) / 32); }); var n = 0; return function () { return vals[n++]; }; }
var got = P.newId(moved, rndOf(['q0000001', 'p0000001']));
ok('an ID held only as an old ID in moved.tsv is never made (the next one taken)', got === 'p0000001', got);

// 3
var empty = P.write(P.apply([], [{ do: 'put', kind: 'folder', id: 'f0000009', space: 'github', folder: '', name: 'New' }]).rows);
ok('an empty table plus one folder: eight columns', empty.split('\n')[0] === P.COLUMNS_ID.join('\t') && empty.split('\n')[1] === 'folder\tf0000009\tgithub\t\t1\tNew\t\t', JSON.stringify(empty));
ok('an empty table written: eight columns', P.write([]) === P.COLUMNS_ID.join('\t') + '\n');
var withMap = P.apply([], [{ do: 'put', kind: 'map', id: 'one', space: 'github', folder: '', mapId: 'm0000003' }]).rows;
ok('an empty table plus one map: its row carries the ID', P.write(withMap).split('\n')[1] === 'map\tm0000003\tgithub\t\t1\t\t\tone');
var old = P.parse('kind\tid\tspace\tfolder\tposition\tname\tdeleted\nfolder\tf0000001\tgithub\t\t1\tA\t\n');
ok('a table read in the older form keeps it', P.write(P.apply(old.rows, [{ do: 'put', kind: 'folder', id: 'f0000002', space: 'github', folder: '' }]).rows).split('\n')[0] === P.COLUMNS.join('\t'));

// 4, 5
var dir = fs.mkdtempSync(path.join(os.tmpdir(), 'port-')), file = path.join(dir, 'places.tsv'), mv = path.join(dir, 'map-ids', 'moved.tsv');
fs.mkdirSync(path.dirname(mv));
fs.writeFileSync(mv, 'old\tnew\no0000001\tm0000001\n');
var table = ['kind\tid\tspace\tfolder\tposition\tname\tdeleted\tfile',
  'folder\tf0000001\tgithub\t\t1\tA\t\t',
  'map\tm0000001\tgithub\tf0000001\t1\tOne\t\tone',
  'map\t\tgithub\tf0000001\t2\tNo ID yet\t\ttwo',
  'map\tm0000002\twebsite\t\t1\tGone\tforever\tgone'].join('\n') + '\n';
fs.writeFileSync(file, table);
var r = node(['newid', file, '5'], '["x0000001"]'), ids = r.stdout.trim().split('\n');
ok('newid: five IDs of the form, none of the table, moved.tsv (beside it) or stdin', r.status === 0 && ids.length === 5 && ids.every(function (x) { return FORM.test(x) && !/^(f0000001|m0000001|m0000002|o0000001|x0000001)$/.test(x); }) && new Set(ids).size === 5, r.stdout + r.stderr);
r = node(['apply', file], JSON.stringify([
  { do: 'id', kind: 'map', id: 'two', space: 'github' },
  { do: 'put', kind: 'folder', id: '@new', space: 'github', folder: '', name: 'New maps' },
  { do: 'put', kind: 'map', id: 'three', space: 'github', folder: '@new', name: 'Three' },
  { do: 'put', kind: 'map', id: 'four', space: 'github', folder: '@new', name: 'Four', mapId: 'm0000004' }]));
var out = r.status === 0 ? JSON.parse(r.stdout) : {}, now = fs.readFileSync(file, 'utf8').split('\n');
ok('apply: exit 0', r.status === 0, r.stderr);
ok('apply: an id action fills the row in place, its line otherwise the same', FORM.test((now[3] || '').split('\t')[1]) && now[3].replace(/\t[0-9a-z]{8}\t/, '\t\t') === table.split('\n')[3], now[3]);
ok('apply: the other lines byte for byte', now.slice(0, 3).join('\n') === table.split('\n').slice(0, 3).join('\n') && now[4] === table.split('\n')[4]);
var nf = now[5].split('\t'), m3 = now[6].split('\t'), m4 = now[7].split('\t');
ok('apply: @new one new folder ID, the maps put into it', nf[0] === 'folder' && FORM.test(nf[1]) && m3[3] === nf[1] && m4[3] === nf[1], now.slice(5).join(' | '));
ok('apply: a new map row given an ID, one given kept', FORM.test(m3[1]) && m4[1] === 'm0000004' && m3[7] === 'three');
ok('apply: says what it gave', out.given && out.given['@new'] === nf[1] && out.given['map three'] === m3[1] && out.given['map two'] === now[3].split('\t')[1], r.stdout);
var before = fs.readFileSync(file, 'utf8');
r = node(['apply', file], JSON.stringify([{ do: 'put', kind: 'map', id: 'gone', space: 'github', folder: '' }]));
ok('apply: refused (a name deleted forever), exit 1, the file unchanged', r.status === 1 && fs.readFileSync(file, 'utf8') === before, r.stderr);
r = node(['apply', file, '--dry'], JSON.stringify([{ do: 'put', kind: 'map', id: 'five', space: 'github', folder: '' }]));
ok('apply --dry: says, writes nothing', r.status === 0 && JSON.parse(r.stdout).given['map five'] && fs.readFileSync(file, 'utf8') === before);
var none = path.join(dir, 'none', 'places.tsv'); fs.mkdirSync(path.dirname(none));
r = node(['apply', none], JSON.stringify([{ do: 'put', kind: 'map', id: 'one', space: 'github', folder: '' }]));
ok('apply on no file: a table started in the register\'s form', r.status === 0 && fs.readFileSync(none, 'utf8').split('\n')[0] === P.COLUMNS_ID.join('\t') && FORM.test(fs.readFileSync(none, 'utf8').split('\n')[1].split('\t')[1]), r.stderr);
r = node(['apply', file], JSON.stringify({ acts: [{ do: 'put', kind: 'map', id: 'six', space: 'github', folder: '' }], taken: [] }));
ok('apply: {acts, taken} read too', r.status === 0 && JSON.parse(r.stdout).given['map six']);

// 6
r = node(['read', '-'], table);
ok('read -: stdin read', r.status === 0 && JSON.parse(r.stdout).rows.length === 4 && JSON.parse(r.stdout).form === 'id');
var data = process.argv[2];
if (data) {
  var text = fs.readFileSync(data, 'utf8'), rr = node(['read', data]), back = node(['write'], JSON.stringify(JSON.parse(rr.stdout).rows));
  ok('the data repository\'s places.tsv: read and written back byte for byte (' + JSON.parse(rr.stdout).rows.length + ' rows)', back.stdout === text);
}
fs.rmSync(dir, { recursive: true, force: true });
console.log(bad ? bad + ' wrong' : 'all ok');
process.exit(bad ? 1 : 0);
