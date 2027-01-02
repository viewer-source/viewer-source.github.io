// sbgn_edit: an SBGN-ML map edited as the GraphML sbgnml_read.js makes of it (as the converter's sbgnml.read, then
// graphml.write), as cd_edit does for CellDesigner. The converter keeps the glyph ids as the node ids
// and the arc ids as the edge ids, every box as the file's bbox, so the two files map number for number:
//   graphml(sbgnText, baseGraphml, opt) -> the GraphML of sbgnText, made from baseGraphml (the converter's GraphML of
//     a version of the same file, moves apart): the places read as sbgnml.read reads them, written as graphml.write
//     writes them (repr of each float), the rest of baseGraphml byte for byte. graphml(s, conv(s)) is conv(s).
//   write(sbgnText, graphmlText, opt) -> sbgnText with the places of graphmlText: only the numbers that change (the
//     bbox of a glyph moved or resized, of what it carries: its state variables, units of information, label, ports
//     no arc names; an arc's start, end and next points; a port's place), the rest byte for byte, so other tools open
//     it as before. write(s, conv(s)) is s. An arc end at the glyph's centre in the GraphML (0, 0) is written where the
//     line toward its next point leaves the glyph's box (the file's own end kept, or carried with a move, while it
//     still lies on that line: Newt stops short of the glyph for the arrowhead); any other end where the GraphML has
//     it. A process or logic gate is one object with its two ports: its arcs at a port give the
//     port's place; a glyph with ports in the GraphML but none in the file gets them (<port> after its bbox, its id
//     with .1 for the consumptions, .2 for the products, the arcs pointed at them), so a turned process keeps its turn.
//   tests/sbgn-edit.js checks both ways against the converter on every SBGN-ML map of the demo.
//   unique(sbgnText, baseGraphml, opt) -> sbgnText with a glyph whose id an earlier glyph has renamed as sbgnml.read
//     reads it, arcs at the ends baseGraphml gives them (tests/sbgn-unique.js).
// Glyphs the converter leaves out (tags, terminals, clone markers have no box) and arcs to them are not moved.
(function (root) {
  'use strict';
  var YNS = 'http://www.yworks.com/xml/graphml', GNS = 'http://graphml.graphdrawing.org/xmlns';
  // a state variable's width at 18 high, text 10: a copy of sbgnml_read's HELV and stateWidth (the master, taken from
  // the converter's layout.state_width), so this module loads alone (GraphML maps and the read-ahead's worker load it
  // without the reader); tests/py-copies.js holds the copies to the master
  var HELV = [278, 278, 355, 556, 556, 889, 667, 191, 333, 333, 389, 584, 278, 333, 278, 278, 556, 556, 556, 556,
    556, 556, 556, 556, 556, 556, 278, 278, 584, 584, 584, 556, 1015, 667, 667, 722, 722, 667, 611, 778,
    722, 278, 500, 667, 556, 833, 722, 778, 667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611, 278,
    278, 278, 469, 556, 333, 556, 556, 500, 556, 556, 278, 556, 556, 222, 222, 500, 222, 833, 556, 556,
    556, 556, 333, 500, 278, 556, 500, 722, 500, 500, 500, 334, 260, 334, 584], SV_SHORT = 7;
  function stateWidth(texts, text) {
    var len = function (t) { return Array.from(t).length; };
    var need = function (t) { var w = 0; Array.from(t).forEach(function (ch) { var c = ch.codePointAt(0); w += c >= 32 && c < 127 ? HELV[c - 32] : 556; }); return Math.max(18, Math.ceil(w / 100 + 0.7 * 18)); };
    var w = Math.max.apply(null, texts.filter(function (t) { return len(t) <= SV_SHORT; }).map(need).concat([18]));
    return text == null || len(text) <= SV_SHORT ? w : Math.max(w, need(text));
  }
  // a state variable's width on an SBGN-ML map at 18 high, text 10 (a new one, Standard sizes): one width for every
  // text of up to SV_ONE characters (a variable's values alike, as active and inactive), SV_SIDE beside the text on
  // each side, at least a circle; a longer text its own
  var SV_ONE = 8, SV_SIDE = 7;
  function svWidth(texts, text) {
    var len = function (t) { return Array.from(t).length; };
    var need = function (t) { var w = 0; Array.from(t).forEach(function (ch) { var c = ch.codePointAt(0); w += c >= 32 && c < 127 ? HELV[c - 32] : 556; }); return Math.max(18, Math.ceil(w / 100 + 2 * SV_SIDE)); };
    var w = Math.max.apply(null, texts.filter(function (t) { return len(t) <= SV_ONE; }).map(need).concat([18]));
    return text == null || len(text) <= SV_ONE ? w : Math.max(w, need(text));
  }
  function DP(opt) { return (opt && opt.DOMParser) || root.DOMParser; }
  function kids(el, name) { var out = []; for (var c = el.firstChild; c; c = c.nextSibling) if (c.nodeType === 1 && (!name || c.localName === name)) out.push(c); return out; }
  function kid(el, name) { return kids(el, name)[0] || null; }
  function F(v) { return parseFloat(v); }
  // Python's repr of a float (graphml.write writes every number so): a copy of sbgnml_read's, its master, kept so this
  // module loads alone (tests/py-copies.js)
  function repr(v) {
    if (v === 0) return 1 / v < 0 ? '-0.0' : '0.0';
    if (!isFinite(v)) return v !== v ? 'nan' : v > 0 ? 'inf' : '-inf';
    var a = Math.abs(v);
    if (a >= 1e16 || a < 1e-4) {
      var e = v.toExponential(), m = e.match(/^(-?[\d.]+)e([+-])(\d+)$/);
      return m[1] + 'e' + m[2] + (m[3].length < 2 ? '0' : '') + m[3];
    }
    var s = String(v);
    return /[.e]/.test(s) ? s : s + '.0';
  }
  // an attribute's value as XML text (an id may hold & < > ")
  function esc(v) { return String(v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/\n/g, '&#10;').replace(/\r/g, '&#13;').replace(/\t/g, '&#9;'); }   // line breaks kept: read raw, they turn to spaces
  // the element before el among its parent's children (the start before an arc's first next)
  function prevEl(el) { var p = el.previousSibling; while (p && p.nodeType !== 1) p = p.previousSibling; return p; }
  // a number written into the SBGN-ML file: four places at most, as short as it goes
  function num(v) { var r = Math.round(v * 10000) / 10000; return String(r === 0 ? 0 : r); }

  // the start tags of a text in document order, which is the order of its elements (getElementsByTagName('*')), and
  // edits by element: an attribute's value set, a span replaced; applied from the end, so every place stays valid
  function Tags(t, doc) {
    this.t = t; this.ed = []; this.at = new Map();
    var re = /<!--[\s\S]*?-->|<!\[CDATA\[[\s\S]*?\]\]>|<\?[\s\S]*?\?>|<![^>]*>|<\/[^>]*>|<([A-Za-z_][^\s/>]*)(?:\s+[^\s=/>]+\s*=\s*(?:"[^"]*"|'[^']*'))*\s*(\/?)>/g, m, list = [];
    while ((m = re.exec(t))) if (m[1]) list.push([m.index, m.index + m[0].length, !!m[2]]);
    var all = doc.getElementsByTagName('*');
    if (all.length !== list.length) throw new Error('the file is not read tag for tag');
    for (var i = 0; i < all.length; i++) this.at.set(all[i], list[i]);
  }
  Tags.prototype.set = function (el, k, v) {   // the attribute's value, added before the tag's end when missing
    v = esc(v);
    var s = this.at.get(el), tag = this.t.slice(s[0], s[1]), re = new RegExp('(\\s' + k.replace(/[.:]/g, '\\$&') + '\\s*=\\s*)("[^"]*"|\'[^\']*\')'), m = tag.match(re);
    if (m) { var from = s[0] + m.index + m[1].length; this.ed.push([from, from + m[2].length, '"' + v + '"']); }
    else { var end = s[1] - (s[2] ? 2 : 1); while (/\s/.test(this.t[end - 1])) end--; this.ed.push([end, end, ' ' + k + '="' + v + '"']); }   // before the space ahead of /> or >, so unset gives the tag back as it was
  };
  Tags.prototype.unset = function (el, k) {   // the attribute taken out, where the tag has it
    var s = this.at.get(el), tag = this.t.slice(s[0], s[1]), m = tag.match(new RegExp('\\s+' + k.replace(/[.:]/g, '\\$&') + '\\s*=\\s*("[^"]*"|\'[^\']*\')'));
    if (m) this.ed.push([s[0] + m.index, s[0] + m.index + m[0].length, '']);
  };
  Tags.prototype.end = function (el) {   // where the element ends (a self-closed tag, or its end tag)
    var s = this.at.get(el);
    if (s[2]) return s[1];
    var name = this.t.slice(s[0] + 1).match(/^[^\s/>]+/)[0], re = new RegExp('<(/?)' + name.replace(/[.:]/g, '\\$&') + '(?=[\\s/>])[^>]*?(/?)>', 'g'), m, depth = 1;   // nested ones of the same name (a group's graph) counted
    re.lastIndex = s[1];
    while ((m = re.exec(this.t))) { if (m[1]) depth--; else if (!m[2]) depth++; if (!depth) return m.index + m[0].length; }
    return this.t.length;
  };
  Tags.prototype.indent = function (el) { var s = this.at.get(el), i = this.t.lastIndexOf('\n', s[0]); return this.t.slice(i + 1, s[0]).match(/^\s*/)[0]; };
  Tags.prototype.text = function () {
    var t = this.t;
    this.ed.sort(function (a, b) { return b[0] - a[0] || b[1] - a[1]; }).forEach(function (e) { t = t.slice(0, e[0]) + e[2] + t.slice(e[1]); });
    return t;
  };

  Tags.prototype.cut = function (el) {   // the element taken out, with the line it stood on when it stood alone there
    var s = this.at.get(el), i = this.t.lastIndexOf('\n', s[0] - 1), from = /^\s*$/.test(this.t.slice(i + 1, s[0])) && i >= 0 ? i : s[0];
    this.ed.push([from, this.end(el), '']);
  };
  // glyphs deleted in the editor: their ids kept in a comment at the end of the editor's GraphML, so
  // write() takes them out of the file (a glyph the GraphML lacks is no proof: the converter leaves some out)
  var GONE = /<!-- deleted: ([^>]*?) -->/;
  function gone(gtext) { var m = gtext.match(GONE); return m ? m[1].split(' ').map(decodeURIComponent) : []; }
  function goneMark(t, ids) {   // the ids added to the comment (encoded: an id with -- would end the comment)
    var all = gone(t).concat(ids).filter(function (x, i, a) { return x && a.indexOf(x) === i; });
    var mark = '<!-- deleted: ' + all.map(function (x) { return encodeURIComponent(x).replace(/-/g, '%2D'); }).join(' ') + ' -->';
    return GONE.test(t) ? t.replace(GONE, mark) : t.replace(/\s*$/, '\n' + mark + '\n');
  }

  // ---------- the SBGN-ML side, read as sbgnml.read reads it ----------
  function sbgn(t, opt) {
    var doc = new (DP(opt))().parseFromString(t.replace(/^\ufeff/, ''), 'application/xml');
    if (doc.getElementsByTagName('parsererror').length) throw new Error('not a readable SBGN-ML file');
    var map = kids(doc.documentElement, 'map')[0], S = { doc: doc, glyph: {}, port: {}, portOf: {}, arc: {} };
    var walk = function (g) {
      var i = g.getAttribute('id'), b = kid(g, 'bbox');
      if (i && b) S.glyph[i] = { el: g, bbox: b, box: ['x', 'y', 'w', 'h'].map(function (k) { return F(b.getAttribute(k)); }) };
      kids(g, 'port').forEach(function (p) { S.port[p.getAttribute('id')] = p; S.portOf[p.getAttribute('id')] = i; });
      kids(g, 'glyph').forEach(walk);
    };
    kids(map, 'glyph').forEach(walk);
    var taken = {}, k = 0;   // an arc with no id: the id the reader gives it (sbgnml_read arcIds, the master), on the element read here, not in the text
    Array.prototype.forEach.call(doc.getElementsByTagName('*'), function (e) { if (e.hasAttribute('id')) taken[e.getAttribute('id')] = 1; });
    S.ownId = {};
    kids(map, 'arc').forEach(function (a) {
      if (!a.hasAttribute('id')) { do k++; while (taken['arc_e' + k]); taken['arc_e' + k] = 1; a.setAttribute('id', 'arc_e' + k); S.ownId['arc_e' + k] = 1; }
      S.arc[a.getAttribute('id')] = a;
    });
    return S;
  }
  function xy(el) { return el ? [F(el.getAttribute('x')), F(el.getAttribute('y'))] : null; }
  // A glyph whose id an earlier glyph of the map has is given <id>_<k> (k from 2, the first id not in the map: glyphs,
  // ports, arcs), as sbgnml.read reads it (unique_ids); each arc naming such an id takes the end the build's GraphML g0
  // gave it (sbgnml.read chose by where the arc's end lies), and a render style listing the id lists the new one too.
  // The file made valid when it is opened for editing, under the ids of g0. A file without such ids is returned as it is.
  function unique(t, g0, opt) {
    var re = /<(?:[\w.-]+:)?glyph\b[^>]*?\sid\s*=\s*(["'])([^"']*)\1/g, m, seen0 = {}, dup = false;
    while ((m = re.exec(t)) && !dup) { dup = !!seen0[m[2]]; seen0[m[2]] = 1; }
    if (!dup) return t;
    var doc = new (DP(opt))().parseFromString(t.replace(/^﻿/, ''), 'application/xml');
    if (doc.getElementsByTagName('parsererror').length) return t;
    var map = kids(doc.documentElement, 'map')[0];
    if (!map) return t;
    var all = Array.prototype.slice.call(map.getElementsByTagName('*')), taken = {}, seen = {}, shared = {}, made = [];
    all.forEach(function (e) { if (e.getAttribute('id')) taken[e.getAttribute('id')] = 1; });
    all.forEach(function (g) {
      if (g.localName !== 'glyph') return;
      var i = g.getAttribute('id');
      if (!seen[i]) { seen[i] = 1; return; }
      var k = seen[i] + 1; while (taken[i + '_' + k]) k++;
      seen[i] = k; taken[i + '_' + k] = 1; made.push([g, i, i + '_' + k]);
      (shared[i] = shared[i] || [i]).push(i + '_' + k);
    });
    if (!made.length) return t;
    var T = new Tags(t, doc);
    made.forEach(function (q) { T.set(q[0], 'id', q[2]); });
    all.forEach(function (st) {   // the renamed glyph keeps the style of its id (sbgnml.read styles both by the file's id)
      if (st.localName !== 'style' || !st.getAttribute('idList')) return;
      var l = st.getAttribute('idList').split(/\s+/), add = made.filter(function (q) { return l.indexOf(q[1]) >= 0; }).map(function (q) { return q[2]; });
      if (add.length) T.set(st, 'idList', l.concat(add).join(' '));
    });
    var ends = {}, k2 = {};   // arc id -> the ends of g0's edges of that id, in order (two arcs of one id matched by their order)
    if (g0) Array.prototype.forEach.call(new (DP(opt))().parseFromString(g0, 'application/xml').getElementsByTagNameNS(GNS, 'edge'), function (e) {
      (ends[e.getAttribute('id')] = ends[e.getAttribute('id')] || []).push({ s: e.getAttribute('source'), t: e.getAttribute('target') });
    });
    all.forEach(function (a) {
      if (a.localName !== 'arc') return;
      var id = a.getAttribute('id'), j = k2[id] = (k2[id] || 0) + 1, e = (ends[id] || [])[j - 1];
      if (!e) return;   // not drawn: as it was
      [['source', e.s], ['target', e.t]].forEach(function (q) {
        var r = a.getAttribute(q[0]);
        if (shared[r] && q[1] !== r && shared[r].indexOf(q[1]) >= 0) T.set(a, q[0], q[1]);
      });
    });
    return T.text();
  }

  function centre(b) { return [b[0] + b[2] / 2, b[1] + b[3] / 2]; }
  function boxCut(b, aim) {   // where the line from the box's centre toward aim leaves the box
    var c = centre(b), u = [aim[0] - c[0], aim[1] - c[1]];
    if (!u[0] && !u[1]) return c;
    var tt = Math.min(u[0] ? b[2] / 2 / Math.abs(u[0]) : Infinity, u[1] ? b[3] / 2 / Math.abs(u[1]) : Infinity);
    return [c[0] + tt * u[0], c[1] + tt * u[1]];
  }
  // sbgnml.at: where an arc meets its glyph, from the glyph's centre
  function at(S, gid, ref, p, q, flux) {   // flux false: an arc ending at a port that is not a consumption's or a gate input's (a modifier), read as the centre
    var c = centre(S.glyph[gid].box);
    if (ref !== gid) { var P = flux !== false && xy(S.port[ref]); return P ? [P[0] - c[0], P[1] - c[1]] : [0, 0]; }
    if (!p || !q) return [0, 0];
    var ux = q[0] - c[0], uy = q[1] - c[1], vx = p[0] - c[0], vy = p[1] - c[1], n = Math.hypot(ux, uy);
    if (!n || (Math.abs(ux * vy - uy * vx) / n <= 1.5 && ux * vx + uy * vy >= 0)) return [0, 0];
    return [vx, vy];
  }
  function flux(a) { return /^(consumption|logic arc)$/.test(a.getAttribute('class')); }   // sbgnml.read's flux
  function ends(S, a) {   // [glyph of the source, of the target, the file's start, end, next points]
    var s = a.getAttribute('source'), t = a.getAttribute('target');
    return [S.portOf[s] || s, S.portOf[t] || t, xy(kid(a, 'start')), xy(kid(a, 'end')), filePts(a)];
  }

  // ---------- the GraphML side ----------
  function realizer(n) {   // the node's realizer shown (a group's active one), as graphml.realizer and the editor take it
    var dd = kids(n, 'data');
    for (var i = 0; i < dd.length; i++) {
      var r = kids(dd[i]).filter(function (c) { return c.namespaceURI === YNS; })[0];
      if (!r) continue;
      if (r.localName === 'ProxyAutoBoundsNode') { var rs = r.getElementsByTagNameNS(YNS, 'Realizers')[0]; return rs ? kids(rs)[parseInt(rs.getAttribute('active') || '0', 10)] : null; }
      return r;
    }
    return null;
  }
  // the last text read for questions that change nothing (reversibility, activities, choices): read once, asked many times (the
  // edit panel asks every process at the opening). Never handed to a writer, which changes the document it reads
  var readG = null, readS = null;
  function gmlRead(t, opt) { var P = DP(opt); if (!readG || readG.t !== t || readG.P !== P) readG = { t: t, P: P, G: gml(t, opt) }; return readG.G; }
  function sbgnRead(t, opt) { var P = DP(opt); if (!readS || readS.t !== t || readS.P !== P) readS = { t: t, P: P, S: sbgn(t, opt) }; return readS.S; }
  function gml(t, opt) {
    var doc = new (DP(opt))().parseFromString(t, 'application/xml'), G = { doc: doc, node: {}, edge: {}, ids: [] };
    Array.prototype.forEach.call(doc.getElementsByTagNameNS(GNS, 'node'), function (n) {
      var r = realizer(n), geo = r && kid(r, 'Geometry');
      if (geo) G.ids.push(n.getAttribute('id'));
      if (geo) G.node[n.getAttribute('id')] = { el: n, geo: geo, box: ['x', 'y', 'width', 'height'].map(function (k) { return F(geo.getAttribute(k)); }) };
    });
    Array.prototype.forEach.call(doc.getElementsByTagNameNS(GNS, 'edge'), function (e) {
      var path = e.getElementsByTagNameNS(YNS, 'Path')[0];
      if (!path) return;
      G.edge[e.getAttribute('id')] = { el: e, path: path, s: e.getAttribute('source'), t: e.getAttribute('target'),
        off: ['sx', 'sy', 'tx', 'ty'].map(function (k) { return F(path.getAttribute(k)) || 0; }),
        pts: kids(path, 'Point').map(xy), ptEl: kids(path, 'Point') };
    });
    return G;
  }

  // the GraphML of sbgnText: baseGraphml with the places sbgnml.read takes from sbgnText (graphml.write's numbers)
  function graphml(t, base, opt) {   // a glyph's references taken from the file last (refsIn); its clone marker and binding class as the file has them (follow)
    var g = refsIn(t, graphml0(t, base, opt), opt), M = follow(t, g, opt);
    return backgroundIn(t, circlesIn(t, beadsIn(t, shapesIn(t, Object.keys(M).length ? setPropsAll(g, M, opt) : g, opt), opt), opt), opt);
  }
  function graphml0(t, base, opt) {
    var S = sbgn(t, opt), G = gml(base, opt), T = new Tags(base, G.doc), out = {}, St = styles(S);
    Object.keys(G.node).forEach(function (id) {   // a glyph deleted in the editor: its node and lines out
      if (S.glyph[id] || S.port[id] || S.arc[id] || id.indexOf('|') >= 0 || !classOfCfg(cfgOf(G.node[id].geo.parentNode))) return;
      out[id] = 1;
    });
    Object.keys(out).forEach(function (id) {   // only the outermost cut: a glyph deleted with the compartment round it goes with it (two overlapping cuts break the file)
      for (var up = G.node[id].el.parentNode; up && up.nodeType === 1; up = up.parentNode) if (up.localName === 'node' && out[up.getAttribute('id')]) return;
      T.cut(G.node[id].el);
    });
    Object.keys(G.edge).forEach(function (id) {   // at a glyph deleted, or deleted itself (every edge of the converter's is an arc of the file)
      var e = G.edge[id];
      if (!S.arc[id]) T.cut(e.el);
    });
    Object.keys(G.node).forEach(function (id) {
      var g = S.glyph[id], n = G.node[id];
      if (!g) return;
      if (g.el.getAttribute('class') === 'submap') { var sr = n.geo.parentNode;   // yEd's Submap with its terminals, Activity Flow or PD as sbgnml.read
        if (sr.localName === 'GenericNode' && cfgOf(sr) !== 'Submap') T.set(sr, 'configuration', 'com.yworks.sbgn.Submap'); }
      if (/^(tag|terminal)$/.test(g.el.getAttribute('class') || '')) setWay(T, n.geo.parentNode, fileWay(g.el));   // its orientation as the file has it
      var ec = (g.el.getAttribute('class') || '').replace(/ multimer$/, ''), er = n.geo.parentNode;   // an entity made another (entityKind): its shape the file's class
      if (ENTITY.test(ec) && ENTITY.test(classOfCfg(cfgOf(er)) || '') && cfgOf(er) !== MAKE[ec]) T.set(er, 'configuration', 'com.yworks.sbgn.' + MAKE[ec]);
      var B = g.box, w = B[2], h = B[3], to = function (el, k, v) { if (el.getAttribute(k) !== v) T.set(el, k, v); };
      ['x', 'y', 'width', 'height'].forEach(function (k, j) { to(n.geo, k, repr(B[j])); });
      var gc = g.el.getAttribute('class') || '';
      var nw = LOOKS.test(gc) ? setLook(T, G, id, fileLook(St, id, gc), B) : null;   // nw: the name's width at the file's font, where it differs   // the file's look (a draft, a build of an older converter): what its styles state, else the converter's template
      // what graphml.write works out from the box: the state variables' and units of information's places (their ratios
      // read from the file as sbgnml.read reads them; a unit without a box spread along the top), a compartment's name
      // where the file has it. Counted by kind: one deleted in the editor is cut
      var r = n.geo.parentNode, labs = kids(r, 'NodeLabel'), icons = labs.filter(function (l) { return l.getAttribute('iconData'); });
      var states = kids(g.el, 'glyph').filter(function (c) { return c.getAttribute('class') === 'state variable'; }), units = unitsOf(g.el), js = 0, ju = 0;
      var R = G.R || (G.R = resources(G));
      icons.forEach(function (l) {
        var p = l.getElementsByTagNameNS(YNS, 'SmartNodeLabelModelParameter')[0], kind = (R[l.getAttribute('iconData')] || {}).kind, rx, ry, j;
        if (!p) return;
        if (kind === 'StateVariable') {
          if ((j = js++) >= states.length) { T.cut(l); return; }   // deleted in the editor
          var cb = kid(states[j], 'bbox'), cx = F(cb.getAttribute('x')) + F(cb.getAttribute('w')) / 2, cy = F(cb.getAttribute('y')) + F(cb.getAttribute('h')) / 2;
          rx = (cx - B[0] - w / 2) / w; ry = (cy - B[1] - h / 2) / h;
          to(p, 'nodeRatioX', repr(rx)); to(p, 'nodeRatioY', repr(ry));
        } else if (kind === 'UnitOfInformation') {
          if ((j = ju++) >= units.length) { T.cut(l); return; }
          var ub = kid(units[j], 'bbox');   // where the file places it, as sbgnml.read reads it; else spread along the top
          rx = uRatio(j, units.length); ry = -0.5;   // its slot, kept where the file's place is the slot (layout.own_places)
          if (ub && w && h) {
            var ux = (F(ub.getAttribute('x')) + F(ub.getAttribute('w')) / 2 - B[0] - w / 2) / w, uy = (F(ub.getAttribute('y')) + F(ub.getAttribute('h')) / 2 - B[1] - h / 2) / h;
            if (Math.abs(ux - rx) > 1e-6 || Math.abs(uy - ry) > 1e-6) { rx = ux; ry = uy; }
          }
          to(p, 'nodeRatioX', repr(rx)); to(p, 'nodeRatioY', repr(ry));
        } else { rx = F(p.getAttribute('nodeRatioX')); ry = F(p.getAttribute('nodeRatioY')); }
        to(l, 'x', repr((0.5 + rx) * w - F(l.getAttribute('width')) / 2)); to(l, 'y', repr((0.5 + ry) * h - F(l.getAttribute('height')) / 2));
      });
      if (g.el.getAttribute('class') === 'compartment') {
        var l = labs.filter(function (x) { return !x.getAttribute('iconData'); })[0], lab = kid(g.el, 'label'), lb = lab && kid(lab, 'bbox');
        if (!l) return;
        var lw = nw != null ? nw : F(l.getAttribute('width'));
        if (!lb) { to(l, 'x', repr((w - lw) / 2)); to(l, 'y', '0.0'); return; }
        var lx = F(lb.getAttribute('x')) - B[0], ly = F(lb.getAttribute('y')) - B[1], np = namePlace(lx, ly, lw, F(l.getAttribute('height')), w, h, F(lb.getAttribute('w')), F(lb.getAttribute('h')));
        to(l, 'x', repr(lx)); to(l, 'y', repr(ly));
        to(l, 'modelPosition', np[0]); to(l, 'borderDistance', repr(np[1]));
      }
    });
    Object.keys(G.edge).forEach(function (id) {
      var a = S.arc[id], e = G.edge[id];
      if (!a) return;
      var fl = fileLook(St, id);
      setLine(T, e.el, fl.line); setWidth(T, e.el, fl.width); setRounded(T, e.el, fileRounded(a));   // the file's colour, width and bends (a draft, a build of an older converter)
      var E = ends(S, a), pts = E[4], want = ARROW[a.getAttribute('class')], ar = e.el.getElementsByTagNameNS(YNS, 'Arrows')[0];
      if (want != null && ar && ar.getAttribute('target') !== want) T.set(ar, 'target', want);   // an id used again by another arc (else a draft reopened over an old build keeps the old arrowhead)
      [['source', 's', 0], ['target', 't', 1]].forEach(function (q) {   // an end moved to another glyph in the editor: that glyph
        if (E[q[2]] !== e[q[1]] && G.node[E[q[2]]] && G.node[e[q[1]]]) { T.set(e.el, q[0], E[q[2]]); e[q[1]] = E[q[2]]; }
      });
      if (E[0] !== e.s || E[1] !== e.t || !S.glyph[E[0]] || !S.glyph[E[1]]) return;   // an activity's arcs moved to its entity: as the converter left them
      var o = at(S, E[0], a.getAttribute('source'), E[2], (pts.length ? pts : [E[3]])[0])
        .concat(at(S, E[1], a.getAttribute('target'), E[3], (pts.length ? pts[pts.length - 1] : E[2]), flux(a)));
      ['sx', 'sy', 'tx', 'ty'].forEach(function (k, j) { if (repr(o[j]) !== e.path.getAttribute(k)) T.set(e.path, k, repr(o[j])); });
      var same = pts.length === e.pts.length && pts.every(function (p, j) { return repr(p[0]) === e.ptEl[j].getAttribute('x') && repr(p[1]) === e.ptEl[j].getAttribute('y'); });
      if (same) return;
      // as lxml writes them: the points on the path's line, a path with none closed in itself
      var body = pts.map(function (p) { return '<y:Point x="' + repr(p[0]) + '" y="' + repr(p[1]) + '"/>'; }).join(''), s = T.at.get(e.path);
      T.ed.push([s[1] - (s[2] ? 2 : 1), T.end(e.path), body ? '>' + body + '</y:Path>' : '/>']);
    });
    var out2 = renest(S, made(S, G, T.text(), t, opt), opt);   // nested as the file says
    // an arc whose end is a glyph the base lacks (made in the editor, then given its first arc): the glyph is in the
    // GraphML only now, so the arcs are read again onto it; the rest of a second pass changes nothing
    var late = Object.keys(S.arc).some(function (id) { var E = G.edge[id] && ends(S, S.arc[id]); return !!E && [0, 1].some(function (j) { return !G.node[E[j]] && !!S.glyph[E[j]]; }); });
    out2 = orderG(S, nestG(S, out2, opt), opt);   // a glyph the file holds in a complex that the base has beside it (joined in a draft the base predates); compartments stacked as the file has them
    return late && out2 !== base ? graphml0(t, out2, opt) : out2;
  }
  // what the editor made or renamed that the base GraphML lacks (a draft reopened before the build has drawn it)
  function made(S, G, out, t, opt) {
    var St = null, D = null, H = null, Hfor = null;   // the output read again only after it changed (a reading per glyph freezes a 2 MB map for minutes)
    var svOf = function (g) {   // a glyph's state variables: [text, rx, ry]
      var B = g.box;
      return kids(g.el, 'glyph').filter(function (c) { return c.getAttribute('class') === 'state variable'; }).map(function (c) {
        var st = kid(c, 'state'), cb = kid(c, 'bbox'), cx = F(cb.getAttribute('x')) + F(cb.getAttribute('w')) / 2, cy = F(cb.getAttribute('y')) + F(cb.getAttribute('h')) / 2;
        return [st ? svText(st.getAttribute('value'), st.getAttribute('variable')) : '', (cx - B[0] - B[2] / 2) / B[2], (cy - B[1] - B[3] / 2) / B[3]];
      });
    };
    var props = {};   // activities drawn as such whose properties the base lacks
    var perf = {};   // activities the converter draws as the entity of their performance arc (Newt's hybrid maps): not nodes
    Object.keys(S.arc).forEach(function (k) { if (S.arc[k].getAttribute('class') === 'performance arc') perf[S.arc[k].getAttribute('target')] = 1; });
    Object.keys(S.glyph).forEach(function (id) {
      var g = S.glyph[id], cls = g.el.getAttribute('class') || '', name = nameIn(g.el);
      var au = cls === 'biological activity' ? fileUnit(g.el) : null;   // an activity: its unit
      if (!G.node[id]) {
        var bind = /^(association|dissociation)$/.test(cls);   // a binding glyph (pasted from another map): a process, its class kept as the converter keeps it (the node property SBGN class)
        var base = au != null ? actCls(au) : cls === 'perturbation' ? 'perturbing agent' : cls === 'empty set' ? 'source and sink' : cls === 'terminal' ? 'tag' : bind ? 'process' : cls.replace(/ multimer$/, ''), dk = au != null ? cls : base;   // AF's perturbation: yEd's perturbing agent; PD L1 V2's empty set: the source and sink; a terminal: a tag
        if (cls === 'terminal' && g.el.parentNode.getAttribute('class') !== 'submap') return;
        if (!MAKE[base] || (g.el.parentNode.localName !== 'map' && !inCx(g.el) && cls !== 'terminal') || perf[id]) return;   // a member of a complex: made beside it, then nested (nestG)
        St = St || styles(S); D = D || {}; D[dk] = D[dk] || defaults(t, opt, dk);
        var lk = fileLook(St, id, base), cref = g.el.getAttribute('compartmentRef');
        out = add(out, { id: id, cls: base, activity: au, label: name, box: g.box, parent: cref && S.glyph[cref] ? cref : null, fill: lk.fill, line: lk.line, width: lk.width, font: lk.font || D[dk].font,
                         states: svOf(g), units: unitsOf(g.el).map(unitText), multimer: fileMulti(g.el), way: base === 'tag' ? fileWay(g.el) : null, read: true,
                         letters: GLT.test(base) ? (lk.font != null ? lk.font : Math.round(14 * scaleOf(S) + 0.01) !== 14 ? Math.round(14 * scaleOf(S) + 0.01) : 12) : null }, opt);   // a gate's letters as graphml.write draws them: the file's, else 12 (the map's font where it is not 14)
        if (au != null && fileUnitAt(g)) props[id] = { 'SBGN unit at': fileUnitAt(g) };
        if (au != null && bareUnit(g.el) && fileUnitLook(St, bareUnit(g.el))) props[id] = Object.assign(props[id] || {}, { 'SBGN unit look': fileUnitLook(St, bareUnit(g.el)) });
        if (cls === 'terminal') { Hfor = null; out = terminal(out, id, true, opt); }
        if (bind) { Hfor = null; out = setProps(out, id, { 'SBGN class': cls }, opt); }
        var nlb = cls === 'compartment' && kid(g.el, 'label') && kid(kid(g.el, 'label'), 'bbox');
        if (nlb) {   // its name where the file has it (namePlace), as graphml() reads a compartment of the base
          var NG = gml(out, opt), nl = labelsOf(NG, id).main;
          if (nl) { var np = namePlace(F(nlb.getAttribute('x')) - g.box[0], F(nlb.getAttribute('y')) - g.box[1], F(nl.getAttribute('width')), F(nl.getAttribute('height')), g.box[2], g.box[3], F(nlb.getAttribute('w')), F(nlb.getAttribute('h'))); out = nameAt(out, id, np[0], opt); }
        }
        return;
      }
      if (au != null) {   // an activity's unit set in a draft the base predates, or a base of an older build without the properties
        if (Hfor !== out) { H = gml(out, opt); Hfor = out; }
        if (actOf(H, id) !== au) {
          if (cfgOf(H.node[id].geo.parentNode) === MAKE[actCls(au)] && actOf(H, id) == null) props[id] = { 'SBGN class': 'biological activity', 'SBGN unit': au || null, 'SBGN AF class': null };   // drawn so already: its properties, all in one pass below (a reading per activity takes seconds)
          else out = activity(out, id, au, opt);
        }
        if (Hfor !== out) { H = gml(out, opt); Hfor = out; }
        var pat = propEl(H, id, 'SBGN unit at'), at = fileUnitAt(g);
        if ((pat ? ownText(pat).trim() : null) !== at) props[id] = Object.assign(props[id] || {}, { 'SBGN unit at': at });
        St = St || styles(S);
        var plk = propEl(H, id, 'SBGN unit look'), ulk = bareUnit(g.el) ? fileUnitLook(St, bareUnit(g.el)) : null;
        if ((plk ? ownText(plk).trim() : null) !== ulk) props[id] = Object.assign(props[id] || {}, { 'SBGN unit look': ulk });   // its own look as the file has it now   // the unit's place as the file has it now (moved on a resize)
      } else if (KEPN.test(cls) || cls === 'phenotype' || cls === 'perturbation') {   // an activity of the base that the file has since turned PD (toPd): its class off, as the converter reads the entity; a perturbing agent turned a perturbation or back (toAf, toPd): its class
        if (Hfor !== out) { H = gml(out, opt); Hfor = out; }
        var pc = H.node[id] && propEl(H, id, 'SBGN class'), pv = pc ? ownText(pc).trim() : '', agent = cls === 'perturbing agent' || cls === 'perturbation';
        // the activity kept for the map turning AF again (so a unit set by hand does not go back to the base's, and a new
        // activity's and a protein's unit are not lost): its unit stays ('SBGN unit'), marked 'SBGN AF class' (afUnitOf),
        // neither drawn nor read by the converter
        if (H.node[id] && actOf(H, id) != null && !/ multimer$/.test(cls) && unitFor(cls) != null && cfgOf(H.node[id].geo.parentNode) !== MAKE[cls]) { out = activity(out, id, unitFor(cls), opt); H = gml(out, opt); Hfor = out; }   // a unit the file was written with since (a draft reopened): its shape
        if (H.node[id] && actOf(H, id) != null) props[id] = { 'SBGN class': agent ? cls : null, 'SBGN AF class': 'biological activity' };
        else if (H.node[id] && agent && /^(perturbing agent|perturbation)$/.test(pv) && pv !== cls) props[id] = { 'SBGN class': cls, 'SBGN unit': null };
      }
      if (cls === 'tag' || cls === 'terminal') {   // a tag joined to a submap or taken out of one in a draft the base predates
        if (Hfor !== out) { H = gml(out, opt); Hfor = out; }
        if (H.node[id] && isTag(H, id) && isTerm(H, id) !== (cls === 'terminal')) out = terminal(out, id, cls === 'terminal', opt);
      }
      if (PROC.test(cls) || GATES.test(cls)) {   // a process's (a gate's) kind changed in a draft the base predates: its sign
        if (Hfor !== out) { H = gml(out, opt); Hfor = out; }
        if (H.node[id] && classOfR(H.node[id].geo.parentNode) !== cls) out = kind(out, id, cls, opt);
        return;
      }
      if (!NAMED.test(cls)) return;
      if (Hfor !== out) { H = gml(out, opt); Hfor = out; }
      var L = labelsOf(H, id);
      if (L.main && ownText(L.main) !== name) out = label(out, id, name, opt);
      var svs = L.icons.filter(function (q) { return q[1].kind === 'StateVariable'; }), uis = L.icons.filter(function (q) { return q[1].kind === 'UnitOfInformation'; });
      var multi = isMulti(H, id);
      svOf(g).forEach(function (q, j) {
        if (j >= svs.length) out = state(out, id, q[0], q[1], q[2], opt);
        else if ((svs[j][1].text || '') !== q[0]) out = stateValue(out, id, j, q[0], opt);
      });
      unitsOf(g.el).map(unitText).forEach(function (u, j) {
        if (j >= uis.length) out = unit(out, id, u, opt);
        else if ((uis[j][1].text || '') !== u) out = unitValue(out, id, j, u, opt);
      });
      if (multi !== fileMulti(g.el)) out = multimer(out, id, !multi, opt);
    });
    if (Object.keys(props).length) out = setPropsAll(out, props, opt);
    // arcs the editor made: their edges, the ends as the converter reads them from the file
    var A = [];
    Object.keys(S.arc).forEach(function (id) {
      var a = S.arc[id], E = ends(S, a), c = a.getAttribute('class'), head = ARROW[c];
      if (G.edge[id] || head == null || !S.glyph[E[0]] || !S.glyph[E[1]]) return;
      if (Hfor !== out) { H = gml(out, opt); Hfor = out; }
      if (!H.node[E[0]] || !H.node[E[1]]) return;
      var pts = E[4], o = at(S, E[0], a.getAttribute('source'), E[2], (pts.length ? pts : [E[3]])[0])
        .concat(at(S, E[1], a.getAttribute('target'), E[3], (pts.length ? pts[pts.length - 1] : E[2]), flux(a)));
      A.push([id, E[0], E[1], o, head, pts, fileRounded(a), beziersOf(a) ? 0 : fileCurve(a)]);   // curved as the reader makes it: SBGN-ML's own curve straightness 0, else the drawing's curve mark
    });
    if (A.length) out = edgesIn(out, H, A);
    return countsIn(out, S, opt);
  }

  // ---------- cardinality (the converter's D37): an arc's cardinality glyph in the file, its number as a label on the
  // edge in the GraphML, placed as layout.count_box and graphml.write place it (the same arithmetic, so the same digits)
  var CARD = /^\s*(\d+(\.\d+)?|\?)\s*$/;
  var LAB = ['<y:EdgeLabel alignment="center" backgroundColor="#FFFFFF" configuration="AutoFlippingLabel" distance="2.0" fontFamily="Dialog" fontSize="9" fontStyle="plain" height="',
    '" horizontalTextPosition="center" iconTextGap="4" lineColor="#9AA0A6" modelName="six_pos" modelPosition="', '" preferredPlacement="anywhere" ratio="', '" textColor="#9AA0A6" verticalTextPosition="bottom" visible="true" width="',
    '" x="', '" xml:space="preserve" y="', '">', '<y:PreferredPlacementDescriptor angle="0.0" angleOffsetOnRightSide="0" angleReference="absolute" angleRotationOnRightSide="co" distance="-1.0" frozen="true" placement="anywhere" side="anywhere" sideReference="relative_to_edge_flow"/></y:EdgeLabel>'];
  function countText(v) {   // layout.count_text: ?, or a number as Python writes it (2, not 2.0; 2.5); anything else null
    var m = CARD.exec(v == null ? '' : String(v));
    if (!m) return null;
    if (m[1] === '?') return '?';
    var n = Number(m[1]);
    return n === Math.floor(n) ? String(n) : repr(n);
  }
  function arcCard(a) { return kids(a, 'glyph').filter(function (c) { return /^(cardinality|stoichiometry)$/.test(c.getAttribute('class')); })[0] || null; }   // stoichiometry: Reactome's class for it
  function arcCount(a) { var g = arcCard(a), l = g && kid(g, 'label'); return l ? countText(l.getAttribute('text')) : null; }
  function edgeLab(e) { return Array.prototype.filter.call(e.getElementsByTagNameNS(YNS, 'EdgeLabel'), function (l) { return CARD.test(ownText(l)); })[0] || null; }
  function isProcN(G, id) { var n = G.node[id]; return !!n && cfgOf(n.geo.parentNode) === 'Process'; }
  function fluxE(G, e) {   // layout.flux on the GraphML: a plain line at a process (either way) or a production out of one
    var ar = e.el.getElementsByTagNameNS(YNS, 'Arrows')[0], hd = ar ? ar.getAttribute('target') : 'none', s = isProcN(G, e.s), t = isProcN(G, e.t);
    return !!G.node[e.s] && !!G.node[e.t] && (((hd === 'none' || !hd) && s !== t) || (hd === 'delta' && s && !t));
  }
  function centreOf(b) { return [b[0] + b[2] / 2, b[1] + b[3] / 2]; }
  function borderOf(b, p) {   // sbgnml.border: where the line from the box's centre to p leaves it
    var c = centreOf(b), dx = p[0] - c[0], dy = p[1] - c[1];
    if (!dx && !dy) return c;
    var t = Math.min(dx ? b[2] / 2 / Math.abs(dx) : Infinity, dy ? b[3] / 2 / Math.abs(dy) : Infinity);
    return [c[0] + t * dx, c[1] + t * dy];
  }
  // a cardinality's place (pos): { r: how far along its line from the entity (0) to the process (1), s: its side, 1 on
  // the left of that way (the normal -uy, ux), -1 on the right }; null: the middle, above it (right of a line near upright)
  function countLine(G, e) {   // layout.count_line: the line from where it leaves its entity to where it meets its process
    var first = !isProcN(G, e.s), E = G.node[first ? e.s : e.t].box, Hb = G.node[first ? e.t : e.s].box, Hc = centreOf(Hb);
    var at = first ? e.off.slice(0, 2) : e.off.slice(2), hub = first ? e.off.slice(2) : e.off.slice(0, 2), pts = first ? e.pts : e.pts.slice().reverse();
    var nxt = pts.length ? pts[0] : [Hc[0] + hub[0], Hc[1] + hub[1]], Ec = centreOf(E);
    var p0 = at[0] || at[1] ? [Ec[0] + at[0], Ec[1] + at[1]] : borderOf(E, nxt);
    var p1 = hub[0] || hub[1] ? [Hc[0] + hub[0], Hc[1] + hub[1]] : borderOf(Hb, pts.length ? pts[pts.length - 1] : p0);
    return [p0].concat(pts, [p1]);
  }
  function lineLens(line) { var lens = []; for (var i = 0; i + 1 < line.length; i++) { var ax = line[i + 1][0] - line[i][0], ay = line[i + 1][1] - line[i][1]; lens.push(Math.sqrt(ax * ax + ay * ay)); } return lens; }
  function countOn(line, text, pos) {   // layout.count_on: the box [x, y, w, h] at pos on the line, a long side along it, 1 px off it
    var lens = lineLens(line), tot = 0, k = 0;
    lens.forEach(function (v) { tot += v; });
    var half = tot * (pos ? pos.r : 0.5);
    while (k < lens.length - 1 && half > lens[k]) { half -= lens[k]; k++; }
    var L = lens[k] || 1, ux = (line[k + 1][0] - line[k][0]) / L, uy = (line[k + 1][1] - line[k][1]) / L;
    if (!lens[k]) { ux = 1; uy = 0; }
    var mx = line[k][0] + ux * half, my = line[k][1] + uy * half, nx = -uy, ny = ux;
    if (pos ? pos.s < 0 : (Math.abs(ny) < 0.2 ? nx < 0 : ny > 0)) { nx = -nx; ny = -ny; }
    var w = 5 * text.length + 6, h = 11, side = 1 + Math.abs(nx) * w / 2 + Math.abs(ny) * h / 2;
    var cx = mx + nx * side, cy = my + ny * side;
    return [cx - w / 2, cy - h / 2, w, h];
  }
  function countAlong(line, P) {   // layout.count_place's walk: the nearest point of the line to P as [r, s] (unrounded), null for a line of no length
    var lens = lineLens(line), tot = 0, acc = 0, best = null;
    lens.forEach(function (v) { tot += v; });
    if (!tot) return null;
    for (var k = 0; k < lens.length; k++) {
      if (!lens[k]) { acc += lens[k]; continue; }
      var a = line[k], ux = (line[k + 1][0] - a[0]) / lens[k], uy = (line[k + 1][1] - a[1]) / lens[k];
      var t = Math.max(0, Math.min(lens[k], (P[0] - a[0]) * ux + (P[1] - a[1]) * uy)), qx = a[0] + ux * t, qy = a[1] + uy * t;
      var d = Math.sqrt((P[0] - qx) * (P[0] - qx) + (P[1] - qy) * (P[1] - qy));
      if (!best || d < best[0]) best = [d, (acc + t) / tot, (P[0] - qx) * -uy + (P[1] - qy) * ux >= 0 ? 1 : -1];
      acc += lens[k];
    }
    return [best[1], best[2]];
  }
  function countPlace(line, b) {   // layout.count_place: the pos of a box [x, y, w, h] drawn by its line (null: the middle, its usual side)
    var q = countAlong(line, centreOf(b));
    if (!q) return null;
    var r = Math.round(q[0] * 10000) / 10000;
    if (Math.abs(r - 0.5) < 0.005) {
      var d = countOn(line, 'x', null), u = countOn(line, 'x', { r: 0.5, s: q[1] });
      if (Math.abs(d[0] - u[0]) < 0.01 && Math.abs(d[1] - u[1]) < 0.01) return null;
      r = 0.5;
    }
    return { r: r, s: q[1] };
  }
  function bboxOf(g) { var bb = g && kid(g, 'bbox'); return bb ? ['x', 'y', 'w', 'h'].map(function (k) { return parseFloat(bb.getAttribute(k)) || 0; }) : null; }
  function samePos(a, b) { return (!a && !b) || (!!a && !!b && Math.abs(a.r - b.r) < 0.00005 && a.s === b.s); }
  function labPos(l) {   // a label's pos: ratio and the six_pos side (scentr left, tcentr right), center the usual place
    var m = l.getAttribute('modelPosition'), r = parseFloat(l.getAttribute('ratio'));
    return m === 'scentr' || m === 'tcentr' ? { r: isNaN(r) ? 0.5 : r, s: m === 'scentr' ? 1 : -1 } : null;
  }
  function countBox(G, e, text, pos) { return countOn(countLine(G, e), text, pos); }
  function labXml(G, e, text, pos) {   // graphml.write's label: its place from where the line leaves its source
    var b = countBox(G, e, text, pos), S = G.node[e.s].box, Sc = centreOf(S);
    var s0 = e.off[0] || e.off[1] ? [Sc[0] + e.off[0], Sc[1] + e.off[1]] : borderOf(S, e.pts.length ? e.pts[0] : centreOf(G.node[e.t].box));
    return LAB[0] + repr(b[3]) + LAB[1] + (pos ? (pos.s > 0 ? 'scentr' : 'tcentr') : 'center') + LAB[2] + (pos ? repr(pos.r) : '0.5') + LAB[3] + repr(b[2]) + LAB[4] + repr(b[0] - s0[0]) + LAB[5] + repr(b[1] - s0[1]) + LAB[6] + esc(text) + LAB[7];
  }
  function countSet(T, G, e, want, pos) {   // the edge's label made, changed or taken out (as lxml writes it: before the </y:PolyLineEdge>)
    var have = edgeLab(e.el), x = want ? labXml(G, e, want, pos) : '';
    if (have) { var s0 = T.at.get(have)[0], s1 = T.end(have); if (T.t.slice(s0, s1) !== x) T.ed.push([s0, s1, x]); return; }
    if (!want) return;
    var pl = e.el.getElementsByTagNameNS(YNS, 'PolyLineEdge')[0] || e.path.parentNode, end = T.end(pl), close = T.t.lastIndexOf('</', end);
    T.ed.push([close, close, x]);
  }
  function countsIn(t, S, opt) {   // graphml(): every edge's label as its arc's cardinality (the converter's GraphML)
    if (t.indexOf('<y:EdgeLabel') < 0 && !Object.keys(S.arc).some(function (k) { return arcCard(S.arc[k]); })) return t;
    var G = gml(t, opt), T = new Tags(t, G.doc);
    Object.keys(G.edge).forEach(function (id) {
      var a = S.arc[id], e = G.edge[id];
      if (!a || !/^(consumption|production)$/.test(a.getAttribute('class') || '')) { if (edgeLab(e.el) && a) countSet(T, G, e, null); return; }
      var bb = bboxOf(arcCard(a)), want = fluxE(G, e) ? arcCount(a) : null;
      countSet(T, G, e, want, want && bb ? countPlace(countLine(G, e), bb) : null);
    });
    return T.text();
  }
  //   countOf(g, id) -> the number on the line (its cardinality: '' for none), undefined for a line that takes none
  //   recount(g, id, v) -> g with the line's number v ('' or null: none)
  //   countsOf(g) -> { line id: countOf's answer } for every line that takes a number, in one parse
  function countOf(t, id, opt) { return countsOf(t, opt)[id]; }
  function countsOf(t, opt) {
    var G = gml(t, opt), o = {};
    Object.keys(G.edge).forEach(function (id) {
      var e = G.edge[id], l;
      if (fluxE(G, e)) { l = edgeLab(e.el); o[id] = l ? countText(ownText(l)) : ''; }
    });
    return o;
  }
  function recount(t, id, v, opt) {   // id: one line, or a list of them, one parse
    var G = gml(t, opt), want = countText(v), T = null;
    (Array.isArray(id) ? id : [id]).forEach(function (k) {
      var e = G.edge[k], l;
      if (!e || !fluxE(G, e)) return;
      l = edgeLab(e.el);
      countSet(T = T || new Tags(t, G.doc), G, e, want === '1' ? null : want, l ? labPos(l) : null);
    });
    return T ? T.text() : t;
  }
  //   countsAt(g) -> { line id: { line (entity to process), text, pos, box } } of every line with a cardinality
  //   countMove(g, id, pos) -> g with the cardinality at pos (null: the middle)
  //   countsPlace(g) -> g with every cardinality placed again at its pos on its line as it runs now (after a move)
  function countsAt(t, opt) {   // every line with a cardinality, by its id (one read of the text)
    var o = {};
    if (t.indexOf('<y:EdgeLabel') < 0) return o;
    var G = gml(t, opt);
    Object.keys(G.edge).forEach(function (id) {
      var e = G.edge[id], l = fluxE(G, e) && edgeLab(e.el);
      if (!l) return;
      var text = countText(ownText(l)), pos = labPos(l), line = countLine(G, e);
      o[id] = { line: line, text: text, pos: pos, box: countOn(line, text, pos) };
    });
    return o;
  }
  function countMove(t, id, pos, opt) {
    var G = gml(t, opt), e = G.edge[id], l = e && fluxE(G, e) && edgeLab(e.el);
    if (!l) return t;
    var T = new Tags(t, G.doc), line = countLine(G, e);
    if (pos && Math.abs(pos.r - 0.5) < 1e-9) { var d = countOn(line, 'x', null), u = countOn(line, 'x', pos); if (Math.abs(d[0] - u[0]) < 0.01 && Math.abs(d[1] - u[1]) < 0.01) pos = null; }   // the middle on its usual side: the default
    countSet(T, G, e, countText(ownText(l)), pos);
    return T.text();
  }
  function countsPlace(t, opt) {
    if (t.indexOf('<y:EdgeLabel') < 0) return t;
    var G = gml(t, opt), T = new Tags(t, G.doc);
    Object.keys(G.edge).forEach(function (id) {
      var e = G.edge[id], l = edgeLab(e.el);
      if (l && fluxE(G, e)) countSet(T, G, e, countText(ownText(l)), labPos(l));
    });
    return T.text();
  }
  // write(): every arc's cardinality glyph as the GraphML's label says, the rest byte for byte; a glyph whose arc this save
  // moved (start, next or end changed from the file t0) placed again beside it
  function countsOut(t, gtext, opt, t0) {
    if (gtext.indexOf('<y:EdgeLabel') < 0 && !/class="(cardinality|stoichiometry)"/.test(t)) return t;
    var G = gml(gtext, opt), S = sbgn(t, opt), T = new Tags(t, S.doc), ids = {}, S0 = t0 && t0 !== t ? sbgn(t0, opt) : null;
    var route = function (a) { return a ? kids(a).filter(function (c) { return /^(start|next|end)$/.test(c.localName); }).map(function (c) { return c.getAttribute('x') + ',' + c.getAttribute('y'); }).join(' ') : null; };
    Array.prototype.forEach.call(S.doc.getElementsByTagName('*'), function (el) { var i = el.getAttribute && el.getAttribute('id'); if (i) ids[i] = 1; });
    Object.keys(S.arc).forEach(function (id) {
      var a = S.arc[id], e = G.edge[id];
      if (!e || !/^(consumption|production)$/.test(a.getAttribute('class') || '')) return;
      var l = fluxE(G, e) && edgeLab(e.el), want = l ? countText(ownText(l)) : null, g = arcCard(a), have = arcCount(a);
      var pos = l ? labPos(l) : null, bb = g && kid(g, 'bbox'), line = want ? countLine(G, e) : null;
      var moved = !!(S0 && g && route(S0.arc[id]) !== route(a));   // its line moved by this save
      var dragged = !!(want && bb && !moved && !samePos(pos, countPlace(line, bboxOf(g))));   // its place changed here
      if (want === have && !dragged && (!g || !want || !moved)) return;
      if (!want) { T.cut(g); return; }
      var b = countOn(line, want, pos), pre = a.prefix ? a.prefix + ':' : '';   // the file's prefix, if its elements have one
      if (g) {
        var sg = T.at.get(g), lab = kid(g, 'label'), bx = '<' + pre + 'bbox x="' + num(b[0]) + '" y="' + num(b[1]) + '" w="' + num(b[2]) + '" h="' + num(b[3]) + '"/>';
        if (sg[2]) {   // a self-closed glyph (no label, no bbox): opened, given both, and closed by its end tag
          var e0 = sg[1] - 2; while (/\s/.test(T.t[e0 - 1])) e0--;
          T.ed.push([e0, sg[1], '><' + pre + 'label text="' + esc(want) + '"/>' + bx + '</' + T.t.slice(sg[0] + 1).match(/^[^\s/>]+/)[0] + '>']);
          return;
        }
        var close = T.t.lastIndexOf('</', T.end(g));   // its end tag, a prefix or none
        if (lab) { if (have !== want) T.set(lab, 'text', want); }
        else { var at0 = bb ? T.at.get(bb)[0] : close; T.ed.push([at0, at0, '<' + pre + 'label text="' + esc(want) + '"/>' + (bb ? '' : bx)]); }
        if (!bb && lab) { var at1 = T.end(lab); T.ed.push([at1, at1, bx]); }   // a label and no bbox: the box after the label
        if (bb && (moved || dragged)) ['x', 'y', 'w', 'h'].forEach(function (k, j) { T.set(bb, k, num(b[j])); });
        return;
      }
      var at = kids(a).filter(function (c) { return /^(glyph|port|start)$/.test(c.localName); })[0], gid = id + '_card', k = 2;   // (b above)
      while (ids[gid]) gid = id + '_card' + k++;
      var x = '<' + pre + 'glyph class="cardinality" id="' + esc(gid) + '"><' + pre + 'label text="' + esc(want) + '"/><' + pre + 'bbox x="' + num(b[0]) + '" y="' + num(b[1]) + '" w="' + num(b[2]) + '" h="' + num(b[3]) + '"/></' + pre + 'glyph>';
      if (at) { var p = T.at.get(at)[0]; T.ed.push([p, p, x + '\n' + T.indent(at)]); }
      else { var e1 = T.end(a), c1 = T.t.lastIndexOf('</', e1); T.ed.push([c1, c1, x]); }
    });
    return T.text();
  }

  // ---------- back into the SBGN-ML text ----------
  // arcs with no id in the file: a save that changes the file writes the id each was read with (sbgn(), libSBGN's
  // schema asks for one) on each, first, so every step after it finds each line by its id however lines come and go;
  // a save that changes nothing gives the file back as it was
  function write(t, gtext, opt) { var t1 = arcIdsIn(t, opt), out = write1(t1, gtext, opt); return t1 !== t && out === t1 ? t : out; }
  function write1(t, gtext, opt) { return binding(t, backgroundOut(choicesOut(writeAll(t, gtext, opt), gtext, opt), gtext, opt), opt); }
  function arcIdsIn(t, opt) {
    if (!/<(?:[\w.-]+:)?arc\b(?![^>]*\sid\s*=)[^>]*>/.test(t)) return t;
    var S = sbgn(t, opt), own = Object.keys(S.ownId);
    if (!own.length) return t;
    var T = new Tags(t, S.doc);
    own.forEach(function (id) { T.set(S.arc[id], 'id', id); });
    return T.text();
  }
  function writeAll(t, gtext, opt) { return noteLinesOut(beadsOut(shapesOut(bendsOut(idsOut(refsOut(countsOut(nest(write0(t, gtext, opt), gtext, opt, t), gtext, opt, t), gtext, opt), gtext, opt), gtext, opt, t), gtext, opt), gtext, opt), gtext, opt); }

  // ---------- association and dissociation in a file's style ----------
  // A process made in the editor (its id not in the file it was opened from) is written as an association or a
  // dissociation when the file is in that style: more than half of the file's processes whose shape is one of them
  // (bindingOf) already use the glyph. The file's own glyphs are never changed, a square or a circle. The shape (SBGN PD
  // L1 V2.1, 2.6.4, 2.6.5, 3.5.2.2-3): an association consumes two or more entities (counted with their cardinality)
  // and produces one complex whose members are exactly those entities, states unchanged; or consumes one entity with a
  // cardinality of 2 or more and produces its multimer, states unchanged. A dissociation is the mirror. A source or
  // sink, a state changed, several in and several out, a macromolecule product: a process.
  var BINDS = /^(process|association|dissociation)$/, ENT_RE = /^(macromolecule|simple chemical|nucleic acid feature|unspecified entity|complex|perturbing agent)( multimer)?$/;
  function bindingLabel(g) { var l = kid(g, 'label'); return l ? (l.getAttribute('text') || '').replace(/\s+/g, ' ').trim() : ''; }
  function bindingStates(g) {
    return kids(g, 'glyph').filter(function (c) { return c.getAttribute('class') === 'state variable'; }).map(function (c) {
      var st = kid(c, 'state'); return st ? (st.getAttribute('variable') || '') + '=' + (st.getAttribute('value') || '') : '';
    }).filter(function (v) { return !/^=(ct|mt|pc):/.test(v); }).sort().join(';');   // a material or type written as a state (Newt's gene) is no state
  }
  function bindingSelf(g) {   // one entity as it is: class, name, states, members
    var mem = kids(g, 'glyph').filter(function (c) { return ENT_RE.test(c.getAttribute('class') || ''); }).map(bindingSelf).sort();
    return (g.getAttribute('class') || '') + '|' + bindingLabel(g) + '|' + bindingStates(g) + '|' + mem.join(',');
  }
  function bindingLeaves(g) {   // what a complex is made of, nested complexes opened; anything else itself
    var cls = g.getAttribute('class') || '';
    if (!ENT_RE.test(cls)) return null;
    var mem = kids(g, 'glyph').filter(function (c) { return ENT_RE.test(c.getAttribute('class') || ''); });
    if (cls !== 'complex' || !mem.length) return [bindingSelf(g)];
    var out = [];
    for (var i = 0; i < mem.length; i++) { var l = bindingLeaves(mem[i]); if (!l) return null; out = out.concat(l); }
    return out;
  }
  function bindingCount(a) { var n = arcCount(a); if (n == null) return 1; var v = Number(n); return v >= 1 && Math.round(v) === v ? v : null; }
  function bindingArcs(S) {   // every process's [ins, outs] as [glyph, count], each arc read once (arcs without an id too)
    if (S.binds) return S.binds;
    var B = S.binds = {}, el = function (x) { return S.glyph[x] ? S.glyph[x].el : null; }, at = function (x) { return B[x] || (B[x] = [[], []]); };
    Array.prototype.forEach.call(S.doc.getElementsByTagName('*'), function (a) {
      if (a.localName !== 'arc') return;
      var c = a.getAttribute('class'), s = a.getAttribute('source'), t = a.getAttribute('target'), sg = S.portOf[s] || s, tg = S.portOf[t] || t;
      if (c === 'consumption') at(tg)[0].push([el(sg), bindingCount(a)]);
      else if (c === 'production') { at(sg)[1].push([el(tg), bindingCount(a)]); at(tg)[0].push([null, 1]); }   // a production into a process: reversible, a process
    });
    return B;
  }
  function bindingOf(S, pid) {   // 'association', 'dissociation' or null for the process pid, by its shape alone
    var io = bindingArcs(S)[pid] || [[], []], ins = io[0], outs = io[1];
    var bad = function (L) { return L.some(function (q) { return !q[0] || q[1] == null; }); };
    if (!ins.length || !outs.length || bad(ins) || bad(outs)) return null;
    var one = function (L) { return L.length === 1 && L[0][1] === 1 ? L[0][0] : null; };
    var many = function (L) { var out = []; for (var i = 0; i < L.length; i++) { var l = bindingLeaves(L[i][0]); if (!l) return null; for (var k = 0; k < L[i][1]; k++) out = out.concat(l); } return out; };
    var same = function (a, b) { return !!a && !!b && a.length === b.length && a.slice().sort().join('\n') === b.slice().sort().join('\n'); };
    var multimerOf = function (L, m) {   // one entity with a cardinality of 2 or more, m its multimer (states and members alike)
      if (L.length !== 1 || L[0][1] < 2 || !m || !/ multimer$/.test(m.getAttribute('class') || '')) return false;
      var e = L[0][0], k = bindingSelf(e).split('|'), q = bindingSelf(m).split('|');
      return k[0] === q[0].replace(/ multimer$/, '') && k.slice(1).join('|') === q.slice(1).join('|');
    };
    var cx = function (g) { return !!g && g.getAttribute('class') === 'complex'; };
    var two = function (L) { var n = 0; L.forEach(function (q) { n += q[1]; }); return n >= 2; };   // 3.5.2.2-3: two or more on the other side (a complex moved whole is a process)
    var P = one(outs), C = one(ins);
    if (P && ((cx(P) && two(ins) && same(many(ins), bindingLeaves(P))) || multimerOf(ins, P))) return 'association';
    if (C && ((cx(C) && two(outs) && same(many(outs), bindingLeaves(C))) || multimerOf(outs, C))) return 'dissociation';
    return null;
  }
  function bindingStyle(S) {   // the file uses the glyphs: more than half of its binding shapes drawn as them
    var n = 0, k = 0;
    Object.keys(S.glyph).forEach(function (id) {
      var c = S.glyph[id].el.getAttribute('class') || '';
      if (BINDS.test(c) && bindingOf(S, id)) { n++; if (c !== 'process') k++; }
    });
    return k * 2 > n;
  }
  var bindingMemo = [null, null];
  function binding(t0, t, opt) {   // while the map's association choice is on: the processes made in the editor, or whose
    // binding changed since the file t0 was opened, written as the rule decides (both ways); while its clone markers' choice
    // is on, the same for the copies of an entity: a group of copies changed (one made, renamed, deleted) marked again
    var ch = choicesQuick(t);
    if (ch.association === false && ch.clones === false) return t;
    if (bindingMemo[0] !== t0) bindingMemo = [t0, sbgn(t0, opt)];   // the file as opened is the same on every save
    var S0 = bindingMemo[1], S = sbgn(t, opt), T = null;
    // a choice not written in the file (an outside file): only what was made here follows it, the rest as its author left it
    var ownA = ch.association === null, own = ch.clones === null;
    if (ch.association === null || ch.clones === null) {   // no choice written: as the file was drawn when opened
      var c = choicesOf(S0, t0);
      if (ch.association === null) ch.association = c.association;
      if (ch.clones === null) ch.clones = c.clones;
    }
    if (ch.association) Object.keys(S.glyph).forEach(function (id) {
      var g = S.glyph[id].el, c = g.getAttribute('class') || '', k;
      if (!BINDS.test(c)) return;
      if (ownA && S0.glyph[id]) return;
      k = bindingOf(S, id);
      if (S0.glyph[id] && BINDS.test(S0.glyph[id].el.getAttribute('class') || '') && bindingOf(S0, id) === k) return;   // its shape as opened: the file's own glyph kept
      if (c !== (k || 'process')) { T = T || new Tags(t, S.doc); T.set(g, 'class', k || 'process'); }
    });
    if (ch.clones) {
      var by = cloneGroups(S), by0 = cloneGroups(S0);
      Object.keys(by).forEach(function (key) {
        if ((by0[key] || []).slice().sort().join(' ') === by[key].slice().sort().join(' ')) return;   // the same copies as opened
        by[key].forEach(function (id) {
          if (own && (by0[key] || []).indexOf(id) >= 0) return;   // a copy that was already one of these
          T = T || new Tags(t, S.doc); cloneSet(T, S.glyph[id].el, by[key].length > 1, null);
        });
      });
    }
    return T ? T.text() : t;
  }

  // ---------- a map's own choices: association and dissociation, clone markers (notes/notation-choices.md) ----------
  // Kept in the file, in the map's extension: <drawing xmlns="DRW" association="on" clones="on" clone-colour="#BDBDBDFF"/>
  // (the namespace of rounded bends). A file without them: association on when the file is in association style
  // (bindingStyle), clones on when a glyph carries <clone>. The editor's GraphML keeps each glyph's state as node
  // properties (SBGN class, SBGN clone, its label and colour), which the writer follows (choicesOut); a tick decides
  // them all (choiceProps), a save while on decides what changed (binding), and the editor's GraphML follows the file
  // written (follow).
  var DRW = 'https://viewer-source.github.io/ns/drawing', COLOUR_RE = /^#[0-9A-Fa-f]{6}([0-9A-Fa-f]{2})?$/;
  function drawingOf(doc) {
    var map = kids(doc.documentElement, 'map')[0], d = null;
    if (map) kids(map, 'extension').some(function (x) { return kids(x, 'drawing').some(function (e) { if (e.namespaceURI === DRW) { d = e; return true; } return false; }); });
    return d;
  }
  function choicesQuick(t) {   // from the text alone: true, false, or null (no choice written: read the file)
    var m = t.match(/<([\w.-]+:)?drawing\s[^>]*xmlns(:[\w.-]+)?\s*=\s*["']https:\/\/viewer-source\.github\.io\/ns\/drawing["'][^>]*>/), d = m ? m[0] : '';
    var at = function (k) { var q = d.match(new RegExp('\\s' + k + '\\s*=\\s*["\']([^"\']*)["\']')); return q ? q[1] : null; };
    var a = at('association'), c = at('clones');
    return { association: a === 'on' ? true : a === 'off' ? false : /class\s*=\s*["'](association|dissociation)["']/.test(t) ? null : false,
             clones: c === 'on' ? true : c === 'off' ? false : /<([\w.-]+:)?clone[\s/>]/.test(t) ? null : false };
  }
  // The map's limits on new drawing (book/settings-and-maps.md): strict-sbgn="on" (Strict SBGN), pd-only="on" (Process
  // Description only: no reduced notation) and cd-compatible="on" (CellDesigner compatible: only what CellDesigner can
  // hold), 'off' when unticked; none written: the editor's own value for this map in this browser, as before. They
  // change nothing drawn.
  // sites="on" or "off": whether the sites of a map with none yet are drawn (sitesState); the map's sites themselves say it
  // once it has some
  function choicesOf(S, t) {   // the map's choices: { association, clones, colour, strict, pdOnly, cdc, sites }
    var d = drawingOf(S.doc), a = d && d.getAttribute('association'), c = d && d.getAttribute('clones'), col = d && d.getAttribute('clone-colour');
    var on3 = function (k) { var v = d && d.getAttribute(k); return v === 'on' ? true : v === 'off' ? false : null; };
    return { association: a === 'on' ? true : a === 'off' ? false : /class\s*=\s*["'](association|dissociation)["']/.test(t) && bindingStyle(S),
             clones: c === 'on' ? true : c === 'off' ? false : /<([\w.-]+:)?clone[\s/>]/.test(t),
             colour: col && COLOUR_RE.test(col) ? col.toUpperCase() : null, strict: on3('strict-sbgn'), pdOnly: on3('pd-only'), cdc: on3('cd-compatible'), sites: on3('sites') };
  }
  function choices(t, opt) { return choicesOf(sbgnRead(t, opt), t); }
  function setChoice(t, k, v, opt) {   // k: association, clones, strict-sbgn, pd-only, cd-compatible or sites ('on', 'off'; null: none), clone-colour (a colour; null: none)
    var S = sbgn(t, opt), d = drawingOf(S.doc), T = new Tags(t, S.doc);
    if (d) { if (v == null) T.unset(d, k); else T.set(d, k, v); return T.text(); }
    if (v == null) return t;
    var map = kids(S.doc.documentElement, 'map')[0], ext = kids(map, 'extension')[0], el = '<drawing xmlns="' + DRW + '" ' + k + '="' + esc(v) + '"/>';
    if (ext) {
      var e = T.at.get(ext);
      if (e[2]) T.ed.push([e[0], e[1], t.slice(e[0], e[1] - 2).replace(/\s+$/, '') + '>' + el + '</' + t.slice(e[0] + 1).match(/^[^\s/>]+/)[0] + '>']);
      else T.ed.push([e[1], e[1], el]);
    } else {
      var notes = kids(map, 'notes')[0], at = notes ? T.end(notes) : T.at.get(map)[1], pre = t.slice(T.at.get(map)[0] + 1).match(/^([\w.-]+:)?/)[0];
      var first = kids(map)[0], ind = first ? T.indent(first) : T.indent(map) + '  ';
      T.ed.push([at, at, '\n' + ind + '<' + pre + 'extension>' + el + '</' + pre + 'extension>']);
    }
    return T.text();
  }
  function bindingAll(S) {   // every process's class by the rule: id -> association, dissociation or null
    var M = {};
    Object.keys(S.glyph).forEach(function (id) { if (BINDS.test(S.glyph[id].el.getAttribute('class') || '')) M[id] = bindingOf(S, id); });
    return M;
  }
  // copies of one entity (SBGN PD L1 V2.1, 2.3.3, 3.5.3): the same class, name, state variables, units of information,
  // members and compartment; glyphs on the map itself (a complex's members go with it), an empty set never
  function cloneKey(g) {
    var units = kids(g, 'glyph').filter(function (c) { return c.getAttribute('class') === 'unit of information'; }).map(bindingLabel).sort().join(';');
    return bindingSelf(g) + '|' + units + '|' + (g.getAttribute('compartmentRef') || '');
  }
  function cloneGroups(S) {
    var by = {};
    Object.keys(S.glyph).forEach(function (id) {
      var g = S.glyph[id].el;
      if (g.parentNode.localName !== 'map' || !ENT_RE.test(g.getAttribute('class') || '')) return;
      var k = cloneKey(g); (by[k] = by[k] || []).push(id);
    });
    return by;
  }
  function cloneSet(T, g, on, label) {   // a glyph's <clone> put in (after its label and state, before its bbox) or taken out
    var c = kid(g, 'clone');
    if (!on) { if (c) T.cut(c); return; }
    if (c) return;
    var pre = T.t.slice(T.at.get(g)[0] + 1).match(/^([\w.-]+:)?/)[0], el = '<' + pre + 'clone' + (label ? '><' + pre + 'label text="' + esc(label) + '"/></' + pre + 'clone>' : '/>');
    var after = kid(g, 'state') || kid(g, 'label'), b = kid(g, 'bbox');
    var line = function (x) { var s = T.at.get(x)[0]; return /\n[ \t]*$/.test(T.t.slice(Math.max(0, s - 200), s)); };   // on a line of its own: the marker on one too
    if (after) { var e = T.end(after); T.ed.push([e, e, (line(after) ? '\n' + T.indent(after) : '') + el]); }
    else if (b) { var s = T.at.get(b)[0]; T.ed.push([s, s, el + (line(b) ? '\n' + T.indent(b) : '')]); }
  }
  function choiceProps(t, k, on, opt) {   // the editor's GraphML node properties a tick sets: { id: { name: value or null } }
    var S = sbgn(t, opt), M = {}, col = choicesOf(S, t).colour;
    if (k === 'association') { var B = bindingAll(S); Object.keys(B).forEach(function (id) { M[id] = { 'SBGN class': on && B[id] ? B[id] : null }; }); }
    else {
      var by = cloneGroups(S);
      Object.keys(by).forEach(function (key) { by[key].forEach(function (id) { var y = on && by[key].length > 1, g = S.glyph[id].el, c = kid(g, 'clone'), l = c && kid(c, 'label');
        M[id] = { 'SBGN clone': y ? 'yes' : null, 'SBGN clone label': y && l && (l.getAttribute('text') || '').trim() ? l.getAttribute('text').trim() : null, 'SBGN clone colour': y ? col : null }; }); });
    }
    return M;
  }
  function colourProps(t, gtext, col, opt) {   // every marked glyph's colour: { id: { SBGN clone colour } }
    var G = gml(gtext, opt), M = {};
    G.ids.forEach(function (id) { var d = propEl(G, id, 'SBGN clone'); if (d && ownText(d).trim()) M[id] = { 'SBGN clone colour': col }; });
    return M;
  }
  function choicesOut(t, gtext, opt) {   // the file as the editor's GraphML says: a process's class, a glyph's clone marker
    if (gtext.indexOf('SBGN class') < 0 && gtext.indexOf('SBGN clone') < 0 && !/class\s*=\s*["'](association|dissociation)["']|<([\w.-]+:)?clone[\s/>]/.test(t)) return t;
    var S = sbgn(t, opt), G = gml(gtext, opt), T = null, prop = function (id, name) { var d = propEl(G, id, name); return d ? ownText(d).trim() : ''; };
    var cls = !!keyOf(G, 'SBGN class'), cln = !!keyOf(G, 'SBGN clone');   // a GraphML made by a reader without the property says nothing about it: the file kept as it is
    Object.keys(S.glyph).forEach(function (id) {
      if (!G.node[id]) return;
      var g = S.glyph[id].el, c = g.getAttribute('class') || '';
      if (BINDS.test(c)) {
        if (!cls) return;
        var want = /^(association|dissociation)$/.test(prop(id, 'SBGN class')) ? prop(id, 'SBGN class') : 'process';
        if (want !== c) { T = T || new Tags(t, S.doc); T.set(g, 'class', want); }
      } else if (cln && ENT_RE.test(c) && !!kid(g, 'clone') !== !!prop(id, 'SBGN clone')) { T = T || new Tags(t, S.doc); cloneSet(T, g, !!prop(id, 'SBGN clone'), prop(id, 'SBGN clone label')); }
    });
    return T ? T.text() : t;
  }
  function follow(t, gtext, opt) {   // the GraphML properties that differ from the file written: { id: { name: value or null } }
    var ch = choicesQuick(t);
    // a file with neither written: nothing to follow, unless the GraphML still marks some (a copy's last other copy
    // deleted or renamed away: the file written loses its marker, the drawing follows)
    if (ch.association === false && ch.clones === false && gtext.indexOf('SBGN clone') < 0 && gtext.indexOf('SBGN class') < 0) return {};
    var S = sbgn(t, opt), G = gml(gtext, opt), M = {}, col = choicesOf(S, t).colour, prop = function (id, name) { var d = propEl(G, id, name); return d ? ownText(d).trim() : ''; };
    Object.keys(S.glyph).forEach(function (id) {
      if (!G.node[id]) return;
      var g = S.glyph[id].el, c = g.getAttribute('class') || '';
      if (BINDS.test(c)) { var w = c === 'process' ? '' : c, p = prop(id, 'SBGN class'); if ((/^(association|dissociation)$/.test(p) ? p : '') !== w) M[id] = { 'SBGN class': w || null }; }
      else if (ENT_RE.test(c) && !!kid(g, 'clone') !== !!prop(id, 'SBGN clone')) M[id] = kid(g, 'clone') ? { 'SBGN clone': 'yes', 'SBGN clone colour': col } : { 'SBGN clone': null, 'SBGN clone label': null, 'SBGN clone colour': null };
    });
    return M;
  }
  // the ends of the GraphML's lines that the file written is read back with at the glyph's centre (sbgnml.at: an end
  // within 1.5 of the line from the centre toward the next point), set at the centre here too: a glyph moved or resized
  // turns the line's other end into that band, and the editor would draw it where the file holds it while the reader,
  // and so the map viewed or opened again, draws it aimed at the centre, up to 1.5 off. Only such an end: one whose own
  // place and glyph's box are as in was ([file, GraphML] before the change), that was read off the centre there and that
  // lies off the line through the centre (on it, both draw the same line); an
  // end placed by the change itself (a drop on a side's middle, a key step, a line laid along a circle, a terminal
  // resized) keeps its place. No was: nothing set
  // The state before (was) is read only for the ends the state now makes candidates: on most changes none is, and the
  // file and the GraphML of before are not read at all (reading both again at every change, about 150 ms each on a map
  // of 1,300 lines, made a key step on such a map take seconds). Was equal to the texts now: nothing moved, nothing set.
  function endsRead(t, gtext, opt, was) {
    if (!was || !was[0] || !was[1]) return gtext;
    if (was[0] === t && was[1] === gtext) return gtext;
    var S = sbgn(t, opt), G = gml(gtext, opt), S0 = null, G0 = null, T = null;
    var readAt = function (S, a) {
      var E = ends(S, a);
      if (!S.glyph[E[0]] || !S.glyph[E[1]]) return null;
      return { E: E, rd: at(S, E[0], a.getAttribute('source'), E[2], (E[4].length ? E[4] : [E[3]])[0])
        .concat(at(S, E[1], a.getAttribute('target'), E[3], (E[4].length ? E[4][E[4].length - 1] : E[2]), flux(a))) };
    };
    var same = function (u, v) { return !!u && !!v && u.every(function (x, i) { return Math.abs(x - v[i]) < 1e-6; }); };
    var cands = [];   // [arc id, its ends now, j, 'sx', 'sy'] of the ends at the glyph's centre in the file, off it in the GraphML
    Object.keys(S.arc).forEach(function (id) {
      var e = G.edge[id], a = S.arc[id];
      if (!e) return;
      var R = readAt(S, a);
      if (!R) return;
      var E = R.E, rd = R.rd;
      if (E[0] !== e.s || E[1] !== e.t) return;
      [[0, 'sx', 'sy', 'source'], [2, 'tx', 'ty', 'target']].forEach(function (q) {
        var j = q[0];
        if (a.getAttribute(q[3]) !== E[j / 2] || rd[j] || rd[j + 1] || (!e.off[j] && !e.off[j + 1])) return;   // at a port, or read off the centre, or at it already
        cands.push([id, E, q]);
      });
    });
    if (!cands.length) return gtext;
    S0 = sbgn(was[0], opt); G0 = gml(was[1], opt);
    cands.forEach(function (k) {
      var id = k[0], E = k[1], q = k[2], j = q[0], g = E[j / 2], e = G.edge[id], e0 = G0.edge[id], a0 = S0.arc[id];
      if (!e0 || !a0) return;
      var R0 = readAt(S0, a0);
      if (!R0) return;
      if (e0[j ? 't' : 's'] !== g || e0.off[j] !== e.off[j] || e0.off[j + 1] !== e.off[j + 1] || !G0.node[g] || !G.node[g] || !same(G0.node[g].box, G.node[g].box)) return;   // the end itself placed by the change
      if (!R0.rd[j] && !R0.rd[j + 1]) return;   // read at the centre before the change too: a place kept on purpose
      var c = centre(S.glyph[g].box), p = E[j ? 3 : 2], nx = j ? (E[4].length ? E[4][E[4].length - 1] : E[2]) : (E[4].length ? E[4] : [E[3]])[0];
      if (!p || !nx) return;
      var ux = nx[0] - c[0], uy = nx[1] - c[1], n = Math.hypot(ux, uy);
      if (n && Math.abs(ux * (p[1] - c[1]) - uy * (p[0] - c[0])) / n < 0.05) return;   // on the line through the centre: drawn the same either way, its place kept
      T = T || new Tags(gtext, G.doc);
      T.set(e.path, q[1], repr(0)); T.set(e.path, q[2], repr(0));
    });
    return T ? T.text() : gtext;
  }
  function write0(t, gtext, opt) {
    var dropped = {}, was = gone(gtext), t0 = t;   // dropped: glyphs one of whose units of information was deleted; was: ids never given again (the comment stays with the GraphML)
    var own = mapKind(t);   // the file's own kind before the glyphs deleted in the editor go (else the last process deleted leaves the map PD)
    var G = gml(gtext, opt), mb = members(drop(t, was, opt, dropped), G, opt);   // what holds what as the GraphML has it
    t = mb[0];
    var S = mb[1] || sbgn(t, opt);
    var t1 = retag(t, S, G);   // a tag joined to a submap or taken out of one: written again where it now belongs
    if (t1 !== t) { t = t1; S = sbgn(t, opt); }
    var again = was.filter(function (id) { return !!G.node[id]; });   // a node under the id of one deleted: dropped and made again on every pass (runs out of memory; the editor never gives one)
    if (again.length) throw new Error('a node has the id of one deleted (' + again.join(', ') + ')');
    // what the map is now, the file and the editor's drawing together: where
    // that differs from what the file alone is, the file is turned to it first, its own glyphs and arcs included (toAf,
    // toPd); a file whose kind the edits leave as it was is written as before (write(s, conv(s)) is s)
    // A PD file whose links alone read as AF (entities and direct links, nothing only PD has) is reduced notation: it
    // keeps its PD classes when edited, what is made in it written in PD's form (an activity as the entity its unit
    // names, a link under PD's name)
    var K = { own: own, now: kinds(t, S, G) }, af;
    // a file's form changes by the editor's Activity Flow views (turn), or to Process Description by what only it has:
    // a Process Description file whose edits read as Activity Flow stays reduced notation (an empty one, entities alone,
    // the last process deleted); one written as Activity Flow turns back once what only PD has is gone
    var turnAf = K.now === 'af' && K.own !== 'af' && isAf(t);
    if (turnAf) { t = toAf(t, S, was); S = sbgn(t, opt); af = true; }
    else if (K.now !== K.own && (K.now === 'pd' || K.now === 'hybrid') && afForm(t, S)) { t = toPd(t, S); S = sbgn(t, opt); af = false; }
    else af = K.now === 'af' && afForm(t, S);
    var T = new Tags(t, S.doc);
    // not Activity Flow: an entity the editor holds as an activity is written as the entity its unit names (a file's
    // activity turned PD by toPd included, also one kept so in the GraphML made again, afUnitOf; else a unit set by
    // hand is written as the base file's)
    var unitCls = {};   // the classes set here: the entity's kind below leaves them (one class written once)
    if (!af) Object.keys(S.glyph).forEach(function (id) {
      var c = S.glyph[id].el.getAttribute('class') || '', u = G.node[id] ? afUnitOf(G, id) : null;
      if (u != null && KPLAIN.test(c) && !/ multimer$|^perturbing agent$/.test(c) && actCls(u) !== c) { T.set(S.glyph[id].el, 'class', actCls(u)); unitCls[id] = 1; }
    });
    var close = function (a, b) { return Math.abs(a - b) < 1e-6; };   // (used by the names below too)
    var iconsOf = function (id, kind) {   // [text, rx, ry, w, h, resource] of a node's state variables (or units of information) in the GraphML
      return labelsOf(G, id).icons.filter(function (q) { return q[1].kind === (kind || 'StateVariable'); }).map(function (q) {
        var p = q[0].getElementsByTagNameNS(YNS, 'SmartNodeLabelModelParameter')[0];
        return [q[1].text || '', F(p.getAttribute('nodeRatioX')), F(p.getAttribute('nodeRatioY')), F(q[0].getAttribute('width')), F(q[0].getAttribute('height')), q[1]];
      });
    };
    var resized = function (cb, q) { return q[3] > 0 && q[4] > 0 && (Math.abs(F(cb.getAttribute('w')) - q[3]) > 0.005 || Math.abs(F(cb.getAttribute('h')) - q[4]) > 0.005); };   // an icon given its own size in the editor (iconProps; an Activity Flow activity's unit with text too)
    // an activity's unit of information made another or taken off in the editor (activity()): its entity, its box where
    // the editor draws it (afUnitBox), a unit given where it had none; written below, not mapped with the glyph
    // Under AF the unit's text too (text allowed in an activity's unit, as SBGN-ML keeps it, libsbgn's
    // AF test files: a label beside the entity; ct:gene and ct:mRNA tell a gene's activity from an mRNA's)
    var aChanged = {};
    Object.keys(S.glyph).forEach(function (id) {
      var g = S.glyph[id], want = G.node[id] ? afUnitOf(G, id) : null;
      if (want != null && g.el.getAttribute('class') === 'biological activity' && (want !== fileUnit(g.el) || (af && actText(G, id) !== fileUText(g.el)))) aChanged[id] = want;
    });
    // units of information changed in the editor (one added, deleted or retyped): all of the glyph's written again where
    // the GraphML has them (fileIconSize, the map's usual unit size); untouched ones stay as the file has them
    var uChanged = {};
    Object.keys(S.glyph).forEach(function (id) {
      var g = S.glyph[id];
      if (!G.node[id] || !NAMED.test(g.el.getAttribute('class') || '') || (af && g.el.getAttribute('class') === 'biological activity')) return;   // under AF an activity's one unit is aChanged's (its entity and text written whole)
      var have = unitsOf(g.el).map(unitText), now = iconsOf(id, 'UnitOfInformation').map(function (q) { return q[0]; });
      if (dropped[id] || have.length !== now.length || have.some(function (u, j) { return u !== now[j]; })) uChanged[id] = 1;
    });
    var setXY = function (el, p, kx, ky) {
      kx = kx || 'x'; ky = ky || 'y';
      if (!close(F(el.getAttribute(kx)), p[0])) T.set(el, kx, num(p[0]));
      if (!close(F(el.getAttribute(ky)), p[1])) T.set(el, ky, num(p[1]));
    };
    // the glyphs: their boxes, and what they carry mapped from the old box to the new (centres scaled with the box,
    // a label kept at its place from the top left)
    var svMoved = new Set(), uMovedTo = new Map();   // state variables and units the editor moved along their glyph's border: placed below, not mapped here
    Object.keys(S.glyph).forEach(function (id) {
      var g = S.glyph[id], n = G.node[id];
      if (!n || !NAMED.test(g.el.getAttribute('class') || '')) return;
      var have = kids(g.el, 'glyph').filter(function (c) { return c.getAttribute('class') === 'state variable'; });
      iconsOf(id).forEach(function (q, j) {
        var cb = have[j] && kid(have[j], 'bbox'), B = g.box;
        if (!cb) return;
        var rx = (F(cb.getAttribute('x')) + F(cb.getAttribute('w')) / 2 - B[0] - B[2] / 2) / B[2], ry = (F(cb.getAttribute('y')) + F(cb.getAttribute('h')) / 2 - B[1] - B[3] / 2) / B[3];
        if (!close(rx, q[1]) || !close(ry, q[2]) || resized(cb, q)) svMoved.add(cb);
      });
      if (uChanged[id] || aChanged[id] != null) return;   // units written whole below (an activity's unit made another or taken off: its box set or the unit cut there)
      var hu = unitsOf(g.el);
      iconsOf(id, 'UnitOfInformation').forEach(function (q, j) {   // a unit moved along the border: the same
        var cb = hu[j] && kid(hu[j], 'bbox'), B = g.box;
        if (!cb) return;
        var N = n.box, sized = !close(B[2], N[2]) || !close(B[3], N[3]), ab = af && sized && g.el.getAttribute('class') === 'biological activity' && fileUnit(g.el) ? afUnitBox(N, fileUnit(g.el), unitText(hu[j])) : null;
        if (ab && close(q[1], (ab[0] + ab[2] / 2 - N[0] - N[2] / 2) / N[2]) && close(q[2], (ab[1] + ab[3] / 2 - N[1] - N[3] / 2) / N[3])) return;   // a resized activity's unit at its place (resize puts it at afUnitBox): placed below as such, not moved along the border
        var rx = (F(cb.getAttribute('x')) + F(cb.getAttribute('w')) / 2 - B[0] - B[2] / 2) / B[2], ry = (F(cb.getAttribute('y')) + F(cb.getAttribute('h')) / 2 - B[1] - B[3] / 2) / B[3];
        if (!close(rx, q[1]) || !close(ry, q[2]) || resized(cb, q)) { svMoved.add(cb); uMovedTo.set(cb, q); }
      });
    });
    // a compartment's name put in another of its places in the editor (nameAt), or its compartment resized: its bbox
    // where yrender draws its text now (nameInk on the new box), so graphml() reads that place back (namePlace); a name
    // whose place is unchanged follows its box below, its file's own distance kept. A label written below with no bbox
    // (a compartment made or named here) gets one from labelBbox when its place is not the converter's top middle
    var pre = S.doc.documentElement.prefix ? S.doc.documentElement.prefix + ':' : '';
    var nameWant = function (id) {   // [place, distance, x, y, w, h] of the name in the editor's GraphML, its text's box absolute; then the label's estimated width and height (graphml.write's)
      var n = G.node[id], l = n && cfgOf(n.geo.parentNode) === 'Compartment' ? labelsOf(G, id).main : null;
      if (!l || !ownText(l).trim()) return null;
      var pos = l.getAttribute('modelPosition') || 't', at = nameInk(n, l, pos, n.box[2], n.box[3]);
      return [pos, F(l.getAttribute('borderDistance')) || 0, n.box[0] + at[0], n.box[1] + at[1], at[2], at[3], F(l.getAttribute('width')), F(l.getAttribute('height'))];
    };
    var labelBbox = function (id) { var q = nameWant(id); return q && !(q[0] === 't' && q[1] === 0) ? '<' + pre + 'bbox x="' + num(q[2]) + '" y="' + num(q[3]) + '" w="' + num(q[4]) + '" h="' + num(q[5]) + '"/>' : ''; };
    var named = {};
    Object.keys(S.glyph).forEach(function (id) {
      var g = S.glyph[id], q = nameWant(id), lab = kid(g.el, 'label');
      if (!q || !lab || g.el.getAttribute('class') !== 'compartment') return;
      var lb = kid(lab, 'bbox'), o = g.box, b = G.node[id].box, sized = !close(o[2], b[2]) || !close(o[3], b[3]);
      var have = lb ? namePlace(F(lb.getAttribute('x')) - o[0], F(lb.getAttribute('y')) - o[1], q[6], q[7], o[2], o[3], F(lb.getAttribute('w')), F(lb.getAttribute('h'))) : ['t', 0];   // no bbox: the converter's top middle
      if (!lb && q[0] === 't' && q[1] === 0) return;
      if (have[0] === q[0] && !sized) return;   // at its place: the file's box as it is
      named[id] = [q[2], q[3], q[4], q[5], lab, lb];   // the text's own box, so it reads back at its place
    });
    var map = {};   // glyph id -> function from an old point to the new
    Object.keys(S.glyph).forEach(function (id) {
      var g = S.glyph[id], n = G.node[id];
      if (!n) return;
      var o = g.box, b = n.box;
      if (o.every(function (v, j) { return close(v, b[j]); })) {   // its box as the file's: an activity's unit with no text given its own size (iconProps)
        var bu = af && !uChanged[id] && aChanged[id] == null && g.el.getAttribute('class') === 'biological activity' ? bareUnit(g.el) : null, ub = bu && kid(bu, 'bbox'), want = ub && (unitAtBox(G, id, b) || (!propEl(G, id, 'SBGN unit at') && afUnitBox(b, fileUnit(g.el), '')));   // no place kept (Back to default): where the editor draws it
        if (want && fileUnitAt(g) !== (propEl(G, id, 'SBGN unit at') ? ownText(propEl(G, id, 'SBGN unit at')).trim() : null)) ['x', 'y', 'w', 'h'].forEach(function (k, j) { if (!close(F(ub.getAttribute(k)), want[j])) T.set(ub, k, num(want[j])); });
        return;
      }
      ['x', 'y', 'w', 'h'].forEach(function (k, j) { if (!close(o[j], b[j])) T.set(g.bbox, k, n.geo.getAttribute(['x', 'y', 'width', 'height'][j])); });
      var actU = g.el.getAttribute('class') === 'biological activity' && fileUnit(g.el) ? kids(g.el, 'glyph').filter(function (c) { return c.getAttribute('class') === 'unit of information'; })[0] : null;
      var f = map[id] = function (p) { return [b[0] + (o[2] ? (p[0] - o[0]) * b[2] / o[2] : b[2] / 2), b[1] + (o[3] ? (p[1] - o[1]) * b[3] / o[3] : b[3] / 2)]; };
      kids(g.el, 'glyph').forEach(function (c) {   // state variables, units of information, glyphs the converter left out
        var cb = kid(c, 'bbox');
        if (!cb || G.node[c.getAttribute('id')] || svMoved.has(cb) || ((uChanged[id] || aChanged[id] != null) && c.getAttribute('class') === 'unit of information')) return;
        if (af && c === actU && (!close(o[2], b[2]) || !close(o[3], b[3]))) {   // a resized activity's unit where the editor draws it (afUnitBox); a move carries it along as the file has it
          var ab = (!unitText(actU) && unitAtBox(G, id, b)) || afUnitBox(b, fileUnit(g.el), unitText(actU)), iq = unitText(actU) && iconsOf(id, 'UnitOfInformation')[0];   // its own size where the editor kept one (resize)
          if (iq && iq[3] > 0 && iq[4] > 0) ab = [ab[0] + ab[2] / 2 - iq[3] / 2, ab[1] + ab[3] / 2 - iq[4] / 2, iq[3], iq[4]];   // a unit with text: its icon's size, at afUnitBox's centre
          ['x', 'y', 'w', 'h'].forEach(function (k, j) { if (!close(F(cb.getAttribute(k)), ab[j])) T.set(cb, k, num(ab[j])); });
          return;
        }
        var w = F(cb.getAttribute('w')), h = F(cb.getAttribute('h')), m = f([F(cb.getAttribute('x')) + w / 2, F(cb.getAttribute('y')) + h / 2]);
        setXY(cb, [m[0] - w / 2, m[1] - h / 2]);
      });
      var lab = kid(g.el, 'label'), lb = lab && kid(lab, 'bbox');
      if (lb && !named[id]) setXY(lb, [F(lb.getAttribute('x')) + b[0] - o[0], F(lb.getAttribute('y')) + b[1] - o[1]]);
    });
    Object.keys(named).forEach(function (id) {
      var q = named[id], lab = q[4], lb = q[5];
      if (lb) { setXY(lb, [q[0], q[1]]); T.set(lb, 'w', num(q[2])); T.set(lb, 'h', num(q[3])); return; }
      var ls = T.at.get(lab), ind = T.indent(lab), box = '<' + pre + 'bbox x="' + num(q[0]) + '" y="' + num(q[1]) + '" w="' + num(q[2]) + '" h="' + num(q[3]) + '"/>';
      if (ls[2]) T.ed.push([ls[1] - 2, ls[1], '>\n' + ind + '  ' + box + '\n' + ind + '</' + T.t.slice(ls[0] + 1).match(/^[^\s/>]+/)[0] + '>']);   // <label .../> opened
      else { var le = T.t.lastIndexOf('</', T.end(lab) - 1); T.ed.push([le, le, '\n' + ind + '  ' + box + '\n' + ind]); }
    });
    // names and state variables set in the editor, and glyphs it made
    var svTexts = null;   // the map's state variables, whose shared width a new or moved one takes (layout.decorations)
    var mapSizes = null, iconSizes = function () { return mapSizes || (mapSizes = mapIconSizes(G)); };   // the size a new icon takes: its kind's most usual on the map (fileIconSize)
    var uBox = function (txt, b, rx, ry) { var sz = fileIconSize(G, txt, 'UnitOfInformation', null, iconSizes()); return [b[0] + (0.5 + rx) * b[2] - sz[0] / 2, b[1] + (0.5 + ry) * b[3] - sz[1] / 2, sz[0], sz[1]]; };
    var svBox = function (txt, b, rx, ry) {
      if (!svTexts) { svTexts = []; Object.keys(G.node).forEach(function (id) { iconsOf(id).forEach(function (q) { svTexts.push(q[0]); }); }); }
      var sz = fileIconSize(G, txt, 'StateVariable', svTexts, iconSizes());
      return [b[0] + b[2] / 2 + rx * b[2] - sz[0] / 2, b[1] + b[3] / 2 + ry * b[3] - sz[1] / 2, sz[0], sz[1]];
    };
    var bboxXml = function (b) { return '<' + pre + 'bbox x="' + num(b[0]) + '" y="' + num(b[1]) + '" w="' + num(b[2]) + '" h="' + num(b[3]) + '"/>'; };
    var madeIc = [];   // the icons written new: [id, its icon in the GraphML (iconsOf), kind], for their looks below
    var ownBox = function (b, q) { return q && q[3] > 0 && q[4] > 0 && (Math.abs(q[3] - b[2]) > 0.01 || Math.abs(q[4] - b[3]) > 0.01) ? [b[0] + b[2] / 2 - q[3] / 2, b[1] + b[3] / 2 - q[4] / 2, q[3], q[4]] : b; };   // the size given in the editor (iconProps), its centre the made one's
    var svXml = function (gid, k, q, b, ind) {
      var v = q[0].split('@'), val = v.shift(), vr = v.join('@'), sid = gid + '_sv' + k, j = 0;
      while (S.glyph[sid] || S.port[sid] || S.arc[sid] || was.indexOf(sid) >= 0) sid = gid + '_sv' + k + '_' + (++j);
      madeIc.push([sid, q, 'state variable']);
      return '\n' + ind + '<' + pre + 'glyph class="state variable" id="' + esc(sid) + '">\n' + ind + '  <' + pre + 'state value="' + esc(val) + '"' + (vr ? ' variable="' + esc(vr) + '"' : '') + '/>\n' +
        ind + '  ' + bboxXml(ownBox(svBox(q[0], b, q[1], q[2]), q)) + '\n' + ind + '</' + pre + 'glyph>';
    };
    var uiXml = function (gid, k, txt, b, ind, q) {   // a unit of information as sbgnml.write writes it (q: its icon in the GraphML)
      var uid = gid + '_ui' + k, j = 0;
      while (S.glyph[uid] || S.port[uid] || S.arc[uid] || was.indexOf(uid) >= 0) uid = gid + '_ui' + k + '_' + (++j);
      if (q) madeIc.push([uid, q, 'unit of information']);
      return '\n' + ind + '<' + pre + 'glyph class="unit of information" id="' + esc(uid) + '">\n' + ind + '  <' + pre + 'label text="' + esc(txt) + '"/>\n' +
        ind + '  ' + bboxXml(ownBox(b, q)) + '\n' + ind + '</' + pre + 'glyph>';
    };
    var iconLists = [];   // per glyph, its icons in the file's order: [id, its icon in the GraphML, kind, the file's element or null for a new one]
    var actUnitXml = function (gid, unit, b, ind, keep, txt) { return actUnitTag(S, was, pre, gid, unit, b, ind, keep, txt); }, unitsCut = [], untexted = [];   // untexted: [unit id, its look] of units whose text was taken away (looks, below)
    Object.keys(aChanged).forEach(function (id) {
      var g = S.glyph[id], want = aChanged[id], b = G.node[id].box, u = kids(g.el, 'glyph').filter(function (c) { return c.getAttribute('class') === 'unit of information'; })[0];
      var e = u && kid(u, 'entity'), ub = u && kid(u, 'bbox');
      var txt = af ? actText(G, id) : '';
      if (u && !ub) return;
      if (af) unitsOf(g.el).forEach(function (c) { if (c !== u) T.cut(c); });   // under AF one unit: other units with text go (their text, if kept, is the one written)
      if (!want && !txt) { if (u) { T.cut(af || !unitText(u) ? u : e); if (af && u.getAttribute('id')) unitsCut.push(u.getAttribute('id')); } return; }   // taken off: under AF the whole unit, and out of its styles so a unit made later does not take its look back (elsewhere a unit with text keeps its text, its entity goes)
      if (!u) { var e0 = T.end(g.bbox); T.ed.push([e0, e0, actUnitXml(id, want, b, T.indent(g.bbox), null, txt)]); return; }
      // under AF the whole unit written again: its text, its entity, at afUnitBox; under its own id, so a style naming it
      // keeps its look through text given or taken away
      if (af) {
        var s0 = T.at.get(u)[0], gone = !txt && unitText(u) && u.getAttribute('id'), uq = gone ? iconsOf(id, 'UnitOfInformation')[0] : null, ul = uq && uq[5] && uq[5].el ? iconLookOf(uq[5]) : null;
        if (gone && !ul) { var pk = unitLook(G, id) || {}; ul = { fill: pk.fill || '#FFFFFF', line: pk.line || '#000000', width: pk.width || 1 }; }   // its icon deleted (Remove text): its look as iconToLook kept it
        T.ed.push([s0, T.end(u), actUnitXml(id, want, b, T.indent(u), u.getAttribute('id'), txt).replace(/^\n\s*/, '')]);
        var tq = txt && u.getAttribute('id') ? iconsOf(id, 'UnitOfInformation')[0] : null;
        if (tq) iconLists.push([[u.getAttribute('id'), tq, 'unit of information', u]]);   // its text given or changed: its look as a Process Description unit's (a style naming it, a textless unit's before, iconLooks)
        if (ul) {   // its text taken away: its style a textless unit's (fill, outline, no text look), as the reader reads it again
          var nf = ul.fill !== '#FFFFFF', nl = ul.line !== '#000000', nw = Math.abs(ul.width - 1) > 1e-6;
          untexted.push([u.getAttribute('id'), nf || nl || nw ? { fill: nf ? ul.fill : null, line: nl ? ul.line : lookG(G, id).line || '#000000', width: nw ? ul.width : null, font: null, text: null, bold: false, cls: 'unit of information', fresh: false } : { drop: true, cls: 'unit of information' }]);
        }
        return;
      }
      if (e) T.set(e, 'name', want);
      else { var at4 = T.at.get(ub)[0]; T.ed.push([at4, at4, '<' + pre + 'entity name="' + esc(want) + '"/>\n' + T.indent(ub)]); }
      var nb = afUnitBox(b, want, unitText(u));
      ['x', 'y', 'w', 'h'].forEach(function (k, j) { if (!close(F(ub.getAttribute(k)), nb[j])) T.set(ub, k, num(nb[j])); });
    });
    Object.keys(S.glyph).forEach(function (id) {   // a process made omitted or uncertain, or the generic one again (its sign in the GraphML)
      var g = S.glyph[id], n = G.node[id], cls = g.el.getAttribute('class') || '', want = (n && (PROC.test(cls) || /^(and|or|not)$/.test(cls)) && classOfR(n.geo.parentNode)) || cls;
      if (want !== cls) {
        T.set(g.el, 'class', want);
        var gl = GATES.test(want) && kid(g.el, 'label');   // a gate's label, as the converter writes it (AND, OR, NOT)
        if (gl) T.set(gl, 'text', GATE[want]);
      }
    });
    Object.keys(S.glyph).forEach(function (id) {
      var g = S.glyph[id], n = G.node[id], cls = g.el.getAttribute('class') || '';
      if (!n || !NAMED.test(cls)) return;
      var L = labelsOf(G, id), lab = kid(g.el, 'label');
      if (L.main && ownText(L.main) !== nameIn(g.el)) {
        if (lab) T.set(lab, 'text', ownText(L.main));
        else { var at1 = T.at.get(g.bbox)[0], ib = T.indent(g.bbox), lbx = labelBbox(id); T.ed.push([at1, at1, '<' + pre + 'label text="' + esc(ownText(L.main)) + '"' + (lbx ? '>\n' + ib + '  ' + lbx + '\n' + ib + '</' + pre + 'label>' : '/>') + '\n' + ib]); }
      }
      // made a multimer or a single macromolecule again: the class, where the converter would read the
      // file otherwise (a multimer with N:1 reads as one unit: left as it is)
      // an entity made another (entityKind): its class from the GraphML's shape, a multimer kept where the new class has one
      var b0 = cls.replace(/ multimer$/, ''), cf = classOfCfg(cfgOf(n.geo.parentNode)) || '', base = ENTITY.test(b0) && ENTITY.test(cf) ? cf : b0, multi = isMulti(G, id);
      var nowCls = MULTI.test(base) && (base !== b0 || multi !== drawnMulti(cls, iconsOf(id, 'UnitOfInformation').map(function (q) { return q[0]; }))) ? base + (multi ? ' multimer' : '') : base !== b0 ? base : null;   // judged by the units as now typed
      if (nowCls && nowCls !== cls && !unitCls[id]) T.set(g.el, 'class', nowCls);
      var have = kids(g.el, 'glyph').filter(function (c) { return c.getAttribute('class') === 'state variable'; }), more = '';
      var icons = iconsOf(id), hu = unitsOf(g.el), ui = iconsOf(id, 'UnitOfInformation'), cutEls = [];
      madeIc = [];
      have.slice(icons.length).forEach(function (c) { T.cut(c); cutEls.push(c); });   // deleted in the editor
      var moreU = '';
      if (uChanged[id]) {   // units of information: their text, all placed as the converter draws them, new ones written
        hu.slice(ui.length).forEach(function (c) { T.cut(c); cutEls.push(c); });
        ui.forEach(function (q, k) {
          var ub = uBox(q[0], n.box, q[1], q[2]);
          if (k >= hu.length) { moreU += uiXml(id, k, q[0], ub, T.indent(g.bbox), q); return; }
          var cb2 = kid(hu[k], 'bbox'), lab2 = kid(hu[k], 'label');
          if (unitText(hu[k]) !== q[0]) {
            if (lab2) T.set(lab2, 'text', q[0]);
            else { var at3 = T.at.get(cb2)[0]; T.ed.push([at3, at3, '<' + pre + 'label text="' + esc(q[0]) + '"/>\n' + T.indent(cb2)]); }
          }
          setXY(cb2, ub);
          if (!close(F(cb2.getAttribute('w')), ub[2])) T.set(cb2, 'w', num(ub[2]));
          if (!close(F(cb2.getAttribute('h')), ub[3])) T.set(cb2, 'h', num(ub[3]));
        });
      }
      hu.forEach(function (c) {   // a unit moved along the border: its box centred there, its size kept (or the one given in the editor)
        var cb = kid(c, 'bbox'), q = cb && uMovedTo.get(cb);
        if (!q) return;
        var uw = F(cb.getAttribute('w')), uh = F(cb.getAttribute('h'));
        if (resized(cb, q)) { uw = q[3]; uh = q[4]; T.set(cb, 'w', num(uw)); T.set(cb, 'h', num(uh)); }
        setXY(cb, [n.box[0] + (0.5 + q[1]) * n.box[2] - uw / 2, n.box[1] + (0.5 + q[2]) * n.box[3] - uh / 2]);
      });
      icons.forEach(function (q, j) {
        if (j >= have.length) { more += svXml(id, j, q, n.box, T.indent(g.bbox)); return; }
        var cb = kid(have[j], 'bbox');
        if (svMoved.has(cb)) {
          var nb = svBox(q[0], n.box, q[1], q[2]), w0 = F(cb.getAttribute('w')), h0 = F(cb.getAttribute('h'));
          if (resized(cb, q)) { w0 = q[3]; h0 = q[4]; T.set(cb, 'w', num(w0)); T.set(cb, 'h', num(h0)); }   // its own size (iconProps)
          setXY(cb, [nb[0] + nb[2] / 2 - w0 / 2, nb[1] + nb[3] / 2 - h0 / 2]);
        }
        var st = kid(have[j], 'state'), v = q[0].split('@'), val = v.shift(), vr = v.join('@');
        if ((st ? svText(st.getAttribute('value'), st.getAttribute('variable')) : '') === q[0]) return;   // no state element reads as empty (sbgnml.read)
        if (!st) { var at2 = T.at.get(kid(have[j], 'bbox'))[0]; T.ed.push([at2, at2, '<' + pre + 'state value="' + esc(val) + '"' + (vr ? ' variable="' + esc(vr) + '"' : '') + '/>\n' + T.indent(kid(have[j], 'bbox'))]); return; }
        T.set(st, 'value', val);
        if (vr) T.set(st, 'variable', vr); else T.unset(st, 'variable');
      });
      if (!af && g.el.getAttribute('class') !== 'biological activity') {   // its icons in the file's order, then the new ones (written after them), for their looks
        var keptIc = have.slice(0, icons.length).map(function (c, j) { return [c.getAttribute('id'), icons[j], 'state variable', c]; })
          .concat(hu.slice(0, ui.length).map(function (c, j) { return [c.getAttribute('id'), ui[j], 'unit of information', c]; }))
          .filter(function (e) { return e[0] && cutEls.indexOf(e[3]) < 0; }).sort(function (x, y) { return T.at.get(x[3])[0] - T.at.get(y[3])[0]; });
        iconLists.push(keptIc.concat(madeIc.map(function (m) { return [m[0], m[1], m[2], null]; })));
      } else if (g.el.getAttribute('class') === 'biological activity' && aChanged[id] == null && ui.length && hu[0] && hu[0].getAttribute('id') && unitText(hu[0]) && cutEls.indexOf(hu[0]) < 0) {
        iconLists.push([[hu[0].getAttribute('id'), ui[0], 'unit of information', hu[0]]]);   // an activity's unit with text: its look as a Process Description unit's
      }
      if (more || moreU) {   // after the last state variable or unit of information that stays, else after the bbox
        var lastKid = have.concat(hu).filter(function (c) { return cutEls.indexOf(c) < 0; }).sort(function (x, y) { return T.at.get(y)[0] - T.at.get(x)[0]; })[0];
        var e1 = T.end(lastKid || g.bbox); T.ed.push([e1, e1, more + moreU]);
      }
    });
    // the look set in the editor's properties: fill, border colour and width
    var St = styles(S), looks = new Map();   // glyph id -> the look wanted, where it is not the file's
    var mf = null, mapFont = function () { return mf != null ? mf : (mf = Math.round(14 * scaleOf(S) + 0.01)); };   // the converter's font for a glyph whose file states none
    var gateFont = function () { return mapFont() !== 14 ? mapFont() : 12; };   // the converter's letters on a gate whose file states no font (graphml.write: yed.graphml's 12, else the map's)
    Object.keys(S.glyph).forEach(function (id) {
      var cls = S.glyph[id].el.getAttribute('class') || '';
      if (!G.node[id] || !LOOKS.test(cls)) return;   // the glyphs the editor restyles
      var want = lookG(G, id), have = fileLook(St, id, cls);
      // the name's font: written where it differs from the file's (a file stating none drawn at the map's, graphml.write)
      var font = (NAMED.test(cls) || GLT.test(cls)) && want.font != null && want.font !== (have.font != null ? have.font : NAMED.test(cls) ? mapFont() : gateFont()) ? want.font : have.font;   // a name's, or AND, OR and NOT's letters
      var tx = want.font != null ? want.text : have.text, bd = want.font != null ? want.bold : have.bold;   // the name's colour and bold: the GraphML's where it has a name
      if (want.fill !== have.fill || want.line !== have.line || want.width !== have.width || font !== have.font || tx !== have.text || bd !== have.bold) looks.set(id, { fill: want.fill, line: want.line, width: want.width, font: font == null && want.font != null && (NAMED.test(cls) || GLT.test(cls)) ? want.font : font, text: tx, bold: bd, cls: cls });   // a style written states the font it is drawn at (a glyph whose file states none: a pasted one, another tool's), so other tools draw it at that size and not their own default
    });
    if (af) Object.keys(S.glyph).forEach(function (id) {   // an activity's unit with no text: its own look (SBGN unit look) where it is not the file's
      var g = S.glyph[id], u = G.node[id] && g.el.getAttribute('class') === 'biological activity' && !uChanged[id] && aChanged[id] == null ? bareUnit(g.el) : null;
      if (!u || !u.getAttribute('id')) return;
      if (labelsOf(G, id).icons.some(function (x) { return x[1].kind === 'UnitOfInformation'; })) return;   // an icon to type in (unit, lookToIcon): its look the style's until a text is written
      var pl = propEl(G, id, 'SBGN unit look'), want = pl ? ownText(pl).trim() || null : null, have = fileUnitLook(St, u);
      if (want === have) return;
      var lk = unitLook(G, id) || {}, al = lookG(G, id);   // its outline colour always written (a style's stroke), the activity's where it has none of its own; no fill or width: the reader's defaults
      looks.set(u.getAttribute('id'), want ? { fill: lk.fill, line: lk.line || al.line || '#000000', width: lk.width, font: null, text: null, bold: false, cls: 'unit of information', fresh: false } : { drop: true, cls: 'unit of information' });   // drop: out of every style naming it (Back to default)
    });
    unitsCut.forEach(function (uid) { looks.set(uid, { drop: true, cls: 'unit of information' }); });   // a unit taken off under AF: out of every style naming it
    untexted.forEach(function (e) { looks.set(e[0], e[1]); });   // a unit whose text was taken away: a textless unit's look
    Object.keys(S.arc).forEach(function (id) {   // a line's colour and width: the rest of its style (a fill some tools give) kept
      if (!G.edge[id]) return;
      var want = lineOf(G.edge[id].el), ww = widthOf(G.edge[id].el), have = fileLook(St, id), w = St.some(function (st) { return st.plain && st.has.width && st.ids.indexOf(id) >= 0; });
      if (want === have.line && ww === have.width) return;
      looks.set(id, { fill: have.fill, line: want, width: ww !== 1 || w ? ww : null, font: have.font, text: have.text, bold: have.bold, cls: 'arc' });   // black and 1 with nothing else: only out of its styles; 1 written where its style gave a width (Newt's own default is 1.25)
    });
    Object.keys(S.glyph).forEach(function (id) {   // a tag or terminal turned in the editor: its orientation
      var el = S.glyph[id].el;
      if (G.node[id] && /^(tag|terminal)$/.test(el.getAttribute('class') || '') && isTag(G, id) && fileWay(el) !== wayOf(G.node[id].geo.parentNode)) T.set(el, 'orientation', wayOf(G.node[id].geo.parentNode));
    });
    var mapEl = kids(S.doc.documentElement, 'map')[0], tops = kids(mapEl, 'glyph'), last = tops[tops.length - 1];
    var ind0 = last ? T.indent(last) : T.indent(mapEl) + '  ', fresh = '', front = '', made = {};
    // terminals made in the editor: inside their submap (subNode), the file's one or one made in this pass (termXml, written
    // with it below), after what it holds
    var termXml = {}, termOf = {};
    G.ids.forEach(function (id) {
      if (S.glyph[id] || !isTerm(G, id)) return;
      var sm = termSub(G, id, S);
      if (!sm) return;
      termOf[id] = sm;
      var L0 = labelsOf(G, id), tn = L0.main ? ownText(L0.main) : '', si = S.glyph[sm] ? T.indent(S.glyph[sm].bbox) : ind0 + '  ';
      var xml = '<' + pre + 'glyph class="terminal" id="' + esc(id) + '" orientation="' + wayOf(G.node[id].geo.parentNode) + '">' + (tn ? '\n' + si + '  <' + pre + 'label text="' + esc(tn) + '"/>' : '') +
        '\n' + si + '  ' + bboxXml(G.node[id].box) + '\n' + si + '</' + pre + 'glyph>';
      termXml[sm] = (termXml[sm] || '') + '\n' + si + xml;   // in the order made (one insertion per submap)
      var lk = lookG(G, id), lf = L0.main ? F(L0.main.getAttribute('fontSize')) || 12 : null, own = lf != null && lf !== mapFont();   // its look, as a glyph made below
      if (lk.fill || lk.line || lk.width !== 1 || own || lk.text || lk.bold) looks.set(id, { fill: lk.fill, line: lk.line, width: lk.width, font: L0.main ? lf : null, text: lk.text, bold: lk.bold, cls: 'terminal', fresh: true, own: own });
    });
    Object.keys(termXml).forEach(function (sm) {   // into a submap of the file, before its end
      if (!S.glyph[sm]) return;
      var el = S.glyph[sm].el, se = T.t.lastIndexOf('</', T.end(el) - 1);
      T.ed.push([se, se, termXml[sm].replace(/^\n\s*/, '  ') + '\n' + T.indent(el)]);
    });
    G.ids.forEach(function (id) {
      if (S.glyph[id] || S.port[id] || S.arc[id] || id.indexOf('|') >= 0) return;
      var n = G.node[id], cls = classOfR(n.geo.parentNode), act = af ? afUnitOf(G, id) : null;
      if (!cls) return;
      if (af && act == null && !n.el.getAttribute('yfiles.foldertype') && unitFor(cls) != null) act = unitFor(cls);   // a plain entity made: under AF its activity (a protein's with no unit)
      if (act != null) cls = 'biological activity';   // on an Activity Flow map (elsewhere written as its entity)
      if (af && cls === 'perturbing agent') cls = 'perturbation';   // AF's name for it
      if (termOf[id]) { made[id] = 1; return; }   // a terminal: written with its submap (termXml)
      made[id] = 1;
      var up = n.el.parentNode; while (up && up.localName !== 'node') up = up.parentNode;
      var uid = up && up.getAttribute('id'), cref = uid && (S.glyph[uid] ? S.glyph[uid].el.getAttribute('class') === 'compartment' : !!G.node[uid] && cfgOf(G.node[uid].geo.parentNode) === 'Compartment') ? uid : null;   // a compartment of the file or made with it
      var L = labelsOf(G, id), name = L.main && !PROC.test(cls) ? ownText(L.main) : '', lk = lookG(G, id);   // a process's sign is its class, no label
      if (GATES.test(cls)) name = /^(equivalence|delay)$/.test(cls) ? '' : GATE[cls];   // a gate's label as sbgnml.write writes it (none on the equivalence, the spec 2.9.4, nor on a delay: its class says it)
      var fu = iconsOf(id, 'UnitOfInformation');
      madeIc = [];
      var xml = '\n' + ind0 + '<' + pre + 'glyph class="' + cls + (isMulti(G, id) && MULTI.test(cls) ? ' multimer' : '') + '" id="' + esc(id) + '"' + (cref ? ' compartmentRef="' + esc(cref) + '"' : '') + (cls === 'tag' ? ' orientation="' + wayOf(n.geo.parentNode) + '"' : '') + '>' +
        (name ? '\n' + ind0 + '  <' + pre + 'label text="' + esc(name) + '"' + (cls === 'compartment' && labelBbox(id) ? '>\n' + ind0 + '    ' + labelBbox(id) + '\n' + ind0 + '  </' + pre + 'label>' : '/>') : '') + '\n' + ind0 + '  ' + bboxXml(n.box) +
        (act != null ? (act || (fu[0] && fu[0][0]) ? actUnitXml(id, act, n.box, ind0 + '  ', null, fu[0] ? fu[0][0] : '') : '') :   // under AF no state variables, one unit with its text
        iconsOf(id).map(function (q, k) { return svXml(id, k, q, n.box, ind0 + '  '); }).join('') +
        fu.map(function (q, k) { return uiXml(id, k, q[0], uBox(q[0], n.box, q[1], q[2]), ind0 + '  ', q); }).join('')) + (termXml[id] || '') + '\n' + ind0 + '</' + pre + 'glyph>';
      if (act == null && madeIc.length) iconLists.push(madeIc.map(function (m) { return [m[0], m[1], m[2], null]; }));
      if (cls === 'compartment') front += xml; else fresh += xml;   // a compartment before the glyphs, as the editor draws it under them
      var lf = L.main ? F(L.main.getAttribute('fontSize')) || 12 : null, own = lf != null && (NAMED.test(cls) ? lf !== mapFont() : GLT.test(cls) && lf !== gateFont());   // a font of its own, not the map's (a gate's letters: not the converter's)
      if (lk.fill || lk.line || lk.width !== 1 || own || lk.text || lk.bold) looks.set(id, { fill: lk.fill, line: lk.line, width: lk.width, font: L.main ? lf : null, text: lk.text, bold: lk.bold, cls: cls, fresh: true, own: own });
    });
    iconLists.forEach(function (list) { iconLooks(list, St, looks); });   // the icons' own looks (iconProps): written where the reader would draw them otherwise
    var ext = restyle0(S, T, St, looks, pre);   // a render extension written for an empty <map/>: put into it below
    if (front && tops.length) { var f0 = T.at.get(tops[0])[0]; T.ed.push([f0, f0, front.replace(/^\n\s*/, '') + '\n' + T.indent(tops[0])]); }
    else fresh = front + fresh;
    if (fresh) {
      var ms = T.at.get(mapEl);
      if (!last && ms[2]) T.ed.push([ms[0], ms[1], T.t.slice(ms[0], ms[1] - 2).replace(/\s+$/, '') + '>' + (ext || '') + fresh + '\n' + T.indent(mapEl) + '</' + pre + 'map>']);   // an empty <map/>
      else { var e2 = last ? T.end(last) : T.t.lastIndexOf('</', T.end(mapEl) - 1); T.ed.push([e2, e2, fresh.replace(/\s+$/, '') + (last ? '' : '\n' + T.indent(mapEl))]); }   // an empty <map></map>: before its end, after an extension written at its start
    }
    // the arcs: their bends, then their ends (an end at a port gives the port its place)
    var portAt = {}, newPorts = {}, use = {};
    Object.keys(S.arc).forEach(function (id) {   // which port of a glyph its consumptions (1) and products (2) use in the file
      var a = S.arc[id], src = a.getAttribute('source'), tgt = a.getAttribute('target');
      if (S.portOf[src]) use[S.portOf[src] + '\u0000' + 2] = use[S.portOf[src] + '\u0000' + 2] || src;
      if (S.portOf[tgt] && flux(a)) use[S.portOf[tgt] + '\u0000' + 1] = use[S.portOf[tgt] + '\u0000' + 1] || tgt;
    });
    var newId = function (gid, no) { var i = gid + '.' + no, k = 0; while (S.port[i] || S.glyph[i]) i = gid + '.p' + no + (k++ ? k : ''); return i; };
    Object.keys(S.arc).forEach(function (id) {
      var a = S.arc[id], e = G.edge[id];
      if (!e) return;
      var E = ends(S, a), ref = [a.getAttribute('source'), a.getAttribute('target')], cls = a.getAttribute('class');
      var hc = headClass(headOf(e)), pc = PD_ARC[cls] || cls;   // a modulation made another in the editor: its class from the arrowhead (an influence's under AF's name)
      if (MODS.test(pc) && hc && MODS.test(hc) && hc !== pc) T.set(a, 'class', (af || PD_ARC[cls]) && AF_ARC[hc] ? AF_ARC[hc] : hc);
      // an end moved to another glyph (the editor): the arc names that glyph, its port set below; the
      // arrowhead-less line is a consumption at a process and a logic arc at a gate (one connector for both)
      var moved = [0, 1].map(function (j) { var g = j ? e.t : e.s; return E[j] !== g && !!G.node[E[j]] && !!G.node[g] && !!S.glyph[g]; });
      moved.forEach(function (m, j) { if (m) { E[j] = ref[j] = j ? e.t : e.s; E[2 + j] = null; } });
      if (moved[0] || moved[1]) {
        var hub = (S.glyph[E[1]] && S.glyph[E[1]].el.getAttribute('class')) || '';
        if (cls === 'consumption' && GATES.test(hub)) cls = 'logic arc';
        else if (cls === 'logic arc' && HUB.test(hub) && !GATES.test(hub)) cls = 'consumption';
        if (cls !== a.getAttribute('class')) T.set(a, 'class', cls);
      }
      if (E[0] !== e.s || E[1] !== e.t || !G.node[E[0]] || !G.node[E[1]] || !S.glyph[E[0]] || !S.glyph[E[1]]) return;
      var nx = kids(a, 'next'), np = filePts(a), near = hasPoints(a) ? function (u, v) { return Math.abs(u - v) <= 0.05; } : close;   // the bend points as read (SBGN-ML's own curve: where its tangents cross, from two decimals; written by bendsOut)
      if (np.length !== e.pts.length || np.some(function (p, j) { return !near(p[0], e.pts[j][0]) || !near(p[1], e.pts[j][1]); })) {
        var pre = a.prefix ? a.prefix + ':' : '';
        var yx = nx.length && /\sy\s*=[^>]*\sx\s*=/.test(T.t.slice(T.at.get(nx[0])[0], T.at.get(nx[0])[1]));   // the file's own order of x and y kept (the SBGN website's files write y first)
        var out = e.pts.map(function (p, j) { var x = 'x="' + e.ptEl[j].getAttribute('x') + '"', y = 'y="' + e.ptEl[j].getAttribute('y') + '"'; return '<' + pre + 'next ' + (yx ? y + ' ' + x : x + ' ' + y) + '/>'; });
        if (nx.length) {
          var ind = '\n' + T.indent(nx[0]);
          var from = T.at.get(nx[0])[0];
          if (!out.length) from = T.end(prevEl(nx[0]));   // all taken out: from the tag before them (a one-line file too)
          T.ed.push([from, T.end(nx[nx.length - 1]), out.join(ind)]);
        } else {
          var en = kid(a, 'end'), at0 = en ? T.at.get(en)[0] : T.end(kid(a, 'start'));
          var ind2 = en ? T.indent(en) : T.indent(kid(a, 'start'));
          if (out.length) T.ed.push([at0, at0, out.join('\n' + ind2) + (en ? '\n' + ind2 : '')]);
        }
      }
      // the ends: one at a port gives the port its place; one off the centre is written where the GraphML has it; one at
      // the centre (0, 0) where the converter reads it back as the centre: the file's own point (moved with its glyph)
      // while it lies on the line toward the next point (sbgnml.at's rule), else where that line leaves the box
      var side = [['source', 'start', 0, E[0], E[2]], ['target', 'end', 2, E[1], E[3]]].map(function (q) {
        var gid = q[3], b = G.node[gid].box, c = centre(b), o = S.glyph[gid].box;
        var port = ref[q[2] / 2] !== gid && (q[0] === 'source' || /^(consumption|logic arc)$/.test(cls));   // an end the converter reads at its port
        var zero = !e.off[q[2]] && !e.off[q[2] + 1] && !port;
        return { q: q, gid: gid, c: c, zero: zero, port: port, P: [c[0] + e.off[q[2]], c[1] + e.off[q[2] + 1]],
                 old: q[4] && (map[gid] ? map[gid](q[4]) : q[4]) };   // with its glyph, scaled when the box was resized
      });
      // nothing about the arc changed (its glyphs, bends and ends as the converter reads them from the file): its ends kept
      var fileOff = at(S, E[0], a.getAttribute('source'), E[2], (E[4].length ? E[4] : [E[3]])[0])
        .concat(at(S, E[1], a.getAttribute('target'), E[3], (E[4].length ? E[4][E[4].length - 1] : E[2]), flux(a)));
      // a modifier's end within 0.0005 of the file's is the file's: turned with its process and back (roundForm, flatForm),
      // each form written to 4 decimals, it comes back up to 0.0001 off, and kept so it would move by that at every save.
      // A consumption's or production's is held exactly (a circle's line is drawn from its ends)
      var mod = !/^(consumption|production)$/.test(cls), endNear = function (v, w) { return mod ? Math.abs(v - w) < 5e-4 : close(v, w); };
      var still = !moved[0] && !moved[1] && !map[E[0]] && !map[E[1]] && np.length === e.pts.length && fileOff.every(function (v, j) { return endNear(v, e.off[j]); }) &&
        e.pts.every(function (p, j) { var q = np[j]; return near(p[0], q[0]) && near(p[1], q[1]); });
      if (still) return;
      var keep = function (s, aim) { return !!s.old && onLine(s.c, s.old, aim); };   // the file's own end carried with its glyph while on the line
      var onLine = function (c, p, aim) {
        var u = [aim[0] - c[0], aim[1] - c[1]], v = [p[0] - c[0], p[1] - c[1]], n = Math.hypot(u[0], u[1]);
        return !n || (Math.abs(u[0] * v[1] - u[1] * v[0]) / n <= 1 && u[0] * v[0] + u[1] * v[1] >= 0);   // within 1 of the converter's 1.5: safe after rounding
      };
      var cut = function (s, aim) { return boxCut(G.node[s.gid].box, aim); };
      var aim = [e.pts.length ? e.pts[0] : null, e.pts.length ? e.pts[e.pts.length - 1] : null];
      if (e.pts.length) side.forEach(function (s, j) { if (s.zero) s.P = keep(s, aim[j]) ? s.old : cut(s, aim[j]); });
      else if (side[0].zero && side[1].zero) {   // both at their centres: kept as a pair, else both on the line between the centres
        if (keep(side[0], side[1].old || side[1].c) && keep(side[1], side[0].old || side[0].c)) { side[0].P = side[0].old; side[1].P = side[1].old; }
        else {
          side[0].P = cut(side[0], side[1].c); side[1].P = cut(side[1], side[0].P);   // toward the start written (the converter's aim)
          // the source's centre inside the target's box: the end falls beyond the source, so the start cut toward it, the converter's aim for the start
          if (!onLine(side[0].c, side[0].P, side[1].P)) side[0].P = cut(side[0], side[1].P);
        }
      } else side.forEach(function (s, j) {   // toward the other end as it will be written: at a port that stays, the file's own point there (the converter's aim)
        var o = side[1 - j], o0 = o.port && S.port[ref[o.q[2] / 2]] && xy(S.port[ref[o.q[2] / 2]]);
        var to = o.port && o.old && o0 && close(o0[0], o.P[0]) && close(o0[1], o.P[1]) ? o.old : o.P;
        if (s.zero) s.P = keep(s, o.zero ? o.old || o.c : to) ? s.old : cut(s, to);
      });
      side.forEach(function (s) {
        var q = s.q, j0 = q[2] / 2, rf = ref[j0], el = kid(a, q[1]), P = s.P;
        if (!el) return;
        if (!s.port && rf !== s.gid && !s.zero) ref[j0] = s.gid;   // a modifier the file aimed at a port, moved: now at the glyph (read as the centre else)
        if (s.port) {
          // at a port: the port where the GraphML has it, the arc's end on it (the file's own kept while the port stays)
          portAt[rf] = portAt[rf] || P;
          var o0 = xy(S.port[rf]);
          if (!close(o0[0], portAt[rf][0]) || !close(o0[1], portAt[rf][1])) setXY(el, portAt[rf]);   // a port moved: the end on it
          return;
        }
        var b2 = G.node[s.gid].box, out2 = Math.abs(P[0] - s.c[0]) > b2[2] / 2 + 0.5 || Math.abs(P[1] - s.c[1]) > b2[3] / 2 + 0.5;
        var no = q[0] === 'source' ? 2 : /^(consumption|logic arc)$/.test(cls) ? 1 : 0;   // what leaves a process or gate (a production, a gate's output: a logic arc or a modulation) from its port two
        if (!s.zero && out2 && no && HUB.test(S.glyph[s.gid].el.getAttribute('class') || '')) {   // at a port of a process or gate
          // the arc named the glyph: now the port its glyph's other consumptions (products) use, else a port made
          var have = kids(S.glyph[s.gid].el, 'port').map(function (x) { return x.getAttribute('id'); }), other = use[s.gid + '\u0000' + (3 - no)];
          var pid = use[s.gid + '\u0000' + no] || (have.length >= 2 ? have.filter(function (x) { return x !== other; })[other ? 0 : no - 1] : null);
          var proc = !GATES.test(S.glyph[s.gid].el.getAttribute('class') || ''), d2 = function (Q) { return Q ? Math.hypot(Q[0] - P[0], Q[1] - P[1]) : Infinity; };
          if (no === 2 && proc && have.length >= 2) {   // a production of a reversible process leaves from the nearer port (the converter's sbgnml.write)
            var now = function (x) { return portAt[x] || (map[s.gid] ? map[s.gid](xy(S.port[x])) : xy(S.port[x])); };
            var near = have.slice().sort(function (x, y) { return d2(now(x)) - d2(now(y)); })[0];
            if (near !== pid && d2(now(near)) + 0.5 < d2(now(pid))) pid = near;
          }
          if (pid) { ref[j0] = pid; portAt[pid] = portAt[pid] || P; }
          else {
            var np = newPorts[s.gid] = newPorts[s.gid] || {}, k = no;
            if (no === 2 && proc && np[2] && d2(np[2]) > 0.5 && (!np[1] || d2(np[1]) <= 0.5)) k = 1;   // a bare process's second production, on the other side: its port in
            np[k] = np[k] || P;
            ref[j0] = newId(s.gid, k);
          }
        }
        setXY(el, P);
      });
      ['source', 'target'].forEach(function (k, j) { if (ref[j] !== a.getAttribute(k)) T.set(a, k, ref[j]); });
    });
    // the ports: where their arcs put them; a port no arc names moves with its glyph; a made one written
    Object.keys(S.port).forEach(function (pid) {
      var p = S.port[pid], gid = S.portOf[pid], P = portAt[pid] || (map[gid] && map[gid](xy(p)));
      if (P) setXY(p, P);
    });
    Object.keys(newPorts).forEach(function (gid) {
      var g = S.glyph[gid], P = newPorts[gid], c = centre(G.node[gid].box);
      P[1] = P[1] || [2 * c[0] - P[2][0], 2 * c[1] - P[2][1]]; P[2] = P[2] || [2 * c[0] - P[1][0], 2 * c[1] - P[1][1]];
      var ind = '\n' + T.indent(g.bbox), e = T.end(g.bbox);
      T.ed.push([e, e, [1, 2].map(function (k) { return ind + '<' + (g.el.prefix ? g.el.prefix + ':' : '') + 'port id="' + esc(newId(gid, k)) + '" x="' + num(P[k][0]) + '" y="' + num(P[k][1]) + '"/>'; }).join('')]);
      if (!g.el.getAttribute('orientation') && HUB.test(g.el.getAttribute('class') || '') && !GATES.test(g.el.getAttribute('class'))) T.set(g.el, 'orientation', Math.abs(P[2][0] - P[1][0]) >= Math.abs(P[2][1] - P[1][1]) ? 'horizontal' : 'vertical');   // a bare process given its ports by its first arc
    });
    // a process's orientation, where the file gives one, follows its ports
    Object.keys(S.glyph).forEach(function (gid) {
      var g = S.glyph[gid], o = g.el.getAttribute('orientation');
      if (!o || !G.node[gid]) return;
      var ps = kids(g.el, 'port').map(function (p) { return portAt[p.getAttribute('id')] || (map[gid] ? map[gid](xy(p)) : xy(p)); });   // a free port where its glyph's move put it (compared with moved ones, a process can flip)
      if (ps.length < 2) return;
      var ax = Math.abs(ps[1][0] - ps[0][0]), ay = Math.abs(ps[1][1] - ps[0][1]), want = ax >= ay ? 'horizontal' : 'vertical';
      if (Math.abs(ax - ay) <= 0.01 * Math.max(ax, ay)) return;   // a process on a diagonal (a circle's step at 45 degrees): either way reads true, the file's kept
      if (want !== o) T.set(g.el, 'orientation', want);
    });
    // an arc's end moved onto a glyph made in this editing (a bare process and its first arc): that glyph is in the file
    // only now, so the arcs are written again on the text that has it (else the move is lost on save); the
    // rest of a second pass changes nothing, the file already holding it
    if (Object.keys(G.edge).some(function (k) { return S.arc[k] && (made[G.edge[k].s] || made[G.edge[k].t]); })) return writeAll(T.text(), gtext, opt);
    // arcs made in the editor: written after the file's arcs, naming their glyphs, their ends where the
    // GraphML has them; the second pass then gives a process end its port (a bare process its two, and its orientation)
    var out = T.text(), S2 = null, add = [];
    Object.keys(G.edge).forEach(function (k) {
      var e = G.edge[k];
      if (S.arc[k] || S.glyph[k] || S.port[k] || was.indexOf(k) >= 0) return;
      S2 = S2 || sbgn(out, opt);
      if (!S2.glyph[e.s] || !S2.glyph[e.t] || !G.node[e.s] || !G.node[e.t]) return;   // an end the file does not have (a glyph the converter left out)
      var cls = arcClass(G, e, S2);
      if (!cls) return;
      if (af && AF_ARC[cls]) cls = AF_ARC[cls];   // an influence (AF's names in an Activity Flow file)
      var pre2 = S2.doc.documentElement.prefix ? S2.doc.documentElement.prefix + ':' : '', pt = function (tag, p) { return '<' + pre2 + tag + ' x="' + num(p[0]) + '" y="' + num(p[1]) + '"/>'; };
      var A = [G.node[e.s].box, G.node[e.t].box].map(function (bb, j) { var c = centre(bb); return [c[0] + e.off[2 * j], c[1] + e.off[2 * j + 1]]; });
      // an end at the centre: where the line toward the next point leaves the box (sbgnml.at reads it back as the centre);
      // an end off it (a port of a process) at the centre at first, so the second pass sees it moved and names the port
      var P2 = [0, 1].map(function (j) {
        var aim = e.pts.length ? e.pts[j ? e.pts.length - 1 : 0] : A[1 - j], b = j ? G.node[e.t].box : G.node[e.s].box;
        return e.off[2 * j] || e.off[2 * j + 1] ? centre(b) : boxCut(b, aim);
      });
      add.push({ xml: '<' + pre2 + 'arc class="' + cls + '" id="' + esc(k) + '" source="' + esc(e.s) + '" target="' + esc(e.t) + '">',
                 body: [pt('start', P2[0])].concat(e.pts.map(function (p) { return pt('next', p); }), [pt('end', P2[1])]), end: '</' + pre2 + 'arc>' });
    });
    if (!add.length) return out;
    var T2 = new Tags(out, S2.doc), mapEl2 = kids(S2.doc.documentElement, 'map')[0], arcs2 = kids(mapEl2, 'arc'), glyphs2 = kids(mapEl2, 'glyph');
    var after = arcs2.length ? arcs2[arcs2.length - 1] : glyphs2[glyphs2.length - 1], ind3 = T2.indent(after), at3 = T2.end(after);
    T2.ed.push([at3, at3, add.map(function (q) { return '\n' + ind3 + q.xml + q.body.map(function (x) { return '\n' + ind3 + '  ' + x; }).join('') + '\n' + ind3 + q.end; }).join('')]);
    return writeAll(T2.text(), gtext, opt);
  }

  // ---------- membership: what holds a glyph ----------
  // In the editor's GraphML a node's parent node holds it (yEd's nesting, on every format the editor edits); in SBGN-ML
  // a top glyph's compartmentRef names its compartment and a complex's members are glyphs inside the complex glyph
  // (sbgnml.read). The editor decides membership by geometry and moves nodes in its GraphML (moveInto; into a complex:
  // join); write() puts that into the file (members; into a complex: nest), graphml() takes it from the file (renest;
  // into a complex: nestG).
  //   moveInto(g, moves) -> g with each node, with what it holds, moved into another node's graph (moves: [[node id, parent
  //     node id or null for the top graph], ...], in that order): a compartment first in its new graph, so it lies under
  //     what is there, any other node before the graph's edges; a graph made in a group that has none; the rest byte for byte
  var COMPLEX = /^complex( multimer)?$/;
  function elEnd(t, name, at) {   // where the element whose start tag is at `at` ends (nested ones of its name counted)
    var re = new RegExp('<(/?)' + name + '(?=[\\s>/])[^>]*?(/?)>', 'g'), m, depth = 0;
    re.lastIndex = at;
    while ((m = re.exec(t))) { if (m[1]) depth--; else if (!m[2]) depth++; if (depth <= 0) return m.index + m[0].length; }
    return t.length;
  }
  function nodeAt(t, id) { var m = new RegExp('<node(?=[\\s>/])[^>]*?\\sid="' + esc(id).replace(/[.*+?^${}()|[\]\\\/]/g, '\\$&') + '"').exec(t); return m ? m.index : -1; }
  function isGroup(t, at) { return /^<node(?=[\s>\/])[^>]*?\syfiles\.foldertype="group"/.test(t.slice(at, t.indexOf('>', at) + 1)); }
  function moveInto(t, moves) {
    moves.forEach(function (mv) {
      var at = nodeAt(t, mv[0]);
      if (at < 0) throw new Error('no node ' + mv[0]);
      var end = elEnd(t, 'node', at), block = t.slice(at, end), nl = t.lastIndexOf('\n', at - 1), from = nl >= 0 && /^[ \t]*$/.test(t.slice(nl + 1, at)) ? nl : at;
      if (mv[1] != null) { var pa = nodeAt(t, mv[1]); if (pa < 0) throw new Error('no node ' + mv[1]); if (pa >= at && pa < end) throw new Error(mv[1] + ' lies inside ' + mv[0]); }
      var gi = block.search(/<graph(?=[\s>\/])/), head = gi >= 0 ? block.slice(0, gi) : block;
      var comp = isGroup(block, 0) && !/configuration="com\.yworks\.sbgn\.Complex"/.test(head);   // a compartment: first in its graph
      t = t.slice(0, from) + t.slice(end);
      var g;
      if (mv[1] == null) g = t.search(/<graph(?=[\s>\/])/);
      else {
        var p = nodeAt(t, mv[1]), pEnd = elEnd(t, 'node', p), k = t.slice(p, pEnd).search(/<graph(?=[\s>\/])/);
        if (k < 0) {   // a group with no graph yet: one made before the group's end tag
          if (!isGroup(t, p)) throw new Error(mv[1] + ' is not a group');
          var c = t.lastIndexOf('</', pEnd - 1);
          t = t.slice(0, c) + '<graph edgedefault="directed" id="' + esc(mv[1]) + ':">' + block + '</graph>' + t.slice(c);
          return;
        }
        g = p + k;
      }
      var tagEnd = t.indexOf('>', g);
      if (t[tagEnd - 1] === '/') { t = t.slice(0, tagEnd - 1).replace(/\s+$/, '') + '>' + block + '</graph>' + t.slice(tagEnd + 1); return; }   // an empty graph
      var close = t.lastIndexOf('</', elEnd(t, 'graph', g) - 1), re = /<(\/?)(node|edge)(?=[\s>\/])[^>]*?(\/?)>/g, m, depth = 0, pos = close;
      re.lastIndex = tagEnd + 1;
      while ((m = re.exec(t)) && m.index < close) {   // the graph's own first node (for a compartment) or first edge
        if (!depth && !m[1] && (comp || m[2] === 'edge')) { pos = m.index; break; }
        if (m[2] === 'node' && !m[3]) depth += m[1] ? -1 : 1;
      }
      var ls = t.lastIndexOf('\n', pos - 1) + 1, lead = t.slice(ls, pos);
      if (ls > 0 && /^[ \t]*$/.test(lead)) t = pos === close ? t.slice(0, ls) + lead + '  ' + block + '\n' + t.slice(ls) : t.slice(0, pos) + block + '\n' + lead + t.slice(pos);
      else t = t.slice(0, pos) + block + t.slice(pos);
    });
    return t;
  }
  function gUp(G, id) { var u = upNode(G.node[id].el); return u ? u.getAttribute('id') : null; }   // the node that holds it in the GraphML
  function fileUp(el) {   // the glyph that holds it, as sbgnml.read nests it: a complex its members, a top glyph its compartmentRef; a glyph inside any other glyph sits beside it
    var p = el.parentNode;
    if (p.localName === 'map') return el.getAttribute('compartmentRef') || null;
    return COMPLEX.test(p.getAttribute('class') || '') ? p.getAttribute('id') : fileUp(p);
  }
  // the GraphML made from a base nested as the file says (a draft reopened, a file turned and made again): where they differ
  function renest(S, out, opt) {
    var G = gml(out, opt), moves = [];
    Object.keys(S.glyph).forEach(function (id) {
      if (!G.node[id]) return;
      var want = fileUp(S.glyph[id].el);
      if (want != null && !G.node[want]) want = null;
      if (want === gUp(G, id) || (want != null && cfgOf(G.node[want].geo.parentNode) === 'Complex')) return;   // into a complex: nestG
      moves.push([id, want]);
    });
    if (!moves.length) return out;
    try { return moveInto(out, moves); } catch (e) { return out; }   // nested in a way the GraphML cannot follow: as the base has it
  }
  // the file nested as the editor's GraphML: a top glyph's compartmentRef set or taken off; a complex's member the
  // GraphML takes out of it put after the complex's top glyph, with the compartmentRef the GraphML gives it; never into a
  // complex (the editor puts nothing into one). One member at a time, the file read again after each. -> [text, its reading or null]
  function members(t, G, opt) {
    for (;;) {
      var S = sbgn(t, opt), T = new Tags(t, S.doc), out = null, refs = [];
      Object.keys(S.glyph).some(function (id) {
        var el = S.glyph[id].el;
        if (!G.node[id]) return false;
        var have = fileUp(el), want = gUp(G, id);
        if (have != null && !G.node[have]) have = null;
        if (have === want || (want != null && cfgOf(G.node[want].geo.parentNode) === 'Complex')) return false;
        var p = el.parentNode;
        if (p.localName === 'map') { refs.push([el, want]); return false; }
        if (!COMPLEX.test(p.getAttribute('class') || '') || p.getAttribute('id') !== have) return false;   // inside a glyph that is no complex: as the file has it
        var top = el; while (top.parentNode.localName !== 'map') top = top.parentNode;
        var s = T.at.get(el), block = t.slice(s[0], T.end(el)), tag = block.slice(0, s[1] - s[0]).replace(/\s+compartmentRef\s*=\s*("[^"]*"|'[^']*')/, '');
        if (want != null) tag = tag.replace(/\s*(\/?)>$/, ' compartmentRef="' + esc(want) + '"$1>');
        T.cut(el);
        var e = T.end(top); T.ed.push([e, e, '\n' + T.indent(top) + tag + block.slice(s[1] - s[0])]);
        out = T.text();
        return true;
      });
      if (out != null) { t = out; continue; }
      refs.forEach(function (q) { if (q[1] == null) T.unset(q[0], 'compartmentRef'); else T.set(q[0], 'compartmentRef', q[1]); });
      return refs.length ? [T.text(), null] : [t, S];   // the file read, when it stays as it was
    }
  }

  // ---------- creating (entities added from a palette as in yEd and Newt) ----------
  // What the editor adds is written into its GraphML as graphml.write writes it (the yed.graphml templates, its label
  // and icon sizes), write() puts it into the SBGN-ML text, and graphml() makes it again from the SBGN-ML text (a draft
  // reopened before the build has drawn it). Among them: a macromolecule, its name, its state variables; a simple chemical and
  // its name (no state variable or unit of information: the glyph set the editor offers, CellDesigner keeps none).
  //   defaults(sbgnText, opt, cls) -> { w, h, font, fill, fallback } of a new glyph of that class on that map (its scale,
  //   the style most of the map's glyphs of that class use; no fill where they have none; the Default colours, fallback
  //   true, where the map has no glyph of that class); cls defaults to macromolecule
  //   add(g, { id, cls, label, box, parent, fill, font }) -> g with the node (parent: a compartment's node id)
  //   label(g, id, text) -> g with the node's name; state(g, id, value, rx, ry) -> g with a state variable added at that
  //   point of the border (rx, ry from the centre, as yEd's nodeRatio); stateValue(g, id, j, value): its j-th one's value
  //   resize(g, id, [x, y, w, h]) -> g with the node's box set, its name, state variables and line ends following
  var CHAR = 9.5, LINE = 16.5, ICON_CHAR = 5.4;   // graphml.py: a label line's height and a character's width at 14; an icon's character
  // what the palette makes: SBGN class -> yEd's configuration (a compartment is yEd's GroupNode, which has none: cfgOf);
  // the perturbing agent, phenotype, nucleic acid feature, empty set, complex, submap, compartment (2 px border) and
  // unspecified entity as graphml.write writes
  // each from yEd's template of the kind (the realizers below copy it): a complex made empty is the
  // plain Complex (a group only once it has members), a compartment the template's GroupNode with its 2 px border
  var MAKE = { macromolecule: 'Macromolecule', 'simple chemical': 'SimpleChemical', 'nucleic acid feature': 'NucleicAcidFeature',
               'unspecified entity': 'UnspecifiedEntity', complex: 'Complex', 'perturbing agent': 'PerturbingAgent', 'source and sink': 'EmptySet',
               phenotype: 'Phenotype', submap: 'Submap', compartment: 'Compartment',
               // processes (process, omitted, uncertain; no association or dissociation): yEd's
               // Process, the omitted and the uncertain one labelled with their sign (graphml.PROCESS_LABEL); made bare, no
               // ports or orientation in the file until a first arc gives them (yrender draws no antennas without arcs)
               process: 'Process', 'omitted process': 'Process', 'uncertain process': 'Process',
               // logic gates (AND, OR, NOT and the identity gate, SBGN's
               // equivalence operator): yEd's Operator labelled AND, OR, NOT or the equivalence's sign (graphml.EQUIV); made
               // bare as a process is, its ports written by its first arc
               and: 'Operator', or: 'Operator', not: 'Operator', equivalence: 'Operator',
               // Activity Flow's delay (the palette's AF tab): yEd's Operator labelled tau (graphml.DELAY), drawn as the equivalence
               delay: 'Operator',
               // a tag, and a submap's terminal (the node property SBGN class terminal): yEd's Tag, its point by its way
               tag: 'Tag' };
  var SIGN = { 'omitted process': '\\\\', 'uncertain process': '?' }, PROC = /^(process|omitted process|uncertain process)$/;
  var GATE = { and: 'AND', or: 'OR', not: 'NOT', equivalence: '\u2261', delay: '\u03c4' }, GATES = /^(and|or|not|equivalence|delay)$/;   // sbgnml.OPERATORS
  // sizes at the map's scale: the converter's standard ones (style.py) where it has them, else on the 8 grid near the
  // templates' (an empty complex 144 by 64, the empty set 32)
  var SIZE = { macromolecule: [80, 40], 'simple chemical': [40, 40], 'nucleic acid feature': [80, 40], 'unspecified entity': [80, 40], complex: [144, 64],
               'perturbing agent': [80, 40], 'source and sink': [32, 32], phenotype: [120, 40], submap: [120, 64], compartment: [400, 320],
               process: [20, 20], 'omitted process': [20, 20], 'uncertain process': [20, 20],   // a process: 20, room for its sign (the yEd maps' 18 before)
               and: [24, 24], or: [24, 24], not: [24, 24], equivalence: [24, 24], delay: [24, 24],   // a gate: 24, its letters 10 (GATE_FONT; the yEd maps' 30 and 12 before)
               'biological activity': [80, 40], tag: [48, 32] };   // every activity a protein's size, whatever its unit: 80 by 40; a tag 48 by 32, near a simple chemical's size
  // a process's or gate's antenna: ANT px from its box's side to its port (one length whatever the glyph's size), for
  // ports the editor works out (a bare glyph's first arc, the second arc's guess); a file's own ports and ports set in
  // Properties (antenna) kept as they are. GATE_FONT: AND, OR and NOT's letters on a new gate at the standard scale
  // The table of standard values, with SIZE: what a new node takes, what a file with no value of its own is read as, and
  // what Standard sizes sets (standardSizes). STD_H: an entity's height; NAME_FONT: a name's text; SV_H and UNIT_H: a
  // state variable's and a unit of information's height, ICON_FONT their text; SIGN_FONT: equivalence and delay
  // (Monospaced, as sbgnml_read draws them)
  var ANT = 10, GATE_FONT = 10, GLT = /^(and|or|not)$/;
  var STD_H = 40, NAME_FONT = 14, SV_H = 18, UNIT_H = 15, ICON_FONT = 10, SIGN_FONT = 18;
  function antFor(opt, gate) { var a = opt && opt.ant, v = a ? a[gate ? 'gate' : 'process'] : null; return v != null && v >= 1 ? v : ANT; }   // opt.ant: { process, gate }, the editor's choice (Style)
  function isHub(G, id) { return !!G.node[id] && /\.(Process|Operator)$/.test(G.node[id].geo.parentNode.getAttribute('configuration') || ''); }
  // the antenna of an end at offset (x, y) from the centre of box b: its length beyond the box along the nearer axis, or
  // null for an end that is no port (the centre, on a side: a modulation's)
  function portLen(b, x, y) {
    var hz = Math.abs(x) >= Math.abs(y), a = Math.abs(hz ? x : y), half = (hz ? b[2] : b[3]) / 2;
    return a > half + 0.5 && Math.abs(hz ? y : x) <= 0.5 ? a - half : null;
  }
  function cfgOf(r) { return r.localName === 'GroupNode' ? 'Compartment' : (r.getAttribute('configuration') || '').replace('com.yworks.sbgn.', ''); }
  function classOfCfg(cfg) { var c = null; Object.keys(MAKE).forEach(function (k) { if (!c && MAKE[k] === cfg) c = k; }); return c; }
  function classOfR(r) {   // the class a realizer of the editor's GraphML stands for: a process's by its sign
    var cfg = cfgOf(r);
    if (cfg !== 'Process' && cfg !== 'Operator') return classOfCfg(cfg);
    var l = kids(r, 'NodeLabel').filter(function (x) { return !x.getAttribute('iconData'); })[0], t = l ? ownText(l).trim() : '';
    if (cfg === 'Operator') return Object.keys(GATE).filter(function (k) { return GATE[k] === t || GATE[k] === t.toUpperCase(); })[0] || null;   // tau as it is (its upper case is another letter)
    return Object.keys(SIGN).filter(function (k) { return SIGN[k] === t; })[0] || 'process';
  }
  // a tag's or terminal's way (its point): SBGN-ML's orientation (horizontal, its default, to the right); in the GraphML
  // yEd's two, plain to the right and the style property inverse to the left, and orientation up or down (graphml.write)
  var WAYS = /^(left|right|up|down)$/;
  function fileWay(el) { var o = el.getAttribute('orientation') || ''; return WAYS.test(o) ? o : 'right'; }
  function wayOf(r) {
    var p = {};
    kids(kid(r, 'StyleProperties') || r, 'Property').forEach(function (q) { p[(q.getAttribute('name') || '').replace('com.yworks.sbgn.style.', '')] = q.getAttribute('value'); });
    return WAYS.test(p.orientation || '') ? p.orientation : p.inverse === 'true' ? 'left' : 'right';
  }
  function wayXml(w) {
    return w === 'right' ? '' : '<y:StyleProperties>\n            ' + (w === 'left' ? '<y:Property class="java.lang.Boolean" name="com.yworks.sbgn.style.inverse" value="true"/>'
      : '<y:Property class="java.lang.String" name="com.yworks.sbgn.style.orientation" value="' + w + '"/>') + '\n          </y:StyleProperties>\n';
  }
  function setWay(T, r, w) {   // a Tag's realizer pointing that way; other style properties a yEd file gave kept
    if (wayOf(r) === w) return;
    var sp = kid(r, 'StyleProperties'), ps = sp ? kids(sp, 'Property') : [], mine = function (q) { return /\.style\.(inverse|orientation)$/.test(q.getAttribute('name') || ''); };
    if (sp && ps.some(function (q) { return !mine(q); })) {   // its own properties stay: only the way's taken out and put in
      ps.filter(mine).forEach(function (q) { T.cut(q); });
      var m = wayXml(w).match(/<y:Property[^>]*\/>/), e1 = T.t.lastIndexOf('</', T.end(sp) - 1);
      if (m) T.ed.push([e1, e1, '  ' + m[0] + '\n' + T.indent(sp)]);
      return;
    }
    if (sp) T.cut(sp);
    var e = T.t.lastIndexOf('</', T.end(r) - 1);
    if (w !== 'right') T.ed.push([e, e, '  ' + wayXml(w) + T.indent(r)]);
  }
  function isTag(G, id) { return !!G.node[id] && cfgOf(G.node[id].geo.parentNode) === 'Tag'; }
  function isTerm(G, id) { var d = isTag(G, id) && propEl(G, id, 'SBGN class'); return !!d && ownText(d).trim() === 'terminal'; }
  //   way(g, id, w) -> g with the tag pointing w (left, right, up, down); terminal(g, id, on) -> g with the tag a submap's
  //   terminal (on its border) or a free tag again
  function way(t, id, w, opt) {
    var G = gml(t, opt);
    if (!isTag(G, id) || !WAYS.test(w)) return t;
    var T = new Tags(t, G.doc); setWay(T, G.node[id].geo.parentNode, w); return T.text();
  }
  // a terminal's node right after its submap's node and the terminals it has, as the converter reads a submap's
  // terminals after it (the file holds them inside the submap's glyph); the submap: the one its box touches, the nearest
  // a submap's node: yEd's Submap (graphml() turns an older base's phenotype for a submap into one)
  function isSub(G, k) { return cfgOf(G.node[k].geo.parentNode) === 'Submap'; }
  function subNode(G, id, S) {
    var b = G.node[id].box, best = null, bd = Infinity;
    G.ids.forEach(function (k) {
      var q = G.node[k].box;
      if (!isSub(G, k) || b[0] > q[0] + q[2] + 1 || q[0] > b[0] + b[2] + 1 || b[1] > q[1] + q[3] + 1 || q[1] > b[1] + b[3] + 1) return;
      var d = Math.hypot(b[0] + b[2] / 2 - q[0] - q[2] / 2, b[1] + b[3] / 2 - q[1] - q[3] / 2);
      if (d < bd) { bd = d; best = k; }
    });
    return best;
  }
  // the submap a terminal goes into: the one its box touches, if the file holds none under another class there; one
  // rule for retag (what is cut) and write0 (what is written), so the two never disagree and a pass changes nothing
  // its own submap first: the one the file holds it in, while its box still touches it (two submaps overlapping, a
  // pasted copy over its original, each keeps its own terminals)
  function termSub(G, id, S) {
    var up = S && S.glyph[id] && S.glyph[id].el.parentNode, own = up && up.getAttribute && up.getAttribute('class') === 'submap' ? up.getAttribute('id') : null;
    if (own && G.node[own] && G.node[id] && isSub(G, own)) {
      var b = G.node[id].box, q = G.node[own].box;
      if (!(b[0] > q[0] + q[2] + 1 || q[0] > b[0] + b[2] + 1 || b[1] > q[1] + q[3] + 1 || q[1] > b[1] + b[3] + 1)) return own;
    }
    var sm = subNode(G, id, S); return sm && !(S.glyph[sm] && S.glyph[sm].el.getAttribute('class') !== 'submap') ? sm : null;
  }
  function termPlace(t, id, opt) {
    var G = gml(t, opt), sm = subNode(G, id);
    if (!sm) return t;
    var after = sm, sib = kids(G.node[sm].el.parentNode, 'node').map(function (n) { return n.getAttribute('id'); });
    for (var j = sib.indexOf(sm) + 1; j < sib.length && sib[j] !== id && isTerm(G, sib[j]) && subNode(G, sib[j]) === sm; j++) after = sib[j];
    if (sib[sib.indexOf(after) + 1] === id) return t;
    var at = nodeAt(t, id), end = elEnd(t, 'node', at), nl = t.lastIndexOf('\n', at - 1), from = nl >= 0 && /^[ \t]*$/.test(t.slice(nl + 1, at)) ? nl : at, block = t.slice(at, end);
    t = t.slice(0, from) + t.slice(end);
    var a = nodeAt(t, after), ae = elEnd(t, 'node', a), al = t.lastIndexOf('\n', a - 1), ind = al >= 0 && /^[ \t]*$/.test(t.slice(al + 1, a)) ? t.slice(al + 1, a) : '';
    return t.slice(0, ae) + (ind ? '\n' + ind : '') + block + t.slice(ae);
  }
  // write(): a tag the editor made a submap's terminal (or another submap's), or a terminal it took out: taken out of the
  // file, so it is written as one made (a terminal inside its submap, a tag at the top, each with its class and place)
  function retag(t, S, G) {
    var T = new Tags(t, S.doc), n = 0;
    Object.keys(S.glyph).forEach(function (id) {
      var el = S.glyph[id].el, c = el.getAttribute('class'), up = el.parentNode, inSub = c === 'terminal' && !!up.getAttribute && up.getAttribute('class') === 'submap';
      if (!G.node[id] || !isTag(G, id)) return;
      var term = isTerm(G, id), sm = term ? termSub(G, id, S) : null;
      // a terminal with no submap to go to (its submap moved away alone, a tag made a terminal or a new one touching
      // none) stays where the file has it: cut, it would be written as a free tag, cut again as the GraphML's terminal on
      // the next pass, and so on without end
      if (term && sm ? c === 'tag' || (inSub && sm !== up.getAttribute('id')) : inSub && !term) { T.cut(el); n++; }
    });
    return n ? T.text() : t;
  }
  // a terminal taken out: its node last among its graph's nodes, as the converter reads a tag written at the end
  function nodeLast(t, id, opt) {
    var G = gml(t, opt), n = G.node[id] && G.node[id].el;
    if (!n) return t;
    var sib = kids(n.parentNode, 'node'), last = sib[sib.length - 1];
    if (last === n) return t;
    var T = new Tags(t, G.doc), s = T.at.get(n), block = t.slice(s[0], T.end(n)), e = T.end(last);
    T.cut(n); T.ed.push([e, e, '\n' + T.indent(last) + block]);
    return T.text();
  }
  function terminal(t, id, on, opt) { t = setProps(t, id, { 'SBGN class': on ? 'terminal' : null }, opt); return on ? termPlace(t, id, opt) : nodeLast(t, id, opt); }
  var NAMED = /^(macromolecule|simple chemical|nucleic acid feature|unspecified entity|perturbing agent|phenotype|complex|submap|compartment)( multimer)?$|^(biological activity|perturbation|tag|terminal)$/;   // names kept in step both ways
  function ownText(el) { var t = ''; for (var c = el.firstChild; c; c = c.nextSibling) if (c.nodeType === 3 || c.nodeType === 4) t += c.nodeValue; return t; }
  function labelBox(text, w, h, k) {   // graphml._label: the label's box estimated and centred
    var lines = text ? text.split('\n') : [], n = 0;
    lines.forEach(function (x) { n = Math.max(n, x.length); });
    var lw = n * CHAR * k, lh = lines.length * LINE * k + 4;
    return [lw, lh, (w - lw) / 2, (h - lh) / 2];
  }
  var LM = '<y:LabelModel><y:SmartNodeLabelModel distance="4.0"/></y:LabelModel>';
  function mainLabel(text, w, h, fs) {
    var b = labelBox(text, w, h, fs / 14);
    return '<y:NodeLabel alignment="center" autoSizePolicy="content" fontFamily="Dialog" fontSize="' + fs + '" fontStyle="plain" hasBackgroundColor="false" hasLineColor="false" height="' + repr(b[1]) +
      '" horizontalTextPosition="center" iconTextGap="4" modelName="custom" textColor="#000000" verticalTextPosition="center" visible="true" width="' + repr(b[0]) + '" x="' + repr(b[2]) +
      '" xml:space="preserve" y="' + repr(b[3]) + '" hasText="' + (text ? 'true' : 'false') + '">' + esc(text) + LM +
      '<y:ModelParameter><y:SmartNodeLabelModelParameter labelRatioX="0.0" labelRatioY="0.0" nodeRatioX="0.0" nodeRatioY="0.0" offsetX="0.0" offsetY="0.0" upX="0.0" upY="-1.0"/></y:ModelParameter></y:NodeLabel>';
  }
  function svSize(text, k, texts) { return [Math.round(stateWidth(texts.concat([text]), text) * SV_H / 18 * k * 100) / 100, SV_H * k]; }   // a new state variable (k: its font against 10; texts: the map's state variables): stateWidth's width at 18 high, taken to SV_H
  function iconLabel(rid, size, w, h, rx, ry) {
    return '<y:NodeLabel alignment="center" autoSizePolicy="content" borderDistance="0.0" bottomInset="0" fontFamily="Dialog" fontSize="12" fontStyle="plain" hasBackgroundColor="false" hasLineColor="false" hasText="false" height="' + repr(size[1]) +
      '" horizontalTextPosition="center" iconData="' + rid + '" iconTextGap="0" leftInset="0" modelName="custom" rightInset="0" textColor="#000000" topInset="0" verticalTextPosition="center" visible="true" width="' + repr(size[0]) +
      '" x="' + repr((0.5 + rx) * w - size[0] / 2) + '" y="' + repr((0.5 + ry) * h - size[1] / 2) + '">\n' +
      '                <y:LabelModel>\n                  <y:SmartNodeLabelModel distance="4.0"/>\n                </y:LabelModel>\n                <y:ModelParameter>\n' +
      '                  <y:SmartNodeLabelModelParameter labelRatioX="0.0" labelRatioY="0.0" nodeRatioX="' + repr(rx) + '" nodeRatioY="' + repr(ry) + '" offsetX="0.0" offsetY="0.0" upX="0.0" upY="-1.0"/>\n' +
      '                </y:ModelParameter>\n              </y:NodeLabel>';
  }
  function resources(G) {   // the GraphML's shared icons: id -> { kind, text, size, font, look, tcol (its text colour, null black) }
    var out = {};
    Array.prototype.forEach.call(G.doc.getElementsByTagNameNS(YNS, 'Resource'), function (r) {
      var gn = r.getElementsByTagNameNS(YNS, 'GenericNode')[0], l = gn && kid(gn, 'NodeLabel'), geo = gn && kid(gn, 'Geometry');
      if (!gn || !l || !geo) return;
      out[r.getAttribute('id')] = { el: r, kind: (gn.getAttribute('configuration') || '').replace('com.yworks.sbgn.', ''), text: ownText(l), font: l.getAttribute('fontSize'), size: [F(geo.getAttribute('width')), F(geo.getAttribute('height'))], look: iconLook(gn), tcol: textCol(l) };
    });
    return out;
  }
  var ICON_LOOK = '<y:Fill color="#FFFFFF" transparent="false"/>\n            <y:BorderStyle color="#000000" type="line" width="1.0"/>';   // a new icon's fill and border
  function textCol(l) { var c = ((l && l.getAttribute('textColor')) || '#000000').toUpperCase().slice(0, 7); return c === '#000000' ? null : c; }   // an icon's text colour, null for black
  function plainLook(look) {   // an icon's fill white and border black (its width any): what a new icon of the node may share
    var f = /<y:Fill\b[^>]*\scolor="([^"]*)"/.exec(look || ''), b = /<y:BorderStyle\b[^>]*\scolor="([^"]*)"/.exec(look || '');
    return (!f || /^#FFFFFF(FF)?$/i.test(f[1])) && (!b || /^#000000(FF)?$/i.test(b[1])) && !/color2=/.test(look || '');
  }
  function iconLook(gn) {   // an icon's fill and border as written in a new one, from its realizer's own
    var f = kid(gn, 'Fill'), b = kid(gn, 'BorderStyle'), a = function (el, ks) { return ks.filter(function (k) { return el.hasAttribute(k); }).map(function (k) { return ' ' + k + '="' + esc(el.getAttribute(k)) + '"'; }).join(''); };
    return (f ? '<y:Fill' + a(f, ['color', 'color2', 'transparent']) + '/>' : '') + (f && b ? '\n            ' : '') + (b ? '<y:BorderStyle' + a(b, ['color', 'type', 'width']) + '/>' : '');
  }
  // a state variable's icon of that text (shared, as yEd shares them): its id, the text with the icon added when new
  function svIcon(t, text, opt, small, kind, look, file, tcol, exact) {   // tcol: its text colour (null black); exact: only an icon of that very look shared (iconProps)   // small: the node's icons' own font size (a Newt map's), else 10; kind: UnitOfInformation, else a state variable; look: the fill and border of the icon it replaces (iconLook), else a new one's; file: an SBGN-ML map's, a new one at the box the writer writes (svBox, uBoxAt), else the GraphML's shared size
    kind = kind || 'StateVariable'; look = look || ICON_LOOK;
    var G = gml(t, opt), R = resources(G), id = null, max = 0, fs = small ? String(small) : '10', k = (small || 10) / 10;
    var svTexts = function () { return Object.keys(R).filter(function (q) { return R[q].kind === 'StateVariable'; }).map(function (q) { return R[q].text || ''; }); };
    var want = Array.isArray(file) ? file : file ? fileIconSize(G, text, kind, svTexts().concat([text])) : null;   // the writer's box (svBox, uBoxAt), or the size asked
    var fits = function (q) { return !want || (Math.abs(R[q].size[0] - want[0]) < 1e-6 && Math.abs(R[q].size[1] - want[1]) < 1e-6); };   // an SBGN-ML map's icon of that text at another size (another glyph's own) is not taken
    Object.keys(R).forEach(function (q) { max = Math.max(max, parseInt(q, 10) || 0); if (R[q].kind === kind && R[q].text === text && R[q].font === fs && (look === ICON_LOOK && !exact ? plainLook(R[q].look) : R[q].look === look) && (R[q].tcol || null) === (tcol || null) && fits(q)) id = id || q; });
    if (id) return [id, t, R[id].size];
    var sz = want ? want : kind === 'UnitOfInformation' ? [Math.ceil(Math.max(text.length, 3) * ICON_CHAR * k + 8 * k), UNIT_H * k] : svSize(text, k, Object.keys(R).filter(function (q) { return R[q].kind === 'StateVariable'; }).map(function (q) { return R[q].text || ''; })), b = labelBox(text, sz[0], sz[1], k * 10 / 14);
    // the next number no icon has: an icon with no label or box of its own (glycogen maps) is not in R, and its number
    // taken again made its labels show the new text
    var taken = {}; Array.prototype.forEach.call(G.doc.getElementsByTagNameNS(YNS, 'Resource'), function (q) { taken[q.getAttribute('id')] = 1; });
    var nx = max + 1; while (taken[String(nx)]) nx++; id = String(nx);
    var res = '<y:Resource id="' + id + '">\n        <yed:NodeRealizerIcon>\n          <y:GenericNode configuration="com.yworks.sbgn.' + kind + '">\n' +
      '            <y:Geometry height="' + repr(sz[1]) + '" width="' + repr(sz[0]) + '" x="0.0" y="0.0"/>\n            ' + look + '\n' +
      '            <y:NodeLabel alignment="center" autoSizePolicy="content" fontFamily="Dialog" fontSize="' + fs + '" fontStyle="plain" hasBackgroundColor="false" hasLineColor="false" height="' + repr(b[1]) +
      '" horizontalTextPosition="center" iconTextGap="4" modelName="custom" textColor="' + (tcol || '#000000') + '" verticalTextPosition="center" visible="true" width="' + repr(b[0]) + '" x="' + repr(b[2]) +
      '" xml:space="preserve" y="' + repr(b[3]) + '" hasText="' + (text ? 'true' : 'false') + '">' + esc(text) + LM +
      '<y:ModelParameter><y:SmartNodeLabelModelParameter labelRatioX="0.0" labelRatioY="0.0" nodeRatioX="0.0" nodeRatioY="0.0" offsetX="0.0" offsetY="0.0" upX="0.0" upY="-1.0"/></y:ModelParameter></y:NodeLabel>\n' +
      '          </y:GenericNode>\n        </yed:NodeRealizerIcon>\n      </y:Resource>';
    var rs = G.doc.getElementsByTagNameNS(YNS, 'Resources')[0], T = new Tags(t, G.doc);
    if (!G.doc.documentElement.getAttribute('xmlns:yed')) T.set(G.doc.documentElement, 'xmlns:yed', 'http://www.yworks.com/xml/yed/3');   // a map with no icons yet: lxml left the prefix out
    if (rs) {
      var s = T.at.get(rs);
      if (s[2]) T.ed.push([s[0], s[1], '<y:Resources>' + res + '</y:Resources>']);
      else { var e = T.end(rs), c = t.lastIndexOf('</', e - 1); T.ed.push([c, c, res]); }
    } else {
      var root = G.doc.documentElement, re = T.end(root), rc = t.lastIndexOf('</', re - 1);
      T.ed.push([rc, rc, '<data key="res"><y:Resources>' + res + '</y:Resources></data>\n']);
    }
    return [id, T.text(), sz];
  }
  function nodeXml(o, svs) {   // svs: [[icon id, size, rx, ry], ...], state variables then units of information
    var w = o.box[2], h = o.box[3], fs = o.font || 14, fill = fillXml(o.fill, 'false');
    var border = '<y:BorderStyle color="' + (o.line || '#000000') + '" type="line" width="' + repr(o.width || (o.cls === 'compartment' ? 2 : 1)) + '"/>';
    if (o.cls === 'compartment') {   // yed.graphml's Compartment: its name centred at the top (graphml.write), the folded realizer as the template's
      var b = labelBox(o.label || '', w, h, fs / 14), named = o.label ? ' xml:space="preserve"' : '';
      var inner = function (x, y, lw, lh, f2, more) {
        return '<y:NodeLabel alignment="center" autoSizePolicy="content" borderDistance="0.0" fontFamily="Dialog" fontSize="' + f2 + '" fontStyle="plain" hasBackgroundColor="false" hasLineColor="false" height="' + repr(lh) +
          '" horizontalTextPosition="center" iconTextGap="4" modelName="internal" modelPosition="t" textColor="#000000" verticalTextPosition="bottom" visible="true" width="' + repr(lw) + '" x="' + repr(x) + '"' + named + ' y="' + repr(y) + '"' + more +
          (o.label ? '>' + esc(o.label) + '</y:NodeLabel>' : '/>');
      };
      return '<node id="' + esc(o.id) + '" yfiles.foldertype="group"><data key="ng">\n        <y:ProxyAutoBoundsNode>\n          <y:Realizers active="0">\n            <y:GroupNode>\n' +
        '              <y:Geometry height="' + repr(h) + '" width="' + repr(w) + '" x="' + repr(o.box[0]) + '" y="' + repr(o.box[1]) + '"/>\n              ' + fill + '\n              ' + border + '\n' +
        '              ' + inner((w - b[0]) / 2, 0, b[0], b[1], fs, ' hasText="' + (o.label ? 'true' : 'false') + '"') + '\n' +
        (svs || []).map(function (q) { return '              ' + iconLabel(q[0], q[1], w, h, q[2], q[3]) + '\n'; }).join('') +   // its units of information (a compartment pasted or read with one)
        '              <y:Shape type="roundrectangle"/>\n              <y:State autoResize="false" closed="false" closedHeight="80.0" closedWidth="80.0" innerGraphDisplayEnabled="false"/>\n' +
        '              <y:Insets bottom="15" bottomF="15.0" left="15" leftF="15.0" right="15" rightF="15.0" top="15" topF="15.0"/>\n' +
        '              <y:BorderInsets bottom="0" bottomF="0.0" left="0" leftF="0.0" right="0" rightF="0.0" top="0" topF="0.0"/>\n            </y:GroupNode>\n            <y:GroupNode>\n' +
        '              <y:Geometry height="740.0" width="1280.0" x="75.0" y="515.0"/>\n              <y:Fill color="#FFFFFF" transparent="false"/>\n              <y:BorderStyle color="#000000" type="line" width="1.0"/>\n' +
        '              ' + inner(615.13623046875, 0, 49.7275390625, 15.77734375, fs, '') + '\n' +
        '              <y:Shape type="roundrectangle"/>\n              <y:State closed="true" closedHeight="740.0" closedWidth="1280.0" innerGraphDisplayEnabled="false"/>\n' +
        '              <y:Insets bottom="15" bottomF="15.0" left="15" leftF="15.0" right="15" rightF="15.0" top="15" topF="15.0"/>\n' +
        '              <y:BorderInsets bottom="0" bottomF="0.0" left="0" leftF="0.0" right="0" rightF="0.0" top="0" topF="0.0"/>\n            </y:GroupNode>\n          </y:Realizers>\n        </y:ProxyAutoBoundsNode>\n      </data>\n' +
        '      <graph edgedefault="directed" id="' + esc(o.id) + ':"/></node>';
    }
    var label;
    if (o.cls === 'complex') {   // yed.graphml's Complex: an internal label in the middle
      var c = labelBox(o.label || '', w, h, fs / 14);
      label = '<y:NodeLabel alignment="center" autoSizePolicy="content" fontFamily="Dialog" fontSize="' + fs + '" fontStyle="plain" hasBackgroundColor="false" hasLineColor="false" height="' + repr(c[1]) +
        '" horizontalTextPosition="center" iconTextGap="4" modelName="internal" modelPosition="c" textColor="#000000" verticalTextPosition="bottom" visible="true" width="' + repr(c[0]) + '" x="' + repr(c[2]) +
        '" xml:space="preserve" y="' + repr(c[3]) + '" hasText="' + (o.label ? 'true' : 'false') + '"' + (o.label ? '>' + esc(o.label) + '</y:NodeLabel>' : '/>');
    } else if (PROC.test(o.cls)) {   // yed.graphml's Process: its sign, if any, the font the template's 14, its box at the map's
      var pt = SIGN[o.cls] || '', pb = labelBox(pt, w, h, fs / 14);
      label = '<y:NodeLabel alignment="center" autoSizePolicy="content" bottomInset="0" fontFamily="Dialog" fontSize="14" fontStyle="plain" hasBackgroundColor="false" hasLineColor="false" hasText="' + (pt ? 'true' : 'false') + '" height="' + repr(pb[1]) +
        '" horizontalTextPosition="center" iconTextGap="4" leftInset="0" modelName="custom" rightInset="0" textColor="#000000" topInset="0" verticalTextPosition="center" visible="true" width="' + repr(pb[0]) + '" x="' + repr(pb[2]) + '" y="' + repr(pb[3]) + '">' + esc(pt) + LM +
        '<y:ModelParameter><y:SmartNodeLabelModelParameter labelRatioX="0.0" labelRatioY="0.0" nodeRatioX="0.0" nodeRatioY="0.0" offsetX="0.0" offsetY="0.0" upX="0.0" upY="-1.0"/></y:ModelParameter></y:NodeLabel>';
    } else if (GATES.test(o.cls)) {   // yed.graphml's Operator: AND, OR, NOT at the template's 12 (the map's font where it is not 14), the box at the
      // map's font; the equivalence's sign in Monospaced 18, as graphml.write draws yEd's palette's
      var gt = GATE[o.cls], eq = /^(equivalence|delay)$/.test(o.cls), gb = labelBox(gt, w, h, fs / 14);
      label = '<y:NodeLabel alignment="center" autoSizePolicy="content" bottomInset="0" fontFamily="' + (eq ? 'Monospaced' : 'Dialog') + '" fontSize="' + (eq ? SIGN_FONT : o.letters != null ? o.letters : Math.round(GATE_FONT * fs / 14 * 2) / 2) + '" fontStyle="plain" hasBackgroundColor="false" hasLineColor="false" height="' + repr(gb[1]) +
        '" horizontalTextPosition="center" iconTextGap="4" leftInset="0" modelName="custom" rightInset="0" textColor="#000000" topInset="0" verticalTextPosition="center" visible="true" width="' + repr(gb[0]) + '" x="' + repr(gb[2]) + '" xml:space="preserve" y="' + repr(gb[3]) + '" hasText="true">' + esc(gt) + LM +
        '<y:ModelParameter><y:SmartNodeLabelModelParameter labelRatioX="0.0" labelRatioY="0.0" nodeRatioX="0.0" nodeRatioY="0.0" offsetX="0.0" offsetY="0.0" upX="0.0" upY="-1.0"/></y:ModelParameter></y:NodeLabel>';
    } else label = mainLabel(o.label || '', w, h, fs);
    var round = o.cls === 'macromolecule' || o.cls === 'nucleic acid feature';   // the templates with yEd's radius 10
    if (o.cls === 'tag' && o.way && o.way !== 'right') return nodeXml(Object.assign({}, o, { way: null })).replace('        </y:GenericNode>', '          ' + wayXml(o.way) + '        </y:GenericNode>');
    return '<node id="' + esc(o.id) + '"><data key="ng">\n        <y:GenericNode configuration="com.yworks.sbgn.' + MAKE[o.cls] + '">\n' +
      '          <y:Geometry height="' + repr(h) + '" width="' + repr(w) + '" x="' + repr(o.box[0]) + '" y="' + repr(o.box[1]) + '"/>\n' +
      '          ' + fill + '\n          ' + border + '\n          ' + label +
      (svs || []).map(function (q) { return iconLabel(q[0], q[1], w, h, q[2], q[3]); }).join('') + '\n' +
      (round || o.multimer ? '          <y:StyleProperties>\n            ' + (round ? '<y:Property class="java.lang.Integer" name="com.yworks.sbgn.style.radius" value="10"/>\n            ' : '') +
        (o.multimer ? MCOUNT : '') + '</y:StyleProperties>\n' : '') +   // the other templates have none
      '        </y:GenericNode>\n      </data>\n    </node>';
  }
  function add(t, o, opt) {   // o.activity: an Activity Flow activity with that unit ('' none), the node its entity's (activity())
    if (o.activity != null) return activity(add(t, Object.assign({}, o, { activity: null, cls: actCls(o.activity) }), opt), o.id, o.activity, opt);
    if (!MAKE[o.cls]) throw new Error('cannot make a ' + o.cls);
    var svs = [];
    var mac = o.cls === 'macromolecule' || !!o.read, naf = o.cls === 'nucleic acid feature';   // the glyph set the editor offers: state variables on macromolecules only, units of information on them and on nucleic acid features; o.read: a glyph read from the file (made, a paste), all it has
    (mac ? o.states || [] : []).forEach(function (q) { var r = svIcon(t, q[0], opt, null, null, null, fileOf(opt)); t = r[1]; svs.push([r[0], r[2], q[1], q[2]]); });
    (mac || naf ? o.units || [] : []).forEach(function (u, k, all) { var r = svIcon(t, u, opt, null, 'UnitOfInformation', null, fileOf(opt)); t = r[1]; svs.push([r[0], r[2], uRatio(k, all.length), -0.5]); });
    var G = gml(t, opt), T = new Tags(t, G.doc), xml = nodeXml(o, svs), graph;
    if (o.parent && G.node[o.parent]) graph = kids(G.node[o.parent].el, 'graph')[0];
    if (!graph) graph = kids(G.doc.documentElement, 'graph')[0];
    var s = T.at.get(graph);
    if (s[2]) { T.ed.push([s[0], s[1], T.t.slice(s[0], s[1] - 2) + '>' + xml + '</graph>']); return T.text(); }
    // a compartment first in its graph, so it lies under what is there (write() puts it first in the file too)
    var first = o.cls === 'compartment' ? kids(graph)[0] : kids(graph, 'edge')[0], at0 = first ? T.at.get(first)[0] : T.t.lastIndexOf('</', T.end(graph) - 1);
    T.ed.push([at0, at0, xml]);
    return T.text();
  }
  function labelsOf(G, id) {   // the node's main label, and its icons ([label, resource])
    var n = G.node[id], R = G.R || (G.R = resources(G)), labs = n ? kids(n.geo.parentNode, 'NodeLabel') : [];
    return { main: labs.filter(function (l) { return !l.getAttribute('iconData'); })[0] || null,
             icons: labs.filter(function (l) { return l.getAttribute('iconData'); }).map(function (l) { return [l, R[l.getAttribute('iconData')] || {}]; }) };
  }
  function label(t, id, text, opt) {
    var G = gml(t, opt), n = G.node[id], L = n && labelsOf(G, id).main;
    if (!L) return t;
    var T = new Tags(t, G.doc), s = T.at.get(L), b = labelBox(text, n.box[2], n.box[3], (F(L.getAttribute('fontSize')) || 12) / 14);
    var inner = L.getAttribute('modelName') === 'internal';   // a complex's or a compartment's: placed by its model position, x and y as they are
    [['width', b[0]], ['height', b[1]]].concat(inner ? [] : [['x', b[2]], ['y', b[3]]]).forEach(function (q) { T.set(L, q[0], repr(q[1])); });
    T.set(L, 'hasText', text ? 'true' : 'false');
    var rs = L.parentNode.parentNode;   // a group's other realizers (folded in yEd): the same name, as graphml.write writes it
    if (rs && rs.localName === 'Realizers') kids(rs).forEach(function (r) {
      var l2 = r !== L.parentNode && kid(r, 'NodeLabel');
      if (!l2) return;
      var s2 = T.at.get(l2);
      T.ed.push(s2[2] ? [s2[1] - 2, s2[1], '>' + esc(text) + '</y:NodeLabel>'] : [s2[1], T.t.lastIndexOf('</', T.end(l2) - 1), esc(text)]);
    });
    if (s[2]) { T.ed.push([s[1] - 2, s[1], '>' + esc(text) + '</y:NodeLabel>']); return T.text(); }
    var c = L.firstChild, from = s[1], to = s[1];
    while (c && (c.nodeType === 3 || c.nodeType === 4)) c = c.nextSibling;
    to = c ? T.at.get(c)[0] : T.t.lastIndexOf('</', T.end(L) - 1);
    T.ed.push([from, to, esc(text)]);
    return T.text();
  }
  function smallOf(t, id, opt, G) {   // the font size the node's icons have, where it is not the usual 10 (G: t read already)
    G = G || gml(t, opt);
    var L = G.node[id] && labelsOf(G, id), f = L && L.icons.map(function (q) { return q[1].font; }).filter(function (x) { return x && x !== '10'; })[0];
    return f ? F(f) : null;
  }
  function smallWidth(G, id) {   // a new icon's look on the node: the border width its icons have where it is not 1 (a Newt map's, as the converter gives every icon of a glyph one width), else none
    var w = G.node[id] && labelsOf(G, id).icons.map(function (q) { var m = /<y:BorderStyle[^>]*\swidth="([^"]*)"/.exec(q[1].look || ''); return m ? m[1] : null; }).filter(function (x) { return x && F(x) !== 1; })[0];
    return w ? ICON_LOOK.replace('width="1.0"', 'width="' + w + '"') : null;
  }
  // every state variable icon at its map's width (stateWidth over the state variables the nodes show), its label box and
  // the node labels that show it with it, centres kept: what the converter gives the file saved, so the editor draws it
  // as it will read back (a state variable added, changed or taken away can change every one's width)
  function svFit(t, opt) {
    if (fileOf(opt)) return t;   // an SBGN-ML map's icons: each at the box its file gives it (the reader keeps it), never refitted
    var shared = function (q) { return Math.abs(q.size[1] - 18 * (F(q.font) || 10) / 10) < 1e-6; };   // at the map's width: 18 high at its font
    var G = gml(t, opt), R = G.R = resources(G), texts = [], users = {};
    G.ids.forEach(function (id) {
      labelsOf(G, id).icons.forEach(function (q) {
        if (q[1].kind !== 'StateVariable' || !shared(q[1])) return;   // one at the size its file gives keeps it (sbgnml_read)
        texts.push(q[1].text || ''); var r = q[0].getAttribute('iconData'); (users[r] = users[r] || []).push([q[0], G.node[id].box]);
      });
    });
    var T = null;
    Object.keys(users).forEach(function (r) {
      var q = R[r], k = (F(q.font) || 10) / 10, w = stateWidth(texts, q.text || '') * k, h = q.size[1];
      if (Math.abs(w - q.size[0]) < 1e-9) return;
      T = T || new Tags(t, G.doc);
      var gn = q.el.getElementsByTagNameNS(YNS, 'GenericNode')[0], l = kid(gn, 'NodeLabel'), b = labelBox(q.text || '', w, h, k * 10 / 14);
      T.set(kid(gn, 'Geometry'), 'width', repr(w));
      [['width', b[0]], ['height', b[1]], ['x', b[2]], ['y', b[3]]].forEach(function (x) { T.set(l, x[0], repr(x[1])); });
      users[r].forEach(function (u) {
        var p = u[0].getElementsByTagNameNS(YNS, 'SmartNodeLabelModelParameter')[0], rx = F(p.getAttribute('nodeRatioX'));
        T.set(u[0], 'width', repr(w)); T.set(u[0], 'x', repr((0.5 + rx) * u[1][2] - w / 2));
      });
    });
    return T ? T.text() : t;
  }
  // the state variables' and units of information's sizes and places as the reader draws the file written (gr: the
  // reader's GraphML of it), set on the editor's GraphML g where they differ: node by node, kind by kind in order; a
  // node whose icons of a kind differ in number is left as it is. An icon's look the reader's (a resource of g that is
  // the same, else the reader's copied under a number g does not use)
  function iconsFrom(g, gr, opt) {
    var G = gml(g, opt), H = gml(gr, opt), R = G.R = resources(G), Q = H.R = resources(H), T = null, Th = null, add = [];
    var near = function (a, b) { return Math.abs(a - b) < 1e-6; };
    var same = function (a, b) { return a.kind === b.kind && a.text === b.text && a.font === b.font && a.look === b.look && (a.tcol || null) === (b.tcol || null) && near(a.size[0], b.size[0]) && near(a.size[1], b.size[1]); };
    var taken = {}, max = 0;
    Array.prototype.forEach.call(G.doc.getElementsByTagNameNS(YNS, 'Resource'), function (q) { var r = q.getAttribute('id'); taken[r] = 1; max = Math.max(max, parseInt(r, 10) || 0); });
    var rid = function (q) {
      var have = Object.keys(R).filter(function (r) { return same(R[r], q); })[0];
      if (have) return have;
      Th = Th || new Tags(gr, H.doc);
      var nx = max + 1; while (taken[String(nx)]) nx++; taken[String(nx)] = 1; max = nx;
      var s = Th.at.get(q.el);
      add.push(gr.slice(s[0], Th.end(q.el)).replace(/^(<y:Resource\b[^>]*?\sid=")[^"]*"/, '$1' + nx + '"'));
      R[String(nx)] = { kind: q.kind, text: q.text, font: q.font, size: q.size, look: q.look, tcol: q.tcol };
      return String(nx);
    };
    G.ids.forEach(function (id) {
      if (!H.node[id]) return;
      var a = labelsOf(G, id).icons, b = labelsOf(H, id).icons, w = G.node[id].box[2], h = G.node[id].box[3];
      ['StateVariable', 'UnitOfInformation'].forEach(function (kind) {
        var x = a.filter(function (q) { return q[1].kind === kind; }), y = b.filter(function (q) { return q[1].kind === kind; });
        if (x.length !== y.length) return;
        x.forEach(function (q, j) {
          var l = q[0], m = y[j][0], r = same(q[1], y[j][1]) ? l.getAttribute('iconData') : rid(y[j][1]);
          var pm = m.getElementsByTagNameNS(YNS, 'SmartNodeLabelModelParameter')[0], pl = l.getElementsByTagNameNS(YNS, 'SmartNodeLabelModelParameter')[0];
          if (!pm || !pl) return;
          var rx = F(pm.getAttribute('nodeRatioX')), ry = F(pm.getAttribute('nodeRatioY')), iw = F(m.getAttribute('width')), ih = F(m.getAttribute('height'));
          var want = [[l, 'iconData', r], [l, 'width', repr(iw)], [l, 'height', repr(ih)], [l, 'x', repr((0.5 + rx) * w - iw / 2)], [l, 'y', repr((0.5 + ry) * h - ih / 2)],
            [pl, 'nodeRatioX', repr(rx)], [pl, 'nodeRatioY', repr(ry)]];
          want.forEach(function (v) {
            if (v[1] !== 'iconData' && v[1] !== 'nodeRatioX' && v[1] !== 'nodeRatioY' && near(F(v[0].getAttribute(v[1])), F(v[2]))) return;
            if (v[0].getAttribute(v[1]) === v[2]) return;
            T = T || new Tags(g, G.doc); T.set(v[0], v[1], v[2]);
          });
        });
      });
    });
    if (add.length) {
      T = T || new Tags(g, G.doc);
      var rs = G.doc.getElementsByTagNameNS(YNS, 'Resources')[0], res = add.join('\n      ');
      if (!G.doc.documentElement.getAttribute('xmlns:yed')) T.set(G.doc.documentElement, 'xmlns:yed', 'http://www.yworks.com/xml/yed/3');
      if (rs) {
        var s = T.at.get(rs);
        if (s[2]) T.ed.push([s[0], s[1], '<y:Resources>' + res + '</y:Resources>']);
        else { var e = T.end(rs), c = g.lastIndexOf('</', e - 1); T.ed.push([c, c, res]); }
      } else {
        var re = T.end(G.doc.documentElement), rc = g.lastIndexOf('</', re - 1);
        T.ed.push([rc, rc, '<data key="res"><y:Resources>' + res + '</y:Resources></data>\n']);
      }
    }
    return T ? T.text() : g;
  }
  // opt.file: the GraphML of an SBGN-ML map, whose new state variables and units are made at the box the writer writes
  // (svIcon), not at a GraphML map's shared size
  function fileOf(opt) { return !!(opt && opt.file); }
  // the size a new state variable (or unit, kind UnitOfInformation) of that text gets on the map (svIcon), so the
  // editor finds room for it before it is made
  function newIconSize(t, text, kind, opt) {
    text = text || '';
    if (fileOf(opt)) return fileIconSize(gml(t, opt), text, kind);
    if (kind === 'UnitOfInformation') return [Math.ceil(Math.max(text.length, 3) * ICON_CHAR + 8), UNIT_H];
    var R = resources(gml(t, opt)), texts = Object.keys(R).filter(function (q) { return R[q].kind === 'StateVariable'; }).map(function (q) { return R[q].text || ''; });
    return svSize(text, 1, texts);
  }
  // the same from an SBGN-ML text t (the file written from g), read by the editor's reader (sbgnml_read): a file with
  // no state variable or unit of information is not read; a text the reader refuses leaves g as it is
  function iconsBack(g, t, opt) {
    if (typeof t !== 'string' || !/class\s*=\s*["'](?:state variable|unit of information)["']/.test(t)) return g;
    var R = root.sbgnml_read || (typeof module !== 'undefined' && module.exports && typeof require === 'function' ? require('./sbgnml_read.js') : null), gr;
    if (!R) return g;
    try { gr = R.graphml(t, opt).text; } catch (e) { return g; }
    return iconsFrom(g, gr, opt);
  }
  function state(t, id, value, rx, ry, opt, kind) {   // a state variable added after the node's last one (a unit of information after its last icon)
    kind = kind || 'StateVariable';
    var G0 = gml(t, opt), n0 = G0.node[id];
    var cf = n0 ? cfgOf(n0.geo.parentNode) : '';
    if (!(SV_ON.test(cf) || kind === 'UnitOfInformation' && (UI_ON.test(cf) || actOf(G0, id) != null))) return t;   // the auxiliary units SBGN PD allows (SV_ON, UI_ON) and an activity's unit (its text, AF)
    var r = svIcon(t, value, opt, smallOf(t, id, opt, G0), kind, smallWidth(G0, id), fileOf(opt)); t = r[1];
    var G = gml(t, opt), n = G.node[id], L = n && labelsOf(G, id);
    if (!L || !L.main) return t;
    var svs = L.icons.filter(function (q) { return kind === 'UnitOfInformation' || q[1].kind === 'StateVariable'; }), after = svs.length ? svs[svs.length - 1][0] : L.main;
    var T = new Tags(t, G.doc), e = T.end(after);
    T.ed.push([e, e, iconLabel(r[0], r[2], n.box[2], n.box[3], rx, ry)]);
    return T.text();
  }
  function stateValue(t, id, j, value, opt, kind) {   // the icon's fill and border kept (a Newt map's from its style)
    kind = kind || 'StateVariable';
    var G0 = gml(t, opt), q0 = G0.node[id] && labelsOf(G0, id).icons.filter(function (x) { return x[1].kind === kind; })[j];
    var r = svIcon(t, value, opt, q0 && q0[1].font ? F(q0[1].font) : smallOf(t, id, opt, G0), kind, q0 && q0[1].look, fileOf(opt) && q0 ? [F(q0[0].getAttribute('width')), F(q0[0].getAttribute('height'))] : fileOf(opt), q0 && q0[1].tcol); t = r[1];   // on an SBGN-ML map its box kept, as the writer keeps a glyph's own; its own text size and colour kept
    var G = gml(t, opt), n = G.node[id], L = n && labelsOf(G, id), q = L && L.icons.filter(function (x) { return x[1].kind === kind; })[j];
    if (!q) return t;
    var T = new Tags(t, G.doc), p = q[0].getElementsByTagNameNS(YNS, 'SmartNodeLabelModelParameter')[0];
    var rx = F(p.getAttribute('nodeRatioX')), ry = F(p.getAttribute('nodeRatioY')), w = n.box[2], h = n.box[3];
    T.set(q[0], 'iconData', r[0]); T.set(q[0], 'width', repr(r[2][0])); T.set(q[0], 'height', repr(r[2][1]));
    T.set(q[0], 'x', repr((0.5 + rx) * w - r[2][0] / 2)); T.set(q[0], 'y', repr((0.5 + ry) * h - r[2][1] / 2));
    return T.text();
  }
  // ---------- an icon's own look (Properties of a state variable or unit of information selected alone): its size, fill,
  // outline colour and width, text colour and size. In the editor's GraphML an icon resource of its own (shared only
  // with icons of the very same look, as yEd shares them); in the SBGN-ML file the icon glyph's own bbox and a render
  // style naming its id (fill, stroke, stroke-width, font-color, font-size, as Newt writes them), read back by
  // sbgnml_read per icon
  function hexUp(c, d) { c = (c || d).toUpperCase(); return c.length === 9 && /FF$/.test(c) ? c.slice(0, 7) : c; }
  function iconLookOf(q) {   // q: an icon resource (resources()) -> { fill, line, width, text, font } as drawn
    var gn = q.el.getElementsByTagNameNS(YNS, 'GenericNode')[0], fl = kid(gn, 'Fill'), bs = kid(gn, 'BorderStyle'), l = kid(gn, 'NodeLabel');
    return { fill: fl && fl.getAttribute('hasColor') !== 'false' ? hexUp(fl.getAttribute('color'), '#FFFFFF') : '#FFFFFF', line: bs ? hexUp(bs.getAttribute('color'), '#000000') : '#000000',
             width: bs && bs.getAttribute('width') ? F(bs.getAttribute('width')) : 1, text: textCol(l) || '#000000', font: F(q.font) || 10 };
  }
  function sameLook(a, b) { return a.fill === b.fill && a.line === b.line && a.text === b.text && Math.abs(a.width - b.width) < 1e-6 && Math.abs(a.font - b.font) < 1e-6; }
  // the size a new icon of that text gets on the map: on an SBGN-ML map the box the writer gives a new one (svBox,
  // uBoxAt: fileIconSize), else newIconSize
  function madeSize(t, G, text, kind, opt, skip) {   // skip: the icons given Back to default (a label, or a list), their own sizes not counted
    if (!fileOf(opt)) return newIconSize(t, text, kind, opt);
    return fileIconSize(G, text, kind, null, mapIconSizes(G, skip));
  }
  // An SBGN-ML map's new icon follows the map: the size its kind has most often on the map, 15 high where the map
  // has none.
  // A state variable: the height most of the map's state variables have; a text of up to two characters (a circle) the
  // width and height most of the short ones have; a longer text its width from its text at that height. A unit of information: the height most units have, its width from its text at that height.
  function mapIconSizes(G, skip) {   // skip: an icon's label not counted (Back to default: its own size is not the map's)
    var cnt = { sv: {}, svH: {}, uH: {} }, first = {}, k = 0;
    var add = function (m, key) { m[key] = (m[key] || 0) + 1; if (!(key in first)) first[key] = k++; };
    G.ids.forEach(function (id) {
      if (!G.node[id]) return;
      labelsOf(G, id).icons.forEach(function (q) {
        var w = F(q[0].getAttribute('width')), h = F(q[0].getAttribute('height')), r = function (v) { return Math.round(v * 100) / 100; };
        if (!(w > 0 && h > 0) || (Array.isArray(skip) ? skip.indexOf(q[0]) >= 0 : q[0] === skip)) return;
        if (q[1].kind === 'UnitOfInformation') add(cnt.uH, 'u' + r(h));
        else if (q[1].kind === 'StateVariable') { add(cnt.svH, 'h' + r(h)); if (Array.from(q[1].text || '').length <= 2) add(cnt.sv, 's' + r(w) + ',' + r(h)); }
      });
    });
    var top = function (m) { var best = null; Object.keys(m).forEach(function (key) { if (best === null || m[key] > m[best] || (m[key] === m[best] && first[key] < first[best])) best = key; }); return best; };
    var s = top(cnt.sv), h = top(cnt.svH), u = top(cnt.uH);
    return { sv: s ? s.slice(1).split(',').map(Number) : null, svH: h ? +h.slice(1) : null, uH: u ? +u.slice(1) : null };
  }
  function fileIconSize(G, text, kind, texts, M) {   // texts: the map's state variables' texts (svWidth), else read; M: mapIconSizes(G), else read
    text = text || ''; M = M || mapIconSizes(G);
    var r = function (v) { return Math.round(v * 100) / 100; };
    if (kind === 'UnitOfInformation') { var uh = M.uH || UNIT_H; return [r(Math.max(3, text.length) * 7 * uh / 15), uh]; }
    if (!texts) { texts = []; G.ids.forEach(function (id) { if (G.node[id]) labelsOf(G, id).icons.forEach(function (q) { if (q[1].kind === 'StateVariable') texts.push(q[1].text || ''); }); }); }
    var h = M.svH || SV_H, need = r(svWidth(texts, text) * h / 18);
    if (Array.from(text).length <= 2 && M.sv) return M.sv.slice();   // a circle's text (P, Ub, none): the map's circle as it is
    return [need, h];
  }
  //   iconProps(g, id, j, kind, o) -> g with node id's j-th state variable (kind UnitOfInformation: unit of information)
  //   given o: any of w, h (its size, its centre kept), fill, line (the outline's colour), width (the outline's), text (the
  //   text's colour), font (the text's size); a colour null for the default (fill white, outline and text black). o null:
  //   Back to default, its size the one a new icon of its text gets on the map (madeSize), the rest kept
  function iconProps(t, id, j, kind, o, opt, also) {   // also: [[id, j], ...] icons given Back to default with it (a clone's twins), not counted for its size
    kind = kind || 'StateVariable';
    var G = gml(t, opt), n = G.node[id], q = n && labelsOf(G, id).icons.filter(function (x) { return x[1].kind === kind; })[j];
    if (!q && n && kind === 'UnitOfInformation' && j === 0 && bareAct(G, id)) return actUnitProps(t, G, id, o, opt);
    if (!q || !q[1].el) return t;
    var cur = iconLookOf(q[1]), lk = Object.assign({}, cur), text = q[1].text || '', size = [F(q[0].getAttribute('width')), F(q[0].getAttribute('height'))];
    var au = kind === 'UnitOfInformation' && j === 0 && o === null ? actOf(G, id) : null, ab = au != null && !pdIn(G) ? afUnitBox(n.box, au, text) : null;   // an activity's unit with text: placed and sized by afUnitBox
    if (o === null) size = ab ? [ab[2], ab[3]] : madeSize(t, G, text, kind, opt, [q[0]].concat((also || []).map(function (a) { var x = G.node[a[0]] && labelsOf(G, a[0]).icons.filter(function (y) { return y[1].kind === kind; })[a[1]]; return x ? x[0] : null; }).filter(Boolean)));
    else {
      o = o || {};
      if (F(o.w) > 0) size[0] = F(o.w);
      if (F(o.h) > 0) size[1] = F(o.h);
      [['fill', '#FFFFFF'], ['line', '#000000'], ['text', '#000000']].forEach(function (k) { if (k[0] in o && (o[k[0]] === null || /^#[0-9A-Fa-f]{6}([0-9A-Fa-f]{2})?$/.test(o[k[0]] || ''))) lk[k[0]] = hexUp(o[k[0]], k[1]); });
      if (F(o.width) > 0) lk.width = F(o.width);
      if (F(o.font) > 0) lk.font = F(o.font);
    }
    var same = sameLook(lk, cur);
    if (same && Math.abs(size[0] - q[1].size[0]) < 1e-6 && Math.abs(size[1] - q[1].size[1]) < 1e-6 && Math.abs(size[0] - F(q[0].getAttribute('width'))) < 1e-6 && Math.abs(size[1] - F(q[0].getAttribute('height'))) < 1e-6) return t;
    var look = same ? q[1].look : '<y:Fill color="' + lk.fill + '" transparent="false"/>\n            <y:BorderStyle color="' + lk.line + '" type="line" width="' + repr(lk.width) + '"/>';
    var r = svIcon(t, text, opt, lk.font, kind, look, size, lk.text === '#000000' ? null : lk.text, true); t = r[1];
    var G2 = gml(t, opt), l = labelsOf(G2, id).icons.filter(function (x) { return x[1].kind === kind; })[j][0], b = G2.node[id].box, T = new Tags(t, G2.doc);
    var p = l.getElementsByTagNameNS(YNS, 'SmartNodeLabelModelParameter')[0], rx = F(p.getAttribute('nodeRatioX')), ry = F(p.getAttribute('nodeRatioY'));
    T.set(l, 'iconData', r[0]); T.set(l, 'width', repr(size[0])); T.set(l, 'height', repr(size[1]));
    T.set(l, 'x', repr((0.5 + rx) * b[2] - size[0] / 2)); T.set(l, 'y', repr((0.5 + ry) * b[3] - size[1] / 2));
    return T.text();
  }
  //   iconPropsOf(g, id, j, kind) -> { w, h, fill, line, width, text, font } of that icon as drawn (null: no such icon)
  function iconPropsOf(t, id, j, kind, opt) {
    var G = gml(t, opt), q = G.node[id] && labelsOf(G, id).icons.filter(function (x) { return x[1].kind === (kind || 'StateVariable'); })[j];
    if (!q && G.node[id] && kind === 'UnitOfInformation' && j === 0 && bareAct(G, id)) return actUnitOf(G, id);
    if (!q || !q[1].el) return null;
    return Object.assign({ w: F(q[0].getAttribute('width')), h: F(q[0].getAttribute('height')) }, iconLookOf(q[1]));
  }
  // a map with what only Process Description has (a process, its arcs): its activities are a hybrid map's, their units
  // written as a PD node's (write, uChanged), never at afUnitBox
  function pdIn(G) {
    return G.ids.some(function (id) { return id.indexOf('|') < 0 && KPDONLY.test(classOfR(G.node[id].geo.parentNode) || ''); }) ||
      Object.keys(G.edge).some(function (id) { return KPDARC.test(headClass(headOf(G.edge[id])) || ''); });
  }
  // an activity's unit with no text (not an icon in the GraphML: its size in SBGN unit at, its look in SBGN unit look):
  // bareAct its entity ('' or null: none such), actUnitOf its { w, h, fill, line, width } as drawn (bare: no text to
  // style), actUnitProps the same given o as iconProps takes it (o null: Back to default, at afUnitBox in the activity's look)
  function bareAct(G, id) { var a = actOf(G, id); return a && !actText(G, id) ? a : null; }
  function actUnitOf(G, id) {
    var b = G.node[id].box, B = unitAtBox(G, id, b) || afUnitBox(b, actOf(G, id), ''), lk = unitLook(G, id) || {}, al = lookG(G, id);
    return { w: B[2], h: B[3], fill: lk.fill || '#FFFFFF', line: lk.line || al.line || '#000000', width: lk.width != null ? lk.width : al.width, text: '#000000', font: 10, bare: true };
  }
  function actUnitProps(t, G, id, o, opt) {
    if (o === null) return propEl(G, id, 'SBGN unit at') || propEl(G, id, 'SBGN unit look') ? setProps(t, id, { 'SBGN unit at': null, 'SBGN unit look': null }, opt) : t;
    o = o || {};
    var b = G.node[id].box, B = unitAtBox(G, id, b) || afUnitBox(b, actOf(G, id), ''), P = {}, al = lookG(G, id), lk = Object.assign({ fill: null, line: null, width: null }, unitLook(G, id) || {});
    if (F(o.w) > 0 || F(o.h) > 0) {   // its size, its centre kept
      var w = F(o.w) > 0 ? F(o.w) : B[2], h = F(o.h) > 0 ? F(o.h) : B[3];
      if (Math.abs(w - B[2]) > 1e-6 || Math.abs(h - B[3]) > 1e-6 || !unitAtBox(G, id, b)) P['SBGN unit at'] = atText([B[0] + B[2] / 2 - w / 2, B[1] + B[3] / 2 - h / 2, w, h], b);
    }
    if ('fill' in o && (o.fill === null || HEXC.test(o.fill || ''))) lk.fill = o.fill ? o.fill.toUpperCase() : null;
    if ('line' in o && (o.line === null || HEXC.test(o.line || ''))) lk.line = o.line && o.line.toUpperCase() !== (al.line || '#000000') ? o.line.toUpperCase() : null;   // the activity's own: the default
    if (F(o.width) > 0) lk.width = Math.abs(F(o.width) - al.width) > 1e-9 ? F(o.width) : null;
    var lt = lookText(lk), pl = propEl(G, id, 'SBGN unit look');
    if ((pl ? ownText(pl).trim() : null) !== lt) P['SBGN unit look'] = lt;
    return Object.keys(P).length ? setProps(t, id, P, opt) : t;
  }
  // ---------- Standard sizes (the map's right-click, empty space): the map at the protein scale, every kind at its row ----------
  //   standardSizes(t) -> { text, f }. First the scale: every place, size, bend point and circle times f, so that the
  //   map's macromolecules (the median height; else its biological activities', else its simple chemicals') are STD_H
  //   high (book/samples.md, Placement); f 1 where they already are or the map has none of the three, the rest still
  //   done. Then every kind at its row of the table (SIZE and the standard values), its centre kept: an entity, simple
  //   chemical, phenotype, submap and tag at SIZE's height, its width SIZE's grown to fit its name at NAME_FONT and the
  //   state variables and units along its top and bottom; a process, AND, OR and NOT gate and empty set at SIZE.
  //   Complexes and compartments only scaled (the editor repacks the complexes after it: Repack all complexes). State
  //   variables SV_H and units UNIT_H high, widths from their text (fileIconSize's rule; a state variable of up to two
  //   characters a circle SV_H across), at the same place relative to
  //   their glyph's box (a side's icons that would touch laid along it 2 apart); an activity's unit where the editor
  //   draws it (afUnitBox). A submap's terminals on the edge of its new box (the box wide or high enough for its terminals on
  //   opposite sides and its name between them), on their side, at their place along it scaled. A process's or gate's ports ANT from its side; a line's end at a resized box on the same side of
  //   it (edgeEnd), one at a moved port moved with it. Line and border widths in
  //   the styles: 2 where the commonest width times f is 1.5 or more, else 1; a width 2.5 times the commonest or more
  //   keeps its weight, times f, as a whole number. Fonts: a name NAME_FONT plain, a state variable's and a unit's text
  //   ICON_FONT, AND, OR and NOT's letters GATE_FONT plain, set in the styles naming only such glyphs; a glyph the
  //   styles still leave otherwise gets a style of its own kind at the end of the map's list; the rest (a compartment's
  //   name, a style naming several kinds) times f as whole numbers. A second run changes nothing
  var STD_ROW = /^(macromolecule|nucleic acid feature|unspecified entity|perturbing agent|biological activity|simple chemical|phenotype|submap|tag)$/;
  var STD_NAMED = /^(macromolecule|nucleic acid feature|unspecified entity|perturbing agent|biological activity|simple chemical|phenotype|submap|tag|complex|terminal)$/;
  function nameFits(txt) { return Math.ceil(Math.max.apply(null, String(txt || '').split('\n').map(function (x) { return nameWidth(x.trim(), NAME_FONT); })) + 2 * NAME_PAD * NAME_FONT); }
  // a submap's terminal's side (0 left, 1 right, 2 top, 3 bottom): the one its way points away from, else the side of box o
  // nearest it
  function tSide(c, b, o) {
    var k = { right: 0, left: 1, down: 2, up: 3 }[c.getAttribute('orientation') || ''];
    if (k != null) return k;
    var d = [b[0] - o[0], o[0] + o[2] - b[0] - b[2], b[1] - o[1], o[1] + o[3] - b[1] - b[3]].map(Math.abs);
    return d.indexOf(Math.min.apply(null, d));
  }
  function standardSizes(t, opt) {
    var S = sbgn(t, opt), all = S.doc.getElementsByTagName('*'), T = new Tags(t, S.doc), ns = S.doc.documentElement.namespaceURI;
    var cls = function (el) { return (el.getAttribute('class') || '').replace(/ multimer$/, ''); };
    var gl = Array.prototype.filter.call(all, function (el) { return el.localName === 'glyph' && el.namespaceURI === ns; });   // every map's (a file may hold several)
    var hs = function (k) { return gl.filter(function (el) { return cls(el) === k; }).map(function (el) { var b = kid(el, 'bbox'); return b ? F(b.getAttribute('h')) : 0; }).filter(function (h) { return h > 0; }).sort(function (a, b) { return a - b; }); };
    var H = [hs('macromolecule'), hs('biological activity'), hs('simple chemical')].filter(function (a) { return a.length; })[0];
    var med = H ? (H.length % 2 ? H[(H.length - 1) / 2] : (H[H.length / 2 - 1] + H[H.length / 2]) / 2) : STD_H, f = STD_H / med;
    if (Math.abs(f - 1) < 0.001) f = 1;   // already at the scale (its numbers rounded when written)
    var set = function (el, k, v) { if (el.getAttribute(k) !== v) T.set(el, k, v); };
    var sc = function (v) { return F(num(F(v) * f)); };   // a number times f, as written
    var B = function (el) { var b = kid(el, 'bbox'); return b ? ['x', 'y', 'w', 'h'].map(function (k) { return sc(b.getAttribute(k)); }) : null; };
    var own = new Map(), nb = new Map(), pts = new Map();   // own: a bbox's new numbers; nb: a resized glyph's [box scaled, its new box]; pts: a point's new place
    // every kind at its row, its centre kept
    gl.forEach(function (el) {
      var c = cls(el), sz = SIZE[c], b = B(el), w;
      if (!b || !sz || !(b[2] > 0 && b[3] > 0)) return;
      if (STD_ROW.test(c)) { var l = kid(el, 'label'); w = Math.max(sz[0], nameFits(l ? l.getAttribute('text') : '')); }
      else if (PROC.test(c) || GLT.test(c) || c === 'source and sink') w = sz[0];
      else return;
      nb.set(el, [b, [b[0] + b[2] / 2 - w / 2, b[1] + b[3] / 2 - sz[1] / 2, w, sz[1]]]);
    });
    // state variables and units of information: SV_H and UNIT_H high, at the same place relative to their glyph's box
    var M = { sv: [SV_H, SV_H], svH: SV_H, uH: UNIT_H }, svTexts = [];   // a text of up to two characters a circle
    var svTx = function (c) { var st = kid(c, 'state'); return st ? svText(st.getAttribute('value'), st.getAttribute('variable')) : ''; };
    gl.forEach(function (el) { if (el.getAttribute('class') === 'state variable') svTexts.push(svTx(el)); });
    gl.forEach(function (el) {
      var P = nb.get(el), pb = P ? P[0] : B(el);
      if (!pb || !(pb[2] > 0 && pb[3] > 0)) return;
      var u0 = cls(el) === 'biological activity' ? kids(el, 'glyph').filter(function (c) { return c.getAttribute('class') === 'unit of information'; })[0] : null, side = { t: [], b: [], o: [] }, act = null;
      kids(el, 'glyph').forEach(function (c) {
        var k = c.getAttribute('class'), b = B(c), sz;
        if (!b || !(b[2] > 0 && b[3] > 0)) return;
        if (c === u0) { act = c; return; }
        if (k === 'state variable') sz = fileIconSize(null, svTx(c), 'StateVariable', svTexts, M);
        else if (k === 'unit of information') sz = fileIconSize(null, unitText(c), 'UnitOfInformation', null, M);
        else return;
        var rx = (b[0] + b[2] / 2 - pb[0]) / pb[2], ry = (b[1] + b[3] / 2 - pb[1]) / pb[3];
        (ry < 0.25 ? side.t : ry > 0.75 ? side.b : side.o).push({ bb: kid(c, 'bbox'), w: sz[0], h: sz[1], rx: rx, ry: ry });
      });
      var need = function (L) { return L.reduce(function (s, q) { return s + q.w; }, 0) + 2 * (L.length + 1); };
      if (P && STD_ROW.test(cls(el))) {   // wide enough for the icons along its top and bottom (a submap: and high and wide enough for each terminal on its side)
        var tl = [0, 0, 0, 0], nm = kid(el, 'label'), nt = nm ? nm.getAttribute('text') || '' : '';   // the deepest terminal on each side (left, right, top, bottom)
        if (cls(el) === 'submap') kids(el, 'glyph').forEach(function (c) { var b = c.getAttribute('class') === 'terminal' && B(c), j; if (b && b[2] > 0 && b[3] > 0) { j = tSide(c, b, pb); tl[j] = Math.max(tl[j], Math.ceil(Math.max(b[2], b[3]))); } });
        var nh = Math.ceil((nt.split('\n').length * 1.2 + 2 * NAME_PAD) * NAME_FONT);   // the name's lines, as tall as nameFits is wide
        var wn = Math.max(Math.ceil(Math.max(need(side.t), need(side.b))), tl[0] || tl[1] ? tl[0] + tl[1] + nameFits(nt) : 0), hn = Math.max(P[1][3], tl[2] || tl[3] ? tl[2] + tl[3] + nh : 0), n0 = P[1];
        if (wn > n0[2] || hn > n0[3]) P[1] = [n0[0] + n0[2] / 2 - Math.max(wn, n0[2]) / 2, n0[1] + n0[3] / 2 - hn / 2, Math.max(wn, n0[2]), hn];
      }
      var pn = P ? P[1] : pb;
      if (act) { var z = afUnitBox(pn, fileUnit(el), unitText(act)); if (z) own.set(kid(act, 'bbox'), z); }
      [side.t, side.b, side.o].forEach(function (L, j) {
        L.forEach(function (q) { q.cx = pn[0] + q.rx * pn[2]; q.cy = pn[1] + q.ry * pn[3]; });
        L.sort(function (a, b) { return a.cx - b.cx; });
        if (j < 2 && L.some(function (q, i) { return i && L[i - 1].cx + L[i - 1].w / 2 + 2 > q.cx - q.w / 2; })) {   // they would touch: laid along the side, 2 apart, about its middle
          var x = pn[0] + pn[2] / 2 - (need(L) - 4) / 2;
          L.forEach(function (q) { q.cx = x + q.w / 2; x += q.w + 2; });
        }
        L.forEach(function (q) { own.set(q.bb, [q.cx - q.w / 2, q.cy - q.h / 2, q.w, q.h]); });
      });
    });
    nb.forEach(function (P, el) { own.set(kid(el, 'bbox'), P[1]); });
    // a resized submap's terminals on the edge of its new box, as the editor keeps them through a resize (termScaled, onSide):
    // its place along the side scaled with the box, on the side its way points away from (the nearest where the file
    // gives none), inside and touching it; tsh: each one's shift, the ends of its lines moved with it
    var tsh = {};
    nb.forEach(function (P, el) {
      if (cls(el) !== 'submap') return;
      var o = P[0], q = P[1];
      kids(el, 'glyph').forEach(function (c) {
        var b = c.getAttribute('class') === 'terminal' && B(c);
        if (!b || !(b[2] > 0 && b[3] > 0)) return;
        var rx = o[2] ? (b[0] + b[2] / 2 - o[0]) / o[2] : 0.5, ry = o[3] ? (b[1] + b[3] / 2 - o[1]) / o[3] : 0.5, s = [q[0] + rx * q[2] - b[2] / 2, q[1] + ry * q[3] - b[3] / 2, b[2], b[3]];
        var k = tSide(c, b, o), L = Math.max(b[2], b[3]), S = Math.min(b[2], b[3]), clamp = function (v, lo, hi) { return Math.max(lo, Math.min(v, Math.max(lo, hi))); };
        var nt = k < 2 ? [k ? q[0] + q[2] - L : q[0], clamp(s[1] + s[3] / 2 - S / 2, q[1], q[1] + q[3] - S), L, S] : [clamp(s[0] + s[2] / 2 - S / 2, q[0], q[0] + q[2] - S), k === 3 ? q[1] + q[3] - L : q[1], S, L];
        own.set(kid(c, 'bbox'), nt);
        if (c.getAttribute('id')) tsh[c.getAttribute('id')] = [nt[0] + nt[2] / 2 - b[0] - b[2] / 2, nt[1] + nt[3] / 2 - b[1] - b[3] / 2];
      });
    });
    // a resized process's or gate's ports ANT from its side; the lines' ends at a resized box or a moved port
    var moved = {}, glyphOf = {};
    nb.forEach(function (P, el) {
      var o = P[0], n = P[1], ocx = o[0] + o[2] / 2, ocy = o[1] + o[3] / 2, cx = n[0] + n[2] / 2, cy = n[1] + n[3] / 2;
      kids(el, 'port').forEach(function (p) {
        var x = sc(p.getAttribute('x')), y = sc(p.getAttribute('y')), dx = x - ocx, dy = y - ocy, xy;
        if (Math.abs(dx) < 1e-6 && Math.abs(dy) < 1e-6) xy = [cx, cy];
        else if (Math.abs(dx) >= Math.abs(dy)) xy = [cx + (dx > 0 ? 1 : -1) * (n[2] / 2 + ANT), cy + dy * n[3] / o[3]];
        else xy = [cx + dx * n[2] / o[2], cy + (dy > 0 ? 1 : -1) * (n[3] / 2 + ANT)];
        pts.set(p, xy);
        if (p.getAttribute('id')) moved[p.getAttribute('id')] = [[x, y], xy];
      });
    });
    gl.forEach(function (el) { if (el.getAttribute('id')) glyphOf[el.getAttribute('id')] = el; });
    Array.prototype.forEach.call(all, function (a) {
      if (a.localName !== 'arc' || a.namespaceURI !== ns) return;
      [['source', 'start'], ['target', 'end']].forEach(function (q) {
        var id = a.getAttribute(q[0]), e = kid(a, q[1]), P = id && glyphOf[id] && nb.get(glyphOf[id]);
        if (!e || !id) return;
        var x = sc(e.getAttribute('x')), y = sc(e.getAttribute('y'));
        if (moved[id] && Math.abs(moved[id][1][0] - moved[id][0][0]) + Math.abs(moved[id][1][1] - moved[id][0][1]) > 5e-4) { var m = moved[id]; pts.set(e, Math.abs(x - m[0][0]) < 1 && Math.abs(y - m[0][1]) < 1 ? m[1] : [x + m[1][0] - m[0][0], y + m[1][1] - m[0][1]]); }
        else if (P) pts.set(e, edgeEnd(x, y, P[0], P[1]));
        else if (tsh[id]) pts.set(e, [x + tsh[id][0], y + tsh[id][1]]);
      });
    });
    // every other place and size times f
    var times = function (el, ks) { ks.forEach(function (k) { var a = el.getAttribute(k); if (a == null || a === '' || /%/.test(a) || !isFinite(F(a))) return; set(el, k, num(F(a) * f)); }); };
    var DRW_SCALED = { circle: ['cx', 'cy', 'r'], background: ['x', 'y', 'w', 'h'] };
    Array.prototype.forEach.call(all, function (el) {
      var n = el.localName;
      if (n === 'bbox' && own.has(el) && own.get(el).some(function (v, j) { return Math.abs(v - sc(el.getAttribute('xywh'[j]))) > 5e-4; })) own.get(el).forEach(function (v, j) { set(el, 'xywh'[j], num(v)); });
      else if (n === 'bbox') times(el, ['x', 'y', 'w', 'h']);
      else if (pts.has(el) && pts.get(el).some(function (v, j) { return Math.abs(v - sc(el.getAttribute('xy'[j]))) > 5e-4; })) { set(el, 'x', num(pts.get(el)[0])); set(el, 'y', num(pts.get(el)[1])); }   // a place the step leaves (a second run) written as the scale alone writes it
      else if (/^(start|end|next|point|port)$/.test(n) && el.namespaceURI === ns) times(el, ['x', 'y']);
      else if (el.namespaceURI === DRW && DRW_SCALED[n]) times(el, DRW_SCALED[n]);
    });
    // the styles' widths (SBML Render's names, and the camel-case ones some tools write)
    var gs = Array.prototype.filter.call(all, function (el) { return el.localName === 'g' && el.parentNode && el.parentNode.localName === 'style'; });
    var WS = ['stroke-width', 'strokeWidth'], FS = ['font-size', 'fontSize'];   // a tool may write both names on one g: each set
    var first = function (g, ks) { for (var i = 0; i < ks.length; i++) if (anode(g, ks[i])) return F(av(g, ks[i])); return null; };
    var cnt = {}, main = null;
    gs.forEach(function (g) { var w = first(g, WS); if (w > 0) { cnt[w] = (cnt[w] || 0) + 1; if (main == null || cnt[w] > cnt[main]) main = w; } });
    var lw = main != null && main * f >= 1.5 ? 2 : 1;
    gs.forEach(function (g) { WS.forEach(function (k) { var a = anode(g, k), w = a && F(a.value); if (w > 0) set(g, a.name, String(w >= 2.5 * main ? Math.max(1, Math.round(w * f)) : lw)); }); });
    stdFonts(S, T, gs, gl, f);
    return { text: T.text(), f: f };
  }
  // Standard sizes' fonts: each glyph's kind ('n' a name, 'i' a state variable's or unit's text, 'g' AND, OR and NOT's
  // letters, 'k' kept: a compartment's name, a cardinality); a style naming glyphs of one of n, i, g only (and glyphs
  // with no text) set to that kind's size, plain for n and g; any other times f as a whole number. Then each glyph as
  // sbgnml_read takes it (the last style naming it with a size, a weight): one still otherwise is named by a style of
  // its kind it already has with no size (none of its glyphs given one elsewhere), else by a new style at the end of its
  // map's list (a render extension written where the map has none)
  // a line's end at box o, now box n (one centre): on a side of o, on that side of n, its place along the side kept
  // where the side still holds it (a straight line stays straight), else scaled with the side; elsewhere (inside, on a
  // round outline) scaled about the centre
  function edgeEnd(x, y, o, n) {
    if (o.every(function (v, j) { return Math.abs(v - n[j]) < 1e-4; })) return [x, y];   // the box as it was: the end too
    var dx = x - o[0] - o[2] / 2, dy = y - o[1] - o[3] / 2, cx = n[0] + n[2] / 2, cy = n[1] + n[3] / 2;
    var ev = Math.abs(Math.abs(dx) - o[2] / 2), eh = Math.abs(Math.abs(dy) - o[3] / 2), vt = ev < 0.5 && ev <= eh, hz = eh < 0.5 && eh < ev;   // on the nearer side only
    var along = function (d, side, ow, nw) { return side && Math.abs(d) <= nw / 2 ? d : d * nw / ow; };
    return [vt ? cx + (dx > 0 ? 1 : -1) * n[2] / 2 : cx + along(dx, hz, o[2], n[2]), hz ? cy + (dy > 0 ? 1 : -1) * n[3] / 2 : cy + along(dy, vt, o[3], n[3])];
  }
  function stdFonts(S, T, gs, gl, f) {
    var kind = {}, WANT = { n: NAME_FONT, i: ICON_FONT, g: GATE_FONT }, FS = ['font-size', 'fontSize'];
    gl.forEach(function (el) {
      var c = (el.getAttribute('class') || '').replace(/ multimer$/, ''), id = el.getAttribute('id'), l = kid(el, 'label'), tx = l && (l.getAttribute('text') || '').trim();
      if (!id) return;
      if (c === 'state variable' || c === 'unit of information') kind[id] = 'i';
      else if (GLT.test(c)) kind[id] = 'g';
      else if (STD_NAMED.test(c)) { if (tx) kind[id] = 'n'; }
      else if (tx) kind[id] = 'k';
    });
    var ids = function (g) { return (av(g.parentNode, 'idList') || '').split(/\s+/).filter(Boolean); };
    var one = function (g) { var ks = {}; ids(g).forEach(function (i) { if (kind[i]) ks[kind[i]] = 1; }); ks = Object.keys(ks); return ks.length === 1 && WANT[ks[0]] ? ks[0] : null; };
    var now = new Map();   // g -> { font, bold } as written after this step
    gs.forEach(function (g) {
      var k = one(g), o = {};
      FS.forEach(function (a) { var at = anode(g, a), v = at && F(at.value); if (!(v > 0)) return; var w = k ? WANT[k] : Math.max(1, Math.round(v * f)); T.set(g, at.name, String(w)); if (o.font == null) o.font = w; });
      var wt = anode(g, 'font-weight');
      if (wt) { o.bold = boldOf(wt.value); if (o.bold && (k === 'n' || k === 'g')) { T.set(g, wt.name, 'normal'); o.bold = false; } }
      now.set(g, o);
    });
    var eff = function () { var e = {}; gs.forEach(function (g) { var o = now.get(g); ids(g).forEach(function (i) { var x = e[i] || (e[i] = {}); if (o.font != null) x.font = o.font; if (o.bold != null) x.bold = o.bold; }); }); return e; };
    var E = eff();
    gs.forEach(function (g) {   // a style of one kind with no size, none of its glyphs sized elsewhere: given its kind's size there
      var k = one(g), o = now.get(g), L = ids(g).filter(function (i) { return kind[i]; });
      if (!k || o.font != null || !L.length || L.some(function (i) { return E[i] && E[i].font != null; })) return;
      var p = (anode(g.parentNode, 'idList').name.match(/^[^:]+:/) || [''])[0];
      T.set(g, p + 'font-size', String(WANT[k])); o.font = WANT[k];
    });
    E = eff();
    var off = {};   // map element -> { 'n0': [ids], 'n1': [ids needing plain], ... }
    gl.forEach(function (el) {
      var id = el.getAttribute('id'), k = kind[id], e = E[id] || {};
      if (!WANT[k] || (e.font === WANT[k] && !(k !== 'i' && e.bold))) return;
      var m = el; while (m && m.localName !== 'map') m = m.parentNode;
      if (!m) return;
      var key = k + (k !== 'i' && e.bold ? '1' : '0'), x = off.__m || (off.__m = []);
      var r = x.filter(function (q) { return q.m === m; })[0] || (x.push({ m: m, by: {} }), x[x.length - 1]);
      (r.by[key] || (r.by[key] = [])).push(id);
    });
    (off.__m || []).forEach(function (r) { stdStyles(S, T, r.m, r.by); });
  }
  function stdStyles(S, T, mapEl, by) {   // a style per kind at the end of the map's list of styles: { 'n1': ids, ... }
    var below = function (el, n) { return Array.prototype.filter.call(el.getElementsByTagName('*'), function (e) { return e.localName === n; }); };
    var info = below(mapEl, 'renderInformation').filter(function (r) { return !imgInfo(r); })[0], lsEl = info && below(info, 'listOfStyles')[0];
    var taken = {}; Array.prototype.forEach.call(S.doc.getElementsByTagName('*'), function (e) { var i = e.getAttribute && (av(e, 'id')); if (i) taken[i] = 1; });
    var fresh = function (b) { var i = b, n = 1; while (taken[i]) i = b + '_' + (++n); taken[i] = 1; return i; };
    var st0 = lsEl && kids(lsEl, 'style')[0], rp = lsEl && lsEl.prefix ? lsEl.prefix + ':' : '', ap = st0 && /:/.test((anode(st0, 'idList') || {}).name || '') ? rp : '';
    var bi = lsEl ? T.indent(lsEl) : T.indent(mapEl) + '      ', NAMES = { n: 'names', i: 'icons', g: 'gates' }, WANT = { n: NAME_FONT, i: ICON_FONT, g: GATE_FONT }, styles = '';
    Object.keys(by).sort().forEach(function (key) {
      var k = key.charAt(0);
      styles += '\n' + bi + '  <' + rp + 'style ' + ap + 'id="' + fresh('standard_' + NAMES[k]) + '" ' + ap + 'idList="' + by[key].map(esc).join(' ') + '">\n' + bi + '    <' + rp + 'g ' + ap + 'font-size="' + WANT[k] + '"' +
        (key.charAt(1) === '1' ? ' ' + ap + 'font-weight="normal"' : '') + '/>\n' + bi + '  </' + rp + 'style>';
    });
    var into = function (el, xml) {   // xml put at the end of el
      var s = T.at.get(el);
      if (s[2]) { T.ed.push([s[0], s[1], T.t.slice(s[0], s[1] - 2).replace(/\s+$/, '') + '>' + xml + '\n' + T.indent(el) + '</' + T.t.slice(s[0] + 1).match(/^[^\s/>]+/)[0] + '>']); return; }
      var e = T.t.lastIndexOf('</', T.end(el) - 1), ls = T.t.lastIndexOf('\n', e - 1);
      T.ed.push(/^\s*$/.test(T.t.slice(ls + 1, e)) ? [ls, ls, xml] : [e, e, xml + '\n' + T.indent(el)]);
    };
    if (lsEl) { into(lsEl, styles); return; }
    var i0 = T.indent(mapEl) + '  ', pre = mapEl.prefix ? mapEl.prefix + ':' : '';
    if (info) { into(info, '\n' + T.indent(info) + '  <' + (info.prefix ? info.prefix + ':' : '') + 'listOfStyles>' + styles + '\n' + T.indent(info) + '  </' + (info.prefix ? info.prefix + ':' : '') + 'listOfStyles>'); return; }
    var block = '\n' + i0 + '  <renderInformation xmlns="' + RENDER_NS + '" id="' + fresh('renderInformation') + '">\n' + i0 + '    <listOfStyles>' + styles + '\n' + i0 + '    </listOfStyles>\n' + i0 + '  </renderInformation>';
    var ext = kids(mapEl, 'extension')[0], imgs = ext && kids(ext).filter(imgInfo)[0];
    if (imgs) { var l0 = T.t.lastIndexOf('\n', T.at.get(imgs)[0] - 1); T.ed.push([l0, l0, block]); return; }
    if (ext) { into(ext, block); return; }
    var notes = kids(mapEl, 'notes')[0], at0 = notes ? T.end(notes) : T.at.get(mapEl)[1];
    T.ed.push([at0, at0, '\n' + i0 + '<' + pre + 'extension>' + block + '\n' + i0 + '</' + pre + 'extension>']);
  }
  //   actUnitBoxes(g) -> { id: [x, y, w, h, text, an icon] }: the box each activity's unit is drawn in, as yrender draws an
  //   activity (actUnit): one that is an icon (with text, or empty while typed) at its icon's centre, at its icon's size; one with none at
  //   SBGN unit at (its centre on the box, its size where given), else at afUnitBox; none for a protein's with no unit
  function actUnitBoxes(t, opt) {
    var G = gmlRead(t, opt), out = {};
    G.ids.forEach(function (id) {
      var u = actOf(G, id);
      if (u == null || !ACT_DRAWN.test(cfgOf(G.node[id].geo.parentNode))) return;   // drawn as an activity only in these shapes (yrender ACT_KINDS)
      var b = G.node[id].box, q = labelsOf(G, id).icons.filter(function (x) { return x[1].kind === 'UnitOfInformation'; })[0], txt = q ? q[1].text || '' : '';
      var B = afUnitBox(b, u, txt);
      if (!B) return;
      if (q) {   // drawn as its icon, where it is, even an empty one: its own size
        var l = q[0];
        if (q[1].size && q[1].size[0] > 0 && q[1].size[1] > 0) { B[2] = q[1].size[0]; B[3] = q[1].size[1]; }
        B[0] = b[0] + F(l.getAttribute('x')) + F(l.getAttribute('width')) / 2 - B[2] / 2;
        B[1] = b[1] + F(l.getAttribute('y')) + F(l.getAttribute('height')) / 2 - B[3] / 2;
      } else {
        var p = propEl(G, id, 'SBGN unit at'), a = p ? ownText(p).trim().split(/\s+/).map(Number) : [];
        if ((a.length === 2 || a.length === 4) && a.every(isFinite)) {
          if (a.length === 4 && a[2] > 0 && a[3] > 0) { B[2] = a[2] * b[2]; B[3] = a[3] * b[3]; }
          B[0] = b[0] + b[2] / 2 + a[0] * b[2] - B[2] / 2; B[1] = b[1] + b[3] / 2 + a[1] * b[3] - B[3] / 2;
        }
      }
      out[id] = B.concat([txt, !!q]);
    });
    return out;
  }
  var ACT_DRAWN = /^(Macromolecule|SimpleChemical|NucleicAcidFeature|UnspecifiedEntity|Complex|Phenotype)$/;
  // the writer's part: for one glyph's icons in the file's order ([id, its icon (write0's iconsOf), kind, the file's
  // element or null for a new one]), the look each is drawn with in the editor set into looks wherever the reader would
  // draw the file otherwise. The reader takes an icon's own style, else the glyph's icons' text size (the first icon
  // with one) and outline width (the first with one other than 1): an icon given its own look can change that for the
  // others, so they are checked again until none changes, each written whole (a size and a width always)
  function iconLooks(list, St, looks) {
    var gl = list.map(function (e) { return e[1][5] && e[1][5].el ? iconLookOf(e[1][5]) : null; });
    var own = list.map(function (e) {
      var o = {};
      if (e[3]) St.forEach(function (st) {
        if (!st.plain || st.ids.indexOf(e[0]) < 0) return;
        if (st.has.fill) o.fill = st.fill;
        if (st.has.line) o.line = st.line;
        if (st.has.width && st.width != null) o.width = st.width;
        if (st.has.font && st.font != null) o.font = st.font;
        if (st.has.text) o.text = st.text;
      });
      if (o.text && /^#[0-9A-F]{3}$/.test(o.text)) o.text = '#' + o.text.slice(1).replace(/./g, '$&$&');
      return o;
    });
    var set = {};
    for (var pass = 0; pass <= list.length; pass++) {
      var eff = function (k) { return set[k] ? gl[k] : own[k]; }, small = null, sw = null, changed = false;
      list.forEach(function (e, k) { var o = eff(k); if (small == null && o.font != null) small = o.font; if (sw == null && o.width != null && o.width !== 1) sw = o.width; });
      list.forEach(function (e, k) {
        if (set[k] || !gl[k]) return;
        var o = own[k], fill = o.fill ? flat(o.fill) : null;   // a gradient: its middle colour, as the reader fills an icon
        var rd = { fill: fill || '#FFFFFF', line: o.line || '#000000', text: o.text || '#000000', font: o.font != null ? o.font : small != null ? small : 10, width: o.width != null ? o.width : sw != null ? sw : 1 };
        if (!sameLook(rd, gl[k])) { set[k] = 1; changed = true; }
      });
      if (!changed) break;
    }
    Object.keys(set).forEach(function (k) {
      var a = gl[k];
      looks.set(list[k][0], { fill: a.fill, line: a.line === '#000000' ? null : a.line, width: a.width, font: a.font, text: a.text === '#000000' ? null : a.text, bold: false, cls: list[k][2], fresh: false, whole: true });
    });
  }
  // the map's render styles: [{ el, fill (as yEd writes it), font, ids }]
  // an attribute by its local name (libsbgn's Java writer gives the render ones a prefix: ns1:idList, ns1:fill, as
  // sbgnml.read takes them), and the name it has in the file
  function anode(el, k) { if (!el) return null; for (var i = 0; i < el.attributes.length; i++) { var a = el.attributes[i]; if ((a.localName || a.name) === k) return a; } return null; }
  function av(el, k) { var a = anode(el, k); return a ? a.value : null; }
  // the colour halfway between two (#RRGGBB or #RRGGBBAA), as sbgnml.read takes a gradient's: halves rounded to even
  function middle(a, b) {
    var ab = [a, b].map(function (c) { c = c.replace(/^#/, ''); return (c.length === 8 ? c : c + 'FF').toUpperCase(); }), m = '#';
    for (var j = 0; j < 8; j += 2) { var x = (parseInt(ab[0].slice(j, j + 2), 16) + parseInt(ab[1].slice(j, j + 2), 16)) / 2, n = x % 1 === 0.5 && Math.floor(x) % 2 === 0 ? Math.floor(x) : Math.round(x); m += (n < 16 ? '0' : '') + n.toString(16).toUpperCase(); }
    return /FF$/.test(m) ? m.slice(0, 7) : m;
  }
  function boldOf(w) { return (w || '').trim().toLowerCase() === 'bold'; }   // font-weight bold, as sbgnml_read draws it
  function styles(S) {
    var defs = {}, grads = {}, els = S.doc.getElementsByTagName('*');
    Array.prototype.forEach.call(els, function (e) { if (e.localName === 'colorDefinition') defs[av(e, 'id')] = av(e, 'value'); });
    var colour = function (c, fill) { if (grads[c]) return fill || grads[c].length < 2 ? grads[c][0] : grads[c][1]; var v = defs[c] || c; if (!v || !/^#[0-9A-Fa-f]{3,8}$/.test(v)) return null; v = v.toUpperCase();   // hex only: a file's text never reaches markup
      return v.length === 9 && /FF$/.test(v) ? v.slice(0, 7) : v; };
    // a gradient as sbgnml.read takes it: a linear one as a fill its first and last stop ('#C1>#C2', the GraphML's
    // color and color2), anything else (a radial one, a stroke) the colour halfway between first and last
    Array.prototype.forEach.call(els, function (e) {
      if (e.localName !== 'linearGradient' && e.localName !== 'radialGradient') return;
      var cs = kids(e, 'stop').map(function (st) { var c = av(st, 'stop-color'); return (defs[c] || c || '').slice(1); }).filter(function (c) { return /^[0-9A-Fa-f]{6}([0-9A-Fa-f]{2})?$/.test(c); });
      if (!cs.length) return;
      var a = cs[0], b = cs[cs.length - 1];
      grads[av(e, 'id')] = e.localName === 'linearGradient' && cs.length > 1 ? [[a, b].map(function (c) { return colour('#' + (c.length === 8 ? c : c + 'ff')); }).join('>'), middle(a, b)] : [middle(a, b)];
    });
    var out = Array.prototype.filter.call(S.doc.getElementsByTagName('*'), function (e) { return e.localName === 'style'; }).map(function (st) {
      var g = kids(st, 'g')[0], a = function (k) { return av(g, k) || null; }, il = anode(st, 'idList');
      return { el: st, g: g, fill: colour(a('fill'), true), raw: a('fill'), line: colour(a('stroke')), width: a('stroke-width') ? F(a('stroke-width')) : null, font: a('font-size') ? F(a('font-size')) : null,
               text: colour(a('font-color')), bold: boldOf(a('font-weight')),   // a name's colour and weight (Newt's Font Properties)
               has: { fill: !!a('fill'), line: !!a('stroke'), width: !!a('stroke-width'), font: !!a('font-size'), text: !!a('font-color'), bold: !!a('font-weight') },
               ids: ((il && il.value) || '').split(/\s+/).filter(Boolean), plain: !!il, idName: il ? il.name : 'idList', img: !!imgOf(st) };   // img: an image style (imagesOf), never a look's
    });
    out.defs = defs;
    out.grads = {};   // '#C1>#C2' -> the linear gradient's id
    Object.keys(grads).forEach(function (k) { if (grads[k].length > 1 && !out.grads[grads[k][0]]) out.grads[grads[k][0]] = k; });
    return out;
  }
  // ---------- images in place of a glyph's shape (SBML Render's Image in a style of the map's render information) ----------
  // A style whose group holds an <image href="..."> draws that image stretched over the glyph's box. Read from any render
  // information of the map; written into one of its own (id "images", styles only) last in the map's extension, so a
  // tool reading the first render information finds its own colours there. href as libSBML's Render writes it (no prefix)
  var IMG_INFO = 'images', RENDER_NS = 'http://www.sbml.org/sbml/level3/version1/render/version1';
  function imgOf(st) { var g = st && kids(st, 'g')[0], im = g && kids(g, 'image')[0]; return im ? av(im, 'href') || null : null; }
  function imgInfo(el) { return !!el && el.localName === 'renderInformation' && av(el, 'id') === IMG_INFO; }
  function imgInfoOf(st) { var ls = st.parentNode; return ls && imgInfo(ls.parentNode) ? ls.parentNode : null; }
  function words(v) { return (v || '').split(/\s+/).filter(Boolean); }
  // imagesOf(text) -> [{ id, href }]: each glyph drawn with an image, in the file's order: named in a style's idList,
  // else its class in a roleList, else in a typeList (Render's order); a later style over an earlier one. First, a
  // background image under the whole map, which SBGN-ML has no element for: { id: '#background', href, box: [x, y, w,
  // h] } from the map's drawing extension, <drawing xmlns=DRW><background href="glyphs/x.png" x y w h/></drawing>
  function imagesOf(t, opt) {
    if (!/<(?:[\w.-]+:)?(?:image|background)[\s/>]/.test(t)) return [];
    var S = sbgn(t, opt), d = drawingOf(S.doc), bg = d && kids(d, 'background').filter(function (b) { return b.namespaceURI === DRW; })[0], out = [];
    if (bg) {
      var box = ['x', 'y', 'w', 'h'].map(function (k) { return parseFloat(bg.getAttribute(k)); });
      if (bg.getAttribute('href') && box.every(isFinite) && box[2] > 0 && box[3] > 0) out.push({ id: '#background', href: bg.getAttribute('href'), box: box });
    }
    var by = { id: {}, role: {}, type: {} }, key = function (c) { return String(c).toLowerCase().replace(/[_\s]+/g, ' ').trim(); };
    Array.prototype.forEach.call(S.doc.getElementsByTagName('*'), function (st) {
      var h = st.localName === 'style' ? imgOf(st) : null;
      if (!h) return;
      words(av(st, 'idList')).forEach(function (i) { by.id[i] = h; });
      words(av(st, 'roleList')).forEach(function (c) { by.role[key(c)] = h; });
      words(av(st, 'typeList')).forEach(function (c) { by.type[key(c)] = h; });
    });
    Object.keys(S.glyph).forEach(function (id) {
      var el = S.glyph[id].el, c = key(el.getAttribute('class') || ''), h = by.id[id] || by.role[c] || by.type[c], at = h ? iconPlace(el) : null;
      if (h) out.push(at ? { id: at[0] + '#' + at[1] + at[2], href: h, unit: id, of: at[0] } : { id: id, href: h });
    });
    return out;
  }
  // a state variable's or unit of information's place on its glyph: [glyph id, 's' or 'u', j], j its place among the
  // glyph's children of its class, the order the editor's icons are written in (an activity's one unit 0); null for any other glyph
  function iconPlace(el) {
    var cls = el.getAttribute('class'), k = cls === 'state variable' ? 's' : cls === 'unit of information' ? 'u' : null, p = el.parentNode;
    if (!k || !p || p.localName !== 'glyph' || !p.getAttribute('id')) return null;
    return [p.getAttribute('id'), k, kids(p, 'glyph').filter(function (c) { return c.getAttribute('class') === cls; }).indexOf(el)];
  }
  // iconId(text, id, kind, j) -> the file's id of glyph id's j-th state variable (kind 'UnitOfInformation': unit of
  // information), null where it has none or none with an id
  function iconId(t, id, kind, j, opt) {
    var S = sbgn(t, opt), g = S.glyph[id], cls = kind === 'UnitOfInformation' ? 'unit of information' : 'state variable';
    var c = g ? kids(g.el, 'glyph').filter(function (x) { return x.getAttribute('class') === cls; })[j] : null;
    return c && c.getAttribute('id') && S.glyph[c.getAttribute('id')] ? c.getAttribute('id') : null;
  }
  // setImage(text, ids, href) -> the text with those glyphs drawn with the image href (null: none): each taken out of
  // every image style naming it by id (a style left naming none goes; the images' render information too, and an
  // extension it leaves empty), then into the images' style of that href, made where missing
  function setImage(t, ids, href, opt) {
    var S = sbgn(t, opt), want = {}, T = new Tags(t, S.doc), cut = [], left = new Map(), has = {};
    (ids || []).forEach(function (i) { if (S.glyph[i]) want[i] = 1; });
    if (!Object.keys(want).length) return t;
    Array.prototype.forEach.call(S.doc.getElementsByTagName('*'), function (st) { var h = st.localName === 'style' && imgInfoOf(st) ? imgOf(st) : null; if (h) words(av(st, 'idList')).forEach(function (i) { has[i] = h; }); });
    if (href && Object.keys(want).every(function (i) { return has[i] === href; })) return t;   // already so: nothing rewritten
    Array.prototype.forEach.call(S.doc.getElementsByTagName('*'), function (st) {
      if (st.localName !== 'style' || !imgOf(st)) return;
      var il = anode(st, 'idList'), ri = imgInfoOf(st);
      if (ri && !left.has(ri)) left.set(ri, kids(kids(ri, 'listOfStyles')[0] || ri, 'style').length);
      if (!il) return;
      var l = words(il.value), keep = l.filter(function (i) { return !want[i]; });
      if (keep.length === l.length) return;
      if (keep.length) { T.set(st, il.name, keep.join(' ')); return; }
      if (ri) left.set(ri, left.get(ri) - 1);
      cut.push(st);
    });
    cutStyles(T, cut, left);
    t = T.text();
    return href ? imageInto(t, Object.keys(want), href, opt) : t;
  }
  // styles cut; left: each images' render information with the number of its styles still standing. One left with
  // none is taken out whole (its extension too when nothing else is in it), so the file keeps no empty leftover
  function cutStyles(T, cut, left) {
    var gone = [];
    left.forEach(function (n, ri) {
      if (n || kids(ri).some(function (c) { return c.localName !== 'listOfStyles'; })) return;
      var x = ri.parentNode;
      gone.push(x && x.localName === 'extension' && kids(x).length === 1 ? x : ri);
    });
    cut.forEach(function (st) { var ri = imgInfoOf(st); if (!ri || gone.every(function (g) { return g !== ri && g !== ri.parentNode; })) T.cut(st); });
    gone.forEach(function (g) { T.cut(g); });
  }
  function imageInto(t, ids, href, opt) {   // ids into the images' style of href (setImage took them out of every other)
    var S = sbgn(t, opt), T = new Tags(t, S.doc), all = Array.prototype.slice.call(S.doc.getElementsByTagName('*')), used = {}, ri = null, own = null;
    all.forEach(function (e) { if (av(e, 'id')) used[av(e, 'id')] = 1; if (!ri && imgInfo(e)) ri = e; });
    if (ri) all.forEach(function (st) { if (!own && st.localName === 'style' && imgInfoOf(st) === ri && imgOf(st) === href && anode(st, 'idList')) own = st; });
    if (own) { var il = anode(own, 'idList'); T.set(own, il.name, words(il.value).concat(ids).join(' ')); return T.text(); }
    var k = 1; while (used['image_' + k]) k++;
    var put = function (el, xml) {   // xml at the end of el's content
      var s = T.at.get(el), name = t.slice(s[0] + 1).match(/^[^\s/>]+/)[0];
      if (s[2]) { T.ed.push([s[0], s[1], t.slice(s[0], s[1] - 2).replace(/\s+$/, '') + '>' + xml + '\n' + T.indent(el) + '</' + name + '>']); return; }
      var e = t.lastIndexOf('</', T.end(el) - 1), ls = t.lastIndexOf('\n', e - 1);
      T.ed.push(/^\s*$/.test(t.slice(ls + 1, e)) ? [ls, ls, xml] : [e, e, xml + '\n' + T.indent(el)]);
    };
    var rp = '', ap = '';   // a render information with a prefix (libsbgn's Java writer: ns1:style, ns1:idList): its new elements and attributes with it
    var style = function (bi) {
      var A = function (n, v) { return ap + n + '="' + v + '"'; };
      return '\n' + bi + '<' + rp + 'style ' + A('id', 'image_' + k) + ' ' + A('idList', ids.map(esc).join(' ')) + '>\n' + bi + '  <' + rp + 'g>\n' + bi + '    <' + rp + 'image ' + A('x', '0') + ' ' + A('y', '0') + ' ' + A('width', '100%') + ' ' + A('height', '100%') + ' ' + A('href', esc(href)) + '/>\n' + bi + '  </' + rp + 'g>\n' + bi + '</' + rp + 'style>';
    };
    if (ri) {
      var ls = kids(ri, 'listOfStyles')[0];
      rp = ri.prefix ? ri.prefix + ':' : ''; ap = rp && anode(ri, 'id') && /:/.test(anode(ri, 'id').name) ? rp : '';
      if (ls) put(ls, style(T.indent(ls) + '  ')); else put(ri, '\n' + T.indent(ri) + '  <' + rp + 'listOfStyles>' + style(T.indent(ri) + '    ') + '\n' + T.indent(ri) + '  </' + rp + 'listOfStyles>');
      return T.text();
    }
    var mapEl = kids(S.doc.documentElement, 'map')[0], pre = mapEl.prefix ? mapEl.prefix + ':' : '', ext = kids(mapEl, 'extension')[0];
    var i0 = ext ? T.indent(ext) : T.indent(mapEl) + '  ';
    var info = '\n' + i0 + '  <renderInformation xmlns="' + RENDER_NS + '" id="' + IMG_INFO + '">\n' + i0 + '    <listOfStyles>' + style(i0 + '      ') + '\n' + i0 + '    </listOfStyles>\n' + i0 + '  </renderInformation>';
    if (ext) { put(ext, info); return T.text(); }
    if (T.at.get(mapEl)[2]) throw new Error('the map has no glyph');
    var notes = kids(mapEl, 'notes')[0], at0 = notes ? T.end(notes) : T.at.get(mapEl)[1];   // after its notes (libSBGN's order)
    T.ed.push([at0, at0, '\n' + i0 + '<' + pre + 'extension>' + info + '\n' + i0 + '</' + pre + 'extension>']);
    return T.text();
  }
  // a new glyph's fill where the map has no glyph of its kind (never left transparent; one with glyphs of its kind none
  // of which is filled gets none, drawn white as they are): the viewer's Default colour scheme, an activity's by its
  // unit's kind; a submap white as the other entities; processes and gates none. The master of these colours for the editor; the viewer keeps its own
  // copy as SCHEMES.default in _includes/atlas-app.html (compartment, complex, protein, metabolite, ..., white), kept the same
  var FILL = { macromolecule: '#C8D8EB', 'simple chemical': '#DBEBDB', compartment: '#F7F6F3', complex: '#FFFFFF', 'nucleic acid feature': '#FFFFFF',
               'unspecified entity': '#FFFFFF', 'perturbing agent': '#FFFFFF', phenotype: '#FFFFFF', submap: '#FFFFFF', tag: '#FFFFFF' };   // a tag white as the submap it serves
  function fillFor(cls, unit) { return FILL[cls === 'biological activity' ? actCls(unit) : (cls || '').replace(/ multimer$/, '')] || null; }
  function scaleOf(S) {   // the map's scale from its proteins, as style.scale_of (a protein's activity is a protein to the converter, sbgnml.ACTIVITY)
    var hs = [];
    Object.keys(S.glyph).forEach(function (id) {
      var c = S.glyph[id].el.getAttribute('class');
      if (c === 'macromolecule' || (c === 'biological activity' && actCls(fileUnit(S.glyph[id].el)) === 'macromolecule')) hs.push(S.glyph[id].box[3]);
    });
    hs.sort(function (a, b) { return a - b; });
    var m = hs.length ? (hs.length % 2 ? hs[(hs.length - 1) / 2] : (hs[hs.length / 2 - 1] + hs[hs.length / 2]) / 2) : 40, s = m / 40;
    return s > 1.2 || s < 1 / 1.2 ? s : 1;
  }
  function defaults(t, opt, cls, unit) {   // unit: an activity's, for its fill
    cls = cls || 'macromolecule';
    var S = sbgn(t, opt), best = null, n = 0, same = {};
    Object.keys(S.glyph).forEach(function (id) {
      var c = S.glyph[id].el.getAttribute('class');
      // the same kind: a multimer counts as its kind, an activity only as one of the same unit kind (so a metabolite
      // activity does not take the protein activities' fill)
      if ((c || '').replace(/ multimer$/, '') === cls && (c !== 'biological activity' || unit === undefined || actCls(fileUnit(S.glyph[id].el)) === actCls(unit))) same[id] = 1;
    });
    // the size most glyphs of that kind have on the map (the three process kinds counted as one, drawn alike), when two
    // share it or the kind has one glyph; else the size below at the map's scale. Compartments, complexes and submaps are
    // sized to what they hold, so theirs stay the size below
    var PROC = /^(omitted |uncertain )?process$/, cnt = {}, all = 0, top = null;
    if (!/^(compartment|complex|submap)$/.test(cls)) Object.keys(S.glyph).forEach(function (id) {
      var c = (S.glyph[id].el.getAttribute('class') || '').replace(/ multimer$/, ''), b = S.glyph[id].box, k = b[2] + ',' + b[3];
      if (cls === 'simple chemical' && Math.abs(b[2] - b[3]) > 0.5) return;   // a new metabolite a circle, made wider only by a resize: only the map's circles give their size
      if (PROC.test(cls) ? PROC.test(c) : same[id]) { all++; cnt[k] = (cnt[k] || 0) + 1; if (!top || cnt[k] > cnt[top]) top = k; }
    });
    var own = top && (cnt[top] > 1 || all === 1) ? top.split(',').map(Number) : null;
    var s = scaleOf(S);
    var filled = false;   // a glyph of that kind with a fill: a map whose glyphs of that kind have none (CaMKII) gets none
    styles(S).forEach(function (st) { var k = st.ids.filter(function (i) { return same[i]; }).length; if (st.fill && k) filled = true; if (st.fill && st.plain && k > n) { n = k; best = st; } });
    var sz = SIZE[cls] || SIZE.macromolecule, fallback = !best && (filled || !Object.keys(same).length);   // the Default colours only on a map with no glyph of that kind (a New map)
    // w0, h0: the size below, whatever the map has (the palette's Style: Default)
    return { w: own ? own[0] : sz[0] * s, h: own ? own[1] : sz[1] * s, w0: sz[0] * s, h0: sz[1] * s, font: best && best.font || Math.round(14 * s + 0.01), fill: best ? best.fill : fallback ? fillFor(cls, unit) : null, fallback: fallback,   // fallback: the fill is the Default colours' (create.js: dropped under No colours)
             line: best && best.line !== '#000000' ? best.line : null, width: cls === 'compartment' ? 2 : best && best.width || 1 };   // a new compartment's border 2 whatever the map's
  }
  // ---------- the look of a glyph (Properties as yEd's, with Newt's fields): its fill, border colour and
  // width (size: resize(); multimer: multimer()). In the GraphML as graphml.write writes them; in the SBGN-ML file in the
  // render extension, read as sbgnml.read reads it (each attribute from the last style naming the glyph that gives it; a
  // black border and a width of 1 are the defaults, a compartment's 2). LOOKS: every glyph Properties restyles
  var LOOKS = /^(macromolecule|simple chemical|nucleic acid feature|complex)( multimer)?$|^(biological activity|unspecified entity|perturbing agent|perturbation|phenotype|submap|source and sink|compartment|process|omitted process|uncertain process|association|dissociation|and|or|not|equivalence|delay|tag|terminal)$/;
  function lookG(G, id) { return lookOf(G.node[id].geo.parentNode); }
  function lookOf(r) {   // a node's realizer: its fill, border colour (null: black) and width, drawn as a multimer, its name's font size (null: no name label), colour (null: black) and bold
    var fl = kid(r, 'Fill'), bs = kid(r, 'BorderStyle'), line = ((bs && bs.getAttribute('color')) || '#000000').toUpperCase();
    var lab = kids(r, 'NodeLabel').filter(function (l) { return !l.getAttribute('iconData'); })[0];
    var tc = lab ? (lab.getAttribute('textColor') || '#000000').toUpperCase().slice(0, 7) : '#000000';
    return { font: lab ? F(lab.getAttribute('fontSize')) || 12 : null, text: tc === '#000000' ? null : tc, bold: !!lab && /bold/i.test(lab.getAttribute('fontStyle') || ''), fill: fl && fl.getAttribute('hasColor') !== 'false' && fl.getAttribute('color') ? fl.getAttribute('color').toUpperCase() + (fl.getAttribute('color2') ? '>' + fl.getAttribute('color2').toUpperCase() : '') : null,
             line: line === '#000000' ? null : line, width: bs && bs.getAttribute('width') ? F(bs.getAttribute('width')) : 1,
             multimer: kids(kid(r, 'StyleProperties') || r, 'Property').some(function (q) { return q.getAttribute('name') === 'com.yworks.sbgn.style.mcount' && q.getAttribute('value') !== '1'; }) };
  }
  function fileLook(St, id, cls) {   // cls: the glyph's, for the converter's default border (a compartment's 2, else 1)
    var o = { fill: null, line: null, width: cls === 'compartment' ? 2 : 1, font: null, text: null, bold: false };
    St.forEach(function (st) {
      if (!st.plain || st.ids.indexOf(id) < 0) return;
      if (st.has.fill) o.fill = st.fill;
      if (st.has.line) o.line = st.line;
      if (st.has.width) o.width = st.width || o.width;
      if (st.has.font) o.font = st.font;
      if (st.has.text) o.text = st.text;
      if (st.has.bold) o.bold = st.bold;
    });
    if (o.line === '#000000') o.line = null;
    if (o.text && /^#[0-9A-F]{3}$/.test(o.text)) o.text = '#' + o.text.slice(1).replace(/./g, '$&$&');   // as sbgnml_read's textColour: #RGB written out, black none
    if (o.text) o.text = o.text.slice(0, 7) === '#000000' ? null : o.text.slice(0, 7);
    return o;
  }
  // the node's look in the GraphML set to o (fill, line, width: those given)
  // a GraphML fill as graphml.write writes it: color first, a gradient's color2 last, or hasColor last for none
  function fillXml(f, tr) {
    var c = (f || '').split('>');
    return f ? '<y:Fill color="' + c[0] + '" transparent="' + tr + '"' + (c[1] ? ' color2="' + c[1] + '"' : '') + '/>' : '<y:Fill transparent="' + tr + '" hasColor="false"/>';
  }
  function setLook(T, G, id, o, keep) {   // keep: setFont's; returns the name's new width where its font changed
    var n = G.node[id], r = n.geo.parentNode, fl = kid(r, 'Fill'), bs = kid(r, 'BorderStyle'), now = lookG(G, id);
    if ('fill' in o && o.fill !== now.fill && fl) {   // as graphml.write writes it: color first, or hasColor last
      var fs0 = T.at.get(fl), tr = fl.getAttribute('transparent') || 'false';
      T.ed.push([fs0[0], fs0[1], fillXml(o.fill, tr)]);
    }
    if ('line' in o && o.line !== now.line && bs) T.set(bs, 'color', o.line || '#000000');
    if ('width' in o && o.width !== now.width && bs) T.set(bs, 'width', repr(o.width));
    if (('text' in o && (o.text || null) !== now.text) || ('bold' in o && !!o.bold !== now.bold)) setText(G, id, T, 'text' in o ? o.text || null : now.text, 'bold' in o ? !!o.bold : now.bold);
    if (o.font != null && now.font != null && o.font !== now.font) return setFont(T, G, id, o.font, keep);
  }
  // the name's colour and bold in the GraphML (yEd's textColor and fontStyle; italic kept: bolditalic), on each of a
  // group's realizers as setFont
  function setText(G, id, T, c, b) {
    var L = labelsOf(G, id).main;
    if (!L) return;
    var one = function (l) {
      var st = (l.getAttribute('fontStyle') || 'plain').toLowerCase(), it = /italic/.test(st), want = b ? (it ? 'bolditalic' : 'bold') : (it ? 'italic' : 'plain');
      if (st !== want) T.set(l, 'fontStyle', want);
      if ((l.getAttribute('textColor') || '#000000').toUpperCase() !== (c || '#000000')) T.set(l, 'textColor', c || '#000000');
    };
    one(L);
    var rs = L.parentNode.parentNode;
    if (rs && rs.localName === 'Realizers') kids(rs).forEach(function (r) { var l2 = r !== L.parentNode && kid(r, 'NodeLabel'); if (l2) one(l2); });
  }
  // the name's font size in the GraphML, its label box measured again for it (as label() and graphml.write's _label);
  // a group's other realizers (folded in yEd) the same size
  // keep: graphml()'s box of the node (the DOM still has the old one): a compartment's name left where it is (graphml()
  // places it from the file, with the width returned); returns
  // the label's new width, else null
  function setFont(T, G, id, fs, keep) {
    var n = G.node[id], L = labelsOf(G, id).main;
    if (!L) return null;
    var w = (keep || n.box)[2], h = (keep || n.box)[3], b = labelBox(ownText(L), w, h, fs / 14), inner = L.getAttribute('modelName') === 'internal', z = repr(fs).replace(/\.0$/, '');
    var at = [['width', b[0]], ['height', b[1]]];
    if (!inner) at.push(['x', b[2]], ['y', b[3]]);
    else if (cfgOf(L.parentNode) === 'Complex') at.push(['x', (w - b[0]) / 2], ['y', L.getAttribute('modelPosition') === 'b' ? h - b[1] : (h - b[1]) / 2]);   // as graphml.write: centred, on the bottom edge with members
    else if (!keep && Math.abs(F(L.getAttribute('x')) + F(L.getAttribute('width')) / 2 - w / 2) < 0.5) at.push(['x', (w - b[0]) / 2]);   // a compartment's centred name stays centred
    T.set(L, 'fontSize', z);
    at.forEach(function (q) { T.set(L, q[0], repr(q[1])); });
    var rs = L.parentNode.parentNode;
    if (rs && rs.localName === 'Realizers') kids(rs).forEach(function (r) { var l2 = r !== L.parentNode && kid(r, 'NodeLabel'); if (l2) T.set(l2, 'fontSize', z); });
    return b[0];
  }
  //   lookOf(realizer) -> { fill, line, width, multimer, font } of a node of the editor's GraphML (its parsed realizer)
  //   restyle(g, id, o) -> g with the node's look set to o (any of fill, line, width, font: its name's size, text: its
  //   colour, null for black, bold)
  function restyle(t, id, o, opt) {
    var G = gml(t, opt);
    if (!G.node[id]) return t;
    var T = new Tags(t, G.doc);
    setLook(T, G, id, o);
    return T.text();
  }
  //   restyleAll(g, { id: o }, opt, lines) -> g with each node's look set and, with lines (edge id -> #rrggbb or null for
  //   black, or a function of the edge id), each edge's colour; one parse for them all (a whole map recoloured)
  function restyleAll(t, M, opt, lines) {
    var G = gml(t, opt), T = new Tags(t, G.doc);
    Object.keys(M).forEach(function (id) { if (G.node[id]) setLook(T, G, id, M[id]); });
    if (lines) Object.keys(G.edge).forEach(function (id) { var c = typeof lines === 'function' ? lines(id) : lines[id]; if (c !== undefined) setLine(T, G.edge[id].el, c); });
    return T.text();
  }
  // a line's colour (Properties): in the GraphML its y:LineStyle color, as graphml.write draws Arc.line; in the SBGN-ML
  // file a style naming the arc, its stroke the colour (sbgnml.read's Arc.line). null: black, the default
  function lineOf(e) {   // an edge of the editor's GraphML (its parsed element)
    var ls = e.getElementsByTagNameNS(YNS, 'LineStyle')[0], c = ((ls && ls.getAttribute('color')) || '#000000').toUpperCase().replace(/^(#[0-9A-F]{6})FF$/, '$1');
    return c === '#000000' ? null : c;
  }
  function setLine(T, e, c) { var ls = e.getElementsByTagNameNS(YNS, 'LineStyle')[0]; if (ls && lineOf(e) !== c) T.set(ls, 'color', c || '#000000'); }
  // a line's width (Properties): its y:LineStyle width, as graphml.write draws Arc.weight; in the SBGN-ML file the
  // stroke-width of a style naming the arc (sbgnml.read's Arc.weight). 1 the default
  function widthOf(e) { var ls = e.getElementsByTagNameNS(YNS, 'LineStyle')[0]; return (ls && F(ls.getAttribute('width'))) || 1; }
  function setWidth(T, e, w) { var ls = e.getElementsByTagNameNS(YNS, 'LineStyle')[0]; if (ls && widthOf(e) !== w) T.set(ls, 'width', repr(w)); }
  //   colours(g) -> { node: { id: { fill, line } }, edge: { id: c } }: every node's fill and border colour and every edge's
  //   colour as they are (lookOf, lineOf; null: none, black), in one parse; restyleAll puts them back
  function colours(t, opt) {
    var G = gml(t, opt), o = { node: {}, edge: {} };
    G.ids.forEach(function (id) { var L = lookG(G, id); o.node[id] = { fill: L.fill, line: L.line }; });
    Object.keys(G.edge).forEach(function (id) { o.edge[id] = lineOf(G.edge[id].el); });
    return o;
  }
  //   recolour(g, id, c) -> g with the edge's colour set to c (#RRGGBB, null for black)
  function recolour(t, id, c, opt) {   // id: one line, or a list of them, one parse
    var G = gml(t, opt), T = null;
    (Array.isArray(id) ? id : [id]).forEach(function (k) { var e = G.edge[k]; if (e) setLine(T = T || new Tags(t, G.doc), e.el, c); });
    return T ? T.text() : t;
  }
  //   rewidth(g, id, w) -> g with the edge's width set to w (1 the default)
  function rewidth(t, id, w, opt) {   // id: one edge, or a list of them (Apply to all lines), one parse
    var G = gml(t, opt), ids = Array.isArray(id) ? id : [id], T = null;
    ids.forEach(function (k) { var e = G.edge[k]; if (e) setWidth(T = T || new Tags(t, G.doc), e.el, w); });
    return T ? T.text() : t;
  }
  //   edgeIds(g) -> every edge's id, in one parse
  function edgeIds(t, opt) { return Object.keys(gml(t, opt).edge); }
  // a line's bends drawn rounded or sharp (Properties' Bends, a line's right-click): in the GraphML its y:BendStyle
  // smoothed, as yrender draws it, on a y:PolyLineEdge only (yEd's other edges have no bend style); in the SBGN-ML file the arc's extension
  // <drawing xmlns=DRAWING rounded="true"/>, as the converter reads and writes Arc.rounded. Sharp, the default, writes none
  var DRAWING = 'https://viewer-source.github.io/ns/drawing';
  function bendable(e) { return e.getElementsByTagNameNS(YNS, 'PolyLineEdge').length > 0 || e.getElementsByTagNameNS(YNS, 'QuadCurveEdge').length > 0; }
  function roundedOf(e) {   // an edge of the editor's GraphML, read as the converter reads it
    var b = e.getElementsByTagNameNS(YNS, 'BendStyle')[0];
    return !!b && b.getAttribute('smoothed') === 'true';
  }
  function setRounded(T, e, on) {
    if (roundedOf(e) === on || !bendable(e)) return;
    var b = e.getElementsByTagNameNS(YNS, 'BendStyle')[0];
    if (b) { T.set(b, 'smoothed', on ? 'true' : 'false'); return; }
    var p = e.getElementsByTagNameNS(YNS, 'Path')[0], pl = p && p.parentNode;   // an edge written with no bend style
    if (!pl) return;
    var c = T.t.lastIndexOf('</', T.end(pl) - 1);
    T.ed.push([c, c, '<' + (p.prefix ? p.prefix + ':' : '') + 'BendStyle smoothed="true"/>']);
  }
  function drawingsOf(a) { var out = []; kids(a, 'extension').forEach(function (x) { kids(x, 'drawing').forEach(function (d) { if (d.namespaceURI === DRAWING) out.push(d); }); }); return out; }
  function fileRounded(a) { return drawingsOf(a).some(function (d) { return d.getAttribute('rounded') === 'true'; }); }
  //   rebend(g, ids, on) -> g with every edge of ids drawn rounded (on) or sharp; one parse for them all
  function rebend(t, ids, on, opt) {
    var G = gml(t, opt), T = new Tags(t, G.doc);
    ids.forEach(function (id) {
      if (!G.edge[id]) return;
      if (!realizerEl(G.edge[id].el) || realizerEl(G.edge[id].el).localName !== 'QuadCurveEdge') { setRounded(T, G.edge[id].el, on); return; }
      var L = lineAt(G, id); L.kinds = L.kinds.map(function () { return on ? 'R' : 'S'; }); reshape(T, G, id, L);   // a curve made a polyline
    });
    return T.text();
  }
  //   bends(g) -> { edge id: true when rounded }, every edge that can be switched (a polyline or a curve), in one parse
  function bends(t, opt) { var G = gml(t, opt), o = {}; Object.keys(G.edge).forEach(function (id) { if (bendable(G.edge[id].el)) o[id] = roundedOf(G.edge[id].el); }); return o; }
  // each bend point Sharp (S), Rounded (R) or Curve (C) (Properties' Bends, a bend point's right-click, Lay along a
  // circle). A line with a Curve point is yEd's Quadratic curve (y:QuadCurveEdge), where every point curves: each Sharp
  // point of it is written as two points half a unit either side of it, across the corner, which yEd draws as a corner, and two
  // points of a curve a unit or less apart are read back as one Sharp point. A line with no Curve point is a
  // y:PolyLineEdge, its points all Rounded (smoothed) or all Sharp; a Rounded point beside a Curve one is kept Sharp,
  // as yEd's two edge kinds hold no such mix. A new curve has straightness 0 (on a circle); a file's own is kept
  var PAIR = 1.01;
  function realizerEl(e) { return e.getElementsByTagNameNS(YNS, 'PolyLineEdge')[0] || e.getElementsByTagNameNS(YNS, 'QuadCurveEdge')[0] || null; }
  function portXY(G, id, dx, dy) { var n = G.node[id]; return n ? [n.box[0] + n.box[2] / 2 + dx, n.box[1] + n.box[3] / 2 + dy] : null; }
  function lineAt(G, id) {   // { pts, kinds, quad, s, from, to }: the bend points as the person placed them, with their kinds
    var E = G.edge[id], r = E && realizerEl(E.el);
    if (!r) return null;
    var raw = kids(E.path, 'Point').map(function (q) { return [F(q.getAttribute('x')), F(q.getAttribute('y')), q.getAttribute('x'), q.getAttribute('y')]; }), quad = r.localName === 'QuadCurveEdge';
    var out = { pts: [], kinds: [], quad: quad, s: quad ? (r.getAttribute('straightness') === null ? 0.1 : F(r.getAttribute('straightness'))) : 0,
      from: portXY(G, E.s, E.off[0], E.off[1]), to: portXY(G, E.t, E.off[2], E.off[3]) }, R = !quad && roundedOf(E.el);
    for (var i = 0; i < raw.length; i++) {
      if (quad && i + 1 < raw.length && Math.hypot(raw[i + 1][0] - raw[i][0], raw[i + 1][1] - raw[i][1]) <= PAIR) { out.pts.push([(raw[i][0] + raw[i + 1][0]) / 2, (raw[i][1] + raw[i + 1][1]) / 2]); out.kinds.push('S'); i++; continue; }
      out.pts.push(raw[i]); out.kinds.push(quad ? 'C' : R ? 'R' : 'S');
    }
    return out;
  }
  function f3(v) { v = Math.round(v * 1000) / 1000; return v % 1 ? String(v) : v.toFixed(1); }   // as yEd writes a number (603.0)
  function dirOf(a, b) { var L = Math.hypot(b[0] - a[0], b[1] - a[1]); return L > 0 ? [(b[0] - a[0]) / L, (b[1] - a[1]) / L] : null; }
  function reshape(T, G, id, L) {   // the edge's realizer written again: its kind, straightness, bend style and points
    var E = G.edge[id], r = realizerEl(E.el), s = T.at.get(r), end = T.end(r), x = T.t.slice(s[0], end), pre = r.prefix ? r.prefix + ':' : '';
    var quad = L.kinds.indexOf('C') >= 0, name = quad ? 'QuadCurveEdge' : 'PolyLineEdge', raw = [];
    L.pts.forEach(function (P, i) {
      if (!quad || L.kinds[i] === 'C') { raw.push(P); return; }
      var a = i ? L.pts[i - 1] : L.from, b = i + 1 < L.pts.length ? L.pts[i + 1] : L.to, ui = a && dirOf(a, P), uo = b && dirOf(P, b);
      ui = ui || uo || [1, 0]; uo = uo || ui;
      var w = dirOf([0, 0], [ui[0] + uo[0], ui[1] + uo[1]]) || ui;   // the pair across the corner, its middle the point itself
      raw.push([P[0] - w[0] * 0.5, P[1] - w[1] * 0.5], [P[0] + w[0] * 0.5, P[1] + w[1] * 0.5]);
    });
    x = x.replace(new RegExp('^<' + pre + '(PolyLineEdge|QuadCurveEdge)\\b[^>]*?(/?)>'), function (m0, k, close) {
      var at = m0.slice(1 + pre.length + k.length, m0.length - 1 - close.length).replace(/\s+straightness\s*=\s*("[^"]*"|'[^']*')/, '');
      return '<' + pre + name + (quad ? ' straightness="' + f3(L.quad ? L.s : (L.s0 != null ? L.s0 : 0)) + '"' : '') + at + close + '>';
    }).replace(new RegExp('</' + pre + '(PolyLineEdge|QuadCurveEdge)>$'), '</' + pre + name + '>');
    var ind = (T.t.slice(T.t.lastIndexOf('\n', s[0]) + 1, s[0]).match(/^\s*/) || [''])[0], pin = ind + '    ';
    x = x.replace(new RegExp('<' + pre + 'Path\\b([^>]*?)(/>|>[\\s\\S]*?</' + pre + 'Path>)'), function (m0, at) {
      at = at.replace(/\s+$/, '');
      return raw.length ? '<' + pre + 'Path' + at + '>' + raw.map(function (q) { return '\n' + pin + '<' + pre + 'Point x="' + (q[2] != null ? q[2] : f3(q[0])) + '" y="' + (q[3] != null ? q[3] : f3(q[1])) + '"/>'; }).join('') + '\n' + ind + '  </' + pre + 'Path>' : '<' + pre + 'Path' + at + '/>';
    });
    var bsRe = new RegExp('\\n?[ \\t]*<' + pre + 'BendStyle\\b[^>]*?(?:/>|>[\\s\\S]*?</' + pre + 'BendStyle>)');   // self-closed or with an end tag
    if (quad) x = x.replace(bsRe, '');
    else {
      var on = L.kinds.length > 0 && L.kinds.every(function (k) { return k === 'R'; }) ? 'true' : 'false';
      if (bsRe.test(x)) x = x.replace(new RegExp('(<' + pre + 'BendStyle\\b[^>]*smoothed\\s*=\\s*")[^"]*'), '$1' + on);
      else x = x.replace(new RegExp('(\\n?)([ \\t]*)</' + pre + 'PolyLineEdge>$'), '\n' + ind + '  <' + pre + 'BendStyle smoothed="' + on + '"/>$1$2</' + pre + 'PolyLineEdge>');
    }
    T.ed.push([s[0], end, x]);
  }
  //   bendKinds(g) -> { edge id: 'SCR...' }, each bend point's kind, every polyline or curve, in one parse
  function bendKinds(t, opt) { var G = gml(t, opt), o = {}; Object.keys(G.edge).forEach(function (id) { var L = bendable(G.edge[id].el) && lineAt(G, id); if (L) o[id] = L.kinds.join(''); }); return o; }
  //   kindsOf(g, id) -> the bend points' kinds of one edge ('SCR...'), null when it has none to set
  function kindsOf(t, id, opt) { var G = gml(t, opt), L = G.edge[id] && bendable(G.edge[id].el) && lineAt(G, id); return L ? L.kinds.join('') : null; }
  //   rekind(g, id, i, k) -> g with bend point i of edge id made S, R or C (a Rounded one beside a Curve one: Sharp)
  function rekind(t, id, i, k, opt) {
    var G = gml(t, opt), L = G.edge[id] && bendable(G.edge[id].el) && lineAt(G, id);
    if (!L || L.kinds[i] == null || L.kinds[i] === k) return t;
    L.kinds[i] = k;
    var quad = L.kinds.indexOf('C') >= 0;
    if (k === 'R' && !quad) L.kinds = L.kinds.map(function () { return 'R'; });   // a polyline's points are rounded all alike
    L.kinds = L.kinds.map(function (q) { return quad && q === 'R' ? 'S' : q; });
    if (!quad && k === 'S') L.kinds = L.kinds.map(function () { return 'S'; });
    var T = new Tags(t, G.doc); reshape(T, G, id, L); return T.text();
  }
  //   recurve(g, ids, k) -> g with every bend point of these edges made k (S, R or C), one parse
  function recurve(t, ids, k, opt) {
    var G = gml(t, opt), T = null;
    ids.forEach(function (id) {
      var L = G.edge[id] && bendable(G.edge[id].el) && lineAt(G, id);
      if (!L || L.kinds.every(function (q) { return q === k; }) && (L.kinds.length || (k === 'C') === L.quad)) return;
      L.kinds = L.kinds.map(function () { return k; });
      if (!L.pts.length && k !== 'C' && !L.quad && roundedOf(G.edge[id].el) === (k === 'R')) return;
      if (!L.pts.length && k === 'C') return;   // a straight line has nothing to curve
      reshape(T = T || new Tags(t, G.doc), G, id, L);
    });
    return T ? T.text() : t;
  }
  //   circle(g, ids) -> g with these edges laid along one circle (Lay along a circle): the circle through their ends (one
  //   line: through its ends and the middle of its route), each line given Curve points where the circle's tangents
  //   cross, one for each 15 degrees or less, straightness 0, so its curve keeps to the circle within 0.004 % of the
  //   radius and its SBGN-ML points, one on the circle every 15 degrees, read as a circle in tools that draw straight
  //   pieces (bendsOut, pathOut); null when no circle fits (the ends on one line)
  function circleOf(Q) {   // the least squares circle through the points (Kasa's): [cx, cy, R], null when they are on a line
    var n = Q.length, mx = 0, my = 0;
    Q.forEach(function (q) { mx += q[0] / n; my += q[1] / n; });
    var suu = 0, svv = 0, suv = 0, suuu = 0, svvv = 0, suvv = 0, svuu = 0;
    Q.forEach(function (q) { var u = q[0] - mx, v = q[1] - my; suu += u * u; svv += v * v; suv += u * v; suuu += u * u * u; svvv += v * v * v; suvv += u * v * v; svuu += v * u * u; });
    var det = suu * svv - suv * suv;
    if (Math.abs(det) < 1e-9 * Math.max(1, suu * svv)) return null;
    var a = (suuu + suvv) / 2, b = (svvv + svuu) / 2, uc = (a * svv - b * suv) / det, vc = (b * suu - a * suv) / det;
    var R = Math.sqrt(uc * uc + vc * vc + (suu + svv) / n);
    return isFinite(R) && R > 0 ? [uc + mx, vc + my, R] : null;
  }
  function routeMiddle(L) {   // the middle of a line's route by length
    var P = [L.from].concat(L.pts, [L.to]), len = 0, i;
    for (i = 1; i < P.length; i++) len += Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]);
    var half = len / 2;
    for (i = 1; i < P.length; i++) { var d = Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]); if (d >= half && d > 0) return [P[i - 1][0] + (P[i][0] - P[i - 1][0]) * half / d, P[i - 1][1] + (P[i][1] - P[i - 1][1]) * half / d]; half -= d; }
    return P[0];
  }
  function circle(t, ids, opt) {
    var G = gml(t, opt), Ls = ids.map(function (id) { var L = G.edge[id] && bendable(G.edge[id].el) && lineAt(G, id); return L && L.from && L.to ? [id, L] : null; }).filter(Boolean);
    if (!Ls.length) return null;
    var Q = [];
    Ls.forEach(function (x) { [x[1].from, x[1].to].forEach(function (p) { if (!Q.some(function (q) { return Math.hypot(q[0] - p[0], q[1] - p[1]) < 0.5; })) Q.push(p); }); });
    if (!opt || !opt.C) { if (Ls.length === 1 || Q.length < 3) Q.push(routeMiddle(Ls[0][1])); }
    var C = opt && opt.C ? opt.C : circleOf(Q);   // opt.C [cx, cy, r]: that circle (a circle of the editor's, circles.js), each line the shorter way round (half way round: forward, so two lines of a loop of two go one each side)
    if (!C) return null;
    var T = new Tags(t, G.doc), TAU = 2 * Math.PI, ang = function (p) { return Math.atan2(p[1] - C[1], p[0] - C[0]); };
    Ls.forEach(function (x) {
      var L = x[1], a = ang(L.from), b = ang(L.to), m = ang(routeMiddle(L)), ccw = ((b - a) % TAU + TAU) % TAU;
      if (ccw < 1e-9) return;   // both ends at one place on the circle
      var span = opt && opt.C ? (ccw <= Math.PI + 0.01 ? ccw : ccw - TAU) : ((m - a) % TAU + TAU) % TAU <= ccw ? ccw : ccw - TAU, n = Math.max(1, Math.ceil(Math.abs(span) / (Math.PI / 12) - 1e-9)), d = span / n, r = C[2] / Math.cos(d / 2);
      L.pts = []; L.kinds = [];
      for (var k = 0; k < n; k++) { var th = a + (k + 0.5) * d; L.pts.push([C[0] + r * Math.cos(th), C[1] + r * Math.sin(th)]); L.kinds.push('C'); }
      L.s = 0; L.quad = true;
      reshape(T, G, x[0], L);
    });
    return T.text();
  }
  // the GraphML's bends written into the file, arc by arc where they differ: the extension made (after the arc's notes),
  // its drawing set, or taken out with the extension when nothing else is in it
  // Written into every SBGN-ML file, Newt's too: the file edited here is the person's own, and the extension keeps the
  // rounding for this editor between visits; Newt drops it on its next save. The converter leaves it out of its SBGN-ML
  // for Newt, a new file made for Newt alone, which would carry it for no reader.
  // A curve (yEd's Quadratic curve) the same way: the arc's drawing curve="<straightness>", its next points the bend
  // points, as the converter reads and writes Arc.curve
  function curveOfEdge(e) { var q = e.getElementsByTagNameNS(YNS, 'QuadCurveEdge')[0]; return q ? (q.getAttribute('straightness') === null ? 0.1 : F(q.getAttribute('straightness'))) : null; }
  function fileCurve(a) { var d = drawingsOf(a).filter(function (x) { return x.getAttribute('curve') !== null; })[0]; return d ? F(d.getAttribute('curve')) : null; }
  // t0: the file before this save, so a curve kept whose end moved gets that end's piece again
  function bendsOut(t, gtext, opt, t0) {
    if (gtext.indexOf('smoothed="true"') < 0 && gtext.indexOf('QuadCurveEdge') < 0 && t.indexOf(DRAWING) < 0 && !POINT_RE.test(t)) return t;   // no rounded or curved line on either side: no parse
    var S = sbgn(t, opt), G = gml(gtext, opt), T = null, S0 = null;
    Object.keys(S.arc).forEach(function (id) {
      var a = S.arc[id], e = G.edge[id];
      if (!e) return;
      var cv = curveOfEdge(e.el), rd = cv === null && roundedOf(e.el), own = hasPoints(a);
      if (own || cv === 0) {   // SBGN-ML's own curve (control points): the file's kept while it is the line drawn; a line along a circle written so
        var L = cv === 0 && lineAt(G, id), allC = L && L.pts.length && L.kinds.every(function (k) { return k === 'C'; });
        if (allC && beziersOf(a) && samePts(filePts(a), e.pts)) { T = T || new Tags(t, S.doc); endPieces(T, a, e, t0 && (S0 = S0 || sbgn(t0, opt)).arc[id]); dropMarks(T, a); return; }
        var Q = allC && onCircle(xy(kid(a, 'start')), e.pts, xy(kid(a, 'end')));
        if (Q) { T = T || new Tags(t, S.doc); pathOut(T, a, Q); dropMarks(T, a); return; }
        if (own) { T = T || new Tags(t, S.doc); pathOut(T, a, null, e); }   // no longer SBGN-ML's curve: plain bend points, the curve's mark below
      }
      if (rd === fileRounded(a) && cv === fileCurve(a)) return;
      T = T || new Tags(t, S.doc);
      var ds = drawingsOf(a), pre = a.prefix ? a.prefix + ':' : '';
      if (cv !== null) {   // curved: the drawing's curve set, rounded taken off
        var cs = String(cv % 1 ? cv : cv.toFixed(1));
        if (ds.length) { T.set(ds[0], 'curve', cs); T.unset(ds[0], 'rounded'); return; }
        var xc = kids(a, 'extension')[0], dc = '<drawing xmlns="' + DRAWING + '" curve="' + cs + '"/>', sc;
        if (xc && (sc = T.at.get(xc))[2]) { T.ed.push([sc[0], sc[1], '<' + pre + 'extension>' + dc + '</' + pre + 'extension>']); return; }
        if (xc) { var cc = T.t.lastIndexOf('</', T.end(xc) - 1); T.ed.push([cc, cc, '  ' + dc + '\n' + T.indent(xc)]); return; }
        var fc = kids(a).filter(function (k) { return k.localName !== 'notes'; })[0], ic = T.indent(fc), pc = T.at.get(fc)[0];
        T.ed.push([pc, pc, '<' + pre + 'extension>\n' + ic + '  ' + dc + '\n' + ic + '</' + pre + 'extension>\n' + ic]);
        return;
      }
      if (ds.length && fileCurve(a) !== null && rd) { T.unset(ds[0], 'curve'); T.set(ds[0], 'rounded', 'true'); return; }   // a curve made rounded
      if (!rd) {
        var xs = [];   // an extension holding drawings alone goes whole, else only its drawings
        ds.forEach(function (d) { var x = d.parentNode; if (kids(x).every(function (k) { return ds.indexOf(k) >= 0; })) { if (xs.indexOf(x) < 0) { xs.push(x); T.cut(x); } } else T.cut(d); });
        return;
      }
      if (ds.length) { T.set(ds[0], 'rounded', 'true'); return; }
      var x0 = kids(a, 'extension')[0], d0 = '<drawing xmlns="' + DRAWING + '" rounded="true"/>', s0;
      if (x0 && (s0 = T.at.get(x0))[2]) { T.ed.push([s0[0], s0[1], '<' + pre + 'extension>' + d0 + '</' + pre + 'extension>']); return; }   // <extension/>
      if (x0) { var c = T.t.lastIndexOf('</', T.end(x0) - 1); T.ed.push([c, c, '  ' + d0 + '\n' + T.indent(x0)]); return; }   // before its end tag
      var first = kids(a).filter(function (k) { return k.localName !== 'notes'; })[0], ind = T.indent(first), p = T.at.get(first)[0];   // an arc holds its start
      T.ed.push([p, p, '<' + pre + 'extension>\n' + ind + '  ' + d0 + '\n' + ind + '</' + pre + 'extension>\n' + ind]);
    });
    return T ? T.text() : t;
  }
  // A line along a circle in SBGN-ML (book/make-a-circle-3.html, rule 3; book/circle-in-sbgnml.html, L3): points on the
  // circle every 15 degrees (sbgn_edit circle), each piece SBGN-ML's own cubic Bezier with its two control points and no
  // curve mark, so a tool reading the points alone draws a circle of short pieces, one reading control points the curve.
  // The editor's GraphML keeps the line as a curve of straightness 0 (y:QuadCurveEdge, a point where the tangents cross
  // for each piece); each quadratic piece written as the cubic it is (control points two thirds of the way to it), and
  // read back (sbgnml_read beziers) where the tangents cross, so the curve comes back the same. A line is taken as along
  // a circle when each piece's two tangents are as long as each other and its points on the curve lie on one circle
  var POINT_RE = /<([\w.-]+:)?point\s/, TURN = 15.5 * Math.PI / 180;
  function hasPoints(a) { return kids(a, 'next').concat(kids(a, 'end')).some(function (q) { return kids(q, 'point').length > 0; }); }
  function beziersOf(a) {   // the arc's pieces as written: [{ p: the point it goes to, c: its control points }], null when a piece has none
    var steps = kids(a, 'next').concat(kids(a, 'end'));
    if (!kid(a, 'start') || !steps.length || steps.some(function (q) { return !kids(q, 'point').length; })) return null;
    return steps.map(function (q) { return { p: xy(q), c: kids(q, 'point').slice(0, 2).map(xy) }; });
  }
  function filePts(a) {   // the bend points as the converter reads them: a curve of SBGN-ML's own as the points where its pieces' tangents cross (sbgnml.read)
    var bz = beziersOf(a);
    if (!bz) return kids(a, 'next').map(xy);
    var p0 = xy(kid(a, 'start'));
    return bz.map(function (s) {
      var c = s.c, p1 = s.p, out;
      if (c.length === 1) out = c[0];
      else {
        var d1 = [c[0][0] - p0[0], c[0][1] - p0[1]], d2 = [p1[0] - c[1][0], p1[1] - c[1][1]], den = d1[0] * d2[1] - d1[1] * d2[0];
        if (Math.abs(den) < 1e-9) out = [(c[0][0] + c[1][0]) / 2, (c[0][1] + c[1][1]) / 2];
        else { var k = ((p1[0] - p0[0]) * d2[1] - (p1[1] - p0[1]) * d2[0]) / den; out = [p0[0] + k * d1[0], p0[1] + k * d1[1]]; }
      }
      p0 = p1;
      return out;
    });
  }
  // the file's curve kept (bendsOut) while an end moved with its glyph: the piece at that end given its control points
  // again as pathOut writes them (two thirds of the way to the GraphML's bend point q), so its tangents still cross at q;
  // kept as they were, they cross up to the tolerance of samePts away from it. a0: the arc in the file before the save
  function endPieces(T, a, e, a0) {
    if (!a0) return;
    var moved = function (n) { var p = xy(kid(a, n)), q = xy(kid(a0, n)); return !!p && !!q && (Math.abs(p[0] - q[0]) > 1e-9 || Math.abs(p[1] - q[1]) > 1e-9); };
    var steps = kids(a, 'next').concat(kids(a, 'end')), on = [xy(kid(a, 'start'))].concat(steps.map(xy)), last = steps.length - 1;
    var redo = function (k) {
      var q = e.pts[k], P = on[k], P2 = on[k + 1], c = kids(steps[k], 'point');
      if (!q || c.length !== 2) return;
      [[P, c[0]], [P2, c[1]]].forEach(function (x) { var v = [x[0][0] + 2 / 3 * (q[0] - x[0][0]), x[0][1] + 2 / 3 * (q[1] - x[0][1])]; T.set(x[1], 'x', num(v[0])); T.set(x[1], 'y', num(v[1])); });
    };
    if (moved('start')) redo(0);
    if (moved('end') && (last > 0 || !moved('start'))) redo(last);
  }
  function samePts(P, Q) { return P.length === Q.length && P.every(function (p, j) { return Math.abs(p[0] - Q[j][0]) <= 0.05 && Math.abs(p[1] - Q[j][1]) <= 0.05; }); }   // two decimals read back through a crossing
  function onCircle(A, Q, B) {   // the points on the curve [A, the middles of the crossings, B] when it runs along a circle, else null
    if (!A || !B || !Q.length) return null;
    var on = [A];
    for (var i = 0; i + 1 < Q.length; i++) on.push([(Q[i][0] + Q[i + 1][0]) / 2, (Q[i][1] + Q[i + 1][1]) / 2]);
    on.push(B);
    var ok = Q.every(function (q, k) {   // each piece turns 15 degrees or less (a tool drawing its chord stays near the curve), its two tangents alike
      var d1 = [q[0] - on[k][0], q[1] - on[k][1]], d2 = [on[k + 1][0] - q[0], on[k + 1][1] - q[1]], u = Math.hypot(d1[0], d1[1]), v = Math.hypot(d2[0], d2[1]);
      if (u <= 0.01 || v <= 0.01) return false;
      var turn = Math.acos(Math.max(-1, Math.min(1, (d1[0] * d2[0] + d1[1] * d2[1]) / (u * v))));
      return turn <= TURN && Math.abs(u - v) <= Math.max(0.5, 0.01 * Math.max(u, v));
    });
    if (!ok) return null;
    if (on.length >= 3) {
      var C = circleOf(on);
      if (!C || on.some(function (p) { return Math.abs(Math.hypot(p[0] - C[0], p[1] - C[1]) - C[2]) > 0.5; })) return null;
    }
    return { on: on, Q: Q };
  }
  // the arc's bend points written again, from its first next to its end: along a circle (K: onCircle's), each piece with
  // its control points; else (e: the GraphML's edge) plain bend points as write0 writes them, the end's control points gone
  function pathOut(T, a, K, e) {
    var pre = a.prefix ? a.prefix + ':' : '', nx = kids(a, 'next'), en = kid(a, 'end'), ind = T.indent(en), from = T.at.get(nx[0] || en)[0];
    var tag = function (el) { var s = T.at.get(el), x = T.t.slice(s[0], s[1]); return x.replace(/\s*\/?>$/, ''); };   // its start tag without its end: its own attributes kept
    var pt = function (p) { return '<' + pre + 'point x="' + num(p[0]) + '" y="' + num(p[1]) + '"/>'; };   // four decimals: read back where the tangents cross, which two decimals would move
    var out = [];
    if (K) {
      K.Q.forEach(function (q, k) {
        var P = K.on[k], P2 = K.on[k + 1], c1 = [P[0] + 2 / 3 * (q[0] - P[0]), P[1] + 2 / 3 * (q[1] - P[1])], c2 = [P2[0] + 2 / 3 * (q[0] - P2[0]), P2[1] + 2 / 3 * (q[1] - P2[1])];
        var open = k + 1 < K.Q.length ? '<' + pre + 'next x="' + num(P2[0]) + '" y="' + num(P2[1]) + '"' : tag(en), name = k + 1 < K.Q.length ? 'next' : 'end';
        out.push(open + '>\n' + ind + '  ' + pt(c1) + '\n' + ind + '  ' + pt(c2) + '\n' + ind + '</' + pre + name + '>');
      });
    } else {
      e.pts.forEach(function (p, j) { out.push('<' + pre + 'next x="' + e.ptEl[j].getAttribute('x') + '" y="' + e.ptEl[j].getAttribute('y') + '"/>'); });
      out.push(tag(en) + '/>');
    }
    T.ed.push([from, T.end(en), out.join('\n' + ind)]);
  }
  function dropMarks(T, a) {   // the arc's curve and rounding marks taken out (SBGN-ML's own curve needs none); an extension left empty goes
    var ds = drawingsOf(a).filter(function (d) { return d.getAttribute('curve') !== null || d.getAttribute('rounded') !== null; }), xs = [];
    ds.forEach(function (d) { var x = d.parentNode; if (kids(x).every(function (k) { return ds.indexOf(k) >= 0; })) { if (xs.indexOf(x) < 0) { xs.push(x); T.cut(x); } } else T.cut(d); });
  }

  // The circles of Make a circle (book/make-a-circle-3.html, rule 2; editor circles.js): once, in the map's drawing
  // extension, <circle id cx cy r members=(the glyph ids round it)/>. The drawing is the truth, the circle a hint: on opening
  // a circle stays only while every member sits on it within a unit (a molecule's centre, a process's two side middles
  // along it) and every line between neighbouring members follows it (circlesCheck, rule 4)
  //   circlesOf(t) -> [{ id, x, y, r, m: [glyph ids] }]; setCircles(t, L) -> t with these circles (none: the element's
  //   circles out, the drawing element too when nothing else is in it)
  var CIRCLE_RE = /<([\w.-]+:)?circle\s/;
  function circlesOf(t, opt) {
    if (!CIRCLE_RE.test(t)) return [];
    var d = drawingOf(sbgn(t, opt).doc);
    return d ? kids(d, 'circle').filter(function (c) { return c.namespaceURI === DRW; }).map(function (c) {
      return stepped({ id: c.getAttribute('id') || '', x: F(c.getAttribute('cx')), y: F(c.getAttribute('cy')), r: F(c.getAttribute('r')), m: (c.getAttribute('members') || '').split(/\s+/).filter(Boolean) }, c.getAttribute('step'));
    }).filter(function (c) { return isFinite(c.x) && isFinite(c.y) && c.r > 0; }) : [];
  }
  // a circle's ring step (the circle grid, editor circles.js rings), kept only when set: a number above 0, else none
  function stepped(c, s) { var v = F(s); if (v > 0 && isFinite(v)) c.step = v; return c; }
  function circleXml(c, pre) { return '<' + pre + 'circle id="' + esc(c.id) + '" cx="' + num(c.x) + '" cy="' + num(c.y) + '" r="' + num(c.r) + '"' + (c.step > 0 ? ' step="' + num(c.step) + '"' : '') + ' members="' + esc(c.m.join(' ')) + '"/>'; }
  function setCircles(t, L, opt) {
    var S = sbgn(t, opt), d = drawingOf(S.doc);
    if (!d && !L.length) return t;
    if (!d) { t = setChoice(t, 'circles', 'x', opt); S = sbgn(t, opt); d = drawingOf(S.doc); }   // the drawing element made as for a choice, its placeholder taken out below
    var T = new Tags(t, S.doc), s = T.at.get(d), pre = d.prefix ? d.prefix + ':' : '', ind = T.indent(d);
    var open = t.slice(s[0], s[1]).replace(/\s+circles\s*=\s*"x"/, '').replace(/\s*\/?>$/, ''), name = t.slice(s[0] + 1).match(/^[^\s/>]+/)[0];
    var keep = kids(d).filter(function (k) { return !(k.localName === 'circle' && k.namespaceURI === DRW); });
    var hasAttr = Array.prototype.some.call(d.attributes, function (x) { return x.name !== 'circles' && !/^xmlns(:|$)/.test(x.name); });
    var line = /\n[ \t]*$/.test(t.slice(Math.max(0, s[0] - 200), s[0]));
    if (!L.length && !keep.length && !hasAttr) {   // nothing left in it: the drawing element out, its extension too when it held nothing else
      var x = d.parentNode;
      if (kids(x).length === 1) T.cut(x); else T.cut(d);
      return T.text();
    }
    var inner = keep.map(function (k) { return t.slice(T.at.get(k)[0], T.end(k)); }).concat(L.map(function (c) { return circleXml(c, pre); }));
    var sep = line ? '\n' + ind + '  ' : '';
    T.ed.push([s[0], T.end(d), inner.length ? open + '>' + sep + inner.join(sep) + (line ? '\n' + ind : '') + '</' + name + '>' : open + '/>']);
    return T.text();
  }
  // a member's points that lie on its circle: a process's two side middles along it, or its antenna tips (level or upright by where it
  // sits), else its centre; a, how far past the sides: 0 the side middles (the form written, notes/make-a-circle/sides.md),
  // ANT the antenna tips (the form before, rail.md rule 2); tan: the points along the circle's tangent at its centre, a
  // process at any angle (notes/make-a-circle/angle.md), its side along the circle the one nearer the tangent
  function onPtsOf(C, cls, b, a, tan) {
    var c = [b[0] + b[2] / 2, b[1] + b[3] / 2];
    if (!(HUB.test(cls) && !GATES.test(cls))) return [c];
    a = a || 0;
    if (tan) {
      var phi = Math.atan2(c[1] - C[1], c[0] - C[0]), T = [-Math.sin(phi), Math.cos(phi)], h = (Math.abs(T[0]) >= Math.abs(T[1]) ? b[2] : b[3]) / 2 + a;
      return [[c[0] - h * T[0], c[1] - h * T[1]], [c[0] + h * T[0], c[1] + h * T[1]]];
    }
    var lev = Math.abs(c[1] - C[1]) >= Math.abs(c[0] - C[0]);
    return lev ? [[b[0] - a, c[1]], [b[0] + b[2] + a, c[1]]] : [[c[0], b[1] - a], [c[0], b[1] + b[3] + a]];
  }
  // turned(): the process's own ends run neither level nor upright (turnedAt), asked only when its tips along the
  // tangent are on the circle, as the editor's onIt asks tilted
  function onCircleOf(C, cls, b, tol, turned) {   // a member on its circle: its side middles on it (notes/make-a-circle/sides.md), or its antenna tips (rail.md rule 2), level or upright, or along its turn
    var ok = function (a, tan) { return onPtsOf(C, cls, b, a, tan).every(function (p) { return Math.abs(Math.hypot(p[0] - C[0], p[1] - C[1]) - C[2]) <= tol; }); };
    return ok(0) || ok(ANT) || ((ok(0, true) || ok(ANT, true)) && !!turned && turned(C));
  }
  // the way a process's antennas run, from its own ends away from its centre (offsets from it), each taken back to its
  // side's axis on circle C (b its box): a tip on the circle of a process placed by its side middles moved back along
  // the circle to its side middle, whatever its antenna's length (notes/make-a-circle/sides.md, rule 6); from the first to one on its other side
  // when there is one, else the first's own way; turned when a quarter of a degree or more from level or upright
  // (yrender's TURN_MIN); none: level
  var TURN_OFF = Math.PI / 720;
  function toSideOf(o, b, C) { var tp = tipOf(b, o, C); return tp && tp.bent ? tp.at(0) : o; }
  // a process's tip at offset o from the centre of its box b, on circle C or none: { L, at(L2) } its antenna's length and
  // where the tip lies at length L2, kept on its way: level or upright (portLen), bent along C (a member placed by its
  // side middles, the tip on the circle: the arc from the side middle), else straight on its turned axis (a process on a
  // circle or on its line at any angle); null for no tip (the centre, the outline, a side's middle). exact: the tip where
  // that way puts it (on C, a member's centre on its rail and a straight tip on the tangent there); false in the middle
  // of a move (the box moved, its ends not yet), where its length is only near. An end exactly level or upright (the
  // file form, flatForm) is read on its axis, never bent, even where its tip lies within 0.05 of the circle: read bent
  // there, its antenna came out longer and grew at each save
  function tipOf(b, o, C) {
    var c = [b[0] + b[2] / 2, b[1] + b[3] / 2], d = Math.hypot(o[0], o[1]), hz = Math.abs(o[0]) >= Math.abs(o[1]);
    if (d < 0.5) return null;
    if (C && Math.min(Math.abs(o[0]), Math.abs(o[1])) > 1e-6) {   // a member placed by its side middles: bent where its tip is on the circle, nearer it than the tangent through its centre
      var p = [c[0] + o[0], c[1] + o[1]], ac = Math.atan2(c[1] - C[1], c[0] - C[0]), hs = alongOf(b, ac) / 2, sm = Math.asin(Math.min(1, hs / C[2]));
      var onC = Math.abs(Math.hypot(p[0] - C[0], p[1] - C[1]) - C[2]), offT = Math.abs(o[0] * Math.cos(ac) + o[1] * Math.sin(ac));
      var onRail = Math.abs(Math.hypot(c[0] - C[0], c[1] - C[1]) - Math.sqrt(Math.max(0, C[2] * C[2] - hs * hs))) <= 0.5;
      if (onRail && onC <= 0.05 && onC < offT) {
        var a = Math.atan2(p[1] - C[1], p[0] - C[0]), dd = Math.atan2(Math.sin(a - ac), Math.cos(a - ac)), Lb = C[2] * (Math.abs(dd) - sm);
        return Lb > 0.5 ? { L: Lb, exact: true, bent: true, at: function (L2) { var th = ac + (dd < 0 ? -1 : 1) * (sm + L2 / C[2]); return [C[0] + C[2] * Math.cos(th) - c[0], C[1] + C[2] * Math.sin(th) - c[1]]; } } : null;
      }
    }
    var L = portLen(b, o[0], o[1]);
    if (L != null) return { L: L, exact: true, at: function (L2) { return hz ? [Math.sign(o[0]) * (b[2] / 2 + L2), 0] : [0, Math.sign(o[1]) * (b[3] / 2 + L2)]; } };
    var h = (hz ? b[2] : b[3]) / 2, ex = !C || (onRail && offT <= 0.05);   // straight on its turned axis: exact on the tangent at its centre on its rail
    return d - h > 0.5 ? { L: d - h, exact: ex, at: function (L2) { return [o[0] / d * (h + L2), o[1] / d * (h + L2)]; } } : null;
  }
  // the antenna of process pid on circle C (or none): the longest of its consumptions' and productions' tips, to 0.01;
  // null with none
  function antOfG(G, pid, C) {
    var best = null, b = G.node[pid].box;
    arcsAt(G, pid).forEach(function (a) { if (a.role !== 'mod') { var tp = tipOf(b, offAt(a.e, a.atEnd), C); if (tp && !(best >= tp.L)) best = tp.L; } });
    return best == null ? null : Math.round(best * 100) / 100;
  }
  // the process's circle in the map's record (the first that holds it), or none; ring: ringsOfG's list
  function ringOfG(ring, id) { for (var k = 0; k < ring.length; k++) if (ring[k].ms.indexOf(id) >= 0) return ring[k].C; return null; }
  function turnedAt(offs, b, C) {
    var O = offs.filter(function (o) { return o && Math.hypot(o[0], o[1]) >= 0.5; }).map(function (o) { return b && C ? toSideOf(o, b, C) : o; }), v = O[0];
    if (!v) return false;
    var w = O.filter(function (o) { return o[0] * v[0] + o[1] * v[1] < 0; })[0];
    if (w && Math.hypot(v[0] - w[0], v[1] - w[1]) >= 0.5) v = [v[0] - w[0], v[1] - w[1]];
    var a = Math.atan2(v[1], v[0]);
    return Math.abs(a - Math.round(a / (Math.PI / 2)) * Math.PI / 2) > TURN_OFF;
  }
  function bez(p0, c, p1, s) {   // a point of a quadratic (one control point) or cubic piece at s
    if (c.length === 1) { var u = 1 - s; return [u * u * p0[0] + 2 * u * s * c[0][0] + s * s * p1[0], u * u * p0[1] + 2 * u * s * c[0][1] + s * s * p1[1]]; }
    var v = 1 - s;
    return [v * v * v * p0[0] + 3 * v * v * s * c[0][0] + 3 * v * s * s * c[1][0] + s * s * s * p1[0], v * v * v * p0[1] + 3 * v * v * s * c[0][1] + 3 * v * s * s * c[1][1] + s * s * s * p1[1]];
  }
  function drawnPts(a) {   // points along the arc as other tools draw it: its pieces of SBGN-ML's own curve, else its straight pieces
    var p0 = xy(kid(a, 'start')), bz = beziersOf(a), out = [p0];
    if (bz) bz.forEach(function (q) { [0.25, 0.5, 0.75, 1].forEach(function (s) { out.push(bez(p0, q.c, q.p, s)); }); p0 = q.p; });
    else kids(a, 'next').concat(kids(a, 'end')).map(xy).forEach(function (p) { out.push([(p0[0] + p[0]) / 2, (p0[1] + p[1]) / 2], p); p0 = p; });
    return out;
  }
  //   circlesCheck(t, tol) -> t with every circle that no longer fits taken out (its members off it, or a line between
  //   neighbouring members off it, by more than tol, 1 by default), a member no longer in the file dropped from its list
  function circlesCheck(t, tol, opt) {
    var L = circlesOf(t, opt);
    if (!L.length) return t;
    var S = sbgn(t, opt), glyphOf = function (ref) { return S.portOf[ref] || ref; };
    var cls = function (id) { return S.glyph[id].el.getAttribute('class') || ''; }, proc = function (id) { return HUB.test(cls(id)) && !GATES.test(cls(id)); };
    var turned = function (id, C) {   // its ports (an arc at the glyph itself is read as its centre, as the converter reads it)
      var b = S.glyph[id].box, c = [b[0] + b[2] / 2, b[1] + b[3] / 2];
      return turnedAt(kids(S.glyph[id].el, 'port').map(function (q) { var p = xy(q); return [p[0] - c[0], p[1] - c[1]]; }), b, C);
    };
    var lines = Object.keys(S.arc).map(function (aid) {
      var a = S.arc[aid], s = glyphOf(a.getAttribute('source')), g = glyphOf(a.getAttribute('target'));
      return { s: s, g: g, mod: (proc(s) || proc(g)) && !/^(consumption|production)$/.test(a.getAttribute('class')), pts: function () { return drawnPts(a); } };
    });
    return keepFitting(L, tol, function (id) { return !!S.glyph[id]; }, cls, function (id) { return S.glyph[id].box; }, turned, lines, function (keep) { return setCircles(t, keep, opt); }, t);
  }
  // rule 4 for both formats: each circle kept while every member present sits on it within tol (1 by default) and every
  // line between neighbouring members (no member between them the shorter way round; a modifier at a process never
  // counts; a line an earlier circle in the list owns, between two members both circles share, is that circle's alone) follows it within 3 units (ltol: a circle written with antennas of 10 on processes placed by their side middles
  // has its lines 1.1 to 1.5 off; the editor lays them back along it at the next change); a member gone is left out of its list. write(keep) gives the text with the circles kept
  // refind(C, tol): the ids sitting on circle C, for a file whose tool renumbered its elements (yEd numbers nodes n0, n1, ...
  // on save): used when members are gone and as many are found on the circle; a circle whose members are all gone dropped
  function keepFitting(L, tol, has, cls, box, turned, lines, write, t, refind) {
    tol = tol == null ? 1 : tol;
    var TAU = 2 * Math.PI, keep = [], ch = false, ltol = Math.max(tol, 3), taken = [], before = {};   // before: the members of earlier circles (a crossing item is its main's: book/circles-spaces.md, rule 6), not checked again on a later one   // taken: the lines an earlier circle kept owns (a line between two members shared by two circles is the first one's, forgiving.md point 11)
    L.forEach(function (c) {
      var C = [c.x, c.y, c.r], ms = c.m.filter(has), off = function (p) { return Math.abs(Math.hypot(p[0] - C[0], p[1] - C[1]) - C[2]); };
      if (ms.length < c.m.length && refind) { var r = refind(C, tol); if (r.length === c.m.length) ms = r; }
      if (c.m.length && !ms.length) { ch = true; return; }
      if (ms.length !== c.m.length || ms.some(function (id, k) { return id !== c.m[k]; })) { c.m = ms; ch = true; }
      var prior = Object.assign({}, before), mark = function () { c.m.forEach(function (id) { before[id] = 1; }); };   // only a circle kept holds its members for later ones
      var fits = ms.filter(function (id) { return !prior[id]; }).every(function (id) { return onCircleOf(C, cls(id), box(id), tol, function (C2) { return turned(id, C2); }); });
      var A = {}, own = [];
      ms.forEach(function (id) { var b = box(id); A[id] = Math.atan2(b[1] + b[3] / 2 - C[1], b[0] + b[2] / 2 - C[0]); });
      lines.forEach(function (l) {   // its own lines: between neighbouring members, none of an earlier circle's
        var s = l.s, g = l.g;
        if (A[s] == null || A[g] == null || s === g || l.mod || taken.indexOf(l) >= 0) return;
        var a0 = A[s], d = ((A[g] - a0) % TAU + TAU) % TAU, cw = d <= Math.PI, span = cw ? d : TAU - d;
        if (!ms.some(function (j) { if (j === s || j === g) return false; var q = ((A[j] - a0) % TAU + TAU) % TAU; return cw ? q > 1e-6 && q < span - 1e-6 : q > TAU - span + 1e-6 && q < TAU - 1e-6; })) own.push(l);
      });
      if (fits) fits = own.every(function (l) { var P = l.pts(); return !P || P.every(function (p) { return off(p) <= ltol; }); });
      if (fits) { keep.push(c); taken = taken.concat(own); mark(); return; }
      // the file form (book/file-form.md): its members' centres on their rails, its lines straight; a member moved off
      // its rail in another tool let go; the circle kept while two members remain
      var on = ms.filter(function (id) { return prior[id] || railOff(C, cls(id), box(id)) <= RAIL_TOL; });
      if (on.length < 2) { ch = true; return; }
      if (on.length !== ms.length) { c.m = on; ch = true; }
      keep.push(c); taken = taken.concat(own); mark();
    });
    return ch ? write(keep) : t;
  }

  // The same circles on a GraphML map (book/make-a-circle-3.html, GraphML): the graph's own data, a custom property of
  // the graph as yEd keeps one (key attr.name Circles, for graph), one circle after another, its id, cx, cy, r
  // and member ids separated by spaces, the circles by "; ". Checked on opening as on an SBGN-ML map (graphmlCirclesCheck): a member's points on the circle, and
  // the lines between neighbouring members (a process's consumption and production, a line between molecules) along it
  var GCIRCLES = 'Circles';
  function gPropKey(G, name) { return kids(G.doc.documentElement, 'key').filter(function (k) { return k.getAttribute('attr.name') === name && k.getAttribute('for') === 'graph'; })[0] || null; }
  function gCircleKey(G) { return gPropKey(G, GCIRCLES); }
  function gCircleData(G, k) { var g = kids(G.doc.documentElement, 'graph')[0]; return g && k ? kids(g, 'data').filter(function (d) { return d.getAttribute('key') === k.getAttribute('id'); })[0] || null : null; }
  function graphmlCircles(t, opt) {
    if (t.indexOf('"' + GCIRCLES + '"') < 0) return [];
    var G = gml(t, opt), d = gCircleData(G, gCircleKey(G));
    return d ? ownText(d).split(';').map(function (s) {
      var w = s.trim().split(/\s+/), st = w.filter(function (x) { return /^step=/.test(x); })[0];   // the ring step as a word step=N after the members (no member id has =)
      return w.length >= 4 ? stepped({ id: w[0], x: F(w[1]), y: F(w[2]), r: F(w[3]), m: w.slice(4).filter(function (x) { return !/^step=/.test(x); }) }, st && st.slice(5)) : null;
    }).filter(function (c) { return c && c.id && isFinite(c.x) && isFinite(c.y) && c.r > 0; }) : [];
  }
  // the GraphML's circles as the SBGN-ML file t keeps them (circlesOf), so the renderer draws a circle's lines and its
  // processes' antennas along it (yrender rings)
  function circlesIn(t, g, opt) {
    if (t.indexOf('<circle') < 0 && g.indexOf('"' + GCIRCLES + '"') < 0) return g;
    var L = circlesOf(t, opt);
    return JSON.stringify(L) === JSON.stringify(graphmlCircles(g, opt)) ? g : setGraphmlCircles(g, L, opt);
  }
  function setGraphmlCircles(t, L, opt) { return setGraphProp(t, GCIRCLES, L.map(function (c) { return [c.id, num(c.x), num(c.y), num(c.r)].concat(c.m, c.step > 0 ? ['step=' + num(c.step)] : []).join(' '); }).join('; '), opt); }
  // a property of the graph as yEd keeps one (key attr.name name, for graph) set to the text v; '' takes it out
  function setGraphProp(t, name, v, opt) {
    var G = gml(t, opt), T = new Tags(t, G.doc), k = gPropKey(G, name), d = gCircleData(G, k), g = kids(G.doc.documentElement, 'graph')[0];
    if (!g) return t;
    if (!v) {   // none left: the data out, the key too when nothing else names it
      if (!d) return t;
      T.cut(d);
      if (Array.prototype.filter.call(G.doc.getElementsByTagNameNS(GNS, 'data'), function (x) { return x.getAttribute('key') === k.getAttribute('id'); }).length === 1) T.cut(k);
      return T.text();
    }
    if (d) {   // its content alone written again (yEd's xml:space and any other attribute kept)
      if (ownText(d) === v) return t;
      var s = T.at.get(d), e = T.end(d);
      T.ed.push(s[2] ? [s[0], e, t.slice(s[0], s[1]).replace(/\s*\/>$/, '>') + esc(v) + '</' + t.slice(s[0] + 1).match(/^[^\s/>]+/)[0] + '>'] : [s[1], t.lastIndexOf('<', e - 1), esc(v)]);
      return T.text();
    }
    var id = k && k.getAttribute('id');
    if (!k) {   // the key declared before the first key, as yEd lists a graph's property first
      var keys = kids(G.doc.documentElement, 'key'), taken = keys.map(function (q) { return q.getAttribute('id'); });
      for (var j = 0; taken.indexOf('d' + j) >= 0; j++);
      id = 'd' + j;
      var at0 = keys.length ? T.at.get(keys[0])[0] : T.at.get(g)[0];
      T.ed.push([at0, at0, '<key attr.name="' + name + '" attr.type="string" for="graph" id="' + id + '"/>\n' + (keys.length ? T.indent(keys[0]) : '  ')]);
    }
    var gs = T.at.get(g), dat = '<data key="' + id + '">' + esc(v) + '</data>';
    if (gs[2]) {   // an empty map's <graph .../>: opened to hold it
      var name = t.slice(gs[0] + 1).match(/^[^\s/>]+/)[0], ind = T.indent(g);
      T.ed.push([gs[0], gs[1], t.slice(gs[0], gs[1]).replace(/\s*\/>$/, '>') + '\n' + ind + '  ' + dat + '\n' + ind + '</' + name + '>']);
    } else T.ed.push([gs[1], gs[1], t.slice(gs[1]).match(/^\s*/)[0] + dat]);   // on a line of its own where the graph's first child is
    return T.text();
  }
  // the points other tools draw a line through: a yEd curve of straightness 0 its ends and the middles of its Curve
  // points with a quadratic piece between, else its straight pieces
  function gDrawnPts(G, id) {
    var L = lineAt(G, id);
    if (!L || !L.from || !L.to) return null;
    var out = [L.from];
    if (L.quad && L.s === 0 && L.pts.length) {
      var on = [L.from];
      for (var i = 0; i + 1 < L.pts.length; i++) on.push([(L.pts[i][0] + L.pts[i + 1][0]) / 2, (L.pts[i][1] + L.pts[i + 1][1]) / 2]);
      on.push(L.to);
      L.pts.forEach(function (q, k) { [0.25, 0.5, 0.75, 1].forEach(function (s) { out.push(bez(on[k], [q], on[k + 1], s)); }); });
      return out;
    }
    var p0 = L.from;
    L.pts.concat([L.to]).forEach(function (p) { out.push([(p0[0] + p[0]) / 2, (p0[1] + p[1]) / 2], p); p0 = p; });
    return out;
  }
  // The map's background image (imagesOf) in the editor's GraphML: the graph's property Background, its box as x y w h,
  // so the editor's shift out of negative places (graphml_edit shift) moves it with the glyphs and the writer puts the
  // box back into the file's element (backgroundOut); the file's href stays the file's
  var GBACK = 'Background';
  function backgroundBox(t, opt) {   // the box the file's element gives, or null
    if (t.indexOf('<background') < 0 && !/:background[\s/>]/.test(t)) return null;
    var q = imagesOf(t, opt)[0];
    return q && q.box ? q.box : null;
  }
  //   graphmlBackground(g) -> [x, y, w, h] the GraphML's property, or null
  function graphmlBackground(g, opt) {
    if (g.indexOf('"' + GBACK + '"') < 0) return null;
    var G = gml(g, opt), d = gCircleData(G, gPropKey(G, GBACK)), b = d ? ownText(d).trim().split(/\s+/).map(F) : [];
    return b.length === 4 && b.every(isFinite) && b[2] > 0 && b[3] > 0 ? b : null;
  }
  function backgroundIn(t, g, opt) {
    var b = backgroundBox(t, opt), v = b ? b.map(num).join(' ') : '';
    if (!b && g.indexOf('"' + GBACK + '"') < 0) return g;
    var now = graphmlBackground(g, opt);
    return now && v && now.map(num).join(' ') === v ? g : setGraphProp(g, GBACK, v, opt);
  }
  function backgroundOut(t, g, opt) {
    var b = graphmlBackground(g, opt), was = b && backgroundBox(t, opt);
    if (!was || was.map(num).join(' ') === b.map(num).join(' ')) return t;
    var S = sbgn(t, opt), d = drawingOf(S.doc), el = d && kids(d, 'background').filter(function (x) { return x.namespaceURI === DRW; })[0];
    if (!el) return t;
    var T = new Tags(t, S.doc);
    ['x', 'y', 'w', 'h'].forEach(function (k, i) { if (F(el.getAttribute(k)) !== b[i]) T.set(el, k, num(b[i])); });
    return T.text();
  }
  //   graphmlCirclesCheck(t, tol) -> t with every circle that no longer fits taken out, as circlesCheck
  function graphmlCirclesCheck(t, tol, opt) {
    var L = graphmlCircles(t, opt);
    if (!L.length) return t;
    var G = gml(t, opt), cls = function (id) { return classOfCfg(cfgOf(G.node[id].geo.parentNode)) || ''; }, hub = function (id) { return HUB.test(cls(id)) && !GATES.test(cls(id)); };
    var lines = Object.keys(G.edge).filter(function (eid) { return G.node[G.edge[eid].s] && G.node[G.edge[eid].t]; }).map(function (eid) {
      var e = G.edge[eid];
      return { s: e.s, g: e.t, mod: hub(e.t) && !hub(e.s) && headOf(e) !== 'none', pts: function () { return gDrawnPts(G, eid); } };
    });
    var turned = function (id, C) {   // its consumptions' and productions' ends at it (offsets from its centre), as the editor's tipAng
      return turnedAt(Object.keys(G.edge).map(function (eid) {
        var e = G.edge[eid], p = e.path; if (!p) return null;
        if (e.s === id) return [F(p.getAttribute('sx')) || 0, F(p.getAttribute('sy')) || 0];
        if (e.t === id && headOf(e) === 'none' && !hub(e.s)) return [F(p.getAttribute('tx')) || 0, F(p.getAttribute('ty')) || 0];
        return null;
      }), G.node[id].box, C);
    };
    var refind = function (C, tl) {   // the nodes on the circle (not compartments), in order round it
      var on = G.ids.filter(function (id) { var k = cls(id); return k && k !== 'compartment' && (onCircleOf(C, k, G.node[id].box, tl, function (C2) { return turned(id, C2); }) || railOff(C, k, G.node[id].box) <= RAIL_TOL); });   // the turned form, or the file form (its centre on its rail)
      var ang = function (id) { var b = G.node[id].box; return Math.atan2(b[1] + b[3] / 2 - C[1], b[0] + b[2] / 2 - C[0]); };
      return on.sort(function (a, b) { return ang(a) - ang(b); });
    };
    return keepFitting(L, tol, function (id) { return !!G.node[id]; }, cls, function (id) { return G.node[id].box; }, turned, lines, function (keep) { return setGraphmlCircles(t, keep, opt); }, t, refind);
  }

  // ---- Turned processes in the file (book/file-form.md): one form for every tool ----
  // A process on a circle of Make a circle or on its line (a bead) is drawn here turned, its antennas bent along the
  // circle and the circle's lines as arcs; the file holds the form other tools draw well, as plain SBGN: the process level
  // or upright, the nearer to its turn (exactly 45 degrees level), its centre where it is, its consumption and production
  // at the level tips, a modifier's end turned back with it; a circle's own lines straight, no bend points, aimed at a
  // molecule's centre. The circle record and the bead mark stay, and roundForm turns the members back on opening.
  //   flatForm(g) -> g in the file form; roundForm(g) -> g turned back (a circle in an earlier form left as it is)
  var RAIL_TOL = 2, RING_FOLLOW = Math.PI / 12;
  function procCls(cls) { return HUB.test(cls) && !GATES.test(cls); }
  function alongOf(b, phi) { return Math.abs(Math.sin(phi)) >= Math.abs(Math.cos(phi)) ? b[2] : b[3]; }   // a process's side along its circle at phi
  function railOff(C, cls, b) {   // how far a member's centre is from the circle it runs on (a process: its side middles on C)
    var c = [b[0] + b[2] / 2, b[1] + b[3] / 2], phi = Math.atan2(c[1] - C[1], c[0] - C[0]), d = Math.hypot(c[0] - C[0], c[1] - C[1]);
    if (!procCls(cls)) return Math.abs(d - C[2]);
    var s = alongOf(b, phi) / 2;
    return Math.abs(d - Math.sqrt(Math.max(0, C[2] * C[2] - s * s)));
  }
  function levelU(v) { var ax = Math.abs(v[0]), ay = Math.abs(v[1]); return ax >= ay * 0.9997 ? [v[0] >= 0 ? 1 : -1, 0] : [0, v[1] >= 0 ? 1 : -1]; }   // the nearer axis; 45 degrees (within a hundredth of a degree) level
  function gCls(G, id) { return classOfCfg(cfgOf(G.node[id].geo.parentNode)) || ''; }
  function gCentre(G, id) { var b = G.node[id].box; return [b[0] + b[2] / 2, b[1] + b[3] / 2]; }
  function ringLines(G, ms, C) {   // the circle's own lines: between neighbouring members (none between them the shorter way), a process's consumption and production only
    var A = {}, out = [], TAU = 2 * Math.PI;
    ms.forEach(function (id) { var c = gCentre(G, id); A[id] = Math.atan2(c[1] - C[1], c[0] - C[0]); });
    var flow = function (e, id, atEnd) { return !procCls(gCls(G, id)) || arcRole(G, e, id, atEnd) !== 'mod'; };
    Object.keys(G.edge).forEach(function (eid) {
      var e = G.edge[eid];
      if (A[e.s] == null || A[e.t] == null || e.s === e.t || !flow(e, e.s, false) || !flow(e, e.t, true)) return;
      var a = A[e.s], d = ((A[e.t] - a) % TAU + TAU) % TAU, cw = d <= Math.PI, span = cw ? d : TAU - d;
      var between = ms.some(function (j) { if (j === e.s || j === e.t) return false; var q = ((A[j] - a) % TAU + TAU) % TAU; return cw ? q > 1e-6 && q < span - 1e-6 : q > TAU - span + 1e-6 && q < TAU - 1e-6; });
      if (!between) out.push(eid);
    });
    return out;
  }
  function ringsOfG(G, t, opt) {   // [{ c, C, ms: member ids present, ids: its own lines }]; a line an earlier circle owns is not a later one's (a line between two shared members)
    var taken = {}, before = {};
    return graphmlCircles(t, opt).map(function (c) {
      var C = [c.x, c.y, c.r], all = c.m.filter(function (id) { return !!G.node[id]; }), ms = all.filter(function (id) { return !before[id]; });   // ms: its own; a member of an earlier circle (a crossing item) is that one's (book/circles-spaces.md, rule 6)
      var ids = ringLines(G, all, C).filter(function (eid) { return !taken[eid]; });
      ids.forEach(function (eid) { taken[eid] = 1; });
      all.forEach(function (id) { before[id] = 1; });
      return { c: c, C: C, ms: ms, ids: ids };
    });
  }
  function endsSet(T, G, E) {   // E: edge id -> { sx, sy, tx, ty } the ends to write, each attribute once
    Object.keys(E).forEach(function (eid) {
      var e = G.edge[eid], o = E[eid];
      ['sx', 'sy', 'tx', 'ty'].forEach(function (k, j) { if (o[k] != null && Math.abs(o[k] - e.off[j]) > 0.005) T.set(e.path, k, num(o[k])); });
    });
  }
  function endPut(E, eid, atEnd, p) { var o = E[eid] = E[eid] || {}; o[atEnd ? 'tx' : 'sx'] = p[0]; o[atEnd ? 'ty' : 'sy'] = p[1]; }
  // process pid saved along u: in and out at R from its centre, every other end turned round it by as much (face: at the
  // middle of the side facing its other node, as Make a circle places a modifier's end)
  function levelEndsOf(G, pid, R, E, uOf) {
    var A = arcsAt(G, pid), io = {};
    A.forEach(function (a) { if (a.role !== 'mod' && !io[a.role]) io[a.role] = offAt(a.e, a.atEnd); });
    var v = io['in'] && io.out ? [io.out[0] - io['in'][0], io.out[1] - io['in'][1]] : io.out ? io.out : io['in'] ? [-io['in'][0], -io['in'][1]] : null;
    if (!v || Math.hypot(v[0], v[1]) < 0.5) return;
    var u = uOf(v), r = R(u), dth = Math.atan2(u[1], u[0]) - Math.atan2(v[1], v[0]), cs = Math.cos(dth), sn = Math.sin(dth);
    A.forEach(function (a) {
      var p;
      if (a.role === 'in') p = [-r * u[0], -r * u[1]];
      else if (a.role === 'out') p = [r * u[0], r * u[1]];
      else { var o = offAt(a.e, a.atEnd); p = [o[0] * cs - o[1] * sn, o[0] * sn + o[1] * cs]; }   // a modifier's place turned with the process
      endPut(E, a.id, a.atEnd, p);
    });
  }
  function flatForm(t, opt) {
    var hasC = t.indexOf('"' + GCIRCLES + '"') >= 0, hasB = t.indexOf(BEAD) >= 0;
    if (!hasC && !hasB) return t;
    var G = gml(t, opt), R = hasC ? ringsOfG(G, t, opt) : [], line = [];
    R.forEach(function (r) { line = line.concat(r.ids); });
    var T = new Tags(t, G.doc), bent = false;   // 1. the circle's own lines straight
    line.forEach(function (eid) { var e = G.edge[eid], r = realizerEl(e.el); if (e.pts.length || (r && r.localName === 'QuadCurveEdge')) { reshape(T, G, eid, { pts: [], kinds: [], quad: false, s: 0 }); bent = true; } });
    if (bent) { t = T.text(); G = gml(t, opt); }
    var E = {}, done = {}, ol = opt && opt.beadEnds === 'outline';   // 2. the ends: processes level or upright, a circle line's end at a molecule at its centre
    R.forEach(function (r) {
      r.ms.forEach(function (id) {
        if (!procCls(gCls(G, id)) || done[id]) return;
        done[id] = 1;
        var b = G.node[id].box, L = antOfG(G, id, r.C);
        levelEndsOf(G, id, function (u) { return (u[0] ? b[2] : b[3]) / 2 + (ol ? 0 : L != null ? L : ANT); }, E, levelU);   // a GraphML map's on the square's outline: yEd draws no antenna
      });
    });
    if (hasB) G.ids.forEach(function (pid) {
      if (done[pid] || !beadOfR(G.node[pid].geo.parentNode)) return;
      var b = G.node[pid].box;
      levelEndsOf(G, pid, function (u) { return ol ? outlineAt(b[2], b[3], u) : beadReach(G, pid, opt); }, E, levelU);
    });
    R.forEach(function (r) {   // a circle line's end at a molecule: on its box's border facing the line's other end (a tip as saved, else that node's centre), so a tool placing it by the side it meets takes the facing side
      r.ids.forEach(function (eid) {
        var e = G.edge[eid];
        [false, true].forEach(function (atEnd) {
          var id = atEnd ? e.t : e.s, oid = atEnd ? e.s : e.t;
          if (procCls(gCls(G, id))) return;
          var c = gCentre(G, id), oc = gCentre(G, oid), o = E[eid] && E[eid][atEnd ? 'sx' : 'tx'] != null ? [E[eid][atEnd ? 'sx' : 'tx'], E[eid][atEnd ? 'sy' : 'ty']] : procCls(gCls(G, oid)) ? offAt(e, !atEnd) : [0, 0];
          var q = [oc[0] + o[0], oc[1] + o[1]], P = boxExit(G.node[id].box, c, q);
          endPut(E, eid, atEnd, [P[0] - c[0], P[1] - c[1]]);
        });
      });
    });
    T = new Tags(t, G.doc);
    endsSet(T, G, E);
    return T.text();
  }
  // the ends at process pid on circle C at angle phi, as Make a circle places them (editor circles.js procEnds): consumption
  // and production at the antenna tips, the consumption on the side its line comes from; a tip on the circle, its antenna's length of arc
  // past the side middle, where its antenna is bent (a side holding one of the circle's own lines ids, or a line leaving
  // within RING_FOLLOW of the circle there), else on the axis; a modifier's place turned with it
  function ringProcEnds(G, pid, C, ids, E) {
    var b = G.node[pid].box, p = gCentre(G, pid), phi = Math.atan2(p[1] - C[1], p[0] - C[0]), T = [-Math.sin(phi), Math.cos(phi)], N = [Math.cos(phi), Math.sin(phi)];
    var Lp = antOfG(G, pid, C); if (Lp == null) Lp = ANT;   // its own antenna (the file form's level ports, or the tips it has)
    var al = alongOf(b, phi), a = al / 2 + Lp, be = Math.asin(Math.min(1, al / 2 / C[2])) + Lp / C[2], o = Math.abs(T[0]) > 0.5 ? b[3] : b[2], sIn = 0, A = arcsAt(G, pid);
    var other = function (x) { var id = x.atEnd ? x.e.s : x.e.t; return G.node[id] ? gCentre(G, id) : null; };
    A.forEach(function (x) {
      if (sIn || (x.role !== 'in' && x.role !== 'out')) return;
      var q = other(x); if (!q) return;
      var d = (q[0] - p[0]) * T[0] + (q[1] - p[1]) * T[1];
      sIn = x.role === 'in' ? (d >= 0 ? 1 : -1) : (d >= 0 ? -1 : 1);
    });
    sIn = sIn || -1;
    var an = function (u, v) { return Math.acos(Math.max(-1, Math.min(1, (u[0] * v[0] + u[1] * v[1]) / (Math.hypot(u[0], u[1]) * Math.hypot(v[0], v[1]) || 1)))); };
    var tipAt = function (sg) { var th = phi + sg * be; return [C[0] + C[2] * Math.cos(th), C[1] + C[2] * Math.sin(th)]; };
    var follows = function (x, sg) {
      var tip = tipAt(sg), q = x.e.pts.length ? (x.atEnd ? x.e.pts[x.e.pts.length - 1] : x.e.pts[0]) : other(x);
      if (!q) return false;
      var d = [q[0] - tip[0], q[1] - tip[1]], ax = [sg * T[0], sg * T[1]], tg = [-(tip[1] - C[1]), tip[0] - C[0]];
      if (tg[0] * ax[0] + tg[1] * ax[1] < 0) tg = [-tg[0], -tg[1]];
      return Math.hypot(d[0], d[1]) >= 1 && an(d, tg) < an(d, ax) && an(d, tg) <= RING_FOLLOW;
    };
    var bentSide = {};
    A.forEach(function (x) { var sg = x.role === 'in' ? sIn : x.role === 'out' ? -sIn : 0; if (sg && !bentSide[sg] && (ids.indexOf(x.id) >= 0 || follows(x, sg))) bentSide[sg] = 1; });
    var was = {}, now = {}, mods = [];
    A.forEach(function (x) { if ((x.role === 'in' || x.role === 'out') && !was[x.role]) was[x.role] = offAt(x.e, x.atEnd); });
    A.forEach(function (x) {
      var to;
      if (x.role === 'in' || x.role === 'out') {
        var sg = x.role === 'in' ? sIn : -sIn;
        if (bentSide[sg]) { var tp = tipAt(sg); to = [tp[0] - p[0], tp[1] - p[1]]; } else to = [sg * a * T[0], sg * a * T[1]];
      } else { mods.push(x); return; }
      if (!now[x.role]) now[x.role] = to;
      endPut(E, x.id, x.atEnd, to);
    });
    // a modifier's place turned with the process, from its axis in the file (in to out) to the one just set; with no
    // axis known, on the side facing its source
    var axis = function (io) { return io['in'] && io.out ? [io.out[0] - io['in'][0], io.out[1] - io['in'][1]] : io.out ? io.out : io['in'] ? [-io['in'][0], -io['in'][1]] : null; };
    var v0 = axis(was), v1 = axis(now), ok = v0 && v1 && Math.hypot(v0[0], v0[1]) >= 0.5 && Math.hypot(v1[0], v1[1]) >= 0.5;
    var dth = ok ? Math.atan2(v1[1], v1[0]) - Math.atan2(v0[1], v0[0]) : 0, cs = Math.cos(dth), sn = Math.sin(dth);
    mods.forEach(function (x) {
      var to, f = offAt(x.e, x.atEnd);
      if (ok) to = [f[0] * cs - f[1] * sn, f[0] * sn + f[1] * cs];
      else { var q = other(x), qq = q ? [q[0] - p[0], q[1] - p[1]] : N, m = qq[0] * N[0] + qq[1] * N[1] >= 0 ? 1 : -1; to = [m * o / 2 * N[0], m * o / 2 * N[1]]; }
      endPut(E, x.id, x.atEnd, to);
    });
  }
  // a circle line's end at molecule id: where the circle leaves its box toward the line's other end (the shorter way round)
  function ringMolEnd(G, eid, atEnd, C, E) {
    var e = G.edge[eid], id = atEnd ? e.t : e.s, oid = atEnd ? e.s : e.t, TAU = 2 * Math.PI, c = gCentre(G, id), q = gCentre(G, oid);
    var a = Math.atan2(c[1] - C[1], c[0] - C[0]), d = ((Math.atan2(q[1] - C[1], q[0] - C[0]) - a) % TAU + TAU) % TAU, sg = d <= Math.PI + 0.01 ? 1 : -1;
    if (atEnd) sg = d >= Math.PI - 0.01 ? -1 : 1;
    var b = G.node[id].box, inB = function (th) { var x = C[0] + C[2] * Math.cos(a + sg * th), y = C[1] + C[2] * Math.sin(a + sg * th); return x >= b[0] && x <= b[0] + b[2] && y >= b[1] && y <= b[1] + b[3]; };
    var lo = 0, hi = Math.PI / 2;
    if (inB(hi)) return;
    for (var n = 0; n < 30; n++) { var mid = (lo + hi) / 2; if (inB(mid)) lo = mid; else hi = mid; }
    endPut(E, eid, atEnd, [C[0] + C[2] * Math.cos(a + sg * hi) - c[0], C[1] + C[2] * Math.sin(a + sg * hi) - c[1]]);
  }
  function roundForm(t, opt) {
    var hasC = t.indexOf('"' + GCIRCLES + '"') >= 0, hasB = t.indexOf(BEAD) >= 0;
    if (hasC) {
      var G = gml(t, opt), R = ringsOfG(G, t, opt).filter(function (r) {   // the circles in the file form or the present one: every member's centre on its rail
        return r.ms.length && r.ms.every(function (id) { return railOff(r.C, gCls(G, id), G.node[id].box) <= RAIL_TOL; });
      });
      if (R.length) {
        var E = {}, T = new Tags(t, G.doc);
        R.forEach(function (r) {
          r.ms.forEach(function (id) { if (procCls(gCls(G, id))) ringProcEnds(G, id, r.C, r.ids, E); });
          r.ids.forEach(function (eid) { var e = G.edge[eid]; [false, true].forEach(function (atEnd) { var id = atEnd ? e.t : e.s; if (!procCls(gCls(G, id))) ringMolEnd(G, eid, atEnd, r.C, E); }); });
        });
        endsSet(T, G, E);
        t = T.text();
        R.forEach(function (r) { if (r.ids.length) { var t2 = circle(t, r.ids, Object.assign({}, opt, { C: r.C })); if (t2) t = t2; } });
      }
    }
    return hasB ? beadsFit(t, null, opt) : t;
  }


  // A compartment's shape (book/oval-compartments.md): an oval is yEd's ellipse group in the GraphML (every realizer of
  // the group, open and closed) and, in the file, the glyph's extension <drawing xmlns=DRAWING shape="ellipse"/> (SBGN-ML
  // gives a compartment no shape; the specification lets it take any), as the converter reads and writes Node.oval. A
  // rectangle writes none. Written into every SBGN-ML file, as the arcs' drawing above.
  //   shape(g, id, oval) -> g with the compartment's shape set; ovalOfR(r) -> its realizer drawn as an oval
  function ovalOfR(r) { var sh = r && kid(r, 'Shape'); return !!sh && sh.getAttribute('type') === 'ellipse'; }
  function isComp(G, id) { return !!G.node[id] && cfgOf(G.node[id].geo.parentNode) === 'Compartment'; }
  function ownRealizers(n) {   // the node's own realizers (a group's open and closed ones), never those of the nodes inside it
    var out = [];
    kids(n, 'data').forEach(function (d) { kids(d).forEach(function (r) {
      if (r.namespaceURI !== YNS) return;
      if (r.localName !== 'ProxyAutoBoundsNode') { out.push(r); return; }
      kids(r, 'Realizers').forEach(function (rs) { out.push.apply(out, kids(rs)); });
    }); });
    return out;
  }
  function setShape(T, n, oval) {   // on each of its own realizers that has a shape
    ownRealizers(n).forEach(function (r) {
      var sh = kid(r, 'Shape');
      if (sh && (sh.getAttribute('type') === 'ellipse') !== oval) T.set(sh, 'type', oval ? 'ellipse' : 'roundrectangle');
    });
  }
  function shape(t, id, oval, opt) {
    var G = gml(t, opt);
    if (!isComp(G, id) || ovalOfR(G.node[id].geo.parentNode) === !!oval) return t;
    var T = new Tags(t, G.doc); setShape(T, G.node[id].el, !!oval); return T.text();
  }
  function shapeDrawings(g) { var out = []; kids(g, 'extension').forEach(function (x) { kids(x, 'drawing').forEach(function (d) { if (d.namespaceURI === DRAWING && d.getAttribute('shape') !== null) out.push(d); }); }); return out; }
  function fileOval(g) { return shapeDrawings(g).some(function (d) { return d.getAttribute('shape') === 'ellipse'; }); }
  function shapesOut(t, gtext, opt) {
    if (gtext.indexOf('"ellipse"') < 0 && !/\sshape\s*=/.test(t)) return t;   // no oval on either side: no parse
    var S = sbgn(t, opt), G = gml(gtext, opt), T = null;
    Object.keys(S.glyph).forEach(function (id) {
      var g = S.glyph[id].el;
      if (g.getAttribute('class') !== 'compartment' || !isComp(G, id)) return;
      var want = ovalOfR(G.node[id].geo.parentNode);
      if (want === fileOval(g)) return;
      T = T || new Tags(t, S.doc);
      var ds = shapeDrawings(g), pre = g.prefix ? g.prefix + ':' : '';
      if (!want) {   // a drawing holding the shape alone goes, and an extension holding nothing else with it
        ds.forEach(function (d) {
          var own = Array.prototype.filter.call(d.attributes, function (a) { return a.name !== 'shape' && a.name !== 'xmlns' && a.name.indexOf('xmlns:') !== 0; }).length;
          if (own) { T.unset(d, 'shape'); return; }
          var x = d.parentNode;
          if (kids(x).every(function (k) { return k === d; })) T.cut(x); else T.cut(d);
        });
        return;
      }
      var dw = kids(g, 'extension').map(function (x) { return kids(x, 'drawing').filter(function (d) { return d.namespaceURI === DRAWING; })[0]; }).filter(Boolean)[0];
      if (dw) { T.set(dw, 'shape', 'ellipse'); return; }
      var x0 = kids(g, 'extension')[0], d0 = '<drawing xmlns="' + DRAWING + '" shape="ellipse"/>', s0;
      if (x0 && (s0 = T.at.get(x0))[2]) { T.ed.push([s0[0], s0[1], '<' + pre + 'extension>' + d0 + '</' + pre + 'extension>']); return; }   // <extension/>
      if (x0) { var c = T.t.lastIndexOf('</', T.end(x0) - 1); T.ed.push([c, c, '  ' + d0 + '\n' + T.indent(x0)]); return; }   // before its end tag
      var first = kids(g).filter(function (k) { return k.localName !== 'notes'; })[0], ind = T.indent(first), p = T.at.get(first)[0];   // after its notes (libSBGN's order)
      T.ed.push([p, p, '<' + pre + 'extension>\n' + ind + '  ' + d0 + '\n' + ind + '</' + pre + 'extension>\n' + ind]);
    });
    return T ? T.text() : t;
  }
  function shapesIn(t, g, opt) {   // the GraphML's compartments shaped as the file says (a file changed elsewhere)
    if (g.indexOf('"ellipse"') < 0 && !/\sshape\s*=/.test(t)) return g;
    var S = sbgn(t, opt), G = gml(g, opt), T = null;
    Object.keys(S.glyph).forEach(function (id) {
      var el = S.glyph[id].el;
      if (el.getAttribute('class') !== 'compartment' || !isComp(G, id) || fileOval(el) === ovalOfR(G.node[id].geo.parentNode)) return;
      T = T || new Tags(g, G.doc); setShape(T, G.node[id].el, fileOval(el));
    });
    return T ? T.text() : g;
  }
  // the looks wanted put into the file's render styles: each glyph out of the styles naming it, into a plain style of its
  // fill, border and font (a named glyph or a gate only into a style stating its font size), the one most of
  // the map's glyphs of its class use; else a style made for it, with the attributes of its old style it does not set
  // (font family, text colour), its colours in the map's colour definitions; a style left naming nothing taken out. Returns
  // the render extension's text when it is new and the map an empty <map/> (write() puts it in with the glyphs made)
  function carried(old) {   // the attributes a glyph's old styles give that a look does not set (font family, font style)
    var at = {};
    old.forEach(function (st) { if (st.g) Array.prototype.forEach.call(st.g.attributes, function (a) { if (!/^(fill|stroke|stroke-width|font-size|font-color|font-weight)$/.test(a.localName || a.name) && !/^xmlns/.test(a.name)) at[a.name] = a.value; }); });
    return at;
  }
  function restyle0(S, T, St, looks, pre) {
    if (!looks.size) return;
    var St0 = St; St = St.filter(function (x) { return !x.img; }); St.defs = St0.defs; St.grads = St0.grads;   // an image style is no look: a colour change keeps the image (setImage)
    var lists = new Map(), made = {}, order = [], used = {};
    var cnt = function (x, cls) { return x.ids.filter(function (i) { return S.glyph[i] && S.glyph[i].el.getAttribute('class') === cls; }).length; };
    var all = S.doc.getElementsByTagName('*'), first = function (name) { for (var i = 0; i < all.length; i++) if (all[i].localName === name && !imgInfo(all[i].parentNode)) return all[i]; return null; };   // the images' render information is not the looks'
    Array.prototype.forEach.call(all, function (e) { if (av(e, 'id')) used[av(e, 'id')] = 1; });
    var fresh = function (base) { var k = 1; while (used[base + k]) k++; used[base + k] = 1; return base + k; };
    looks.forEach(function (o, id) {
      var old = [];   // every style naming it, in order (a later one's attributes win, as sbgnml.read takes them)
      St.forEach(function (st) { if (st.plain && st.ids.indexOf(id) >= 0) { old.push(st); lists.set(st, (lists.get(st) || st.ids.slice()).filter(function (x) { return x !== id; })); } });
      var arc = o.cls === 'arc';
      if ((arc && !o.line && !o.fill && o.width == null && !o.font) || o.drop) return;   // a line set back to black: out of the styles that coloured it
      var grad = !!o.fill && o.fill.indexOf('>') > 0, own = grad ? old.filter(function (st) { return st.has.fill && st.fill === o.fill; }).pop() : null;
      var raw = own ? own.raw : grad ? St.grads[o.fill] || null : null;   // a gradient: the glyph's own (another of the same two colours may differ), else the file's first with them
      var cand = St.filter(function (x) { return x.plain && x.fill === o.fill && (!grad || x.raw === raw) && (x.line === '#000000' ? null : x.line) === o.line && (o.width == null ? !x.has.width : (x.has.width ? x.width || 1 : o.cls === 'compartment' ? 2 : 1) === o.width) &&
        (x.font === o.font || (o.font == null && !(NAMED.test(o.cls) || GLT.test(o.cls)) && x.font == null)) && (fileLook([{ plain: true, ids: [0], has: x.has, text: x.text }], 0).text === (o.text || null)) && !!x.bold === !!o.bold && x.ids.every(function (i) { return !!S.arc[i] === arc; }) && (!o.whole || (x.has.width && x.has.font)); });   // arcs' styles and glyphs' apart; an icon's whole look (iconLooks) only in a style that gives its width and text size
      cand.sort(function (a, b) { return (b.font === o.font) - (a.font === o.font) || cnt(b, o.cls) - cnt(a, o.cls); });
      if (cand[0]) { lists.set(cand[0], (lists.get(cand[0]) || cand[0].ids.slice()).concat(id)); return; }
      var key = [arc, o.fill, raw, o.line, o.width, o.font, o.text || '', !!o.bold, JSON.stringify(carried(o.fresh ? [] : old))].join('\u0000');   // arcs' styles and glyphs' apart   // the same look and the same attributes kept: one style
      if (!made[key]) { made[key] = { o: o, raw: raw, old: o.fresh ? [] : old, ids: [] }; order.push(made[key]); }
      made[key].ids.push(id);
    });
    lists.forEach(function (ids, st) { if (ids.length) T.set(st.el, st.idName, ids.join(' ')); else T.cut(st.el); });   // a style left naming nothing taken out
    var lsEl = first('listOfStyles'), lcEl = first('listOfColorDefinitions'), defs = St.defs, mapEl = kids(S.doc.documentElement, 'map')[0], newRefs = {};
    // a colour definition the change left unused taken out (one a style used before, named by no style or other element
    // after it), so the file keeps no leftovers; one unused before stays as the file had it
    var tidy = function () {
      if (!lcEl) return;
      var isDef = function (v) { return Object.prototype.hasOwnProperty.call(defs, v); };
      var refs = function (el, into) { Array.prototype.forEach.call(el.getElementsByTagName('*'), function (e) { Array.prototype.forEach.call(e.attributes, function (a) { if (isDef(a.value)) into[a.value] = 1; }); }); };
      var before = {}, after = Object.assign({}, newRefs);
      St.forEach(function (st) { refs(st.el, before); var l = lists.get(st); if (!l || l.length) refs(st.el, after); });   // a style cut names nothing after
      Array.prototype.forEach.call(all, function (e) {   // any other element naming a colour (a background, a text colour)
        if (e.localName === 'colorDefinition' || e.localName === 'style') return;
        for (var u = e.parentNode; u; u = u.parentNode) if (u.localName === 'style' || u.localName === 'listOfColorDefinitions') return;
        Array.prototype.forEach.call(e.attributes, function (a) { if (isDef(a.value)) after[a.value] = 1; });
      });
      kids(lcEl, 'colorDefinition').forEach(function (d) { var i = av(d, 'id'); if (before[i] && !after[i]) T.cut(d); });
    };
    if (!order.length) { tidy(); return; }
    var rp = lsEl && lsEl.prefix ? lsEl.prefix + ':' : '', ap = St.some(function (x) { return x.idName.indexOf(':') > 0; }) ? rp : '', bi = lsEl ? T.indent(lsEl) : T.indent(mapEl) + '      ', colours = '', styles = '';
    var cid = function (v) {   // a colour's id in the map's definitions, one added when it has none
      if (v.indexOf('>') > 0) v = middle.apply(null, v.split('>'));   // a gradient the file lacks: its middle colour (no gradient is made)
      if (!lcEl && lsEl) return v;   // a map whose styles give their colours as values
      for (var k in defs) if (defs[k] && defs[k].toUpperCase().replace(/^(#[0-9A-F]{6})FF$/, '$1') === v) { newRefs[k] = 1; return k; }
      var i = fresh('color_e'); defs[i] = v;
      colours += '\n' + bi + '  <' + rp + 'colorDefinition ' + ap + 'id="' + i + '" ' + ap + 'value="' + v.toLowerCase() + '"/>';
      return i;
    };
    order.forEach(function (m) {
      var o = m.o, at = carried(m.old);
      at[ap + 'stroke'] = cid(o.line || '#000000');
      if (o.fill) at[ap + 'fill'] = m.raw || cid(o.fill);
      if (o.width != null) at[ap + 'stroke-width'] = num(o.width);   // a line's width only where its style gave one
      if (o.font) at[ap + 'font-size'] = num(o.font);
      if (o.text) at[ap + 'font-color'] = o.text.toLowerCase();   // a name's colour and bold as Newt writes them: the colour by value, as Newt reads no definition there
      if (o.bold) at[ap + 'font-weight'] = 'bold';
      styles += '\n' + bi + '  <' + rp + 'style ' + ap + 'id="' + fresh('style_e') + '" ' + ap + 'idList="' + m.ids.map(esc).join(' ') + '">\n' + bi + '    <' + rp + 'g' +
        Object.keys(at).map(function (k) { return ' ' + k + '="' + esc(at[k]) + '"'; }).join('') + '/>\n' + bi + '  </' + rp + 'style>';
    });
    var into = function (el, xml) {   // xml put at the end of el
      var s = T.at.get(el);
      if (s[2]) { T.ed.push([s[0], s[1], T.t.slice(s[0], s[1] - 2).replace(/\s+$/, '') + '>' + xml + '\n' + T.indent(el) + '</' + T.t.slice(s[0] + 1).match(/^[^\s/>]+/)[0] + '>']); return; }
      var e = T.t.lastIndexOf('</', T.end(el) - 1), ls = T.t.lastIndexOf('\n', e - 1);
      T.ed.push(/^\s*$/.test(T.t.slice(ls + 1, e)) ? [ls, ls, xml] : [e, e, xml + '\n' + T.indent(el)]);
    };
    tidy();
    if (lsEl) { if (colours) into(lcEl, colours); into(lsEl, styles); return; }
    var i0 = T.indent(mapEl) + '  ', R = 'http://www.sbml.org/sbml/level3/version1/render/version1';
    if (lcEl) {   // colour definitions but no styles yet: a list of styles beside them
      var lp = lcEl.prefix ? lcEl.prefix + ':' : '';
      if (colours) into(lcEl, colours);
      into(lcEl.parentNode, '\n' + T.indent(lcEl) + '<' + lp + 'listOfStyles>' + styles + '\n' + T.indent(lcEl) + '</' + lp + 'listOfStyles>');
      return;
    }
    // a map with no render extension yet: one written, as the converter writes it
    var info = '\n' + i0 + '  <renderInformation xmlns="' + R + '" id="renderInformation">\n' + i0 + '    <listOfColorDefinitions>' + colours + '\n' + i0 + '    </listOfColorDefinitions>\n' +
      i0 + '    <listOfStyles>' + styles + '\n' + i0 + '    </listOfStyles>\n' + i0 + '  </renderInformation>';
    var ext = kids(mapEl, 'extension')[0], imgs = ext && kids(ext).filter(imgInfo)[0];
    if (imgs) {   // before the images' render information: a tool reading the first finds the colours
      var a0 = T.at.get(imgs)[0], ls0 = T.t.lastIndexOf('\n', a0 - 1);
      if (/\S/.test(T.t.slice(ls0 + 1, a0))) ls0 = a0;   // not on a line of its own (a file written on one line): right before it, never before the line's start (the map's)
      T.ed.push([ls0, ls0, info]); return;
    }
    if (ext) { into(ext, info); return; }
    var block = '\n' + i0 + '<' + pre + 'extension>' + info + '\n' + i0 + '</' + pre + 'extension>';
    if (T.at.get(mapEl)[2]) return block;   // an empty <map/>: write() puts it in with the glyphs made
    var notes = kids(mapEl, 'notes')[0], at0 = notes ? T.end(notes) : T.at.get(mapEl)[1];
    T.ed.push([at0, at0, block]);
  }
  function drop(t, ids, opt, lost) {   // the file with the glyphs (state variables too) deleted in the editor taken out, and every arc at them; lost: the glyphs that lose a unit of information
    if (!ids.length) return t;   // nothing deleted: no parse
    var S = sbgn(t, opt), del = {}, T = null, arcs = ids.filter(function (id) { return !!S.arc[id]; });   // arcs: deleted on their own
    ids.forEach(function (id) {
      var g = S.glyph[id];
      if (!g) return;
      del[id] = 1;
      if (lost && g.el.getAttribute('class') === 'unit of information' && g.el.parentNode.getAttribute) lost[g.el.parentNode.getAttribute('id')] = 1;
      Array.prototype.forEach.call(g.el.getElementsByTagName('*'), function (c) { if (c.getAttribute('id')) del[c.getAttribute('id')] = 1; });
    });
    if (!Object.keys(del).length && !arcs.length) return t;
    T = new Tags(t, S.doc);
    ids.forEach(function (id) {   // only the outermost cut: a state variable or member deleted with its glyph goes with it (two overlapping cuts break the file)
      if (!S.glyph[id]) return;
      for (var up = S.glyph[id].el.parentNode; up && up.nodeType === 1; up = up.parentNode) if (up.localName === 'glyph' && del[up.getAttribute('id')]) return;   // a glyph's own ancestors only: the map's id may be a glyph's too
      T.cut(S.glyph[id].el);
    });
    Object.keys(S.arc).forEach(function (id) { var a = S.arc[id]; if (del[a.getAttribute('source')] || del[a.getAttribute('target')] || arcs.indexOf(id) >= 0) { del[id] = 1; T.cut(a); } });
    var cut = [], left = new Map();
    styles(S).forEach(function (st) {   // the render styles name no deleted glyph or arc (idList included); a style left naming none goes (an images' render information left empty too: cutStyles)
      var ri = imgInfoOf(st.el);
      if (ri && !left.has(ri)) left.set(ri, kids(kids(ri, 'listOfStyles')[0] || ri, 'style').length);
      var keep = st.ids.filter(function (x) { return !del[x]; });
      if (keep.length === st.ids.length) return;
      if (keep.length) T.set(st.el, st.idName, keep.join(' ')); else { cut.push(st.el); if (ri) left.set(ri, left.get(ri) - 1); }
    });
    cutStyles(T, cut, left);
    return T.text();
  }
  function svLabel(G, id, j, kind) { var L = G.node[id] && labelsOf(G, id); return L ? (L.icons.filter(function (x) { return x[1].kind === (kind || 'StateVariable'); })[j] || [])[0] : null; }
  function stateMove(t, id, j, rx, ry, opt, kind) {   // the j-th state variable (kind UnitOfInformation: unit) moved to rx, ry on its node's border (the editor's GraphML)
    var G = gml(t, opt), l = svLabel(G, id, j, kind);
    if (!l) return t;
    var T = new Tags(t, G.doc), p = l.getElementsByTagNameNS(YNS, 'SmartNodeLabelModelParameter')[0], b = G.node[id].box;
    T.set(p, 'nodeRatioX', repr(rx)); T.set(p, 'nodeRatioY', repr(ry));
    T.set(l, 'x', repr((0.5 + rx) * b[2] - F(l.getAttribute('width')) / 2)); T.set(l, 'y', repr((0.5 + ry) * b[3] - F(l.getAttribute('height')) / 2));
    return T.text();
  }
  // the j-th state variable deleted; opt.sbgn, the SBGN-ML file the GraphML is written into: one of the file's own is
  // named in the deleted-ids comment by its id, so write() takes out that element and no other (the GraphML holds the
  // file's remaining state variables first, in the file's order, then those made in the editor)
  function stateDelete(t, id, j, opt, kind) {   // kind UnitOfInformation: the j-th unit of information, the others spread again
    var unit = kind === 'UnitOfInformation', G = gml(t, opt), l = svLabel(G, id, j, kind);
    if (!l) return t;
    var T = new Tags(t, G.doc); T.cut(l); t = T.text();
    if (unit) t = respace(t, id, opt);
    var g = opt && opt.sbgn && sbgn(opt.sbgn, opt).glyph[id], del = gone(t);
    var left = g ? (unit ? unitsOf(g.el) : kids(g.el, 'glyph').filter(function (c) { return c.getAttribute('class') === 'state variable'; })).filter(function (c) { return del.indexOf(c.getAttribute('id')) < 0; }) : [];
    return j < left.length && left[j].getAttribute('id') ? goneMark(t, [left[j].getAttribute('id')]) : t;
  }
  // units of information (free text) on the top edge: spread evenly along it as graphml.write places them,
  // (k + 1) / (n + 1) of the width, again whenever one is added or deleted; a unit moved to another side stays there
  function uRatio(k, n) { return (k + 1) / (n + 1) - 0.5; }
  function respace(t, id, opt) {
    var G = gml(t, opt), n = G.node[id], L = n && labelsOf(G, id);
    if (!L) return t;
    var us = L.icons.filter(function (q) { var p = q[0].getElementsByTagNameNS(YNS, 'SmartNodeLabelModelParameter')[0]; return q[1].kind === 'UnitOfInformation' && p && Math.abs(F(p.getAttribute('nodeRatioY')) + 0.5) < 1e-6; }), T = new Tags(t, G.doc), b = n.box;
    us.forEach(function (q, k) {
      var l = q[0], p = l.getElementsByTagNameNS(YNS, 'SmartNodeLabelModelParameter')[0], rx = uRatio(k, us.length), set = function (el, a, v) { if (el.getAttribute(a) !== v) T.set(el, a, v); };
      set(p, 'nodeRatioX', repr(rx)); set(p, 'nodeRatioY', repr(-0.5));
      set(l, 'x', repr((0.5 + rx) * b[2] - F(l.getAttribute('width')) / 2)); set(l, 'y', repr(-F(l.getAttribute('height')) / 2));
    });
    return T.text();
  }
  function unit(t, id, value, opt) { return afIconSize(lookToIcon(unitsAtFile(withText(respace(state(atGone(t, id, opt), id, value, 0, -0.5, opt, 'UnitOfInformation'), id, opt), id, value, opt), id, opt), id, opt), id, opt); }
  // an activity's unit with no text given an icon to type in: its own look (SBGN unit look) taken by the icon, so the unit
  // keeps its colours through the text it is given (the file keeps them in the style naming the unit, write)
  function lookToIcon(t, id, opt) {
    var G = gml(t, opt), lk = G.node[id] && actOf(G, id) != null && !pdIn(G) ? unitLook(G, id) : null;
    if (!lk || !labelsOf(G, id).icons.some(function (x) { return x[1].kind === 'UnitOfInformation'; })) return t;
    var o = {};
    ['fill', 'line', 'width'].forEach(function (k) { if (lk[k] != null) o[k] = lk[k]; });
    return iconProps(setProps(t, id, { 'SBGN unit look': null }, opt), id, 0, 'UnitOfInformation', o, opt);
  }
  // after a unit of information is added, given a text or taken away, the writer writes every unit of the node again at
  // its box (fileIconSize: the map's usual unit size): each unit drawn at that size, its centre kept (an activity's unit, written as afUnitBox, aside)
  function unitsAtFile(t, id, opt) {
    if (!fileOf(opt)) return t;
    var G = gml(t, opt);
    if (!G.node[id] || actOf(G, id) != null) return t;
    var n = labelsOf(G, id).icons.filter(function (q) { return q[1].kind === 'UnitOfInformation'; }).length, M = mapIconSizes(G);   // M: the map's usual sizes before these units are written again (fileIconSize)
    for (var j = 0; j < n; j++) {
      G = gml(t, opt);
      var q = labelsOf(G, id).icons.filter(function (x) { return x[1].kind === 'UnitOfInformation'; })[j], tx = q[1].text || '', want = fileIconSize(G, tx, 'UnitOfInformation', null, M);
      if (Math.abs(F(q[0].getAttribute('width')) - want[0]) < 1e-6 && Math.abs(F(q[0].getAttribute('height')) - want[1]) < 1e-6 && q[1].size && Math.abs(q[1].size[0] - want[0]) < 1e-6) continue;
      var r = svIcon(t, tx, opt, q[1].font ? F(q[1].font) : smallOf(t, id, opt, G), 'UnitOfInformation', q[1].look, want, q[1].tcol); t = r[1];
      var G2 = gml(t, opt), q2 = labelsOf(G2, id).icons.filter(function (x) { return x[1].kind === 'UnitOfInformation'; })[j], box = G2.node[id].box, T = new Tags(t, G2.doc);
      var p = q2[0].getElementsByTagNameNS(YNS, 'SmartNodeLabelModelParameter')[0], rx = F(p.getAttribute('nodeRatioX')), ry = F(p.getAttribute('nodeRatioY'));
      T.set(q2[0], 'iconData', r[0]); T.set(q2[0], 'width', repr(want[0])); T.set(q2[0], 'height', repr(want[1]));
      T.set(q2[0], 'x', repr((0.5 + rx) * box[2] - want[0] / 2)); T.set(q2[0], 'y', repr((0.5 + ry) * box[3] - want[1] / 2));
      t = T.text();
    }
    return t;
  }
  // an activity's unit with no text is kept by the reader as its place alone (SBGN unit at, its centre on the box): once
  // its units change, its unit is set or it is resized, the file's unit is where the editor puts it, so the place goes
  function atGone(t, id, opt) { return propEl(gml(t, opt), id, 'SBGN unit at') ? setProps(t, id, { 'SBGN unit at': null }, opt) : t; }
  function withText(t, id, value, opt) {   // text given to an activity with no unit: its unit a protein's (SBGN-ML requires an entity beside the text), so the editing reads as the file written
    return value && actOf(gml(t, opt), id) === '' ? activity(t, id, 'macromolecule', opt) : t;
  }
  function unitValue(t, id, j, value, opt) { return afIconSize(unitsAtFile(withText(stateValue(atGone(t, id, opt), id, j, value, opt, 'UnitOfInformation'), id, value, opt), id, opt), id, opt); }
  // an activity's unit given a text or one to type in: its icon at the size and place write() gives the unit (afUnitBox)
  function afIconSize(t, id, opt) {
    var G = gml(t, opt), act = G.node[id] && !pdIn(G) ? actOf(G, id) : null, q = act != null ? labelsOf(G, id).icons.filter(function (x) { return x[1].kind === 'UnitOfInformation'; })[0] : null;
    var ub = q && afUnitBox(G.node[id].box, act, q[1].text || '');
    return ub ? afIcon(iconProps(t, id, 0, 'UnitOfInformation', { w: ub[2], h: ub[3] }, opt), id, opt) : t;
  }
  function unitDelete(t, id, j, opt) { return unitsAtFile(stateDelete(iconToLook(atGone(t, id, opt), id, j, opt), id, j, opt, 'UnitOfInformation'), id, opt); }
  // an activity's unit whose text is taken away (its icon deleted): the icon's fill, outline and width back to its own look
  // (SBGN unit look), as lookToIcon took them, so the unit keeps its colours with no text (write: the style naming it)
  function iconToLook(t, id, j, opt) {
    var G = gml(t, opt), q = j === 0 && G.node[id] && actOf(G, id) != null && !pdIn(G) ? labelsOf(G, id).icons.filter(function (x) { return x[1].kind === 'UnitOfInformation'; })[0] : null;
    if (!q || !q[1].el) return t;
    var c = iconLookOf(q[1]), al = lookG(G, id), lt = lookText({ fill: c.fill, line: c.line !== '#000000' && c.line !== (al.line || '#000000') ? c.line : null, width: Math.abs(c.width - 1) > 1e-6 && Math.abs(c.width - al.width) > 1e-9 ? c.width : null });
    var pl = propEl(G, id, 'SBGN unit look');
    return (pl ? ownText(pl).trim() : null) !== lt ? setProps(t, id, { 'SBGN unit look': lt }, opt) : t;
  }
  function unitMove(t, id, j, rx, ry, opt) { return stateMove(atGone(t, id, opt), id, j, rx, ry, opt, 'UnitOfInformation'); }
  // a multimer (Make multimer, Make macromolecule): yEd's two shapes, mcount 2 (graphml.write); the
  // count, if any, is a unit of information the reader types (N:3)
  var MCOUNT = '<y:Property class="java.lang.Integer" name="com.yworks.sbgn.style.mcount" value="2"/>', MULTI = /^(macromolecule|simple chemical|nucleic acid feature|complex)$/;
  // the auxiliary units SBGN PD allows (2.3.1, 2.3.2): a state variable on a macromolecule, a nucleic acid feature or a
  // complex (none on a simple chemical); a unit of information on those, a simple chemical, a perturbing agent and a
  // compartment; their multimers as themselves (yEd's configuration is the single glyph's)
  var SV_ON = /^(Macromolecule|NucleicAcidFeature|Complex)$/, UI_ON = /^(Macromolecule|NucleicAcidFeature|Complex|SimpleChemical|PerturbingAgent|Compartment)$/;
  function mcountOf(G, id) {
    var r = G.node[id] && G.node[id].geo.parentNode, sp = r && kid(r, 'StyleProperties');
    return sp ? kids(sp, 'Property').filter(function (p) { return p.getAttribute('name') === 'com.yworks.sbgn.style.mcount'; })[0] || null : null;
  }
  function isMulti(G, id) { var p = mcountOf(G, id); return !!p && p.getAttribute('value') !== '1'; }
  // an entity made another: macromolecule, simple chemical, nucleic acid feature or unspecified entity, as a
  // CellDesigner species' class is changed; its box, name, icons and lines kept, its multimer dropped where the new
  // class has none; write() writes the class
  var ENTITY = /^(macromolecule|simple chemical|nucleic acid feature|unspecified entity)$/;
  function entityKind(t, id, cls, opt) {
    var G = gml(t, opt), n = G.node[id], r = n && n.geo.parentNode;
    if (!r || !ENTITY.test(cls) || !ENTITY.test(classOfCfg(cfgOf(r)) || '') || cfgOf(r) === MAKE[cls]) return t;
    var T = new Tags(t, G.doc), p = !MULTI.test(cls) && mcountOf(G, id);
    T.set(r, 'configuration', 'com.yworks.sbgn.' + MAKE[cls]);
    if (p) T.cut(p);
    return T.text();
  }
  function multimer(t, id, on, opt) {
    var G = gml(t, opt), n = G.node[id];
    if (!n || isMulti(G, id) === !!on) return t;
    var T = new Tags(t, G.doc), p = mcountOf(G, id), r = n.geo.parentNode, sp = kid(r, 'StyleProperties');
    if (!on) { T.cut(p); return T.text(); }
    if (p) { T.set(p, 'value', '2'); return T.text(); }
    if (sp) { var s = T.at.get(sp); if (s[2]) T.ed.push([s[0], s[1], '<y:StyleProperties>' + MCOUNT + '</y:StyleProperties>']); else { var c = T.t.lastIndexOf('</', T.end(sp) - 1); T.ed.push([c, c, MCOUNT]); } }
    else { var c2 = T.t.lastIndexOf('</', T.end(r) - 1); T.ed.push([c2, c2, '<y:StyleProperties>' + MCOUNT + '</y:StyleProperties>']); }
    return T.text();
  }
  // the file's side, read as sbgnml.read reads it: a glyph's units of information (an empty one only off a biological
  // activity), their text, and whether the converter draws the glyph as a multimer (a count from N:x, else 2)
  function unitsOf(el) {
    var act = el.getAttribute('class') === 'biological activity';
    return kids(el, 'glyph').filter(function (c) { return c.getAttribute('class') === 'unit of information' && (unitText(c) || !act); });
  }
  function unitText(c) { var l = kid(c, 'label'); return l ? l.getAttribute('text') || '' : ''; }
  function fileMulti(el) { return drawnMulti(el.getAttribute('class') || '', unitsOf(el).map(unitText)); }
  function drawnMulti(cls, units) {   // sbgnml.read's count: the first N:x, else 2 for a multimer; above 1 drawn as a multimer
    if (!/ multimer$/.test(cls)) return false;
    var n = units.filter(function (u) { return /^N:\d+$/.test(u); })[0];
    return (n ? parseInt(n.slice(2), 10) : 2) > 1;
  }
  function uBoxAt(txt, b, rx, ry) { var uw = Math.max(3, txt.length) * 7; return [b[0] + (0.5 + rx) * b[2] - uw / 2, b[1] + (0.5 + ry) * b[3] - UNIT_H / 2, uw, UNIT_H]; }   // layout.decorations
  // a node's box set (a macromolecule or a simple chemical resized by its handles or its size typed):
  // the box written, its name kept centred, its state variables at their places on the border (yEd's ratios), and the
  // ends of its lines that are off its centre moved with the box in proportion, so a port on the border stays on it;
  // write() then scales what the SBGN-ML file's glyph carries the same way
  function resize(t, id, box, opt) {
    var G = gml(t, opt), n = G.node[id];
    if (!n) return t;
    var o = n.box, w = box[2], h = box[3], T = new Tags(t, G.doc);
    boxOn(T, G, id, box);
    scaleOn(T, G, id, o, box);
    if (!((Math.abs(o[2] - w) > 1e-9 || Math.abs(o[3] - h) > 1e-9) && actOf(G, id))) return T.text();
    var act = bareAct(G, id), own = act ? unitAtBox(G, id, o) : null, ab = act ? afUnitBox(o, act, '') : null;   // a unit with no text and a size of its own (not afUnitBox's): kept through the resize, its centre at afUnitBox's
    if (own && Math.abs(own[2] - ab[2]) < 0.5 && Math.abs(own[3] - ab[3]) < 0.5) own = null;
    var t2 = afIcon(T.text(), id, opt);
    if (!own) return t2;
    var nb = afUnitBox(box, act, '');
    return setProps(t2, id, { 'SBGN unit at': atText([nb[0] + nb[2] / 2 - own[2] / 2, nb[1] + nb[3] / 2 - own[3] / 2, own[2], own[3]], box) }, opt);
  }
  // node id's box set (geometry, its name centred, its icons at their places); noMain: its name left to setFont
  function boxOn(T, G, id, box, noMain) {
    var n = G.node[id], o = n.box, w = box[2], h = box[3];
    ['x', 'y', 'width', 'height'].forEach(function (k, j) { if (Math.abs(o[j] - box[j]) > 1e-9) T.set(n.geo, k, repr(box[j])); });
    var L = labelsOf(G, id);
    if (L.main && !noMain) { T.set(L.main, 'x', repr((w - F(L.main.getAttribute('width'))) / 2)); T.set(L.main, 'y', repr((h - F(L.main.getAttribute('height'))) / 2)); }
    L.icons.forEach(function (q) {
      var l = q[0], p = l.getElementsByTagNameNS(YNS, 'SmartNodeLabelModelParameter')[0];
      if (!p) return;
      T.set(l, 'x', repr((0.5 + F(p.getAttribute('nodeRatioX'))) * w - F(l.getAttribute('width')) / 2));
      T.set(l, 'y', repr((0.5 + F(p.getAttribute('nodeRatioY'))) * h - F(l.getAttribute('height')) / 2));
    });
  }
  // an activity's unit icon where write() puts the unit in the file after a resize or a unit set (afUnitBox), so the
  // GraphML draws as the converter draws the file written
  function afIcon(t, id, opt) {
    t = atGone(t, id, opt);
    var G = gml(t, opt), n = G.node[id], act = n ? actOf(G, id) : null;
    if (!act) return t;
    var q = labelsOf(G, id).icons.filter(function (x) { return x[1].kind === 'UnitOfInformation'; })[0], l = q && q[0];
    var p = l && l.getElementsByTagNameNS(YNS, 'SmartNodeLabelModelParameter')[0], B = n.box, ub = p && afUnitBox(B, act, q[1].text || '');
    if (!ub) return t;
    var T = new Tags(t, G.doc), rx = (ub[0] + ub[2] / 2 - B[0] - B[2] / 2) / B[2], ry = (ub[1] + ub[3] / 2 - B[1] - B[3] / 2) / B[3];
    T.set(p, 'nodeRatioX', repr(rx)); T.set(p, 'nodeRatioY', repr(ry));
    T.set(l, 'x', repr((0.5 + rx) * B[2] - F(l.getAttribute('width')) / 2)); T.set(l, 'y', repr((0.5 + ry) * B[3] - F(l.getAttribute('height')) / 2));
    return T.text();
  }
  // the ends of node id's lines that are off its centre moved with its box (o to box) in proportion, so a port on the
  // border stays on it: a glyph resized, a complex resized by its handles (scaleEnds: its box already written)
  function scaleEnds(t, id, o, box, opt) {
    var G = gml(t, opt);
    if (!G.node[id]) return t;
    var T = new Tags(t, G.doc);
    scaleOn(T, G, id, o, box);
    return T.text();
  }
  function scaleOn(T, G, id, o, box, Lfix) {   // Lfix: a process's or gate's antenna set to that length
    var w = box[2], h = box[3], hub = isHub(G, id);
    // an end that comes to lie within 1.5 of the line from the centre toward the line's next point is read by the
    // converter as aimed at the centre (sbgnml.at): set so here too, so the editor draws what the file will hold
    var kx = o[2] ? w / o[2] : 1, ky = o[3] ? h / o[3] : 1, c = centre(box);
    var endAt = function (gid, ox, oy) { var b = gid === id ? box : G.node[gid] && G.node[gid].box; return b ? [b[0] + b[2] / 2 + ox, b[1] + b[3] / 2 + oy] : null; };
    Object.keys(G.edge).forEach(function (k) {
      var e = G.edge[k];
      [[e.s, 'sx', 'sy', 0], [e.t, 'tx', 'ty', 2]].forEach(function (q) {
        if (q[0] !== id || (!e.off[q[3]] && !e.off[q[3] + 1])) return;
        var v = [e.off[q[3]] * kx, e.off[q[3] + 1] * ky], j = 2 - q[3], L = hub ? portLen(o, e.off[q[3]], e.off[q[3] + 1]) : null;
        if (L != null && Lfix != null) L = Lfix;
        if (L != null) v = Math.abs(e.off[q[3]]) >= Math.abs(e.off[q[3] + 1]) ? [Math.sign(e.off[q[3]]) * (w / 2 + L), 0] : [0, Math.sign(e.off[q[3] + 1]) * (h / 2 + L)];   // a process's or gate's port: its antenna as long as before (or Lfix)
        var aim = e.pts.length ? e.pts[q[3] ? e.pts.length - 1 : 0] : endAt(q[3] ? e.s : e.t, e.off[j], e.off[j + 1]);
        if (aim && L == null) {
          var u = [aim[0] - c[0], aim[1] - c[1]], n = Math.hypot(u[0], u[1]);
          if (n && Math.abs(u[0] * v[1] - u[1] * v[0]) / n <= 1.5 && u[0] * v[0] + u[1] * v[1] >= 0) v = [0, 0];
        }
        var r4 = function (x) { return Math.round(x * 10000) / 10000; };   // as write() puts the point in the file: the offset the converter reads back
        if (v[0] || v[1]) v = [r4(c[0] + v[0]) - c[0], r4(c[1] + v[1]) - c[1]];
        if (Math.abs(v[0] - e.off[q[3]]) < 1e-9 && Math.abs(v[1] - e.off[q[3] + 1]) < 1e-9) return;   // unchanged: as written
        T.set(e.path, q[1], repr(v[0])); T.set(e.path, q[2], repr(v[1]));
      });
    });
  }
  // the axis yrender gives a process or gate whose arcs give no port (its hub_ports): [in, out] as offsets from its
  // centre at antenna L, from where its arcs come from and go to; null with no arc
  function drawnPorts(G, id, b, L) {
    var c = centre(b), I = [], O = [], aim = function (e, end) { return e.pts.length ? e.pts[end ? e.pts.length - 1 : 0] : G.node[end ? e.s : e.t] ? centre(G.node[end ? e.s : e.t].box) : null; };
    Object.keys(G.edge).forEach(function (k) {
      var e = G.edge[k], p;
      if (e.t === id && headOf(e) === 'none' && (p = aim(e, true))) I.push(p);
      else if (e.s === id && (p = aim(e, false))) O.push(p);
    });
    var mean = function (q) { return [q.reduce(function (s, p) { return s + p[0]; }, 0) / q.length, q.reduce(function (s, p) { return s + p[1]; }, 0) / q.length]; };
    var spread = function (q, i) { var v = q.map(function (p) { return p[i]; }); return Math.max.apply(null, v) - Math.min.apply(null, v); }, v;
    if (isGate(G, id) && O.length) { var go = mean(O); v = [go[0] - c[0], go[1] - c[1]]; }
    else if (I.length) { var a = mean(I), z = O.length ? mean(O) : c; v = [z[0] - a[0], z[1] - a[1]]; }
    else if (O.length > 1) v = [spread(O, 0), spread(O, 1)];
    else if (O.length) v = [O[0][0] - c[0], O[0][1] - c[1]];
    else return null;
    var hz = Math.abs(v[0]) >= Math.abs(v[1]), k = (hz ? v[0] : v[1]) >= 0 ? 1 : -1, r = (hz ? b[2] : b[3]) / 2 + (L != null ? L : ANT);   // yrender's ANTENNA
    return [hz ? [-k * r, 0] : [0, -k * r], hz ? [k * r, 0] : [0, k * r]];
  }
  // the antenna of every process and gate of the map, { id: length }: the longest of its ports beyond its box, read from
  // its arcs' ends at them, else from the file's own ports (opt.sbgn: arcs read at the centre), else the one yrender
  // draws from its arcs (drawnPorts); one with no arc left out
  function antennas(t, opt) {
    var G = gml(t, opt), S = null, out = {}, ring = t.indexOf('"' + GCIRCLES + '"') >= 0 ? ringsOfG(G, t, opt) : [], bead = t.indexOf(BEAD) >= 0;
    G.ids.forEach(function (id) {   // a process on a circle or on its line: by its tips, level, turned or bent
      if (!isHub(G, id)) return;
      var C = ringOfG(ring, id);
      if (C || (bead && beadOfR(G.node[id].geo.parentNode))) { var L = antOfG(G, id, C); if (L != null) out[id] = L; }
    });
    Object.keys(G.edge).forEach(function (k) {
      var e = G.edge[k];
      [[e.s, 0], [e.t, 2]].forEach(function (q) {
        var id = q[0], L = isHub(G, id) ? portLen(G.node[id].box, e.off[q[1]], e.off[q[1] + 1]) : null;
        if (L != null && !(out[id] >= L) && !(ring.length && ringOfG(ring, id)) && !(bead && beadOfR(G.node[id].geo.parentNode))) out[id] = L;
      });
    });
    G.ids.forEach(function (id) {
      if (out[id] != null || !isHub(G, id)) return;
      var b = G.node[id].box, pp = opt && opt.sbgn ? hubPorts(G, id, null, true, S || (S = sbgn(opt.sbgn, opt))) : [null];
      if (!pp[0]) pp = drawnPorts(G, id, b, null) || [null];
      var L = pp[0] ? portLen(b, pp[0][0], pp[0][1]) : null;
      if (L != null) out[id] = L;
    });
    Object.keys(out).forEach(function (id) { out[id] = Math.round(out[id] * 100) / 100; });
    return out;
  }
  // processes, gates (and other glyphs) given a box, an antenna and a gate's letters' size in one reading of the text:
  // items [{ id, box (its new box, or none), ant (the antenna's length, or none: kept), letters (AND, OR, NOT's size, or
  // none) }]. A resize keeps every antenna as long as it was (scaleOn); a glyph with no port yet (its arcs at the centre)
  // gets its ports where the file has them, else where yrender draws them (drawnPorts), at the antenna asked: the
  // consumptions (a gate's inputs) on the port in, what leaves on the port out (on the nearer with nothing coming in, or
  // with the file's own ports).
  // write() gives the file's ports these places
  function fit(t, items, opt) {
    var G = gml(t, opt), T = new Tags(t, G.doc), S = null, ring = t.indexOf('"' + GCIRCLES + '"') >= 0 ? ringsOfG(G, t, opt) : [], bead = t.indexOf(BEAD) >= 0;
    items.forEach(function (it) {
      var n = G.node[it.id];
      if (!n) return;
      var id = it.id, o = n.box, nb = it.box || o, hub = isHub(G, id), moved = nb.some(function (v, j) { return Math.abs(v - o[j]) > 1e-9; });
      var letters = it.letters != null && GLT.test(classOfR(n.geo.parentNode) || '') && lookG(G, id).font !== it.letters ? it.letters : null;
      if (moved) boxOn(T, G, id, nb, letters != null);
      if (letters != null) setFont(T, G, id, letters, nb);
      var ports = hub && Object.keys(G.edge).some(function (k) { var e = G.edge[k]; return (e.s === id && portLen(o, e.off[0], e.off[1]) != null) || (e.t === id && portLen(o, e.off[2], e.off[3]) != null); });
      var L = hub && it.ant != null ? Math.max(it.ant, 1) : null;
      var C = hub && !moved && L != null ? ringOfG(ring, id) : null;
      if (hub && !moved && L != null && (C || (bead && beadOfR(n.geo.parentNode)))) {   // on a circle or on its line: each tip at L along its own way (the circle's lines laid again on commit, circles.js keep)
        var tips = arcsAt(G, id).filter(function (a) { return a.role !== 'mod'; }).map(function (a) { return [a, tipOf(o, offAt(a.e, a.atEnd), C)]; }).filter(function (q) { return q[1]; });
        if (tips.length) { tips.forEach(function (q) { setOff(T, q[0].e, q[0].atEnd, q[1].at(L)); }); return; }   // none (its ends at the centre or the outline): ports given as any process's below
      }
      if (moved || (ports && L != null)) scaleOn(T, G, id, o, nb, L);
      if (!hub || ports || L == null) return;
      var pp = opt && opt.sbgn ? hubPorts(G, id, null, true, S || (S = sbgn(opt.sbgn, opt))) : [null];
      var at = function (v) { return Math.abs(v[0]) >= Math.abs(v[1]) ? [Math.sign(v[0]) * (nb[2] / 2 + L), 0] : [0, Math.sign(v[1]) * (nb[3] / 2 + L)]; };
      var own = !!(pp[0] && pp[1]);
      pp = own ? [at(pp[0]), at(pp[1])] : drawnPorts(G, id, nb, L);
      if (!pp) return;
      var c = centre(nb), r4 = function (v) { return [Math.round((c[0] + v[0]) * 10000) / 10000 - c[0], Math.round((c[1] + v[1]) * 10000) / 10000 - c[1]]; };   // as write() puts the port in the file
      var ins = Object.keys(G.edge).some(function (k) { var e = G.edge[k]; return e.t === id && headOf(e) === 'none'; });
      Object.keys(G.edge).forEach(function (k) {
        var e = G.edge[k], v = null, a = null;
        if (e.t === id && headOf(e) === 'none' && !e.off[2] && !e.off[3]) { v = pp[0]; a = ['tx', 'ty']; }
        else if (e.s === id && !e.off[0] && !e.off[1]) {
          a = ['sx', 'sy']; v = pp[1];
          if (!ins || own) { var q = e.pts.length ? e.pts[0] : G.node[e.t] && centre(G.node[e.t].box), cc = centre(o); if (q && Math.hypot(cc[0] + pp[0][0] - q[0], cc[1] + pp[0][1] - q[1]) < Math.hypot(cc[0] + pp[1][0] - q[0], cc[1] + pp[1][1] - q[1])) v = pp[0]; }   // nothing coming in, or the file's own ports (a reversible process's products leave from both): the nearer port
        }
        if (!v) return;
        v = r4(v); T.set(e.path, a[0], repr(v[0])); T.set(e.path, a[1], repr(v[1]));
      });
    });
    return T.text();
  }
  function antenna(t, id, L, opt) { return fit(t, [{ id: id, ant: L }], opt); }   // every port of process or gate id at antenna L
  function remove(t, ids, opt) {   // nodes deleted in the editor's GraphML, a complex with its members, with every line at them; their ids kept for write()
    var G = gml(t, opt), T = new Tags(t, G.doc), del = {};
    ids.forEach(function (id) {
      if (!G.node[id]) return;
      del[id] = 1;
      Array.prototype.forEach.call(G.node[id].el.getElementsByTagNameNS(GNS, 'node'), function (m) { if (G.node[m.getAttribute('id')]) del[m.getAttribute('id')] = 1; });   // a complex's members go with it
    });
    Object.keys(del).forEach(function (id) {   // each element cut once: the outermost of what goes
      for (var p = G.node[id].el.parentNode; p && p.nodeType === 1; p = p.parentNode) if (p.localName === 'node' && del[p.getAttribute('id')]) return;
      T.cut(G.node[id].el);
    });
    Object.keys(G.edge).forEach(function (k) {
      var e = G.edge[k]; if (!del[e.s] && !del[e.t]) return;
      for (var p = e.el.parentNode; p && p.nodeType === 1; p = p.parentNode) if (p.localName === 'node' && del[p.getAttribute('id')]) return;   // inside a node cut already
      T.cut(e.el);
    });
    return goneMark(plainEmpty(T.text(), opt), Object.keys(del));
  }
  // a complex group left with no member (its last one deleted) made yEd's plain Complex again, as the converter writes an
  // empty complex (nodeXml: its name in the middle), so the editor draws what the file will hold and Delete takes it
  function plainEmpty(t, opt) {
    for (var pass = 0; pass < 1000; pass++) {
      var G = gml(t, opt), cid = G.ids.filter(function (id) {
        var n = G.node[id], g = kids(n.el, 'graph')[0];
        return cfgOf(n.geo.parentNode) === 'Complex' && g && !g.getElementsByTagNameNS(GNS, 'node').length;
      })[0];
      if (!cid) return t;
      var C = G.node[cid], r = C.geo.parentNode, T = new Tags(t, G.doc), raw = function (el) { return T.t.slice(T.at.get(el)[0], T.end(el)); }, B = C.box;
      var L = labelsOf(G, cid), name = L.main ? ownText(L.main) : '', fs = L.main ? F(L.main.getAttribute('fontSize')) || 14 : 14, c = labelBox(name, B[2], B[3], fs / 14);
      var label = '<y:NodeLabel alignment="center" autoSizePolicy="content" fontFamily="Dialog" fontSize="' + fs + '" fontStyle="plain" hasBackgroundColor="false" hasLineColor="false" height="' + repr(c[1]) +
        '" horizontalTextPosition="center" iconTextGap="4" modelName="internal" modelPosition="c" textColor="#000000" verticalTextPosition="bottom" visible="true" width="' + repr(c[0]) + '" x="' + repr(c[2]) +
        '" xml:space="preserve" y="' + repr(c[3]) + '" hasText="' + (name ? 'true' : 'false') + '"' + (name ? '>' + esc(name) + '</y:NodeLabel>' : '/>');
      var data = '<data key="ng">\n        <y:GenericNode configuration="com.yworks.sbgn.Complex">\n          <y:Geometry height="' + repr(B[3]) + '" width="' + repr(B[2]) + '" x="' + repr(B[0]) + '" y="' + repr(B[1]) + '"/>\n' +
        '          ' + (kid(r, 'Fill') ? raw(kid(r, 'Fill')) : '<y:Fill color="#FFFFFF" transparent="false"/>') + '\n          ' + (kid(r, 'BorderStyle') ? raw(kid(r, 'BorderStyle')) : '<y:BorderStyle color="#000000" type="line" width="1.0"/>') + '\n          ' + label +
        L.icons.map(function (q) { return raw(q[0]); }).join('') + '\n' + (isMulti(G, cid) ? '          <y:StyleProperties>\n            ' + MCOUNT + '</y:StyleProperties>\n' : '') + '        </y:GenericNode>\n      </data>';
      T.unset(C.el, 'yfiles.foldertype');
      T.ed.push([T.at.get(r.parentNode.parentNode.parentNode)[0], T.end(r.parentNode.parentNode.parentNode), data]);   // the data round ProxyAutoBoundsNode/Realizers
      T.cut(kids(C.el, 'graph')[0]);
      t = T.text();
    }
    return t;
  }
  // a process made another kind (the right-click menu's Make process, Make omitted process, Make
  // uncertain process): its sign written as its label, as graphml.write writes it
  function kind(t, id, cls, opt) {   // the sign at the template's 14 (graphml.write sets no font on a sign), its box at the map's font
    if (/^(and|or|not)$/.test(cls)) {   // a gate made another: AND, OR, NOT; the equivalence keeps its own rules (entities only)
      var Gg = gml(t, opt), ng = Gg.node[id], ins = Object.keys(Gg.edge).filter(function (k) { return Gg.edge[k].t === id; }).length;
      return ng && /^(and|or|not)$/.test(classOfR(ng.geo.parentNode) || '') && !(cls === 'not' && ins > 1) ? label(t, id, GATE[cls], opt) : t;   // a NOT has one input
    }
    if (!PROC.test(cls)) return t;
    var G0 = gml(t, opt), n0 = G0.node[id];   // never an association or dissociation (the node property SBGN class): not one the editor changes
    if (!n0 || kids(n0.el, 'data').some(function (d) { return /^(association|dissociation)$/.test(ownText(d).trim()); })) return t;
    t = label(t, id, SIGN[cls] || '', opt);
    var G = gml(t, opt), L = G.node[id] && labelsOf(G, id).main;
    if (!L || !SIGN[cls] || L.getAttribute('fontSize') === '14') return t;
    var T = new Tags(t, G.doc); T.set(L, 'fontSize', '14'); return T.text();
  }
  // ---------- arcs ----------
  // An arc made in the editor is an edge of its GraphML as graphml.write writes one from yed.graphml's template: its
  // arrowhead the class (graphml.ARROW), its end at an entity on the centre (0, 0), its end at a process on the port, so
  // yrender draws the antennas from it. write() puts the arc into the SBGN-ML file, its process end named the port (a
  // bare process gets its two ports and its orientation then), and graphml() makes the edge again from the file.
  // graphml.py's ARROW (its master), by SBGN class
  var ARROW = { consumption: 'none', production: 'delta', catalysis: 'white_circle', inhibition: 't_shape', modulation: 'white_diamond',
                stimulation: 'white_delta', 'necessary stimulation': 'white_delta_bar', 'logic arc': 'none', 'equivalence arc': 'none' };
  // Activity Flow's influences, drawn with the arrowheads of the modulations they read as (sbgnml.HEAD); after them, so
  // an arrowhead reads back as the PD class (headClass), named again by AF_ARC where the map is Activity Flow
  var AF_ARC = { stimulation: 'positive influence', inhibition: 'negative influence', modulation: 'unknown influence' }, PD_ARC = {};
  Object.keys(AF_ARC).forEach(function (k) { PD_ARC[AF_ARC[k]] = k; ARROW[AF_ARC[k]] = ARROW[k]; });
  function edgeXml(id, s, t, off, head, pts, ind, round, curve) {   // graphml.write's edge (pretty printed as lxml writes it); round: its bends rounded; curve: a straightness, yEd's Quadratic curve (no bend style), as sbgnml_read writes a curved arc
    var i1 = ind + '  ', i2 = i1 + '  ', i3 = i2 + '  ', quad = curve !== null && curve !== undefined, rz = quad ? 'QuadCurveEdge' : 'PolyLineEdge';
    return '<edge id="' + esc(id) + '" source="' + esc(s) + '" target="' + esc(t) + '">\n' + i1 + '<data key="eg">\n' + i2 + '<y:' + rz + (quad ? ' straightness="' + repr(curve) + '"' : '') + '>\n' + i3 +
      '<y:Path sx="' + repr(off[0]) + '" sy="' + repr(off[1]) + '" tx="' + repr(off[2]) + '" ty="' + repr(off[3]) + '"' +
      (pts.length ? '>' + pts.map(function (p) { return '<y:Point x="' + repr(p[0]) + '" y="' + repr(p[1]) + '"/>'; }).join('') + '</y:Path>' : '/>') + '\n' + i3 +
      '<y:LineStyle color="#000000" type="line" width="1.0"/>\n' + i3 + '<y:Arrows source="none" target="' + head + '"/>\n' + (quad ? '' : i3 + '<y:BendStyle smoothed="' + (round ? 'true' : 'false') + '"/>\n') + i2 +
      '</y:' + rz + '>\n' + i1 + '</data>\n' + ind + '</edge>';
  }
  function edgesIn(t, G, list) {   // the edges ([id, s, t, off, head, pts, rounded, curve]) put after the last edge of the map's graph
    var T = new Tags(t, G.doc), graph = kids(G.doc.documentElement, 'graph')[0], es = kids(graph, 'edge'), last = es[es.length - 1];
    var ind = last ? T.indent(last) : T.indent(graph) + '  ', xml = list.map(function (q) { return edgeXml(q[0], q[1], q[2], q[3], q[4], q[5], ind, q[6], q[7]); });
    var s = T.at.get(graph);
    if (s[2]) T.ed.push([s[0], s[1], T.t.slice(s[0], s[1] - 2) + '>\n' + ind + xml.join('\n' + ind) + '\n' + T.indent(graph) + '</graph>']);
    else if (last) { var e = T.end(last); T.ed.push([e, e, '\n' + ind + xml.join('\n' + ind)]); }
    else { var c = T.t.lastIndexOf('</', T.end(graph) - 1); T.ed.push([c, c, xml.join('\n' + ind) + '\n' + T.indent(graph)]); }
    return T.text();
  }
  function headOf(e) { var a = e.el.getElementsByTagNameNS(YNS, 'Arrows')[0]; return a ? a.getAttribute('target') || 'none' : 'none'; }
  // the two ports of a process, from its centre: where its arcs have them (a consumption's end the port in, a production's
  // start the port out; a missing one mirrored), else on the axis toward `toward` (the first arc's other end), as yrender
  // puts antennas (the nearer of horizontal or vertical, side / 2 + the antenna out: antFor); [in, out]
  function isGate(G, id) { return /\.Operator$/.test(G.node[id].geo.parentNode.getAttribute('configuration') || ''); }
  function hubPorts(G, pid, toward, asIn, S, opt) {   // S: the SBGN-ML file read, for its ports; opt.ant: the antenna for ports worked out
    var n = G.node[pid], b = n.box, c = centre(b), pin = null, pout = null, near = opt && opt.near || 1e-9, nz = function (x, y) { return Math.abs(x) > near || Math.abs(y) > near; };   // opt.near: an end this close to the centre read as at it
    Object.keys(G.edge).forEach(function (k) {
      var e = G.edge[k], h = headOf(e);
      if (e.t === pid && h === 'none' && nz(e.off[2], e.off[3]) && !pin) pin = [e.off[2], e.off[3]];
    });
    Object.keys(G.edge).forEach(function (k) {   // a production from the port in (a reversible process) is not the port out
      var e = G.edge[k];
      if (e.s === pid && nz(e.off[0], e.off[1]) && !pout && !(pin && Math.abs(e.off[0] - pin[0]) < 1 && Math.abs(e.off[1] - pin[1]) < 1)) pout = [e.off[0], e.off[1]];
    });
    var f = !pin && !pout && S && S.glyph[pid], fp = f ? kids(f.el, 'port') : [];
    if (fp.length >= 2) {   // the file's own ports (its arcs at them read as the centre): the one its consumptions end at is in
      var ids = fp.map(function (q) { return q.getAttribute('id'); }), fc = centre(f.box), k0 = 0;
      Object.keys(S.arc).forEach(function (k) { var a = S.arc[k], j = ids.indexOf(a.getAttribute('target')); if (j >= 0 && flux(a) && !k0) k0 = j + 1; });
      var o = function (q) { var P = xy(q); return [P[0] - fc[0], P[1] - fc[1]]; };
      pin = o(fp[k0 ? k0 - 1 : 0]); pout = o(fp[k0 === 2 ? 0 : 1]);
    }
    if (!pin && !pout && toward) {
      var dx = toward[0] - c[0], dy = toward[1] - c[1], hz = Math.abs(dx) >= Math.abs(dy);
      // a modulation drawn to the bare process first holds a side: the antennas go along the other axis
      if (heldAxis(G, pid) === hz) hz = !hz;
      var side = hz ? b[2] : b[3], r = side / 2 + antFor(opt, isGate(G, pid));
      var p = hz ? [(dx >= 0 ? 1 : -1) * r, 0] : [0, (dy >= 0 ? 1 : -1) * r];
      if (asIn) pin = p; else pout = p;
    }
    if (!pin && pout) pin = [-pout[0], -pout[1]];
    if (!pout && pin) pout = [-pin[0], -pin[1]];
    var r4 = function (v) { return v && [Math.round((c[0] + v[0]) * 10000) / 10000 - c[0], Math.round((c[1] + v[1]) * 10000) / 10000 - c[1]]; };   // as write() puts the port in the file: the offset the converter reads back
    return [r4(pin), r4(pout)];
  }
  // the axis the modulations of process pid hold (true: they come in on the left or right), null when they hold none or
  // both: each modulation's end, or where it comes from when its end is at the centre
  function heldAxis(G, pid) {
    var c = centre(G.node[pid].box), held = Object.keys(G.edge).map(function (k) { return G.edge[k]; }).filter(function (e) { return e.t === pid && G.node[e.s] && MODS.test(headClass(headOf(e)) || ''); }).map(function (e) {
      var b = G.node[pid].box, x = Math.abs(e.off[2]) / (b[2] / 2 || 1), y = Math.abs(e.off[3]) / (b[3] / 2 || 1);
      if (x > 0.5 && y > 0.5) return null;   // at a corner: beside either axis, so it holds none
      if (Math.abs(e.off[2]) > 1e-9 || Math.abs(e.off[3]) > 1e-9) return Math.abs(e.off[2]) >= Math.abs(e.off[3]);
      var f = centre(G.node[e.s].box); return Math.abs(f[0] - c[0]) >= Math.abs(f[1] - c[1]);
    }).filter(function (h) { return h !== null; });
    return held.length && held.every(function (h) { return h === held[0]; }) ? held[0] : null;
  }
  // an arc from glyph s to glyph t, id given: a consumption
  // from an entity into a process, a production from a process to an entity, a logic arc into a gate (from an entity, or a
  // gate's port out) or out of an equivalence to an entity, a modulation (catalysis, stimulation, inhibition, necessary
  // stimulation, modulation) from an entity or a gate's port out to a process or a phenotype. An end at a process or gate
  // on its port (the axis guessed by the first arc, re-guessed by the second), a modulation's end at a process the middle of
  // the side off its antennas that faces where it comes from, an entity's end at its centre. opt.sbgn, the SBGN-ML text: a
  // process's own ports
  var sLast = [null, null], MODS = /^(catalysis|stimulation|inhibition|modulation|necessary stimulation)$/;
  function connect(t, id, s, tg, cls, opt) {
    var G = gml(t, opt);
    if (!G.node[s] || !G.node[tg] || !ARROW[cls]) return t;
    if (ARROW[cls] === 'none' && isTag(G, s) && !isTag(G, tg)) { var sw = s; s = tg; tg = sw; }   // a line at a tag: an equivalence arc, from the entity
    var off = [0, 0, 0, 0], cfg = function (x) { return G.node[x].geo.parentNode.getAttribute('configuration') || ''; };
    var hub = function (x) { return /\.(Process|Operator)$/.test(cfg(x)); };
    var S = opt && opt.sbgn ? (sLast[0] === opt.sbgn ? sLast[1] : (sLast = [opt.sbgn, sbgn(opt.sbgn, opt)])[1]) : null;   // read once for the arcs of one step (only read, never edited)
    var own = function (x) { return !!(S && S.glyph[x] && kids(S.glyph[x].el, 'port').length >= 2); };
    // the hub ends on their ports: the source's port out (a production, a gate's output), the target's port in (a
    // consumption, a gate's input)
    [[s, tg, false, cls === 'production' || cls === 'logic arc' || MODS.test(cls)], [tg, s, true, cls === 'consumption' || cls === 'logic arc']].forEach(function (q) {
      var pid = q[0], other = q[1], asIn = q[2];
      if (!q[3] || !hub(pid)) return;
      var re = !own(pid) ? reguess(t, G, pid, other, asIn, opt) : null;   // a process or gate without the file's own ports
      if (re) { t = re; G = gml(t, opt); }
      var pp = hubPorts(G, pid, centre(G.node[other].box), asIn, S, opt);
      if (asIn) { off[2] = pp[0][0]; off[3] = pp[0][1]; } else { off[0] = pp[1][0]; off[1] = pp[1][1]; }
    });
    if (MODS.test(cls) && /\.Process$/.test(cfg(tg))) {   // a modulation at a process: the middle of a side off the antennas
      var b = G.node[tg].box, c = centre(b), from = centre(G.node[s].box);
      from = [from[0] + off[0], from[1] + off[1]];
      var pp2 = hubPorts(G, tg, null, true, S), ax = pp2[0] ? (Math.abs(pp2[0][0]) >= Math.abs(pp2[0][1]) ? 'h' : 'v') : null;
      var dx = from[0] - c[0], dy = from[1] - c[1], vert = ax ? ax === 'h' : Math.abs(dy) > Math.abs(dx);   // on the top or bottom side
      var v = vert ? [0, (dy >= 0 ? 1 : -1) * b[3] / 2] : [(dx >= 0 ? 1 : -1) * b[2] / 2, 0];
      var u = [from[0] - c[0], from[1] - c[1]], n = Math.hypot(u[0], u[1]);
      if (n && Math.abs(u[0] * v[1] - u[1] * v[0]) / n <= 1.5 && u[0] * v[0] + u[1] * v[1] >= 0) v = [0, 0];   // on the line to the centre: read so by the converter (sbgnml.at)
      else v = [Math.round((c[0] + v[0]) * 10000) / 10000 - c[0], Math.round((c[1] + v[1]) * 10000) / 10000 - c[1]];   // as write() puts it in the file
      off[2] = v[0]; off[3] = v[1];
    }
    return edgesIn(t, G, [[id, s, tg, off, ARROW[cls], []]]);
  }
  // the second link re-guesses the axis (with both links known; a placing done by hand
  // is kept): a process with one consumption or production whose port still lies on the side the
  // first arc's guess gives (so not turned by hand, nor a file's own placing) is set again along the pull of both ends,
  // from the mean of what goes in to the mean of what comes out, the nearer of horizontal or vertical; the first arc's
  // end moved to its new port. The text with that change, or null when nothing is re-guessed
  function reguess(t, G, pid, other, asIn, opt) {
    var gate = /\.Operator$/.test(G.node[pid].geo.parentNode.getAttribute('configuration') || '');   // a gate's output: any arc out of it
    var flux = Object.keys(G.edge).map(function (k) { return G.edge[k]; }).filter(function (e) {
      return (e.t === pid && headOf(e) === 'none') || (e.s === pid && (gate || headOf(e) === 'delta'));
    });
    if (flux.length !== 1) return null;
    var e = flux[0], eIn = e.t === pid, o = eIn ? [e.off[2], e.off[3]] : [e.off[0], e.off[1]], b = G.node[pid].box, c = centre(b);
    if (Math.abs(o[0]) < 1e-9 && Math.abs(o[1]) < 1e-9) return null;   // at the centre: the file's own ports, kept
    var far = centre(G.node[eIn ? e.s : e.t].box), side = function (v) { return Math.abs(v[0]) >= Math.abs(v[1]) ? (v[0] >= 0 ? 'E' : 'W') : (v[1] >= 0 ? 'S' : 'N'); };
    if (side(o) !== side([far[0] - c[0], far[1] - c[1]])) return null;   // turned by hand, or placed so by the file: kept
    if (eIn === asIn) return null;   // one in and one out only: two of a kind keep the first guess (else two productions turn across their flow)
    var A = eIn ? far : centre(G.node[other].box), B = eIn ? centre(G.node[other].box) : far, dx = B[0] - A[0], dy = B[1] - A[1];
    if (Math.abs(dx) < 1e-9 && Math.abs(dy) < 1e-9) return null;
    var Lnow = portLen(b, o[0], o[1]);   // the antenna it has (one set in Properties kept): only the axis is guessed again
    var hz = Math.abs(dx) >= Math.abs(dy), k = (hz ? dx : dy) >= 0 ? 1 : -1, r = (hz ? b[2] : b[3]) / 2 + (Lnow != null ? Lnow : antFor(opt, gate));
    if (!gate && heldAxis(G, pid) === hz) return null;   // the antennas never onto a side a modulation holds
    var pout = hz ? [k * r, 0] : [0, k * r], want = eIn ? [-pout[0], -pout[1]] : pout;
    want = [Math.round((c[0] + want[0]) * 10000) / 10000 - c[0], Math.round((c[1] + want[1]) * 10000) / 10000 - c[1]];   // as hubPorts rounds
    if (Math.abs(want[0] - o[0]) < 1e-6 && Math.abs(want[1] - o[1]) < 1e-6) return null;
    var T = new Tags(t, G.doc), a = eIn ? ['tx', 'ty'] : ['sx', 'sy'];
    T.set(e.path, a[0], repr(want[0])); T.set(e.path, a[1], repr(want[1]));
    if ((Math.abs(o[0]) >= Math.abs(o[1])) !== hz) Object.keys(G.edge).forEach(function (k) {   // the axis turned a quarter: a modifier's end on a side off the antennas turned with it, as Turn process does
      var m = G.edge[k];
      if (m === e) return;
      [[m.t === pid, 2, ['tx', 'ty']], [m.s === pid, 0, ['sx', 'sy']]].forEach(function (q) {
        var x = m.off[q[1]], y = m.off[q[1] + 1];
        if (!q[0] || (Math.abs(x) < 1e-9 && Math.abs(y) < 1e-9)) return;
        T.set(m.path, q[2][0], repr(-y * b[2] / b[3])); T.set(m.path, q[2][1], repr(x * b[3] / b[2]));   // on the side it turns to (a glyph not square: scaled to it)
      });
    });
    return T.text();
  }
  // a process made reversible (Make reversible, as on CellDesigner reactions): each consumption turned into a production
  // leaving from the same port (the line reversed: its ends, its bend points, its colour and width kept), so the process
  // has productions on both sides, as SBGN draws a reversible process (only with a production already: else the reaction
  // would be drawn backwards); made irreversible: the productions on the port-in side (the file's port .1 where it has
  // its own ports) turned back into consumptions (at least one production stays). Lines between entities only, never
  // a gate's. The new arcs carry the line's colour, width and dash, not the file arc's notes or annotation. ids: one new edge id for each arc turned (the
  // old ids marked deleted for write()). reversibility(g, id) -> null for no process, else { can: the consumptions
  // Make reversible would turn, rev: the productions on the port-in side Make irreversible would turn back }
  function fluxAt(G, pid) {   // [consumptions, productions] of process pid: its lines from and to entities, never a gate's or another process's
    if (!G.ends) {   // every line by its ends, once per read: a question over every process reads the lines once
      G.ends = { s: {}, t: {} };
      Object.keys(G.edge).forEach(function (k) { var e = G.edge[k]; (G.ends.s[e.s] = G.ends.s[e.s] || []).push(e); (G.ends.t[e.t] = G.ends.t[e.t] || []).push(e); });
    }
    var ent = function (x) { return G.node[x] && !/\.(Process|Operator)$/.test(G.node[x].geo.parentNode.getAttribute('configuration') || ''); };   // an entity, not a gate or another process
    return [(G.ends.t[pid] || []).filter(function (e) { return headOf(e) === 'none' && ent(e.s); }), (G.ends.s[pid] || []).filter(function (e) { return headOf(e) === ARROW.production && ent(e.t); })];
  }
  // the port-in side: on its line, its line in; off it, the file's own ports (.1), else the ports its ends give. b: the
  // process's place on its line (undefined: the mark its file holds; null: read as off its line)
  function revSides(G, pid, opt, b) {   // [consumptions, productions on the port-in side, productions]
    var n = G.node[pid], c = centre(n.box), fl = fluxAt(G, pid), cons = fl[0], prods = fl[1];
    if (!prods.length) return [[], [], prods];   // no production: turning its consumptions would draw the reaction backwards
    if (cons.length || prods.length < 2) return [cons, [], prods];
    var dir = function (e) { return Math.hypot(e.off[0], e.off[1]) > 0.5 ? [e.off[0], e.off[1]] : (function (f) { return [f[0] - c[0], f[1] - c[1]]; })(e.pts.length ? e.pts[0] : centre(G.node[e.t].box)); };   // an end within half a unit of the centre (a residue, a yEd file's centre) read by where the line goes
    if (b === undefined) b = beadOfR(n.geo.parentNode);
    var tr = b ? beadTrack(G, pid, b) : null, S = !tr && opt && opt.sbgn ? (opt.asking ? sbgnRead : sbgn)(opt.sbgn, opt) : null, f = S && S.glyph[pid], fp = f ? kids(f.el, 'port') : [], pin;
    if (tr) pin = [-tr.u[0], -tr.u[1]];   // on its line: the side of its line in
    else if (fp.length >= 2) { var fc = centre(f.box), q1 = xy(fp[0]); pin = [q1[0] - fc[0], q1[1] - fc[1]]; }   // the file's own ports: its first (.1) is in, SBGN-ML's way
    else { var pp = hubPorts(G, pid, null, true, S, { near: 0.5 }); pin = pp[0] || (function (d) { return [-d[0], -d[1]]; })(dir(prods[0])); }
    var ins = prods.filter(function (e) {
      if (tr) { var id = e.el.getAttribute('id'); if (id === b.kin) return true; if (id === b.kout) return false; }
      var d = dir(e); return d[0] * pin[0] + d[1] * pin[1] > 1e-3 * Math.hypot(d[0], d[1]) * Math.hypot(pin[0], pin[1]);   // across the axis: out
    });
    return [cons, ins.length < prods.length ? ins : [], prods];
  }
  function reversibility(t, pid, opt) {
    var G = gmlRead(t, opt);
    if (!G.node[pid] || !/\.Process$/.test(G.node[pid].geo.parentNode.getAttribute('configuration') || '')) return null;
    var r = revSides(G, pid, Object.assign({}, opt, { asking: true }));
    return { can: r[0].length, rev: r[1].length };   // how many arcs each way would turn
  }
  function reversible(t, pid, on, ids, opt) {
    var G = gml(t, opt);
    if (!G.node[pid]) return t;
    var r = revSides(G, pid, opt), turn = on ? r[0] : r[1];
    if (!turn.length || ids.length < turn.length) return t;
    var looks = turn.map(function (e) { var ls = e.el.getElementsByTagNameNS(YNS, 'LineStyle')[0]; return ls ? [ls.getAttribute('color') || '#000000', ls.getAttribute('width') || '1.0', ls.getAttribute('type') || 'line'] : null; });
    var list = turn.map(function (e, k) { return [ids[k], e.t, e.s, [e.off[2], e.off[3], e.off[0], e.off[1]], on ? ARROW.production : 'none', e.pts.slice().reverse(), roundedOf(e.el)]; });
    var bd = beadOfR(G.node[pid].geo.parentNode), was = turn.map(function (e) { return e.el.getAttribute('id'); });
    t = arcRemove(t, was, opt);
    t = edgesIn(t, gml(t, opt), list);
    if (bd && (was.indexOf(bd.kin) >= 0 || was.indexOf(bd.kout) >= 0)) {   // on its line: its line in or out turned is the new arc
      var nid = function (id) { var k = was.indexOf(id); return k >= 0 ? ids[k] : id; }, G2 = gml(t, opt), T2 = new Tags(t, G2.doc);
      setBead(T2, G2.node[pid].geo.parentNode, { kin: nid(bd.kin), kout: nid(bd.kout), f: bd.f });
      t = T2.text();
    }
    list.forEach(function (q, k) {   // the line's own colour and width, as before
      var L = looks[k];
      if (!L || (L[0].toUpperCase() === '#000000' && F(L[1]) === 1 && L[2] === 'line')) return;
      var at = t.indexOf('<edge id="' + esc(q[0]) + '"'), ls = at >= 0 ? t.indexOf('<y:LineStyle ', at) : -1, end = ls >= 0 ? t.indexOf('>', ls) + 1 : -1;
      if (end > 0) t = t.slice(0, ls) + '<y:LineStyle color="' + esc(L[0]) + '" type="' + esc(L[2]) + '" width="' + esc(L[1]) + '"/>' + t.slice(end);
    });
    return t;
  }
  function arcRemove(t, ids, opt) {   // arcs deleted in the editor's GraphML; their ids kept for write()
    var G = gml(t, opt), T = new Tags(t, G.doc), del = [];
    ids.forEach(function (id) { if (G.edge[id]) { del.push(id); T.cut(G.edge[id].el); } });
    return del.length ? goneMark(T.text(), del) : t;
  }
  function arcClass(G, e, S) {   // the SBGN class of an edge the editor made: its arrowhead; the bare line a consumption, a logic arc into a gate
    var h = headOf(e);
    if (h !== 'none') return headClass(h);
    var tc = S && S.glyph[e.t] ? S.glyph[e.t].el.getAttribute('class') || '' : '', sc = S && S.glyph[e.s] ? S.glyph[e.s].el.getAttribute('class') || '' : '';
    if (/^(tag|terminal)$/.test(tc) || /^(tag|terminal)$/.test(sc) || isTag(G, e.t) || isTag(G, e.s)) return 'equivalence arc';   // a line at a tag
    return GATES.test(tc) || sc === 'equivalence' ? 'logic arc' : 'consumption';   // into a gate, or out of an equivalence to its entity
  }
  function headClass(h) { return h === 'none' ? null : Object.keys(ARROW).filter(function (k) { return ARROW[k] === h; })[0] || null; }
  // a modulation made another (the right-click menu over an arc): its arrowhead in the editor's GraphML;
  // write() sets the file's class from it, graphml() the arrowhead from the file's
  function arcKind(t, id, cls, opt) {
    var G = gml(t, opt), e = G.edge[id];
    if (!e || !MODS.test(cls) || !MODS.test(headClass(headOf(e)) || '')) return t;
    var ar = e.el.getElementsByTagNameNS(YNS, 'Arrows')[0];
    if (!ar || ar.getAttribute('target') === ARROW[cls]) return t;
    var T = new Tags(t, G.doc); T.set(ar, 'target', ARROW[cls]); return T.text();
  }
  function classOf(t, id, opt) { var g = sbgn(t, opt).glyph[id]; return g ? g.el.getAttribute('class') || '' : ''; }
  function nameable(t, id, opt) { var g = sbgn(t, opt).glyph[id]; return !!g && NAMED.test(g.el.getAttribute('class') || ''); }   // a name the editor may change: one write() carries
  function svText(value, variable) { return (value || '') + (variable ? '@' + variable : ''); }
  var HUB = /process|^(and|or|not|association|dissociation|equivalence|delay)$/;

  // ---------- Activity Flow (an AF map saved as clean SBGN Activity Flow whichever view it is drawn in) ----------
  // An activity is the node of its entity, as the converter draws it (CellDesigner's way; sbgnml.ACTIVITY the master: no
  // unit a protein's, an activity with no auxiliary unit is a protein activity), with the node properties "SBGN class"
  // biological activity and "SBGN unit" its unit's entity, if any, as sbgnml.read keeps them. write() writes a node so
  // marked as a biological activity with one unit of information: its entity and its text if any
  // (text allowed, free, ct:gene and ct:mRNA; the name goes in the activity), and the influences under AF's names, a plain entity made as its
  // activity (unitFor) and a perturbing agent as a perturbation, on a map that is Activity Flow (mapKind; one that turned
  // so by what was drawn on it is marked so). Elsewhere (a PD or hybrid map) the node is written as its entity.
  //   activity(g, id, unit) -> g with the node an activity of that unit ('' none): yEd's shape of the entity, the properties
  //   activities(g, opt, noText) -> { node id: unit } of the activities (noText: those whose unit has text left out, as
  //   proteinBoxes leaves them); afUnitBox(box, unit, text) -> the unit's box, drawn and written alike
  var UNIT_CLS = { '': 'macromolecule', macromolecule: 'macromolecule', 'simple chemical': 'simple chemical', 'nucleic acid feature': 'nucleic acid feature',
                   complex: 'complex', 'unspecified entity': 'unspecified entity', perturbation: 'phenotype' };   // the unit's entity -> the class drawn (sbgnml.ACTIVITY)
  // the unit an entity's activity gets by default, by its class or yEd's kind ('' for a protein's: no unit; null: not an
  // entity with an activity); the one master of this (graphml.js's SBGN view uses it; the palette keeps its own labels)
  function unitFor(k) {
    var c = (MAKE[k] ? k : classOfCfg(k) || k || '').replace(/ multimer$/, '');
    return c === 'macromolecule' ? '' : UNIT_CLS[c] === c ? c : null;
  }
  function actCls(unit) { return UNIT_CLS[(unit || '').replace(/ multimer$/, '')] || 'macromolecule'; }   // an unknown entity: a protein's, as the converter reads it
  function nameIn(el) {   // a glyph's name as sbgnml.read reads it: an activity's without 'activity' at its end ('SHC activity' is SHC)
    var lab = kid(el, 'label'), x = lab ? lab.getAttribute('text') || '' : '';
    return el.getAttribute('class') === 'biological activity' && /\sactivity\s*$/i.test(x) ? x.replace(/\s+activity\s*$/i, '') : x;
  }
  function fileUnit(el) {   // sbgnml.read: the entity of a biological activity's first unit of information, '' for none
    var u = kids(el, 'glyph').filter(function (c) { return c.getAttribute('class') === 'unit of information'; })[0], e = u && kid(u, 'entity');
    return e ? e.getAttribute('name') || '' : '';
  }
  function keyOf(G, name) {   // the id of the node property's key, or null
    if (!G.K) { G.K = {}; kids(G.doc.documentElement, 'key').forEach(function (k) { if (k.getAttribute('for') === 'node' && k.getAttribute('attr.name')) G.K[k.getAttribute('attr.name')] = k.getAttribute('id'); }); }
    return G.K[name] || null;
  }
  function propEl(G, id, name) { var k = keyOf(G, name), n = G.node[id]; return k && n ? kids(n.el, 'data').filter(function (d) { return d.getAttribute('key') === k; })[0] || null : null; }
  function actText(G, id) {   // the text of an activity's unit: its node's first unit of information ('' none)
    var q = labelsOf(G, id).icons.filter(function (x) { return x[1].kind === 'UnitOfInformation'; })[0];
    return q ? q[1].text || '' : '';
  }
  function fileUnitAt(g) {   // the place sbgnml.read keeps for an activity's first unit when it has no text (SBGN unit at): its centre on the box, then its size, as ratios; else null
    var u = kids(g.el, 'glyph').filter(function (c) { return c.getAttribute('class') === 'unit of information'; })[0], ub = u && !unitText(u) ? kid(u, 'bbox') : null, B = g.box;
    if (!ub || !B[2] || !B[3]) return null;
    return repr((F(ub.getAttribute('x')) + F(ub.getAttribute('w')) / 2 - B[0] - B[2] / 2) / B[2]) + ' ' + repr((F(ub.getAttribute('y')) + F(ub.getAttribute('h')) / 2 - B[1] - B[3] / 2) / B[3]) + ' ' + repr(F(ub.getAttribute('w')) / B[2]) + ' ' + repr(F(ub.getAttribute('h')) / B[3]);
  }
  // an activity's unit with no text: its own size and look in the editor's GraphML (SBGN unit at's four numbers, SBGN unit
  // look: fill, outline colour and width in that order, '-' the default: white, the activity's outline colour and width), and as the file has them
  function bareUnit(el) { var u = kids(el, 'glyph').filter(function (c) { return c.getAttribute('class') === 'unit of information'; })[0]; return u && !unitText(u) ? u : null; }
  function unitAtBox(G, id, b) {   // the unit's box from SBGN unit at on box b (its size there), null where it holds no size
    var p = propEl(G, id, 'SBGN unit at'), a = p ? ownText(p).trim().split(/\s+/).map(Number) : [];
    if (a.length !== 4 || !a.every(isFinite) || !(a[2] > 0) || !(a[3] > 0)) return null;
    var w = a[2] * b[2], h = a[3] * b[3];
    return [b[0] + b[2] / 2 + a[0] * b[2] - w / 2, b[1] + b[3] / 2 + a[1] * b[3] - h / 2, w, h];
  }
  function atText(B, b) { return repr((B[0] + B[2] / 2 - b[0] - b[2] / 2) / b[2]) + ' ' + repr((B[1] + B[3] / 2 - b[1] - b[3] / 2) / b[3]) + ' ' + repr(B[2] / b[2]) + ' ' + repr(B[3] / b[3]); }
  var HEXC = /^#[0-9A-Fa-f]{6}([0-9A-Fa-f]{2})?$/;
  function unitLook(G, id) {   // { fill, line, width } of SBGN unit look, each null for the default; null: no property
    var p = propEl(G, id, 'SBGN unit look'), a = p ? ownText(p).trim().split(/\s+/) : [];
    if (!p) return null;
    var w = /^\d+(\.\d*)?$/.test(a[2] || '') ? Number(a[2]) : 0;
    return { fill: HEXC.test(a[0] || '') ? a[0].toUpperCase() : null, line: HEXC.test(a[1] || '') ? a[1].toUpperCase() : null, width: w > 0 ? w : null };
  }
  function lookText(o) {   // SBGN unit look's text, null when every part is the default
    var v = [o.fill && o.fill !== '#FFFFFF' ? o.fill : '-', o.line || '-', o.width != null ? repr(o.width) : '-'].join(' ');
    return v === '- - -' ? null : v;
  }
  function fileUnitLook(St, u) {   // the file's unit's own look, as sbgnml_read takes it (the styles naming the unit)
    var o = { fill: null, line: null, width: null }, uid = u.getAttribute('id');
    St.forEach(function (st) {
      if (!st.plain || st.ids.indexOf(uid) < 0) return;
      if (st.has.fill) o.fill = HEXC.test(st.fill || '') ? st.fill.toUpperCase() : null;
      if (st.has.line) o.line = HEXC.test(st.line || '') ? st.line.toUpperCase() : null;
      if (st.has.width && st.width != null) o.width = st.width;
    });
    if (o.line && /^#000000(FF)?$/.test(o.line)) o.line = null;   // black as none, as the reader takes an icon's outline
    return lookText(o);
  }
  function fileUText(el) { var u = unitsOf(el)[0]; return u ? unitText(u) : ''; }   // the file's, as the converter reads it: its first unit with text
  function afUnitFont(h) { return h * 0.72; }   // the text in an activity's unit, drawn in the SBGN AF view (the box's height 0.3 of the activity's)
  function actOf(G, id) {   // the unit of the activity id ('' none), or null: not an activity
    var c = propEl(G, id, 'SBGN class');
    if (!c || ownText(c).trim() !== 'biological activity') return null;
    var u = propEl(G, id, 'SBGN unit');
    return u ? ownText(u).trim() : '';
  }
  function afUnitOf(G, id) {   // write() under AF: the unit of an activity, or of a node kept as one while the file was PD (made(): 'SBGN AF class', its unit if its shape is still the unit's), null for neither
    var u = actOf(G, id);
    if (u != null) return u;
    var c = propEl(G, id, 'SBGN AF class');
    if (!c || ownText(c).trim() !== 'biological activity') return null;
    var p = propEl(G, id, 'SBGN unit'), k = p ? ownText(p).trim() : '', cfg = cfgOf(G.node[id].geo.parentNode);
    return MAKE[actCls(k)] === cfg ? k : unitFor(cfg);
  }
  // Protein auxiliary unit (a tick box: the units of protein activities shown or not, and the file
  // written as shown): every protein activity given the macromolecule unit (on) or its
  // unit taken off (off; one with text keeps it, SBGN-ML needing an entity beside the text); other units untouched
  function proteinBoxes(t, on, opt) {
    var G = gml(t, opt), M = {};
    G.ids.forEach(function (id) {
      var u = actOf(G, id);
      if (on && u === '') M[id] = { 'SBGN unit': 'macromolecule' };
      else if (!on && u === 'macromolecule' && !actText(G, id)) M[id] = { 'SBGN unit': null };
    });
    return Object.keys(M).length ? setPropsAll(t, M, opt) : t;
  }
  function activities(t, opt, noText) { var G = gmlRead(t, opt), out = {}; G.ids.forEach(function (id) { var u = actOf(G, id); if (u != null && !(noText && u && actText(G, id))) out[id] = u; }); return out; }
  function setProps(t, id, P, opt) { var M = {}; M[id] = P; return setPropsAll(t, M, opt); }
  function setPropsAll(t, M, opt) {   // nodes' properties ({ id: { name -> text, null: none } }) in one pass, their keys declared where missing, as graphml.write writes them
    var G = gml(t, opt), T = new Tags(t, G.doc), keys = kids(G.doc.documentElement, 'key'), taken = keys.map(function (k) { return k.getAttribute('id'); }), decl = '', made = {};
    Object.keys(M).forEach(function (id) {
      var n = G.node[id], P = M[id], ins = '';
      if (!n) return;
      Object.keys(P).forEach(function (name) {
        var k = keyOf(G, name) || made[name], d = propEl(G, id, name), v = P[name];
        if (d) {
          if (v == null) T.cut(d);
          else if (ownText(d).trim() !== v) { var s = T.at.get(d); T.ed.push([s[0], T.end(d), '<data key="' + esc(k) + '">' + esc(v) + '</data>']); }
          return;
        }
        if (v == null) return;
        if (!k) {
          for (var j = 0; taken.indexOf('d' + j) >= 0; j++);
          k = made[name] = 'd' + j; taken.push(k);
          decl += '<key attr.name="' + esc(name) + '" attr.type="string" for="node" id="' + k + '"/>\n' + (keys.length ? T.indent(keys[0]) : '  ');
        }
        ins += '<data key="' + k + '">' + esc(v) + '</data>';
      });
      if (ins) { var e0 = T.at.get(n.el)[1]; T.ed.push([e0, e0, ins]); }
    });
    if (decl) { var at0 = keys.length ? T.at.get(keys[0])[0] : T.at.get(kids(G.doc.documentElement, 'graph')[0])[0]; T.ed.push([at0, at0, decl]); }
    return T.text();
  }
  var RADIUS = '<y:Property class="java.lang.Integer" name="com.yworks.sbgn.style.radius" value="10"/>';
  function activity(t, id, unit, opt) {
    var G = gml(t, opt), n = G.node[id], cls = actCls(unit);
    if (!n || n.el.getAttribute('yfiles.foldertype')) return t;   // a complex with members: not an activity of AF
    var r = n.geo.parentNode, was = actOf(G, id);
    if (was != null && was && !unit) {   // the unit taken off: its text goes with it (another kind keeps the text)
      var icons = labelsOf(G, id).icons.filter(function (q) { return q[1].kind === 'UnitOfInformation'; });
      if (icons.length) { var T0 = new Tags(t, G.doc); icons.forEach(function (q) { T0.cut(q[0]); }); t = T0.text(); G = gml(t, opt); n = G.node[id]; r = n.geo.parentNode; }
    }
    if (cfgOf(r) !== MAKE[cls]) {   // drawn as its entity (the reduced notation view): yEd's shape, rounded as the templates of a protein and a nucleic acid feature
      var T = new Tags(t, G.doc), sp = kid(r, 'StyleProperties'), rad = sp && kids(sp, 'Property').filter(function (p) { return p.getAttribute('name') === 'com.yworks.sbgn.style.radius'; })[0];
      var round = cls === 'macromolecule' || cls === 'nucleic acid feature';
      T.set(r, 'configuration', 'com.yworks.sbgn.' + MAKE[cls]);
      if (rad && !round) T.cut(kids(sp, 'Property').length > 1 ? rad : sp);
      if (!rad && round) {
        if (sp) { var s = T.at.get(sp); if (s[2]) T.ed.push([s[0], s[1], '<y:StyleProperties>' + RADIUS + '</y:StyleProperties>']); else { var c = T.t.lastIndexOf('</', T.end(sp) - 1); T.ed.push([c, c, RADIUS]); } }
        else { var c2 = T.t.lastIndexOf('</', T.end(r) - 1); T.ed.push([c2, c2, '<y:StyleProperties>' + RADIUS + '</y:StyleProperties>']); }
      }
      t = T.text();
    }
    var P = { 'SBGN class': 'biological activity', 'SBGN unit': unit || null, 'SBGN AF class': null };
    if (!unit && propEl(G, id, 'SBGN unit look')) P['SBGN unit look'] = null;   // the unit taken off: its look with it (write: out of its styles), so a unit made later starts plain
    var t2 = setProps(t, id, P, opt);
    return was !== (unit || '') ? afIcon(afIconSize(t2, id, opt), id, opt) : t2;   // its icon at afUnitBox's size and place, as write() puts the unit
  }
  // the unit's box (small, at the top right, twice as wide as high for a protein, square for a metabolite): 0.3
  // of the activity's height (12 at 80 by 40), twice as wide, a simple chemical's as wide as high, centred on the top
  // edge, its inset from the right side a tenth of the width (at least 4)
  // A unit with text as wide as its text needs on one line (afUnitFont), a protein's when it has no entity
  function afUnitBox(b, unit, txt) {
    if (!unit && !txt) return null;
    var h = b[3] * 0.3, w = actCls(unit) === 'simple chemical' ? h : 2 * h;
    if (txt) w = Math.max(w, String(txt).trim().replace(/\s*\n\s*/g, ' ').length * afUnitFont(h) * 0.56 + h * 0.6);   // on one line, as the SBGN AF view draws it
    return [b[0] + b[2] - w - Math.max(4, b[2] * 0.1), b[1] - h / 2, w, h];
  }
  // what a map is, the one master (create.js palKind and write() read it), after
  // every change: with anything only PD has (KPDONLY, KPDARC, deco) 'pd', or 'hybrid' when a modulation ends on an entity
  // pool node or activity; else 'af' with an activity, a perturbation, an influence under AF's names, a modulation ending
  // on an entity (a direct link) or a file that says Activity Flow (its language, or SBGN-ML 0.3's version); else 'pd'
  // with entities, 'empty' with nothing but compartments. A link to a phenotype or a gate decides nothing
  var KMOD = /^(modulation|stimulation|catalysis|inhibition|necessary stimulation|positive influence|negative influence|unknown influence)$/;
  var KEPN = /^(macromolecule|simple chemical|nucleic acid feature|unspecified entity|complex|perturbing agent)( multimer)?$|^biological activity$/;
  var KPLAIN = /^(macromolecule|simple chemical|nucleic acid feature|unspecified entity|complex|perturbing agent)( multimer)?$/;   // an entity pool node, not an activity
  // what only Process Description has (it cannot be written
  // as clean Activity Flow): a process of any kind, an empty set, consumption, production, catalysis; on an
  // entity a state variable, a unit of information with text (ct:mRNA, N:2), members (a complex's), a multimer (deco)
  var KPDONLY = /^(process|omitted process|uncertain process|association|dissociation|source and sink)$/, KPDARC = /^(consumption|production|catalysis)$/;
  function kindOf(cls, arcs, fileAf, deco) {   // cls: { glyph id: class }, arcs: [[class, target id]], deco: an entity carries what only PD has
    var ids = Object.keys(cls);
    var ent = arcs.some(function (a) { return KMOD.test(a[0]) && KEPN.test(cls[a[1]] || ''); });
    if (deco || ids.some(function (i) { return KPDONLY.test(cls[i]); }) || arcs.some(function (a) { return KPDARC.test(a[0]); })) return ent ? 'hybrid' : 'pd';
    if (ent || ids.some(function (i) { return cls[i] === 'biological activity' || cls[i] === 'perturbation'; }) || arcs.some(function (a) { return !!PD_ARC[a[0]]; }) || fileAf) return 'af';
    // entities alone, no link between them: PD (the file's language aside, an AF file returned above), empty only when it
    // holds nothing but compartments
    var drawn = ids.some(function (i) { return !/^(compartment|state variable|unit of information|terminal)$/.test(cls[i]); });
    return drawn ? 'pd' : 'empty';
  }
  function decoS(el) {   // a glyph of the file: an entity that carries what only PD has (an activity: a state variable)
    var c = el.getAttribute('class') || '';
    if (c === 'biological activity') return kids(el, 'glyph').some(function (k) { return k.getAttribute('class') === 'state variable'; });
    if (!KPLAIN.test(c)) return false;
    if (/ multimer$/.test(c)) return true;
    return kids(el, 'glyph').some(function (k) { var kc = k.getAttribute('class'); return kc === 'unit of information' ? !!unitText(k) : true; });   // a state variable, a member
  }
  function decoG(G, id, el) {   // the same, in the editor's GraphML (el: the file's glyph, if any); an activity's unit may carry text (AF)
    var n = G.node[id];
    if (!n) return false;
    var ic = labelsOf(G, id).icons, act = el ? el.getAttribute('class') === 'biological activity' : afUnitOf(G, id) != null;
    return !!n.el.getAttribute('yfiles.foldertype') || isMulti(G, id) ||
      ic.some(function (q) { return q[1].kind === 'StateVariable' || (!act && q[1].kind === 'UnitOfInformation' && !!q[1].text); });
  }
  function mapKind(t) {   // from the SBGN-ML text alone, by its tags (no reading: create.js asks on every change of the drawing)
    t = t || '';
    var attr = function (tag, k) { var m = tag.match(new RegExp('\\s' + k + '\\s*=\\s*["\']([^"\']*)')); return m ? m[1] : ''; };
    var cls = {}, arcs = [], deco = false, st = [], mt, re = /<(\/?)(?:[\w.-]+:)?(glyph|arc|label)\b([^>]*?)(\/?)>/g;
    while ((mt = re.exec(t))) {
      if (mt[1]) { if (mt[2] !== 'label') st.pop(); continue; }
      var up = st[st.length - 1], a = mt[3], self = !!mt[4];
      if (mt[2] === 'label') { if (up && up.ui && attr(a, 'text')) deco = true; continue; }
      if (mt[2] === 'arc') { arcs.push([attr(a, 'class'), attr(a, 'target')]); if (!self) st.push({}); continue; }
      var c = attr(a, 'class'), id = attr(a, 'id'), plain = KPLAIN.test(c);
      if (id) cls[id] = c;
      if ((plain && / multimer$/.test(c)) || (up && up.plain && c !== 'unit of information') || (up && up.act && c === 'state variable')) deco = true;   // a multimer; a state variable or a member
      if (!self) st.push({ plain: plain, act: c === 'biological activity', ui: !!(up && up.plain) && c === 'unit of information' });
    }
    return kindOf(cls, arcs, isAf(t), deco);
  }
  // the file in Activity Flow's form, from its text alone: it says so, or holds an activity or a perturbation (a hybrid
  // file's activities turned to entities by toPd change it, its language staying hybrid): the editor's GraphML is made
  // again from the file whenever this changes
  function afShape(t) { return isAf(t) || /\sclass\s*=\s*["'](?:biological activity|perturbation)["']/.test(t || ''); }
  function isAf(t) {   // the file says Activity Flow
    var m = (t || '').slice(0, 3000).match(/<(\w+:)?map\b[^>]*>/);
    return !!m && (/\blanguage=["']activity flow["']/.test(m[0]) || /\bversion=["'][^"']*sbgn\.af\./.test(m[0]));
  }
  // write(): what the file and the drawing make the map now (glyphs and arcs made in the editor, an arc made another, a
  // state variable, unit, multimer or member added or taken off); what the file alone is, write() reads by mapKind
  function kinds(t, S, G) {
    var cls2 = {}, arcs2 = [], d1 = false;
    Object.keys(S.glyph).forEach(function (id) {
      var el = S.glyph[id].el;
      cls2[id] = el.getAttribute('class') || '';
      if ((KPLAIN.test(cls2[id]) || cls2[id] === 'biological activity') && (G.node[id] ? decoG(G, id, el) : decoS(el))) d1 = true;
    });
    G.ids.forEach(function (id) {
      if (S.glyph[id] || id.indexOf('|') >= 0) return;
      var c = classOfR(G.node[id].geo.parentNode);
      if (!c) return;
      cls2[id] = afUnitOf(G, id) != null ? 'biological activity' : c;
      if (KPLAIN.test(c) && decoG(G, id, null)) d1 = true;
    });
    Object.keys(S.arc).forEach(function (id) {   // an arc of the file made another in the editor (its arrowhead)
      var c = S.arc[id].getAttribute('class') || '', e = G.edge[id], hc = e && headClass(headOf(e)), pc = PD_ARC[c] || c;
      arcs2.push([hc && MODS.test(pc) && MODS.test(hc) && hc !== pc ? hc : c, S.arc[id].getAttribute('target')]);
    });
    Object.keys(G.edge).forEach(function (id) { if (!S.arc[id]) arcs2.push([headClass(headOf(G.edge[id])) || '', G.edge[id].t]); });
    return kindOf(cls2, arcs2, isAf(t), d1);
  }
  function afForm(t, S) {   // the file written as Activity Flow: its language, or AF's glyphs or arcs
    return isAf(t) || Object.keys(S.glyph).some(function (id) { return /^(biological activity|perturbation)$/.test(S.glyph[id].el.getAttribute('class') || ''); }) ||
      Object.keys(S.arc).some(function (id) { return !!PD_ARC[S.arc[id].getAttribute('class') || '']; });
  }
  // an activity's unit made again after the map went through Process Description (toPd cut it; the file's render styles
  // still name it): the id a style names that no glyph, port or arc has, starting with the activity's id and with no
  // longer glyph id at its start (Newt's glyph9a, the converter's gid_ui0, a hand-written achu), so the unit takes its
  // look again; null for none, or for several
  function formerUnit(S, gid, was) {
    var St = S.unitSt || (S.unitSt = styles(S)), ids = S.unitIds || (S.unitIds = Object.keys(S.glyph)), found = [];
    St.forEach(function (st) {
      if (!st.plain) return;
      st.ids.forEach(function (d) {
        if (d === gid || d.indexOf(gid) !== 0 || S.glyph[d] || S.port[d] || S.arc[d] || was.indexOf(d) >= 0 || found.indexOf(d) >= 0) return;
        if (ids.some(function (o) { return o.length > gid.length && d.indexOf(o) === 0; })) return;   // another glyph's (its id longer, at the start)
        found.push(d);
      });
    });
    return found.length === 1 ? found[0] : null;
  }
  function actUnitTag(S, was, pre, gid, unit, b, ind, keep, txt) {   // an activity's unit of information: its text if any (the label first, as SBGN-ML orders them), its entity (a protein's when it has text only: SBGN-ML requires one); keep: the id of the one it replaces
    var uid = keep || (!txt && formerUnit(S, gid, was)) || gid + '_ui0', j = 0;
    while (!keep && (S.glyph[uid] || S.port[uid] || S.arc[uid] || was.indexOf(uid) >= 0)) uid = gid + '_ui0_' + (++j);
    var u = afUnitBox(b, unit, txt);
    return '\n' + ind + '<' + pre + 'glyph class="unit of information" id="' + esc(uid) + '">' + (txt ? '\n' + ind + '  <' + pre + 'label text="' + esc(txt) + '"/>' : '') +
      '\n' + ind + '  <' + pre + 'entity name="' + esc(unit || 'macromolecule') + '"/>\n' +
      ind + '  <' + pre + 'bbox x="' + num(u[0]) + '" y="' + num(u[1]) + '" w="' + num(u[2]) + '" h="' + num(u[3]) + '"/>\n' + ind + '</' + pre + 'glyph>';
  }
  // the file turned Activity Flow (once a direct link is made the map becomes Activity
  // Flow): every entity pool node an activity of its kind (unitFor: a protein's with no unit), same id, box, name and
  // look; a perturbing agent a perturbation; the modulations under AF's names; the language. Only a map with nothing
  // that only PD has gets here (kindOf), so no state variable, text unit, member or multimer is lost
  function toAf(t, S, was) {
    var T = new Tags(t, S.doc), pre = S.doc.documentElement.prefix ? S.doc.documentElement.prefix + ':' : '';
    Object.keys(S.glyph).forEach(function (id) {
      var g = S.glyph[id], c = g.el.getAttribute('class') || '';
      if (!KPLAIN.test(c)) return;
      if (c === 'perturbing agent') { T.set(g.el, 'class', 'perturbation'); return; }
      var u = unitFor(c), txt = '';
      T.set(g.el, 'class', 'biological activity');
      kids(g.el, 'glyph').forEach(function (k) { if (k.getAttribute('class') === 'unit of information') { txt = txt || unitText(k); T.cut(k); } });   // an empty one; one with text only where the editor's view switch turns the map (turn: its text the activity's unit's)
      if (u || txt) { var e = T.end(g.bbox); T.ed.push([e, e, actUnitTag(S, was || [], pre, id, u || 'macromolecule', g.box, T.indent(g.bbox), null, txt)]); }
    });
    Object.keys(S.arc).forEach(function (id) { var a = S.arc[id], c = a.getAttribute('class'); if (AF_ARC[c]) T.set(a, 'class', AF_ARC[c]); });
    return language(T.text(), true);
  }
  // the file turned Process Description (once a process is introduced the map is back to
  // Process Description, hybrid): every activity the entity its unit names (actCls, as the converter draws it: none a
  // macromolecule, a perturbation's a phenotype), its unit taken off (a unit with text keeps its text), its name as the
  // converter read it ("X activity" is X); a perturbation a perturbing agent; AF's arcs under PD's names; the language
  function toPd(t, S) {
    var T = new Tags(t, S.doc);
    Object.keys(S.glyph).forEach(function (id) {
      var g = S.glyph[id], c = g.el.getAttribute('class') || '';
      if (c === 'perturbation') { T.set(g.el, 'class', 'perturbing agent'); return; }
      if (c !== 'biological activity') return;
      T.set(g.el, 'class', actCls(fileUnit(g.el)));
      kids(g.el, 'glyph').forEach(function (k) {
        if (k.getAttribute('class') !== 'unit of information') return;
        var e = kid(k, 'entity');
        if (!unitText(k)) T.cut(k); else if (e) T.cut(e);
      });
      var lab = kid(g.el, 'label');
      if (lab && (lab.getAttribute('text') || '') !== nameIn(g.el)) T.set(lab, 'text', nameIn(g.el));
    });
    Object.keys(S.arc).forEach(function (id) { var a = S.arc[id], c = a.getAttribute('class'); if (PD_ARC[c]) T.set(a, 'class', PD_ARC[c]); });
    return language(T.text(), false);
  }
  // the map's form chosen in the editor (its two Activity Flow views): af, the file written as SBGN Activity Flow (toAf);
  // else reduced notation, every activity the entity its unit names, linked directly, a Process Description file (toPd).
  // Returns the file; to Activity Flow throws with pdOnly's reason when the map holds what only Process Description has
  function turn(t, af, opt) {
    var S = sbgn(t, opt);
    if (!af) return afForm(t, S) ? toPd(t, S) : t;
    var why = pdOnly(t, opt);
    if (why) throw new Error(why);
    return afForm(t, S) ? t : toAf(t, S, []);
  }
  // what keeps a map from SBGN Activity Flow (kindOf's what only Process Description has, but for one unit of
  // information with text, which becomes the activity's unit, as reduced notation keeps an activity's), said by the
  // first glyph or line that has it: its name where it has one; with the count of the others. Null when nothing does
  function pdOnly(t, opt) {
    var S = sbgn(t, opt), out = [];
    var named = function (el) { var l = kid(el, 'label'), n = l ? (l.getAttribute('text') || '').trim() : ''; return n || 'a glyph'; };
    Object.keys(S.glyph).forEach(function (id) {
      var el = S.glyph[id].el, c = el.getAttribute('class') || '';
      if (KPDONLY.test(c)) { out.push(c === 'source and sink' ? 'the map has an empty set' : 'the map has a process'); return; }
      if (!KPLAIN.test(c) && c !== 'biological activity') return;
      if (/ multimer$/.test(c)) { out.push(named(el) + ' is a multimer'); return; }
      var ks = kids(el, 'glyph');
      if (ks.some(function (k) { return k.getAttribute('class') === 'state variable'; })) out.push(named(el) + ' has a state variable');
      else if (c !== 'biological activity' && ks.filter(function (k) { return k.getAttribute('class') === 'unit of information' && !!unitText(k); }).length > 1) out.push(named(el) + ' has more than one unit of information');   // one becomes the activity's unit (toAf)
      else if (c !== 'biological activity' && ks.some(function (k) { return k.getAttribute('class') !== 'unit of information'; })) out.push(named(el) + ' has members');
    });
    Object.keys(S.arc).forEach(function (id) { var c = S.arc[id].getAttribute('class') || ''; if (KPDARC.test(c)) out.push('the map has a ' + c + ' line'); });
    if (!out.length) return null;
    var first = out[0], rest = out.length - 1;
    return first + (rest ? ', and ' + rest + ' more ' + (rest === 1 ? 'thing' : 'things') + ' only Process Description has' : '') + '.';
  }
  function language(t, af) {   // the map marked Activity Flow (af) or Process Description: its language, and an SBGN-ML 0.3 version naming the other
    var L = af ? 'activity flow' : 'process description';
    return t.replace(/<(\w+:)?map\b[^>]*>/, function (tag) {
      tag = /\slanguage\s*=/.test(tag) ? tag.replace(/(\slanguage\s*=\s*)("[^"]*"|'[^']*')/, '$1"' + L + '"') : tag.replace(/(\/?>)$/, ' language="' + L + '"$1');
      return tag.replace(af ? /(\sversion\s*=\s*["'][^"']*sbgn\.)pd\./ : /(\sversion\s*=\s*["'][^"']*sbgn\.)af\./, '$1' + (af ? 'af.' : 'pd.'));
    });
  }

  // ---------- a compartment's name (in one of nine places: top, middle or bottom row; left,
  // middle or right column) ----------
  // namePlace: yEd's internal place (tl, t, tr, l, c, r, bl, b, br) and border distance of a name whose box is at lx, ly
  // in a compartment w by h, as the converter reads it (graphml.write, D54): the third its middle stands in on each axis,
  // the middle column when it does not fit at a side; its size lw by lh, the file's fw by fh where that is no more than a
  // quarter larger (a box drawn to the compartment's corner is not the name's).
  // nameInk: where yrender draws a name of that place (its compName): the text's own box (its width by Helvetica's
  // widths, its top at the capitals, its bottom at the last baseline), half its font size in from the border line's
  // inner edge; the box the file is given for it. nameAt: the editor's choice.
  var NAME_PLACES = ['tl', 't', 'tr', 'l', 'c', 'r', 'bl', 'b', 'br'];
  function namePlace(lx, ly, lw, lh, w, h, fw, fh) {
    if (fw > 0 && fh > 0 && fw <= 1.25 * lw && fh <= 1.25 * lh) { lw = fw; lh = fh; }
    var cy = (ly + lh / 2) / h, cx = (lx + lw / 2) / w, v = cy < 1 / 3 ? 't' : cy > 2 / 3 ? 'b' : '';
    var bd = v ? Math.max(0, v === 'b' ? h - ly - lh : ly) : Math.max(0, cx < 0.5 ? lx : w - lx - lw);
    var hz = lw + 2 * bd > w ? '' : cx < 1 / 3 ? 'l' : cx > 2 / 3 ? 'r' : '';
    return [v + hz || 'c', v + hz ? bd : 0];
  }
  // yrender's NAME_W (Helvetica's advance widths of characters 32 to 126, thousandths of the font size), CAP, NAME_PAD
  // and its fonts' ascent and line height: the two are kept the same (tests/compartment-names.js compares them)
  var NAME_W = [278, 278, 355, 556, 556, 889, 667, 191, 333, 333, 389, 584, 278, 333, 278, 278, 556, 556, 556, 556,
    556, 556, 556, 556, 556, 556, 278, 278, 584, 584, 584, 556, 1015, 667, 667, 722, 722, 667, 611, 778,
    722, 278, 500, 667, 556, 833, 722, 778, 667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611, 278,
    278, 278, 469, 556, 333, 556, 556, 500, 556, 556, 278, 556, 556, 222, 222, 500, 222, 833, 556, 556,
    556, 556, 333, 500, 278, 556, 500, 722, 500, 500, 500, 334, 260, 334, 584];
  var NAME_CAP = 0.716, NAME_PAD = 0.5, NAME_LINE = { Dialog: 1.1777, Arial: 1.1172, Monospaced: 1.1641 };
  function nameWidth(s, size) {
    var t = 0;
    for (var ch of s) { var c = ch.codePointAt(0); t += c >= 32 && c < 127 ? NAME_W[c - 32] : 556; }
    return t * size / 1000;
  }
  function nameInk(n, l, pos, w, h) {   // [x, y, w, h] of the name's text at pos, relative to the compartment's box
    var lines = ownText(l).split('\n');
    while (lines.length > 1 && !lines[lines.length - 1].trim()) lines.pop();
    var size = F(l.getAttribute('fontSize')) || 12, lh = (NAME_LINE[l.getAttribute('fontFamily')] || NAME_LINE.Dialog) * size;
    var bs = kid(n.geo.parentNode, 'BorderStyle'), bw = bs && bs.getAttribute('hasColor') !== 'false' ? F(bs.getAttribute('width')) || 0 : 0;
    var W = Math.max.apply(null, lines.map(function (x) { return nameWidth(x, size); })), ink = NAME_CAP * size + (lines.length - 1) * lh, e = bw / 2 + NAME_PAD * size;
    var hz = /[lr]$/.test(pos) ? pos.slice(-1) : 'c', vt = /^[tb]/.test(pos) ? pos.charAt(0) : 'c';
    if (W + 2 * e > w) hz = 'c';
    if (ink + 2 * e > h) vt = 'c';
    return [{ l: e, r: w - e - W, c: (w - W) / 2 }[hz], { t: e, b: h - e - ink, c: (h - ink) / 2 }[vt], W, ink, e];
  }
  function nameAt(t, id, pos, opt) {   // compartment id's name put at pos
    if (NAME_PLACES.indexOf(pos) < 0) throw new Error('no such place ' + pos);
    var G = gml(t, opt), n = G.node[id], l = n && labelsOf(G, id).main;
    if (!l || cfgOf(n.geo.parentNode) !== 'Compartment') return t;
    var at = nameInk(n, l, pos, n.box[2], n.box[3]), T = new Tags(t, G.doc);
    pos = namePlace(at[0], at[1], at[2], at[3], n.box[2], n.box[3])[0];   // where the file will read it (a name too wide for a side is in the middle)
    T.set(l, 'modelPosition', pos); T.set(l, 'borderDistance', repr(pos === 'c' ? 0 : at[4])); T.set(l, 'x', repr(at[0])); T.set(l, 'y', repr(at[1]));
    return T.text();
  }
  // nameSpots(t, id): where a named compartment's name stands and would stand at each place it can take, for a drag
  // (the editor): { now: its place, at: [x, y] of its text on the map, spots: { place: [x, y] } }, else null
  function nameSpots(t, id, opt) {
    var np = namePlaces(t, id, opt);
    if (!np) return null;
    var G = gml(t, opt), n = G.node[id], l = labelsOf(G, id).main, out = { now: np[0], at: null, spots: {} };
    [np[0]].concat(np[1]).forEach(function (q) { var b = nameInk(n, l, q, n.box[2], n.box[3]); out.spots[q] = [n.box[0] + b[0], n.box[1] + b[1]]; });
    out.at = out.spots[np[0]];
    return out;
  }
  function namePlaces(t, id, opt) {   // a named compartment's name: [its place, the other places it can take], else null
    var G = gml(t, opt), n = G.node[id], l = n && labelsOf(G, id).main;
    if (!l || !ownText(l).trim()) return null;
    var now = l.getAttribute('modelPosition') || 't', w = n.box[2], h = n.box[3];
    if (NAME_PLACES.indexOf(now) < 0) now = 't';
    return [now, NAME_PLACES.filter(function (q) { var at = nameInk(n, l, q, w, h); return q !== now && namePlace(at[0], at[1], at[2], at[3], w, h)[0] === q; })];
  }

  // ---------- stacking of compartments (under partial overlap nothing
  // belongs to anything, the smaller is drawn in front; a right-click 'Bring forward' / 'Send backward' only there) ----------
  // The order of a group's compartments in the file is the order they are drawn in (yrender draws a graph's compartments
  // first, in file order; the converter keeps the file's order among the compartments of one compartment, sbgnml.read).
  //   stack(g, id): compartment id put among its sibling compartments (those of its graph) after every larger one it
  //     partly overlaps and before every smaller one, moved as little as it can be (where the two cannot both hold, after
  //     the larger ones); the editor calls it for a compartment whose holder changed. restack(g, id, +1 or -1): moved past
  //     the next (or the one before) sibling it partly overlaps, Bring forward / Send backward. stackMoves(g, id): [can it
  //     go back, can it go forward].
  // write() puts the GraphML's order of each compartment's compartments into the file (order), graphml() the file's into
  // the GraphML (orderG): both only where the two differ, as slots swapped, the rest byte for byte.
  function overlapOnly(a, b) {   // the boxes share some area, neither holds the other
    var ix = Math.min(a[0] + a[2], b[0] + b[2]) - Math.max(a[0], b[0]), iy = Math.min(a[1] + a[3], b[1] + b[3]) - Math.max(a[1], b[1]);
    var holds = function (p, q) { return p[0] <= q[0] && p[1] <= q[1] && p[0] + p[2] >= q[0] + q[2] && p[1] + p[3] >= q[1] + q[3]; };
    return ix > 0 && iy > 0 && !holds(a, b) && !holds(b, a);
  }
  function sibComps(G, id) {   // the compartments of node id's graph, in file order (elements)
    var n = G.node[id];
    if (!n || cfgOf(n.geo.parentNode) !== 'Compartment') return null;
    return kids(n.el.parentNode, 'node').filter(function (c) { var q = G.node[c.getAttribute('id')]; return q && cfgOf(q.geo.parentNode) === 'Compartment'; });
  }
  function slots(t, doc, els, want) {   // the elements' spans given the texts of want, in that order (els and want the same set)
    var T = new Tags(t, doc), txt = new Map();
    els.forEach(function (e) { txt.set(e, T.t.slice(T.at.get(e)[0], T.end(e))); });
    els.forEach(function (e, k) { if (want[k] !== e) T.ed.push([T.at.get(e)[0], T.end(e), txt.get(want[k])]); });
    return T.text();
  }
  function placeIn(t, G, els, id, pos) {   // els with node id put at pos among the others
    var me = els.filter(function (e) { return e.getAttribute('id') === id; })[0], rest = els.filter(function (e) { return e !== me; });
    rest.splice(pos, 0, me);
    return rest.every(function (e, k) { return e === els[k]; }) ? t : slots(t, G.doc, els, rest);
  }
  function stack(t, id, opt) {
    var G = gml(t, opt), els = sibComps(G, id);
    if (!els || els.length < 2) return t;
    var b = G.node[id].box, a = b[2] * b[3], others = els.filter(function (e) { return e.getAttribute('id') !== id; });
    var cur = els.map(function (e) { return e.getAttribute('id'); }).indexOf(id), lo = 0, hi = others.length;
    others.forEach(function (e, k) {
      var q = G.node[e.getAttribute('id')].box, aq = q[2] * q[3];
      if (!overlapOnly(b, q) || aq === a) return;
      if (aq > a) lo = Math.max(lo, k + 1); else hi = Math.min(hi, k);
    });
    return placeIn(t, G, els, id, lo <= hi ? Math.min(Math.max(cur, lo), hi) : lo);
  }
  function stackNext(G, els, id, dir) {   // the index among the others where id goes, or -1
    var ids = els.map(function (e) { return e.getAttribute('id'); }), k = ids.indexOf(id), b = G.node[id].box;
    for (var j = k + dir; j >= 0 && j < ids.length; j += dir) if (overlapOnly(b, G.node[ids[j]].box)) return j;
    return -1;
  }
  function restack(t, id, dir, opt) {
    var G = gml(t, opt), els = sibComps(G, id);
    if (!els) return t;
    var j = stackNext(G, els, id, dir);
    return j < 0 ? t : placeIn(t, G, els, id, j);   // after the next one (its index among the others is j once id is out) or before the one before
  }
  function stackMoves(t, id, opt) { var G = gml(t, opt), els = sibComps(G, id); return els ? [stackNext(G, els, id, -1) >= 0, stackNext(G, els, id, 1) >= 0] : [false, false]; }
  function order(t, S, G) {   // the file's compartments of each compartment (compartmentRef) in the GraphML's order
    var groups = {}, at = {};
    G.ids.forEach(function (id, k) { at[id] = k; });
    kids(kids(S.doc.documentElement, 'map')[0], 'glyph').forEach(function (g) {
      var id = g.getAttribute('id');
      if (g.getAttribute('class') !== 'compartment' || at[id] == null) return;
      var p = g.getAttribute('compartmentRef') || '';
      (groups[p] = groups[p] || []).push(g);
    });
    var els = [], want = [];
    Object.keys(groups).forEach(function (p) {
      var g = groups[p], w = g.slice().sort(function (x, y) { return at[x.getAttribute('id')] - at[y.getAttribute('id')]; });
      if (w.some(function (e, k) { return e !== g[k]; })) { els = els.concat(g); want = want.concat(w); }
    });
    return els.length ? slots(t, S.doc, els, want) : t;
  }
  function orderG(S, out, opt) {   // the GraphML's compartments of each graph in the file's order, one graph at a time (a
    // compartment's span holds its own graph: swaps of two graphs in one pass would overlap)
    var fileAt = {};
    Array.prototype.forEach.call(S.doc.getElementsByTagName('*'), function (e, k) { if (e.localName === 'glyph' && e.getAttribute('id') && fileAt[e.getAttribute('id')] == null) fileAt[e.getAttribute('id')] = k; });   // document order (Object.keys lists numeric ids first)
    for (var pass = 0; pass < 1000; pass++) {
      var G = gml(out, opt), job = null;
      Array.prototype.some.call(G.doc.getElementsByTagNameNS(GNS, 'graph'), function (gr) {
        var cs = kids(gr, 'node').filter(function (c) { var id = c.getAttribute('id'), q = G.node[id]; return q && fileAt[id] != null && cfgOf(q.geo.parentNode) === 'Compartment'; });
        var w = cs.slice().sort(function (x, y) { return fileAt[x.getAttribute('id')] - fileAt[y.getAttribute('id')]; });
        if (w.some(function (e, j) { return e !== cs[j]; })) job = [cs, w];
        return !!job;
      });
      if (!job) return out;
      out = slots(out, G.doc, job[0], job[1]);
    }
    return out;
  }

  // ---------- complex members (a glyph dropped on the surface of a complex becomes
  // a part of it) ----------
  // join(t, id, cid): the editor's GraphML with node id moved into complex cid's graph. A complex with no members is
  // yEd's plain Complex (MAKE); it is made the group the converter writes for a complex with members first (yed.graphml's
  // ComplexGroup: its name at the bottom, Insets 10, 10, 10, 15), its other data kept. The complex and the complexes round
  // it grow to hold what they hold with their Insets (and the name's height at the bottom), never shrink (opt.keep: no
  // growth, the boxes the file's: nestG). write() moves the glyph into the complex's glyph of the file (nest).
  var MEMBER = /^(Macromolecule|SimpleChemical|NucleicAcidFeature|UnspecifiedEntity|Complex)$/;   // SBGN PD's complex holds entity pools (perturbing agents and the empty set aside)
  function inCx(el) { var p = el.parentNode; return !!p && p.nodeType === 1 && p.localName === 'glyph' && /^complex( multimer)?$/.test(p.getAttribute('class') || ''); }
  function upNode(el) { var p = el.parentNode; while (p && p.nodeType === 1 && p.localName !== 'node') p = p.parentNode; return p && p.nodeType === 1 ? p : null; }
  function joinable(t, id, cid, opt) {   // why node id cannot join complex cid, '' when it can
    var G = gml(t, opt), M = G.node[id], C = G.node[cid];
    if (!M || !C || cfgOf(C.geo.parentNode) !== 'Complex') return 'no complex';
    if (!MEMBER.test(cfgOf(M.geo.parentNode))) return 'kind';
    for (var p = C.el; p; p = p.parentNode) if (p === M.el) return 'inside';
    var up = upNode(M.el);
    if (up && cfgOf(G.node[up.getAttribute('id')].geo.parentNode) === 'Complex') return 'member';
    var ids = [id].concat(Array.prototype.map.call(M.el.getElementsByTagNameNS(GNS, 'node'), function (n) { return n.getAttribute('id'); }));
    if (Object.keys(G.edge).some(function (k) { return ids.indexOf(G.edge[k].s) >= 0 || ids.indexOf(G.edge[k].t) >= 0; })) return 'lines';
    return '';
  }
  function join(t, id, cid, opt) {
    var why = opt && opt.checked ? '' : joinable(t, id, cid, opt);   // checked: the caller asked joinable already
    if (why && !(opt && opt.force && why === 'lines')) throw new Error('cannot join (' + why + ')');   // force: as the file has it (nestG), lines or not
    var G = gml(t, opt), T = new Tags(t, G.doc), M = G.node[id], C = G.node[cid];
    var m0 = T.at.get(M.el)[0], mText = T.t.slice(m0, T.end(M.el)), ind = T.indent(M.el);
    var graph = kids(C.el, 'graph')[0];
    T.cut(M.el);
    if (graph) {
      var gs = T.at.get(graph), ni = T.indent(C.el) + '  ';
      mText = mText.split('\n' + ind).join('\n' + ni);
      if (gs[2]) T.ed.push([gs[0], gs[1], T.t.slice(gs[0], gs[1] - 2).replace(/\s+$/, '') + '>' + mText + '</graph>']);
      else { var ge = T.t.lastIndexOf('</', T.end(graph) - 1); T.ed.push([ge, ge, mText]); }
    } else {   // the plain complex made a group
      var r = C.geo.parentNode, dd = r.parentNode, raw = function (el) { return T.t.slice(T.at.get(el)[0], T.end(el)); };
      var L = labelsOf(G, cid), name = L.main ? ownText(L.main) : '', fs = L.main ? F(L.main.getAttribute('fontSize')) || 14 : 14, B = C.box, lb = labelBox(name, B[2], B[3], fs / 14);
      var fill = kid(r, 'Fill') ? raw(kid(r, 'Fill')) : '<y:Fill color="#FFFFFF" transparent="false"/>', border = kid(r, 'BorderStyle') ? raw(kid(r, 'BorderStyle')) : '<y:BorderStyle color="#000000" type="line" width="1.0"/>';
      var lab = function (pos, w, h) {
        return '<y:NodeLabel alignment="center" autoSizePolicy="content" borderDistance="' + (pos === 'b' ? '0.0' : '8.0') + '" fontFamily="Dialog" fontSize="' + fs + '" fontStyle="plain" hasBackgroundColor="false" hasLineColor="false" hasText="' + (name ? 'true' : 'false') +
          '" height="' + repr(lb[1]) + '" horizontalTextPosition="center" iconTextGap="4" modelName="internal" modelPosition="' + pos + '" textColor="#000000" verticalTextPosition="bottom" visible="true" width="' + repr(lb[0]) +
          '" x="' + repr((w - lb[0]) / 2) + '" xml:space="preserve" y="' + repr(pos === 'b' ? h - lb[1] : 8) + '"' + (name ? '>' + esc(name) + '</y:NodeLabel>' : '/>');
      };
      var icons = L.icons.map(function (q) { return raw(q[0]); }).join('');
      var props = '              <y:StyleProperties>\n                <y:Property class="java.lang.Integer" name="com.yworks.sbgn.style.radiusY" value="12"/>\n                <y:Property class="java.lang.Integer" name="com.yworks.sbgn.style.radiusX" value="12"/>\n' +
        (isMulti(G, cid) ? '                ' + MCOUNT + '\n' : '') + '              </y:StyleProperties>\n';   // a complex multimer stays one (graphml.write's count)
      var insets = '              <y:Insets bottom="15" bottomF="15.0" left="10" leftF="10.0" right="10" rightF="10.0" top="10" topF="10.0"/>\n              <y:BorderInsets bottom="0" bottomF="0.0" left="0" leftF="0.0" right="0" rightF="0.0" top="0" topF="0.0"/>\n';
      var data = '<data key="ng">\n        <y:ProxyAutoBoundsNode>\n          <y:Realizers active="0">\n            <y:GenericGroupNode configuration="com.yworks.sbgn.Complex">\n' +
        '              <y:Geometry height="' + repr(B[3]) + '" width="' + repr(B[2]) + '" x="' + repr(B[0]) + '" y="' + repr(B[1]) + '"/>\n              ' + fill + '\n              ' + border + '\n              ' + lab('b', B[2], B[3]) + icons + '\n' + props +
        '              <y:State autoResize="false" closed="false" closedHeight="80.0" closedWidth="80.0"/>\n' + insets + '            </y:GenericGroupNode>\n            <y:GenericGroupNode configuration="com.yworks.sbgn.Complex">\n' +
        '              <y:Geometry height="80.0" width="80.0" x="' + repr(B[0]) + '" y="' + repr(B[1]) + '"/>\n              ' + fill + '\n              ' + border + '\n              ' + lab('t', 80, 80) + '\n' + props +
        '              <y:State autoResize="true" closed="true" closedHeight="80.0" closedWidth="80.0"/>\n' + insets + '            </y:GenericGroupNode>\n          </y:Realizers>\n        </y:ProxyAutoBoundsNode>\n      </data>';
      T.set(C.el, 'yfiles.foldertype', 'group');
      T.ed.push([T.at.get(dd)[0], T.end(dd), data]);
      var ce = T.t.lastIndexOf('</', T.end(C.el) - 1), ni = T.indent(C.el) + '  ';
      T.ed.push([ce, ce, '\n' + ni + '<graph edgedefault="directed" id="' + esc(cid) + ':">' + mText.split('\n' + ind).join('\n' + ni) + '</graph>']);
    }
    t = T.text();
    return opt && opt.keep ? t : grow(t, cid, opt);
  }
  function grow(t, cid, opt) {   // complex cid and the complexes round it grown to hold their members, never smaller
    for (var c = cid; c;) {
      var G = gml(t, opt), C = G.node[c];
      if (!C || cfgOf(C.geo.parentNode) !== 'Complex') break;
      var r = C.geo.parentNode, ins = kid(r, 'Insets'), iv = function (k) { return ins ? F(ins.getAttribute(k + 'F') || ins.getAttribute(k)) || 0 : 0; };
      var L = labelsOf(G, c), lh = L.main && L.main.getAttribute('hasText') !== 'false' && L.main.getAttribute('modelPosition') === 'b' ? F(L.main.getAttribute('height')) || 0 : 0;
      var x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
      Array.prototype.forEach.call(C.el.getElementsByTagNameNS(GNS, 'node'), function (n) {
        var q = G.node[n.getAttribute('id')];
        if (!q) return;
        x0 = Math.min(x0, q.box[0]); y0 = Math.min(y0, q.box[1]); x1 = Math.max(x1, q.box[0] + q.box[2]); y1 = Math.max(y1, q.box[1] + q.box[3]);
      });
      var B = C.box;
      if (x0 === Infinity) break;
      var nb = [Math.min(B[0], x0 - iv('left')), Math.min(B[1], y0 - iv('top'))];
      nb.push(Math.max(B[0] + B[2], x1 + iv('right')) - nb[0], Math.max(B[1] + B[3], y1 + iv('bottom') + lh) - nb[1]);
      nb = nb.map(function (v) { return Math.round(v * 10000) / 10000; });   // as write() puts the box in the file
      if (nb.some(function (v, j) { return Math.abs(v - B[j]) > 1e-6; })) {
        t = resize(t, c, nb, opt);   // the lines at it as the file will hold them
        var G2 = gml(t, opt), L2 = labelsOf(G2, c);
        if (L2.main && L2.main.getAttribute('modelPosition') === 'b') { var T = new Tags(t, G2.doc); T.set(L2.main, 'y', repr(nb[3] - F(L2.main.getAttribute('height')))); t = T.text(); }   // the name at the bottom stays there
      }
      var up = upNode(C.el);
      c = up ? up.getAttribute('id') : null;
    }
    return t;
  }
  function nestG(S, out, opt) {   // the GraphML's nodes put into the complexes the file holds them in
    for (var pass = 0; pass < 1000; pass++) {
      var G = gml(out, opt), job = null;
      Object.keys(S.glyph).some(function (id) {
        var g = S.glyph[id], cid = inCx(g.el) ? g.el.parentNode.getAttribute('id') : null;
        if (!cid || !G.node[id] || !G.node[cid]) return false;
        var up = upNode(G.node[id].el);
        if (up && up.getAttribute('id') === cid) return false;
        var why = joinable(out, id, cid, opt);
        if (why && why !== 'lines') return false;   // as the file has it, lines or not
        job = [id, cid]; return true;
      });
      if (!job) return out;
      out = join(out, job[0], job[1], Object.assign({}, opt, { keep: true, force: true }));
    }
    return out;
  }
  var GEO_A = /\s(?:x|y|width|height|sx|sy|tx|ty|nodeRatioX|nodeRatioY|labelRatioX|labelRatioY|offsetX|offsetY|borderDistance)="[^"]*"/g, nestNone = null;
  function nest(t, gtext, opt, from) {   // from: the file write() started from   // the file's glyphs put into the complexes the editor's GraphML holds them in
    // skipped when the GraphML differs from the last one that needed nothing only in its places (a move; else a
    // second reading of both files on every write)
    var key = gtext.replace(GEO_A, '') + '\u0000' + from;
    if (nestNone === key) return t;
    var G = gml(gtext, opt), t1 = t;
    for (var pass = 0; pass < 1000; pass++) {
      var S = sbgn(t, opt), job = null;
      Object.keys(S.glyph).some(function (id) {
        if (!G.node[id]) return false;
        var up = upNode(G.node[id].el), cid = up && up.getAttribute('id');
        if (!cid || !G.node[cid] || cfgOf(G.node[cid].geo.parentNode) !== 'Complex' || !S.glyph[cid] || S.glyph[id].el.parentNode === S.glyph[cid].el) return false;
        if (S.glyph[id].el.getAttribute('compartmentRef') === cid) return false;   // a member named by compartmentRef (Newt's SBML-type maps), as sbgnml.read takes it: already in its complex
        job = [S.glyph[id].el, S.glyph[cid]]; return true;
      });
      if (!job) { var t3 = order(t, S, G); if (t3 === t1) nestNone = key; return t3; }   // then the compartments' order (stacking)
      var T = new Tags(t, S.doc), el = job[0], C = job[1], ind = T.indent(el), ni = T.indent(C.el) + '  ';
      var txt = T.t.slice(T.at.get(el)[0], T.end(el)).replace(/^(<[^>]*?)\s+compartmentRef\s*=\s*("[^"]*"|'[^']*')/, '$1').split('\n' + ind).join('\n' + ni);   // a member is in its complex's compartment
      var last = kids(C.el, 'glyph').filter(function (c) { return c !== el; }).pop() || C.bbox, at = T.end(last);
      T.cut(el);
      T.ed.push([at, at, '\n' + ni + txt]);
      t = T.text();
    }
    return t;
  }

  // ---------- sites drawn or kept as links (what is seen is what the file holds) ----------
  // A state variable's site is drawn (<state value="P" variable="S1177"/>, its box sized for P@S1177) or kept on its
  // glyph as an RDF site link (below), the circle showing P.
  //   sitesOut(t) -> t with every drawn site moved into its glyph's site links, the box sized for the value alone
  //   sitesIn(t)  -> t with every site link, and every site of a PTM line in the notes, put back on its circle (its own
  //                  first, else the first of its value showing no site, an empty value too), its box sized for
  //                  value@site; a drawn site's box too narrow for its text widened. sitesIn(sitesOut(t)) shows every
  //                  site of t again.
  // Only the attributes, boxes, notes and links these touch change; the rest byte for byte.
  function svNeed(txt, h) { var n = Array.from(txt).length; return n <= 2 ? h : Math.round((n * 5.4 + 12) * h / 18 * 100) / 100; }   // the editor's svSize, at the box's height
  function svWiden(T, sv, txt, grow) {   // the state variable's box to the width its text needs, its centre kept
    var b = kid(sv, 'bbox'); if (!b) return;
    var x = F(b.getAttribute('x')), w = F(b.getAttribute('w')), h = F(b.getAttribute('h')), need = svNeed(txt, h);
    if (!(h > 0) || Math.abs(w - need) < 0.5 || (grow && w >= need)) return;
    T.set(b, 'x', num(x + w / 2 - need / 2)); T.set(b, 'w', num(need));
  }
  // the glyph's PTM line: a line of its notes (after a tag or a line break) that starts with PTM: and holds sites only, as
  // the converter reads one (annotation.from_notes); found and rewritten in the notes' own markup, so another tool's
  // text (a line that only mentions PTM, a line with words) is never taken for it
  var SITE = /^[^@\s]*@\S+$/;
  function unesc(v) { return v.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&amp;/g, '&'); }
  function ptmOf(T, g) {
    var nt = kid(g, 'notes'), p = { notes: nt, sites: [], found: false };
    if (!nt) return p;
    p.s0 = T.at.get(nt)[0]; p.s1 = T.end(nt); p.raw = T.t.slice(p.s0, p.s1);
    var re = /(^|>|\n)[ \t]*(PTM:[ \t]*([^\n<]*))/g, m;
    while ((m = re.exec(p.raw))) {
      var ts = m[3].trim().split(/\s+/).filter(Boolean).map(unesc);
      if (ts.length && ts.every(function (x) { return SITE.test(x); })) { p.found = true; p.i = m.index + m[0].length - m[2].length; p.j = m.index + m[0].length; p.sites = ts; break; }
    }
    return p;
  }
  function ptmWrite(T, g, p, sites, pre) {   // the PTM line set to sites (none: the line out, the notes out when nothing else is left)
    var line = sites.length ? esc('PTM: ' + sites.join(' ')) : '';
    if (p.notes) {
      var raw = p.raw, out;
      if (p.found) {
        if (line) out = raw.slice(0, p.i) + line + raw.slice(p.j);
        else { var k = p.i; while (k > 0 && /[ \t]/.test(raw[k - 1])) k--; if (raw[k - 1] === '\n') k--; out = raw.slice(0, k) + raw.slice(p.j); }
      } else {
        if (!line) return;
        var said = /\S/.test(raw.replace(/<[^>]*>/g, '')), m = raw.match(/<\/([\w.-]+:)?body\s*>/) || raw.match(/<\/([\w.-]+:)?html\s*>/) || raw.match(/<\/([\w.-]+:)?notes\s*>$/);
        out = raw.slice(0, m.index) + (said ? '\n' : '') + line + raw.slice(m.index);
      }
      if (!/\S/.test(out.replace(/<[^>]*>/g, ''))) T.cut(p.notes); else T.ed.push([p.s0, p.s1, out]);
      return;
    }
    if (!line) return;
    var ind = T.indent(g) + '  ', st = T.at.get(g)[1];
    T.ed.push([st, st, '\n' + ind + '<' + pre + 'notes>\n' + ind + '  <html xmlns="http://www.w3.org/1999/xhtml">\n' + ind + '    <body>' + line + '</body>\n' + ind + '  </html>\n' + ind + '</' + pre + 'notes>']);
  }
  // A line of the glyph's notes by its key (Annotated automatically:), the node property of that name in the editor's
  // GraphML holding its text: written into the notes at save as ptmWrite writes the PTM line, the line replaced where
  // its key starts one, else added at the end of the notes' body, the notes made where missing
  var NOTE_LINES = ['Annotated automatically:', 'Searched online:'];   // the second: Find's Search online, a pick's database, release and day
  function noteLineOf(T, g, key) {
    var nt = kid(g, 'notes'), p = { notes: nt, found: false };
    if (!nt) return p;
    p.s0 = T.at.get(nt)[0]; p.s1 = T.end(nt); p.raw = T.t.slice(p.s0, p.s1);
    var re = new RegExp('(^|>|\\n)[ \\t]*(' + key.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '[^\\n<]*)'), m = re.exec(p.raw);
    if (m) { p.found = true; p.i = m.index + m[0].length - m[2].length; p.j = m.index + m[0].length; }
    return p;
  }
  function noteLineWrite(T, g, key, words, pre) {
    var p = noteLineOf(T, g, key), line = esc(key + ' ' + words);
    if (p.notes) {
      var raw = p.raw, out;
      if (p.found) out = raw.slice(0, p.i) + line + raw.slice(p.j);
      else {
        var said = /\S/.test(raw.replace(/<[^>]*>/g, '')), m = raw.match(/<\/([\w.-]+:)?body\s*>/) || raw.match(/<\/([\w.-]+:)?html\s*>/) || raw.match(/<\/([\w.-]+:)?notes\s*>$/);
        out = raw.slice(0, m.index) + (said ? '\n' : '') + line + raw.slice(m.index);
      }
      if (out !== raw) T.ed.push([p.s0, p.s1, out]);
      return;
    }
    var ind = T.indent(g) + '  ', st = T.at.get(g)[1];
    T.ed.push([st, st, '\n' + ind + '<' + pre + 'notes>\n' + ind + '  <html xmlns="http://www.w3.org/1999/xhtml">\n' + ind + '    <body>' + line + '</body>\n' + ind + '  </html>\n' + ind + '</' + pre + 'notes>']);
  }
  function noteLinesOut(st, gtext, opt) {   // writeAll's step: each glyph's note lines set in the editor's GraphML, into its notes
    NOTE_LINES.forEach(function (key) {
      if (gtext.indexOf('"' + key + '"') < 0) return;
      var G = gml(gtext, opt), k = refKey(G, key), S = sbgn(st, opt), T = null, crlf = st.indexOf('\r\n') >= 0;
      Object.keys(S.glyph).forEach(function (id) {
        var d = G.node[id] && refData(G, id, k), v = d ? (d.textContent || '').trim() : '';
        if (!v) return;
        T = T || new Tags(st, S.doc);
        var e0 = T.ed.length, g = S.glyph[id].el;
        noteLineWrite(T, g, key, v, g.prefix ? g.prefix + ':' : '');
        if (crlf) for (var j = e0; j < T.ed.length; j++) T.ed[j][2] = T.ed[j][2].replace(/\r?\n/g, '\r\n');
      });
      if (T) st = T.text();
    });
    return st;
  }
  //   noteLine(g, id, key, words, opt) -> g with the glyph's note line key (NOTE_LINES) set to words, written at save
  function noteLine(t, id, key, words, opt) { return setProp(t, id, key, words, false, opt); }
  function svsOf(g) { return kids(g, 'glyph').filter(function (c) { return c.getAttribute('class') === 'state variable'; }); }
  // A site not drawn is kept as an RDF statement on its entity glyph, bqbiol:hasProperty with the link
  // urn:sbgn:site:<state variable id>:<value>@<site>, the place other editors keep (Newt keeps an RDF statement with any link,
  // and drops a glyph's notes and unknown extensions); the order of the links is not kept, so each names its circle, the
  // value the fallback. A PTM line of the notes (the converter's place) is read too.
  var SITE_URN = 'urn:sbgn:site:', RDF_NS = 'http://www.w3.org/1999/02/22-rdf-syntax-ns#', BQB = 'http://biomodels.net/biology-qualifiers/';
  function kidL(el, name) { return el ? kids(el).filter(function (c) { return c.localName === name; })[0] || null : null; }
  function dec(x) { try { return decodeURIComponent(x); } catch (e) { return x; } }   // a malformed %XX kept as written
  function siteUrn(sv, full) { return SITE_URN + encodeURIComponent(sv).replace(/%40/g, '@') + ':' + encodeURIComponent(full).replace(/%40/g, '@'); }
  function rdfOf(g) {   // the glyph's own RDF description and the site links in it
    var ext = kidL(g, 'extension'), ann = kidL(ext, 'annotation'), rdf = kidL(ann, 'RDF'), desc = kidL(rdf, 'Description'), hps = [], items = [];
    if (desc) kids(desc).forEach(function (hp) {
      if (hp.localName !== 'hasProperty' || hp.namespaceURI !== BQB) return;
      var lis = hp.getElementsByTagNameNS(RDF_NS, 'li'), ours = 0;
      for (var k = 0; k < lis.length; k++) {
        var r = lis[k].getAttributeNS(RDF_NS, 'resource') || '';
        if (r.indexOf(SITE_URN) !== 0) continue;
        var rest = r.slice(SITE_URN.length), c = rest.indexOf(':'), full = dec(rest.slice(c + 1));
        if (c < 0 || full.indexOf('@') < 0) continue;
        ours++; items.push({ sv: dec(rest.slice(0, c)), full: full });
      }
      if (ours) hps.push({ el: hp, all: ours === lis.length });
    });
    return { g: g, ext: ext, ann: ann, rdf: rdf, desc: desc, hps: hps, items: items };
  }
  function siteWrite(T, r, items) {   // the glyph's site links set to items, none: taken out with what held only them
    var g = r.g;
    if (r.desc && !items.length && r.hps.length && r.hps.every(function (h) { return h.all; }) && kids(r.desc).length === r.hps.length) {
      var top = r.desc;   // nothing else left: the description, and what held only it, out
      while (top.parentNode && top.parentNode !== g && kids(top.parentNode).length === 1) top = top.parentNode;
      T.cut(top); return;
    }
    r.hps.forEach(function (h) { if (h.all) T.cut(h.el); else Array.prototype.forEach.call(h.el.getElementsByTagNameNS(RDF_NS, 'li'), function (li) { if ((li.getAttributeNS(RDF_NS, 'resource') || '').indexOf(SITE_URN) === 0) T.cut(li); }); });
    if (!items.length) return;
    var decl = bqDecl(r);
    rdfPut(T, r, function (ind) {
      return '\n' + ind + '<bqbiol:hasProperty' + decl + '>\n' + ind + '  <rdf:Bag>\n' +
        items.map(function (x) { return ind + '    <rdf:li rdf:resource="' + esc(siteUrn(x.sv, x.full)) + '"/>\n'; }).join('') + ind + '  </rdf:Bag>\n' + ind + '</bqbiol:hasProperty>';
    });
  }
  // the prefixes declared where the links go (Newt's files declare them once, on rdf:RDF) are not declared again
  function bqDecl(r) {
    var known = function (el, pfx, uri) { for (var e = el; e && e.nodeType === 1; e = e.parentNode) { var v = e.getAttribute('xmlns:' + pfx); if (v) return v === uri; } return false; };
    return r.desc && known(r.desc, 'bqbiol', BQB) && known(r.desc, 'rdf', RDF_NS) ? '' : ' xmlns:bqbiol="' + BQB + '" xmlns:rdf="' + RDF_NS + '"';
  }
  // a block of the glyph's RDF (block(indent): its text) put first in its description, made with what holds it where missing
  function rdfPut(T, r, block) {
    var g = r.g, pre = g.prefix ? g.prefix + ':' : '';
    if (r.desc) { var at = T.at.get(r.desc)[1]; T.ed.push([at, at, block(T.indent(r.desc) + '  ')]); return; }
    var gi = T.indent(g) + '  ', about = g.getAttribute('id') || '';
    var desc = function (ind) { return '\n' + ind + '<rdf:Description xmlns:rdf="' + RDF_NS + '" rdf:about="#' + esc(about) + '">' + block(ind + '  ') + '\n' + ind + '</rdf:Description>'; };
    var rdf = function (ind) { return '\n' + ind + '<rdf:RDF xmlns:rdf="' + RDF_NS + '">' + desc(ind + '  ') + '\n' + ind + '</rdf:RDF>'; };
    var ann = function (ind) { return '\n' + ind + '<' + pre + 'annotation>' + rdf(ind + '  ') + '\n' + ind + '</' + pre + 'annotation>'; };
    var into = function (el, text) { var a = T.at.get(el)[1]; T.ed.push([a, a, text]); };
    if (r.rdf) into(r.rdf, desc(T.indent(r.rdf) + '  '));
    else if (r.ann) into(r.ann, rdf(T.indent(r.ann) + '  '));
    else if (r.ext) into(r.ext, ann(T.indent(r.ext) + '  '));
    else {
      var nt = kidL(g, 'notes'), a2 = nt ? T.end(nt) : T.at.get(g)[1];
      T.ed.push([a2, a2, '\n' + gi + '<' + pre + 'extension>' + ann(gi + '  ') + '\n' + gi + '</' + pre + 'extension>']);
    }
  }

  // ---------- a glyph's references (Properties, References): PubMed and DOI ----------
  // In the editor's GraphML the node property References as graphml.write writes it (pubmed:N doi:10.x/y, separated by
  // spaces: the converter's annotation.references); in the SBGN-ML file the glyph's isDescribedBy links, read under either
  // qualifier set as sbgnml.read reads them (identifiers.org links and MIRIAM URNs; any other link is not a reference).
  //   refsOf(g, id) -> the property's text ('' for none)
  //   setRefs(g, id, text) -> g with the property set to text (empty: its data out), the key made where missing
  //   write() writes a glyph whose references differ from its file's (refsOut): a link gone is cut from its
  //   bqbiol:isDescribedBy bag (a bqmodel one stays), a new one goes into the first such bag, one made where missing
  //   (http://identifiers.org/pubmed:N, as the converter writes); graphml() takes them from the file (refsIn).
  var REFS = 'References';
  function refKey(G, name) { name = name || REFS; return Array.prototype.filter.call(G.doc.getElementsByTagNameNS(GNS, 'key'), function (k) { return k.getAttribute('attr.name') === name && (k.getAttribute('for') || 'node') === 'node'; })[0] || null; }
  function refData(G, id, k) { return k && G.node[id] ? kids(G.node[id].el, 'data').filter(function (d) { return d.getAttribute('key') === k.getAttribute('id'); })[0] || null : null; }
  function refKeys(text) {   // the references of a property's text as db:id (pubmed, doi), the converter's references() rules
    var out = [];
    String(text || '').split(/\s+/).forEach(function (x) {
      if (!x) return;
      var c = x.indexOf(':'), db = /^10\./.test(x) ? 'doi' : c > 0 ? x.slice(0, c).toLowerCase() : /^\d+$/.test(x) ? 'pubmed' : '', id = /^10\./.test(x) || c < 0 ? x : x.slice(c + 1);
      if (db === 'pmid') db = 'pubmed';
      if (db && id && out.indexOf(db + ':' + id) < 0) out.push(db + ':' + id);
    });
    return out;
  }
  function refKeyOf(link) {   // a link of the file as db:id, null where it is no identifiers.org link or MIRIAM URN
    var m = /^urn:miriam:([\w.-]+):(.+)$/.exec(link) || /^https?:\/\/identifiers\.org\/(?:([\w.-]+)\/|([\w.-]+):)(.+)$/i.exec(link);
    if (!m) return null;
    var db = (m.length > 3 ? m[1] || m[2] : m[1]).toLowerCase(), id = m.length > 3 ? m[3] : m[2];
    try { id = decodeURIComponent(id); } catch (e) {}
    return db + ':' + id;
  }
  function refsOf(t, id, opt) { var G = gml(t, opt), d = refData(G, id, refKey(G)); return d ? (d.textContent || '').trim() : ''; }
  function setRefs(t, id, text, opt) { return setProp(t, id, REFS, refKeys(text).join(' '), false, opt); }
  function setProp(t, id, name, v, keep, opt) {   // the node's property name set to v; none: its data out, or (keep) left empty
    var G = gml(t, opt);
    if (!G.node[id]) return t;
    var T = new Tags(t, G.doc), k = refKey(G, name), d = refData(G, id, k);
    if (d) {
      if (!v && !keep) { T.cut(d); return T.text(); }
      var s = T.at.get(d), close = s[2] ? null : t.lastIndexOf('</', T.end(d) - 1);
      if (close == null) T.ed.push([s[0], s[1], t.slice(s[0], s[1] - 2).replace(/\s+$/, '') + '>' + esc(v) + '</data>']);
      else T.ed.push([s[1], close, esc(v)]);
      return T.text();
    }
    if (!v && !keep) return t;
    var kid0 = k ? k.getAttribute('id') : null;
    if (!kid0) {   // a key of its own, after the last key (the first id d0, d1, ... no key uses)
      var keys = Array.prototype.slice.call(G.doc.getElementsByTagNameNS(GNS, 'key')), used = keys.map(function (x) { return x.getAttribute('id'); }), n = 0;
      while (used.indexOf('d' + n) >= 0) n++;
      kid0 = 'd' + n;
      var line = '<key attr.name="' + name + '" attr.type="string" for="node" id="' + kid0 + '"/>';
      if (keys.length) { var last = keys[keys.length - 1], e = T.end(last); T.ed.push([e, e, '\n' + T.indent(last) + line]); }
      else { var r0 = T.at.get(G.doc.documentElement)[1]; T.ed.push([r0, r0, '\n  ' + line]); }
    }
    var n0 = G.node[id].el, a = T.at.get(n0)[1];
    T.ed.push([a, a, '\n' + T.indent(n0) + '  <data key="' + kid0 + '">' + esc(v) + '</data>']);
    return T.text();
  }
  function refDesc(g) {   // the glyph's own description as sbgnml.read takes it: the first in its own extension or annotation
    var own = kids(g).filter(function (c) { return c.localName === 'extension' || c.localName === 'annotation'; });
    for (var k = 0; k < own.length; k++) { var d = own[k].getElementsByTagNameNS(RDF_NS, 'Description')[0]; if (d) return d; }
    return null;
  }
  function refLinks(d, local, keyOf) {   // [{ el (its rdf:li), key (db:id or null), mine (under bqbiol), q (its qualifier element) }] of the isDescribedBy bags (local: another qualifier's; keyOf: its keys)
    var out = [];
    local = local || 'isDescribedBy'; keyOf = keyOf || refKeyOf;
    if (d) kids(d).forEach(function (q) {
      if (q.localName !== local) return;
      Array.prototype.forEach.call(q.getElementsByTagNameNS(RDF_NS, 'li'), function (li) { var u = li.getAttributeNS(RDF_NS, 'resource') || ''; out.push({ el: li, key: keyOf(u), mine: q.namespaceURI === BQB, q: q }); });
    });
    return out;
  }
  function refLink(key) { var c = key.indexOf(':'); return 'http://identifiers.org/' + key.slice(0, c) + ':' + encodeURI(key.slice(c + 1)).replace(/%25/g, '%').replace(/[#?]/g, encodeURIComponent); }
  //   refsAbout(st, id) -> the glyph's references under bqmodel:isDescribedBy in the file (db:id), which write() never cuts
  function refsAbout(st, id, opt) { var S = sbgn(st, opt), g = S.glyph[id]; return g ? refLinks(refDesc(g.el)).filter(function (x) { return !x.mine && x.key; }).map(function (x) { return x.key; }) : []; }
  function refCmp(k) { return /^doi:/.test(k) ? k.toLowerCase() : k; }   // a DOI compares without case
  function refsOut(st, gtext, opt) {
    if (gtext.indexOf('"' + REFS + '"') < 0) return st;   // no references in the GraphML: the file's own are as read
    var G = gml(gtext, opt), k = refKey(G), S = sbgn(st, opt), T = null, crlf = st.indexOf('\r\n') >= 0;
    Object.keys(S.glyph).forEach(function (id) {
      if (!G.node[id]) return;
      var d0 = refData(G, id, k), want = refKeys(d0 ? d0.textContent : ''), g = S.glyph[id].el, desc = refDesc(g), L = refLinks(desc);
      // a link whose key the property cannot hold as it is (a space in it) is never taken for one gone
      L.forEach(function (x) { if (x.key && refKeys(x.key).join(' ') !== x.key) x.key = null; });
      var wantC = want.map(refCmp), have = L.map(function (x) { return x.key && refCmp(x.key); }).filter(Boolean);
      var gone = L.filter(function (x) { return x.mine && x.key && wantC.indexOf(refCmp(x.key)) < 0; }), add = want.filter(function (x) { return have.indexOf(refCmp(x)) < 0; });
      if (gone.length || add.length) T = linksPut(T || new Tags(st, S.doc), st, g, desc, L, gone, add, 'isDescribedBy', refLink, crlf);
    });
    return T ? T.text() : st;
  }
  // gone (links of L) cut from the glyph's bqbiol:<local> bags, add (keys) written into the first one left, made where
  // missing (linkOf(key): the link written); a bag left with none: its qualifier out, the description with it when
  // nothing else is left
  function linksPut(T, st, g, desc, L, gone, add, local, linkOf, crlf) {
    var e0 = T.ed.length, cutQ = [];
    gone.forEach(function (x) {   // a bag left with none: its qualifier out (the description with it when nothing else is left)
      if (L.filter(function (y) { return y.q === x.q; }).every(function (y) { return gone.indexOf(y) >= 0; })) { if (cutQ.indexOf(x.q) < 0) cutQ.push(x.q); }
      else T.cut(x.el);
    });
    var left = kids(desc || g).filter(function (c) { return cutQ.indexOf(c) < 0; });
    if (desc && cutQ.length && !left.length && !add.length) {
      var top = desc; while (top.parentNode && top.parentNode !== g && kids(top.parentNode).length === 1) top = top.parentNode;
      T.cut(top);
    } else {
      cutQ.forEach(function (q) { T.cut(q); });
      if (add.length) {
        var bag = L.filter(function (x) { return x.q.namespaceURI === BQB && x.q.localName === local && cutQ.indexOf(x.q) < 0; }).map(function (x) { return x.el.parentNode; })[0];
        var lis = function (ind) { return add.map(function (x) { return '\n' + ind + '<rdf:li rdf:resource="' + esc(linkOf(x)) + '"/>'; }).join(''); };
        if (bag) {   // before the bag's end tag; on its own line when the end tag stands on one
          var c = st.lastIndexOf('</', T.end(bag) - 1), nl = st.lastIndexOf('\n', c), alone = nl >= 0 && /^[ \t\r]*$/.test(st.slice(nl + 1, c));
          var li0 = kids(bag).filter(function (c) { return c.localName === 'li'; })[0];   // the bag's own lines' indent
          if (alone) T.ed.push([st[nl - 1] === '\r' ? nl - 1 : nl, st[nl - 1] === '\r' ? nl - 1 : nl, lis(li0 ? T.indent(li0) : T.indent(bag) + '  ')]);
          else T.ed.push([c, c, add.map(function (x) { return '<rdf:li rdf:resource="' + esc(linkOf(x)) + '"/>'; }).join('')]);
        } else {
          var r = { g: g, desc: desc, ext: kidL(g, 'extension'), ann: kidL(kidL(g, 'extension'), 'annotation'), rdf: kidL(kidL(kidL(g, 'extension'), 'annotation'), 'RDF') }, decl = bqDecl(r);
          rdfPut(T, r, function (ind) { return '\n' + ind + '<bqbiol:' + local + decl + '>\n' + ind + '  <rdf:Bag>' + lis(ind + '    ') + '\n' + ind + '  </rdf:Bag>\n' + ind + '</bqbiol:' + local + '>'; });
        }
      }
    }
    if (crlf) for (var j = e0; j < T.ed.length; j++) T.ed[j][2] = T.ed[j][2].replace(/\r?\n/g, '\r\n');   // the file's line ends
    return T;
  }
  function refsIn(st, gtext, opt) {   // graphml(): each glyph's References as its file gives them
    if (st.indexOf('isDescribedBy') < 0 && gtext.indexOf('"' + REFS + '"') < 0) return gtext;
    var S = sbgn(st, opt), G = gml(gtext, opt), k = refKey(G), out = gtext;
    Object.keys(S.glyph).forEach(function (id) {
      if (!G.node[id]) return;
      var file = refKeys(refLinks(refDesc(S.glyph[id].el)).map(function (x) { return x.key; }).filter(Boolean).join(' '));
      var now = refKeys(refData(G, id, k) ? refData(G, id, k).textContent : '');
      if (file.join(' ') !== now.join(' ')) { out = setRefs(out, id, file.join(' '), opt); G = gml(out, opt); k = refKey(G); }
    });
    return out;
  }
  // ---------- a glyph's identifiers (Properties, Identifiers): UniProt, HGNC, ChEBI, GO, MeSH ----------
  // The links under bqbiol:is in the glyph's RDF. The editor's GraphML holds them only once changed here, as the node
  // property Identity (db:id keys separated by spaces, chebi:CHEBI:15346, go:GO:0016573, hgnc:11389; kept when empty, so
  // none left means none); without it the file's are the glyph's. write() writes a glyph whose Identity differs from its
  // file's (idsOut) as refsOut does, under bqbiol:is, as the converter writes them (http://identifiers.org/uniprot:Q15831,
  // hgnc:11389, CHEBI:15346, GO:0016573, mesh:D012345); a link of another database or under another qualifier is never
  // touched.
  //   idsOf(g, st, id) -> [{ q, key, link }]: every link of the glyph's own description in st (q its qualifier as
  //     written), every db:id under bqbiol:is replaced by the Identity property where it is set
  //   setIds(g, id, keys, opt, local) -> g with the property set to keys (an array); local 'hasVersion': a family's
  //     members, the property Identity versions, written under bqbiol:hasVersion the same way; local 'isEncodedBy' (a protein's
  //     gene: HGNC, NCBI Gene, Ensembl, RefSeq) and 'hasProperty' (its EC numbers) the same, properties Identity encoded
  //     by and Identity properties (a site's urn:sbgn:site: link under bqbiol:hasProperty has no key, so it is kept)
  var BQM = 'http://biomodels.net/model-qualifiers/', IDS = 'Identity', ID_Q = { is: 'Identity', hasVersion: 'Identity versions', isEncodedBy: 'Identity encoded by', hasProperty: 'Identity properties' }, IDS_DB = ['uniprot', 'hgnc', 'hgnc.symbol', 'chebi', 'go', 'mesh'], IDS_LINK = { uniprot: 'uniprot:', hgnc: 'hgnc:', 'hgnc.symbol': 'hgnc.symbol:', chebi: '', go: '', mesh: 'mesh:' };
  function idKeyOf(link) {   // refKeyOf's db:id with CellDesigner's obo. names as identifiers.org's, ChEBI's and GO's prefix in the id, HGNC's not
    var m = /^https?:\/\/identifiers\.org\/(CHEBI|GO):(.+)$/i.exec(link), k = m ? m[1].toLowerCase() + ':' + m[2] : refKeyOf(link);
    if (!k) return null;
    var c = k.indexOf(':'), db = k.slice(0, c).replace(/^obo\.(chebi|go)$/, '$1'), v = k.slice(c + 1);
    if (db === 'chebi' || db === 'go') v = db.toUpperCase() + ':' + v.replace(/^(chebi|go):/i, '');
    else if (db === 'hgnc') v = v.replace(/^hgnc:/i, '');
    else if (db === 'uniprot' || db === 'mesh') v = v.toUpperCase();
    return db + ':' + v;
  }
  function idMine(x) { return x.mine && !!x.key && /^[\w.]+:\S+$/.test(x.key); }   // any db:id under bqbiol:is (an HGNC symbol too): the property holds it, so it can be taken out
  function idLink(key) { var c = key.indexOf(':'), db = key.slice(0, c); return IDS_DB.indexOf(db) >= 0 ? 'http://identifiers.org/' + IDS_LINK[db] + key.slice(c + 1) : refLink(key); }
  function idsOf(t, st, id, opt) {
    var G = gml(t, opt), S = sbgn(st, opt), g = S.glyph[id], desc = g ? refDesc(g.el) : null, out = [], d = {};
    Object.keys(ID_Q).forEach(function (l) { d[l] = refData(G, id, refKey(G, ID_Q[l])); });
    if (desc) kids(desc).forEach(function (q) {
      if (q.namespaceURI !== BQB && q.namespaceURI !== BQM) return;
      var qn = (q.namespaceURI === BQB ? 'bqbiol:' : 'bqmodel:') + q.localName, l = q.namespaceURI === BQB && ID_Q[q.localName] ? q.localName : null;
      Array.prototype.forEach.call(q.getElementsByTagNameNS(RDF_NS, 'li'), function (li) {
        var u = li.getAttributeNS(RDF_NS, 'resource') || '', x = { q: qn, link: u, key: idKeyOf(u), mine: !!l };
        if (!l || !d[l] || !idMine(x)) out.push(x);
      });
    });
    Object.keys(ID_Q).forEach(function (l) { if (d[l]) (d[l].textContent || '').split(/\s+/).filter(Boolean).forEach(function (k) { out.push({ q: 'bqbiol:' + l, link: idLink(k), key: k }); }); });
    return out;
  }
  function setIds(t, id, keys, opt, local) { return setProp(t, id, ID_Q[local || 'is'], keys.join(' '), true, opt); }
  function idsOut(st, gtext, opt) {
    Object.keys(ID_Q).forEach(function (l) {
      if (gtext.indexOf('"' + ID_Q[l] + '"') < 0) return;   // nothing changed here: the file's own as read
      var G = gml(gtext, opt), k = refKey(G, ID_Q[l]), S = sbgn(st, opt), T = null, crlf = st.indexOf('\r\n') >= 0;
      Object.keys(S.glyph).forEach(function (id) {
        var d0 = G.node[id] && refData(G, id, k);
        if (!d0) return;
        var want = (d0.textContent || '').split(/\s+/).filter(Boolean), g = S.glyph[id].el, desc = refDesc(g), L = refLinks(desc, l, idKeyOf);
        var have = L.filter(function (x) { return x.mine; }).map(function (x) { return x.key; }).filter(Boolean);   // under bqbiol only (a bqmodel:is one is not the glyph's identity)
        var gone = L.filter(function (x) { return idMine(x) && want.indexOf(x.key) < 0; }), add = want.filter(function (x) { return have.indexOf(x) < 0; });
        if (gone.length || add.length) T = linksPut(T || new Tags(st, S.doc), st, g, desc, L, gone, add, l, idLink, crlf);
      });
      if (T) st = T.text();
    });
    return st;
  }
  // ---------- lines at a complex's members, put right on opening ----------
  // A complex's member has no lines of its own (SBGN PD 2.1, 2.3.4: a subunit has no incoming or outgoing arcs). The editor's
  // own rule, a twin of the converter's (rules.to_complex; the same on every route there): a line drawn to or from a
  // member is joined to the outermost complex around it, its end on the complex's outline (SBGN-ML; GraphML: its centre), and
  // a line within one complex (two of its members, or a member and the complex) is taken out, as is a member's line
  // that repeats one the complex has. SBGN-ML and yEd GraphML; only the ends and lines it touches change.
  //   membersOut(t) -> { text, said: [one line per line changed] } (text unchanged and said empty when nothing is)
  var KIND_Y = { white_circle: 'catalysis', t_shape: 'inhibition', crows_foot_one: 'inhibition', white_diamond: 'modulation',
                 white_delta: 'stimulation', white_delta_bar: 'trigger', delta: 'production' };   // graphml.HEAD; else a plain line
  var PLAIN = { consumption: 1, 'logic arc': 1, 'equivalence arc': 1 };   // sbgnml.HEAD: one plain line
  var NOT_ENDS = { 'state variable': 1, 'unit of information': 1, cardinality: 1, annotation: 1 };   // glyphs no line is read at
  function membersOut(t, opt) {
    if (t.charCodeAt(0) === 0xFEFF) { var r0 = membersOut(t.slice(1), opt); r0.text = '﻿' + r0.text; return r0; }
    var said = [];
    if (!/com\.yworks\.sbgn\.Complex|class\s*=\s*["']complex/.test(t)) return { text: t, said: said };   // no complex: nothing to read
    var doc = new (DP(opt))().parseFromString(t, 'application/xml'), top = doc.documentElement;
    if (!top || (top.localName !== 'sbgn' && top.localName !== 'graphml')) return { text: t, said: said };
    var yed = top.localName === 'graphml', root = yed ? top : kid(top, 'map');   // SBGN-ML: the first map, the one edited
    if (!root) return { text: t, said: said };
    var T = null, nodes = new Map(), twice = new Set(), owner = new Map(), arcs = [];
    var lab = function (el) {   // a node as found on the drawing: its label, else its kind
      if (yed) { var r = realizer(el), l = r ? kids(r, 'NodeLabel').filter(function (x) { return !x.getAttribute('iconData'); })[0] : null;
        return (l && l.textContent.trim()) || (r ? cfgOf(r) : 'node'); }
      var lb = kid(el, 'label'); return (lb && (lb.getAttribute('text') || '').trim()) || el.getAttribute('class') || 'glyph';
    };
    var isCx = function (el) { if (yed) { var r = realizer(el); return !!r && cfgOf(r) === 'Complex'; } return /^complex( multimer)?$/.test(el.getAttribute('class') || ''); };
    var up = function (el) {   // the node or glyph holding el, or null
      for (var p = el.parentNode; p && p.nodeType === 1 && p !== root; p = p.parentNode) if (p.localName === (yed ? 'node' : 'glyph')) return p;
      return null;
    };
    var outer = function (el) { var out = null; for (var p = up(el); p; p = up(p)) if (isCx(p)) out = p; return out; };
    (function walk(el) {
      kids(el).forEach(function (c) {
        var id = c.getAttribute('id');
        if (c.localName === (yed ? 'node' : 'glyph') && id && !NOT_ENDS[c.getAttribute('class')]) { if (nodes.has(id)) twice.add(id); nodes.set(id, c); }
        if (!yed && c.localName === 'port') owner.set(id, c.parentNode);
        if (c.localName === (yed ? 'edge' : 'arc')) arcs.push(c);
        walk(c);
      });
    })(root);
    var at = function (id) { return twice.has(id) ? null : nodes.get(id) || owner.get(id) || null; };   // an id two glyphs share left alone
    var head = function (a) {
      if (!yed) return PLAIN[a.getAttribute('class')] ? 'plain' : a.getAttribute('class');
      var ar = a.getElementsByTagNameNS(YNS, 'Arrows')[0]; return KIND_Y[ar ? ar.getAttribute('target') : ''] || 'plain';
    };
    var key = function (s, e, a) { return s.getAttribute('id') + '\u0000' + e.getAttribute('id') + '\u0000' + head(a); };
    var box = function (g) { var b = kid(g, 'bbox'); return b ? ['x', 'y', 'w', 'h'].map(function (k) { return F(b.getAttribute(k)); }) : null; };
    var xy = function (p) { return p ? [F(p.getAttribute('x')), F(p.getAttribute('y'))] : null; };
    var ends = new Set();
    arcs.forEach(function (a) { var s = at(a.getAttribute('source')), e = at(a.getAttribute('target')); if (s && e) ends.add(key(s, e, a)); });
    arcs.forEach(function (a) {
      var s = at(a.getAttribute('source')), e = at(a.getAttribute('target'));
      if (!s || !e) return;
      var cs = outer(s), ce = outer(e);
      if (!cs && !ce) return;
      T = T || new Tags(t, doc);
      var what = lab(s) + ' → ' + lab(e);
      if ((cs || s) === (ce || e)) { T.cut(a); said.push(what + ': within the complex ' + lab(cs || ce) + ', taken out'); return; }
      var k = key(cs || s, ce || e, a);
      if (ends.has(k)) { T.cut(a); said.push(what + ': drawn to a member, the same line as its complex\'s, taken out'); return; }
      ends.add(k);
      var nx = kids(a, 'next').map(xy), p0 = yed ? null : xy(kid(a, 'start')), p1 = yed ? null : xy(kid(a, 'end'));
      [[cs, 'source', 'start', 'sx', 'sy', nx[0] || p1], [ce, 'target', 'end', 'tx', 'ty', nx[nx.length - 1] || p0]].forEach(function (x) {
        var c = x[0];
        if (!c) return;
        T.set(a, x[1], c.getAttribute('id'));
        if (yed) { var pt = a.getElementsByTagNameNS(YNS, 'Path')[0]; if (pt) { T.set(pt, x[3], '0.0'); T.set(pt, x[4], '0.0'); } return; }
        var p = kid(a, x[2]), b = box(c);   // the end on the complex's outline, toward the line's next point
        if (p && b) { var q = x[5] ? boxCut(b, x[5]) : centre(b); T.set(p, 'x', num(q[0])); T.set(p, 'y', num(q[1])); }
      });
      said.push(what + ': drawn to ' + [[cs, s], [ce, e]].filter(function (x) { return x[0]; }).map(function (x) { return lab(x[1]) + ', a member of ' + lab(x[0]); }).join(', and ') + ', joined to the complex');
    });
    return { text: T ? T.text() : t, said: said };
  }
  function membersSaid(said) {   // what membersOut put right, as one sentence for the status line, or null
    if (!said.length) return null;
    return (said.length > 1 ? said.length + ' lines' : 'A line') + ' at complex members put right, as a complex\'s member has no lines of its own in SBGN: ' + said.join('; ') + '.';
  }
  function sitesOut(t, opt) {
    if (t.charCodeAt(0) === 0xFEFF) return '﻿' + sitesOut(t.slice(1), opt);   // a byte-order mark kept, the text read after it
    var doc = new (DP(opt))().parseFromString(t, 'application/xml'), T = new Tags(t, doc), any = false;
    Array.prototype.forEach.call(doc.getElementsByTagName('*'), function (g) {
      if (g.localName !== 'glyph') return;
      var moved = [];
      svsOf(g).forEach(function (sv) {
        var st = kid(sv, 'state'), vr = st && st.getAttribute('variable');
        if (!vr) return;
        var val = st.getAttribute('value') || '';
        moved.push({ sv: sv.getAttribute('id') || '', full: val + '@' + vr }); T.unset(st, 'variable'); svWiden(T, sv, val);
      });
      if (!moved.length) return;
      any = true;
      var r = rdfOf(g), mv = moved.map(function (x) { return x.sv; });
      siteWrite(T, r, moved.concat(r.items.filter(function (x) { return mv.indexOf(x.sv) < 0; })));
    });
    return any ? T.text() : t;
  }
  // ---- a yEd GraphML map's sites (notes/sites-per-map.md): drawn, a state variable's label P@S1177; hidden, the label P
  // and the site in the node's property PTM, where the converter reads it back (a label of a
  // value alone takes the first unused site of that value). A node whose PTM holds more than sites (free text) is left as
  // it is; a value or site with a space inside stays drawn (the property's sites are split at spaces). A label with no
  // value (" @T456") keeps "@T456", which the converter, matching by value, leaves in PTM
  var G_SITE = /^[^@\s]*@\S+$/;
  function gSitesOf(G) {   // per node with state variables: { id, svs: [{ text, look }], ptm: its sites or null, ok }
    var out = [];
    G.R = G.R || resources(G);
    G.ids.forEach(function (id) {
      var svs = labelsOf(G, id).icons.filter(function (q) { return q[1].kind === 'StateVariable'; });
      if (!svs.length) return;
      var p = propEl(G, id, 'PTM'), all = p ? ownText(p).split(/\s+/).filter(Boolean) : [];
      out.push({ id: id, svs: svs.map(function (q) { return { text: q[1].text || '', look: q[1].look }; }), ptm: p ? all : null, ok: all.every(function (x) { return G_SITE.test(x); }) });
    });
    return out;
  }
  function gValue(x) { return x.slice(0, x.indexOf('@')); }
  function gToken(x) { var k = x.indexOf('@'); return k < 0 ? x : x.slice(0, k).trim() + x.slice(k); }   // a label as a site of PTM (" @T456": "@T456")
  // the node's labels with the sites its PTM keeps for them (a label's value, its spaces aside, matched), and the sites left
  function gShown(n) {
    var texts = n.svs.map(function (s) { return s.text; }), drawn = texts.map(gToken), left = (n.ptm || []).filter(function (x) { return drawn.indexOf(x) < 0; });
    return [texts.map(function (x) {
      if (x.indexOf('@') >= 0) return x;
      var k = -1; left.some(function (y, i) { if (gValue(y) === x.trim()) k = i; return k >= 0; });
      return k < 0 ? x : x + left.splice(k, 1)[0].replace(/^[^@]*/, '');
    }), left];
  }
  function gSiteDrawn(x) { var k = x.indexOf('@'); return k >= 0 && k < x.length - 1; }
  function gHideable(x) { var k = x.indexOf('@'); return k >= 0 && k < x.length - 1 && !/\s/.test(gToken(x)); }   // a site and a value with no space inside
  function graphmlSitesState(t, opt) {
    var N = gSitesOf(gml(t, opt)), drawn = N.some(function (n) { return n.svs.some(function (s) { return gSiteDrawn(s.text); }); });
    return { drawn: drawn, hidden: !drawn && N.some(function (n) { return n.ok && gShown(n)[0].some(function (x, j) { return x !== n.svs[j].text; }); }) };
  }
  // the map with every site drawn (on) or hidden: each state variable's label changed, the node's PTM written
  function graphmlSites(t, on, opt) {
    var G0 = gml(t, opt), N = gSitesOf(G0), ch = [], P = {};
    N.forEach(function (n) {
      if (!n.ok) return;
      var texts, ptm;
      if (on) { var s = gShown(n); texts = s[0]; ptm = s[1]; }
      else {
        var hid = [];
        texts = n.svs.map(function (s) { if (!gHideable(s.text)) return s.text; hid.push(gToken(s.text)); return gValue(s.text); });
        ptm = hid.concat((n.ptm || []).filter(function (x) { return hid.indexOf(x) < 0; }));
      }
      var any = false;
      texts.forEach(function (x, j) { if (x !== n.svs[j].text) { any = true; ch.push([n.id, j, x, n.svs[j].look]); } });
      if (any) P[n.id] = { PTM: ptm.length ? ptm.join('\n') : null };
    });
    if (!ch.length) return t;
    var icon = {};   // each label's icon (svIcon: shared by text, font and look, made where missing)
    ch.forEach(function (c) {
      var small = smallOf(t, c[0], opt, G0), key = [c[2], small, c[3]].join('\u0001');
      if (icon[key]) return;
      var r = svIcon(t, c[2], opt, small, 'StateVariable', c[3]);
      if (r[1] !== t) { t = r[1]; G0 = gml(t, opt); }
      icon[key] = [r[0], r[2]];
    });
    var G = gml(t, opt), T = new Tags(t, G.doc);
    ch.forEach(function (c) {
      var n = G.node[c[0]], q = labelsOf(G, c[0]).icons.filter(function (x) { return x[1].kind === 'StateVariable'; })[c[1]], r = icon[[c[2], smallOf(t, c[0], opt, G), c[3]].join('\u0001')];
      var p = q[0].getElementsByTagNameNS(YNS, 'SmartNodeLabelModelParameter')[0], rx = F(p.getAttribute('nodeRatioX')), ry = F(p.getAttribute('nodeRatioY'));
      T.set(q[0], 'iconData', r[0]); T.set(q[0], 'width', repr(r[1][0])); T.set(q[0], 'height', repr(r[1][1]));
      T.set(q[0], 'x', repr((0.5 + rx) * n.box[2] - r[1][0] / 2)); T.set(q[0], 'y', repr((0.5 + ry) * n.box[3] - r[1][1] / 2));
    });
    return setPropsAll(T.text(), P, opt);
  }
  // the map's sites: drawn (a state variable with its site) and hidden (a site kept on the glyph, sitesIn would draw it)
  function sitesState(t, opt) {
    var drawn = /<([\w.-]+:)?state\s[^>]*\bvariable\s*=\s*("[^"]|'[^'])/.test(t);
    return { drawn: drawn, hidden: !drawn && sitesIn(t, opt) !== t };
  }
  // the site kept hidden for glyph gid's j-th state variable (value@site, as sitesIn would draw it: its own link, else a
  // link or a PTM site of its value), or null; drop: the text with that site taken out
  function siteOf(t, gid, j, drop, opt) {
    var doc = new (DP(opt))().parseFromString(t, 'application/xml'), T = new Tags(t, doc), g = null;
    Array.prototype.some.call(doc.getElementsByTagName('*'), function (e) { if (e.localName === 'glyph' && e.getAttribute('id') === gid) g = e; return !!g; });
    var sv = g && svsOf(g)[j], st = sv && kid(sv, 'state');
    if (!st || st.getAttribute('variable')) return drop ? t : null;
    var val = st.getAttribute('value') || '', id = sv.getAttribute('id') || '', r = rdfOf(g), k, at = -1;
    var valOf = function (x) { return x.slice(0, x.indexOf('@')); };
    for (k = 0; k < r.items.length && at < 0; k++) if (r.items[k].sv === id && valOf(r.items[k].full) === val) at = k;
    for (k = 0; k < r.items.length && at < 0; k++) if (valOf(r.items[k].full) === val) at = k;
    if (at >= 0) {
      if (!drop) return r.items[at].full;
      siteWrite(T, r, r.items.filter(function (x, i) { return i !== at; })); return T.text();
    }
    var shown = svsOf(g).map(function (c) { var s = kid(c, 'state'), v = s && s.getAttribute('variable'); return v ? (s.getAttribute('value') || '') + '@' + v : null; });
    var p = ptmOf(T, g), left = p.sites.filter(function (x) { return shown.indexOf(x) < 0; }), pk = -1;
    for (k = 0; k < left.length && pk < 0; k++) if (valOf(left[k]) === val) pk = k;
    if (pk < 0) return drop ? t : null;
    if (!drop) return left[pk];
    var gone = p.sites.indexOf(left[pk]);
    ptmWrite(T, g, p, p.sites.filter(function (x, i) { return i !== gone; }), g.prefix ? g.prefix + ':' : '');
    return T.text();
  }
  function sitesIn(t, opt) {
    if (t.charCodeAt(0) === 0xFEFF) return '﻿' + sitesIn(t.slice(1), opt);
    var doc = new (DP(opt))().parseFromString(t, 'application/xml'), T = new Tags(t, doc), any = false;
    Array.prototype.forEach.call(doc.getElementsByTagName('*'), function (g) {
      if (g.localName !== 'glyph') return;
      var r = rdfOf(g), p = ptmOf(T, g), svs = svsOf(g), shown = [];
      svs.forEach(function (sv) {
        var st = kid(sv, 'state'), vr = st && st.getAttribute('variable');
        if (vr) { var full = (st.getAttribute('value') || '') + '@' + vr; shown.push(full); var b0 = T.ed.length; svWiden(T, sv, full, true); if (T.ed.length > b0) any = true; }
      });
      if (!r.items.length && !p.sites.length) return;
      var items = r.items.slice(), left = p.sites.filter(function (x) { return shown.indexOf(x) < 0; }), took = false;
      var valOf = function (x) { return x.slice(0, x.indexOf('@')); };
      svs.forEach(function (sv) {   // a circle showing no site: its own link first, then a link or a PTM site of its value
        var st = kid(sv, 'state');
        if (!st || st.getAttribute('variable')) return;
        var val = st.getAttribute('value') || '', id = sv.getAttribute('id') || '', k, site = null;
        for (k = 0; k < items.length && site === null; k++) if (items[k].sv === id && valOf(items[k].full) === val) site = items.splice(k, 1)[0].full;
        for (k = 0; k < items.length && site === null; k++) if (valOf(items[k].full) === val) site = items.splice(k, 1)[0].full;
        for (k = 0; k < left.length && site === null; k++) if (valOf(left[k]) === val) site = left.splice(k, 1)[0];
        if (site === null) return;
        T.set(st, 'variable', site.slice(site.indexOf('@') + 1)); svWiden(T, sv, site);
        took = true;
      });
      if (!took) return;
      any = true;
      if (items.length !== r.items.length) siteWrite(T, r, items);
      if (left.length !== p.sites.filter(function (x) { return shown.indexOf(x) < 0; }).length || left.length !== p.sites.length) ptmWrite(T, g, p, left, g.prefix ? g.prefix + ':' : '');
    });
    return any ? T.text() : t;
  }

  // ---------- copy and paste between SBGN-ML maps ----------
  //   clipOut(sbgnText, ids) -> the clipboard of the glyphs ids (GraphML node ids, which are the glyph ids) as the file
  //     has them: each top glyph's own XML byte for byte (what it holds with it: state variables, units, members, ports,
  //     label, notes, annotation, extensions), a glyph inside another copied one going with it; every arc both of whose
  //     ends (a glyph or a port) are in the copy; the namespaces in scope, the map's kind (mapKind), and the box round the
  //     glyphs and the arcs' points. Per glyph: its id, box and the compartmentRef kept where that compartment is copied
  //     too (ref), else null. null when no glyph of ids is in the file
  //   clipIn(sbgnText, clip, o) -> { text, ids, tops, arcs }: the copy written into the map, the top glyphs after its
  //     last top glyph, the arcs after its last arc; each place moved by o.dx, o.dy (an arc's control points too); every id kept where it is free (not
  //     in the text, nor o.taken(id)), else <id>_2, _3, ..., arc ends and compartmentRefs following; a top glyph
  //     whose compartment was not copied in o.refs[its old id] (a compartment of the map, or none). The copy's SBGN-ML
  //     elements in the map's namespace and prefix. ids: old -> new; tops: the new ids of the top glyphs; arcs: of the arcs
  var NESTED = /^(terminal|state variable|unit of information|cardinality|existence|location|outcome)$/;
  function clipOut(t, ids, opt) {
    var S = sbgn(t, opt), T = new Tags(t, S.doc), want = {}, tops = [], covered = {};
    (ids || []).forEach(function (id) { if (S.glyph[id]) want[id] = 1; });
    Object.keys(want).forEach(function (id) {
      var el = S.glyph[id].el;
      for (var up = el.parentNode; up && up.localName === 'glyph'; up = up.parentNode) if (want[up.getAttribute('id')]) return;
      if (el.parentNode.localName === 'glyph' && NESTED.test(el.getAttribute('class') || '')) return;   // a terminal, a state variable, a unit: only inside its glyph
      tops.push(el);
    });
    if (!tops.length) return null;
    var pos = function (el) { return T.at.get(el)[0]; };
    tops.sort(function (a, b) { return pos(a) - pos(b); });
    tops.forEach(function (el) {
      covered[el.getAttribute('id')] = 1;
      Array.prototype.forEach.call(el.getElementsByTagName('*'), function (c) { if (c.getAttribute('id')) covered[c.getAttribute('id')] = 1; });
    });
    var map = kids(S.doc.documentElement, 'map')[0];
    var arcs = kids(map, 'arc').filter(function (a) { return covered[a.getAttribute('source')] && covered[a.getAttribute('target')]; });
    var decl = [];
    [S.doc.documentElement, map].forEach(function (e) {
      for (var i = 0; i < e.attributes.length; i++) { var a = e.attributes[i]; if (/^xmlns(:|$)/.test(a.name) && !decl.some(function (d) { return d[0] === a.name; })) decl.push([a.name, a.value]); }
    });
    if (map.namespaceURI && !decl.some(function (d) { return d[0] === (map.prefix ? 'xmlns:' + map.prefix : 'xmlns'); })) decl.push([map.prefix ? 'xmlns:' + map.prefix : 'xmlns', map.namespaceURI]);
    var slice = function (el) { return t.slice(T.at.get(el)[0], T.end(el)); };
    var x1 = Infinity, y1 = Infinity, x2 = -Infinity, y2 = -Infinity, grow = function (x, y, w, h) { if (isNaN(x) || isNaN(y)) return; x1 = Math.min(x1, x); y1 = Math.min(y1, y); x2 = Math.max(x2, x + (w || 0)); y2 = Math.max(y2, y + (h || 0)); };
    var glyphs = tops.map(function (el) {
      var id = el.getAttribute('id'), b = S.glyph[id].box, ref = el.parentNode.localName === 'map' ? el.getAttribute('compartmentRef') : null;
      grow(b[0], b[1], b[2], b[3]);
      return { id: id, box: b, ref: ref && covered[ref] ? ref : null, xml: slice(el) };
    });
    arcs.forEach(function (a) { kids(a).forEach(function (c) { if (/^(start|end|next)$/.test(c.localName)) grow(F(c.getAttribute('x')), F(c.getAttribute('y'))); }); });
    return { fmt: 'sbgn', kind: mapKind(t), ns: map.namespaceURI || '', decl: decl, glyphs: glyphs, arcs: arcs.map(function (a) { return { id: a.getAttribute('id'), xml: slice(a) }; }),
             box: [x1, y1, x2 - x1, y2 - y1], all: Object.keys(covered), circles: clipCircles(circlesOf(t, opt), covered) };
  }
  function clipIn(t, clip, o, opt) {
    o = o || {};
    var S = sbgn(t, opt), map = kids(S.doc.documentElement, 'map')[0], ns = map.namespaceURI || '', pre = map.prefix || '', T = new Tags(t, S.doc);
    var wrap = '<clip-wrap' + clip.decl.map(function (d) { return ' ' + d[0] + '="' + esc(d[1]) + '"'; }).join('') + '>' + clip.glyphs.map(function (g) { return g.xml; }).join('') + clip.arcs.map(function (a) { return a.xml; }).join('') + '</clip-wrap>';
    var W = new (DP(opt))().parseFromString(wrap, 'application/xml');
    if (W.getElementsByTagName('parsererror').length) throw new Error('the copy could not be read');
    var used = {}, ids = {};
    Array.prototype.forEach.call(S.doc.getElementsByTagName('*'), function (e) { var i = e.getAttribute('id'); if (i) used[i] = 1; });
    var free = function (q) { return !used[q] && !(o.taken && o.taken(q)); };
    Array.prototype.forEach.call(W.documentElement.getElementsByTagName('*'), function (e) {
      var i = e.getAttribute('id');
      if (!i || ids[i] != null) return;
      var n = i;
      for (var k = 2; !free(n); k++) n = i + '_' + k;
      ids[i] = n; used[n] = 1;
    });
    Array.prototype.slice.call(W.documentElement.getElementsByTagName('*')).forEach(function (e) {   // a process on its line: its mark names the copy's two lines, else it goes (pasted without them, the copy is a free process)
      var v = e.namespaceURI === DRAWING && e.localName === 'drawing' ? e.getAttribute('bead') : null, q = v != null ? v.trim().split(/\s+/) : null;   // only the drawing record's mark (beadDrawings)
      if (!q) return;
      if (q.length >= 2 && ids[q[0]] != null && ids[q[1]] != null) { q[0] = ids[q[0]]; q[1] = ids[q[1]]; e.setAttribute('bead', q.join(' ')); return; }
      e.removeAttribute('bead');
      for (var x = e; x && x !== W.documentElement && !kids(x).length && !Array.prototype.some.call(x.attributes, function (a) { return !/^xmlns(:|$)/.test(a.name); }); ) { var up = x.parentNode; up.removeChild(x); x = up.localName === 'extension' ? up : null; }
    });
    var rename = clip.ns !== ns, SH = /^(bbox|port|start|end|next|point)$/;
    var fix = function (e) {   // ids, ends, references and places
      if (e.getAttribute('id') && ids[e.getAttribute('id')] != null) e.setAttribute('id', ids[e.getAttribute('id')]);
      if (e.localName === 'arc') ['source', 'target'].forEach(function (k) { var v = e.getAttribute(k); if (v && ids[v] != null) e.setAttribute(k, ids[v]); });
      if (e.localName === 'glyph' && e.parentNode !== W.documentElement && ids[e.getAttribute('compartmentRef')] != null) e.setAttribute('compartmentRef', ids[e.getAttribute('compartmentRef')]);   // a member's own
      for (var j = 0; j < e.attributes.length; j++) {   // an annotation about the glyph (rdf:about="#id"): about the copy
        var at = e.attributes[j], v0 = at.localName === 'about' && /^#/.test(at.value) ? at.value.slice(1) : null;
        if (v0 != null && ids[v0] != null) e.setAttributeNS(at.namespaceURI, at.name, '#' + ids[v0]);
      }
      if (e.namespaceURI === clip.ns && SH.test(e.localName) && e.getAttribute('x') != null) {
        e.setAttribute('x', num(F(e.getAttribute('x')) + (o.dx || 0))); e.setAttribute('y', num(F(e.getAttribute('y')) + (o.dy || 0)));
      }
      kids(e).forEach(fix);
    };
    var conv = function (doc, e) {   // the element in the map's namespace and prefix (a copy from a file of another SBGN-ML version or prefix)
      if (e.nodeType !== 1) return e.cloneNode(true);
      if (e.namespaceURI !== clip.ns) return e.cloneNode(true);
      var n = doc.createElementNS(ns || null, (pre ? pre + ':' : '') + e.localName);
      for (var i = 0; i < e.attributes.length; i++) { var a = e.attributes[i]; if (/^xmlns(:|$)/.test(a.name)) continue; if (a.namespaceURI) n.setAttributeNS(a.namespaceURI, a.name, a.value); else n.setAttribute(a.name, a.value); }
      for (var c = e.firstChild; c; c = c.nextSibling) n.appendChild(conv(doc, c));
      return n;
    };
    var XS = (opt && opt.XMLSerializer) || root.XMLSerializer, inScope = {};
    [S.doc.documentElement, map].forEach(function (e) { for (var i = 0; i < e.attributes.length; i++) { var a = e.attributes[i]; if (/^xmlns(:|$)/.test(a.name)) inScope[a.name] = a.value; } });
    var out = function (e) {   // its text, the declarations the map has already left off its start tag
      var x = new XS().serializeToString(rename || pre !== (e.prefix || '') ? conv(W, e) : e), m = x.match(/^<[^>]*>/), tag = m[0];
      tag = tag.replace(/\s(xmlns(?::[\w.-]+)?)="([^"]*)"/g, function (all, k, v) { return inScope[k] === v.replace(/&quot;/g, '"').replace(/&amp;/g, '&') ? '' : all; });
      return tag + x.slice(m[0].length);
    };
    var tops = [], arcsNew = [], gx = [], ax = [];
    kids(W.documentElement).forEach(function (e) {
      if (e.localName === 'glyph') {
        var old = e.getAttribute('id'), g = clip.glyphs.filter(function (q) { return q.id === old; })[0];
        fix(e);
        var ref = g && g.ref ? ids[g.ref] : o.refs ? o.refs[old] : null;
        if (ref) e.setAttribute('compartmentRef', ref); else e.removeAttribute('compartmentRef');
        tops.push(e.getAttribute('id')); gx.push(out(e));
      } else if (e.localName === 'arc') { fix(e); if (e.getAttribute('id')) arcsNew.push(e.getAttribute('id')); ax.push(out(e)); }
    });
    var topG = kids(map, 'glyph'), topA = kids(map, 'arc'), mInd = T.indent(map), ind = topG.length ? T.indent(topG[0]) : topA.length ? T.indent(topA[0]) : mInd + '  ';
    var lines = function (a) { return a.map(function (x) { return '\n' + ind + x; }).join(''); };
    if (topG.length) T.ed.push([T.end(topG[topG.length - 1]), T.end(topG[topG.length - 1]), lines(topA.length ? gx : gx.concat(ax))]);   // a map with no arcs: the arcs after the glyphs
    else if (topA.length) { var a0 = T.at.get(topA[0])[0]; T.ed.push([a0, a0, gx.map(function (x) { return x + '\n' + ind; }).join('')]); }
    if (topA.length) T.ed.push([T.end(topA[topA.length - 1]), T.end(topA[topA.length - 1]), lines(ax)]);
    if (!topG.length && !topA.length) {   // an empty map: everything before its end tag (a self-closed map opened)
      var sm = T.at.get(map), body = lines(gx.concat(ax)) + '\n' + mInd;
      if (sm[2]) T.ed.push([sm[1] - 2, sm[1], '>' + body + '</' + (pre ? pre + ':' : '') + 'map>']);
      else { var et = t.lastIndexOf('<', T.end(map) - 1), ls = t.lastIndexOf('\n', et - 1) + 1; T.ed.push([/^\s*$/.test(t.slice(ls, et)) ? ls - 1 : et, et, body]); }
    }
    var t2 = T.text(), L0 = clip.circles && clip.circles.length ? circlesOf(t2, opt) : null;
    if (L0) t2 = setCircles(t2, pasteCircles(L0, clip.circles, ids, o.dx || 0, o.dy || 0), opt);
    return { text: t2, ids: ids, tops: tops, arcs: arcsNew };
  }
  // the circles of Make a circle a copy takes (clipOut, and the GraphML's copy in the editor): those whose every member is
  // in it (covered: id -> 1), so the paste is a circle again; a circle copied in part is not taken (its members pasted free)
  function clipCircles(L, covered) {
    return L.filter(function (c) { return c.m.length && c.m.every(function (id) { return covered[id]; }); }).map(function (c) { return stepped({ id: c.id, x: c.x, y: c.y, r: c.r, m: c.m.slice() }, c.step); });
  }
  // the map's circles L with the copy's circles CL added, on the pasted ids (ids: old -> new) and moved by dx, dy, each
  // under a circle id not taken; a main before its joined circles, as the copy had them
  function pasteCircles(L, CL, ids, dx, dy) {
    var out = L.slice(), taken = {}; L.forEach(function (c) { taken[c.id] = 1; });
    CL.forEach(function (c) {
      if (!c.m.every(function (id) { return ids[id] != null; })) return;
      var n = 1; while (taken['circle' + n]) n++;
      taken['circle' + n] = 1;
      out.push(stepped({ id: 'circle' + n, x: +(c.x + dx).toFixed(2), y: +(c.y + dy).toFixed(2), r: c.r, m: c.m.map(function (id) { return ids[id]; }) }, c.step));
    });
    return out;
  }

  // ---------- a process on its line (a bead): book/process-on-line-2.html ----------
  // The process slides along the straight piece between the point before it on its main consumption (that line's last
  // bend point, else its node's end) and the point after it on its main production, turned with the piece; the two lines
  // are one straight line through it, every other consumption and production joins at an antenna's tip (on the outline in a
  // GraphML map's own file, below), a modulation keeps
  // its place on the square, turned with it. Kept in the GraphML as the process realizer's style property bead:
  // "<main consumption id> <main production id> <place along its range, 0 to 1>"; in the SBGN-ML file as the glyph's
  // extension <drawing xmlns=DRAWING bead="..."/>, its ports at the turned antenna tips. A GraphML map's own file
  // (opt.beadEnds 'outline') ends the two lines where they meet the level box's outline instead, as yEd draws no
  // antennas; the antennas are then the editor's (antFor). The range leaves SEEN of line
  // between an antenna's tip and the node or bend point at each end, and an arrowhead's HEAD more at a product's node.
  //   beadOf(g, pid) -> { kin, kout, f } or null; beadPair(g, pid, edgeIds) -> { kin, kout } or null (the one consumption
  //   and production, else the two among edgeIds); beadOn(g, pid, kin, kout) / beadOff(g, pid) -> g;
  //   beadsFit(g, prev) -> g with every bead on its line again (a slide read from prev: the process moved, its line not)
  var BEAD = 'com.yworks.sbgn.style.bead', BEAD_SEEN = 10, BEAD_HEAD = 10;
  function beadProp(r) { var sp = r && kid(r, 'StyleProperties'); return sp ? kids(sp, 'Property').filter(function (q) { return q.getAttribute('name') === BEAD; })[0] || null : null; }
  function beadOfR(r) {
    var p = beadProp(r), v = p ? (p.getAttribute('value') || '').trim().split(/\s+/) : [];
    if (v.length < 2) return null;
    var f = v.length > 2 ? F(v[2]) : 0.5;
    return { kin: v[0], kout: v[1], f: isFinite(f) ? Math.max(0, Math.min(1, f)) : 0.5 };
  }
  function beadValue(b) { return b.kin + ' ' + b.kout + ' ' + num(b.f); }
  function setBead(T, r, b) {   // b null: taken out, with its style properties when they held nothing else
    var p = beadProp(r), v = b ? beadValue(b) : null;
    if (p) {
      if (!b) { var sp0 = p.parentNode; if (kids(sp0).length === 1) T.cut(sp0); else T.cut(p); }
      else if (p.getAttribute('value') !== v) T.set(p, 'value', v);
      return;
    }
    if (!b) return;
    var y = r.prefix ? r.prefix + ':' : '', prop = '<' + y + 'Property class="java.lang.String" name="' + BEAD + '" value="' + esc(v) + '"/>', sp = kid(r, 'StyleProperties');
    if (sp && !T.at.get(sp)[2]) { var e1 = T.t.lastIndexOf('</', T.end(sp) - 1); T.ed.push([e1, e1, '  ' + prop + '\n' + T.indent(sp)]); return; }
    if (sp) { var s = T.at.get(sp); T.ed.push([s[0], s[1], '<' + y + 'StyleProperties>' + prop + '</' + y + 'StyleProperties>']); return; }
    var e2 = T.t.lastIndexOf('</', T.end(r) - 1), ind = T.indent(r);
    T.ed.push([e2, e2, '  <' + y + 'StyleProperties>\n' + ind + '    ' + prop + '\n' + ind + '  </' + y + 'StyleProperties>\n' + ind]);
  }
  function beadable(G, pid) {   // a process, an omitted or uncertain one (not an association or dissociation, nor a gate)
    var n = G.node[pid];
    if (!n || cfgOf(n.geo.parentNode) !== 'Process' || !PROC.test(classOfR(n.geo.parentNode) || '')) return false;
    return !kids(n.el, 'data').some(function (d) { return /^(association|dissociation)$/.test(ownText(d).trim()); });
  }
  function arcRole(G, e, pid, atEnd) {   // 'in', 'out' or 'mod': how arc e meets process pid (the editor's hubEnd)
    if (atEnd) return headOf(e) === 'none' ? 'in' : 'mod';
    var a = e.el.getElementsByTagNameNS(YNS, 'Arrows')[0], src = a ? a.getAttribute('source') || 'none' : 'none';
    return !isHub(G, e.t) && src === 'none' && headOf(e) === 'none' ? 'in' : 'out';
  }
  function arcsAt(G, pid) {   // [{ id, e, atEnd, role }] every end at pid (a line from pid to pid twice)
    var out = [];
    Object.keys(G.edge).forEach(function (id) {
      var e = G.edge[id];
      if (e.s === pid) out.push({ id: id, e: e, atEnd: false, role: arcRole(G, e, pid, false) });
      if (e.t === pid) out.push({ id: id, e: e, atEnd: true, role: arcRole(G, e, pid, true) });
    });
    return out;
  }
  function inBox(b, P) { return P[0] > b[0] + 0.01 && P[0] < b[0] + b[2] - 0.01 && P[1] > b[1] + 0.01 && P[1] < b[1] + b[3] - 0.01; }
  function boxExit(b, P, Q) {   // where P to Q leaves box b, for P inside it; else P
    if (!inBox(b, P)) return P;
    var d = [Q[0] - P[0], Q[1] - P[1]], best = Infinity;
    [[0, b[0]], [0, b[0] + b[2]], [1, b[1]], [1, b[1] + b[3]]].forEach(function (s) { if (d[s[0]]) { var u = (s[1] - P[s[0]]) / d[s[0]]; if (u > 0 && u < best) best = u; } });
    return best <= 1 ? [P[0] + d[0] * best, P[1] + d[1] * best] : P;
  }
  function beadTrack(G, pid, b) {   // { S, E, u, L, node }: the straight piece, its start and end as drawn, or null
    var ei = G.edge[b.kin], eo = G.edge[b.kout];
    if (!ei || !eo || b.kin === b.kout || !beadable(G, pid)) return null;
    var inEnd = ei.t === pid, outEnd = eo.t === pid;
    if ((!inEnd && ei.s !== pid) || (!outEnd && eo.s !== pid) || arcRole(G, ei, pid, inEnd) === 'mod' || arcRole(G, eo, pid, outEnd) !== 'out') return null;
    if (arcRole(G, ei, pid, inEnd) === 'out') { var fl = fluxAt(G, pid); if (fl[0].length || fl[1].length < 2 || fl[1].indexOf(ei) < 0) return null; }   // a production as its line in only for a reversible process (no consumption, productions both ways)
    var far = function (e, atEnd) {   // the point beyond the process on arc e, and the node when it is that node's end
      if (e.pts.length) return { P: atEnd ? e.pts[e.pts.length - 1] : e.pts[0], n: null };
      var n = G.node[atEnd ? e.s : e.t];
      if (!n || (atEnd ? e.s : e.t) === pid) return { P: null };
      var o = atEnd ? [e.off[0], e.off[1]] : [e.off[2], e.off[3]];
      return { P: [n.box[0] + n.box[2] / 2 + o[0], n.box[1] + n.box[3] / 2 + o[1]], n: n };
    };
    var A = far(ei, inEnd), B = far(eo, outEnd);
    if (!A.P || !B.P) return null;
    var S = A.n ? boxExit(A.n.box, A.P, B.P) : A.P, E = B.n ? boxExit(B.n.box, B.P, A.P) : B.P, L = Math.hypot(E[0] - S[0], E[1] - S[1]);
    if (L < 1) return null;
    return { S: S, E: E, u: [(E[0] - S[0]) / L, (E[1] - S[1]) / L], L: L, head: !!B.n };
  }
  function offAt(e, atEnd) { return atEnd ? [e.off[2], e.off[3]] : [e.off[0], e.off[1]]; }
  // centre to where a line along unit u leaves box b (w, h) round its centre
  function outlineAt(w, h, u) { var ax = Math.abs(u[0]) > 1e-9 ? w / 2 / Math.abs(u[0]) : Infinity, ay = Math.abs(u[1]) > 1e-9 ? h / 2 / Math.abs(u[1]) : Infinity; return Math.min(ax, ay); }
  function beadReach(G, pid, opt) {   // centre to antenna tip: half the side and the antenna its ports have (else the editor's); an end on the outline is no tip
    var n = G.node[pid], h = n.box[2] / 2, best = 0;
    var ol = opt && opt.beadEnds === 'outline';   // only a GraphML map's own file ends a bead's lines on its outline: elsewhere a short antenna's tip on a slant may lie that close
    arcsAt(G, pid).forEach(function (a) { if (a.role !== 'mod') { var o = offAt(a.e, a.atEnd), d = Math.hypot(o[0], o[1]); if (d > h + 0.5 && d > best && !(ol && d <= outlineAt(n.box[2], n.box[3], [o[0] / d, o[1] / d]) + 0.5)) best = d; } });
    return best || h + antFor(opt, false);
  }
  function beadRange(tr, R) { var lo = R + BEAD_SEEN, hi = tr.L - R - BEAD_SEEN - (tr.head ? BEAD_HEAD : 0); return [lo, hi]; }
  function beadPlace(G, pid, tr, opt) {   // the place along the range of the process where it stands, 0 to 1
    var n = G.node[pid], c = [n.box[0] + n.box[2] / 2, n.box[1] + n.box[3] / 2], rg = beadRange(tr, beadReach(G, pid, opt));
    if (rg[1] <= rg[0]) return 0.5;
    var s = (c[0] - tr.S[0]) * tr.u[0] + (c[1] - tr.S[1]) * tr.u[1];
    return Math.max(0, Math.min(1, (s - rg[0]) / (rg[1] - rg[0])));
  }
  function setOff(T, e, atEnd, o) {
    var a = atEnd ? ['tx', 'ty'] : ['sx', 'sy'], now = offAt(e, atEnd);
    if (Math.abs(now[0] - o[0]) > 0.005 || Math.abs(now[1] - o[1]) > 0.005) { T.set(e.path, a[0], num(o[0])); T.set(e.path, a[1], num(o[1])); }
  }
  function axisOf(e, atEnd, role) {   // the direction in to out an end gives, or null at the centre
    var o = offAt(e, atEnd), d = Math.hypot(o[0], o[1]);
    return d > 0.5 ? (role === 'in' ? [-o[0] / d, -o[1] / d] : [o[0] / d, o[1] / d]) : null;
  }
  // the side of the process each end of pid is on ('in', 'out', 'mod'): its line in and out by the bead b (null: not on
  // its line), a production on the port-in side of a reversible process 'in' (revSides: by its line's axis on a line,
  // else by its ports), else by its role
  function beadSides(G, pid, b, opt) {
    var rin = revSides(G, pid, opt, b || null)[1];
    return arcsAt(G, pid).map(function (a) {
      a.side = a.role === 'mod' ? 'mod' : b && a.id === b.kin ? 'in' : b && a.id === b.kout ? 'out' : a.role === 'out' && rin.indexOf(a.e) >= 0 ? 'in' : a.role;
      return a;
    });
  }
  // the process put along u at centre c (null: where it is): its box, every consumption and production at the tips (on the
  // level box's outline with opt.beadEnds 'outline'), a
  // modulation's end turned round the centre by as much as the process turned
  function beadSet(T, G, pid, u, c, opt, b) {
    var n = G.node[pid], w = n.box[2], h = n.box[3], ends = beadSides(G, pid, b, opt), u0 = null;
    var R = opt && opt.beadEnds === 'outline' ? outlineAt(w, h, u) : beadReach(G, pid, opt);   // the ends at the tips, or on the level box's outline
    ends.some(function (a) { return a.side !== 'mod' && (u0 = axisOf(a.e, a.atEnd, a.side)); });
    var dth = u0 ? Math.atan2(u[1], u[0]) - Math.atan2(u0[1], u0[0]) : 0, cs = Math.cos(dth), sn = Math.sin(dth);
    if (c && (Math.abs(c[0] - w / 2 - n.box[0]) > 0.005 || Math.abs(c[1] - h / 2 - n.box[1]) > 0.005)) { T.set(n.geo, 'x', num(c[0] - w / 2)); T.set(n.geo, 'y', num(c[1] - h / 2)); }
    ends.forEach(function (a) {
      if (a.side === 'in') setOff(T, a.e, a.atEnd, [-R * u[0], -R * u[1]]);
      else if (a.side === 'out') setOff(T, a.e, a.atEnd, [R * u[0], R * u[1]]);
      else if (Math.abs(dth) > 1e-6) { var o = offAt(a.e, a.atEnd); setOff(T, a.e, a.atEnd, [o[0] * cs - o[1] * sn, o[0] * sn + o[1] * cs]); }
    });
  }
  function beadFitOne(T, G, pid, b, tr, f, opt) {
    var rg = beadRange(tr, beadReach(G, pid, opt)), s = rg[1] > rg[0] ? rg[0] + (rg[1] - rg[0]) * f : tr.L / 2;
    beadSet(T, G, pid, tr.u, [tr.S[0] + tr.u[0] * s, tr.S[1] + tr.u[1] * s], opt, b);
  }
  function beadOf(t, pid, opt) { if (t.indexOf(BEAD) < 0) return null; var G = gml(t, opt); return G.node[pid] ? beadOfR(G.node[pid].geo.parentNode) : null; }
  function beadPair(t, pid, ids, opt) {
    var G = gml(t, opt);
    if (!beadable(G, pid)) return null;
    var A = beadSides(G, pid, null, opt), ins = A.filter(function (a) { return a.side === 'in'; }), outs = A.filter(function (a) { return a.side === 'out'; });
    var pick = function (L) { if (L.length === 1) return L[0].id; var s = L.filter(function (a) { return (ids || []).indexOf(a.id) >= 0; }); return s.length === 1 ? s[0].id : null; };
    var b = { kin: pick(ins), kout: pick(outs), f: 0.5 };
    return b.kin && b.kout && beadTrack(G, pid, b) ? { kin: b.kin, kout: b.kout } : null;
  }
  // whether Put on line can apply to process pid once lines are chosen: a process (not an association or dissociation)
  // with a line in and a line out that make a track
  function beadCan(t, pid, opt) {
    var G = gml(t, opt);
    if (!beadable(G, pid)) return false;
    var A = beadSides(G, pid, null, opt);
    return A.some(function (i) { return i.side === 'in' && A.some(function (o) { return o.side === 'out' && !!beadTrack(G, pid, { kin: i.id, kout: o.id, f: 0.5 }); }); });
  }
  function beadOn(t, pid, kin, kout, opt) {
    var G = gml(t, opt), b = { kin: kin, kout: kout, f: 0.5 }, tr = beadTrack(G, pid, b);
    if (!tr) return t;
    var T = new Tags(t, G.doc);
    b.f = F(num(beadPlace(G, pid, tr, opt)));   // as the file will hold it, so the next fit finds it in place
    beadFitOne(T, G, pid, b, tr, b.f, opt);
    setBead(T, G.node[pid].geo.parentNode, b);
    return T.text();
  }
  function beadOff(t, pid, opt) {   // a free process again where it is, level or upright, the nearer to its line
    var G = gml(t, opt), n = G.node[pid], b = n && beadOfR(n.geo.parentNode);
    if (!b) return t;
    var T = new Tags(t, G.doc), u0 = null;
    beadSides(G, pid, b, opt).some(function (a) { return a.side !== 'mod' && (u0 = axisOf(a.e, a.atEnd, a.side)); });
    setBead(T, n.geo.parentNode, null);
    var free = opt && opt.beadEnds ? Object.assign({}, opt, { beadEnds: null }) : opt;   // a free process's ends at its tips again
    if (u0) beadSet(T, G, pid, Math.abs(u0[0]) >= Math.abs(u0[1]) ? [u0[0] >= 0 ? 1 : -1, 0] : [0, u0[1] >= 0 ? 1 : -1], null, free, b);
    return T.text();
  }
  function beadsFit(t, prev, opt) {
    if (t.indexOf(BEAD) < 0) return t;
    var G = gml(t, opt), P = prev && prev.indexOf(BEAD) >= 0 ? gml(prev, opt) : null, T = null;
    var near = function (p, q) { return Math.abs(p[0] - q[0]) < 0.05 && Math.abs(p[1] - q[1]) < 0.05; };
    G.ids.forEach(function (pid) {
      var r = G.node[pid].geo.parentNode, b = beadOfR(r);
      if (!b) return;
      T = T || new Tags(t, G.doc);
      var tr = beadTrack(G, pid, b);
      if (!tr) { setBead(T, r, null); return; }   // its line gone or turned round: a free process where it is
      var f = b.f, was = P && P.node[pid] ? beadTrack(P, pid, b) : null;
      if (was) {   // moved while its line did not move with it: slid, its place read from where it was put
        var b0 = P.node[pid].box, b1 = G.node[pid].box, d = [b1[0] - b0[0], b1[1] - b0[1]];
        if (Math.hypot(d[0], d[1]) > 0.01 && !(near([tr.S[0] - was.S[0], tr.S[1] - was.S[1]], d) && near([tr.E[0] - was.E[0], tr.E[1] - was.E[1]], d))) f = beadPlace(G, pid, tr, opt);
      }
      beadFitOne(T, G, pid, b, tr, f, opt);
      if (Math.abs(f - b.f) > 1e-4) setBead(T, r, { kin: b.kin, kout: b.kout, f: f });
    });
    return T ? T.text() : t;
  }
  function beadIds(t, opt) { if (t.indexOf(BEAD) < 0) return []; var G = gml(t, opt); return G.ids.filter(function (id) { return !!beadOfR(G.node[id].geo.parentNode); }); }
  // the stretch the centre of process pid may take on its line, ends a and b (for a drag that slides it), or null
  function beadRail(t, pid, opt) {
    if (t.indexOf(BEAD) < 0) return null;
    var G = gml(t, opt), n = G.node[pid], b = n && beadOfR(n.geo.parentNode), tr = b && beadTrack(G, pid, b);
    if (!tr) return null;
    var rg = beadRange(tr, beadReach(G, pid, opt));
    if (rg[1] <= rg[0]) rg = [tr.L / 2, tr.L / 2];
    return { a: [tr.S[0] + tr.u[0] * rg[0], tr.S[1] + tr.u[1] * rg[0]], b: [tr.S[0] + tr.u[0] * rg[1], tr.S[1] + tr.u[1] * rg[1]], u: tr.u };
  }
  // what a drag needs to show process pid on its line as beadsFit will put it, read once: each end of its straight piece
  // ({ P: the point beyond the process, id: the node it ends at, null at a bend point }), its reach, its place (f), and
  // the range's margins; null when it is on no line
  function beadLive(t, pid, opt) {
    if (t.indexOf(BEAD) < 0) return null;
    var G = gml(t, opt), n = G.node[pid], b = n && beadOfR(n.geo.parentNode), tr = b && beadTrack(G, pid, b);
    if (!tr) return null;
    var ei = G.edge[b.kin], eo = G.edge[b.kout];
    var end = function (e, atEnd) { if (e.pts.length) return { P: (atEnd ? e.pts[e.pts.length - 1] : e.pts[0]).slice(), id: null }; var id = atEnd ? e.s : e.t, q = G.node[id], o = offAt(e, !atEnd); return { P: [q.box[0] + q.box[2] / 2 + o[0], q.box[1] + q.box[3] / 2 + o[1]], id: id }; };
    var ol = !!(opt && opt.beadEnds === 'outline');
    return { A: end(ei, ei.t === pid), B: end(eo, eo.t === pid), u: tr.u, R: ol ? null : beadReach(G, pid, opt), w: n.box[2], h: n.box[3], f: b.f, seen: BEAD_SEEN, head: tr.head ? BEAD_HEAD : 0 };
  }
  function beadDrawings(g) { var out = []; kids(g, 'extension').forEach(function (x) { kids(x, 'drawing').forEach(function (d) { if (d.namespaceURI === DRAWING && d.getAttribute('bead') !== null) out.push(d); }); }); return out; }
  function fileBead(g) { var d = beadDrawings(g)[0]; return d ? d.getAttribute('bead') : null; }
  function beadsIn(t, g, opt) {   // the GraphML's beads as the file has them
    if (t.indexOf('bead=') < 0 && g.indexOf(BEAD) < 0) return g;
    var S = sbgn(t, opt), G = gml(g, opt), T = null;
    Object.keys(G.node).forEach(function (id) {
      var r = G.node[id].geo.parentNode, have = beadOfR(r), want = S.glyph[id] ? fileBead(S.glyph[id].el) : null;
      var wb = want ? parseBead(want) : null;
      if ((have ? beadValue(have) : null) === (wb ? beadValue(wb) : null)) return;
      T = T || new Tags(g, G.doc);
      setBead(T, r, wb);
    });
    return T ? T.text() : g;
  }
  function parseBead(v) { var q = String(v).trim().split(/\s+/), f = q.length > 2 ? F(q[2]) : 0.5; return q.length >= 2 ? { kin: q[0], kout: q[1], f: isFinite(f) ? Math.max(0, Math.min(1, f)) : 0.5 } : null; }
  function beadsOut(t, gtext, opt) {
    if (gtext.indexOf(BEAD) < 0 && t.indexOf('bead=') < 0) return t;
    var S = sbgn(t, opt), G = gml(gtext, opt), T = null;
    Object.keys(S.glyph).forEach(function (id) {
      var g = S.glyph[id].el, b = G.node[id] ? beadOfR(G.node[id].geo.parentNode) : null, want = b ? beadValue(b) : null, have = fileBead(g);
      if (want === have) return;
      T = T || new Tags(t, S.doc);
      var ds = beadDrawings(g), pre = g.prefix ? g.prefix + ':' : '';
      if (!want) {   // a drawing holding the bead alone goes, and an extension holding nothing else with it
        ds.forEach(function (d) {
          var own = Array.prototype.filter.call(d.attributes, function (a) { return a.name !== 'bead' && a.name !== 'xmlns' && a.name.indexOf('xmlns:') !== 0; }).length;
          if (own) { T.unset(d, 'bead'); return; }
          var x = d.parentNode;
          if (kids(x).every(function (k) { return k === d; })) T.cut(x); else T.cut(d);
        });
        return;
      }
      var dw = kids(g, 'extension').map(function (x) { return kids(x, 'drawing').filter(function (d) { return d.namespaceURI === DRAWING; })[0]; }).filter(Boolean)[0];
      if (dw) { T.set(dw, 'bead', want); return; }
      var x0 = kids(g, 'extension')[0], d0 = '<drawing xmlns="' + DRAWING + '" bead="' + esc(want) + '"/>', s0;
      if (x0 && (s0 = T.at.get(x0))[2]) { T.ed.push([s0[0], s0[1], '<' + pre + 'extension>' + d0 + '</' + pre + 'extension>']); return; }
      if (x0) { var c = T.t.lastIndexOf('</', T.end(x0) - 1); T.ed.push([c, c, '  ' + d0 + '\n' + T.indent(x0)]); return; }
      var first = kids(g).filter(function (k) { return k.localName !== 'notes'; })[0], ind = T.indent(first), p = T.at.get(first)[0];
      T.ed.push([p, p, '<' + pre + 'extension>\n' + ind + '  ' + d0 + '\n' + ind + '</' + pre + 'extension>\n' + ind]);
    });
    return T ? T.text() : t;
  }

  function flat(f) { return f && f.indexOf('>') > 0 ? middle.apply(null, f.split('>')) : f; }   // one colour for a look's fill: a gradient's middle
  var api = { py: { repr: repr, stateWidth: stateWidth, HELV: HELV }, imagesOf: imagesOf, iconId: iconId, graphmlBackground: graphmlBackground, backgroundIn: backgroundIn, setImage: setImage, iconsBack: iconsBack, iconsFrom: iconsFrom, newIconSize: newIconSize, tipOf: tipOf, outlineAt: outlineAt, beadCan: beadCan, beadOf: beadOf, beadIds: beadIds, beadRail: beadRail, beadLive: beadLive, beadPair: beadPair, beadOn: beadOn, beadOff: beadOff, beadsFit: beadsFit, beadsIn: beadsIn, BEAD: BEAD, shape: shape, ovalOfR: ovalOfR, flat: flat, clipOut: clipOut, clipIn: clipIn, clipCircles: clipCircles, pasteCircles: pasteCircles, unique: unique, LOOKS: LOOKS, ANT: ANT, GATE_FONT: GATE_FONT, SIZE: SIZE, antennas: antennas, antenna: antenna, fit: fit, GLT: GLT, NAMED: NAMED, MULTI: MULTI, graphml: graphml, write: write, binding: binding, bindingOf: function (t, id, opt) { return bindingOf(sbgn(t, opt), id); }, join: join, joinable: joinable, nameAt: nameAt, namePlaces: namePlaces, nameSpots: nameSpots, stack: stack, restack: restack, stackMoves: stackMoves, NAME_PLACES: NAME_PLACES, defaults: defaults, add: add, lookOf: lookOf, restyle: restyle, restyleAll: restyleAll, colours: colours, lineOf: lineOf, recolour: recolour, widthOf: widthOf, rewidth: rewidth, edgeIds: edgeIds, bendable: bendable, roundedOf: roundedOf, rebend: rebend, bends: bends, bendKinds: bendKinds, kindsOf: kindsOf, rekind: rekind, recurve: recurve, circle: circle, label: label, state: state, stateValue: stateValue, stateMove: stateMove, unitMove: unitMove, entityKind: entityKind, ENTITIES: ['macromolecule', 'simple chemical', 'nucleic acid feature', 'unspecified entity'], stateDelete: stateDelete,
              unit: unit, unitValue: unitValue, iconProps: iconProps, iconPropsOf: iconPropsOf, standardSizes: standardSizes, nameFits: nameFits, actUnitBoxes: actUnitBoxes, unitDelete: unitDelete, multimer: multimer, classOf: classOf, MAKE: MAKE, kind: kind, PROCESSES: ['process'].concat(Object.keys(SIGN)), SIGN: SIGN, remove: remove, resize: resize, scaleEnds: scaleEnds, gone: gone, nameable: nameable,
              moveInto: moveInto, connect: connect, reversible: reversible, reversibility: reversibility, arcRemove: arcRemove, arcKind: arcKind, GATE: GATE, ARROW: ARROW, MODULATIONS: ['stimulation', 'catalysis', 'inhibition', 'necessary stimulation', 'modulation'],
              activity: activity, activities: activities, proteinBoxes: proteinBoxes, choices: choices, setChoice: setChoice, circlesOf: circlesOf, setCircles: setCircles, circlesCheck: circlesCheck, graphmlCircles: graphmlCircles, setGraphmlCircles: setGraphmlCircles, circlesIn: circlesIn, graphmlCirclesCheck: graphmlCirclesCheck, flatForm: flatForm, roundForm: roundForm, choiceProps: choiceProps, colourProps: colourProps, follow: follow, endsRead: endsRead, setPropsAll: setPropsAll, afUnitBox: afUnitBox, afUnitFont: afUnitFont, isAf: isAf, afShape: afShape, mapKind: mapKind, turn: turn, pdOnly: pdOnly, unitFor: unitFor, fillFor: fillFor, AF_ARC: AF_ARC, UNITS: Object.keys(UNIT_CLS).filter(function (u) { return u && u !== 'perturbation'; }), unitClass: actCls,
              way: way, wayOfR: function (r) { return cfgOf(r) === 'Tag' ? wayOf(r) : null; }, wayOf: function (t, id, opt) { var G = gml(t, opt); return isTag(G, id) ? wayOf(G.node[id].geo.parentNode) : null; }, terminal: terminal,
              countOf: countOf, countsOf: countsOf, recount: recount, refsOf: refsOf, setRefs: setRefs, refsAbout: refsAbout, idsOf: idsOf, setIds: setIds, noteLine: noteLine, NOTE_LINES: NOTE_LINES, countsAt: countsAt, countLens: lineLens, countMove: countMove, countsPlace: countsPlace, countOn: countOn, countAlong: countAlong, sitesIn: sitesIn, sitesState: sitesState, siteOf: siteOf, sitesOut: sitesOut, graphmlSites: graphmlSites, graphmlSitesState: graphmlSitesState, membersOut: membersOut, membersSaid: membersSaid, Tags: Tags, repr: repr, num: num };   // Tags, repr and num serve sbml_edit.js too
  // the changes that add, change or take away state variables, then every state variable at the map's width (svFit):
  // an icon at its file's size (an SBGN-ML map's, opt.file) is not at the map's width, so svFit leaves it. A draft read over an older GraphML ends with its icons as the reader draws the
  // file (iconsBack); the editor takes them so after a change to them (editor/src/sbgn.js iconsSettle)
  ['add', 'state', 'stateValue', 'stateDelete', 'remove', 'kind', 'graphmlSites'].forEach(function (n) {
    var f = api[n];
    api[n] = function (t) {
      var out = f.apply(null, arguments), opt = Array.prototype.filter.call(arguments, function (a) { return a && typeof a === 'object' && (a.DOMParser || a.file); })[0];
      return typeof out === 'string' && out !== t ? svFit(out, opt) : out;
    };
  });
  // graphml: the icons as the reader draws the file whenever it reads it (each at the file's own size, which may be 18
  // high without being the map's width), else every state variable at the map's width (svFit)
  var graphml1 = api.graphml;
  api.graphml = function (t, base, opt) {
    var g = graphml1(t, base, opt), R = root.sbgnml_read || (typeof module !== 'undefined' && module.exports && typeof require === 'function' ? require('./sbgnml_read.js') : null), gr = null;
    if (typeof t === 'string' && R) try { gr = R.graphml(t, opt).text; } catch (e) { gr = null; }
    if (gr == null) return typeof g === 'string' && g !== t ? svFit(g, opt) : g;
    return /class\s*=\s*["'](?:state variable|unit of information)["']/.test(t) ? iconsFrom(g, gr, opt) : g;
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.sbgn_edit = api;
})(typeof self !== 'undefined' ? self : this);
