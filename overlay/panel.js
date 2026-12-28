// Overlays in the viewer's view mode: the panel (add data, the data sets, the unmatched rows, the legend), the map's
// picture drawn with the data, and a clicked element's values. The core (table.js, match.js, colour.js, overlay.js) is
// loaded before this file. Nothing read is sent anywhere: the data stays in the page and is forgotten when it closes;
// nothing is written into a map file (the drawing changes a copy of the picture only).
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
  var st = { table: null, from: '', ticked: [], names: null, say: '', open: {} };
  var env = null;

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
  function on() { return !!(st.table && st.ticked.length); }
  var memo = { nodes: null, key: '', o: null };
  function compute(nodes) {
    if (!on() || !nodes) return null;
    var key = st.ticked.join(',') + '|' + st.names;
    if (memo.nodes === nodes && memo.key === key && memo.table === st.table) return memo.o;
    var o = null;
    try { o = O.compute(st.table, st.ticked, drawing(nodes), { names: st.names == null ? undefined : st.names }); }
    catch (e) { st.say = e.message; }
    memo = { nodes: nodes, key: key, table: st.table, o: o };
    return o;
  }
  function matchOf(nodes, i) {   // one data set's matching on this map, for its count
    try { return O.compute(st.table, [i], drawing(nodes), { names: st.names == null ? undefined : st.names }).sets[0]; } catch (e) { return null; }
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
  function paintSvg(svg, nodes, o) {
    var n = 0, defs = svg.querySelector('defs') || svg.insertBefore(document.createElementNS(SVGNS, 'defs'), svg.firstChild);
    elements(svg, nodes).forEach(function (e) {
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
  function paint(text, nodes) {
    var o = compute(nodes);
    if (!o) return text;
    var doc = new DOMParser().parseFromString(text, 'image/svg+xml'), r = doc.documentElement;
    if (!r || r.localName !== 'svg') return text;
    var box = document.createElement('div');
    box.style.cssText = 'position:absolute;left:-100000px;top:0;width:10px;height:10px;overflow:hidden;visibility:hidden';
    document.body.appendChild(box);
    var svg = document.importNode(r, true);
    box.appendChild(svg);
    try { paintSvg(svg, nodes, o); return new XMLSerializer().serializeToString(svg); }
    catch (e) { st.say = 'The data could not be drawn: ' + e.message; return text; }
    finally { box.remove(); }
  }

  // ---------- a clicked element's values ----------
  function values(nodes, node) {
    var o = compute(nodes), i = nodes ? nodes.indexOf(node) : -1;
    if (!o || i < 0) return [];
    var t = st.table;
    return o.sets.map(function (x, b) {
      var row = x.match.byGlyph[i], v = row == null ? null : t.sets[x.index].values[row];
      var sig = row == null ? '' : t.q ? ', q ' + t.q[row] : t.p ? ', p ' + t.p[row] : '';
      return { title: x.title, text: row == null ? 'not in the data' : v == null ? 'no value' : short(v) + sig, colour: row == null ? null : (o.fills[i] || [])[b] };
    });
  }
  function short(v) { return String(Number(Number(v).toPrecision(3))); }

  // ---------- the panel ----------
  function add(input, name, from) {
    return T.read(input, name).then(function (r) {
      if (!r.ok) { st.say = r.message; again(); return; }
      st.say = ''; st.table = r.table; st.from = from; st.ticked = r.table.sets.length ? [0] : []; st.names = null; st.open = {};
      redraw();
    }, function (e) { st.say = 'Not read: ' + e.message; again(); });
  }
  function addFile(f) { if (f) f.arrayBuffer().then(function (b) { return add(new Uint8Array(b), f.name, f.name); }); }
  function redraw() { memo = { nodes: null, key: '', o: null }; if (env) { env.redraw(); env.again(); } }
  function again() { if (env) env.again(); }
  function panel(box, e) {
    env = e;
    var nodes = e.nodes();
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
    if (st.say) box.appendChild(el('p', 'm2-ov-say', st.say));
    var t = st.table;
    if (!t) return;   // nothing loaded: the box to add data alone
    box.appendChild(el('h4', 'm2-ov-h', 'Data sets'));
    var from = el('p', 'm2-ov-from');
    from.appendChild(el('b', null, st.from));
    from.appendChild(document.createTextNode(' ' + t.rows.length + ' rows' + (t.q ? ', q values' : t.p ? ', p values' : '')));
    box.appendChild(from);
    if (t.texts.length > 1) {
      var o0 = compute(nodes), sel = el('select', 'm2-ov-names'), used = st.names != null ? st.names : o0 ? o0.names : t.names;
      sel.setAttribute('aria-label', 'Names column');
      t.texts.forEach(function (c) { var op = el('option', null, t.titles[c] || ('column ' + (c + 1))); op.value = String(c); if (c === used) op.selected = true; sel.appendChild(op); });
      sel.addEventListener('change', function () { st.names = Number(sel.value); redraw(); });
      var lab = el('label', 'm2-ov-row', 'Names column '); lab.appendChild(sel); box.appendChild(lab);
    }
    var full = st.ticked.length >= 4;
    t.sets.forEach(function (s, i) {
      var ticked = st.ticked.indexOf(i) >= 0, row = el('div', 'm2-ov-set'), lab = el('label'), tick = el('input');
      tick.type = 'checkbox'; tick.checked = ticked; tick.setAttribute('data-set', String(i));
      if (!ticked && full) { tick.disabled = true; row.classList.add('m2-ov-off'); row.title = 'Four at most: untick one'; }
      tick.addEventListener('change', function () {
        if (tick.checked) { if (st.ticked.length < 4) st.ticked.push(i); } else st.ticked = st.ticked.filter(function (x) { return x !== i; });
        redraw();
      });
      lab.appendChild(tick); lab.appendChild(document.createTextNode(' ' + s.title + ' '));
      lab.appendChild(el('span', 'm2-ov-type', C.valueType(s.values)));
      row.appendChild(lab);
      var m = nodes ? matchOf(nodes, i) : null;
      if (m) {
        var c = el('button', 'm2-ov-count', m.legend.counts); c.type = 'button'; c.setAttribute('aria-expanded', !!st.open[i]);
        c.addEventListener('click', function () { st.open[i] = !st.open[i]; again(); });
        row.appendChild(c);
        if (st.open[i]) {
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
    '.m2-ov-say { color: #b3261e; margin: 4px 0; }' +
    '.m2-ov-from { margin: 4px 0; } .m2-ov-from b { font-weight: 600; }' +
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
  window.ViewerOverlay = { on: on, paint: paint, values: values, panel: panel };
})();
