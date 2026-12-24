// places.tsv: where every folder and map sits in the list's two tabs (book/map-places.md, the design as it stands).
// One file at the top of the data repository, one row per folder and one per map, in the tab it is in (a file kept by an
// earlier viewer may still hold a github row beside a map's website one: the map is in Website, that row is not drawn,
// and it goes with the map's next move between the tabs):
//   kind      folder or map
//   id        a folder's ID (eight characters, a letter first, given when it is made; ten or six in older files); a map's
//             ID in the form with the column file, else the map's file name
//   space     github or website
//   folder    the folder it is in (that folder's ID; empty at the top)
//   position  its order in that folder (a number; a decimal between two neighbours when dropped between them)
//   name      for people reading the file (a folder's name; a map's title); the list names a map from the map itself
//   deleted   empty, a date (in Deleted, Restore clears it) or forever (gone, the build does not bring it back)
//   file      (the newer form, book/map-ids-book/build.md) a map's file name, or the build's own name for a map with no
//             page; empty on a folder's row. The older form has the first seven columns alone
// Either form read to the same rows, a map keyed by its file name as before ({id: the file name}), its ID in mapId (and
// file: '' on every row) in the newer form; the rows written back in the form they came in (write).
// This module is the one reader and writer of the file, for the viewer (in the browser: window.Places) and for
// build.py and tools/maps/write_places.py (through Node: node places.js read FILE, node places.js write < rows.json).
(function (root, make) {
  if (typeof module === 'object' && module.exports) module.exports = make();
  else root.Places = make();
}(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  var COLUMNS = ['kind', 'id', 'space', 'folder', 'position', 'name', 'deleted'];
  var COLUMNS_ID = COLUMNS.concat(['file']);   // the newer form: a map row's id its map ID, its file name at the end
  var SPACES = ['github', 'website'];
  var FOLDER_ID = /^[0-9a-hjkmnp-tv-z]{6,}$/;   // six or more characters of Crockford's base32, small letters (as a map's short ID; eight given)

  function clean(v) { return String(v == null ? '' : v).replace(/[\t\r\n]+/g, ' ').trim(); }

  // The file's text to rows ({kind, id, space, folder, position (a number), name, deleted}; in the newer form a map's
  // mapId too, and file '' on every row, marking the form); a line that cannot be read is said in problems with its line
  // number and left out, never guessed. unread: those lines alone (a header of neither form, a line not read, a line
  // with more cells than the columns): the rows then miss part of the file, so a writer refuses to write them back (it
  // would drop what it could not read). form: 'id' for the newer form, 'file' for the older. warnings: what the older
  // form still allows that the newer refuses (a map in both tabs)
  function headOf(head, cols) { return head.length === cols.length && cols.every(function (c, i) { return head[i] === c; }); }
  function parse(text) {
    var lines = String(text || '').replace(/\r\n?/g, '\n').split('\n'), rows = [], unread = [];
    var head = (lines[0] || '').split('\t'), byId = headOf(head, COLUMNS_ID), cols = byId ? COLUMNS_ID : COLUMNS;
    if (!byId && !headOf(head, COLUMNS)) {
      unread.push('line 1: the header is not ' + COLUMNS.join(', ') + ' (and file)');
      return { rows: rows, problems: unread.slice(), warnings: [], unread: unread, form: null };
    }
    for (var i = 1; i < lines.length; i++) {
      if (!lines[i].trim()) continue;
      var c = lines[i].split('\t');
      if (c.length > cols.length) { unread.push('line ' + (i + 1) + ': more than ' + cols.length + ' columns'); continue; }
      while (c.length < cols.length) c.push('');
      var r = { kind: c[0], id: c[1], space: c[2], folder: c[3], position: Number(c[4]), name: c[5], deleted: c[6] };
      if (byId) {
        if (r.kind === 'map') { r.mapId = c[1]; r.id = c[7]; }
        else if (c[7]) { unread.push('line ' + (i + 1) + ': a file on a folder\'s row'); continue; }
        r.file = '';
      }
      if ((r.kind !== 'folder' && r.kind !== 'map') || !r.id || SPACES.indexOf(r.space) < 0 || c[4] === '' || !isFinite(r.position)) {
        unread.push('line ' + (i + 1) + ': not read (kind, id, space or position)');
        continue;
      }
      rows.push(r);
    }
    return { rows: rows, problems: unread.concat(check(rows)), warnings: warnings(rows), unread: unread, form: byId ? 'id' : 'file' };
  }
  function newer(rows) { return rows.some(function (r) { return r.file !== undefined; }); }   // rows read from the newer form (or made by apply from them)

  function num(n) { return String(Math.round(n * 1e6) / 1e6); }   // 2.5, 3, -1: no float noise, no trailing zeros

  // Rows to the file's text: the header, then the rows as given (the writer keeps their order: folders and maps of one
  // space together reads best on GitHub's table). form: 'id' the newer form, 'file' the older; left out: the form the
  // rows were read in (the newer when any row carries file, as parse gives them)
  function write(rows, form) {
    var byId = form ? form === 'id' : newer(rows);
    return (byId ? COLUMNS_ID : COLUMNS).join('\t') + '\n' + rows.map(function (r) {
      var map = r.kind === 'map', c = [r.kind, byId && map ? r.mapId || '' : r.id, r.space, r.folder || '', num(Number(r.position)), clean(r.name), r.deleted || ''];
      if (byId) c.push(map ? r.id : '');
      return c.map(clean).join('\t');
    }).join('\n') + (rows.length ? '\n' : '');
  }

  // What would make the list wrong: a map twice in one tab, a row in a folder that is not there or of the other tab,
  // a folder inside itself, an ID twice, a position twice in one folder; in the newer form also a map row without an ID
  // of the form, one ID in two rows (maps and folders share one space of IDs) and a map in both tabs (a map is in one
  // tab only). [] when the file is sound
  function check(rows) {
    var out = [], folders = {}, maps = {}, at = {};
    if (newer(rows)) {
      var ids = {}, files = {};
      rows.forEach(function (r) {
        if (r.kind !== 'map') return;
        if (!FOLDER_ID.test(r.mapId || '')) out.push('map ' + r.id + ': no ID of six or more characters');
        if (files[r.id]) out.push('map ' + r.id + ': in both tabs');
        files[r.id] = 1;
      });
      rows.forEach(function (r) {
        var i = r.kind === 'map' ? r.mapId : r.id;
        if (!i) return;
        if (ids[i]) out.push('ID ' + i + ': in two rows (' + ids[i] + ', ' + r.kind + ' ' + r.id + ')');
        else ids[i] = r.kind + ' ' + r.id;
      });
    }
    rows.forEach(function (r) {
      if (r.kind !== 'folder') return;
      if (!FOLDER_ID.test(r.id)) out.push('folder ' + r.id + ': not an ID of six or more characters');
      if (folders[r.id]) out.push('folder ' + r.id + ': twice');
      folders[r.id] = r;
    });
    rows.forEach(function (r) {
      var key = r.kind + ' ' + r.id + ' ' + r.space;
      if (r.kind === 'map') { if (maps[key]) out.push('map ' + r.id + ': twice in ' + r.space); maps[key] = r; }
      if (r.folder) {
        var f = folders[r.folder];
        if (!f) out.push(r.kind + ' ' + r.id + ': in folder ' + r.folder + ', which is not in the file');
        else if (f.space !== r.space) out.push(r.kind + ' ' + r.id + ': in a folder of the other tab');
      }
      if (r.deleted) return;   // a deleted row keeps the place it had, for Restore: it may share it
      var p = r.space + ' ' + (r.folder || '') + ' ' + r.kind + ' ' + num(r.position);
      if (at[p]) out.push(r.kind + ' ' + r.id + ': position ' + num(r.position) + ' taken by ' + at[p]);
      at[p] = r.id;
    });
    Object.keys(folders).forEach(function (id) {
      var seen = {}, f = folders[id];
      while (f && f.folder) { if (seen[f.id]) { out.push('folder ' + id + ': inside itself'); break; } seen[f.id] = 1; f = folders[f.folder]; }
    });
    return out;
  }

  // What the older form allows and the newer refuses, said as warnings until the table moves over: a map with a row in
  // both tabs (one map, one tab: book/map-ids-book/build.md, piece 0). [] in the newer form (check has them)
  function warnings(rows) {
    if (newer(rows)) return [];
    var seen = {}, out = [];
    rows.forEach(function (r) {
      if (r.kind !== 'map') return;
      if (seen[r.id] && seen[r.id] !== r.space) out.push('map ' + r.id + ': in both tabs');
      seen[r.id] = r.space;
    });
    return out;
  }

  // One space's folders as paths ("Outer/Inner", as the list names a group) and its maps in the list's order: the
  // folders of a level by position, each folder's maps by position, then the folders inside it. Deleted maps left out
  // unless withDeleted (each then in the place it had, for Restore; never one deleted forever).
  // { folders: [path], path: {folderId: path}, maps: [{id, path, row}] }
  function tree(rows, space, withDeleted) {
    var fs = rows.filter(function (r) { return r.kind === 'folder' && r.space === space && !r.deleted; });
    var ms = rows.filter(function (r) { return r.kind === 'map' && r.space === space && (!r.deleted || (withDeleted && r.deleted !== 'forever')); });
    var byId = {}, path = {};
    fs.forEach(function (f) { byId[f.id] = f; });
    function pathOf(id, depth) {
      if (path[id] != null) return path[id];
      var f = byId[id];
      if (!f || depth > 64) return null;
      var up = f.folder ? pathOf(f.folder, depth + 1) : '';
      return (path[id] = up === null ? null : (up ? up + '/' : '') + f.name.replace(/\//g, '-'));
    }
    fs.forEach(function (f) { pathOf(f.id, 0); });
    var by = function (a, b) { return a.position - b.position || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0); };
    var out = { folders: [], path: path, maps: [] };
    (function walk(folder) {
      ms.filter(function (m) { return (m.folder || '') === folder; }).sort(by).forEach(function (m) {
        out.maps.push({ id: m.id, path: folder ? path[folder] : '', row: m });
      });
      fs.filter(function (f) { return (f.folder || '') === folder && path[f.id] != null; }).sort(by).forEach(function (f) {
        out.folders.push(path[f.id]);
        walk(f.id);
      });
    }(''));
    return out;
  }

  // A new folder's ID: eight characters of Crockford's base32, a letter first (as a map's), not one of taken ({id: 1});
  // rnd() in [0, 1)
  function folderId(taken, rnd) {
    var abc = '0123456789abcdefghjkmnpqrstvwxyz', id;
    rnd = rnd || Math.random;
    do { id = abc[10 + Math.floor(rnd() * 22)]; for (var i = 1; i < 8; i++) id += abc[Math.floor(rnd() * 32)]; } while (taken && taken[id]);
    return id;
  }

  // The list's changes as actions on the rows, so a write refused because the file changed meanwhile is made again on
  // the file as it is then (the same actions), and undone by the actions apply gives back. An action names its row by
  // kind, id and space:
  //   { do: 'put', kind, id, space, folder, before, name, mapId }  the row made or moved: into folder (its ID, '' the top),
  //       before the row of that kind there named by before (an id), at the end (before null or left out), first (before
  //       '^'); folder left out: it stays where it is; name left out: kept; mapId: a new map row's ID in the newer form
  //       (left out: the ID of the map's row in the other tab, a move)
  //   { do: 'name', kind, id, space, name }                 a folder renamed
  //   { do: 'mark', kind, id, space, deleted, unerase }     deleted set ('' restored, a date, forever); space left out:
  //       every row of that id. A map row deleted forever stays so (its ID and file name are never given again): only
  //       unerase (Delete forever refused by GitHub, its files still there) puts it back, at the date given
  //   A put onto a map row deleted forever is refused (review of 24 December 2026, point 1: a new map with that file
  //   name took the gone map's ID)
  //   { do: 'drop', kind, id, space }                       the row taken out (a folder deleted while empty)
  //   { do: 'row', row, was }                               the row set back as it was (undo); was: the key of a row that
  //       was not there before (kind, id, space), taken out
  // apply(rows, acts): { rows: the rows after, back: the actions that undo them }, or an Error when the rows after
  // would have a problem the rows before had not (a map lost or doubled, a folder inside itself): nothing written then
  function key(r) { return r.kind + ' ' + r.id + ' ' + r.space; }
  function siblings(rows, r, folder) {
    return rows.filter(function (x) { return x !== r && x.kind === r.kind && x.space === r.space && (x.folder || '') === folder && !x.deleted; })
      .sort(function (a, b) { return a.position - b.position; });
  }
  function posBefore(rows, r, folder, before) {   // a position in folder before the row named, at the end or first
    var sib = siblings(rows, r, folder);
    if (!sib.length) return 1;
    if (before === '^') return sib[0].position - 1;
    var k = before ? sib.findIndex(function (x) { return x.id === before; }) : -1;
    if (k < 0) return sib[sib.length - 1].position + 1;
    return k ? (sib[k - 1].position + sib[k].position) / 2 : sib[k].position - 1;
  }
  // no room left between the two neighbours a row is dropped between (a gap the file's six decimals would no longer
  // tell apart): the folder's rows of that kind numbered again by whole numbers, their order kept, each change in back;
  // from past the highest position any row there holds, so undoing it row by row meets no position taken
  function room(rows, r, folder, before, back) {
    var sib = siblings(rows, r, folder), k = before && before !== '^' ? sib.findIndex(function (x) { return x.id === before; }) : -1;
    if (k < 1 || sib[k].position - sib[k - 1].position >= 1e-4) return;
    var top = rows.reduce(function (m, x) { return x.kind === r.kind && x.space === r.space && (x.folder || '') === folder ? Math.max(m, x.position) : m; }, 0);
    var from = Math.floor(top) + 1;
    sib.forEach(function (x, i) { back.push({ do: 'row', row: Object.assign({}, x) }); x.position = from + i; });
  }
  function apply(rows, acts) {
    var out = rows.map(function (r) { return Object.assign({}, r); }), back = [], before = check(rows), byId = newer(rows);
    var find = function (k) { return out.filter(function (r) { return key(r) === k; })[0]; };
    (acts || []).forEach(function (a) {
      if (a.do === 'row') {
        var k = a.row ? key(a.row) : a.was, cur = find(k);
        back.push(cur ? { do: 'row', row: Object.assign({}, cur) } : { do: 'row', was: k });
        if (!a.row) { if (cur) out.splice(out.indexOf(cur), 1); return; }
        var nr = Object.assign({}, a.row);
        if (cur) out[out.indexOf(cur)] = nr; else out.push(nr);
        if (!nr.deleted && siblings(out, nr, nr.folder || '').some(function (x) { return x.position === nr.position; })) nr.position = posBefore(out, nr, nr.folder || '', null);   // its place taken meanwhile: the folder's end
        return;
      }
      var many = a.do === 'mark' && !a.space ? out.filter(function (r) { return r.kind === a.kind && r.id === a.id; }) : [find(key(a))].filter(Boolean);
      many.forEach(function (r) { back.push({ do: 'row', row: Object.assign({}, r) }); });
      if (a.do === 'put') {
        var r = many[0];
        if (r && r.kind === 'map' && r.deleted === 'forever') { var ef = new Error('refused: ' + a.id + ' was deleted forever, its name is not given again'); ef.places = ['map ' + a.id + ' deleted forever']; throw ef; }
        if (!r) {
          r = { kind: a.kind, id: a.id, space: a.space, folder: '', position: 0, name: '', deleted: '' };
          if (byId) {   // the newer form: the row's ID, the action's, else the one this map has in its other tab's row (a move between the tabs)
            r.file = '';
            if (a.kind === 'map') r.mapId = a.mapId || (out.filter(function (x) { return x.kind === 'map' && x.id === a.id && x.mapId; })[0] || {}).mapId || '';
          }
          out.push(r); back.push({ do: 'row', was: key(r) });
        } else if (a.mapId && r.kind === 'map' && byId && !r.mapId) r.mapId = a.mapId;
        var f = a.folder !== undefined ? a.folder || '' : r.folder || '';
        room(out, r, f, a.before, back);
        r.position = posBefore(out, r, f, a.before);
        r.folder = f;
        if (a.name !== undefined) r.name = a.name;
      } else if (a.do === 'name') many.forEach(function (r) { r.name = a.name; });
      else if (a.do === 'mark') many.forEach(function (r) {
        if (r.kind === 'map' && r.deleted === 'forever' && !(a.unerase && a.deleted && a.deleted !== 'forever')) return;   // deleted forever stays so
        r.deleted = a.deleted || '';
        if (!r.deleted && siblings(out, r, r.folder || '').some(function (x) { return x.position === r.position; })) r.position = posBefore(out, r, r.folder || '', null);   // restored where another came meanwhile: its folder's end
      });
      else if (a.do === 'drop') many.forEach(function (r) { out.splice(out.indexOf(r), 1); });
      else throw new Error('places: no action ' + a.do);
    });
    var now = check(out).filter(function (p) { return before.indexOf(p) < 0; });
    if (now.length) { var e = new Error('refused, it would leave the list wrong: ' + now.join('; ')); e.places = now; throw e; }
    return { rows: out, back: back.reverse() };
  }

  return { COLUMNS: COLUMNS, COLUMNS_ID: COLUMNS_ID, SPACES: SPACES, parse: parse, write: write, check: check, warnings: warnings, newer: newer, tree: tree, folderId: folderId, apply: apply };
}));

