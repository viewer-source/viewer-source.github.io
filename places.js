// places.tsv: where every folder and map sits in the list's two tabs (book/map-places.md, the design as it stands).
// One file at the top of the data repository, one row per folder and one per map in each tab it is in:
//   kind      folder or map
//   id        a folder's ID (six characters, given when it is made); a map's file name (its id)
//   space     github or website
//   folder    the folder it is in (that folder's ID; empty at the top)
//   position  its order in that folder (a number; a decimal between two neighbours when dropped between them)
//   name      for people reading the file (a folder's name; a map's title); the list names a map from the map itself
//   deleted   empty, a date (in Deleted, Restore clears it) or forever (gone, the build does not bring it back)
// This module is the one reader and writer of the file, for the viewer (in the browser: window.Places) and for
// build.py and tools/maps/write_places.py (through Node: node places.js read FILE, node places.js write < rows.json).
(function (root, make) {
  if (typeof module === 'object' && module.exports) module.exports = make();
  else root.Places = make();
}(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  var COLUMNS = ['kind', 'id', 'space', 'folder', 'position', 'name', 'deleted'];
  var SPACES = ['github', 'website'];
  var FOLDER_ID = /^[0-9a-hjkmnp-tv-z]{6}$/;   // six characters of Crockford's base32, small letters (as a map's short ID)

  function clean(v) { return String(v == null ? '' : v).replace(/[\t\r\n]+/g, ' ').trim(); }

  // The file's text to rows ({kind, id, space, folder, position (a number), name, deleted}); a line that cannot be read
  // is said in problems with its line number and left out, never guessed
  function parse(text) {
    var lines = String(text || '').replace(/\r\n?/g, '\n').split('\n'), rows = [], problems = [];
    var head = (lines[0] || '').split('\t');
    if (COLUMNS.some(function (c, i) { return head[i] !== c; })) {
      problems.push('line 1: the header is not ' + COLUMNS.join(', '));
      return { rows: rows, problems: problems };
    }
    for (var i = 1; i < lines.length; i++) {
      if (!lines[i].trim()) continue;
      var c = lines[i].split('\t');
      while (c.length < COLUMNS.length) c.push('');
      var r = { kind: c[0], id: c[1], space: c[2], folder: c[3], position: Number(c[4]), name: c[5], deleted: c[6] };
      if ((r.kind !== 'folder' && r.kind !== 'map') || !r.id || SPACES.indexOf(r.space) < 0 || c[4] === '' || !isFinite(r.position)) {
        problems.push('line ' + (i + 1) + ': not read (kind, id, space or position)');
        continue;
      }
      rows.push(r);
    }
    return { rows: rows, problems: problems.concat(check(rows)) };
  }

  function num(n) { return String(Math.round(n * 1e6) / 1e6); }   // 2.5, 3, -1: no float noise, no trailing zeros

  // Rows to the file's text: the header, then the rows as given (the writer keeps their order: folders and maps of one
  // space together reads best on GitHub's table)
  function write(rows) {
    return COLUMNS.join('\t') + '\n' + rows.map(function (r) {
      return [r.kind, r.id, r.space, r.folder || '', num(Number(r.position)), clean(r.name), r.deleted || ''].map(clean).join('\t');
    }).join('\n') + (rows.length ? '\n' : '');
  }

  // What would make the list wrong: a map with no home or two, a row in a folder that is not there or of the other tab,
  // a folder inside itself, an ID twice, a position twice in one folder. [] when the file is sound
  function check(rows) {
    var out = [], folders = {}, maps = {}, at = {};
    rows.forEach(function (r) {
      if (r.kind !== 'folder') return;
      if (!FOLDER_ID.test(r.id)) out.push('folder ' + r.id + ': not a six-character ID');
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
    rows.forEach(function (r) {
      if (r.kind === 'map' && r.space === 'website' && !maps['map ' + r.id + ' github']) out.push('map ' + r.id + ': on the website with no home in github');
    });
    Object.keys(folders).forEach(function (id) {
      var seen = {}, f = folders[id];
      while (f && f.folder) { if (seen[f.id]) { out.push('folder ' + id + ': inside itself'); break; } seen[f.id] = 1; f = folders[f.folder]; }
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

  // A new folder's ID: six characters of Crockford's base32, not one of taken ({id: 1}); rnd() in [0, 1)
  function folderId(taken, rnd) {
    var abc = '0123456789abcdefghjkmnpqrstvwxyz', id;
    rnd = rnd || Math.random;
    do { id = ''; for (var i = 0; i < 6; i++) id += abc[Math.floor(rnd() * 32)]; } while (taken && taken[id]);
    return id;
  }

  return { COLUMNS: COLUMNS, SPACES: SPACES, parse: parse, write: write, check: check, tree: tree, folderId: folderId };
}));

// node places.js read FILE: {rows, problems, trees: {github, website}} as JSON (the trees with deleted maps in place); node places.js write: the file's text
// from rows given as JSON on stdin ([{kind, id, space, folder, position, name, deleted}])
if (typeof require !== 'undefined' && typeof module === 'object' && require.main === module) {
  var P = module.exports, fs = require('fs'), what = process.argv[2];
  if (what === 'read') {
    var got = P.parse(fs.readFileSync(process.argv[3], 'utf8'));
    got.trees = { github: P.tree(got.rows, 'github', true), website: P.tree(got.rows, 'website', true) };   // with Deleted's maps, where the build still shows them
    process.stdout.write(JSON.stringify(got));
  } else if (what === 'write') {
    var rows = JSON.parse(fs.readFileSync(0, 'utf8')), problems = P.check(rows);
    if (problems.length) { process.stderr.write(problems.join('\n') + '\n'); process.exit(1); }
    process.stdout.write(P.write(rows));
  } else {
    process.stderr.write('node places.js read FILE | node places.js write < rows.json\n');
    process.exit(2);
  }
}
