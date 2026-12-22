// places.tsv's reader and writer (places.js; book/map-places.md), no browser:
//   1. Round trip: rows written and read back are the same rows; the text written again is the same text; a name with a
//      tab or a line end kept on one line; decimals (2.5) and negative numbers kept, no float noise.
//   2. The checks: a map with two homes, a row in a folder not in the file or of the other tab, a folder inside itself,
//      a folder ID not of six or more characters, a position twice in one folder; a map in Website alone is sound; a sound
//      file has none; a deleted row may share the place it had.
//   3. The tree: a level's folders by position, each folder's maps before the folders inside it, paths as the list
//      names them; Deleted's maps left out, or kept in place with withDeleted, never a map deleted forever.
//   4. A line that cannot be read is said by its number and left out; a wrong header reads nothing; both, and a header or
//      line with an eighth column, are in unread (a writer refuses to write such a file back); a sound file has none.
//   5. With a data repository's places.tsv (node tests/places-file.js DATA/places.tsv): read with no problem, written
//      again to the very same text.
//   node tests/places-file.js [places.tsv]
var P = require('../places.js'), fs = require('fs'), bad = 0;
function ok(what, v) { console.log((v ? 'ok    ' : 'WRONG ') + what); if (!v) bad++; }
function same(a, b) { return JSON.stringify(a) === JSON.stringify(b); }

var rows = [
  { kind: 'folder', id: 'f7k2qa', space: 'github', folder: '', position: 1, name: 'Glycolysis', deleted: '' },
  { kind: 'folder', id: 'k3v9qa', space: 'github', folder: 'f7k2qa', position: 1, name: 'CaSQ models', deleted: '' },
  { kind: 'folder', id: 'p8w1zd', space: 'website', folder: '', position: 1, name: 'CellDesigner samples', deleted: '' },
  { kind: 'map', id: 'glycolysis-cd', space: 'github', folder: 'f7k2qa', position: 2.5, name: 'Regulation of glycolysis', deleted: '' },
  { kind: 'map', id: 'glycolysis-draft', space: 'github', folder: 'f7k2qa', position: -1, name: 'Glycolysis, new branch', deleted: '' },
  { kind: 'map', id: 'casq-mtor', space: 'github', folder: 'k3v9qa', position: 1, name: 'mTOR, CaSQ file', deleted: '' },
  { kind: 'map', id: 'old-test-map', space: 'github', folder: 'f7k2qa', position: 2.5, name: 'Old test map', deleted: '2026-12-19' },
  { kind: 'map', id: 'gone-map', space: 'github', folder: '', position: 1, name: 'Gone', deleted: 'forever' },
  { kind: 'map', id: 'glycolysis-cd', space: 'website', folder: 'p8w1zd', position: 1, name: 'Regulation of glycolysis', deleted: '' },
  { kind: 'map', id: 'top-map', space: 'github', folder: '', position: 2, name: 'A map at the top', deleted: '' }
];
var text = P.write(rows), back = P.parse(text);
ok('1 rows written and read back are the same rows', same(back.rows, rows));
ok('1 the text written again is the same text', P.write(back.rows) === text);
ok('1 a sound file has no problem', back.problems.length === 0);
var odd = P.parse(P.write([{ kind: 'map', id: 'x', space: 'github', folder: '', position: 0.1 + 0.2, name: 'a\tb\nc', deleted: '' }]));
ok('1 a tab or line end in a name kept on one line, 0.1 + 0.2 written as 0.3', odd.rows.length === 1 && odd.rows[0].name === 'a b c' && odd.rows[0].position === 0.3);
ok('1 the header is the design\'s columns', text.split('\n')[0] === 'kind\tid\tspace\tfolder\tposition\tname\tdeleted');