// node places.js read FILE: {rows, problems, warnings, form, trees: {github, website}} as JSON (the trees with deleted maps in
// place); node places.js write: the file's text from rows given as JSON on stdin ([{kind, id, space, folder, position,
// name, deleted}], the newer form when they carry file and a map's mapId, as read gives them)
if (typeof require !== 'undefined' && typeof module === 'object' && require.main === module) {
  var FS = 'fs', P = module.exports, fs = require(FS), what = process.argv[2];   // by a name held in a variable: a bundler for the browser (the editor's) leaves it to Node
  if (what === 'read') {
    var got = P.parse(fs.readFileSync(process.argv[3], 'utf8'));
    got.trees = { github: P.tree(got.rows, 'github', true), website: P.tree(got.rows, 'website', true) };   // with Deleted's maps, where the build still shows them
    process.stdout.write(JSON.stringify(got));
  } else if (what === 'write') {
    var rows = JSON.parse(fs.readFileSync(0, 'utf8')), problems = P.check(rows);   // rows with file (and a map's mapId): the newer form
    if (problems.length) { process.stderr.write(problems.join('\n') + '\n'); process.exit(1); }
    process.stdout.write(P.write(rows));
  } else {
    process.stderr.write('node places.js read FILE | node places.js write < rows.json\n');
    process.exit(2);
  }
}
