// Overlays in the viewer's view mode: the panel (add data, the datasets, the unmatched rows, the legend), the map's
// picture drawn with the data, and a clicked element's values. The core (table.js, match.js, colour.js, overlay.js) is
// loaded before this file. Nothing read is sent anywhere: the files added are kept in this browser under a key the page
// gives (IndexedDB atlas-overlays; the keys with data listed under localStorage atlas-overlays:<page>) and come back
// on the next visit, ticked as they were left, one set per top folder (keyOf), every file added kept beside the others until removed with its x;
// nothing is written into a map file
// (the drawing changes a copy of the picture only).
//   ViewerOverlay.keyOf(group, mapKey) -> { key, say }: the key a map's datasets are kept under, its top folder's
//     (folder:<the first part of group>) or, for a map in no folder, its own (map:<mapKey>), and the panel's line
//   ViewerOverlay.use(key, say) -> Promise of true when the map key's kept datasets were read from this browser and some are ticked (the
//     page draws the map again); the map's datasets are those of the key from the call on; say: the panel's line
//   ViewerOverlay.KEY: the localStorage key of the list of maps with data (the page loads this code for them)
//   ViewerOverlay.on() -> true while a dataset is ticked
//   ViewerOverlay.paint(svgText, nodes) -> the picture's text drawn with the ticked datasets (unchanged when none is)
//     nodes: the map's click data ([{ label, class, box [x, y, w, h], props [[name, value]] }]), joined to the
//     picture's elements (g[data-n], their main shape c-<kind>) by the box of that shape, of a multimer's copies together
//     or of the whole element
//   ViewerOverlay.values(nodes, node) -> [{ title, text, colour }] a node's value in each ticked dataset
//   ViewerOverlay.panel(box, env) fills box with the Overlays panel
//     env: { nodes() -> the map's click data or null, editing() -> true in edit mode, redraw() redraws the map,
//            again() fills the panel again }
// The panel (book #/viewer/overlays-13, notes/overlays-compact-panel.md): one line per dataset, its tick, name, count on
// this map and ▸, under the name its colour method in one grey line; ▸ opens its details (its legend, its file, the
// rows not on the map, remove), one open at a time, its colours with their distribution; under the list the menu Scale,
// one for the view; the legend (the bands named, the faded key, the method line) under it behind an (i) at the heading,
// closed until opened; a + at the heading Datasets opens the area to add a file (open at once with no data). The method
// (book #/viewer/overlays-scale-3): the view's, kept with the view (method): As given, Fit to the largest value or Log
// scale, the last two on one scale pooled over every ticked dataset of a value type and in the 20 to 80% band; else As
// given when every ticked value is between -1 and 1, else Fit to the largest value (colour.js defaultMethod).
// The drawing: an element in no drawn dataset faded (no fill, border and labels grey; a named kind of the role white
// as well, a fill-only one, as an Unknown, filled light grey #F2F2F2: quiet); a measured one filled on its main shape
// (a multimer's copies too), opaque, by its state, its state variables and units white, its labels black; several
// datasets in equal vertical bands, left to right in the panel's order, a band with no value white; compartments
// without their fill; processes and their lines black or grey together by rule G2 (greyLines).
(function () {
  'use strict';
  var T = window.FreshOverlayTable, O = window.FreshOverlay, C = window.FreshOverlayColour, M = window.FreshOverlayMatch;
  var FADED = C.FADED, SVGNS = 'http://www.w3.org/2000/svg';
  var ELEMENT = { protein: 1, hlprotein: 1, complex: 1, metabolite: 1, gene: 1 };
  var NOT_DATA = /process|association|dissociation/i;
  // per map: its files ({ id, name, src: the bytes or the pasted text, table, names: the names column chosen or null,
  // used: the one used, open: the datasets whose unmatched rows are shown, methods: { set: the method chosen } }), its
  // ticked datasets [file id, set], the line whose details are open [file id, set] and the add area's state (null: open
  // while there is no data)
  var maps = {}, key = '', env = null, ver = 0, says = {};
  var KEY = 'atlas-overlays:' + location.pathname, DB = 'atlas-overlays';
  function S(k) { k = k == null ? key : k; return maps[k] || (maps[k] = { files: [], ticked: [], say: '', next: 1, line: null, adding: null, lit: null }); }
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
  function listed() { try { return JSON.parse(localStorage.getItem(KEY) || '[]') || []; } catch (e) { return []; } }
  function save(k) {   // the map's files and ticks kept in this browser, or let go when it has none (the reader removed them)
    var s0 = S(k);
    if (s0.loading) return s0.loading.then(function () { return save(k); });   // never written over what is still being read
    var s = s0, id = location.pathname + '|' + k, ks = listed().filter(function (x) { return x !== k; });
    if (s.files.length) ks.push(k);
    try { if (ks.length) localStorage.setItem(KEY, JSON.stringify(ks)); else localStorage.removeItem(KEY); } catch (e) {}
    var at = function (t) { return [s.files.indexOf(fileOf(s, t[0])), t[1]]; };
    var rec = { files: s.files.map(function (f) { return { name: f.name, src: f.src, names: f.names, methods: f.methods || {}, types: f.types || {} }; }),
      ticked: s.ticked.map(at), line: s.line && fileOf(s, s.line[0]) ? at(s.line) : null, method: s.method || null };
    return idb('readwrite', function (o) { return s.files.length ? o.put(rec, id) : o['delete'](id); }).catch(function () {
      s.say = 'The data could not be kept in this browser: it stays until the page closes'; again();
    });
  }
  function keyOf(group, mapKey) {
    var top = String(group || '').split('/')[0].trim();
    return top ? { key: 'folder:' + top, say: 'For every map in ' + top } : { key: 'map:' + (mapKey == null ? '' : mapKey), say: 'For this map only' };
  }
  var OLD = 'all';
  function moved() { try { return !!localStorage.getItem(KEY + ':moved'); } catch (e) { return false; } }   // the one set of the whole page kept before the files went per top folder
  function moveOld(k) {   // the old set copied, once, to the first key used after the change; the old record kept
    var ks = listed();
    if (k === OLD || ks.indexOf(OLD) < 0 || ks.indexOf(k) >= 0 || moved()) return Promise.resolve();
    try { localStorage.setItem(KEY + ':moved', '1'); } catch (e) {}
    var from = location.pathname + '|' + OLD;
    return idb('readwrite', function (o) {
      var q = o.get(from);
      q.onsuccess = function () { if (q.result) o.put(q.result, location.pathname + '|' + k); };   // copied; the old record stays, listed under Kept for other folders
      return null;
    }).then(function () {
      var now = listed().filter(function (x) { return x !== k; }); now.push(k);
      try { localStorage.setItem(KEY, JSON.stringify(now)); } catch (e) {}
    }, function () {});
  }
  function use(k, say) {
    k = k == null ? '' : String(k);
    if (say != null) says[k] = say;
    if (k === key && maps[k]) return Promise.resolve(false);
    key = k; memo = { nodes: null, key: '', o: null };
    var old = !maps[k] && k !== OLD && listed().indexOf(OLD) >= 0 && listed().indexOf(k) < 0 && !moved();
    if (!old && (maps[k] || listed().indexOf(k) < 0)) { S(k); return Promise.resolve(false); }   // nothing to read: the map is drawn as it is put on screen
    var s = S(k);
    s.loading = (old ? moveOld(k) : Promise.resolve()).then(function () { return read(k, s); });
    return s.loading.then(function (v) { s.loading = null; if (k === key) again(); return v; });
  }
  function read(k, s) {   // the key's files and ticks kept in this browser, read into s
    return idb('readonly', function (o) { return o.get(location.pathname + '|' + k); }).then(function (rec) {
      if (!rec || !rec.files) return false;
      return Promise.all(rec.files.map(function (f) { return T.read(f.src, f.name).then(function (r) { return r.ok ? r : { message: r.message }; }, function (e) { return { message: e.message }; }); })).then(function (ts) {
        var ids = [];
        rec.files.forEach(function (f, i) {   // a file that is not read again is kept, named, and says why (never dropped)
          var id = s.next++; ids.push(ts[i].ok ? id : null);
          var g = { id: id, name: f.name, src: f.src, table: ts[i].ok ? ts[i].table : null, names: f.names == null ? null : f.names, open: {}, methods: f.methods || {}, types: f.types || {} };
          if (!ts[i].ok) g.err = ts[i].message || 'not read';
          s.files.push(g);
        });
        s.ticked = (rec.ticked || []).filter(function (t) { return ids[t[0]] != null; }).map(function (t) { return [ids[t[0]], t[1]]; }).slice(0, 4);
        s.line = rec.line && ids[rec.line[0]] != null ? [ids[rec.line[0]], rec.line[1]] : null;
        s.method = rec.method || null;
        ver++;
        return k === key && on();
      });
    }, function () { return false; });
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
  // Scale, else as given when every ticked value lies between -1 and 1, else Fit to the largest value; picked() says
  // whether the reader chose it. A method kept per file from before (f.methods) is no longer read.
  function picked() { var m = S().method; return m && C.METHODS.indexOf(m) >= 0 ? m : null; }
  function viewDefault() {
    var s = S(), v = [];
    s.ticked.forEach(function (t) { var f = fileOf(s, t[0]); if (f && f.table && f.table.sets[t[1]]) v = v.concat(f.table.sets[t[1]].values); });
    return C.defaultMethod(v);
  }
  function methodOf() { return picked() || viewDefault(); }
  // the significant values of every ticked dataset by value type, all files together: the view's one scale (amounts
  // keep their own end, as they are another type)
  function pooled(m) {
    var s = S(), by = {};
    s.ticked.forEach(function (t) {
      var f = fileOf(s, t[0]); if (!f || !f.table || !f.table.sets[t[1]]) return;
      var o = optsOf(f, m, [t[1]]), vals = f.table.sets[t[1]].values, type = o.types[t[1]] || C.valueType(vals), v = C.transform(vals, type);
      var sig = C.significant(v, { q: f.table.q, p: f.table.p, alpha: o.alpha == null ? 0.05 : o.alpha, t: o.t });
      by[type] = (by[type] || []).concat(v.filter(function (x, j) { return sig[j]; }));
    });
    return by;
  }
  function typeOf(f, i) { var t = f.types && f.types[i]; return TYPES[t] ? t : null; }
  // the core's options for datasets of one file drawn with one method: as given takes the values as they are (no log;
  // with a minus diverging, else white to red), a spread named is used for every value type
  function optsOf(f, m, idx) {
    var o = { names: f.names == null ? undefined : f.names, types: {} };
    idx.forEach(function (i) {
      var t = typeOf(f, i);
      if (t) o.types[i] = t;
      else if (m === 'as given') o.types[i] = f.table.sets[i].values.some(function (v) { return v != null && v < 0; }) ? 'log ratio' : 'level';
    });
    if (m !== 'automatic') o.spread = { 'log ratio': m, ratio: m, level: m };
    o.band = m !== 'as given';
    return o;
  }
  var memo = { nodes: null, key: '', o: null };
  // the ticked datasets drawn: each file's computed apart, those of one method together (a scale shared within them),
  // joined in the order ticked
  function compute(nodes) {
    if (!on() || !nodes) return null;
    var s = S(), mk = key + '|' + ver + '|' + s.method + '|' + JSON.stringify(s.ticked) + '|' + s.files.map(function (f) { return f.id + ':' + f.names + ':' + JSON.stringify(f.methods || {}) + JSON.stringify(f.types || {}); }).join(',');
    if (memo.nodes === nodes && memo.key === mk) return memo.o;
    var o = null;
    try {
      var d = drawing(nodes), per = {}, sets = [], fills = {}, first = null, n = s.ticked.length, m = methodOf(), pool = pooled(m);
      s.ticked.forEach(function (t, b) { var f = fileOf(s, t[0]); var g = t[0] + '|' + (typeOf(f, t[1]) || ''); (per[g] = per[g] || []).push([t[1], b]); });
      Object.keys(per).forEach(function (g) {
        var f = fileOf(s, Number(g.split('|')[0])), list = per[g], idx = list.map(function (x) { return x[0]; });
        var op = optsOf(f, m, idx); op.pooled = pool; op.sets = n;
        var r = O.compute(f.table, idx, d, op);
        f.used = r.names; first = first || r;
        r.sets.forEach(function (x, j) { x.file = f; sets[list[j][1]] = x; });
        Object.keys(r.fills).forEach(function (h) {
          if (!fills[h]) fills[h] = s.ticked.map(function () { return null; });
          r.fills[h].forEach(function (c, j) { fills[h][list[j][1]] = c; });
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
    try { var r = O.compute(f.table, [i], drawing(nodes), optsOf(f, methodOf(), [i])); return all ? { x: r.sets[0], fills: r.fills, b: 0 } : r.sets[0]; } catch (e) { return null; }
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
  function paintSvg(svg, els, o) {   // els: elements(svg, nodes), each joined to its node
    var n = 0, defs = svg.querySelector('defs') || svg.insertBefore(document.createElementNS(SVGNS, 'defs'), svg.firstChild);
    els.forEach(function (e) {
      var g = e.g, shapes = own(g, 'path,rect,ellipse,circle,polygon,polyline'), texts = own(g, 'text');
      if (e.role === 'compartment') { shapes.forEach(function (x) { if (filled(x)) set(x, 'fill', 'none'); }); return; }
      var fills = e.node != null ? o.fills[e.node] : null, measured = fills && fills.some(function (f) { return f; });
      if (e.node != null) g.setAttribute('data-ov-node', String(e.node));
      if (!measured) {
        g.setAttribute('data-ov', 'faded');
        shapes.forEach(function (x) {   // a quiet kind with a colour of its own: light grey, so it is still seen
          if (filled(x)) { if (e.other === 'fill') { set(x, 'fill', GREY); set(x, 'fill-opacity', '1'); } else { set(x, 'fill', '#ffffff'); set(x, 'fill-opacity', '1'); } }   // white and opaque: a multimer's back copies never show through
          if (stroked(x)) set(x, 'stroke', FADED);
        });
        texts.forEach(function (t) { set(t, 'fill', FADED); own2(t).forEach(function (sp) { set(sp, 'fill', FADED); }); });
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
  // Lines and processes (book #/viewer/overlays-11, rule G2, the owner's rule; #/viewer/overlays-14): a process and
  // every one of its lines are black or grey together, never one line alone. Black is the default; a process is grey
  // when nothing in it is measured (a complex counts as measured when one of its members is), and also when its measured elements sit on one side only (inputs or outputs; a
  // measured modifier keeps it black) and each of them keeps another black process. Resolved in one pass, the weakest
  // first (fewest measured participants, then most participants, then the process's id), so no measured element is
  // left without lines and the same map and data give the same picture. A process: CellDesigner's reaction, its lines
  // named by the renderer (data-e <reaction>|a, b, r, p, m: inputs, outputs, modifiers) and its mark <reaction>|proc;
  // in a picture without such names (SBGN-ML, GraphML) the nameless marks (process, gate) joined by lines into one,
  // each line's side read from its ends: a head at the element an output, a head at the mark other than a filled
  // arrow a modifier, else an input; a line between two elements is a process of its own. Each g gets data-ov-line
  // black or grey (the test reads them).
  var LINE_GREY = FADED, BLACKS = /^(#000|#000000|black|rgb\(0, ?0, ?0\))$/i;
  function ptsOf(x) {   // a line shape's two ends in the picture's units
    var m; try { m = x.getCTM(); } catch (e) { return []; }
    if (!m) return [];
    var raw = [];
    if (x.localName === 'path') { var L = x.getTotalLength(); raw = [x.getPointAtLength(0), x.getPointAtLength(L)]; }
    else if ((x.localName === 'polyline' || x.localName === 'line') && x.points && x.points.numberOfItems) raw = [x.points.getItem(0), x.points.getItem(x.points.numberOfItems - 1)];
    else if (x.localName === 'line') raw = [{ x: x.x1.baseVal.value, y: x.y1.baseVal.value }, { x: x.x2.baseVal.value, y: x.y2.baseVal.value }];
    return raw.map(function (q) { return [m.a * q.x + m.c * q.y + m.e, m.b * q.x + m.d * q.y + m.f]; });
  }
  function inBox(b, p, pad) { return p[0] >= b[0] - pad && p[0] <= b[0] + b[2] + pad && p[1] >= b[1] - pad && p[1] <= b[1] + b[3] + pad; }
  function nearest(list, p, pad) { var best = null, ba = 1e18; list.forEach(function (e) { if (e.box && inBox(e.box, p, pad)) { var a = e.box[2] * e.box[3]; if (a < ba) { ba = a; best = e; } } }); return best; }
  function greyLines(svg, els) {
    var all = function (g) { return Array.prototype.slice.call(g.querySelectorAll('path,rect,ellipse,circle,polygon,polyline,line')); };
    var E = els.filter(function (e) { return e.role !== 'compartment' && e.g.hasAttribute('data-ov'); }).map(function (e) { return { g: e.g, role: e.role, on: e.g.getAttribute('data-ov') === 'on', box: rootBox(e.g) }; });
    var within = function (q, b) { return q[0] >= b[0] - 1 && q[1] >= b[1] - 1 && q[0] + q[2] <= b[0] + b[2] + 1 && q[1] + q[3] <= b[1] + b[3] + 1; };
    E.forEach(function (c) {   // a complex counts as measured when one of its members is (a measured element drawn inside it)
      if (c.on || c.role !== 'complex' || !c.box) return;
      c.on = E.some(function (m) { return m !== c && m.on && m.box && m.g.getAttribute('data-ov') === 'on' && within(m.box, c.box); });
    });
    var isEl = new Set(els.map(function (e) { return e.g; }));
    var marks = Array.prototype.filter.call(svg.querySelectorAll('g[data-n]'), function (g) {
      if (isEl.has(g) || g.querySelector('[class*="c-compartment"]') || !all(g).length) return false;
      var n = ownName(g); return !n || GATE.test(n);   // a process or a gate: no name, or a gate's word
    }).map(function (g) { return { g: g, id: g.getAttribute('data-n'), box: rootBox(g), lines: [] }; });
    var named = Array.prototype.some.call(svg.querySelectorAll('g[data-e]'), function (g) { return /\|(a|b|r|p|m)\d*$/.test(g.getAttribute('data-e')); });
    var P = {}, proc = function (id) { return P[id] || (P[id] = { id: id, marks: [], lines: [], ins: [], outs: [], mods: [] }); };
    var side = function (q, r, el) { if (el) q[r === 'in' ? 'ins' : r === 'out' ? 'outs' : 'mods'].push(el); };
    var arcs = Array.prototype.map.call(svg.querySelectorAll('g[data-e]'), function (g) {
      var sh = all(g), ln = sh.filter(function (x) { return /^(path|polyline|line)$/.test(x.localName) && !filled(x); });
      var ends = ln.length ? ptsOf(ln[0]).slice(0, 1).concat(ptsOf(ln[ln.length - 1]).slice(-1)) : [];
      var heads = sh.filter(function (x) { return ln.indexOf(x) < 0; }).map(function (x) { var b = rootBox(x); return b ? { box: b, at: [b[0] + b[2] / 2, b[1] + b[3] / 2], arrow: filled(x) && BLACKS.test(getComputedStyle(x).fill.replace(/\s/g, '')) && /^(path|polygon)$/.test(x.localName) } : null; }).filter(Boolean);
      var touch = function (list, b) { var best = null, ba = 1e18; list.forEach(function (e) { var q = e.box; if (q && b[0] <= q[0] + q[2] + 6 && b[0] + b[2] >= q[0] - 6 && b[1] <= q[1] + q[3] + 6 && b[1] + b[3] >= q[1] - 6) { var a = q[2] * q[3]; if (a < ba) { ba = a; best = e; } } }); return best; };
      var at = ends.map(function (p) {   // the element or mark at an end: by the line's end, else by its head (a line stops where its head begins)
        var x = { p: p, el: nearest(E, p, 7), mk: nearest(marks, p, 9) };
        if (!x.el && !x.mk) heads.forEach(function (h) { if (Math.abs(h.at[0] - p[0]) + Math.abs(h.at[1] - p[1]) < 30) { x.el = x.el || touch(E, h.box); if (!x.el) x.mk = x.mk || touch(marks, h.box); } });
        return x;
      });
      return { g: g, id: g.getAttribute('data-e'), ends: at, heads: heads };
    });
    if (named) {
      marks.forEach(function (m) { var r = /^(.*)\|proc$/.exec(m.id || ''); if (r) proc(r[1]).marks.push(m); });
      arcs.forEach(function (a) {
        var r = /^(.*)\|(a|b|r|p|m)\d*$/.exec(a.id || ''); if (!r) return;
        var q = proc(r[1]), el = null; a.ends.forEach(function (x) { el = el || x.el; });
        q.lines.push(a); side(q, { a: 'in', r: 'in', b: 'out', p: 'out', m: 'mod' }[r[2]], el);
        a.ends.forEach(function (x) { if (x.mk && q.marks.indexOf(x.mk) < 0 && !/\|proc$/.test(x.mk.id || '')) q.marks.push(x.mk); });   // a gate on the reaction's lines
      });
    } else {
      var up = {}, root = function (i) { while (up[i] !== i) i = up[i] = up[up[i]]; return i; };
      marks.forEach(function (m, i) { m.i = i; up[i] = i; });
      arcs.forEach(function (a) { var ms = a.ends.filter(function (x) { return x.mk && !x.el; }).map(function (x) { return x.mk; }); if (ms.length === 2) up[root(ms[0].i)] = root(ms[1].i); });
      marks.forEach(function (m) { proc('m' + root(m.i)).marks.push(m); });
      arcs.forEach(function (a) {
        var endEl = a.ends.filter(function (x) { return x.el; })[0], endMk = a.ends.filter(function (x) { return x.mk && !x.el; })[0];
        var headNear = function (x) { return x && a.heads.filter(function (h) { return Math.abs(h.at[0] - x.p[0]) + Math.abs(h.at[1] - x.p[1]) < 30; }); };
        if (endMk) {
          var q = proc('m' + root(endMk.mk.i)), hm = headNear(endMk) || [], he = headNear(endEl) || [];
          q.lines.push(a);
          if (endEl) side(q, he.length ? 'out' : hm.length && !hm.every(function (h) { return h.arrow; }) ? 'mod' : 'in', endEl.el);
        } else if (a.ends.length === 2 && a.ends[0].el && a.ends[1].el && a.ends[0].el !== a.ends[1].el) {   // a line between two elements, a process of its own
          var t = headNear(a.ends[0]).length && !headNear(a.ends[1]).length ? 0 : 1, q2 = proc('e:' + a.id);
          q2.lines.push(a); side(q2, 'in', a.ends[1 - t].el); side(q2, 'out', a.ends[t].el);
        }
      });
    }
    var ids = Object.keys(P).filter(function (id) { return P[id].lines.length; }), on = function (l) { return l.filter(function (e) { return e.on; }); }, black = {};
    ids.forEach(function (id) { var q = P[id]; black[id] = on(q.ins).length + on(q.outs).length + on(q.mods).length > 0; });
    var where = new Map();
    ids.forEach(function (id) { var q = P[id]; q.ins.concat(q.outs, q.mods).forEach(function (e) { if (!e.on) return; if (!where.has(e)) where.set(e, []); if (where.get(e).indexOf(id) < 0) where.get(e).push(id); }); });
    var w = function (id) { var q = P[id]; return [on(q.ins).length + on(q.outs).length + on(q.mods).length, -(q.ins.length + q.outs.length + q.mods.length)]; };
    ids.filter(function (id) { if (!black[id]) return false; var q = P[id], si = on(q.ins).length > 0, so = on(q.outs).length > 0; return !on(q.mods).length && si !== so; })
      .sort(function (a, b) { var x = w(a), y = w(b); return x[0] - y[0] || x[1] - y[1] || (a < b ? -1 : 1); })
      .forEach(function (id) { var q = P[id]; if (on(q.ins.concat(q.outs)).every(function (e) { return where.get(e).some(function (r) { return r !== id && black[r]; }); })) black[id] = false; });
    var grey = function (g) {
      all(g).forEach(function (x) {
        var st = x.getAttribute('stroke') || getComputedStyle(x).stroke; if (st && st !== 'none' && !/^(#fff|#ffffff|white|rgb\(255, ?255, ?255\))$/i.test(st)) set(x, 'stroke', LINE_GREY);
        var f = getComputedStyle(x).fill; if (f && BLACKS.test(f.replace(/\s/g, ''))) set(x, 'fill', LINE_GREY);
      });
      Array.prototype.forEach.call(g.querySelectorAll('text,tspan'), function (t) { set(t, 'fill', LINE_GREY); });
    };
    ids.forEach(function (id) {
      var q = P[id], k = black[id] ? 'black' : 'grey';
      q.lines.forEach(function (a) { a.g.setAttribute('data-ov-line', k); if (k === 'grey') grey(a.g); });
      q.marks.forEach(function (m) { m.g.setAttribute('data-ov-line', k); m.g.setAttribute('data-ov-proc', id); if (k === 'grey') grey(m.g); });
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
  function paint(text, nodes) {
    if (!on() || !nodes) return text;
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
      var sig = row == null ? '' : t.q ? ', q ' + t.q[row] : t.p ? ', p ' + t.p[row] : '';
      return { title: x.title, text: row == null ? 'not in the data' : v == null ? 'no value' : short(v) + sig, colour: row == null ? null : (o.fills[i] || [])[b] };
    });
  }
  function short(v) { return String(Number(Number(v).toPrecision(3))); }

  // ---------- the panel ----------
  // a file added beside those already there; its first dataset ticked while fewer than four are
  function add(input, name, from) {
    var k = key;
    return T.read(input, name).then(function (r) {
      var s = S(k);
      if (!r.ok) { s.say = r.message; again(); return; }
      var f = { id: s.next++, name: from, src: input, table: r.table, names: null, open: {}, types: {} };
      s.say = ''; s.files.push(f); f.methods = {}; s.adding = false; s.pasting = false; lit(s, f.id);
      if (r.table.sets.length && s.ticked.length < 4) s.ticked.push([f.id, 0]);
      ver++; save(k); if (k === key) redraw();
    }, function (e) { S(k).say = 'Not read: ' + e.message; again(); });
  }
  function remove(f) {
    var s = S();
    s.files = s.files.filter(function (x) { return x !== f; });
    s.ticked = s.ticked.filter(function (t) { return t[0] !== f.id; });
    if (s.line && s.line[0] === f.id) s.line = null;
    if (!s.files.length) s.adding = null;   // no data left: the area open again
    ver++; save(key); redraw();
  }
  function lit(s, id) { s.lit = id; setTimeout(function () { if (s.lit === id) { s.lit = null; again(); } }, 1600); }
  document.addEventListener('keydown', function (ev) {   // Esc closes the area to add data
    if (ev.key !== 'Escape' || !env || !document.querySelector('#m2-info .m2-ov-drop')) return;
    var s = S(); s.adding = false; s.pasting = false; again();
  });
  function addFile(f) { if (f) f.arrayBuffer().then(function (b) { return add(new Uint8Array(b), f.name, f.name); }); }
  function redraw() { memo = { nodes: null, key: '', o: null }; if (env) { env.redraw(); env.again(); } }
  function again() { if (env) env.again(); }
  var keyOpen = false;
  var INFO = '<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M12 11v6" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><circle cx="12" cy="7.6" r="1.15" fill="currentColor"/></svg>';
  var UP = '<svg viewBox="0 0 24 24" width="28" height="28" aria-hidden="true"><path d="M12 16V4M6.5 9.5 12 4l5.5 5.5M4 20h16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  var MENU = { 'as given': 'As given (\u22121 to 1)', 'linear to max': 'Fit to the largest value',
    'linear to p95': 'Fit to the 95th percentile', 'signed log': 'Signed log', 'equal shares': 'Equal shares', 'log': 'Log scale' };
  var SCALE = C.METHODS;
  var TYPES = { 'log ratio': 'log ratios', 'ratio': 'ratios, log2 taken', 'level': 'levels' };
  var TYPE_MENU = { 'log ratio': 'changes around 0', 'ratio': 'ratios around 1', 'level': 'amounts' };
  var TYPE_SAYS = { 'log ratio': 'Numbers read as changes: blue down, red up.', 'ratio': 'Numbers read as ratios around 1, log2 taken: blue down, red up.',
    'level': 'Numbers read as amounts: white low to red high.' };
  function panel(box, e) {
    env = e;
    var nodes = withPic(e.nodes()), s = S();
    if (e.editing()) box.appendChild(el('p', 'm2-ov-note', 'Shown in view mode.'));
    var file = el('input');
    file.type = 'file'; file.accept = '.xlsx,.csv,.tsv,.txt'; file.className = 'm2-ov-file'; file.hidden = true;
    file.addEventListener('change', function () { addFile(file.files[0]); file.value = ''; });
    box.appendChild(file);
    box.addEventListener('dragover', function (ev) { ev.preventDefault(); box.classList.add('m2-ov-over'); });
    box.addEventListener('dragleave', function (ev) { if (!box.contains(ev.relatedTarget)) box.classList.remove('m2-ov-over'); });
    box.addEventListener('drop', function (ev) { ev.preventDefault(); box.classList.remove('m2-ov-over'); addFile(ev.dataTransfer && ev.dataTransfer.files[0]); });
    box.addEventListener('paste', function (ev) {
      var t = ev.clipboardData && ev.clipboardData.getData('text/plain');
      if (!t || !t.trim()) return;
      ev.preventDefault(); add(t, null, 'pasted cells');
    });
    if (says[key]) box.appendChild(el('p', 'm2-ov-scope', says[key]));
    if (s.say) box.appendChild(el('p', 'm2-ov-say', s.say));
    if (s.loading) { box.appendChild(el('p', 'm2-ov-note', 'Reading the data kept for this map\u2026')); return; }
    var open = s.adding == null ? !s.files.length : s.adding;
    var head = el('div', 'm2-ov-head'), plus = el('button', 'm2-ov-add', '+');
    head.appendChild(el('h4', 'm2-ov-h', 'Datasets'));
    plus.type = 'button'; plus.title = 'Add data'; plus.setAttribute('aria-label', 'Add data'); plus.setAttribute('aria-expanded', String(open));
    if (open) plus.classList.add('m2-ov-on');
    plus.addEventListener('click', function () { s.adding = !open; again(); });
    var signs = el('span', 'm2-ov-signs');
    if (s.files.length) {   // the legend behind its (i), closed until opened
      var ki = el('button', 'm2-ov-key' + (keyOpen ? ' m2-ov-on' : ''));
      ki.type = 'button'; ki.innerHTML = INFO; ki.title = keyOpen ? 'Hide the legend' : 'Legend'; ki.setAttribute('aria-label', 'Legend'); ki.setAttribute('aria-expanded', String(keyOpen));
      ki.addEventListener('click', function () { keyOpen = !keyOpen; again(); });
      signs.appendChild(ki);
    }
    signs.appendChild(plus);
    head.appendChild(signs);
    box.appendChild(head);
    if (open) box.appendChild(dropArea(s, file));
    var o0 = compute(nodes), full = s.ticked.length >= 4;
    var list = el('div', 'm2-ov-list');
    s.files.forEach(function (f) {
      if (!f.table) { list.appendChild(unread(f)); return; }
      f.table.sets.forEach(function (ds, i) { list.appendChild(line(nodes, s, f, i, o0, full)); });
    });
    box.appendChild(list);
    if (s.files.length) scaleMenu(box, s);
    others(box);
    if (s.files.length && keyOpen) strip(box, o0);
  }
  function dropArea(s, file) {   // the area to add a file: the upload arrow (the picker), one line, the formats, pasting
    var drop = el('div', 'm2-ov-drop'), x = el('button', 'm2-ov-drop-x', '\u00D7'), pick = el('button', 'm2-ov-pick');
    x.type = 'button'; x.title = 'Close'; x.setAttribute('aria-label', 'Close');
    x.addEventListener('click', function (ev) { ev.stopPropagation(); s.adding = false; s.pasting = false; again(); });
    pick.type = 'button'; pick.innerHTML = UP; pick.title = 'Choose a file'; pick.setAttribute('aria-label', 'Choose a file');
    pick.addEventListener('click', function (ev) { ev.stopPropagation(); file.click(); });
    drop.appendChild(x); drop.appendChild(pick);
    drop.appendChild(el('span', 'm2-ov-drop-main', 'Drop a file here, or click the arrow to choose one'));
    drop.appendChild(el('span', 'm2-ov-drop-sub', 'Excel, CSV or TSV'));
    if (s.pasting) {
      var ta = el('textarea', 'm2-ov-pastebox'); ta.placeholder = 'Paste cells copied from a spreadsheet'; ta.rows = 3;
      ta.addEventListener('click', function (ev) { ev.stopPropagation(); });
      drop.appendChild(ta); setTimeout(function () { ta.focus(); }, 0);
    } else {
      var p = el('button', 'm2-ov-paste', 'Paste cells instead'); p.type = 'button';
      p.addEventListener('click', function (ev) { ev.stopPropagation(); s.pasting = true; again(); });
      drop.appendChild(p);
    }
    drop.addEventListener('click', function () { file.click(); });
    return drop;
  }
  function isTicked(s, f, i) { return s.ticked.some(function (t) { return t[0] === f.id && t[1] === i; }); }
  function shown(f, i) { var t = f.table.sets[i].title; return /^\s*values?\s*$/i.test(t || '') || !t ? f.name : t; }
  function drawnOf(o, f, i) { return o ? o.sets.filter(function (x) { return x.file === f && x.index === i; })[0] || null : null; }
  // the method in words with its limit, as the menu Scale names it
  function methodWords(m, lg) {
    if (!lg) return m === 'automatic' ? 'fitted' : MENU[m].toLowerCase();
    var L = lg.ends[1], sp = lg.spread;
    var w = sp === 'as given' ? 'as given, \u22121 to 1' : sp === 'linear to p95' ? 'fitted to ' + L + ' (95th percentile)'
      : sp === 'signed log' ? 'signed log to ' + L : sp === 'log' ? 'log scale to ' + L : sp === 'equal shares' ? 'equal shares' : 'fitted to ' + L;
    return w.replace(/(^|[^0-9])-(?=\d)/g, '$1\u2212');
  }
  function line(nodes, s, f, i, o0, full) {   // one dataset: tick, name, its method, the count on this map, ▸; its details
    var t = f.table, ds = t.sets[i], ticked = isTicked(s, f, i), m = methodOf();
    var dx = drawnOf(o0, f, i), mo = dx ? { x: dx, fills: o0.fills, b: o0.sets.indexOf(dx) } : nodes ? matchOf(nodes, f, i, true) : null;
    var x = mo && mo.x, lg = x ? x.legend : null;
    var row = el('div', 'm2-ov-set'), top = el('div', 'm2-ov-line'), lab = el('label'), tick = el('input'), nm = el('span', 'm2-ov-name');
    row.setAttribute('data-file', f.name); row.setAttribute('data-set', String(i));
    if (s.lit === f.id) row.classList.add('m2-ov-lit');
    tick.type = 'checkbox'; tick.checked = ticked; tick.setAttribute('data-set', String(i)); tick.setAttribute('data-file', f.name);
    if (!ticked && full) { tick.disabled = true; row.classList.add('m2-ov-off'); row.title = 'Four at most: untick one'; }
    tick.addEventListener('change', function () {
      if (tick.checked) { if (s.ticked.length < 4) s.ticked.push([f.id, i]); } else s.ticked = s.ticked.filter(function (y) { return !(y[0] === f.id && y[1] === i); });
      save(key); redraw();
    });
    nm.appendChild(el('span', 'm2-ov-title', shown(f, i)));
    nm.title = f.name + (shown(f, i) === f.name ? '' : ': ' + ds.title);
    nm.appendChild(el('span', 'm2-ov-method', lg && !x.scale.stats.n ? 'no value is significant' : methodWords(m, lg)));
    lab.appendChild(tick); lab.appendChild(nm);
    top.appendChild(lab);
    if (x) { var n = el('span', 'm2-ov-n', x.match.matched + ' of ' + t.rows.length); n.title = 'Rows found on this map'; top.appendChild(n); }
    var isOpen = !!(s.line && s.line[0] === f.id && s.line[1] === i), more = el('button', 'm2-ov-more', isOpen ? '\u25BE' : '\u25B8');
    more.type = 'button'; more.setAttribute('aria-expanded', String(isOpen)); more.title = isOpen ? 'Close the details' : 'Details';
    more.setAttribute('aria-label', (isOpen ? 'Close the details of ' : 'Details of ') + shown(f, i));
    more.addEventListener('click', function () { s.line = isOpen ? null : [f.id, i]; save(key); again(); });
    top.appendChild(more);
    row.appendChild(top);
    if (isOpen) row.appendChild(details(nodes, s, f, i, m, x, mo));
    return row;
  }
  // the menu Scale, one for the whole view: every ticked dataset is coloured by it, on one scale (book overlays-scale-3)
  function scaleMenu(box, s) {
    var mine = picked(), auto = viewDefault();
    var sel = el('select', 'm2-ov-scale'), lab = el('label', 'm2-ov-row m2-ov-scalerow', 'Scale ');
    sel.setAttribute('aria-label', 'Scale'); sel.title = 'One scale for every ticked dataset';
    SCALE.forEach(function (k) { var op = el('option', null, MENU[k] + (k === auto ? ' (automatic)' : '')); op.value = k; if (k === (mine || auto)) op.selected = true; sel.appendChild(op); });
    sel.addEventListener('change', function () { s.method = sel.value; ver++; save(key); redraw(); });
    lab.appendChild(sel); box.appendChild(lab);
  }
  function details(nodes, s, f, i, m, x, mo) {   // the legend and its distribution, the value type, significance, the file, the rows not on the map, remove
    var t = f.table, d = el('div', 'm2-ov-details'), lg = x ? x.legend : null;
    if (lg) {
      var fl = dist(d, lg, x, f, i, mo);
      swatches(d, lg); d.appendChild(fl);
      var ul = el('ul', 'm2-ov-lines');
      lg.lines.slice(2).filter(function (l) { return l !== 'faded: not in the data' && l.indexOf('bands, left to right: ') !== 0 && l.indexOf('spread: ') !== 0 && !/^(blue: down|white to red)/.test(l); }).forEach(function (l) { ul.appendChild(el('li', null, l)); });
      if (ul.children.length) d.appendChild(ul);
      var ty = el('p', 'm2-ov-auto'), ch = el('button', 'm2-ov-change', 'change');
      ty.appendChild(document.createTextNode(TYPE_SAYS[x.type] + ' Not right? '));
      ch.type = 'button'; ch.setAttribute('aria-expanded', String(!!f.typing));
      ch.addEventListener('click', function () { f.typing = !f.typing; again(); });
      ty.appendChild(ch); d.appendChild(ty);
      if (f.typing) {
        var tm = el('div', 'm2-ov-types');
        Object.keys(TYPE_MENU).forEach(function (k) {
          var b = el('button', 'm2-ov-type' + (k === x.type ? ' m2-ov-on' : ''), TYPE_MENU[k]); b.type = 'button'; b.setAttribute('data-type', k);
          b.addEventListener('click', function () { f.types = f.types || {}; f.types[i] = k; f.typing = false; ver++; save(key); redraw(); });
          tm.appendChild(b);
        });
        d.appendChild(tm);
      }
      if (t.q || t.p) d.appendChild(el('p', 'm2-ov-sig', 'Significance: ' + lg.lines[1].replace(/^significant: /, '') + ' (' + (t.q ? 'q' : 'p') + ' column)'));
    }
    var from = el('p', 'm2-ov-from'), fn = el('span', 'm2-ov-fname');
    fn.appendChild(document.createTextNode('From ')); fn.appendChild(el('b', null, f.name));
    fn.appendChild(document.createTextNode(', ' + t.rows.length + ' rows' + (t.q ? ', q values' : t.p ? ', p values' : '')));
    from.appendChild(fn); d.appendChild(from);
    if (t.texts.length > 1) {
      var ns = el('select', 'm2-ov-names'), used = f.names != null ? f.names : f.used != null ? f.used : t.names;
      ns.setAttribute('aria-label', 'Names column');
      t.texts.forEach(function (c) { var op = el('option', null, t.titles[c] || ('column ' + (c + 1))); op.value = String(c); if (c === used) op.selected = true; ns.appendChild(op); });
      ns.addEventListener('change', function () { f.names = Number(ns.value); ver++; save(key); redraw(); });
      var nl = el('label', 'm2-ov-row', 'Names column '); nl.appendChild(ns); d.appendChild(nl);
    }
    if (x) {
      var mm = x.match, off = t.rows.length - mm.matched;
      var c = el('button', 'm2-ov-count', off ? off + (off === 1 ? ' row' : ' rows') + ' not on this map' : 'Every row found an element');
      c.type = 'button'; c.setAttribute('aria-expanded', String(!!f.open[i]));
      c.addEventListener('click', function () { f.open[i] = !f.open[i]; again(); });
      d.appendChild(c);
      if (f.open[i]) {
        var lost = el('ul', 'm2-ov-lost');
        mm.unmatched.forEach(function (r) { lost.appendChild(el('li', null, (t.rows[r].name || '(no name)') + ': not on this map')); });
        mm.missing.forEach(function (r) { lost.appendChild(el('li', null, (t.rows[r].name || '(no name)') + ': no value')); });
        mm.dates.forEach(function (r) { lost.appendChild(el('li', null, t.rows[r].name + ': a date, as spreadsheets turn some gene names into one')); });
        if (!lost.children.length) lost.appendChild(el('li', null, 'Every row found an element.'));
        d.appendChild(lost);
      }
    }
    var more = t.sets.length - 1, rm = el('button', 'm2-ov-remove', 'Remove ' + f.name + (more ? ' and its ' + (more === 1 ? 'other dataset' : more + ' other datasets') : ''));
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
    var t = f.table, v = C.transform(t.sets[i].values, x.type), sig = C.significant(v, { q: t.q, p: t.p });
    v.forEach(function (y, r) {
      if (y == null) return;
      var c = C.COLOURS[6];
      if (sig[r]) { var st = x.scale.stepOf(y); if (x.type === 'level') st = Math.abs(st); c = C.COLOURS[6 + st]; }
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
    var row = el('div', 'm2-ov-set m2-ov-unread'), p = el('p', 'm2-ov-say', f.name + ': kept, not read again (' + f.err + ')'), rm = el('button', 'm2-ov-remove', 'Remove ' + f.name);
    row.setAttribute('data-file', f.name);
    rm.type = 'button'; rm.addEventListener('click', function () { remove(f); });
    row.appendChild(p); row.appendChild(rm);
    return row;
  }
  // the datasets kept under the other keys of this page (other folders, maps in no folder, the old one set of the site):
  // listed so none is lost, each added here by a click (a copy; the other key keeps its own)
  var otherRecs = { at: '', list: [] };
  function others(box) {
    var ks = listed().filter(function (k) { return k !== key; });
    if (!ks.length) return;
    var stamp = ver + '|' + key + '|' + ks.join(',');
    if (otherRecs.at !== stamp) {
      otherRecs.at = stamp; otherRecs.list = [];
      Promise.all(ks.map(function (k) { return idb('readonly', function (o) { return o.get(location.pathname + '|' + k); }).then(function (r) { return [k, r]; }, function () { return [k, null]; }); })).then(function (rs) {
        if (otherRecs.at !== stamp) return;
        rs.forEach(function (x) { ((x[1] && x[1].files) || []).forEach(function (f) { otherRecs.list.push({ key: x[0], f: f }); }); });
        if (otherRecs.list.length) again();
      });
    }
    var here = S().files.map(function (f) { return f.name; }), list = otherRecs.list.filter(function (o) { return here.indexOf(o.f.name) < 0; });
    if (!list.length) return;
    var det = el('details', 'm2-ov-others'), sm = el('summary', null, 'Kept for other folders (' + list.length + ')');
    det.appendChild(sm); det.open = !!S().othersOpen;
    det.addEventListener('toggle', function () { S().othersOpen = det.open; });
    list.forEach(function (o) {
      var r = el('div', 'm2-ov-other'), where = o.key === OLD ? 'kept before the folders' : /^map:/.test(o.key) ? 'a map in no folder' : o.key.replace(/^folder:/, '');
      r.appendChild(el('span', null, o.f.name + ' (' + where + ')'));
      var b = el('button', 'm2-ov-addhere', 'Add here'); b.type = 'button';
      b.addEventListener('click', function () { add(o.f.src, o.f.name, o.f.name); });
      r.appendChild(b); det.appendChild(r);
    });
    box.appendChild(det);
  }
  function swatches(box, lg) {
    var sw = el('div', 'm2-ov-swatches');
    lg.colours.forEach(function (c) { var sp = el('span'); sp.style.background = c; sw.appendChild(sp); });
    box.appendChild(sw);
    var ends = el('div', 'm2-ov-ends'), minus = function (v) { return v == null ? '' : String(v).replace(/^-/, '\u2212'); };
    [minus(lg.ends[0]), lg.colours.length === 13 ? '0' : '', minus(lg.ends[1]) + (lg.beyond ? ' \u25B2' : '')].forEach(function (v) { ends.appendChild(el('span', null, v)); });
    box.appendChild(ends);
  }
  function strip(box, o) {   // the legend, under the list while the (i) is open: the colours once per scale with their
    // end numbers, named by their datasets when they differ, the bands named (two or more ticked), the faded key
    var st = el('div', 'm2-ov-strip');
    if (!o) { st.appendChild(el('p', 'm2-ov-note', 'Tick a dataset to draw it.')); box.appendChild(st); return; }
    var groups = [];
    o.sets.forEach(function (x) {
      var k = x.legend.colours.length + '|' + x.legend.ends.join('|') + '|' + x.legend.beyond, g = groups.filter(function (y) { return y.k === k; })[0];
      if (g) g.names.push(shown(x.file, x.index)); else groups.push({ k: k, lg: x.legend, names: [shown(x.file, x.index)] });
    });
    groups.forEach(function (g) { if (groups.length > 1) st.appendChild(el('p', 'm2-ov-lgt', g.names.join(', '))); swatches(st, g.lg); });
    if (o.sets.length > 1) st.appendChild(el('p', 'm2-ov-bands', 'Bands, left to right: ' + o.sets.map(function (x) { return shown(x.file, x.index); }).join(', ')));
    var fd = el('p', 'm2-ov-faded'); fd.appendChild(el('span')); fd.appendChild(document.createTextNode('faded: not in the data'));
    st.appendChild(fd);
    // the method line, to copy into a paper's methods (one per value type, as amounts keep their own end)
    var said = {};
    o.sets.forEach(function (x) { var w = x.legend && x.legend.method; if (w && !said[w]) { said[w] = 1; st.appendChild(el('p', 'm2-ov-methodline', w)); } });
    box.appendChild(st);
  }
  var css = document.createElement('style');
  css.textContent = '.m2-ov-head { display: flex; align-items: center; justify-content: space-between; margin: 8px 0 4px; } .m2-info .m2-ov-head .m2-ov-h { margin: 0; text-transform: none; }' +
    '.m2-ov-add { border: 0; background: none; color: inherit; font: inherit; font-size: 18px; line-height: 1; width: 24px; height: 24px; border-radius: 50%; cursor: pointer; padding: 0; }' +
    '.m2-ov-add:hover, .m2-ov-add:focus-visible { background: rgba(0,0,0,.07); } .m2-ov-add.m2-ov-on { color: #1a73e8; }' +
    '.m2-ov-signs { display: flex; align-items: center; gap: 2px; } .m2-ov-key { border: 0; background: none; color: var(--m2-sign-hover, #80868b); width: 24px; height: 24px; border-radius: 4px; cursor: pointer; padding: 4px; display: flex; align-items: center; justify-content: center; }' +
    '.m2-ov-key:hover, .m2-ov-key:focus-visible, .m2-ov-key.m2-ov-on { background: var(--m2-soft, #f1f3f4); } .m2-ov-key.m2-ov-on { color: var(--m2-sign-on, #70757a); }' +
    '.m2-ov-lgt { margin: 6px 0 0; font-size: 11px; opacity: .72; }' +
    '.m2-ov-drop { position: relative; border: 1px dashed #a6a6a6; border-radius: 6px; padding: 14px 10px 10px; min-height: 100px; text-align: center; cursor: pointer; margin: 2px 0 10px; }' +
    '.m2-ov-drop-x { position: absolute; top: 2px; right: 4px; border: 0; background: none; color: inherit; font: inherit; font-size: 16px; line-height: 1; padding: 2px; cursor: pointer; opacity: .6; } .m2-ov-drop-x:hover { opacity: 1; }' +
    '.m2-ov-pick { display: block; margin: 0 auto 6px; width: 44px; height: 44px; border: 0; border-radius: 50%; background: none; color: inherit; cursor: pointer; padding: 8px; }' +
    '.m2-ov-pick:hover, .m2-ov-pick:focus-visible { background: rgba(0,0,0,.07); }' +
    '.m2-ov-drop-main, .m2-ov-drop-sub { display: block; } .m2-ov-drop-sub { font-size: 11px; opacity: .6; margin-top: 3px; }' +
    '.m2-ov-paste { border: 0; background: none; color: inherit; font: inherit; font-size: 11px; text-decoration: underline; cursor: pointer; padding: 0; margin-top: 6px; opacity: .8; }' +
    '.m2-ov-pastebox { display: block; width: 100%; box-sizing: border-box; margin-top: 6px; font: inherit; font-size: 11px; resize: vertical; }' +
    '.m2-ov-over .m2-ov-drop, .m2-ov-drop:hover { background: rgba(0,0,0,.03); } .m2-ov-over .m2-ov-drop { border: 1px solid #1a73e8; background: rgba(26,115,232,.06); }' +
    '.m2-ov-h { text-transform: none; }' +
    '.m2-ov-note { margin: 4px 0; }' +
    '.m2-ov-scope { margin: 0 0 6px; font-size: 12px; opacity: .72; }' +
    '.m2-ov-say { color: #b3261e; margin: 4px 0; }' +
    '.m2-ov-set { margin: 2px -4px; padding: 3px 4px; border-radius: 4px; transition: background .6s; } .m2-ov-lit { background: rgba(26,115,232,.1); }' +
    '.m2-ov-line { display: flex; align-items: flex-start; gap: 6px; } .m2-ov-line label { flex: 1; min-width: 0; display: flex; gap: 6px; cursor: pointer; } .m2-ov-line input { margin: 2px 0 0; flex: none; }' +
    '.m2-ov-off .m2-ov-line label { opacity: .5; cursor: default; }' +
    '.m2-ov-name { min-width: 0; } .m2-ov-title { display: block; overflow-wrap: anywhere; } .m2-ov-method { display: block; font-size: 11px; opacity: .6; }' +
    '.m2-ov-n { flex: none; font-size: 11px; opacity: .72; margin-top: 1px; white-space: nowrap; }' +
    '.m2-ov-more { flex: none; border: 0; background: none; color: inherit; font: inherit; font-size: 12px; line-height: 1; width: 18px; height: 18px; padding: 0; cursor: pointer; opacity: .7; border-radius: 3px; } .m2-ov-more:hover, .m2-ov-more:focus-visible { opacity: 1; background: rgba(0,0,0,.07); }' +
    '.m2-ov-details { margin: 6px 0 4px 20px; font-size: 12px; } .m2-ov-details .m2-ov-row { display: block; margin: 0 0 3px; } .m2-ov-scale, .m2-ov-names { font: inherit; font-size: 11px; width: 100%; max-width: 100%; box-sizing: border-box; }' +
    '.m2-ov-auto { margin: 0 0 6px; font-size: 11px; opacity: .6; }' +
    '.m2-ov-from { margin: 6px 0 3px; overflow-wrap: anywhere; } .m2-ov-from b { font-weight: 600; }' +
    '.m2-ov-count, .m2-ov-remove { display: block; margin: 3px 0 0; padding: 0; border: 0; background: none; font: inherit; font-size: 12px; color: inherit; text-decoration: underline; cursor: pointer; text-align: left; }' +
    '.m2-ov-remove { margin-top: 6px; opacity: .8; } .m2-ov-remove:hover { opacity: 1; }' +
    '.m2-ov-lost { margin: 4px 0; padding: 0; list-style: none; font-size: 12px; }' +
    '.m2-ov-swatches { display: flex; height: 12px; margin: 4px 0 2px; } .m2-ov-swatches span { flex: 1; }' +
    '.m2-ov-ends { display: flex; justify-content: space-between; font-size: 11px; }' +
    '.m2-ov-lines { margin: 4px 0; padding: 0; list-style: none; font-size: 11px; opacity: .8; }' +
    '.m2-ov-dist { display: flex; align-items: flex-end; height: 17px; margin: 8px 0 1px; } .m2-ov-dist span { flex: 1; margin: 0 1px; }' +
    '.m2-ov-distline { margin: 2px 0 0; font-size: 11px; opacity: .6; cursor: help; }' +
    '.m2-ov-change { border: 0; background: none; color: inherit; font: inherit; padding: 0; text-decoration: underline; cursor: pointer; }' +
    '.m2-ov-types { display: flex; gap: 4px; flex-wrap: wrap; margin: 0 0 6px; } .m2-ov-type { border: 1px solid #c8c8c8; border-radius: 3px; background: none; color: inherit; font: inherit; font-size: 11px; padding: 1px 6px; cursor: pointer; } .m2-ov-type.m2-ov-on { border-color: #1a73e8; color: #1a73e8; }' +
    '.m2-ov-sig { margin: 0 0 6px; font-size: 11px; }' +
    '.m2-ov-others { margin: 10px 0 0; font-size: 12px; } .m2-ov-others summary { cursor: pointer; } .m2-ov-other { display: flex; gap: 6px; justify-content: space-between; margin: 3px 0; } .m2-ov-other span { min-width: 0; overflow-wrap: anywhere; }' +
    '.m2-ov-addhere { border: 0; background: none; color: inherit; font: inherit; text-decoration: underline; cursor: pointer; padding: 0; flex: none; }' +
    '.m2-ov-scalerow { margin: 8px 0 0; font-size: 12px; } .m2-ov-methodline { margin: 4px 0 0; font-size: 11px; opacity: .75; user-select: text; }' +
    '.m2-ov-strip { margin: 10px 0 0; padding-top: 6px; border-top: 1px solid rgba(0,0,0,.08); } .m2-ov-bands { margin: 4px 0 0; font-size: 11px; }' +
    '.m2-ov-faded { font-size: 11px; margin: 4px 0; } .m2-ov-faded span { display: inline-block; width: 12px; height: 10px; border: 1px solid ' + FADED + '; margin-right: 6px; vertical-align: -1px; }' +
    '.m2-ov-data { margin: 0; padding: 0; list-style: none; } .m2-ov-data span { display: inline-block; width: 12px; height: 12px; margin-right: 8px; vertical-align: -1px; border: 1px solid ' + FADED + '; }' +
    '.m2-ov-data li { margin: 2px 0; }';
  document.head.appendChild(css);
  window.ViewerOverlay = { on: on, paint: paint, values: values, panel: panel, use: use, keyOf: keyOf, KEY: KEY };
})();
