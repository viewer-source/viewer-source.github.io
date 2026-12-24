// places.tsv in its two forms (book/map-ids-book/build.md, piece 1; places.js): the older one (seven columns, a map row
// keyed by its file name) and the newer one (an eighth column file at the end, a map row's id its map ID), no browser:
//   1. The same table in each form gives the same rows (a map keyed by its file name; its ID in mapId in the newer form),
//      the same list (the folders and maps of each tab, in their order, Deleted's in place) and the same check.
//   2. Each written back in the form it was read, to the very same text; the newer form's header ends in file; the
//      older form's rows written as the newer one (write(rows, 'id')) read back to the same rows.
//   3. The newer form refuses: one ID in two map rows, a map's ID that a folder has, a map with a row in both tabs, a
//      map row with no ID; the older form has a map in both tabs as a warning, not a problem; a folder's row with a file
//      is not read (unread).
//   4. Actions on the newer form: a new map's row carries the ID the action gives, written in the column id with its
//      file at the end; a new map row with no ID is refused; a map moved between the tabs (put there, dropped here)
//      keeps its ID; undone, the rows as before; a rename and a delete leave the ID; on the older form the same actions
//      write the older form.
//   5. node places.js write keeps the form of the rows given; node places.js read says the form.
//   6. With a data repository's places.tsv (node tests/places-forms.js DATA/places.tsv): its rows given IDs and written in
//      the newer form read back to the same list as the file.
//   7. The build (build.py's places, ids_from_places, place_all on a site of three maps, no drawing): the same order
//      and folders from either form; in the newer form an entry with no ID takes its row's; refused in the newer form
//      and warned in the older: a map in both tabs, a row whose map is gone; refused in the newer form: one ID in two
//      rows; a page whose map-id differs from its row warns and the row's is kept (piece 4a: the table the ID's one
//      home, a page's line read for one release); with no ID in any page every entry takes its row's.
//   8. A map deleted forever keeps its ID (review of 24 December 2026, point 1): a put of a new map onto its row (its
//      file name taken again) is refused, the table unchanged; a mark never clears forever (restored, dated), on its row
//      alone or by a mark of every row of that name; only unerase (Delete forever refused, its files still there) dates it.
//   node tests/places-forms.js [places.tsv]
var P = require('../places.js'), fs = require('fs'), path = require('path'), cp = require('child_process'), bad = 0;
function ok(what, v, more) { console.log((v ? 'ok    ' : 'WRONG ') + what + (more && !v ? '  ' + more : '')); if (!v) bad++; }
function same(a, b) { return JSON.stringify(a) === JSON.stringify(b); }
function plain(rows) { return rows.map(function (r) { return { kind: r.kind, id: r.id, space: r.space, folder: r.folder, position: r.position, name: r.name, deleted: r.deleted }; }); }
function lists(rows) { return ['github', 'website'].map(function (sp) { var t = P.tree(rows, sp, true); return { folders: t.folders, maps: t.maps.map(function (m) { return m.path + '/' + m.id; }) }; }); }

var OLD = [
  'kind\tid\tspace\tfolder\tposition\tname\tdeleted',
  'folder\thkfy7pp2\tgithub\t\t2\tSBGN proposal: circles\t',
  'folder\tk3v9qa7m\tgithub\thkfy7pp2\t1\tCaSQ models\t',
  'folder\tp8w1zd4n\twebsite\t\t1\tSamples\t',
  'map\tcircle-hp-hb\tgithub\thkfy7pp2\t24\t3-Hydroxypropionate/4-hydroxybutyrate cycle\t',
  'map\tcasq-mtor\tgithub\tk3v9qa7m\t1\tmTOR: CaSQ file\t',
  'map\ttest-acly-sbgn\tgithub\thkfy7pp2\t2.5\tACLY (SBGN-ML)\t',
  'map\told-draft\tgithub\thkfy7pp2\t3\tOld draft\t2026-12-19',
  'map\tgone-map\tgithub\t\t9\tGone\tforever',
  'map\tsample-one\twebsite\tp8w1zd4n\t1\tSample one\t',
  ''].join('\n');