function says(what, rs, word) { var p = P.check(rs); ok('2 ' + what + ' (' + (p[0] || 'nothing said') + ')', p.some(function (x) { return x.indexOf(word) >= 0; })); }
says('a map with two homes', rows.concat([Object.assign({}, rows[3], { position: 9 })]), 'twice in github');
says('a row in a folder not in the file', rows.concat([{ kind: 'map', id: 'lost', space: 'github', folder: 'zzzzzz', position: 1, name: '', deleted: '' }]), 'not in the file');
says('a row in a folder of the other tab', rows.concat([{ kind: 'map', id: 'cross', space: 'github', folder: 'p8w1zd', position: 7, name: '', deleted: '' }]), 'other tab');
says('a folder inside itself', [{ kind: 'folder', id: 'aaaaaa', space: 'github', folder: 'bbbbbb', position: 1, name: 'A', deleted: '' }, { kind: 'folder', id: 'bbbbbb', space: 'github', folder: 'aaaaaa', position: 1, name: 'B', deleted: '' }], 'inside itself');
says('a folder ID not of six or more Crockford characters', [{ kind: 'folder', id: 'Folder1', space: 'github', folder: '', position: 1, name: 'A', deleted: '' }], 'six or more characters');
says('a position twice in one folder', rows.concat([{ kind: 'map', id: 'twin', space: 'github', folder: 'k3v9qa', position: 1, name: '', deleted: '' }]), 'taken by');
ok('2 a map in Website alone, no github row, is sound', P.check(rows.concat([{ kind: 'map', id: 'nohome', space: 'website', folder: 'p8w1zd', position: 2, name: '', deleted: '' }])).length === 0);
ok('2 a deleted row sharing the place it had is no problem', P.check(rows).length === 0);

var t = P.tree(rows, 'github');
ok('3 paths as the list names them', t.path.k3v9qa === 'Glycolysis/CaSQ models' && same(t.folders, ['Glycolysis', 'Glycolysis/CaSQ models']));
ok('3 order: the top\'s maps, then each folder\'s maps before the folders inside it, by position (' + t.maps.map(function (m) { return m.id; }).join(', ') + ')',
  same(t.maps.map(function (m) { return m.id; }), ['top-map', 'glycolysis-draft', 'glycolysis-cd', 'casq-mtor']));
var td = P.tree(rows, 'github', true).maps.map(function (m) { return m.id; });
ok('3 withDeleted: Deleted\'s map in the place it had, never one deleted forever (' + td.join(', ') + ')', td.indexOf('old-test-map') > 0 && td.indexOf('gone-map') < 0);
ok('3 the website tree apart', same(P.tree(rows, 'website').maps.map(function (m) { return m.path + ':' + m.id; }), ['CellDesigner samples:glycolysis-cd']));

var broken = P.parse(text + 'map\t\tgithub\t\t1\t\t\nnonsense\n');
ok('4 an unread line said by its number and left out', broken.rows.length === rows.length && broken.problems.length === 2 && /^line \d+:/.test(broken.problems[0]));
ok('4 a wrong header reads nothing', P.parse('a\tb\n' + text.split('\n').slice(1).join('\n')).rows.length === 0);
ok('4 unread lines are in unread', broken.unread.length === 2 && broken.unread[0] === broken.problems[0]);
ok('4 a wrong header is in unread', P.parse('a\tb\n' + text.split('\n').slice(1).join('\n')).unread.length === 1);
var eighth = text.split('\n'); eighth[0] += '\tnote';
ok('4 a header with an eighth column reads nothing, in unread', (function (g) { return g.rows.length === 0 && g.unread.length === 1; }(P.parse(eighth.join('\n')))));
var wide = text.split('\n'); wide[2] += '\textra';
ok('4 a line with an eighth cell left out, in unread', (function (g) { return g.rows.length === rows.length - 1 && g.unread.length === 1 && /^line 3:/.test(g.unread[0]); }(P.parse(wide.join('\n')))));
ok('4 a sound file has nothing unread', back.unread.length === 0);

