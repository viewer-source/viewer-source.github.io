// graphml_edit: the editor's GraphML (a yEd file, or the GraphML cd_edit and sbgn_edit make of a CellDesigner or
// SBGN-ML map) read and written as text, each function pure: text in, text out, the rest of the text byte for byte, as
// sbgn_edit and cd_edit do for their formats. The editor (editor/src/core.js, graphml.js) calls these and commits what
// they return; tests/graphml-edit.js runs them under Node on every GraphML map of the demo.
//   read(t, opt) -> { doc, geos, points, nodes, edges, procs }: every y:Geometry and y:Point in document order (their
//     order in the text, which the writers below count by), the nodes with a geometry (id, the realizer's geometry
//     shown ag, what they hold, shape, a process or gate hub, insets, labels inside), the edges (source and target node
//     indices, path, arrows, bend point indices, smoothed), a CellDesigner reaction's process glyph with its two base
//     lines. opt.DOMParser (the browser's by default), opt.doc (a document of t already read), opt.cd (CellDesigner's
//     GraphML: no hubs). Throws 'not a readable XML file' or 'layout not readable'.
//   place(t, g, p): new x and y for some y:Geometry (index -> [x, y] as text) and y:Point, in one pass.
//   boxes(t, at): new x, y, width and height for some y:Geometry (index -> four texts).
//   insets(t, id, ins, bins): the y:Insets (a null side kept) and y:BorderInsets of node id's realizer shown, each side's whole number cut as yEd writes it (6 beside 6.5).
//   ends(t, by, re): line ends, by: path index (its y:Path in the text) -> [[attribute, value], ...], an attribute
//     missing added; re { k, att, id }: edge k's source or target set to node id too. pathOf(t, id, kv): edge id's own
//     y:Path given these attributes, one missing added at its end.
//   bend(t, at, x, y): a y:Point put in as yEd writes one: at { before: point index } on a line of its own before it,
//     { after: point index } after it, { path: path index } the path's first (a y:Path closed in itself opened).
//   unbend(t, list): the y:Points of these indices taken out (a line of its own goes whole).
//   shift(t, sx, sy): every y:Geometry and y:Point moved by sx, sy (only the axis shifted is written); shiftOf(boxes,
//     points, block): the shift out of negative places, by whole blocks, to start at 40 or a little more.
(function (root) {
  'use strict';
  var G = 'http://graphml.graphdrawing.org/xmlns', Y = 'http://www.yworks.com/xml/graphml';
  function els(el) { return el.children ? Array.prototype.slice.call(el.children) : Array.prototype.filter.call(el.childNodes, function (c) { return c.nodeType === 1; }); }   // the browser's children, else the element nodes
  function num(el, a) { return parseFloat(el.getAttribute(a)); }
  function fmt(v) { v = Math.round(v * 1000) / 1000; return v % 1 ? String(v) : v.toFixed(1); }   // a whole number as yEd writes it (603.0)
  function realizerOf(el) {   // the node's own yEd realizer (of a group: the one shown)
    var cs = els(el);
    for (var i = 0; i < cs.length; i++) {
      var dd = cs[i];
      if (dd.localName !== 'data') continue;
      var rs0 = els(dd);
      for (var j = 0; j < rs0.length; j++) {
        var r = rs0[j];
        if (r.namespaceURI !== Y) continue;
        if (r.localName === 'ProxyAutoBoundsNode') {
          var rs = r.getElementsByTagNameNS(Y, 'Realizers')[0];
          return rs ? els(rs)[parseInt(rs.getAttribute('active') || '0', 10)] || null : null;
        }
        return r;
      }
    }
    return null;
  }
  function shapeOf(r) {   // as the yEd renderer reads it: the SBGN style or the plain shape, and the style's numbers
    var props = {}, kind;
    Array.prototype.forEach.call(r.getElementsByTagNameNS(Y, 'Property'), function (p) {
      props[(p.getAttribute('name') || '').replace('com.yworks.sbgn.style.', '')] = p.getAttribute('value');
    });
    if (/^Generic/.test(r.localName)) kind = (r.getAttribute('configuration') || '').replace('com.yworks.sbgn.', '');
    else { var sh = r.getElementsByTagNameNS(Y, 'Shape')[0]; kind = sh ? sh.getAttribute('type') : 'rectangle'; }
    return { kind: kind, props: props, group: r.localName === 'GroupNode' };   // group: a yEd group node (a compartment)
  }
  function read(t, opt) {
    opt = opt || {};
    var doc = opt.doc;
    if (!doc) {
      var DP = opt.DOMParser || root.DOMParser, bad = false;
      if (!DP) throw 'no DOMParser (under Node: opt.DOMParser)';
      try { doc = new DP({ onError: function (l) { if (l !== 'warning') bad = true; } }).parseFromString(t, 'application/xml'); } catch (e) { bad = true; }
      if (bad || !doc || !doc.documentElement) throw 'not a readable XML file';
    }
    if (doc.getElementsByTagName('parsererror').length) throw 'not a readable XML file';
    var geos = Array.prototype.slice.call(doc.getElementsByTagNameNS(Y, 'Geometry'));
    var points = Array.prototype.slice.call(doc.getElementsByTagNameNS(Y, 'Point'));
    if ((t.match(/<y:Geometry\s/g) || []).length !== geos.length || (t.match(/<y:Point\s/g) || []).length !== points.length)
      throw 'layout not readable';
    var owner = function (e, tag) { for (var p = e.parentNode; p; p = p.parentNode) if (p.localName === tag && p.namespaceURI === G) return p; return null; };
    var gi = new Map(), byEl = new Map();
    geos.forEach(function (g, i) { gi.set(g, i); });
    var nodes = Array.prototype.slice.call(doc.getElementsByTagNameNS(G, 'node')).map(function (n, i) {
      byEl.set(n, i);
      return { el: n, id: n.getAttribute('id'), geo: [] };
    });
    geos.forEach(function (g, i) { var n = owner(g, 'node'); if (n && byEl.has(n)) nodes[byEl.get(n)].geo.push(i); });
    nodes = nodes.filter(function (n) { return n.geo.length; });
    byEl = new Map(); nodes.forEach(function (n, i) { byEl.set(n.el, i); });
    nodes.forEach(function (n) {   // a group moves with what it holds, as in yEd
      n.inside = Array.prototype.slice.call(n.el.getElementsByTagNameNS(G, 'node')).map(function (c) { return byEl.get(c); }).filter(function (c) { return c != null; });
      n.kids = n.inside.filter(function (c) { return owner(nodes[c].el, 'node') === n.el; });
      var r = realizerOf(n.el), g = r && r.getElementsByTagNameNS(Y, 'Geometry')[0];
      n.ag = g && gi.has(g) ? gi.get(g) : n.geo[0];   // the geometry of the realizer shown (a group open or closed)
      n.shape = r ? shapeOf(r) : { kind: 'rectangle', props: {} };
      n.hub = !opt.cd && /sbgn\.(Process|Operator)$/.test(r ? r.getAttribute('configuration') || '' : '');   // a process or logic gate: one object with its two ports
      n.eq = n.hub && n.shape.kind === 'Operator' && Array.prototype.some.call(r.getElementsByTagNameNS(Y, 'NodeLabel'), function (l) { return l.textContent.trim() === '\u2261'; });   // an equivalence gate (yrender's eq)
      n.up = null;
      n.comp = n.el.getAttribute('yfiles.foldertype') === 'group' && !/omplex/.test(r ? r.getAttribute('configuration') || '' : '');
      var ins = r && r.getElementsByTagNameNS(Y, 'Insets')[0], iv = function (k) { return ins ? parseFloat(ins.getAttribute(k + 'F') || ins.getAttribute(k)) || 0 : 0; };
      n.ins = [iv('left'), iv('top'), iv('right'), iv('bottom')];
      n.lab = { t: 0, b: 0 };   // its own labels inside, at the top or the bottom (as the layout skill's room())
      if (r) els(r).forEach(function (l) {
        if (l.localName !== 'NodeLabel' || l.getAttribute('modelName') !== 'internal' || l.getAttribute('visible') === 'false') return;
        var side = (l.getAttribute('modelPosition') || '').charAt(0);
        if (side === 't' || side === 'b') n.lab[side] = Math.max(n.lab[side], parseFloat(l.getAttribute('height')) || 0);
        if (!n.labPos) n.labPos = l.getAttribute('modelPosition') || 'c';
      });
    });
    nodes.forEach(function (n, i) { n.kids.forEach(function (c) { nodes[c].up = i; }); });
    var byId = {}; nodes.forEach(function (n, i) { byId[n.id] = i; });
    var pi = new Map(); points.forEach(function (p, i) { pi.set(p, i); });
    var edges = Array.prototype.slice.call(doc.getElementsByTagNameNS(G, 'edge')).map(function (e) {
      var ar = e.getElementsByTagNameNS(Y, 'Arrows')[0];
      return { id: e.getAttribute('id'), s: byId[e.getAttribute('source')], t: byId[e.getAttribute('target')], path: e.getElementsByTagNameNS(Y, 'Path')[0] || null,
               arr: ar ? [ar.getAttribute('source') || 'none', ar.getAttribute('target') || 'none'] : ['none', 'none'],
               pts: Array.prototype.slice.call(e.getElementsByTagNameNS(Y, 'Point')).map(function (p) { return pi.get(p); }),
               smooth: Array.prototype.some.call(e.getElementsByTagNameNS(Y, 'BendStyle'), function (b) { return b.getAttribute('smoothed') === 'true'; }) };
    });
    var byE = {}; edges.forEach(function (e, k) { byE[e.id] = k; });
    var procs = [];
    nodes.forEach(function (n, i) {
      var m = n.id.match(/^(.*)\|proc$/);
      if (m && byE[m[1] + '|a'] != null && byE[m[1] + '|b'] != null) procs.push({ g: i, a: byE[m[1] + '|a'], b: byE[m[1] + '|b'] });
    });
    return { doc: doc, geos: geos, points: points, nodes: nodes, edges: edges, procs: procs };
  }
  function place(t, g, p) {
    var k = { 'Geometry': -1, 'Point': -1 };
    return t.replace(/<y:(Geometry|Point)\s[^>]*>/g, function (tag, kind) {
      var i = ++k[kind], v = (kind === 'Geometry' ? g : p)[i];
      if (!v) return tag;
      return tag.replace(/(\sx=")[^"]*"/, '$1' + v[0] + '"').replace(/(\sy=")[^"]*"/, '$1' + v[1] + '"');
    });
  }
  function boxes(t, at) {
    var i = -1;
    return t.replace(/<y:Geometry\s[^>]*>/g, function (tag) {
      var v = at[++i];
      if (v) ['x', 'y', 'width', 'height'].forEach(function (a, j) { tag = tag.replace(new RegExp('(\\s' + a + '=")[^"]*"'), '$1' + v[j] + '"'); });
      return tag;
    });
  }
  function insets(t, id, ins, bins) {
    var q = id.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/[.*+?^${}()|[\]\\\/]/g, '\\$&');
    var m = new RegExp('<node(?=[\\s>/])[^>]*?\\sid="' + q + '"').exec(t);
    if (!m) return t;
    var rest = t.slice(m.index), own = rest.slice(0, Math.min.apply(null, [rest.search(/<graph(?=[\s>\/])/), rest.indexOf('</node>')].filter(function (k) { return k >= 0; }).concat([rest.length])));
    var act = /<y:Realizers\s[^>]*active="(\d+)"/.exec(own), k = act ? +act[1] : 0, put = [];
    [['Insets', ins], ['BorderInsets', bins]].forEach(function (q2) {
      var re = new RegExp('<y:' + q2[0] + '\\s[^>]*>', 'g'), x;
      for (var j = 0; (x = re.exec(own)) && j < k; j++);
      if (!x) return;
      var tag = x[0];
      ['left', 'top', 'right', 'bottom'].forEach(function (sd, j) {
        var v = q2[1][j];
        if (v == null) return;
        v = Math.round(v * 1000) / 1000;
        tag = tag.replace(new RegExp('(\\s' + sd + '=")[^"]*"'), '$1' + Math.trunc(v) + '"').replace(new RegExp('(\\s' + sd + 'F=")[^"]*"'), '$1' + (v % 1 ? String(v) : v + '.0') + '"');
      });
      if (tag !== x[0]) put.push([m.index + x.index, x[0].length, tag]);
    });
    put.sort(function (a, b) { return b[0] - a[0]; }).forEach(function (q2) { t = t.slice(0, q2[0]) + q2[2] + t.slice(q2[0] + q2[1]); });
    return t;
  }
  function ends(t, by, re) {
    var c = -1, ce = -1;
    if (re) t = t.replace(/<edge\b[^>]*>/g, function (tag) {
      return ++ce !== re.k ? tag : tag.replace(new RegExp('(\\s' + re.att + '\\s*=\\s*)("[^"]*"|\'[^\']*\')'), function (m, p1) { return p1 + '"' + re.id + '"'; });
    });
    return t.replace(/<y:Path\b[^>]*>/g, function (tag) {
      var kv = by.get(++c);
      if (!kv) return tag;
      kv.forEach(function (q) {
        var r = new RegExp('(\\s' + q[0] + '=")[^"]*"');
        tag = r.test(tag) ? tag.replace(r, '$1' + q[1] + '"') : tag.replace(/(\/?>)$/, ' ' + q[0] + '="' + q[1] + '"$1');
      });
      return tag;
    });
  }
  function pathOf(t, id, kv) {   // edge id's own y:Path given these attributes ([[name, value], ...]), one missing added at its end
    var xid = id.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    return t.replace(new RegExp('(<edge id="' + xid + '"(?:(?!</edge>)[\\s\\S])*?<y:Path)([^>]*?)(/?>)'), function (m, a, at, close) {
      kv.forEach(function (k) {
        var v = ' ' + k[0] + '="' + k[1] + '"', re = new RegExp('\\s' + k[0] + '="[^"]*"');
        at = re.test(at) ? at.replace(re, v) : at + v;
      });
      return a + at + close;
    });
  }
  function bend(t, at, x, y) {
    var tag = '<y:Point x="' + fmt(x) + '" y="' + fmt(y) + '"/>';
    var nth = function (re, n) { var m, c = -1; re.lastIndex = 0; while ((m = re.exec(t))) if (++c === n) return m; return null; };
    var indent = function (pos) { var s0 = t.lastIndexOf('\n', pos - 1) + 1; return t.slice(s0, pos).match(/^[ \t]*/)[0]; };
    var m;
    if (at.before != null) {   // before a bend the arc has: on a line of its own, as that one
      m = nth(/<y:Point\s[^>]*>/g, at.before);
      if (!m) return null;
      return t.slice(0, m.index) + tag + '\n' + indent(m.index) + t.slice(m.index);
    }
    if (at.after != null) {   // after its last bend
      m = nth(/<y:Point\s[^>]*>/g, at.after);
      if (!m) return null;
      var end = m.index + m[0].length;
      return t.slice(0, end) + '\n' + indent(m.index) + tag + t.slice(end);
    }
    m = nth(/<y:Path[\s>\/][^>]*>/g, at.path);   // its first bend: inside the y:Path, opened if it closes in itself
    if (!m) return null;
    var w = indent(m.index), end2 = m.index + m[0].length;
    return /\/>$/.test(m[0])
      ? t.slice(0, m.index) + m[0].replace(/\s*\/>$/, '>') + '\n' + w + '  ' + tag + '\n' + w + '</y:Path>' + t.slice(end2)
      : t.slice(0, end2) + '\n' + w + '  ' + tag + t.slice(end2);
  }
  function unbend(t, list) {
    list = list.slice().sort(function (a, b) { return b - a; });   // last first, so the earlier ones keep their place in the text
    list.forEach(function (pi) {
      var re = /<y:Point\s[^>]*>/g, m, c = -1;
      while ((m = re.exec(t))) if (++c === pi) break;
      if (!m) return;
      var a = m.index, b = m.index + m[0].length;
      var s0 = t.lastIndexOf('\n', a - 1) + 1;
      if (/^[ \t]*$/.test(t.slice(s0, a)) && t[b] === '\n') { a = s0; b += 1; }   // on a line of its own: the line goes
      t = t.slice(0, a) + t.slice(b);
    });
    return t;
  }
  function shiftTag(tag, sx, sy) {   // only the axis shifted is written (an SBGN-ML map's other numbers stay as they are)
    if (sx) tag = tag.replace(/(\sx=")([^"]*)"/, function (a, k, v) { return k + fmt(parseFloat(v) + sx) + '"'; });
    if (sy) tag = tag.replace(/(\sy=")([^"]*)"/, function (a, k, v) { return k + fmt(parseFloat(v) + sy) + '"'; });
    return tag;
  }
  function shift(t, sx, sy) {
    if (!sx && !sy) return t;
    t = t.replace(/<y:(?:Geometry|Point)\s[^>]*>/g, function (tag) { return shiftTag(tag, sx, sy); });
    // an SBGN-ML map's background image (the graph's property Background, sbgn_edit backgroundIn): its box moved with the map
    var kb = t.match(/<key\s(?=[^>]*attr\.name="Background")(?=[^>]*for="graph")[^>]*\sid="([^"]+)"/);
    if (kb) t = t.replace(new RegExp('(<data\\s[^>]*key="' + kb[1].replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '"[^>]*>)\\s*(\\S+)(\\s+)(\\S+)'), function (m, a, x, w, y) { var n = function (q) { return String(Math.round(q * 10000) / 10000); }; return a + n(parseFloat(x) + sx) + w + n(parseFloat(y) + sy); });
    // Make a circle's circles (the graph's property Circles, sbgn_edit setGraphmlCircles): each centre moved with the map
    var k = t.match(/<key\s(?=[^>]*attr\.name="Circles")(?=[^>]*for="graph")[^>]*\sid="([^"]+)"/);
    return k ? t.replace(new RegExp('(<data\\s[^>]*key="' + k[1].replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '"[^>]*>)([^<]*)(</data>)'), function (m, a, v, z) {
      return a + v.split(';').map(function (c) {
        return c.replace(/^(\s*\S+\s+)(\S+)(\s+)(\S+)/, function (m2, p, x, w, y) { var n = function (q) { return String(Math.round(q * 10000) / 10000); }; return p + n(parseFloat(x) + sx) + w + n(parseFloat(y) + sy); });
      }).join(';') + z;
    }) : t;
  }
  function shiftOf(bs, ps, block) {   // bs: the boxes drawn ([x, y, ...]), ps: the bend points ([x, y]); [sx, sy], or null when nothing moves
    var mx = Infinity, my = Infinity;
    bs.concat(ps).forEach(function (b) { mx = Math.min(mx, b[0]); my = Math.min(my, b[1]); });
    var by = function (m) { return m < 0 ? Math.ceil((40 - m) / block) * block : 0; }, sx = by(mx), sy = by(my);
    return sx || sy ? [sx, sy] : null;
  }
  // ---------- copy and paste between GraphML maps (editor/src/create.js, notes/copy-paste.md, session 3) ----------
  //   clipOut(t, ids, opt) -> the clipboard of the nodes ids (those a move of the selection takes) as the file has them:
  //     each top node's own text byte for byte (a group with what it holds; a node inside it that is not copied, and an
  //     edge inside it with an end left behind, cut out), every other edge both of whose ends are copied, the key
  //     declarations their data name, the yEd resources they use (pictures, label icons), the box round the nodes shown and the
  //     edges' bends. Per top node: its id and box. null when no node of ids is in the file. opt.DOMParser under Node
  //   clipIn(t, clip, o) -> { text, ids, tops, arcs }: the copy written into the map's top graph, the nodes after its last
  //     top node, the edges after its last top edge; every place moved by o.dx, o.dy; every id kept where it is free (no
  //     node, edge or graph of the map has it, nor o.taken(id)), else <id>_2, _3, ..., edge ends and a group's graph id
  //     following; the copy's namespace prefixes the map lacks declared on its root; each data's key the map's key of the same kind (yEd's type, else the property's name), declared from
  //     the copy where the map has none; each picture the map's own of the same content, else given its next free number. ids: old -> new; tops:
  //     the new ids of the top nodes; arcs: of the edges pasted (a top node is put in a compartment by the editor after)
  function unesc(s) { return s.replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&'); }
  function xesc(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function attrOf(tag, a) { var m = new RegExp('\\s' + a.replace(/\./g, '\\.') + '\\s*=\\s*("([^"]*)"|\'([^\']*)\')').exec(tag); return m ? unesc(m[2] != null ? m[2] : m[3]) : null; }
  function attrSet(tag, a, v) { return tag.replace(new RegExp('(\\s' + a.replace(/\./g, '\\.') + '\\s*=\\s*)("[^"]*"|\'[^\']*\')'), function (m, p) { return p + '"' + xesc(v) + '"'; }); }
  // comments, CDATA sections (yEd's descriptions) and processing instructions blanked, same length, so a scan for tags
  // never reads their text as markup; retag(s, re, fn): s with each tag re finds outside them replaced by fn(match, groups...)
  function mask(s) { return s.replace(/<!--[\s\S]*?-->|<!\[CDATA\[[\s\S]*?\]\]>|<\?[\s\S]*?\?>/g, function (m) { return m.replace(/[^\n]/g, ' '); }); }
  function retag(s, re, fn) {
    var m = mask(s), out = '', last = 0, x;
    re = new RegExp(re.source, 'g');
    while ((x = re.exec(m))) { out += s.slice(last, x.index) + fn.apply(null, x); last = x.index + x[0].length; }
    return out + s.slice(last);
  }
  function outline(t) {   // the nodes, edges and graphs by their place in the text: start, end, id, the node holding them
    var re = /<(\/?)(node|edge|graph)(?=[\s>\/])[^>]*?(\/?)>/g, m, stack = [], nodes = {}, edges = [], graphs = [], top = null, mt = mask(t);
    while ((m = re.exec(mt))) {
      if (m[1]) { var it = stack.pop(); if (it) it.end = m.index + m[0].length; continue; }
      var up = null;
      for (var k = stack.length - 1; k >= 0; k--) if (stack[k].kind === 'node') { up = stack[k]; break; }
      var item = { kind: m[2], id: attrOf(m[0], 'id'), start: m.index, end: m.index + m[0].length, up: up ? up.id : null, depth: stack.length };
      if (m[2] === 'node') nodes[item.id] = item;
      else if (m[2] === 'edge') { item.s = attrOf(m[0], 'source'); item.t = attrOf(m[0], 'target'); edges.push(item); }
      else { graphs.push(item); if (!top) top = item; }
      if (!m[3]) stack.push(item);
    }
    return { nodes: nodes, edges: edges, graphs: graphs, top: top };
  }
  function keysOf(t) {   // the key declarations: id -> { text, for, name, type }
    var out = {}, re = /<key(?=[\s>\/])[^>]*?(?:\/>|>[\s\S]*?<\/key>)/g, m, mt = mask(t);
    while ((m = re.exec(mt))) {
      var tag = /^<key[^>]*>/.exec(m[0])[0];
      out[attrOf(tag, 'id')] = { text: t.slice(m.index, m.index + m[0].length), at: m.index, end: m.index + m[0].length, for: attrOf(tag, 'for') || 'all', name: attrOf(tag, 'attr.name'), type: attrOf(tag, 'yfiles.type') };
    }
    return out;
  }
  var RES = /<y:Resource(?=[\s>\/])[^>]*?(?:\/>|>[\s\S]*?<\/y:Resource>)/g;
  function cutOut(s, cuts) {   // the spans [a, b] taken out of s (each with the blank start of its line)
    cuts.sort(function (p, q) { return q[0] - p[0]; }).forEach(function (c) {
      var a = c[0], ls = s.lastIndexOf('\n', a - 1);
      if (ls >= 0 && /^[ \t]*$/.test(s.slice(ls + 1, a))) a = ls;
      s = s.slice(0, a) + s.slice(c[1]);
    });
    return s;
  }
  function clipOut(t, ids, opt) {
    var O = outline(t), want = {}, tops = [], covered = {};
    (ids || []).forEach(function (id) { if (O.nodes[id]) want[id] = 1; });
    Object.keys(want).forEach(function (id) {
      for (var u = O.nodes[id].up; u != null; u = O.nodes[u].up) if (want[u]) return;
      tops.push(O.nodes[id]);
    });
    if (!tops.length) return null;
    tops.sort(function (a, b) { return a.start - b.start; });
    var isTop = {}, topId = {};   // each node's copied top node (null: not copied), by its holders, each node read once
    tops.forEach(function (n) { isTop[n.id] = 1; });
    var topOf = function (id) {
      if (topId[id] !== undefined) return topId[id];
      var n = O.nodes[id];
      return (topId[id] = !want[id] ? null : isTop[id] ? id : n.up != null ? topOf(n.up) : null);
    };
    Object.keys(O.nodes).forEach(function (id) { if (topOf(id) != null) covered[id] = 1; });
    var cuts = {}, arcs = [];   // per top node, the spans to cut out of its text: the outermost nodes in it not copied, its edges with an end left behind
    tops.forEach(function (n) { cuts[n.id] = []; });
    Object.keys(O.nodes).forEach(function (id) {
      var c = O.nodes[id];
      if (!covered[id] && c.up != null && covered[c.up]) { var n = O.nodes[topOf(c.up)]; cuts[n.id].push([c.start - n.start, c.end - n.start]); }
    });
    O.edges.forEach(function (e) {
      var both = covered[e.s] && covered[e.t], h = e.up != null && covered[e.up] ? O.nodes[topOf(e.up)] : null;   // h: the copied top node whose text holds the edge
      if (h && !both) cuts[h.id].push([e.start - h.start, e.end - h.start]);
      else if (!h && both) arcs.push({ id: e.id, xml: t.slice(e.start, e.end) });
    });
    var glyphs = tops.map(function (n) { return { id: n.id, ref: null, xml: cutOut(t.slice(n.start, n.end), cuts[n.id]) }; });
    var text = glyphs.map(function (g) { return g.xml; }).concat(arcs.map(function (a) { return a.xml; })).join('\n');
    var K = keysOf(t), keys = {}, res = {}, used = {};
    retag(text, /<data(?=[\s>\/])[^>]*>/, function (tag) { var k = attrOf(tag, 'key'); if (k != null && K[k]) keys[k] = K[k]; return tag; });
    retag(text, /<[^>!?]*\s(?:refid|iconData)\s*=[^>]*>/, function (tag) { ['refid', 'iconData'].forEach(function (a) { var r = attrOf(tag, a); if (r != null) used[r] = 1; }); return tag; });   // a picture (refid) or a label's icon (iconData)
    if (Object.keys(used).length) {
      var rm, mt = mask(t); RES.lastIndex = 0;
      while ((rm = RES.exec(mt))) { var rid = attrOf(/^<y:Resource[^>]*>/.exec(rm[0])[0], 'id'); if (used[rid]) res[rid] = t.slice(rm.index, rm.index + rm[0].length); }
      Object.keys(K).forEach(function (k) { if (K[k].type === 'resources') keys[k] = K[k]; });
    }
    var R = read(t, opt), byId = {}, x1 = Infinity, y1 = Infinity, x2 = -Infinity, y2 = -Infinity;
    R.nodes.forEach(function (n) { byId[n.id] = n; });
    var grow = function (x, y, w, h) { if (isNaN(x) || isNaN(y)) return; x1 = Math.min(x1, x); y1 = Math.min(y1, y); x2 = Math.max(x2, x + (w || 0)); y2 = Math.max(y2, y + (h || 0)); };
    glyphs.forEach(function (g) {
      var n = byId[g.id], ge = n && R.geos[n.ag];
      g.box = ge ? [num(ge, 'x'), num(ge, 'y'), num(ge, 'width'), num(ge, 'height')] : null;
      if (g.box) grow.apply(null, g.box);
    });
    arcs.forEach(function (a) { a.xml.replace(/<y:Point\s[^>]*>/g, function (p) { grow(parseFloat(attrOf(p, 'x')), parseFloat(attrOf(p, 'y'))); return p; }); });
    var all = Object.keys(covered);
    glyphs.forEach(function (g) { retag(g.xml, /<edge(?=[\s>\/])[^>]*>/, function (tag) { var i = attrOf(tag, 'id'); if (i != null) all.push(i); return tag; }); });
    arcs.forEach(function (a) { if (a.id != null) all.push(a.id); });   // an edge without an id (GraphML allows it) is copied, not listed
    if (!isFinite(x1)) return null;   // nothing copied has a place (no y:Geometry): nothing to paste where
    var root = /<graphml(?=[\s>\/])[^>]*>/.exec(t), ns = [];
    if (root) root[0].replace(/\s(xmlns:[\w.-]+)\s*=\s*("[^"]*"|'[^']*')/g, function (m, k, v) { ns.push([k, v.slice(1, -1)]); return m; });
    return { fmt: 'graphml', glyphs: glyphs, arcs: arcs, keys: keys, res: res, ns: ns, box: [x1, y1, x2 - x1, y2 - y1], all: all };
  }
  function clipIn(t, clip, o) {
    o = o || {};
    var O = outline(t);
    if (!O.top) throw new Error('the map has no graph');
    var used = {}, ids = {};
    Object.keys(O.nodes).forEach(function (q) { used[q] = 1; });
    O.edges.concat(O.graphs).forEach(function (e) { if (e.id != null) used[e.id] = 1; });
    var free = function (q) { return !used[q] && !(o.taken && o.taken(q)); };
    var name = function (q) { var n = q; for (var k = 2; !free(n); k++) n = q + '_' + k; used[n] = 1; return n; };
    var pieces = clip.glyphs.map(function (g) { return g.xml; }).concat(clip.arcs.map(function (a) { return a.xml; }));
    var gids = [];
    pieces.forEach(function (s) {
      retag(s, /<(node|edge|graph)(?=[\s>\/])[^>]*>/, function (tag, kind) {
        var i = attrOf(tag, 'id');
        if (i == null || ids[i] != null) return tag;
        if (kind === 'graph') gids.push(i); else ids[i] = name(i);
        return tag;
      });
    });
    gids.forEach(function (i) { if (ids[i] == null) ids[i] = /:$/.test(i) && ids[i.slice(0, -1)] != null && free(ids[i.slice(0, -1)] + ':') ? name(ids[i.slice(0, -1)] + ':') : name(i); });
    // the keys: the map's of the same kind, else the copy's declared (its id kept where the map has no key of that id)
    var K = keysOf(t), kmap = {}, add = [];
    Object.keys(clip.keys || {}).forEach(function (k) {
      var c = clip.keys[k], same = Object.keys(K).filter(function (q) {
        var d = K[q];
        if (d.for !== c.for && d.for !== 'all') return false;   // a key for all elements is matched only by one for all
        return c.type ? d.type === c.type : !d.type && d.name === c.name;
      })[0];
      if (same != null) { kmap[k] = same; return; }
      var n = k; for (var j = 0; K[n] || add.some(function (a) { return a[0] === n; }); j++) n = 'd' + j;
      kmap[k] = n; K[n] = c;
      add.push([n, c.text.replace(/^<key[^>]*>/, function (tag) { return attrSet(tag, 'id', n); })]);
    });
    // the pictures: the map's own of the same content, else its next free numbers
    var rmap = {}, have = {}, same = {}, rm, rtext = [], body = function (x) { return x.replace(/^<y:Resource[^>]*>/, function (tag) { return attrSet(tag, 'id', ''); }); };
    var mt = mask(t); RES.lastIndex = 0;
    while ((rm = RES.exec(mt))) { var hid = attrOf(/^<y:Resource[^>]*>/.exec(rm[0])[0], 'id'), rt = t.slice(rm.index, rm.index + rm[0].length); have[hid] = 1; if (same[body(rt)] == null) same[body(rt)] = hid; }
    var next = 1;
    Object.keys(clip.res || {}).forEach(function (r) {
      if (same[body(clip.res[r])] != null) { rmap[r] = same[body(clip.res[r])]; return; }   // the map's own picture of the same content (its own copy pasted back)
      while (have[String(next)]) next++;
      rmap[r] = String(next); have[String(next)] = 1;
      rtext.push(clip.res[r].replace(/^<y:Resource[^>]*>/, function (tag) { return attrSet(tag, 'id', rmap[r]); }));
    });
    var fix = function (s) {
      s = retag(s, /<(node|edge|graph)(?=[\s>\/])[^>]*>/, function (tag, kind) {
        ['id'].concat(kind === 'edge' ? ['source', 'target'] : []).forEach(function (a) { var v = attrOf(tag, a); if (v != null && ids[v] != null) tag = attrSet(tag, a, ids[v]); });
        return tag;
      });
      s = retag(s, /<data(?=[\s>\/])[^>]*>/, function (tag) { var k = attrOf(tag, 'key'); return k != null && kmap[k] != null ? attrSet(tag, 'key', kmap[k]) : tag; });
      var cut = false;
      s = retag(s, /<y:Property(?=[\s>\/])[^>]*>/, function (tag) {   // a process on its line: its two lines by their new ids, else the mark goes (copied without them, a free process)
        if (attrOf(tag, 'name') !== 'com.yworks.sbgn.style.bead') return tag;
        var q = (attrOf(tag, 'value') || '').trim().split(/\s+/);
        if (q.length < 2 || ids[q[0]] == null || ids[q[1]] == null) { if (!/\/>$/.test(tag)) return tag; cut = true; return '\u0000'; }
        q[0] = ids[q[0]]; q[1] = ids[q[1]]; return attrSet(tag, 'value', q.join(' '));
      });
      if (cut) s = s.replace(/\n?[ \t]*\u0000/g, '').replace(/\n?[ \t]*<y:StyleProperties>\s*<\/y:StyleProperties>/g, '');   // with its line, and its style properties when they held nothing else
      s = retag(s, /<[^>!?]*\s(?:refid|iconData)\s*=[^>]*>/, function (tag) { ['refid', 'iconData'].forEach(function (a) { var r = attrOf(tag, a); if (r != null && rmap[r] != null) tag = attrSet(tag, a, rmap[r]); }); return tag; });
      return shift(s, o.dx || 0, o.dy || 0);
    };
    var gx = clip.glyphs.map(function (g) { return fix(g.xml); }), ax = clip.arcs.map(function (a) { return fix(a.xml); });
    var tops = clip.glyphs.map(function (g) { return ids[g.id]; }), arcs = [];
    clip.arcs.forEach(function (a) { if (a.id != null) arcs.push(ids[a.id]); });
    clip.glyphs.forEach(function (g) { retag(g.xml, /<edge(?=[\s>\/])[^>]*>/, function (tag) { var i = attrOf(tag, 'id'); if (i != null) arcs.push(ids[i]); return tag; }); });
    // where they go: the top graph's last node and last edge (its own, not a group's)
    var G0 = O.top, own = function (it) { return it.depth === G0.depth + 1 && it.start > G0.start && it.end <= G0.end; };
    var lastN = null, lastE = null;
    Object.keys(O.nodes).forEach(function (q) { var n = O.nodes[q]; if (own(n) && (!lastN || n.start > lastN.start)) lastN = n; });
    O.edges.forEach(function (e) { if (own(e) && (!lastE || e.start > lastE.start)) lastE = e; });
    var lead = function (at) { var ls = t.lastIndexOf('\n', at - 1) + 1, w = t.slice(ls, at); return /^[ \t]*$/.test(w) ? w : ''; };
    var ed = [], ind = lastN ? lead(lastN.start) : lastE ? lead(lastE.start) : lead(G0.start) + '  ';
    var lines = function (a) { return a.map(function (x) { return '\n' + ind + x; }).join(''); };
    var gTag = /^<graph[^>]*>/.exec(t.slice(G0.start))[0], selfClosed = /\/>$/.test(gTag);
    if (selfClosed) ed.push([G0.start, G0.start + gTag.length, gTag.replace(/\s*\/>$/, '>') + lines(gx.concat(ax)) + '\n' + lead(G0.start) + '</graph>']);
    else {
      var gEnd = G0.start + gTag.length;
      if (lastN && (!lastE || lastE.start > lastN.start)) ed.push([lastN.end, lastN.end, lines(lastE ? gx : gx.concat(ax))]);
      else if (lastE) { var e0 = O.edges.filter(own).sort(function (a, b) { return a.start - b.start; })[0]; ed.push([e0.start, e0.start, gx.map(function (x) { return x + '\n' + ind; }).join('')]); }
      else ed.push([gEnd, gEnd, lines(gx.concat(ax))]);
      if (lastE) ed.push([lastE.end, lastE.end, lines(ax)]);
    }
    if (add.length) {   // the keys the map lacks, after its last key (else before its first graph)
      var K0 = keysOf(t), lk = Object.keys(K0).map(function (q) { return K0[q]; }).sort(function (a, b) { return b.end - a.end; })[0];
      var kAt = lk ? lk.end : O.top.start, kInd = lk ? lead(lk.at) : lead(O.top.start);
      ed.push([kAt, kAt, lk ? add.map(function (a) { return '\n' + kInd + a[1]; }).join('') : add.map(function (a) { return a[1] + '\n' + kInd; }).join('')]);
    }
    if (rtext.length) {   // the pictures into the map's resources, made where it has none
      var rc = t.lastIndexOf('</y:Resources>'), rk = Object.keys(K).filter(function (q) { return K[q].type === 'resources'; })[0];
      if (rc >= 0) ed.push([rc, rc, rtext.join('\n') + '\n' + lead(rc)]);
      else if (/<y:Resources\s*\/>/.test(t)) { var m2 = /<y:Resources\s*\/>/.exec(t); ed.push([m2.index, m2.index + m2[0].length, '<y:Resources>' + rtext.join('\n') + '</y:Resources>']); }
      else if (rk != null) { var ge = t.lastIndexOf('</graphml>'); ed.push([ge, ge, '  <data key="' + xesc(rk) + '">\n    <y:Resources>\n      ' + rtext.join('\n      ') + '\n    </y:Resources>\n  </data>\n']); }
    }
    var rt = /<graphml(?=[\s>\/])[^>]*>/.exec(t);   // the copy's namespace prefixes the map does not declare (yed:, x:, ...), declared on its root
    if (rt) {
      var more = (clip.ns || []).filter(function (d) { return !new RegExp('\\s' + d[0].replace(/\./g, '\\.') + '\\s*=').test(rt[0]); }).map(function (d) { return ' ' + d[0] + '="' + d[1] + '"'; }).join('');
      if (more) { var re0 = rt.index + rt[0].length - (/\/>$/.test(rt[0]) ? 2 : 1); ed.push([re0, re0, more]); }
    }
    ed.sort(function (a, b) { return b[0] - a[0] || b[1] - a[1]; }).forEach(function (q) { t = t.slice(0, q[0]) + q[2] + t.slice(q[1]); });
    return { text: t, ids: ids, tops: tops, arcs: arcs };
  }
  var api = { G: G, Y: Y, read: read, realizerOf: realizerOf, place: place, boxes: boxes, insets: insets, ends: ends, pathOf: pathOf, bend: bend, unbend: unbend,
              shift: shift, shiftOf: shiftOf, fmt: fmt, num: num, clipOut: clipOut, clipIn: clipIn };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.graphml_edit = api;
})(typeof self !== 'undefined' ? self : this);
