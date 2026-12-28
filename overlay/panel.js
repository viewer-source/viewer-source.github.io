// Overlays in the viewer's view mode: the panel (add data, the data sets, the unmatched rows, the legend), the map's
// picture drawn with the data, and a clicked element's values. The core (table.js, match.js, colour.js, overlay.js) is
// loaded before this file. Nothing read is sent anywhere: the files added are kept in this browser under a key the page
// gives (IndexedDB atlas-overlays; the keys with data listed under localStorage atlas-overlays:<page>) and come back
// on the next visit, ticked as they were left, one set per top folder (keyOf), every file added kept beside the others until removed with its x;
// nothing is written into a map file
// (the drawing changes a copy of the picture only).
//   ViewerOverlay.keyOf(group, mapKey) -> { key, say }: the key a map's data sets are kept under, its top folder's
//     (folder:<the first part of group>) or, for a map in no folder, its own (map:<mapKey>), and the panel's line
//   ViewerOverlay.use(key, say) -> Promise of true when the map key's kept data sets were read from this browser and some are ticked (the
//     page draws the map again); the map's data sets are those of the key from the call on; say: the panel's line
//   ViewerOverlay.KEY: the localStorage key of the list of maps with data (the page loads this code for them)
//   ViewerOverlay.on() -> true while a data set is ticked
//   ViewerOverlay.paint(svgText, nodes) -> the picture's text drawn with the ticked data sets (unchanged when none is)
//     nodes: the map's click data ([{ label, class, box [x, y, w, h], props [[name, value]] }]), joined to the
//     picture's elements (g[data-n], their main shape c-<kind>) by the box of that shape, of a multimer's copies together
//     or of the whole element
//   ViewerOverlay.values(nodes, node) -> [{ title, text, colour }] a node's value in each ticked data set
//   ViewerOverlay.panel(box, env) fills box with the Overlays panel
//     env: { nodes() -> the map's click data or null, editing() -> true in edit mode, redraw() redraws the map,
//            again() fills the panel again }
// The drawing: an element in no drawn data set faded (no fill, border and labels grey); a measured one filled on its main
// shape (a multimer's copies too) by its state, its state variables and units white, its labels black; several data
// sets in equal vertical bands, left to right in the panel's order; compartments without their fill; processes and
// lines untouched.
(function () {
  'use strict';
  var T = window.FreshOverlayTable, O = window.FreshOverlay, C = window.FreshOverlayColour, M = window.FreshOverlayMatch;
  var FADED = C.FADED, SVGNS = 'http://www.w3.org/2000/svg';
  var ELEMENT = { protein: 1, hlprotein: 1, complex: 1, metabolite: 1, gene: 1 };
  var NOT_DATA = /process|association|dissociation/i;
  // per map: its files ({ id, name, src: the bytes or the pasted text, table, names: the names column chosen or null,
  // used: the one used, open: the data sets whose unmatched rows are shown }) and its ticked data sets [file id, set]
  var maps = {}, key = '', env = null, ver = 0, says = {};
  var KEY = 'atlas-overlays:' + location.pathname, DB = 'atlas-overlays';
  function S(k) { k = k == null ? key : k; return maps[k] || (maps[k] = { files: [], ticked: [], say: '', next: 1 }); }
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
  function save(k) {   // the map's files and ticks kept in this browser, or let go when it has none
    var s = S(k), id = location.pathname + '|' + k, ks = listed().filter(function (x) { return x !== k; });
    if (s.files.length) ks.push(k);
    try { if (ks.length) localStorage.setItem(KEY, JSON.stringify(ks)); else localStorage.removeItem(KEY); } catch (e) {}
    var rec = { files: s.files.map(function (f) { return { name: f.name, src: f.src, names: f.names }; }),
      ticked: s.ticked.map(function (t) { return [s.files.indexOf(fileOf(s, t[0])), t[1]]; }) };
    return idb('readwrite', function (o) { return s.files.length ? o.put(rec, id) : o['delete'](id); }).catch(function () {
      s.say = 'The data could not be kept in this browser: it stays until the page closes'; again();
    });
  }
  function keyOf(group, mapKey) {
    var top = String(group || '').split('/')[0].trim();
    return top ? { key: 'folder:' + top, say: 'For every map in ' + top } : { key: 'map:' + (mapKey == null ? '' : mapKey), say: 'For this map only' };
  }
  var OLD = 'all';   // the one set of the whole page kept before the files went per top folder
  function moveOld(k) {   // the old set given, once, to the first key used after the change
    var ks = listed();
    if (k === OLD || ks.indexOf(OLD) < 0 || ks.indexOf(k) >= 0) return Promise.resolve();
    var from = location.pathname + '|' + OLD;
    return idb('readwrite', function (o) {
      var q = o.get(from);
      q.onsuccess = function () { if (q.result) o.put(q.result, location.pathname + '|' + k); o['delete'](from); };
      return null;
    }).then(function () {
      var now = listed().filter(function (x) { return x !== OLD && x !== k; }); now.push(k);
      try { localStorage.setItem(KEY, JSON.stringify(now)); } catch (e) {}
    }, function () {});
  }
  function use(k, say) {
    k = k == null ? '' : String(k);
    if (say != null) says[k] = say;
    if (k === key && maps[k]) return Promise.resolve(false);
    key = k; memo = { nodes: null, key: '', o: null };
    var old = !maps[k] && k !== OLD && listed().indexOf(OLD) >= 0 && listed().indexOf(k) < 0;
    if (!old && (maps[k] || listed().indexOf(k) < 0)) { S(k); return Promise.resolve(false); }   // nothing to read: the map is drawn as it is put on screen
    var s = S(k);
    s.loading = (old ? moveOld(k) : Promise.resolve()).then(function () { return read(k, s); });
    return s.loading.then(function (v) { s.loading = null; if (k === key) again(); return v; });
  }
  function read(k, s) {   // the key's files and ticks kept in this browser, read into s
    return idb('readonly', function (o) { return o.get(location.pathname + '|' + k); }).then(function (rec) {
      if (!rec || !rec.files) return false;
      return Promise.all(rec.files.map(function (f) { return T.read(f.src, f.name).then(function (r) { return r.ok ? r.table : null; }, function () { return null; }); })).then(function (ts) {
        var ids = [];
        rec.files.forEach(function (f, i) {
          if (!ts[i]) { ids.push(null); return; }
          var id = s.next++; ids.push(id);
          s.files.push({ id: id, name: f.name, src: f.src, table: ts[i], names: f.names == null ? null : f.names, open: {} });
        });
        s.ticked = (rec.ticked || []).filter(function (t) { return ids[t[0]] != null; }).map(function (t) { return [ids[t[0]], t[1]]; }).slice(0, 4);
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
  var memo = { nodes: null, key: '', o: null };
  // the ticked data sets drawn: each file's computed apart (a scale shared within a file), joined in the order ticked
  function compute(nodes) {
    if (!on() || !nodes) return null;
    var s = S(), mk = key + '|' + ver + '|' + JSON.stringify(s.ticked) + '|' + s.files.map(function (f) { return f.id + ':' + f.names; }).join(',');
    if (memo.nodes === nodes && memo.key === mk) return memo.o;
    var o = null;
    try {
      var d = drawing(nodes), per = {}, sets = [], fills = {}, first = null, n = s.ticked.length;
      s.ticked.forEach(function (t, b) { (per[t[0]] = per[t[0]] || []).push([t[1], b]); });
      Object.keys(per).forEach(function (fid) {
        var f = fileOf(s, Number(fid)), list = per[fid];
        var r = O.compute(f.table, list.map(function (x) { return x[0]; }), d, { names: f.names == null ? undefined : f.names });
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
  function matchOf(nodes, f, i) {   // one data set's matching on this map, for its count
    try { return O.compute(f.table, [i], drawing(nodes), { names: f.names == null ? undefined : f.names }).sets[0]; } catch (e) { return null; }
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
  // the picture's elements, each with its main shapes and boxes; the click data's nodes joined to them by box
  function elements(svg, nodes) {
    var out = [];
    Array.prototype.forEach.call(svg.querySelectorAll('g[data-n]'), function (g) {
      var cs = own(g, '[class^="c-"], [class*=" c-"]'), role = cs.length ? roleOf(cs[0]) : '';
      if (role === 'compartment') { out.push({ g: g, role: role }); return; }
      if (!ELEMENT[role]) return;
      var main = cs.filter(function (x) { return roleOf(x) === role; }), boxes = main.map(rootBox).filter(Boolean), whole = rootBox(g);
      if (boxes.length > 1) boxes.push(union(boxes));   // a multimer: the click data's box spans its copies
      if (whole) boxes.push(whole);
      out.push({ g: g, role: role, main: main, boxes: boxes, node: null });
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
        shapes.forEach(function (x) { if (filled(x)) set(x, 'fill', 'none'); if (stroked(x)) set(x, 'stroke', FADED); });
        texts.forEach(function (t) { set(t, 'fill', FADED); own2(t).forEach(function (sp) { set(sp, 'fill', FADED); }); });
        return;
      }
      g.setAttribute('data-ov', 'on');
      var bodies = e.main;
      shapes.forEach(function (x) { if (bodies.indexOf(x) < 0 && filled(x)) set(x, 'fill', o.units); });
      texts.forEach(function (t) { set(t, 'fill', o.label); own2(t).forEach(function (sp) { set(sp, 'fill', o.label); }); });
      bodies.forEach(function (x, bi) {
        x.setAttribute('data-ov-body', '');
        if (fills.length === 1) { set(x, 'fill', fills[0] || 'none'); return; }
        var b = x.getBBox(), id = 'ov-clip-' + (n++), cp = document.createElementNS(SVGNS, 'clipPath'), shape = x.cloneNode(false);
        cp.setAttribute('id', id); shape.removeAttribute('data-ov-body'); shape.removeAttribute('class'); cp.appendChild(shape); defs.appendChild(cp);
        var band = document.createElementNS(SVGNS, 'g'); band.setAttribute('clip-path', 'url(#' + id + ')');
        fills.forEach(function (f, i) {
          var r = document.createElementNS(SVGNS, 'rect'), w = b.width / fills.length;
          r.setAttribute('x', b.x + i * w); r.setAttribute('y', b.y); r.setAttribute('width', w); r.setAttribute('height', b.height);
          r.setAttribute('fill', f || 'none'); r.setAttribute('stroke', 'none');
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
        var label = nameOf(e.g), b = rootBox(e.g);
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
  // a file added beside those already there; its first data set ticked while fewer than four are
  function add(input, name, from) {
    var k = key;
    return T.read(input, name).then(function (r) {
      var s = S(k);
      if (!r.ok) { s.say = r.message; again(); return; }
      var f = { id: s.next++, name: from, src: input, table: r.table, names: null, open: {} };
      s.say = ''; s.files.push(f);
      if (r.table.sets.length && s.ticked.length < 4) s.ticked.push([f.id, 0]);
      ver++; save(k); if (k === key) redraw();
    }, function (e) { S(k).say = 'Not read: ' + e.message; again(); });
  }
  function remove(f) {
    var s = S();
    s.files = s.files.filter(function (x) { return x !== f; });
    s.ticked = s.ticked.filter(function (t) { return t[0] !== f.id; });
    ver++; save(key); redraw();
  }
  function addFile(f) { if (f) f.arrayBuffer().then(function (b) { return add(new Uint8Array(b), f.name, f.name); }); }
  function redraw() { memo = { nodes: null, key: '', o: null }; if (env) { env.redraw(); env.again(); } }
  function again() { if (env) env.again(); }
  function panel(box, e) {
    env = e;
    var nodes = withPic(e.nodes()), s = S();
    if (e.editing()) box.appendChild(el('p', 'm2-ov-note', 'Shown in view mode.'));
    var drop = el('div', 'm2-ov-drop'), file = el('input');
    file.type = 'file'; file.accept = '.xlsx,.csv,.tsv,.txt'; file.className = 'm2-ov-file'; file.hidden = true;
    drop.tabIndex = 0; drop.setAttribute('role', 'button');
    drop.appendChild(el('span', 'm2-ov-drop-main', 'Add data: drop a file here or click to choose'));
    drop.appendChild(el('span', 'm2-ov-drop-sub', 'Excel, CSV or TSV, one file at a time'));
    drop.appendChild(file);
    drop.addEventListener('click', function () { file.click(); });
    drop.addEventListener('keydown', function (ev) { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); file.click(); } });
    file.addEventListener('click', function (ev) { ev.stopPropagation(); });
    file.addEventListener('change', function () { addFile(file.files[0]); file.value = ''; });
    drop.addEventListener('dragover', function (ev) { ev.preventDefault(); drop.classList.add('m2-ov-over'); });
    drop.addEventListener('dragleave', function () { drop.classList.remove('m2-ov-over'); });
    drop.addEventListener('drop', function (ev) { ev.preventDefault(); drop.classList.remove('m2-ov-over'); addFile(ev.dataTransfer && ev.dataTransfer.files[0]); });
    box.addEventListener('paste', function (ev) {
      var t = ev.clipboardData && ev.clipboardData.getData('text/plain');
      if (!t || !t.trim()) return;
      ev.preventDefault(); add(t, null, 'pasted cells');
    });
    box.appendChild(drop);
    if (says[key]) box.appendChild(el('p', 'm2-ov-scope', says[key]));
    if (s.say) box.appendChild(el('p', 'm2-ov-say', s.say));
    if (s.loading) { box.appendChild(el('p', 'm2-ov-note', 'Reading the data kept for this map\u2026')); return; }
    if (!s.files.length) return;   // nothing loaded: the box to add data alone
    box.appendChild(el('h4', 'm2-ov-h', 'Data sets'));
    var o0 = compute(nodes), full = s.ticked.length >= 4;
    s.files.forEach(function (f) { fileRows(box, nodes, s, f, o0, full); });
    legendRows(box, nodes);
  }
  function isTicked(s, f, i) { return s.ticked.some(function (t) { return t[0] === f.id && t[1] === i; }); }
  function fileRows(box, nodes, s, f, o0, full) {   // one file: its name, rows and remove button, its names column, its data sets
    var t = f.table, from = el('div', 'm2-ov-from'), nm = el('span', 'm2-ov-fname');
    nm.appendChild(el('b', null, f.name));
    nm.appendChild(document.createTextNode(' ' + t.rows.length + ' rows' + (t.q ? ', q values' : t.p ? ', p values' : '')));
    from.appendChild(nm);
    var x = el('button', 'm2-ov-remove', '\u00D7'); x.type = 'button'; x.title = 'Remove ' + f.name; x.setAttribute('aria-label', 'Remove ' + f.name);
    x.addEventListener('click', function () { remove(f); });
    from.appendChild(x);
    box.appendChild(from);
    if (t.texts.length > 1) {
      var sel = el('select', 'm2-ov-names'), used = f.names != null ? f.names : f.used != null ? f.used : t.names;
      sel.setAttribute('aria-label', 'Names column');
      t.texts.forEach(function (c) { var op = el('option', null, t.titles[c] || ('column ' + (c + 1))); op.value = String(c); if (c === used) op.selected = true; sel.appendChild(op); });
      sel.addEventListener('change', function () { f.names = Number(sel.value); ver++; save(key); redraw(); });
      var lab = el('label', 'm2-ov-row', 'Names column '); lab.appendChild(sel); box.appendChild(lab);
    }
    t.sets.forEach(function (ds, i) {
      var ticked = isTicked(s, f, i), row = el('div', 'm2-ov-set'), lab = el('label'), tick = el('input');
      tick.type = 'checkbox'; tick.checked = ticked; tick.setAttribute('data-set', String(i)); tick.setAttribute('data-file', f.name);
      if (!ticked && full) { tick.disabled = true; row.classList.add('m2-ov-off'); row.title = 'Four at most: untick one'; }
      tick.addEventListener('change', function () {
        if (tick.checked) { if (s.ticked.length < 4) s.ticked.push([f.id, i]); } else s.ticked = s.ticked.filter(function (x) { return !(x[0] === f.id && x[1] === i); });
        save(key); redraw();
      });
      lab.appendChild(tick); lab.appendChild(document.createTextNode(' ' + ds.title + ' '));
      lab.appendChild(el('span', 'm2-ov-type', C.valueType(ds.values)));
      row.appendChild(lab);
      var m = nodes ? matchOf(nodes, f, i) : null;
      if (m) {
        var c = el('button', 'm2-ov-count', m.legend.counts); c.type = 'button'; c.setAttribute('aria-expanded', !!f.open[i]);
        c.addEventListener('click', function () { f.open[i] = !f.open[i]; again(); });
        row.appendChild(c);
        if (f.open[i]) {
          var ul = el('ul', 'm2-ov-lost'), mm = m.match;
          mm.unmatched.forEach(function (r) { ul.appendChild(el('li', null, (t.rows[r].name || '(no name)') + ': not on this map')); });
          mm.missing.forEach(function (r) { ul.appendChild(el('li', null, (t.rows[r].name || '(no name)') + ': no value')); });
          mm.dates.forEach(function (r) { ul.appendChild(el('li', null, t.rows[r].name + ': a date, as spreadsheets turn some gene names into one')); });
          if (!ul.children.length) ul.appendChild(el('li', null, 'Every row found an element.'));
          row.appendChild(ul);
        }
      }
      box.appendChild(row);
    });
  }
  function legendRows(box, nodes) {
    box.appendChild(el('h4', 'm2-ov-h', 'Legend'));
    var o = compute(nodes);
    if (!o) { box.appendChild(el('p', 'm2-ov-note', 'Tick a data set to draw it.')); return; }
    var shown = {};
    o.sets.forEach(function (x) {
      var lg = x.legend;
      if (!shown[x.type]) {
        shown[x.type] = 1;
        var sw = el('div', 'm2-ov-swatches');
        lg.colours.forEach(function (c) { var s = el('span'); s.style.background = c; sw.appendChild(s); });
        box.appendChild(sw);
        var ends = el('div', 'm2-ov-ends');
        [lg.ends[0] == null ? '' : lg.ends[0], lg.colours.length === 13 ? '0' : '', lg.ends[1] + (lg.beyond ? ' \u25B2' : '')].forEach(function (s) { ends.appendChild(el('span', null, s)); });
        box.appendChild(ends);
      }
      if (o.sets.length > 1) box.appendChild(el('p', 'm2-ov-lgt', x.title));
      var ul = el('ul', 'm2-ov-lines');
      lg.lines.filter(function (l) { return l !== 'faded: not in the data'; }).forEach(function (l) { ul.appendChild(el('li', null, l)); });
      box.appendChild(ul);
    });
    var fd = el('p', 'm2-ov-faded'); fd.appendChild(el('span')); fd.appendChild(document.createTextNode('faded: not in the data'));
    box.appendChild(fd);
  }
  var css = document.createElement('style');
  css.textContent = '.m2-ov-drop { border: 1px dashed #a6a6a6; border-radius: 4px; padding: 12px; text-align: center; cursor: pointer; margin: 4px 0 8px; }' +
    '.m2-ov-drop-main, .m2-ov-drop-sub { display: block; } .m2-ov-drop-sub { font-size: 11px; opacity: .72; margin-top: 3px; }' +
    '.m2-ov-drop:hover, .m2-ov-drop.m2-ov-over, .m2-ov-drop:focus-visible { background: rgba(0,0,0,.05); }' +
    '.m2-ov-h { text-transform: none; }' +
    '.m2-ov-note { margin: 4px 0; }' +
    '.m2-ov-scope { margin: 0 0 6px; font-size: 12px; opacity: .72; }' +
    '.m2-ov-say { color: #b3261e; margin: 4px 0; }' +
    '.m2-ov-from { margin: 10px 0 4px; display: flex; align-items: flex-start; gap: 6px; } .m2-ov-fname { flex: 1; min-width: 0; overflow-wrap: anywhere; } .m2-ov-from b { font-weight: 600; }' +
    '.m2-ov-remove { border: 0; background: none; color: inherit; font: inherit; font-size: 16px; line-height: 1; padding: 0 2px; cursor: pointer; opacity: .6; } .m2-ov-remove:hover, .m2-ov-remove:focus-visible { opacity: 1; }' +
    '.m2-ov-set { margin: 6px 0; } .m2-ov-set label { display: block; cursor: pointer; } .m2-ov-off label { opacity: .5; cursor: default; }' +
    '.m2-ov-type { font-size: 12px; }' +
    '.m2-ov-count { display: block; margin: 0 0 0 22px; padding: 0; border: 0; background: none; font: inherit; font-size: 12px; color: inherit; text-decoration: underline; cursor: pointer; }' +
    '.m2-ov-lost { margin: 4px 0 4px 22px; padding: 0; list-style: none; font-size: 12px; }' +
    '.m2-ov-swatches { display: flex; height: 14px; margin: 6px 0 2px; } .m2-ov-swatches span { flex: 1; }' +
    '.m2-ov-ends { display: flex; justify-content: space-between; font-size: 12px; }' +
    '.m2-ov-lines { margin: 6px 0; padding: 0; list-style: none; font-size: 12px; }' +
    '.m2-ov-lgt { margin: 8px 0 0; }' +
    '.m2-ov-faded { font-size: 12px; margin: 4px 0; } .m2-ov-faded span { display: inline-block; width: 12px; height: 10px; border: 1px solid ' + FADED + '; margin-right: 6px; vertical-align: -1px; }' +
    '.m2-ov-data { margin: 0; padding: 0; list-style: none; } .m2-ov-data span { display: inline-block; width: 12px; height: 12px; margin-right: 8px; vertical-align: -1px; border: 1px solid ' + FADED + '; }' +
    '.m2-ov-data li { margin: 2px 0; }';
  document.head.appendChild(css);
  window.ViewerOverlay = { on: on, paint: paint, values: values, panel: panel, use: use, keyOf: keyOf, KEY: KEY };
})();