// 6. The actions (apply): a move between two maps takes the decimal between them; at the end, first; a folder made,
//    renamed, moved into another, dropped; a map marked deleted in both tabs and restored where its place was taken
//    meanwhile (its folder's end); back undoes each to the very rows; the same actions again on rows changed by another
//    browser meanwhile (the replay of a refused write) land relative to the rows then; a move into a folder not in the
//    file or a folder into itself refused, the rows untouched.
var live = rows.filter(function (r) { return r.deleted !== '2026-12-19'; });
function at(rs, id, sp) { return rs.filter(function (r) { return r.id === id && r.space === (sp || 'github'); })[0]; }
function undone(rs, acts) { var a = P.apply(rs, acts), b = P.apply(a.rows, a.back); return same(b.rows.slice().sort(cmp), rs.slice().sort(cmp)); }
function cmp(x, y) { var a = x.kind + x.id + x.space, b = y.kind + y.id + y.space; return a < b ? -1 : a > b ? 1 : 0; }
var mv = P.apply(live, [{ do: 'put', kind: 'map', id: 'top-map', space: 'github', folder: 'f7k2qa', before: 'glycolysis-cd' }]);
ok('6 a move before a map: between its neighbours (' + at(mv.rows, 'top-map').position + ')', at(mv.rows, 'top-map').folder === 'f7k2qa' && at(mv.rows, 'top-map').position === 0.75);
ok('6 at the end of a folder, first in it', at(P.apply(live, [{ do: 'put', kind: 'map', id: 'top-map', space: 'github', folder: 'f7k2qa' }]).rows, 'top-map').position === 3.5
  && at(P.apply(live, [{ do: 'put', kind: 'map', id: 'top-map', space: 'github', folder: 'f7k2qa', before: '^' }]).rows, 'top-map').position === -2);
ok('6 back undoes a move to the very rows', undone(live, [{ do: 'put', kind: 'map', id: 'top-map', space: 'github', folder: 'f7k2qa', before: 'glycolysis-cd' }]));
var nf = P.apply(live, [{ do: 'put', kind: 'folder', id: 'zz9z9z', space: 'github', folder: '', name: 'Fresh' }]);
ok('6 a folder made at the top level\'s end', at(nf.rows, 'zz9z9z').position === 2 && P.tree(nf.rows, 'github').folders.join('|') === 'Glycolysis|Glycolysis/CaSQ models|Fresh' && undone(live, [{ do: 'put', kind: 'folder', id: 'zz9z9z', space: 'github', folder: '', name: 'Fresh' }]));
var ren = [{ do: 'name', kind: 'folder', id: 'k3v9qa', space: 'github', name: 'Models' }, { do: 'put', kind: 'folder', id: 'k3v9qa', space: 'github', folder: '' }];
ok('6 a folder renamed and moved to the top level', P.tree(P.apply(live, ren).rows, 'github').folders.join('|') === 'Glycolysis|Models' && undone(live, ren));
ok('6 an empty folder dropped', !at(P.apply(nf.rows, [{ do: 'drop', kind: 'folder', id: 'zz9z9z', space: 'github' }]).rows, 'zz9z9z'));
var del = P.apply(live, [{ do: 'mark', kind: 'map', id: 'glycolysis-cd', deleted: '2026-12-20' }]);
ok('6 a map marked deleted in both tabs', at(del.rows, 'glycolysis-cd').deleted === '2026-12-20' && at(del.rows, 'glycolysis-cd', 'website').deleted === '2026-12-20' && undone(live, [{ do: 'mark', kind: 'map', id: 'glycolysis-cd', deleted: '2026-12-20' }]));
var took = P.apply(del.rows, [{ do: 'put', kind: 'map', id: 'top-map', space: 'github', folder: 'f7k2qa', before: 'glycolysis-draft' }]).rows;
took = P.apply(took, [{ do: 'put', kind: 'map', id: 'casq-mtor', space: 'github', folder: 'f7k2qa' }]).rows;   // casq-mtor now at 2.5's neighbour: glycolysis-cd's place
var res = P.apply(took.map(function (r) { return r.id === 'casq-mtor' && r.space === 'github' ? Object.assign({}, r, { position: 2.5 }) : r; }), [{ do: 'mark', kind: 'map', id: 'glycolysis-cd', space: 'github', deleted: '' }]).rows;
ok('6 restored where another came meanwhile: its folder\'s end (' + at(res, 'glycolysis-cd').position + ')', at(res, 'glycolysis-cd').deleted === '' && at(res, 'glycolysis-cd').position > 2.5);
var other = P.apply(live, [{ do: 'put', kind: 'map', id: 'glycolysis-draft', space: 'github', folder: 'f7k2qa' }]).rows;   // another browser's move first
var again = P.apply(other, [{ do: 'put', kind: 'map', id: 'top-map', space: 'github', folder: 'f7k2qa', before: 'glycolysis-cd' }]).rows;
ok('6 the same action replayed on rows changed meanwhile lands relative to them', P.tree(again, 'github').maps.map(function (m) { return m.id; }).join(' ') === 'top-map glycolysis-cd glycolysis-draft casq-mtor');
var bad1 = null; try { P.apply(live, [{ do: 'put', kind: 'map', id: 'top-map', space: 'github', folder: 'nonono' }]); } catch (e) { bad1 = e; }
var bad2 = null; try { P.apply(live, [{ do: 'put', kind: 'folder', id: 'f7k2qa', space: 'github', folder: 'k3v9qa' }]); } catch (e) { bad2 = e; }
ok('6 a move into a folder not in the file refused, and a folder into itself (' + (bad1 && bad1.message) + ')', bad1 && bad1.places && bad2 && /inside itself/.test(bad2.message));