var IDS = { 'circle-hp-hb': 'cfsyr7a8', 'casq-mtor': 'scba4a1z', 'test-acly-sbgn': 'c9pjkn0s', 'old-draft': 'c4m9q2xw', 'gone-map': 'd7k1p0rz', 'sample-one': 'e2v8n5tq' };
function toNew(text) {   // the older form's text in the newer form: a map row's id its ID, its file at the end
  var l = text.split('\n');
  return l.map(function (x, i) {
    if (!x) return x;
    if (!i) return x + '\tfile';
    var c = x.split('\t'); while (c.length < 7) c.push('');
    if (c[0] === 'map') { var f = c[1]; c[1] = IDS[f]; c.push(f); } else c.push('');
    return c.join('\t');
  }).join('\n');
}
var NEW = toNew(OLD);

// 1. the same rows, list and check
var o = P.parse(OLD), n = P.parse(NEW);
ok('1 the older form read as such, every row', o.form === 'file' && o.rows.length === 9 && !o.unread.length, JSON.stringify(o.unread));
ok('1 the newer form read as such, every row', n.form === 'id' && n.rows.length === 9 && !n.unread.length, JSON.stringify(n.unread));
ok('1 the same rows, a map keyed by its file name in both', same(plain(o.rows), plain(n.rows)));
ok('1 the newer form gives each map its ID', n.rows.filter(function (r) { return r.kind === 'map'; }).every(function (r) { return r.mapId === IDS[r.id]; }));
ok('1 the older form gives no map an ID', o.rows.every(function (r) { return r.mapId === undefined && r.file === undefined; }));
ok('1 the same list, both tabs, Deleted in place', same(lists(o.rows), lists(n.rows)), JSON.stringify(lists(n.rows)));
ok('1 both sound', !o.problems.length && !n.problems.length, o.problems.concat(n.problems).join('; '));

// 2. written back in the form read
ok('2 the older form written to the very same text', P.write(o.rows) === OLD);
ok('2 the newer form written to the very same text', P.write(n.rows) === NEW);
ok('2 the newer header ends in file', NEW.split('\n')[0] === P.COLUMNS.join('\t') + '\tfile');
var asNew = o.rows.map(function (r) { return Object.assign({}, r, { file: '' }, r.kind === 'map' ? { mapId: IDS[r.id] } : {}); });
ok('2 the older rows given IDs and written in the newer form: the newer text', P.write(asNew, 'id') === NEW);
ok('2 write(rows, file) of the newer rows: the older text', P.write(n.rows, 'file') === OLD);

// 3. what the newer form refuses
function withLine(text, i, f) { var l = text.split('\n'); l[i] = f(l[i].split('\t')).join('\t'); return l.join('\n'); }
var dupMap = withLine(NEW, 5, function (c) { c[1] = 'cfsyr7a8'; return c; });   // casq-mtor given circle-hp-hb's ID
ok('3 one ID in two map rows: refused', P.parse(dupMap).problems.some(function (p) { return /ID cfsyr7a8: in two rows/.test(p); }), P.parse(dupMap).problems.join('; '));
var dupFolder = withLine(NEW, 5, function (c) { c[1] = 'hkfy7pp2'; return c; });
ok('3 a map with a folder\'s ID: refused', P.parse(dupFolder).problems.some(function (p) { return /ID hkfy7pp2: in two rows/.test(p); }), P.parse(dupFolder).problems.join('; '));
var both = NEW + 'map\tf9q3m7kd\twebsite\tp8w1zd4n\t2\t3-Hydroxypropionate\t\tcircle-hp-hb\n';
ok('3 a map with a row in both tabs: refused', P.parse(both).problems.some(function (p) { return /map circle-hp-hb: in both tabs/.test(p); }), P.parse(both).problems.join('; '));
var noId = withLine(NEW, 4, function (c) { c[1] = ''; return c; });
ok('3 a map row with no ID: refused', P.parse(noId).problems.some(function (p) { return /map circle-hp-hb: no ID/.test(p); }), P.parse(noId).problems.join('; '));
var bothOld = OLD + 'map\tcircle-hp-hb\twebsite\tp8w1zd4n\t2\t3-Hydroxypropionate\t\n', bo = P.parse(bothOld);
ok('3 the older form: a map in both tabs a warning, not a problem', !bo.problems.length && bo.warnings.length === 1 && /circle-hp-hb: in both tabs/.test(bo.warnings[0]), bo.problems.concat(bo.warnings).join('; '));
ok('3 the newer form: no warnings', !n.warnings.length && !P.parse(both).warnings.length);
var fileFolder = withLine(NEW, 1, function (c) { c[7] = 'maps/x'; return c; }), ff = P.parse(fileFolder);
ok('3 a folder\'s row with a file: not read, in unread', ff.unread.length === 1 && /line 2: a file on a folder/.test(ff.unread[0]) && ff.rows.length === 8, JSON.stringify(ff.unread));
var ninth = withLine(NEW, 4, function (c) { return c.concat(['extra']); });
ok('3 a line of the newer form with a ninth cell: unread', P.parse(ninth).unread.length === 1);

