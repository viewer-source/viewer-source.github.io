// Overlays in the viewer's view mode: the panel (add data, the datasets, the unmatched rows, the legend), the map's
// picture drawn with the data, and a clicked element's values. The core (table.js, match.js, colour.js, overlay.js) is
// loaded before this file. Nothing read is sent anywhere: the files added are kept in this browser under a key the page
// gives (IndexedDB atlas-overlays, one record ds for the page; localStorage atlas-overlays:<page> lists it) and come back
// on the next visit, ticked as they were left, every file added kept beside the others until removed. Each file has its
// scope, chosen on its card (Shown on): this map, this folder (the map's top folder and its subfolders) or every map in
// the list, with the map and folder it was set on (home); a map shows the files whose scope covers it, the others
// stay kept unseen until a map they cover is open (the list Kept for other folders taken out on the owner's word). A new file starts on this map. The records of before (one per top folder,
// folder:<top>, one per map in no folder, map:<key>, and the one of the whole page, all) are read into ds once, each
// file keeping its scope (folder or map), and kept as they were; nothing is written into a map file
// (the drawing changes a copy of the picture only).
//   ViewerOverlay.keyOf(group, mapKey, also) -> { key, map, folder, ids }: the map's place: its top folder (folder:<the
//     first part of group>, the key of before) or, for a map in no folder, its own (map:<mapKey>); map: mapKey without
//     "@site"; ids: it and the map's other names (also), any of which a file's home may hold
//   ViewerOverlay.use(place) -> Promise of true when the kept datasets were read from this browser and some shown on
//     this map are ticked (the page draws the map again); the map's datasets are those covering the place from the call on
//   ViewerOverlay.KEY: the localStorage key of the list of maps with data (the page loads this code for them)
//   ViewerOverlay.on() -> true while a dataset is ticked
//   ViewerOverlay.paint(svgText, nodes) -> the picture's text drawn with the ticked datasets (unchanged when none is)
//     nodes: the map's click data ([{ label, class, box [x, y, w, h], props [[name, value]] }]), joined to the
//     picture's elements (g[data-n], their main shape c-<kind>) by the box of that shape, of a multimer's copies together
//     or of the whole element
//   ViewerOverlay.values(nodes, node) -> [{ title, text, colour }] a node's value in each ticked dataset
//   ViewerOverlay.panel(box, env) fills box with the Overlays panel
//     env: { nodes() -> the map's click data or null, editing() -> true in edit mode, redraw() redraws the map,
//            again() fills the panel again, did(apply, was, now) records a step of the settings' history (undone and
//            redone by Cmd+Z and Cmd+Shift+Z in the order made) }
//   ViewerOverlay.busy() -> true while the legend or the area to add data is open (Esc closes that first)
// The panel (book #/viewer/overlays-13, notes/overlays-compact-panel.md): one line per dataset, its tick, name, count on
// this map and ▸; ▸ opens its details (its colours with their distribution and ends, the rows not on the map, Shown on,
// remove; the rest behind its (i)), several open at once; above the list the menu Scale (its label and menu on one row),
// one for the view; the legend (the faded key, the bands' order, the method line; words only) a small window over the
// panel behind an (i) at the heading, closed by it or its x, and its faded key always one line at the panel's foot; a +
// in the panel's title (no heading: Overlays says it) offers Add dataset (the area to add a file, open at once with no
// data) and Add group; groups hold datasets, a file of several value columns split into one dataset each in a group named
// by the file, a dataset moved by dragging it onto a group or by its menu (book #/viewer/overlays-groups-4). The method
// (book #/viewer/overlays-scale-3): the view's, kept with the view (method): Linear or Log, the full six steps (no band);
// Linear by default (colour.js defaultMethod; no Untransformed entry, no 20 to 80% band). Before it the normalisation
// (book #/viewer/overlays-normalisation-9), one choice per group (g.norm) and per dataset in no group (f.norms[set]),
// in sight as a grey line under the name and in the ⋯ menu's Normalise: separate, the default, each dataset by its own
// largest absolute value; shared, a group's datasets by the largest over all of them, ticked or not; none, the values as
// given (beyond ±1 held at full colour). The largest is taken over every value of the dataset, not only this map's.
// The drawing: an element in no drawn dataset faded (no fill, border and labels grey; on a dark map window its body the
// dark node grey #34363a, never white, as white is the value 0; a named kind of the role white
// as well, a fill-only one, as an Unknown, filled light grey #F2F2F2: quiet); a measured one filled on its main shape
// (a multimer's copies too), opaque, by its state, its state variables and units white, its labels black; several
// datasets in equal vertical bands, left to right in the panel's order, a band with no value white; compartments
// without their fill; every process, gate and line grey (greyLines).
(function () {
  'use strict';
  var T = window.FreshOverlayTable, O = window.FreshOverlay, C = window.FreshOverlayColour, M = window.FreshOverlayMatch;
  var FADED = C.FADED, SVGNS = 'http://www.w3.org/2000/svg';
  var ELEMENT = { protein: 1, hlprotein: 1, complex: 1, metabolite: 1, gene: 1 };
  var NOT_DATA = /process|association|dissociation|compartment/i;   // a compartment in the click data is clicked, never coloured
  // the page's one store: its files ({ id, name, src: the bytes or the pasted text, table, names: the names column
  // chosen or null, used: the one used, open: the datasets whose unmatched rows are shown, scope: map, folder or list,
  // home: { map, folder } where the scope was set }), the ticked datasets [file id, set], the open cards [file id, set]
  // and the view's scale; per place (a map's key) a view of it holding the files covering the place, with the add
  // area's state (null: open while there is no data) and the message
  var maps = {}, key = '', here = { map: '', folder: '' }, env = null, ver = 0;
  var KEY = 'atlas-overlays:' + location.pathname, DB = 'atlas-overlays', DS = 'ds';
  var store = { files: [], ticked: [], opens: [], shut: [], groups: [], next: 1, method: null, loading: null, read: false };
  // groups (MINERVA's Add group, book overlays-groups-1): { id, name, sets: [[file id, set], ...], scope, home }, a dataset in
  // one group at most; a file of several value columns is split when added, each column a dataset of its own, all in a new
  // group named by the file; store.shut: the groups closed
  // a map's identity: its short ID where it has one, its list key else; "@site" taken off, as the Website row of a map
  // is <ID>@site while its owner's map with that ID is listed and <ID> while it is not, which changes with what was
  // loaded first, after a restart above all; a file set on any of the map's names (ids) is the map's
  function bare(x) { return String(x == null ? '' : x).replace(/@site$/, ''); }
  function covers(f, at) {
    at = at || here;
    var h = f.home || {}, ids = (at.ids && at.ids.length ? at.ids : [at.map]).map(bare);
    return f.scope === 'list' || (f.scope === 'folder' ? !!at.folder && h.folder === at.folder : ids.indexOf(bare(h.map)) >= 0);
  }
  function seen(id) { var f = fileOf(store, id); return !!f && covers(f); }
  function part(name) {   // a view's list: the store's entries covering the place; set, it replaces only those
    return { get: function () { return store[name].filter(function (x) { return name === 'files' ? covers(x) : seen(x[0]); }); },
      set: function (v) {
        var mine = function (x) { return name === 'files' ? covers(x) : seen(x[0]); };
        store[name] = store[name].filter(function (x) { return !mine(x) || v.indexOf(x) >= 0; }).concat(v.filter(function (x) { return store[name].indexOf(x) < 0; }));
      } };
  }
  function S(k) {
    k = k == null ? key : k;
    if (maps[k]) return maps[k];
    var v = maps[k] = { say: '', adding: null, lit: null };
    ['files', 'ticked', 'opens'].forEach(function (n) { Object.defineProperty(v, n, part(n)); });
    ['next', 'method', 'loading'].forEach(function (n) { Object.defineProperty(v, n, { get: function () { return store[n]; }, set: function (x) { store[n] = x; } }); });
    return v;
  }
  function fileOf(s, id) { return s.files.filter(function (f) { return f.id === id; })[0] || null; }
  var db = null;
  function idb(mode, f) {
    if (!window.indexedDB) return Promise.reject(new Error('no IndexedDB'));
    if (!db) db = new Promise(function (res, rej) {
      var r = indexedDB.open(DB, 1);
      r.onupgradeneeded = function () { if (!r.result.objectStoreNames.contains('maps')) r.result.createObjectStore('maps'); };
      r.onsuccess = function () { var d = r.result; d.onversionchange = function () { d.close(); db = null; }; res(d); };
      r.onerror = function () { db = null; rej(r.error); };
    });
    return db.then(function (d) { return new Promise(function (res, rej) {
      var t = d.transaction('maps', mode), q = f(t.objectStore('maps'));
      t.oncomplete = function () { res(q && q.result); }; t.onerror = t.onabort = function () { rej(t.error); };
    }); });
  }
  // undo (the settings' history, env.did): the store as the reader left it after each change, files by id, their bytes
  // and tables kept in held so a removed file comes back; the open cards, the groups open or shut and the add area are
  // the panel's arrangement, no step
  var held = {}, last = null, batch = 0;   // batch: inside one change of several saves (Remove group), recorded once at its end
  function snap() {
    store.files.forEach(function (f) { held[f.id] = f; });
    return JSON.parse(JSON.stringify({ files: store.files.map(function (f) { return { id: f.id, name: f.name, label: f.label || null, titles: f.titles || {}, gone: f.gone || [], names: f.names, methods: f.methods || {}, norms: f.norms || {}, scope: f.scope, home: f.home || null }; }),
      ticked: store.ticked, groups: store.groups.map(function (g) { return { id: g.id, name: g.name, scope: g.scope, home: g.home || null, sets: g.sets, norm: g.norm || null }; }), method: store.method || null }));
  }
  function put(v) {   // a step undone or redone: the store as it was, the map drawn again
    v = JSON.parse(JSON.stringify(v));
    store.files = v.files.map(function (x) { var f = held[x.id]; ['name', 'label', 'titles', 'gone', 'names', 'methods', 'norms', 'scope', 'home'].forEach(function (k) { f[k] = x[k]; }); return f; });
    store.ticked = v.ticked; store.groups = v.groups; store.method = v.method;
    var has = function (t) { return !!fileOf(store, t[0]); };
    store.opens = store.opens.filter(has);
    store.shut = store.shut.filter(function (id) { return !!groupById(id); });
    if (!store.files.length) S().adding = null;   // no data: the area to add it open
    last = v; ver++; save(); redraw();
  }
  function listed() { try { return JSON.parse(localStorage.getItem(KEY) || '[]') || []; } catch (e) { return []; } }
  function save() {   // the store kept in this browser, or let go when it has no file (the reader removed them all)
    if (store.loading) return store.loading.then(function () { return save(); });   // never written over what is still being read
    settleNorms();   // a file beyond ±1 come into Already normalised: separately, in the same step
    var now = snap();   // a change since the last one: a step of the settings' history
    if (!batch) { if (last && env && env.did && JSON.stringify(now) !== JSON.stringify(last)) env.did(put, last, now); last = now; }
    var id = location.pathname + '|' + DS, ks = listed().filter(function (x) { return x !== DS; });
    if (store.files.length) ks.push(DS);
    try { if (ks.length) localStorage.setItem(KEY, JSON.stringify(ks)); else localStorage.removeItem(KEY); } catch (e) {}
    var at = function (t) { return [store.files.indexOf(fileOf(store, t[0])), t[1]]; }, has = function (t) { return fileOf(store, t[0]); };
    var rec = { files: store.files.map(function (f) { return { name: f.name, src: f.src, names: f.names, methods: f.methods || {}, norms: f.norms || {}, scope: f.scope, home: f.home, label: f.label || null, titles: f.titles || {}, gone: f.gone || [] }; }),
      ticked: store.ticked.filter(has).map(at), opens: store.opens.filter(has).map(at), method: store.method || null,
      shut: [], groups: store.groups.map(function (g) { return { name: g.name, scope: g.scope, home: g.home, sets: g.sets.filter(has).map(at), shut: store.shut.indexOf(g.id) >= 0, norm: g.norm || null }; }) };
    return idb('readwrite', function (o) { return store.files.length ? o.put(rec, id) : o['delete'](id); }).catch(function () {
      S().say = 'The data could not be kept in this browser: it stays until the page closes'; again();
    });
  }
  function keyOf(group, mapKey, also) {   // also: the map's other names (its list key, its file name), matched as its own
    var top = String(group || '').split('/')[0].trim(), m = bare(mapKey), ids = [m];
    (also || []).forEach(function (x) { x = bare(x); if (x && ids.indexOf(x) < 0) ids.push(x); });
    return { key: top ? 'folder:' + top : 'map:' + m, map: m, folder: top, ids: ids };
  }
  var OLD = 'all';
  function moved() { try { return !!localStorage.getItem(KEY + ':moved'); } catch (e) { return false; } }   // the old set of the whole page already copied to a folder's record
  function use(p) {
    if (typeof p === 'string') p = /^folder:/.test(p) ? { key: p, map: '', folder: p.slice(7) } : { key: p, map: p.replace(/^map:/, ''), folder: '' };
    p = p || { key: '', map: '', folder: '' };
    var k = p.key + '|' + p.map, same = k === key;
    key = k; here = { map: bare(p.map), folder: p.folder || '', ids: p.ids || [bare(p.map)] };
    if (!same) memo = { nodes: null, key: '', o: null };
    if (store.read && !listed().some(function (x) { return x !== DS; })) return Promise.resolve(false);   // read already: the map is drawn as it is put on screen
    if (store.loading) return store.loading.then(function () { return false; });
    store.loading = read();
    return store.loading.then(function (v) { store.loading = null; store.read = true; last = snap(); if (v) save(); again(); return k === key && on(); },
      function () { store.loading = null; store.read = true; last = snap(); return false; });
  }
  function grab(rec, scope, home, from) {   // a record's files into the store, read again from the bytes kept; its ticks and open cards with them
    if (!rec || !rec.files) return Promise.resolve();
    return Promise.all(rec.files.map(function (f) { return T.read(f.src, f.name).then(function (r) { return r.ok ? r : { message: r.message }; }, function (e) { return { message: e.message }; }); })).then(function (ts) {
      var ids = [];
      rec.files.forEach(function (f, i) {   // a file that is not read again is kept, named, and says why (never dropped)
        var g = { id: store.next++, name: f.name, label: f.label || null, titles: f.titles || {}, gone: f.gone || [], src: f.src, table: ts[i].ok ? ts[i].table : null, names: f.names == null ? null : f.names, open: {}, methods: f.methods || {}, norms: f.norms || {},
          scope: f.scope || scope, home: f.home || home };
        if (!ts[i].ok) g.err = ts[i].message || 'not read';
        ids.push(g.id); store.files.push(g);
      });
      var map = function (t) { return ids[t[0]] != null ? [ids[t[0]], t[1]] : null; };
      store.ticked = store.ticked.concat((rec.ticked || []).map(map).filter(Boolean));
      store.opens = store.opens.concat((rec.opens || (rec.line ? [rec.line] : [])).map(map).filter(Boolean));   // an older record's one open card read as the list
      if (from === DS || store.method == null) store.method = rec.method || store.method || null;
      if (rec.groups) rec.groups.forEach(function (g) {
        var n = { id: store.next++, name: g.name || 'Group', scope: g.scope || scope, home: g.home || home, sets: (g.sets || []).map(map).filter(Boolean) };
        if (NORM[g.norm]) n.norm = g.norm;
        store.groups.push(n); if (g.shut) store.shut.push(n.id);
      });
      else rec.files.forEach(function (f, i) {   // a record of before: each file of several datasets (its section) becomes its group, closed as it was
        var g = fileOf(store, ids[i]);
        if (!g || !g.table || live(g).length < 2) return;
        var n = { id: store.next++, name: fileTitle(g), scope: g.scope, home: g.home, sets: live(g).map(function (k) { return [g.id, k]; }) };
        store.groups.push(n); if ((rec.shut || []).indexOf(i) >= 0) store.shut.push(n.id);
      });
    });
  }
  function read() {   // the store, then each record of before still listed (once: taken off the list, the record kept)
    var at = location.pathname + '|', get = function (k) { return idb('readonly', function (o) { return o.get(at + k); }).catch(function () { return null; }); };
    var ks = listed(), first = !store.read, old = ks.filter(function (x) { return x !== DS; }), took = false;
    var go = (first && ks.indexOf(DS) >= 0 ? get(DS).then(function (r) { return grab(r, 'map', { map: here.map, folder: here.folder }, DS); }) : Promise.resolve());
    old.forEach(function (k) {
      go = go.then(function () {
        if (k === OLD && moved()) return null;   // its copy is in a folder's record, read in its turn
        return get(k).then(function (r) {
          var scope = /^folder:/.test(k) ? 'folder' : k === OLD ? (here.folder ? 'folder' : 'map') : 'map';
          var home = /^folder:/.test(k) ? { map: '', folder: k.slice(7) } : k === OLD ? { map: here.map, folder: here.folder } : { map: k.replace(/^map:/, ''), folder: '' };
          return grab(r, scope, home, k).then(function () { took = true; });
        });
      });
    });
    return go.then(function () {
      if (old.length) { var now = listed().filter(function (x) { return old.indexOf(x) < 0; }); try { if (now.length) localStorage.setItem(KEY, JSON.stringify(now)); else localStorage.removeItem(KEY); } catch (e) {} }
      ver++;
      return took || old.length > 0;
    });
  }
  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }
  function props(p) { var o = {}; (p || []).forEach(function (x) { if (o[x[0]] == null) o[x[0]] = x[1]; }); return o; }
  // the click data as the core's drawing: { glyphs: { node index: { label, refs } }, group() }
  function drawing(nodes) {
    var glyphs = {};
    (nodes || []).forEach(function (n, i) {
      if (!n || NOT_DATA.test(n['class'] || '')) return;
      var p = props(n.props), refs = [];
      if (p['HGNC symbol']) refs.push('hgnc.symbol:' + p['HGNC symbol']);
      if (p['UniProt']) String(p['UniProt']).split(/,\s*/).forEach(function (u) { refs.push('uniprot:' + u); });
      if (p['ChEBI']) refs.push('chebi:' + String(p['ChEBI']).replace(/^chebi:/i, ''));
      glyphs[i] = { label: n.label || '', refs: refs };
    });
    return { glyphs: glyphs, group: function () { return null; } };
  }
  function on() { var s = S(); return !!(s.files.length && s.ticked.length); }
  // the view's colour method, one for every ticked dataset (book #/viewer/overlays-scale-3): the one chosen in the menu
  // Scale, else Linear; picked() says whether the reader chose it (a view kept with As given from before falls back to
  // Linear). A method kept per file from before (f.methods) is no longer read.
  function picked() { var m = S().method; return m && C.METHODS.indexOf(m) >= 0 ? m : null; }
  function viewDefault() {
    var s = S(), v = [];
    s.ticked.forEach(function (t) { var f = fileOf(s, t[0]); if (f && f.table && f.table.sets[t[1]]) v = v.concat(f.table.sets[t[1]].values); });
    return C.defaultMethod(v);
  }
  function methodOf() { return picked() || viewDefault(); }
  // the normalisation of a dataset, by its group or its own (book #/viewer/overlays-normalisation-9): the words used
  // wherever it appears (the grey line, its menu, the ⋯ menu's Normalise, the method line), each tooltip opening with them
  var NORM = { separate: 'Normalise separately', shared: 'Normalise on a shared scale', none: 'Already normalised' };
  var DEFAULT_NOTE = '(default)';   // after the default's label in the open menus only, in their lighter grey
  // Already normalised is offered only while every value of the dataset (of the whole group) lies within ±1, with the
  // owner's margin of 0.01; a value beyond greys it in the menus (HIDE_BEYOND: true takes it out of them instead) and
  // sends a group or dataset set to it back to Normalise separately, in the same step of the history
  var WITHIN = 1.01, HIDE_BEYOND = false, BEYOND_TIP = 'Values beyond \u00B11: not normalised';
  // the datasets a choice speaks of: a group's (every one of it, ticked or not) or the lone dataset alone
  function scopeOf(f, i) {
    var g = groupOf(f.id, i);
    return g ? { g: g, sets: g.sets.map(function (t) { var h = fileOf(store, t[0]); return h && h.table && live(h).indexOf(t[1]) >= 0 ? [h, t[1]] : null; }).filter(Boolean) } : { g: null, sets: [[f, i]] };
  }
  function groupScope(g) { return { g: g, sets: g.sets.map(function (t) { var h = fileOf(store, t[0]); return h && h.table && live(h).indexOf(t[1]) >= 0 ? [h, t[1]] : null; }).filter(Boolean) }; }
  function beyond(sc) { return sc.sets.some(function (p) { return valuesOf(p[0], p[1]).some(function (v) { return Math.abs(v) > WITHIN; }); }); }
  // the tooltips, naming the datasets they speak of (past four names, the first three and how many more)
  function namesOf(sc) {
    var n = sc.sets.map(function (p) { return shown(p[0], p[1]); });
    return n.length > 4 ? n.slice(0, 3).join(', ') + ' and ' + (n.length - 3) + ' more' : n.join(', ');
  }
  function sentence(k, sc, note) {
    var lab = NORM[k] + (note && k === 'separate' ? ' ' + DEFAULT_NOTE : '') + ': ';
    if (!sc.g) {
      var one = shown(sc.sets[0][0], sc.sets[0][1]);
      return lab + (k === 'none' ? 'the values of ' + one + ' are drawn as they are.' : one + ' is scaled by its own largest value.');
    }
    var n = sc.sets.length, all = (n === 1 ? 'the dataset' : 'the ' + n + ' datasets') + ' of ' + sc.g.name + (n ? ' (' + namesOf(sc) + ')' : '');
    if (k === 'separate') return lab + (n === 1 ? all + ' is scaled by its own largest value.' : 'each of ' + all + ' is scaled by its own largest value; their colours cannot be compared with each other.');
    if (k === 'shared') return lab + all + (n === 1 ? ' is scaled by its largest value.' : ' are scaled by their largest value together, so the same colour means the same value in each.');
    return lab + 'the values of ' + all + ' are drawn as they are.';
  }
  function normOf(f, i) {
    var g = groupOf(f.id, i), k = g ? (NORM[g.norm] ? g.norm : 'separate') : (f.norms || {})[i] === 'none' ? 'none' : 'separate';   // shared is a group's only
    return k === 'none' && beyond(scopeOf(f, i)) ? 'separate' : k;
  }
  // after a change: a group or dataset set to Already normalised whose values now pass ±1 goes back to separately
  function settleNorms() {
    store.groups.forEach(function (g) { if (g.norm === 'none' && beyond(groupScope(g))) delete g.norm; });
    store.files.forEach(function (f) { Object.keys(f.norms || {}).forEach(function (i) { i = Number(i); if (f.norms[i] === 'none' && !groupOf(f.id, i) && f.table && beyond({ g: null, sets: [[f, i]] })) delete f.norms[i]; }); });
  }
  function valuesOf(f, i) { return f && f.table && f.table.sets[i] ? f.table.sets[i].values.filter(function (x) { return x != null; }) : []; }
  // the core's options for one dataset: its names column, the spread (the Scale, or as given) and the values its largest
  // absolute value is taken over: its own, or every dataset of its group's (ticked or not)
  function scaleOpts(f, i, m) {
    var o = { names: f.names == null ? undefined : f.names, sets: 1 }, n = normOf(f, i), v = valuesOf(f, i);
    if (n === 'none') o.spread = { value: m === 'log' ? 'log as given' : 'as given' };
    else {
      o.spread = { value: m };
      if (n === 'shared') { v = []; groupOf(f.id, i).sets.forEach(function (t) { var h = fileOf(store, t[0]); if (h && h.table && live(h).indexOf(t[1]) >= 0) v = v.concat(valuesOf(h, t[1])); }); }
    }
    o.pooled = { value: v };
    return o;
  }
  // the method line, one per setting: the tooltip's sentence (a dataset normalised separately in a group speaks for
  // itself), then the Scale and the largest absolute value
  function methodLine(f, i, x, m) {
    var n = normOf(f, i), sc = n === 'separate' ? { g: null, sets: [[f, i]] } : scopeOf(f, i), max = x.scale.stats.max, s = sentence(n, sc, false);
    if (n === 'separate' && groupOf(f.id, i)) s = s.replace(': ' + shown(f, i) + ' is', ': ' + shown(f, i) + ' of ' + groupOf(f.id, i).name + ' is');
    return s + ' ' + (m === 'log' ? 'Log' : 'Linear') + (n === 'none' ? '.' : ', largest absolute value ' + String(Number(max.toPrecision(3))) + '.');
  }
  var memo = { nodes: null, key: '', o: null };
  // the ticked datasets drawn: each on its own scale (its normalisation), joined in the order ticked
  function compute(nodes) {
    if (!on() || !nodes) return null;
    var s = S(), mk = key + '|' + ver + '|' + s.method + '|' + JSON.stringify(s.ticked) + '|' + s.files.map(function (f) { return f.id + ':' + f.names + ':' + JSON.stringify(f.norms || {}); }).join(',') + '|' + JSON.stringify(store.groups.map(function (g) { return [g.norm || '', g.sets]; }));
    if (memo.nodes === nodes && memo.key === mk) return memo.o;
    var o = null;
    try {
      var d = drawing(nodes), sets = [], fills = {}, first = null, n = s.ticked.length, m = methodOf();
      s.ticked.forEach(function (t, b) {
        var f = fileOf(s, t[0]), r = O.compute(f.table, [t[1]], d, scaleOpts(f, t[1], m)), x = r.sets[0];
        f.used = r.names; first = first || r;
        x.file = f; x.legend.method = methodLine(f, t[1], x, m); sets[b] = x;
        Object.keys(r.fills).forEach(function (h) {
          if (!fills[h]) fills[h] = s.ticked.map(function () { return null; });
          fills[h][b] = r.fills[h][0];
        });
      });
      sets.forEach(function (x) {
        x.legend.lines = x.legend.lines.filter(function (l) { return l.indexOf('bands, left to right: ') !== 0; });
        if (n > 1) x.legend.lines.push('bands, left to right: ' + sets.map(function (y) { return y.title; }).join(', '));
      });
      o = { sets: sets, fills: fills, units: first.units, label: first.label, faded: first.faded };
    } catch (e) { s.say = e.message; }
    memo = { nodes: nodes, key: mk, o: o };
    return o;
  }
  function matchOf(nodes, f, i, all) {   // one dataset alone on this map: its matching and legend (all: with its fills)
    try {
      var m = methodOf(), r = O.compute(f.table, [i], drawing(nodes), scaleOpts(f, i, m));
      r.sets[0].legend.method = methodLine(f, i, r.sets[0], m);
      return all ? { x: r.sets[0], fills: r.fills, b: 0 } : r.sets[0];
    } catch (e) { return null; }
  }

  // ---------- the drawing ----------
  function own(g, sel) { return Array.prototype.filter.call(g.querySelectorAll(sel), function (x) { return x.closest('g[data-n]') === g; }); }
  function set(x, k, v) { x.setAttribute(k, v); x.style[k] = v; }
  function filled(x) { var f = x.getAttribute('fill'), c = getComputedStyle(x).fill; return !(f === 'none' || (!f && c === 'none') || c === 'none'); }
  function stroked(x) { var c = getComputedStyle(x).stroke; return c && c !== 'none'; }
  function roleOf(x) { var m = /(?:^| )c-([A-Za-z]+)/.exec(x.getAttribute('class') || ''); return m ? m[1].toLowerCase() : ''; }
  function rootBox(x) {   // x's box in the picture's units
    var b, m;
    try { b = x.getBBox(); m = x.getCTM(); } catch (e) { return null; }
    if (!m || !b) return null;
    var xs = [], ys = [];
    [[b.x, b.y], [b.x + b.width, b.y], [b.x, b.y + b.height], [b.x + b.width, b.y + b.height]].forEach(function (c) { xs.push(m.a * c[0] + m.c * c[1] + m.e); ys.push(m.b * c[0] + m.d * c[1] + m.f); });
    var x0 = Math.min.apply(null, xs), y0 = Math.min.apply(null, ys);
    return [x0, y0, Math.max.apply(null, xs) - x0, Math.max.apply(null, ys) - y0];
  }
  function union(bs) {
    var x0 = Math.min.apply(null, bs.map(function (b) { return b[0]; })), y0 = Math.min.apply(null, bs.map(function (b) { return b[1]; }));
    var x1 = Math.max.apply(null, bs.map(function (b) { return b[0] + b[2]; })), y1 = Math.max.apply(null, bs.map(function (b) { return b[1] + b[3]; }));
    return [x0, y0, x1 - x0, y1 - y0];
  }
  function far(a, b) { return Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) + Math.abs(a[2] - b[2]) + Math.abs(a[3] - b[3]); }
  // A kind no data role names (CellDesigner's Unknown and Phenotype, SBGN's unspecified entity, perturbing agent and
  // phenotype, drawn with the role white) that carries a name: drawn by the data as any element, and while not measured
  // greyed so its own colour does not read as a value (book #/viewer/overlays-11, Elements Overlays does not fade;
  // #/viewer/overlays-14). Left out: a process, a logic gate or a source and sink (no name, or a gate's word) and a
  // white shape with no border, a text label drawn as an Unknown. quiet(g, cs) -> 'fill' (a colour of its own, as the
  // Unknowns and yellow phenotypes: filled GREY, its border and label faded), 'border' (white and bordered: faded as a
  // data kind is) or '' (left as drawn)
  var GATE = /^(and|or|not|&|\||!|\\+|\/+|\?)$/i, GREY = '#F2F2F2';
  function ownName(g) {
    var ts = own(g, 'text'), size = function (t) { return parseFloat(t.getAttribute('font-size')) || 0; }, big = Math.max.apply(null, ts.map(size).concat(0));
    return ts.filter(function (t) { return size(t) === big; }).map(function (t) { return t.textContent.trim(); }).join(' ').trim();
  }
  function quiet(g, cs) {
    if (!cs.length || roleOf(cs[0]) !== 'white') return '';
    var name = ownName(g);
    if (!name || GATE.test(name)) return '';
    var shapes = own(g, 'path,rect,ellipse,circle,polygon,polyline');
    var white = function (x) { var f = String(getComputedStyle(x).fill || '').replace(/\s/g, '').toLowerCase(); return f === 'rgb(255,255,255)' || f === '#ffffff' || f === 'white'; };
    if (shapes.filter(filled).some(function (x) { return !white(x); })) return 'fill';
    return shapes.some(stroked) ? 'border' : '';
  }
  // the picture's elements, each with its main shapes and boxes; the click data's nodes joined to them by box
  function elements(svg, nodes) {
    var out = [];
    Array.prototype.forEach.call(svg.querySelectorAll('g[data-n]'), function (g) {
      var cs = own(g, '[class^="c-"], [class*=" c-"]'), role = cs.length ? roleOf(cs[0]) : '';
      if (role === 'compartment') { out.push({ g: g, role: role }); return; }
      var other = !ELEMENT[role] && quiet(g, cs);
      if (!ELEMENT[role] && !other) return;
      var main = cs.filter(function (x) { return roleOf(x) === role; }), boxes = main.map(rootBox).filter(Boolean), whole = rootBox(g);
      if (boxes.length > 1) boxes.push(union(boxes));   // a multimer: the click data's box spans its copies
      if (whole) boxes.push(whole);
      out.push({ g: g, role: role, main: main, boxes: boxes, node: null, other: other });
    });
    var cells = {}, CELL = 40, key = function (x, y) { return Math.floor(x / CELL) + ',' + Math.floor(y / CELL); };
    out.forEach(function (e, k) { (e.boxes || []).forEach(function (b) { var c = key(b[0] + b[2] / 2, b[1] + b[3] / 2); (cells[c] = cells[c] || []).push(k); }); });
    var pairs = [];
    (nodes || []).forEach(function (n, i) {
      var b = n && n.box; if (!b || NOT_DATA.test(n['class'] || '')) return;
      var cx = Math.floor((b[0] + b[2] / 2) / CELL), cy = Math.floor((b[1] + b[3] / 2) / CELL), seen = {};
      for (var dx = -1; dx <= 1; dx++) for (var dy = -1; dy <= 1; dy++) (cells[(cx + dx) + ',' + (cy + dy)] || []).forEach(function (k) {
        if (seen[k]) return; seen[k] = 1;
        var d = Math.min.apply(null, out[k].boxes.map(function (x) { return far(x, b); }));
        if (d <= 3 + 0.05 * (b[2] + b[3])) pairs.push([d, i, k]);
      });
    });
    var usedN = {};
    pairs.sort(function (a, b) { return a[0] - b[0]; }).forEach(function (p) { if (usedN[p[1]] || out[p[2]].node != null) return; usedN[p[1]] = 1; out[p[2]].node = p[1]; });
    return out;
  }
  // The faded look by the map window's ground: white bodies on the light themes; on a dark map window (Dark flat, Cast
  // iron) a white body is the loudest thing on the map, so a faded body takes the dark themes' node grey (#34363a, FLAT_RULE
  // in atlas-app.html), its border and label a grey that reads on it, a quiet kind a step lighter; units stay white with
  // their text in the light faded grey, as the dark map keeps them. White is the value 0 (notes/themes.md, Overlays on a
  // dark map window).
  var LIGHT = { body: '#ffffff', quiet: GREY, edge: FADED, label: FADED },
      DARK = { body: '#34363a', quiet: '#45484d', edge: '#7c7f84', label: '#a6a8ab' }, FADED_UNIT = FADED, dark = false;
  function unitText(t, e) {   // a text inside a unit (a small white shape on the node), not the node's name
    var tb = rootBox(t); if (!tb) return false;
    var cx = tb[0] + tb[2] / 2, cy = tb[1] + tb[3] / 2;
    return own(e.g, 'path,rect,ellipse,circle,polygon,polyline').some(function (x) {
      if ((e.main || []).indexOf(x) >= 0 || !filled(x)) return false;
      var b = rootBox(x); return b && cx >= b[0] && cx <= b[0] + b[2] && cy >= b[1] && cy <= b[1] + b[3];
    });
  }
  function paintSvg(svg, els, o) {   // els: elements(svg, nodes), each joined to its node
    var n = 0, defs = svg.querySelector('defs') || svg.insertBefore(document.createElementNS(SVGNS, 'defs'), svg.firstChild);
    els.forEach(function (e) {
      var g = e.g, shapes = own(g, 'path,rect,ellipse,circle,polygon,polyline'), texts = own(g, 'text');
      if (e.role === 'compartment') { shapes.forEach(function (x) { if (filled(x)) set(x, 'fill', 'none'); }); return; }
      var fills = e.node != null ? o.fills[e.node] : null, measured = fills && fills.some(function (f) { return f; });
      if (e.node != null) g.setAttribute('data-ov-node', String(e.node));
      if (!measured) {
        g.setAttribute('data-ov', 'faded');
        var pal = dark ? DARK : LIGHT;   // the dark map window: the body in the dark themes' node grey, never white (notes/themes.md, Overlays on a dark map window)
        shapes.forEach(function (x) {   // a quiet kind with a colour of its own: light grey, so it is still seen
          if (filled(x)) { set(x, 'fill', e.other === 'fill' ? pal.quiet : dark && (e.main || []).indexOf(x) < 0 ? '#ffffff' : pal.body); set(x, 'fill-opacity', '1'); }   // opaque: a multimer's back copies never show through; in the dark its units stay white, as the dark map draws them
          if (stroked(x)) set(x, 'stroke', pal.edge);
        });
        texts.forEach(function (t) { var c = dark && unitText(t, e) ? FADED_UNIT : pal.label; set(t, 'fill', c); own2(t).forEach(function (sp) { set(sp, 'fill', c); }); });
        return;
      }
      g.setAttribute('data-ov', 'on');
      var bodies = e.main;
      shapes.forEach(function (x) { if (bodies.indexOf(x) < 0 && filled(x)) set(x, 'fill', o.units); });
      texts.forEach(function (t) { set(t, 'fill', o.label); own2(t).forEach(function (sp) { set(sp, 'fill', o.label); }); });
      bodies.forEach(function (x, bi) {
        x.setAttribute('data-ov-body', '');
        set(x, 'fill-opacity', '1');   // opaque: nothing behind (a multimer's copies, lines) shows through
        if (fills.length === 1) { set(x, 'fill', fills[0] || o.units); return; }
        var b = x.getBBox(), id = 'ov-clip-' + (n++), cp = document.createElementNS(SVGNS, 'clipPath'), shape = x.cloneNode(false);
        cp.setAttribute('id', id); shape.removeAttribute('data-ov-body'); shape.removeAttribute('class'); cp.appendChild(shape); defs.appendChild(cp);
        var band = document.createElementNS(SVGNS, 'g'); band.setAttribute('clip-path', 'url(#' + id + ')');
        fills.forEach(function (f, i) {
          var r = document.createElementNS(SVGNS, 'rect'), w = b.width / fills.length;
          r.setAttribute('x', b.x + i * w); r.setAttribute('y', b.y); r.setAttribute('width', w); r.setAttribute('height', b.height);
          r.setAttribute('fill', f || o.units); r.setAttribute('stroke', 'none');   // a band with no value white, never empty
          r.setAttribute('data-ov-band', String(i));
          band.appendChild(r);
        });
        if (x.getAttribute('transform')) { cp.firstChild.removeAttribute('transform'); band.setAttribute('transform', x.getAttribute('transform')); }
        set(x, 'fill', 'none');
        var edge = x.cloneNode(false); edge.removeAttribute('data-ov-body'); set(edge, 'fill', 'none');
        x.parentNode.insertBefore(band, x.nextSibling); band.parentNode.insertBefore(edge, band.nextSibling);
      });
    });
  }
  // Lines and processes (book #/viewer/overlays-panel-1, section 2): with an overlay on, every line (its path, heads and
  // label) and every process or gate mark (a g with no name, or a gate's word) grey, a step darker than the faded shapes,
  // so the colours of the data stand alone. Each such g gets data-ov-line grey (the test reads it) and a mark
  // data-ov-proc, its own id.
  var LINE_GREY = '#8C8C8C';
  function greyLines(svg, els) {
    var isEl = new Set(els.map(function (e) { return e.g; }));
    var all = function (g) { return Array.prototype.slice.call(g.querySelectorAll('path,rect,ellipse,circle,polygon,polyline,line')); };
    var greyOne = function (x) {
        var st = x.getAttribute('stroke') || getComputedStyle(x).stroke; if (st && st !== 'none' && !/^(#fff|#ffffff|white|rgb\(255, ?255, ?255\))$/i.test(st)) set(x, 'stroke', LINE_GREY);
        var f = getComputedStyle(x).fill; if (f && f !== 'none' && !/^(#fff|#ffffff|white|rgb\(255, ?255, ?255\))$/i.test(f.replace(/\s/g, '')) && !/^rgba\(.*,\s*0\)$/.test(f)) set(x, 'fill', LINE_GREY);
    };
    var grey = function (g) {
      all(g).forEach(greyOne);
      Array.prototype.forEach.call(g.querySelectorAll('text,tspan'), function (t) { set(t, 'fill', LINE_GREY); });
    };
    Array.prototype.forEach.call(svg.querySelectorAll('g[data-e]'), function (g) { g.setAttribute('data-ov-line', 'grey'); grey(g); });
    // a line's head drawn outside its line's group (pictures drawn before the renderer kept a gate's head in its group):
    // greyed with the lines, as a head always takes its line's colour
    Array.prototype.forEach.call(svg.querySelectorAll('polygon,polyline,line'), function (x) {
      if (x.closest('g[data-n],g[data-e],defs,[data-ov-band]')) return;
      x.setAttribute('data-ov-line', 'grey'); greyOne(x);
    });
    Array.prototype.forEach.call(svg.querySelectorAll('g[data-n]'), function (g) {
      if (isEl.has(g) || g.querySelector('[class*="c-compartment"]') || !all(g).length) return;
      var n = ownName(g); if (n && !GATE.test(n)) return;   // a process or a gate: no name, or a gate's word
      g.setAttribute('data-ov-line', 'grey'); g.setAttribute('data-ov-proc', g.getAttribute('data-n')); grey(g);
    });
  }
  function own2(t) { return Array.prototype.slice.call(t.querySelectorAll('tspan')); }
  // The build's click data leaves out an element with no identifiers (build.py: a CellDesigner species or a GraphML node
  // without annotations), so a map drawn by the site matched nothing that a reader's own copy of it matched (own.js
  // clickOf reads every named molecule from the drawing). Here the picture's named elements that have no node are added
  // after the build's, read as clickOf reads them (its texts of a role, the largest, joined), so the data is matched by
  // name on every element drawn, as MINERVA matches by name. more: the nodes given and those with the picture's added,
  // read by the panel's counts and a clicked element's values
  var more = { base: null, all: null };
  function withPic(nodes) { return nodes && more.base === nodes ? more.all : nodes; }
  function nameOf(g) {
    var size = function (t) { return parseFloat(t.getAttribute('font-size')) || 0; };
    var ts = own(g, 'text').filter(function (t) { var c = t.getAttribute('class') || ''; return /(?:^| )t-/.test(c) && !/(?:^| )t-white\b/.test(c); });
    var big = Math.max.apply(null, ts.map(size).concat(0)), label = '';
    ts.filter(function (t) { return size(t) === big; }).forEach(function (t) { var x = t.textContent.trim(); if (x) label += !label ? x : /-$/.test(label) ? x : ' ' + x; });
    return label;
  }
  var KIND = { protein: 'Macromolecule', hlprotein: 'Macromolecule', metabolite: 'SimpleChemical', gene: 'NucleicAcidFeature', complex: 'Complex' };
  function paint(text, nodes, opts) {   // opts.dark: the picture is shown on a dark map window
    if (!on() || !nodes) return text;
    dark = !!(opts && opts.dark);
    var doc = new DOMParser().parseFromString(text, 'image/svg+xml'), r = doc.documentElement;
    if (!r || r.localName !== 'svg') return text;
    var box = document.createElement('div');
    box.style.cssText = 'position:absolute;left:-100000px;top:0;width:10px;height:10px;overflow:hidden;visibility:hidden';
    document.body.appendChild(box);
    var svg = document.importNode(r, true);
    box.appendChild(svg);
    try {
      var els = elements(svg, nodes), extra = [];
      els.forEach(function (e) {
        if (e.role === 'compartment' || e.node != null) return;
        var label = e.other ? ownName(e.g) : nameOf(e.g), b = rootBox(e.g);   // a quiet kind's name is drawn in the role white
        if (!label || !b) return;
        e.node = nodes.length + extra.length;
        extra.push({ label: label, 'class': KIND[e.role] || '', box: b, props: [] });
      });
      var all = extra.length ? nodes.concat(extra) : nodes, was = more.base === nodes ? more.all.length : -1;
      more = { base: nodes, all: all };
      if (was !== all.length) setTimeout(again, 0);   // the counts read again with the picture's names
      var o = compute(all);
      if (!o) return text;
      paintSvg(svg, els, o);
      greyLines(svg, els);
      return new XMLSerializer().serializeToString(svg);
    }
    catch (e) { S().say = 'The data could not be drawn: ' + e.message; return text; }
    finally { box.remove(); }
  }

  // ---------- a clicked element's values ----------
  function values(nodes, node) {
    nodes = withPic(nodes);
    var o = compute(nodes), i = nodes ? nodes.indexOf(node) : -1;
    if (!o || i < 0) return [];
    return o.sets.map(function (x, b) {
      var t = x.file.table;
      var row = x.match.byGlyph[i], v = row == null ? null : t.sets[x.index].values[row];
      return { title: x.title, text: row == null ? 'not in the data' : v == null ? 'no value' : short(v), colour: row == null ? null : (o.fills[i] || [])[b] };
    });
  }
  function short(v) { return String(Number(Number(v).toPrecision(3))); }

  // ---------- the panel ----------
  // a file added beside those already there; its first dataset ticked while fewer than eight are
  function add(input, name, from, into) {   // a new file starts on this map (its scope map, set on this map and folder); into: a group's id
    var k = key, at = { map: here.map, folder: here.folder };
    return T.read(input, name).then(function (r) {
      var s = S(k);
      if (!r.ok) { s.say = r.message; again(); return; }
      var f = { id: store.next++, name: from, src: input, table: r.table, names: null, open: {}, methods: {}, scope: 'map', home: at };
      s.say = ''; store.files.push(f); s.adding = false; s.into = null;
      var sets = r.table.sets.map(function (d, i) { return [f.id, i]; }), g = groupById(into);
      if (g) { g.sets = g.sets.concat(sets); store.shut = store.shut.filter(function (id) { return id !== g.id; }); }
      else if (sets.length > 1) { g = { id: store.next++, name: from, scope: 'map', home: at, sets: sets }; store.groups.push(g); }   // several columns: split, a group named by the file
      lit(s, g ? g.id : f.id);
      if (r.table.sets.length && s.ticked.length < 8) store.ticked.push([f.id, 0]);
      ver++; save(); if (k === key) redraw();
    }, function (e) { S(k).say = 'Not read: ' + e.message; again(); });
  }
  function remove(f) {
    var s = S();
    s.files = s.files.filter(function (x) { return x !== f; });
    s.ticked = s.ticked.filter(function (t) { return t[0] !== f.id; });
    s.opens = s.opens.filter(function (t) { return t[0] !== f.id; });
    leave(f.id, null);
    if (!s.files.length && !store.groups.some(groupSeen)) s.adding = null;   // no data left: the area open again
    ver++; save(); redraw();
  }
  function dropSet(f, i) {   // one dataset of a file let go (its column kept unread in the file); the last one takes the file
    if (live(f).length <= 1) return remove(f);
    var s = S();
    f.gone = (f.gone || []).concat([i]); leave(f.id, i);
    s.ticked = s.ticked.filter(function (t) { return !(t[0] === f.id && t[1] === i); });
    s.opens = s.opens.filter(function (t) { return !(t[0] === f.id && t[1] === i); });
    ver++; save(); redraw();
  }
  // groups: found, seen here, their datasets here, a dataset taken out of its group (a group emptied so dropped)
  function groupById(id) { return id == null ? null : store.groups.filter(function (g) { return g.id === id; })[0] || null; }
  function groupOf(fid, i) { return store.groups.filter(function (g) { return g.sets.some(function (t) { return t[0] === fid && t[1] === i; }); })[0] || null; }
  function members(g) {
    return g.sets.map(function (t) { var f = fileOf(store, t[0]); return f && f.table && covers(f) && live(f).indexOf(t[1]) >= 0 ? [f, t[1]] : null; }).filter(Boolean);
  }
  function groupSeen(g) { return g.sets.length ? members(g).length > 0 : covers(g); }
  function leave(fid, i) {
    store.groups = store.groups.filter(function (g) {
      var n = g.sets.length;
      g.sets = g.sets.filter(function (t) { return !(t[0] === fid && (i == null || t[1] === i)); });
      if (n && !g.sets.length) { store.shut = store.shut.filter(function (id) { return id !== g.id; }); return false; }
      return true;
    });
  }
  function moveTo(f, i, g) {   // a dataset into group g (a new one when g is a name), or out of its group (g null)
    var was = groupOf(f.id, i), n = normOf(f, i);
    f.norms = f.norms || {}; delete f.norms[i];   // moved in, it follows the group; moved out, it keeps its setting translated
    if (!g && was && n === 'none') f.norms[i] = 'none';   // (a shared scale becomes separately: it is a group's)
    leave(f.id, i);
    if (typeof g === 'string') { g = { id: store.next++, name: g, scope: f.scope, home: f.home, sets: [] }; store.groups.push(g); }
    if (g) { g.sets.push([f.id, i]); store.shut = store.shut.filter(function (id) { return id !== g.id; }); lit(S(), g.id); }
    ver++; save(); redraw();
  }
  function live(f) { var g = f.gone || []; return f.table.sets.map(function (d, i) { return i; }).filter(function (i) { return g.indexOf(i) < 0; }); }
  function fileTitle(f) { return f.label || f.name; }
  // the file or one dataset as a file: the file as it came (pasted cells as a TSV), a dataset as a CSV of its names and values
  function download(f, i) {
    var blob, name;
    if (i == null) {
      if (typeof f.src === 'string') { blob = new Blob([f.src], { type: 'text/tab-separated-values' }); name = fileTitle(f).replace(/\.(tsv|txt|csv)$/i, '') + '.tsv'; }
      else { blob = new Blob([f.src]); name = fileTitle(f); }
    } else {
      var q = function (v) { v = v == null ? '' : String(v); return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; };
      var t = f.table, vals = t.sets[i].values, out = [q('name') + ',' + q(shown(f, i))];
      t.rows.forEach(function (r, k) { out.push(q(r.name) + ',' + q(vals[k])); });
      blob = new Blob([out.join('\n') + '\n'], { type: 'text/csv' }); name = shown(f, i).replace(/[\\/:*?"<>|]/g, '-').replace(/\.(csv|tsv|txt|xlsx)$/i, '') + '.csv';
    }
    var a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name;
    document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 4000);
  }
  // the names, each dataset's values and beside each its normalised value: the number the map's colour stands for, from -1
  // to 1, by its normalisation and the Scale (with No normalisation: as given, the values as given, held at ±1); empty
  // where a row has no value. A # line above says how, as the method line; the
  // reader skips # lines, so the file opens again, each column a dataset of its own
  function normalisedOf(f, i) {
    var o = env ? compute(withPic(env.nodes())) : null, x = o && o.sets.filter(function (y) { return y && y.file === f && y.index === i; })[0];
    if (!x && env) x = matchOf(withPic(env.nodes()), f, i);
    if (!x) return null;
    var sc = x.scale, st = sc.stats, L = C.limit(sc.spread, st), t = f.table;
    var v = t.sets[i].values;
    var r = function (n) { return Math.round(n * 1e6) / 1e6; };
    return { method: x.legend && x.legend.method, values: v.map(function (a) {
      if (a == null || !(L > 0)) return '';
      var m = sc.spread === 'log' || sc.spread === 'log as given' ? Math.log10(1 + Math.abs(a)) / L : Math.abs(a) / L;
      return r((a < 0 ? -1 : 1) * Math.min(1, m));
    }) };
  }
  function downloadDrawn(pairs) {   // [[file, set], ...]: the names (of every file, in their first order) and each dataset's values with its normalised ones
    var q = function (v) { v = v == null ? '' : String(v); return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; };
    var cols = pairs.map(function (p) { return { f: p[0], i: p[1], d: normalisedOf(p[0], p[1]) }; }).filter(function (c) { return c.d; });
    if (!cols.length) return;
    var said = {}, out = [], names = [], at = {};
    var line = function (w) { return '"# ' + w.replace(/"/g, '""') + '"'; };   // quoted, so a spreadsheet keeps the line in its first cell
    cols.forEach(function (c) { if (c.d.method && !said[c.d.method]) { said[c.d.method] = 1; out.push(line(c.d.method)); } });
    out.push(line('normalised: the value as coloured on the map, from -1 to 1; empty where the row has no value'));
    cols.forEach(function (c) { c.by = {}; c.f.table.rows.forEach(function (r, k) { if (!(r.name in c.by)) c.by[r.name] = k; if (!(r.name in at)) { at[r.name] = 1; names.push(r.name); } }); });
    var head = [q('name')]; cols.forEach(function (c) { head.push(q(shown(c.f, c.i)), q(shown(c.f, c.i) + ' normalised')); }); out.push(head.join(','));
    names.forEach(function (n) { var l = [q(n)]; cols.forEach(function (c) { var k = c.by[n]; l.push(k == null ? '' : q(c.f.table.sets[c.i].values[k]), k == null ? '' : q(c.d.values[k])); }); out.push(l.join(',')); });
    var g = pairs.length > 1 ? groupOf(pairs[0][0].id, pairs[0][1]) : null;
    var base = (pairs.length === 1 ? shown(pairs[0][0], pairs[0][1]) : g ? g.name : fileTitle(pairs[0][0])).replace(/[\\/:*?"<>|]/g, '-').replace(/\.(csv|tsv|txt|xlsx)$/i, '');
    var blob = new Blob([out.join('\n') + '\n'], { type: 'text/csv' }), a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = base + ' normalised values.csv';
    document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 4000);
  }
  // a name renamed where it stands: Enter or a click away keeps it, Esc puts the old one back; empty keeps the old one
  function rename(span, was, done) {
    span.contentEditable = 'true'; span.spellcheck = false; span.classList.add('m2-ov-renaming');
    var lab = span.closest('label'); if (lab) lab.addEventListener('click', stop, true);
    function stop(ev) { if (span.isContentEditable) ev.preventDefault(); }
    var end = function (keep) {
      if (!span.isContentEditable) return;
      var v = span.textContent.replace(/\s+/g, ' ').trim();
      span.contentEditable = 'false'; span.classList.remove('m2-ov-renaming');
      done(keep && v && v !== was ? v : null);
    };
    span.addEventListener('keydown', function (ev) {
      if (ev.key === 'Enter') { ev.preventDefault(); end(true); } else if (ev.key === 'Escape') { ev.preventDefault(); ev.stopPropagation(); span.textContent = was; end(false); }
    });
    span.addEventListener('blur', function () { end(true); });
    span.focus();
    var r = document.createRange(); r.selectNodeContents(span); var sel = getSelection(); sel.removeAllRanges(); sel.addRange(r);
  }
  // the menu of a dataset: Rename, Download source file (its file, or its names and column when the file was split),
  // Download with normalised values, Move to group, Remove; the list's own menu (atlas-app.html listMenu), opened by the
  // row's ⋯ or a right-click on the row
  function menuOf(f, i, nameSpan) {
    var g = groupOf(f.id, i), others = store.groups.filter(function (x) { return x !== g && groupSeen(x); });
    var into = others.map(function (x) { return [x.name, function () { moveTo(f, i, x); }]; });
    if (into.length) into.push(null);
    into.push(['New group', function () { moveTo(f, i, 'Group ' + (store.groups.length + 1)); }]);
    var out = [
      ['Rename dataset', function () { rename(nameSpan, nameSpan.textContent, function (v) {
        if (v == null) return again();
        f.titles = f.titles || {}; f.titles[i] = v;
        ver++; save(); redraw();
      }); }],
      ['Download source file', function () { download(f, live(f).length > 1 ? i : null); }],   // the file as it came (MINERVA's word); a split file's column as its own file
      ['Download with normalised values', function () { downloadDrawn([[f, i]]); }]
    ];
    if (!g) out.push(['Normalise', null, false, null, normItems(['separate', 'none'], normOf(f, i), function (k) { setSetNorm(f, i, k); }, scopeOf(f, i))]);
    out.push(['Move to group', null, false, null, into]);
    if (g) out.push(['Take out of group', function () { moveTo(f, i, null); }]);
    out.push(null, ['Remove dataset', function () { dropSet(f, i); }]);
    return out;
  }
  // the menu of a group: Rename group, Add dataset (the area to add a file, into this group), the downloads of its
  // datasets, Ungroup (its datasets kept, out of it), Remove group (with its datasets)
  function groupMenu(g, nameSpan) {
    var ms = members(g), one = ms.length && ms.every(function (m) { return m[0] === ms[0][0]; }) && live(ms[0][0]).length === ms.length;
    return [
      ['Rename group', function () { rename(nameSpan, nameSpan.textContent, function (v) { if (v != null) { g.name = v; save(); } again(); }); }],
      ['Add dataset', function () { var s = S(); s.adding = true; s.into = g.id; again(); }],
      ['Download source file', one ? function () { download(ms[0][0], null); } : null, !one, null, null, one ? '' : 'Its datasets come from several files: download each from its own menu'],
      ['Download with normalised values', ms.length ? function () { downloadDrawn(ms); } : null, !ms.length],
      ['Normalise', null, false, null, normItems(['separate', 'shared', 'none'], groupNorm(g), function (k) { setGroupNorm(g, k); }, groupScope(g))],
      null,
      ['Ungroup', function () { if (g.norm === 'none') g.sets.forEach(function (t) { var f = fileOf(store, t[0]); if (f) { f.norms = f.norms || {}; f.norms[t[1]] = 'none'; } }); store.groups = store.groups.filter(function (x) { return x !== g; }); store.shut = store.shut.filter(function (id) { return id !== g.id; }); ver++; save(); redraw(); }],
      ['Remove group', function () {
        var ps = g.sets.slice();
        store.groups = store.groups.filter(function (x) { return x !== g; }); store.shut = store.shut.filter(function (id) { return id !== g.id; });
        batch++; try { ps.forEach(function (t) { var f = fileOf(store, t[0]); if (f && f.table) dropSet(f, t[1]); }); } finally { batch--; }
        ver++; save(); redraw();
      }]
    ];
  }
  function openMenu(x, y, items, lid, top, pick) {   // top: the row, its ⋯ kept in sight while the menu is open; pick: a drop-down's list
    if (!window.m2ListMenu) return;
    var before = document.querySelectorAll('.m2-cx').length;
    window.m2ListMenu(x, y, items(), lid, pick);
    var box = document.querySelectorAll('.m2-cx')[before];
    if (!box || !top) return;
    top.classList.add('m2-ov-menuopen');
    var watch = new MutationObserver(function () { if (!box.isConnected) { watch.disconnect(); top.classList.remove('m2-ov-menuopen'); } });
    watch.observe(box.parentNode, { childList: true });
  }
  // the normalisation's choices as a menu's items, the one in force marked, each with its tooltip; and its setters
  function normItems(keys, now, set, sc) {
    var out = beyond(sc);
    return keys.filter(function (k) { return !(k === 'none' && out && HIDE_BEYOND); }).map(function (k) {
      var off = k === 'none' && out, it = [NORM[k], function () { set(k); }, off, null, null, off ? BEYOND_TIP : sentence(k, sc, true)];
      it.on = k === now; it.tip = it[5]; if (k === 'separate') it.note = DEFAULT_NOTE;
      return it;
    });
  }
  function groupNorm(g) { var k = NORM[g.norm] ? g.norm : 'separate'; return k === 'none' && beyond(groupScope(g)) ? 'separate' : k; }
  function setGroupNorm(g, k) { if (groupNorm(g) === k) return; if (k === 'separate') delete g.norm; else g.norm = k; ver++; save(); redraw(); }
  function setSetNorm(f, i, k) { if (normOf(f, i) === k) return; f.norms = f.norms || {}; if (k === 'none') f.norms[i] = k; else delete f.norms[i]; ver++; save(); redraw(); }
  // the grey line under a group's or a lone dataset's name: the choice in force, a frameless menu (quiet text and a small
  // arrow) that opens the choices under it
  var CHEV_NORM = '<svg viewBox="0 0 12 12" width="10" height="10" aria-hidden="true"><path d="M2.5 4.5l3.5 3.5 3.5-3.5" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  function normRow(keys, now, set, label, sc) {
    var row = el('div', 'm2-ov-normrow'), b = el('button', 'm2-ui-quiet m2-ov-norm');
    b.type = 'button'; b.appendChild(document.createTextNode(NORM[now])); b.insertAdjacentHTML('beforeend', CHEV_NORM);
    b.title = sentence(now, sc, true); b.setAttribute('aria-haspopup', 'menu'); b.setAttribute('aria-label', NORM[now] + ': ' + label);
    b.addEventListener('click', function (ev) { ev.stopPropagation(); var r = b.getBoundingClientRect(); openMenu(Math.round(r.left), Math.round(r.bottom + 2), function () { return normItems(keys, now, set, sc); }, 'overlay-normalise', null, true); });
    row.appendChild(b);
    return row;
  }
  // a drop-down of the panel (Scale, Shown on, Names column) opens the same dark list as the grey Normalise line, never the
  // browser's own (whose colours follow the computer's appearance): the select keeps its look when closed and its value,
  // set and announced by change as before; a click, a touch, Space, Enter or the arrow keys open the list
  function pickSelect(sel, lid) {
    var open = function () {
      if (sel.disabled) return;
      var r = sel.getBoundingClientRect();
      openMenu(Math.round(r.left), Math.round(r.bottom + 2), function () {
        return Array.prototype.map.call(sel.options, function (o) {
          var it = [o.textContent, function () { if (sel.value !== o.value) { sel.value = o.value; sel.dispatchEvent(new Event('change', { bubbles: true })); } }, o.disabled, null, null, o.title || ''];
          it.on = o.selected; if (o.title) it.tip = o.title; return it;
        });
      }, lid, null, true);
    };
    ['mousedown', 'touchstart'].forEach(function (n) { sel.addEventListener(n, function (ev) { ev.preventDefault(); sel.focus(); open(); }, { passive: false }); });
    sel.addEventListener('keydown', function (ev) {
      if (ev.key === ' ' || ev.key === 'Enter' || ev.key === 'ArrowDown' || ev.key === 'ArrowUp') { ev.preventDefault(); open(); }
    });
    return sel;
  }
  var DOTS = '<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><circle cx="6" cy="12" r="1.6" fill="currentColor"/><circle cx="12" cy="12" r="1.6" fill="currentColor"/><circle cx="18" cy="12" r="1.6" fill="currentColor"/></svg>';
  function dotsFor(top, items, lid, nameSpan, label) {   // the row's ⋯ at its right end, and a right-click anywhere on the row: the same menu
    var b = el('button', 'm2-ui-sign m2-ov-dots');
    b.type = 'button'; b.innerHTML = DOTS; b.title = 'More'; b.setAttribute('aria-label', 'More for ' + label); b.setAttribute('aria-haspopup', 'menu');
    b.addEventListener('click', function (ev) { ev.stopPropagation(); var r = b.getBoundingClientRect(); openMenu(Math.round(r.left), Math.round(r.bottom + 2), items, lid, top); });
    top.addEventListener('contextmenu', function (ev) { if (nameSpan.isContentEditable) return; ev.preventDefault(); ev.stopPropagation(); openMenu(ev.clientX, ev.clientY, items, lid, top); });
    top.appendChild(b);
  }
  function lit(s, id) { s.lit = id; setTimeout(function () { if (s.lit === id) { s.lit = null; again(); } }, 1600); }
  document.addEventListener('keydown', function (ev) {   // Esc closes the area to add data
    if (ev.key !== 'Escape' || !env || !document.querySelector('#m2-info .m2-ov-drop')) return;
    var s = S(); s.adding = false; s.into = null; again();
  });
  document.addEventListener('keydown', function (ev) {   // Esc closes the legend's window
    if (ev.key !== 'Escape' || !keyOpen || !document.querySelector('#m2-info .m2-ov-keywin')) return;
    keyOpen = false; again();
  });
  function addFile(f, into) { if (f) f.arrayBuffer().then(function (b) { return add(new Uint8Array(b), f.name, f.name, into); }); }
  function redraw() { memo = { nodes: null, key: '', o: null }; if (env) { env.redraw(); env.again(); } }
  function again() { if (env) env.again(); }
  var keyOpen = false;
  var PLUS = '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M12 5v14M5 12h14" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>';
  var INFO = '<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M12 11v6" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><circle cx="12" cy="7.6" r="1.15" fill="currentColor"/></svg>';
  // open and closed: the thin grey chevrons of the list's folders (atlas-app .m2-gx), never a filled black triangle
  var CHEV_OPEN = '<svg viewBox="0 0 12 12" width="10" height="10" aria-hidden="true"><path d="M2 4l4 4 4-4" fill="none" stroke="var(--m2-cross)" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  var CHEV_SHUT = '<svg viewBox="0 0 12 12" width="10" height="10" aria-hidden="true"><path d="M4 2l4 4-4 4" fill="none" stroke="var(--m2-cross)" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  var UP = '<svg viewBox="0 0 24 24" width="28" height="28" aria-hidden="true"><path d="M12 16V4M6.5 9.5 12 4l5.5 5.5M4 20h16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  var MENU = { 'as given': 'As given (\u22121 to 1)', 'linear to max': 'Linear, the normalised values as they are',
    'linear to p95': 'Fit to the 95th percentile', 'signed log': 'Signed log', 'equal shares': 'Equal shares', 'log': 'Log, sign(x) log10(1 + |x|) of the normalised values' };
  var SCALE = C.METHODS, SHORT = { 'linear to max': 'Linear', 'log': 'Log' };
  function panel(box, e) {
    env = e;
    var nodes = withPic(e.nodes()), s = S();
    if (e.editing()) box.appendChild(el('p', 'm2-ov-note', 'Shown in view mode.'));
    var file = el('input');
    file.type = 'file'; file.accept = '.xlsx,.csv,.tsv,.txt'; file.className = 'm2-ov-file'; file.hidden = true;
    file.addEventListener('change', function () { addFile(file.files[0], s.into); file.value = ''; });
    box.appendChild(file);
    box.addEventListener('dragover', function (ev) { ev.preventDefault(); box.classList.add('m2-ov-over'); });
    box.addEventListener('dragleave', function (ev) { if (!box.contains(ev.relatedTarget)) box.classList.remove('m2-ov-over'); });
    box.addEventListener('drop', function (ev) {
      ev.preventDefault(); box.classList.remove('m2-ov-over');
      var dt = ev.dataTransfer, d = dt && dt.getData('application/x-m2-ov');
      if (d) { d = d.split(':').map(Number); var f = fileOf(store, d[0]); if (f && groupOf(d[0], d[1]) && !ev.target.closest('.m2-ov-group')) moveTo(f, d[1], null); return; }   // a dataset dragged out of its group
      addFile(dt && dt.files[0], s.adding ? s.into : null);
    });
    box.addEventListener('paste', function (ev) {
      var t = ev.clipboardData && ev.clipboardData.getData('text/plain');
      if (!t || !t.trim()) return;
      ev.preventDefault(); add(t, null, 'pasted cells', s.adding ? s.into : null);
    });
    if (s.say) box.appendChild(el('p', 'm2-ov-say', s.say));
    if (s.loading) { box.appendChild(el('p', 'm2-ov-note', 'Reading the data kept for this map\u2026')); return; }
    var open = s.adding == null ? !s.files.length : s.adding;
    var head = el('div', 'm2-ov-head'), plus = el('button', 'm2-ui-sign m2-ov-add');
    plus.innerHTML = PLUS;   // a drawn plus, as large as the (i): a typed + came out a third of its size
    plus.type = 'button'; plus.title = 'Add dataset or group'; plus.setAttribute('aria-label', 'Add dataset or group'); plus.setAttribute('aria-expanded', String(open));
    plus.setAttribute('aria-haspopup', 'menu');
    if (open) plus.classList.add('m2-on');   // open: the grey sign on the pressed square, as the Edit window's tools
    plus.addEventListener('click', function (ev) {   // MINERVA's two: Add dataset (the area to add a file) and Add group; the area open, the + closes it
      ev.stopPropagation();
      if (open) { s.adding = false; s.into = null; return again(); }
      var r = plus.getBoundingClientRect();
      openMenu(Math.round(r.left), Math.round(r.bottom + 2), function () { return [
        ['Add dataset', function () { s.adding = true; s.into = null; again(); }],
        ['Add group', function () { addGroup(); }]
      ]; }, 'overlay-add', null);
    });
    var signs = el('span', 'm2-ov-signs'), ki = null;
    if (s.files.length) {   // the legend behind its (i), closed until opened
      ki = el('button', 'm2-ui-sign m2-ov-key' + (keyOpen ? ' m2-on' : ''));
      ki.type = 'button'; ki.innerHTML = INFO; ki.title = keyOpen ? 'Close the legend' : 'Legend'; ki.setAttribute('aria-label', 'Legend'); ki.setAttribute('aria-expanded', String(keyOpen));
      ki.addEventListener('click', function () { keyOpen = !keyOpen; again(); });
    }
    signs.appendChild(plus);
    head.appendChild(signs);
    // the (i) right after the word Overlays, the + at the title row's end, before its x (no heading Datasets: Overlays
    // says it); a box not yet in the panel keeps them on a row of its own
    var top = box.parentNode && box.parentNode.querySelector('.m2-info-head'), h = top && top.querySelector('h3');
    if (top) {
      Array.prototype.forEach.call(top.querySelectorAll('.m2-ov-head, .m2-ov-key'), function (o) { o.remove(); });
      if (ki) { if (h) h.insertAdjacentElement('afterend', ki); else signs.insertBefore(ki, plus); }
      head.classList.add('m2-ov-intitle'); top.insertBefore(head, top.querySelector('.m2-info-close'));
    } else { if (ki) signs.insertBefore(ki, plus); box.appendChild(head); }
    box.classList.add('m2-ov-box');
    if (open) box.appendChild(dropArea(s, file));
    var o0 = compute(nodes), full = s.ticked.length >= 8;
    if (s.files.length) scaleMenu(box, s);   // on top, above the list, its label and menu on one row
    var list = el('div', 'm2-ov-list');
    var done = {};   // each group where its first dataset stands, the empty ones last
    s.files.forEach(function (f) {
      if (!f.table) { list.appendChild(unread(f)); return; }
      live(f).forEach(function (i) {
        var g = groupOf(f.id, i);
        if (!g) return list.appendChild(line(nodes, s, f, i, o0, full));
        if (!done[g.id]) { done[g.id] = 1; list.appendChild(group(nodes, s, g, o0, full)); }
      });
    });
    store.groups.forEach(function (g) { if (!done[g.id] && groupSeen(g)) list.appendChild(group(nodes, s, g, o0, full)); });
    box.appendChild(list);
    if (s.files.length) box.appendChild(el('p', 'm2-ov-foot', FADED_SAYS));   // always at the panel's foot
    if (s.files.length && keyOpen) keyWin(box, o0);
  }
  function addGroup() {   // a new group, empty, named where it stands
    var s = S(), g = { id: store.next++, name: 'Group ' + (store.groups.length + 1), scope: 'map', home: { map: here.map, folder: here.folder }, sets: [] };
    store.groups.push(g); s.adding = false; s.into = null; ver++; save(); again();
    var t = document.querySelector('#m2-info .m2-ov-group[data-group="' + g.name.replace(/"/g, '\\"') + '"] .m2-ov-ghead .m2-ov-title');
    if (t) rename(t, g.name, function (v) { if (v != null) { g.name = v; save(); } again(); });
  }
  function dropArea(s, file) {   // the area to add a file: the upload arrow (a plain sign, the whole area is the picker), one line, the formats, pasting
    var drop = el('div', 'm2-ov-drop'), x = el('button', 'm2-ui-close m2-ov-drop-x'), pick = el('span', 'm2-ov-pick');
    x.type = 'button'; x.innerHTML = '<svg viewBox="0 0 14 14" aria-hidden="true"><path d="M2 2l10 10M12 2L2 12"/></svg>'; x.title = 'Close'; x.setAttribute('aria-label', 'Close');
    x.addEventListener('click', function (ev) { ev.stopPropagation(); s.adding = false; s.into = null; again(); });
    pick.innerHTML = UP; pick.setAttribute('aria-hidden', 'true');
    drop.appendChild(x); drop.appendChild(pick);
    drop.appendChild(el('span', 'm2-ov-drop-main', 'Drop a file or click to choose'));
    drop.appendChild(el('span', 'm2-ov-drop-sub', 'Excel, CSV or TSV'));
    var g = groupById(s.into);
    if (g) drop.appendChild(el('span', 'm2-ov-drop-sub', 'Into the group ' + g.name));
    // pasting is quiet: Cmd+V, or the browser's own Paste on a right-click, the area taking text it never shows
    drop.contentEditable = 'true'; drop.spellcheck = false;
    [x, pick].forEach(function (c) { c.contentEditable = 'false'; });
    drop.addEventListener('beforeinput', function (ev) { ev.preventDefault(); });   // the paste event reads the cells; nothing is ever typed in
    drop.addEventListener('keydown', function (ev) {
      if (ev.key === 'Enter' && ev.target === drop) { ev.preventDefault(); file.click(); return; }   // the keyboard's way to the picker
      if (!(ev.metaKey || ev.ctrlKey) && ev.key.length === 1) ev.preventDefault();
    });
    drop.addEventListener('click', function () { file.click(); });
    return drop;
  }
  // a group (MINERVA's Add group beside Add overlay, the overlays under their group; book overlays-groups-1): named, its
  // datasets under it; its chevron opens and closes it (kept as the ticks are), its tick ticks every dataset (up to the
  // eight) or unticks them all; a dataset dragged onto it, or a file dropped on it, goes into it
  function group(nodes, s, g, o0, full) {
    var ms = members(g), n = ms.length, on = ms.filter(function (m) { return isTicked(s, m[0], m[1]); }).length;
    var shut = store.shut.indexOf(g.id) >= 0, box = el('div', 'm2-ov-group'), top = el('div', 'm2-ov-line m2-ov-ghead');
    var chev = el('button', 'm2-ui-sign m2-ov-more m2-ov-gmore'), lab = el('label'), nm = el('span', 'm2-ov-name m2-ov-gname');
    var one = n && ms.every(function (m) { return m[0] === ms[0][0]; });
    if (one) box.setAttribute('data-file', ms[0][0].name);
    box.setAttribute('data-group', g.name); box.setAttribute('data-sets', String(n));
    if (s.lit === g.id) box.classList.add('m2-ov-lit');
    chev.innerHTML = shut ? CHEV_SHUT : CHEV_OPEN; chev.type = 'button'; chev.setAttribute('aria-expanded', String(!shut));
    chev.title = shut ? 'Show its datasets' : 'Hide its datasets'; chev.setAttribute('aria-label', (shut ? 'Show the datasets of ' : 'Hide the datasets of ') + g.name);
    chev.addEventListener('click', function () {
      store.shut = store.shut.filter(function (id) { return id !== g.id; });
      if (!shut) store.shut.push(g.id);
      save(); again();
    });
    var tick = el('input'); tick.type = 'checkbox'; tick.className = 'm2-ov-gtick'; tick.checked = n > 0 && on === n; tick.indeterminate = on > 0 && on < n;
    tick.setAttribute('aria-label', 'Tick every dataset of ' + g.name);
    if (!n) tick.disabled = true;
    else if (!on && full) { tick.disabled = true; box.classList.add('m2-ov-off'); top.title = 'Eight at most: untick one'; }
    tick.addEventListener('change', function () {
      if (on === n) s.ticked = s.ticked.filter(function (y) { return !ms.some(function (m) { return m[0].id === y[0] && m[1] === y[1]; }); });   // all ticked: untick them all
      else ms.forEach(function (m) { if (!isTicked(s, m[0], m[1]) && s.ticked.length < 8) store.ticked.push([m[0].id, m[1]]); });   // else the rest, in their order, up to eight
      save(); redraw();
    });
    var ttl = el('span', 'm2-ov-title', g.name); nm.appendChild(ttl); nm.title = g.name;
    lab.appendChild(tick); lab.appendChild(nm);
    top.appendChild(lab);
    top.appendChild(chev);   // right after the name, as a folder's chevron in the list of maps
    var c = el('span', 'm2-ov-n', n === 1 ? '1 dataset' : n + ' datasets'); c.title = on + ' of its ' + n + ' datasets ticked'; top.appendChild(c);
    dotsFor(top, function () { return groupMenu(g, ttl); }, 'overlay-group', ttl, g.name);
    box.appendChild(top);
    box.appendChild(normRow(['separate', 'shared', 'none'], groupNorm(g), function (k) { setGroupNorm(g, k); }, g.name, groupScope(g)));
    if (!shut) {
      var body = el('div', 'm2-ov-gbody');
      ms.forEach(function (m) { body.appendChild(line(nodes, s, m[0], m[1], o0, full, true)); });
      if (!n) body.appendChild(el('p', 'm2-ov-gempty', 'Drop a file here, or drag a dataset onto the group.'));
      box.appendChild(body);
    }
    box.addEventListener('dragover', function (ev) { ev.preventDefault(); ev.stopPropagation(); box.classList.add('m2-ov-into'); });
    box.addEventListener('dragleave', function (ev) { if (!box.contains(ev.relatedTarget)) box.classList.remove('m2-ov-into'); });
    box.addEventListener('drop', function (ev) {
      ev.preventDefault(); ev.stopPropagation(); box.classList.remove('m2-ov-into');
      var dt = ev.dataTransfer, d = dt && dt.getData('application/x-m2-ov');
      if (d) { d = d.split(':').map(Number); var f = fileOf(store, d[0]); if (f && groupOf(d[0], d[1]) !== g) moveTo(f, d[1], g); return; }
      if (dt && dt.files[0]) addFile(dt.files[0], g.id);
    });
    return box;
  }
  function isTicked(s, f, i) { return s.ticked.some(function (t) { return t[0] === f.id && t[1] === i; }); }
  function shown(f, i) { if (f.titles && f.titles[i]) return f.titles[i]; var t = f.table.sets[i].title; return /^\s*values?\s*$/i.test(t || '') || !t ? fileTitle(f) : t; }
  function drawnOf(o, f, i) { return o ? o.sets.filter(function (x) { return x.file === f && x.index === i; })[0] || null : null; }
  // the method in words with its limit, as the menu Scale names it
  function methodWords(m, lg) {
    if (!lg) return m === 'automatic' ? 'fitted' : MENU[m].toLowerCase();
    var L = lg.ends[1], sp = lg.spread;
    var w = sp === 'as given' ? 'as given, \u22121 to 1' : sp === 'linear to p95' ? 'fitted to ' + L + ' (95th percentile)'
      : sp === 'signed log' ? 'signed log to ' + L : sp === 'log' ? 'log scale to ' + L : sp === 'equal shares' ? 'equal shares' : 'fitted to ' + L;
    return w.replace(/(^|[^0-9])-(?=\d)/g, '$1\u2212');
  }
  function line(nodes, s, f, i, o0, full, inGroup) {   // one dataset: tick, name, its method, the count on this map, ▸; its details
    var t = f.table, ds = t.sets[i], ticked = isTicked(s, f, i), m = methodOf();
    var dx = drawnOf(o0, f, i), mo = dx ? { x: dx, fills: o0.fills, b: o0.sets.indexOf(dx) } : nodes ? matchOf(nodes, f, i, true) : null;
    var x = mo && mo.x, lg = x ? x.legend : null;
    var row = el('div', 'm2-ov-set'), top = el('div', 'm2-ov-line'), lab = el('label'), tick = el('input'), nm = el('span', 'm2-ov-name');
    row.setAttribute('data-file', f.name); row.setAttribute('data-set', String(i));
    if (s.lit === f.id && !inGroup) row.classList.add('m2-ov-lit');
    row.draggable = true;   // dragged onto a group: moved into it
    row.addEventListener('dragstart', function (ev) { if (ev.target !== row) return; ev.dataTransfer.setData('application/x-m2-ov', f.id + ':' + i); ev.dataTransfer.effectAllowed = 'move'; });
    tick.type = 'checkbox'; tick.checked = ticked; tick.setAttribute('data-set', String(i)); tick.setAttribute('data-file', f.name);
    if (!ticked && full) { tick.disabled = true; row.classList.add('m2-ov-off'); row.title = 'Eight at most: untick one'; }
    tick.addEventListener('change', function () {
      if (tick.checked) { if (s.ticked.length < 8) store.ticked.push([f.id, i]); } else s.ticked = s.ticked.filter(function (y) { return !(y[0] === f.id && y[1] === i); });
      save(); redraw();
    });
    var ttl = el('span', 'm2-ov-title', shown(f, i)); nm.appendChild(ttl);
    nm.title = f.name + (shown(f, i) === f.name ? '' : ': ' + ds.title);
    lab.appendChild(tick); lab.appendChild(nm);
    top.appendChild(lab);
    if (x) { var n = el('span', 'm2-ov-n m2-ov-parked', x.match.matched + ' of ' + t.rows.length); n.title = 'Rows found on this map'; top.appendChild(n); }   // the rows found, kept in the page but not shown (parked): no use for it on the row yet
    var isOpen = s.opens.some(function (t) { return t[0] === f.id && t[1] === i; }), more = el('button', 'm2-ui-sign m2-ov-more');
    more.innerHTML = isOpen ? CHEV_OPEN : CHEV_SHUT;
    more.type = 'button'; more.setAttribute('aria-expanded', String(isOpen)); more.title = isOpen ? 'Close the details' : 'Details';
    more.setAttribute('aria-label', (isOpen ? 'Close the details of ' : 'Details of ') + shown(f, i));
    more.addEventListener('click', function () {   // each card opens and closes on its own; the open ones kept as the ticks are
      s.opens = s.opens.filter(function (t) { return !(t[0] === f.id && t[1] === i); });
      if (!isOpen) store.opens.push([f.id, i]);
      save(); again();
    });
    top.appendChild(more);
    dotsFor(top, function () { return menuOf(f, i, ttl); }, 'overlay-dataset', ttl, shown(f, i));
    row.appendChild(top);
    if (!inGroup) row.appendChild(normRow(['separate', 'none'], normOf(f, i), function (k) { setSetNorm(f, i, k); }, shown(f, i), scopeOf(f, i)));
    if (isOpen) row.appendChild(details(nodes, s, f, i, m, x, mo));
    return row;
  }
  // the menu Scale, one for the whole view: every ticked dataset is coloured by it, after its normalisation (book overlays-scale-3)
  function scaleMenu(box, s) {
    var mine = picked(), auto = viewDefault();
    var sel = el('select', 'm2-ov-scale'), lab = el('label', 'm2-ov-row m2-ov-scalerow', 'Scale ');
    sel.setAttribute('aria-label', 'Scale');
    SCALE.forEach(function (k) { var op = el('option', null, SHORT[k] || MENU[k]); op.value = k; op.title = MENU[k]; if (k === (mine || auto)) op.selected = true; sel.appendChild(op); });   // the menu's short word, its full method on hover: it reads whole at the panel's narrowest
    var tip = function () { sel.title = 'For every ticked dataset, after its normalisation: ' + MENU[sel.value].replace(/^(\w+)/, function (w) { return w.toLowerCase(); }); };
    tip();
    sel.addEventListener('change', function () { tip(); s.method = sel.value; ver++; save(); redraw(); });
    pickSelect(sel, 'overlay-scale'); lab.appendChild(sel); box.appendChild(lab);
  }
  // where a file is shown: this map, this folder (left out for a map in no folder) or every map of the list; set on this
  // map, so the file stays on screen; a change never drops a file
  function scopeMenu(f) {
    var sel = el('select', 'm2-ov-shownon'), lab = el('label', 'm2-ov-row m2-ov-scoperow', 'Shown on ');
    sel.setAttribute('aria-label', 'Shown on');
    [['map', 'This map'], ['folder', 'This folder'], ['list', 'Every map in this list']].forEach(function (o) {
      if (o[0] === 'folder' && !here.folder) return;
      var op = el('option', null, o[1]); op.value = o[0]; if (o[0] === f.scope || (o[0] === 'map' && f.scope === 'folder' && !here.folder)) op.selected = true; sel.appendChild(op);
    });
    sel.addEventListener('change', function () { f.scope = sel.value; f.home = { map: here.map, folder: here.folder }; ver++; save(); redraw(); });
    pickSelect(sel, 'overlay-shown-on'); lab.appendChild(sel);
    return lab;
  }
  // a card's details: its distribution with the end numbers, the rows not on this map, Remove; the rest (the counts in
  // words, the values on this map, the file, its names column) behind the card's (i)
  function details(nodes, s, f, i, m, x, mo) {
    var t = f.table, d = el('div', 'm2-ov-details'), lg = x ? x.legend : null, info = el('div', 'm2-ov-info');
    f.info = f.info || {};
    if (lg) {
      var fl = dist(d, lg, x, f, i, mo);
      swatches(d, lg); info.appendChild(fl);
      var ul = el('ul', 'm2-ov-lines');
      lg.lines.slice(1).filter(function (l) { return l !== 'faded: not in the data' && l.indexOf('bands, left to right: ') !== 0 && l.indexOf('spread: ') !== 0 && !/^blue: below 0/.test(l); }).forEach(function (l) { ul.appendChild(el('li', null, l)); });
      if (ul.children.length) info.appendChild(ul);
      info.appendChild(el('p', 'm2-ov-auto', 'Numbers drawn as given: blue below 0, red above 0.'));
    }
    var from = el('p', 'm2-ov-from'), fn = el('span', 'm2-ov-fname');
    fn.appendChild(document.createTextNode('From ')); fn.appendChild(el('b', null, f.name));
    fn.appendChild(document.createTextNode(', ' + t.rows.length + ' rows'));
    from.appendChild(fn); info.appendChild(from);
    if (t.texts.length > 1) {
      var ns = el('select', 'm2-ov-names'), used = f.names != null ? f.names : f.used != null ? f.used : t.names;
      ns.setAttribute('aria-label', 'Names column');
      t.texts.forEach(function (c) { var op = el('option', null, t.titles[c] || ('column ' + (c + 1))); op.value = String(c); if (c === used) op.selected = true; ns.appendChild(op); });
      ns.addEventListener('change', function () { f.names = Number(ns.value); ver++; save(); redraw(); });
      var nl = el('label', 'm2-ov-row', 'Names column '); pickSelect(ns, 'overlay-names'); nl.appendChild(ns); info.appendChild(nl);
    }
    var acts = el('div', 'm2-ov-acts'), open = !!f.info[i];
    if (x) {
      var mm = x.match, off = t.rows.length - mm.matched;
      var c = el('button', 'm2-ui-quiet m2-ov-count', off ? off + (off === 1 ? ' row' : ' rows') + ' not on this map' : 'Every row found an element');
      c.type = 'button'; c.setAttribute('aria-expanded', String(!!f.open[i]));
      c.addEventListener('click', function () { f.open[i] = !f.open[i]; again(); });
      acts.appendChild(c);
    }
    var ib = el('button', 'm2-ui-sign m2-ov-cardinfo' + (open ? ' m2-on' : ''));
    ib.type = 'button'; ib.innerHTML = INFO; ib.setAttribute('aria-expanded', String(open));
    ib.title = open ? 'Fewer details' : 'More about this dataset'; ib.setAttribute('aria-label', (open ? 'Fewer details of ' : 'More about ') + shown(f, i));
    ib.addEventListener('click', function () { f.info[i] = !open; again(); });
    acts.appendChild(ib);
    d.appendChild(acts);
    if (x && f.open[i]) {
      var lost = el('ul', 'm2-ov-lost');
      mm.unmatched.forEach(function (r) { lost.appendChild(el('li', null, (t.rows[r].name || '(no name)') + ': not on this map')); });
      mm.missing.forEach(function (r) { lost.appendChild(el('li', null, (t.rows[r].name || '(no name)') + ': no value')); });
      mm.dates.forEach(function (r) { lost.appendChild(el('li', null, t.rows[r].name + ': a date, as spreadsheets turn some gene names into one')); });
      if (!lost.children.length) lost.appendChild(el('li', null, 'Every row found an element.'));
      d.appendChild(lost);
    }
    if (open) d.appendChild(info);
    d.appendChild(scopeMenu(f));
    var more = t.sets.length - 1, rm = el('button', 'm2-ui-quiet m2-ov-remove', 'Remove ' + f.name + (more ? ' and its ' + (more === 1 ? 'other dataset' : more + ' other datasets') : ''));
    rm.type = 'button'; rm.setAttribute('aria-label', 'Remove ' + f.name);
    rm.addEventListener('click', function () { remove(f); });
    d.appendChild(rm);
    return d;
  }
  // the elements of this map in each colour, as thin bars above the legend's colours; numbers on hover, the whole file's
  // in one line under it
  function dist(box, lg, x, f, i, mo) {
    var n = lg.colours.length, here = [], file = [], at = function (c) { return lg.colours.indexOf(c); };
    for (var k = 0; k < n; k++) { here.push(0); file.push(0); }
    if (mo && mo.fills) Object.keys(mo.fills).forEach(function (h) { var c = mo.fills[h][mo.b], j = c ? at(c) : -1; if (j >= 0) here[j]++; });
    f.table.sets[i].values.forEach(function (y) {
      if (y == null) return;
      var c = C.COLOURS[6 + x.scale.stepOf(y)];
      var j = at(c); if (j >= 0) file[j]++;
    });
    var top = Math.max.apply(null, here.concat(1)), bars = el('div', 'm2-ov-dist');
    here.forEach(function (c, j) {
      var b = el('span'); b.style.height = (c ? Math.max(1, Math.round(16 * c / top)) : 0) + 'px'; b.style.background = lg.colours[j] === '#FFFFFF' ? '#d0d0d0' : lg.colours[j];
      b.title = c + (c === 1 ? ' element' : ' elements') + ' of this map, ' + file[j] + ' of the file\'s rows'; b.setAttribute('data-n', String(c));
      bars.appendChild(b);
    });
    box.appendChild(bars);
    var sum = here.reduce(function (a, b) { return a + b; }, 0), fl = el('p', 'm2-ov-distline', sum + ' elements of this map in colour; the whole file');
    fl.title = 'The file\'s rows in each colour, full down to full up: ' + file.join(', ');
    fl.setAttribute('data-file', file.join(','));
    return fl;   // put under the colours by the caller, so the bars stand right above them
  }
  function unread(f) {   // a kept file that could not be read again: named, why, and its remove
    var row = el('div', 'm2-ov-set m2-ov-unread'), p = el('p', 'm2-ov-say', f.name + ': kept, not read again (' + f.err + ')'), rm = el('button', 'm2-ui-quiet m2-ov-remove', 'Remove ' + f.name);
    row.setAttribute('data-file', f.name);
    rm.type = 'button'; rm.addEventListener('click', function () { remove(f); });
    row.appendChild(p); row.appendChild(rm);
    return row;
  }
  function swatches(box, lg) {
    var sw = el('div', 'm2-ov-swatches');
    lg.colours.forEach(function (c) { var sp = el('span'); sp.style.background = c; sw.appendChild(sp); });
    box.appendChild(sw);
    var ends = el('div', 'm2-ov-ends'), minus = function (v) { return v == null ? '' : String(v).replace(/^-/, '\u2212'); };
    [minus(lg.ends[0]), '0', minus(lg.ends[1]) + (lg.beyond ? ' \u25B2' : '')].forEach(function (v) { ends.appendChild(el('span', null, v)); });   // the middle: 0, the values drawn as given
    box.appendChild(ends);
  }
  var FADED_SAYS = 'Faded: not in any ticked dataset.';
  // the legend: a small window over the panel, opened and closed by the (i) or its x; words only (each dataset's card
  // has its colours): the faded key, the bands' order (two or more ticked), the method line to copy into a paper's methods
  function keyWin(box, o) {
    var w = el('div', 'm2-ov-keywin'), hd = el('div', 'm2-ov-keyhead'), x = el('button', 'm2-ui-close m2-ov-keyx');
    w.setAttribute('role', 'dialog'); w.setAttribute('aria-label', 'Legend');
    hd.appendChild(el('span', 'm2-ui-label', 'Legend'));
    x.type = 'button'; x.innerHTML = '<svg viewBox="0 0 14 14" aria-hidden="true"><path d="M2 2l10 10M12 2L2 12"/></svg>'; x.title = 'Close'; x.setAttribute('aria-label', 'Close the legend');
    x.addEventListener('click', function () { keyOpen = false; again(); });
    hd.appendChild(x); w.appendChild(hd);
    if (!o) w.appendChild(el('p', 'm2-ov-keyline', 'Tick a dataset to draw it.'));
    else {
      w.appendChild(el('p', 'm2-ov-faded', FADED_SAYS));
      if (o.sets.length > 1) w.appendChild(el('p', 'm2-ov-bands', "Each element's bands, left to right: " + o.sets.map(function (y) { return shown(y.file, y.index); }).join(', ') + '.'));
      var said = {};   // one method line per method
      o.sets.forEach(function (y) { var m = y.legend && y.legend.method; if (m && !said[m]) { said[m] = 1; w.appendChild(el('p', 'm2-ov-methodline', m)); } });
      o.sets.forEach(function (y) {   // what the cards do not say: a dataset of zeros
        var nm = shown(y.file, y.index), v = valuesOf(y.file, y.index);
        if (v.length && v.every(function (a) { return a === 0; })) w.appendChild(el('p', 'm2-ov-keyline', 'All values are 0 in ' + nm + ': drawn white.'));
      });
    }
    box.appendChild(w);
  }
  var css = document.createElement('style');
  css.textContent = '.m2-ov-head { display: flex; align-items: center; justify-content: flex-end; margin: 4px 0 4px; } .m2-ov-head.m2-ov-intitle { margin: 0 -4px 0 auto; align-self: center; } .m2-info .m2-ov-head .m2-ov-h { margin: 0; text-transform: none; }' +
    '.m2-ov-add { width: 28px; height: 28px; }' +
    '.m2-ov-signs { display: flex; align-items: center; gap: 2px; } .m2-ov-key { width: 28px; height: 28px; } .m2-info.m2-plug > .m2-info-head > h3 { flex: none; } .m2-info-head > .m2-ov-key { margin-left: -2px; align-self: center; }' +
    '.m2-ov-lgt { margin: 6px 0 0; font-size: 11px; opacity: .72; }' +
    '.m2-ov-drop { caret-color: transparent; outline: none; position: relative; border: 1px dashed #a6a6a6; border-radius: 6px; padding: 6px 8px 8px; min-height: 0; text-align: center; cursor: pointer; margin: 2px 0 10px; }' +
    '.m2-ov-drop-x { position: absolute; top: 6px; right: 6px; }' +   // its look: the close kind (recipe.css)
    '.m2-ov-pick { display: flex; align-items: center; justify-content: center; margin: 0 auto; width: 44px; height: 44px; padding: 8px; box-sizing: border-box; color: var(--m2-sign); pointer-events: none; }' +   // a plain sign, no square: the area is the control
    '.m2-ov-drop-main, .m2-ov-drop-sub { display: block; } .m2-ov-drop-sub { font-size: 11px; opacity: .6; margin-top: 3px; }' +
    '.m2-ov-over .m2-ov-drop, .m2-ov-drop:hover { background: rgba(0,0,0,.03); } .m2-ov-over .m2-ov-drop { border: 1px solid var(--m2-sign-edge); background: var(--m2-soft); }' +
    '.m2-ov-h { text-transform: none; }' +
    '.m2-ov-note { margin: 4px 0; }' + '.m2-ov-parked { display: none; }' +
    '.m2-ov-say { color: #b3261e; margin: 4px 0; }' +
    '.m2-ov-set { margin: 1px -4px; padding: 5.5px 4px; border-radius: 4px; transition: background .6s; } .m2-ov-lit { background: var(--m2-soft); }' +
    '.m2-ov-line { display: flex; align-items: flex-start; gap: 6px; } .m2-ov-line label { flex: 0 1 auto; min-width: 0; display: flex; gap: 6px; cursor: pointer; } .m2-ov-line input { margin: 2px 0 0; flex: none; }' +
    '.m2-ov-off .m2-ov-line label { opacity: .5; cursor: default; }' +
    '.m2-ov-group { margin: 4px -4px 2px; padding: 2px 4px; border-radius: var(--m2-radius); transition: background .6s; } .m2-ov-ghead input { margin: 2px 0 0; }' +   // a section: the file's name in the list's text; its chevron the sign kind (recipe.css)
    '.m2-ov-gbody { margin: 1px 0 4px 22px; }' +
    '.m2-ov-normrow { margin: 1px 0 0; padding-left: calc(var(--m2-tick-size, 14px) + 6px); line-height: 0; } .m2-ov-normrow .m2-ov-norm, .m2-ov-normrow .m2-ov-norm:hover:not(:disabled) { display: inline-flex; align-items: center; gap: 3px; line-height: 16px; white-space: nowrap; }' +   // the choice in force: quiet text (recipe.css) with its arrow, under the name
    '.m2-ov-name { min-width: 0; } .m2-ov-title { display: block; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; } .m2-ov-method { display: block; font-size: 11px; opacity: .6; }' +
    '.m2-ov-n { flex: none; margin-left: auto; font-size: 11px; opacity: .72; margin-top: 1px; white-space: nowrap; }' +   // the count holds the row\'s right end
    '.m2-ov-line > .m2-ov-more { margin-left: -4px; }' +   // the chevron right after the name, as a folder\'s in the list of maps (book overlays-row-dots-1, B)
    '.m2-ov-more { font-size: 12px; line-height: 1; width: 18px; height: 18px; }' +
    '.m2-ov-line { position: relative; } .m2-ov-line:not(.m2-ov-ghead) { padding-right: 20px; } .m2-ov-dots { position: absolute; right: 0; top: 0; width: 18px; height: 18px; visibility: hidden; }' +   // the ⋯ over the count, as the list's ··· over a map's format; its width kept free at the row's end, so the chevron after a long name (one line, cut with an ellipsis, the whole in its title) is never under it
    '.m2-ov-line:hover > .m2-ov-dots, .m2-ov-menuopen > .m2-ov-dots, .m2-ov-dots:focus-visible { visibility: visible; } .m2-ov-line:hover > .m2-ov-n, .m2-ov-menuopen > .m2-ov-n { visibility: hidden; }' +
    '.m2-ov-renaming { box-shadow: 0 0 0 1px var(--m2-sign-edge); border-radius: var(--m2-radius-sign); padding: 0 2px; margin: 0 -2px; cursor: text; }' +   // the ⋯: the sign kind (recipe.css); a name being renamed framed in the fields\' grey
    '.m2-ov-details { margin: 3px 0 2px 20px; font-size: 12px; } .m2-ov-acts { display: flex; align-items: center; gap: 6px; margin: 2px 0 0; } .m2-ov-acts .m2-ov-count { margin: 0; } .m2-ov-cardinfo { width: 20px; height: 20px; margin-left: auto; } .m2-ov-info { margin: 4px 0 0; padding: 4px 0 0; border-top: 1px solid rgba(0,0,0,.08); } .m2-ov-details .m2-ov-row { display: block; margin: 0 0 3px; } .m2-ov-scale, .m2-ov-names, .m2-ov-shownon { font: inherit; font-size: 11px; width: 100%; max-width: 100%; box-sizing: border-box; }' +
    '.m2-ov-auto { margin: 0 0 6px; font-size: 11px; opacity: .6; }' +
    '.m2-ov-from { margin: 6px 0 3px; overflow-wrap: anywhere; } .m2-ov-from b { font-weight: 600; }' +
    '.m2-ov-count, .m2-ov-remove { display: block; margin: 3px 0 0; text-align: left; }' +   // their look: the quiet kind (recipe.css)
    '.m2-ov-remove { margin-top: 4px; }' +
    '.m2-ov-lost { margin: 4px 0; padding: 0; list-style: none; font-size: 12px; }' +
    '.m2-ov-swatches { display: flex; height: 12px; margin: 4px 0 2px; } .m2-ov-swatches span { flex: 1; }' +
    '.m2-ov-ends { display: flex; justify-content: space-between; font-size: 11px; }' +
    '.m2-ov-lines { margin: 4px 0; padding: 0; list-style: none; font-size: 11px; opacity: .8; }' +
    '.m2-ov-dist { display: flex; align-items: flex-end; height: 17px; margin: 8px 0 1px; } .m2-ov-dist span { flex: 1; margin: 0 1px; }' +
    '.m2-ov-distline { margin: 2px 0 0; font-size: 11px; opacity: .6; cursor: help; }' +
    '.m2-ov-details .m2-ov-scoperow { display: flex; align-items: center; gap: 6px; margin: 4px 0 0; white-space: nowrap; } .m2-ov-scoperow select { flex: 1; min-width: 0; }' +
    '.m2-ov-scalerow { display: flex; align-items: center; gap: 6px; margin: 2px 0 8px; font-size: 12px; white-space: nowrap; } .m2-ov-scalerow select { flex: 1; min-width: 0; width: auto; } .m2-ov-methodline { margin: 4px 0 0; font-size: 11px; opacity: .75; user-select: text; }' +
    '.m2-ov-box { position: relative; }' +
    '.m2-ov-keywin { position: absolute; top: 0; left: 0; right: 0; z-index: 5; padding: 6px 10px 8px; background: var(--m2-pop); border: var(--m2-hair) solid var(--m2-line); border-radius: var(--m2-radius-button); box-shadow: 0 2px 8px rgba(0, 0, 0, .12); font-size: var(--m2-type); }' +   // the list's menu's window (atlas-app .m2-cx)
    '.m2-ov-keyhead { display: flex; align-items: center; justify-content: space-between; margin: 0 0 2px; }' +
    '.m2-ov-keywin p { margin: 4px 0 0; } .m2-ov-keywin .m2-ov-methodline { opacity: .75; }' +
    '.m2-ov-foot { margin: 10px 0 0; font-size: 11px; color: var(--m2-muted); }' +
    '.m2-ov-gempty { margin: 2px 0 4px; font-size: 11px; color: var(--m2-muted); }' +
    '.m2-ov-into { background: var(--m2-soft); box-shadow: inset 0 0 0 1px var(--m2-sign-edge); }' +
    '.m2-ov-set[draggable="true"] { cursor: grab; } .m2-ov-set[draggable="true"] label { cursor: pointer; }' +
    '.m2-ov-data { margin: 0; padding: 0; list-style: none; } .m2-ov-data span { display: inline-block; width: 12px; height: 12px; margin-right: 8px; vertical-align: -1px; border: 1px solid ' + FADED + '; }' +
    '.m2-ov-data li { margin: 2px 0; }';
  document.head.appendChild(css);
  function busy() { return !!(keyOpen || document.querySelector('#m2-info .m2-ov-drop')); }
  window.ViewerOverlay = { on: on, paint: paint, values: values, panel: panel, use: use, keyOf: keyOf, busy: busy, KEY: KEY };
})();