// 7. Forty maps dropped one after another at the same place (each before b, so the gaps halve): every drop made, the
//    order as dropped, the file written and read back with no problem (when the gap gets too small for the file's
//    decimals the folder's maps are numbered 1 to n again); back of the step that numbered them again undoes it whole.
var many = [{ kind: 'map', id: 'a', space: 'github', folder: '', position: 1, name: 'a', deleted: '' }, { kind: 'map', id: 'b', space: 'github', folder: '', position: 2, name: 'b', deleted: '' }];
var drops = 0, renumbered = null;
for (var q = 0; q < 40; q++) {
  try {
    var st = P.apply(many, [{ do: 'put', kind: 'map', id: 'm' + q, space: 'github', folder: '', before: 'b' }]);
    if (!renumbered && st.back.length > 1) renumbered = { rows: many, acts: [{ do: 'put', kind: 'map', id: 'm' + q, space: 'github', folder: '', before: 'b' }] };
    many = st.rows; drops++;
  } catch (e) { break; }
}
var order = P.tree(many, 'github').maps.map(function (m) { return m.id; }), want = ['a'].concat(Array.from({ length: 40 }, function (_, i) { return 'm' + i; }), ['b']);
ok('7 forty drops at the same place, all made (' + drops + ')', drops === 40);
ok('7 in the order dropped', same(order, want), order.join(' '));
var rt = P.parse(P.write(many));
ok('7 written and read back with no problem, the same order', !rt.problems.length && same(P.tree(rt.rows, 'github').maps.map(function (m) { return m.id; }), want), rt.problems.join('; '));
ok('7 numbered again once the gap was too small, undone whole', !!renumbered && undone(renumbered.rows, renumbered.acts));

// 8. A folder whose only maps were deleted forever: dropped alone, refused (their rows name it); with those rows moved to
//    the top first, as Delete folder sends it, dropped, and undone whole.
var fv = [{ kind: 'folder', id: 'f7k2qa', space: 'github', folder: '', position: 1, name: 'Old', deleted: '' }, { kind: 'map', id: 'gone1', space: 'github', folder: 'f7k2qa', position: 1, name: 'Gone', deleted: 'forever' }];
var fvBad = null; try { P.apply(fv, [{ do: 'drop', kind: 'folder', id: 'f7k2qa', space: 'github' }]); } catch (e) { fvBad = e; }
var fvActs = [{ do: 'row', row: Object.assign({}, fv[1], { folder: '' }) }, { do: 'drop', kind: 'folder', id: 'f7k2qa', space: 'github' }], fvOk = null;
try { fvOk = P.apply(fv, fvActs); } catch (e) {}
ok('8 dropped alone, refused', !!fvBad);
ok('8 its maps deleted forever moved to the top first: dropped, undone whole', !!fvOk && !at(fvOk.rows, 'f7k2qa') && at(fvOk.rows, 'gone1').folder === '' && undone(fv, fvActs));

var f = process.argv[2];
if (f) {
  var real = fs.readFileSync(f, 'utf8'), got = P.parse(real);
  ok('5 ' + f + ' read: ' + got.rows.length + ' rows, ' + got.problems.length + ' problem(s)' + (got.problems.length ? ' (' + got.problems.slice(0, 3).join('; ') + ')' : ''), got.rows.length > 0 && !got.problems.length);
  ok('5 written again to the very same text', P.write(got.rows) === real);
} else console.log('not run: 5 (no places.tsv given)');
console.log(bad ? bad + ' WRONG' : 'all ok');
process.exit(bad ? 1 : 0);