// 4. actions on the newer form
var a1 = P.apply(n.rows, [{ do: 'put', kind: 'map', id: 'new-map', space: 'github', folder: 'hkfy7pp2', before: null, name: 'New map', mapId: 'h3n7w2pa' }]);
var nr = a1.rows.filter(function (r) { return r.id === 'new-map'; })[0];
ok('4 a new map\'s row carries the ID given', nr && nr.mapId === 'h3n7w2pa' && nr.file === '');
ok('4 written in the column id, its file at the end', P.write(a1.rows).split('\n').some(function (l) { return l === 'map\th3n7w2pa\tgithub\thkfy7pp2\t25\tNew map\t\tnew-map'; }), P.write(a1.rows));
ok('4 undone: the rows as before', P.write(P.apply(a1.rows, a1.back).rows) === NEW);
var refused = null; try { P.apply(n.rows, [{ do: 'put', kind: 'map', id: 'no-id-map', space: 'github', folder: '', name: 'x' }]); } catch (e) { refused = e; }
ok('4 a new map row with no ID: refused', refused && /no-id-map: no ID/.test(refused.message), refused && refused.message);
var taken = null; try { P.apply(n.rows, [{ do: 'put', kind: 'map', id: 'other', space: 'github', folder: '', name: 'x', mapId: 'cfsyr7a8' }]); } catch (e) { taken = e; }
ok('4 a new map row with an ID taken: refused', taken && /in two rows/.test(taken.message), taken && taken.message);
var mv = P.apply(n.rows, [{ do: 'put', kind: 'map', id: 'circle-hp-hb', space: 'website', folder: 'p8w1zd4n', before: null, name: '3-Hydroxypropionate/4-hydroxybutyrate cycle' }, { do: 'drop', kind: 'map', id: 'circle-hp-hb', space: 'github' }]);
var moved = mv.rows.filter(function (r) { return r.id === 'circle-hp-hb'; });
ok('4 moved to the other tab: one row, there, with its ID', moved.length === 1 && moved[0].space === 'website' && moved[0].mapId === 'cfsyr7a8', JSON.stringify(moved));
var sorted = function (t) { return t.split('\n').sort().join('\n'); };   // a row taken out and put back comes at the end
ok('4 the move undone: the rows as before', sorted(P.write(P.apply(mv.rows, mv.back).rows)) === sorted(NEW));
var half = null; try { P.apply(n.rows, [{ do: 'put', kind: 'map', id: 'circle-hp-hb', space: 'website', folder: 'p8w1zd4n', name: 'x' }]); } catch (e) { half = e; }
ok('4 put in the other tab and not dropped here: refused (a map in one tab only)', half && /in both tabs|in two rows/.test(half.message), half && half.message);
var rn = P.apply(n.rows, [{ do: 'put', kind: 'map', id: 'casq-mtor', space: 'github', name: 'Renamed' }, { do: 'mark', kind: 'map', id: 'sample-one', deleted: '2026-12-24' }]).rows;
ok('4 a rename and a delete keep the IDs', rn.filter(function (r) { return r.kind === 'map'; }).every(function (r) { return r.mapId === IDS[r.id]; }));
var ao = P.apply(o.rows, [{ do: 'put', kind: 'map', id: 'new-map', space: 'github', folder: 'hkfy7pp2', name: 'New map', mapId: 'h3n7w2pa' }]).rows;
ok('4 on the older form: the older form written, no ID in it', P.write(ao).split('\n')[0] === P.COLUMNS.join('\t') && P.write(ao).indexOf('h3n7w2pa') < 0 && ao.every(function (r) { return r.mapId === undefined; }));

// 5. the command line
var js = path.join(__dirname, '..', 'places.js');
var wn = cp.execFileSync('node', [js, 'write'], { input: JSON.stringify(n.rows) }).toString(), wo = cp.execFileSync('node', [js, 'write'], { input: JSON.stringify(o.rows) }).toString();
ok('5 write keeps the form of the rows given', wn === NEW && wo === OLD);
var tmp = path.join(require('os').tmpdir(), 'places-forms-' + process.pid + '.tsv');
fs.writeFileSync(tmp, NEW);
var rd = JSON.parse(cp.execFileSync('node', [js, 'read', tmp]).toString()); fs.unlinkSync(tmp);
ok('5 read says the form and gives each map its ID', rd.form === 'id' && rd.rows.filter(function (r) { return r.kind === 'map'; }).every(function (r) { return r.mapId === IDS[r.id]; }) && rd.trees.github.maps.length === 4);

// 6. a data repository's table
var file = process.argv[2];
if (!file) console.log('not run: 6 (no places.tsv given)');
else {
  var d = P.parse(fs.readFileSync(file, 'utf8')), k = 0, taken2 = {};
  d.rows.forEach(function (r) { if (r.kind === 'folder') taken2[r.id] = 1; });
  var seen = {}, rows6 = d.rows.filter(function (r) { if (r.kind !== 'map') return true; if (seen[r.id]) return false; seen[r.id] = 1; return true; })   // one map, one tab (piece 0 fixes the data): the first row kept
    .map(function (r) { return Object.assign({}, r, { file: '' }, r.kind === 'map' ? { mapId: P.folderId(taken2) } : {}); });
  rows6.forEach(function (r) { if (r.mapId) taken2[r.mapId] = 1; });
  var back = P.parse(P.write(rows6, 'id')), lone = function (rs) { var s2 = {}; return rs.filter(function (r) { if (r.kind !== 'map') return true; if (s2[r.id]) return false; s2[r.id] = 1; return true; }); };
  ok('6 ' + file + ': read in the newer form, no ID problem', back.form === 'id' && !back.problems.some(function (p) { return /in two rows|in both tabs|no ID of/.test(p); }), back.problems.join('; '));
  ok('6 the same list as the file (a map in both tabs counted once)', same(lists(lone(d.rows)), lists(back.rows)));
}
// 7. the build on a site of three maps (entries as write_entry writes them; no map drawn)
(function () {
  var os = require('os'), dir = fs.mkdtempSync(path.join(os.tmpdir(), 'places-forms-'));
  var py = [
    'import sys, os, json, glob, shutil',
    'sys.path.insert(0, sys.argv[1]); import build',
    'site, table = sys.argv[2], sys.argv[3]',
    'shutil.rmtree(site, ignore_errors=True); os.makedirs(site + "/_maps"); os.makedirs(site + "/maps")',
    'shutil.copy(os.path.join(sys.argv[1], "places.js"), site); open(site + "/places.tsv", "w").write(table)',
    'build.ROOT = site; build.PLACES = None',
    'for eid, mid, group in json.loads(sys.argv[4]):',
    '    e = {"title": eid, "group": group, "order": 0}',
    '    if mid: e["map_id"] = mid',
    '    build.entry_rewrite(eid, e, "Text.\\n")',
    'for f in json.loads(sys.argv[5]): open(site + "/maps/" + f, "w").write("x")',
    'try:',
    '    build.places(); build.ids_from_places(); build.place_all(sys.argv[6] == "github")',
    'except SystemExit as e:',
    '    print(json.dumps({"refused": str(e)})); sys.exit(0)',
    'out = {}',
    'for f in sorted(glob.glob(site + "/_maps/*.md")):',
    '    h = open(f).read()[4:].split("\\n---\\n", 1)[0]',
    '    out[os.path.basename(f)[:-3]] = {k: json.loads(v) for k, _, v in (l.partition(": ") for l in h.split("\\n") if l)}',
    'print(json.dumps({"entries": out}))'].join('\n');
  var T = [   // folders f1 (github) and w1 (website); maps a, b in github, c in website
    ['folder', 'f1aaaaaa', 'github', '', 1, 'Work', ''], ['folder', 'w1aaaaaa', 'website', '', 1, 'Shown', ''],
    ['map', 'a', 'github', 'f1aaaaaa', 2, 'A', ''], ['map', 'b', 'github', 'f1aaaaaa', 1, 'B', ''], ['map', 'c', 'website', 'w1aaaaaa', 1, 'C', '']];
  var MID = { a: 'ma1aaaaaaa', b: 'mb1aaaaaaa', c: 'mc1aaaaaaa' };
  var oldT = function (rows) { return P.COLUMNS.join('\t') + '\n' + rows.map(function (r) { return r.join('\t'); }).join('\n') + '\n'; };
  var newT = function (rows, ids) { ids = Object.assign({}, MID, ids || {}); return P.COLUMNS_ID.join('\t') + '\n' + rows.map(function (r) { return r[0] === 'map' ? [r[0], ids[r[1]]].concat(r.slice(2), [r[1]]).join('\t') : r.concat(['']).join('\t'); }).join('\n') + '\n'; };
  var ENT = [['a', 'ma1aaaaaaa', 'Other'], ['b', '', 'Other'], ['c', 'mc1aaaaaaa', 'Other']], FILES = ['a.graphml', 'b.xml', 'c.sbgn'];
  function run(table, space, ent, files) {
    var r = cp.spawnSync('python3', ['-B', '-c', py, path.join(__dirname, '..'), path.join(dir, 'site'), table, JSON.stringify(ent || ENT), JSON.stringify(files || FILES), space], { encoding: 'utf8' });
    try { return Object.assign(JSON.parse(r.stdout.trim().split('\n').pop()), { log: r.stdout }); } catch (e) { return { error: r.stdout + r.stderr }; }
  }
  var view = function (g) { return g.entries ? Object.keys(g.entries).map(function (k) { var e = g.entries[k]; return k + ' ' + e.group + ' ' + e.order; }) : g; };
  var og = run(oldT(T), 'github'), ng = run(newT(T), 'github'), ow = run(oldT(T), 'website'), nw = run(newT(T), 'website');
  ok('7 the build: the same folders and order from either form (GitHub)', og.entries && same(view(og), view(ng)), JSON.stringify([view(og), view(ng)]));
  ok('7 the build: the same folders and order from either form (Website)', ow.entries && same(view(ow), view(nw)), JSON.stringify([view(ow), view(nw)]));
  ok('7 the order is the table\'s: b before a in Work', og.entries && og.entries.b.order < og.entries.a.order && og.entries.a.group === 'Work', JSON.stringify(view(og)));
  ok('7 the newer form: b, no ID in its page, takes its row\'s', ng.entries && ng.entries.b.map_id === 'mb1aaaaaaa' && !og.entries.b.map_id, JSON.stringify(ng.entries && ng.entries.b));
  var bothRows = T.concat([['map', 'a', 'website', 'w1aaaaaa', 2, 'A', '']]);
  var ob = run(oldT(bothRows), 'github'), nb = run(newT(bothRows), 'github');
  ok('7 a map in both tabs: the older form builds, with a warning', ob.entries && /1 map\(s\) with a row in both tabs/.test(ob.log), ob.error || ob.log);
  ok('7 a map in both tabs: the newer form refused', nb.refused && /places.tsv refused/.test(nb.refused), JSON.stringify(nb));
  var dup = run(newT(T, { b: 'ma1aaaaaaa' }), 'github');
  ok('7 one ID in two rows: refused', dup.refused && /problem\(s\) of map IDs/.test(dup.refused), JSON.stringify(dup));
  var differ = run(newT(T, { a: 'mz9zzzzzzz' }), 'github');
  ok('7 a page whose map-id differs from its row: built, its row\'s kept, warned (piece 4a: one release reading the pages)', differ.entries && differ.entries.a.map_id === 'mz9zzzzzzz' && /1 page\(s\) whose map-id differs from their row/.test(differ.log), JSON.stringify(differ));
  var bare = run(newT(T), 'github', [['a', '', 'Other'], ['b', '', 'Other'], ['c', '', 'Other']]);
  ok('7 no ID in any page (piece 4a): each entry takes its row\'s', bare.entries && ['a', 'b', 'c'].every(function (k) { return bare.entries[k].map_id === MID[k]; }) && !/differs/.test(bare.log), JSON.stringify(bare));
  var goneRows = T.concat([['map', 'gone', 'github', 'f1aaaaaa', 3, 'Gone', '']]);
  var og2 = run(oldT(goneRows), 'github'), ng2 = run(newT(goneRows, { gone: 'mg1aaaaaaa' }), 'github');
  ok('7 a row whose map is gone: the older form builds, with a warning', og2.entries && /1 row\(s\) of github whose map is gone/.test(og2.log), og2.error || og2.log);
  ok('7 a row whose map is gone: the newer form refused', ng2.refused && /whose map is gone, refused/.test(ng2.refused), JSON.stringify(ng2));
  var drawnNot = run(newT(goneRows, { gone: 'mg1aaaaaaa' }), 'github', ENT, FILES.concat(['gone.graphml']));
  ok('7 a row whose file is there but not drawn: built', drawnNot.entries, JSON.stringify(drawnNot));
  var forever = T.concat([['map', 'gone', 'github', 'f1aaaaaa', 3, 'Gone', 'forever']]);
  ok('7 a row deleted forever whose map is gone: built', run(newT(forever, { gone: 'mg1aaaaaaa' }), 'github').entries);
  fs.rmSync(dir, { recursive: true, force: true });
}());
// 8. a map deleted forever keeps its ID
(function () {
  var T8 = ['kind\tid\tspace\tfolder\tposition\tname\tdeleted\tfile',
    'map\taaaaaaaa\tgithub\t\t1\tGlycolysis\tforever\tglycolysis',
    'map\tbbbbbbbb\tgithub\t\t2\tOther\t\tother', ''].join('\n');
  var rows = P.parse(T8).rows, err = null, got = null;
  try { got = P.apply(rows, [{ do: 'put', kind: 'map', id: 'glycolysis', space: 'github', folder: '', before: null, name: 'New glycolysis', mapId: 'cccccccc' }, { do: 'mark', kind: 'map', id: 'glycolysis', space: 'github', deleted: '' }]); } catch (e) { err = e; }
  ok('8 a new map onto a row deleted forever: refused', err && /deleted forever/.test(err.message) && !got, err ? err.message : JSON.stringify(got && got.rows));
  ok('8 the table unchanged by the refusal', P.write(rows) === T8);
  var r1 = P.apply(rows, [{ do: 'mark', kind: 'map', id: 'glycolysis', space: 'github', deleted: '' }]).rows;
  ok('8 a mark restoring it leaves it deleted forever, its ID kept', r1[0].deleted === 'forever' && r1[0].mapId === 'aaaaaaaa', JSON.stringify(r1[0]));
  var r2 = P.apply(rows, [{ do: 'mark', kind: 'map', id: 'glycolysis', deleted: '2026-12-24' }]).rows;
  ok('8 a mark of every row of its name (a date) leaves it deleted forever', r2[0].deleted === 'forever', JSON.stringify(r2[0]));
  var r3 = P.apply(rows, [{ do: 'mark', kind: 'map', id: 'glycolysis', space: 'github', deleted: '2026-12-24', unerase: true }]).rows;
  ok('8 unerase (Delete forever refused): in Deleted at its date, its ID kept', r3[0].deleted === '2026-12-24' && r3[0].mapId === 'aaaaaaaa', JSON.stringify(r3[0]));
  var r4 = P.apply(rows, [{ do: 'mark', kind: 'map', id: 'glycolysis', space: 'github', deleted: '', unerase: true }]).rows;
  ok('8 unerase restores no further than Deleted', r4[0].deleted === 'forever', JSON.stringify(r4[0]));
  var r5 = P.apply(rows, [{ do: 'put', kind: 'map', id: 'glycolysis-2', space: 'github', folder: '', before: null, name: 'New glycolysis', mapId: 'cccccccc' }]).rows;
  ok('8 a new map under another name: a row of its own beside the forever one', r5.length === 3 && r5[0].deleted === 'forever' && r5[2].mapId === 'cccccccc' && !r5[2].deleted, JSON.stringify(r5));
}());
console.log(bad ? bad + ' WRONG' : 'all ok');
process.exit(bad ? 1 : 0);
