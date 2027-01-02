import { shared, V } from './state.js';
import { G, GE, Y, boxOf, doc, docText, drag, edges2, gE, gN, gridBlock, lastFor, mv, nodes2, num, on, points, pt, render, setText, warn } from './core.js';
import { bx, dropCopies, posePort, restBox, restPt, ringMid } from './live.js';
import { sbJs } from './engines.js';

// a failure handled here noted where tests read it (self.__failures; release/empty-handlers.js)
function failed(where, e) { var l = self.__failures || (self.__failures = []); if (l.length < 500) l.push({ where: where, at: Date.now(), what: String(e && e.message ? (e.name || 'Error') + ': ' + e.message : e).slice(0, 300) }); }
    // ---------- the drawing of the editor's GraphML (editor/src/drawing.js) ----------
    // Shared by every map edited as GraphML (yEd GraphML and SBGN-ML maps; a CellDesigner map is drawn by cdrender, its
    // part's redraw): the GraphML drawn again by the viewer's yEd renderer in JavaScript (renderers/yrender/yrender.js),
    // each node and arc in a group of its own; the SBGN AF view; the live drawing of a move; the shift out of negative
    // places; the compartments' outlines following a drag.

    // the yEd renderer in JavaScript (renderers/yrender/yrender.js, its drawings compared with the previous
    // release's, tests/yrender-compare.js), so a GraphML map is drawn again with no Python; the editor's way: classes beside the
    // colours and each node and arc in a group of its own (data-n, data-e)
    var yrp;
    function __run1() {   // run at start, in order (__start)
    yrp = null;
    }
    function yr() {
      if (yrp) return yrp;
      yrp = new Promise(function (res, rej) {
        if (window.yrender) return res(window.yrender);
        var s = document.createElement('script');
        s.src = V.renderers + 'yrender/yrender.js' + (V.codeVer ? V.codeVer('yrender/yrender.js') : V.build); s.onload = function () { res(window.yrender); }; s.onerror = function () { rej('renderer not found'); };
        document.head.appendChild(s);
      });
      yrp.catch(function (e) { yrp = null; warn('Part of the editor did not load. Reload the page (renderer).'); console.warn(e); });
      return yrp;
    }
    // the circles of Make a circle as the file keeps them now (the format's circles), for the renderer's arcs (yrender rings):
    // an SBGN-ML map's in its file, not in the GraphML drawn
    // read once per text and file (a GraphML map's read scans its text: 20 ms on a 35 MB map, too much for every frame of a drag)
    var ringMemo;
    function rings() {
      var F = shared.F;
      if (!F || !F.circles) return undefined;
      var b = F.circles.stamp ? F.circles.stamp() : null;   // the format's own text the circles are kept in, when not the map's
      if (!ringMemo || ringMemo[0] !== shared.text || ringMemo[1] !== b || ringMemo[2] !== F) {
        var L; try { L = F.circles.read(); } catch (e) { L = []; }
        ringMemo = [shared.text, b, F, L, JSON.stringify(L)];
      }
      return ringMemo[3];
    }
    function ringKey() { rings(); return (ringMemo ? ringMemo[4] : 'null') + imgKey(); }   // the circles as a text, for the drawings kept; the images too (both kept in the file, not the GraphML)
    // the images a format draws in place of a node's outline (F.images: an SBGN-ML map's render images, read once per
    // file text), for the renderer (yrender images): each by its name through the page's image cache (shared.pics, the
    // stores CellDesigner maps' images come from); a name not read yet is read and the map drawn again once it is, one
    // never found drawn as its shape and said once
    var imgMemo, imgTried, imgSaid;
    function __run4() { imgTried = {}; imgSaid = {}; }   // run at start, in order (__start)
    function imgList() {
      var F = shared.F;
      if (!F || !F.images) return [];
      var b = F.images.stamp();
      if (!imgMemo || imgMemo[0] !== b || imgMemo[1] !== F) { var L; try { L = F.images.read(); } catch (e) { L = []; } imgMemo = [b, F, L]; }
      return imgMemo[2];
    }
    function images() {
      var L = imgList(), P = shared.pics, by = {}, want = [];
      if (!L.length) return undefined;
      L.forEach(function (q) { var u = P ? P.url(q.href) : null; by[q.id] = u; if (!u && P && !imgTried[q.href] && want.indexOf(q.href) < 0) want.push(q.href); });
      if (want.length) {
        want.forEach(function (h) { imgTried[h] = 1; });
        P.read(want).then(function () {
          var lost = want.filter(function (h) { return !P.url(h) && !imgSaid[h]; }), back = L.filter(function (q) { return q.box && lost.indexOf(q.href) >= 0 && !L.some(function (o) { return !o.box && o.href === q.href; }); }).map(function (q) { return q.href; });
          lost.forEach(function (h) { imgSaid[h] = 1; });
          if (back.length) { warn('Background image ' + back[0].replace(/^glyphs\//, '') + ' not found.'); lost = lost.filter(function (h) { return back.indexOf(h) < 0; }); }
          if (lost.length) warn((lost.length === 1 ? 'Image ' : 'Images ') + lost.map(function (h) { return h.replace(/^glyphs\//, ''); }).join(', ') + ' not found. Drawn as ' + (lost.length === 1 ? 'its shape.' : 'their shapes.'));
          if (lost.length < want.length && on) render();
        });
      }
      var f = function (id) { return Object.prototype.hasOwnProperty.call(by, id) ? by[id] : null; };
      L.forEach(function (q) { if (q.box) f.background = q.box; });   // the map's background image (yrender images)
      return f;
    }
    // the images as a text, for the drawings kept: a drawing made before they were read (the read-ahead's, a kept one) is
    // not taken as theirs, and their reading is started here too, so it is drawn again with them
    // a drawing the editor takes as its own without drawing it (core.js adopt: the list's picture, one made ahead): its
    // images asked for (a name not found said), and the map drawn again when the drawing lacks one already read
    function imagesAsk(svg) {
      var L = imgList(), f = L.length ? images() : null;
      if (f && svg && L.some(function (q) { return f(q.id) && svg.indexOf(q.box ? '<g data-bg="1"><image ' : q.unit ? '<image data-u="' + q.id + '"' : 'data-n="' + q.id + '"><image ') < 0; })) render();   // a state variable's or unit's marked by its key (yrender iconImg)
    }
    // whether a drawing made ahead (core.js drawMemo, drawn in the background with no images) has every image read now:
    // else it is not taken, the map drawn with them (it was shown once as plain shapes, then drawn again with them)
    function imagesIn(svg) {
      var L = imgList(), f = L.length ? images() : null;
      return !f || !svg || !L.some(function (q) { return f(q.id) && svg.indexOf(q.box ? '<g data-bg="1"><image ' : q.unit ? '<image data-u="' + q.id + '"' : 'data-n="' + q.id + '"><image ') < 0; });
    }
    function imgKey() { var L = imgList(), P = shared.pics; if (!L.length) return ''; images(); return '|' + L.map(function (q) { return q.id + '=' + q.href + (P && P.url(q.href) ? '' : '?'); }).join(' '); }
    function drawGraphml(t) {   // the document the editor read is drawn when it is still this text (no second reading)
      var A = shared.afSbgn ? afGraphml(t === docText && doc ? doc.cloneNode(true) : new DOMParser().parseFromString(t, 'application/xml')) : null;
      var r = window.yrender.render(A || (t === docText && doc ? doc : t), { classes: true, groups: true, sbgn: !!shared.F.sbgnLook, activities: !!A, circles: rings(), images: images() });   // an SBGN-ML map's glyphs with no fill drawn white (state.js F.sbgnLook); the file's activities drawn as their entities outside the SBGN AF view (the plain look, as yEd draws them)
      if (!A) shared.hpMemo = [t, r.ports];   // the processes' ports as drawn, for Turn process and modifier ends (hubPorts); not from the SBGN AF view's changed lines
      if (!A && on) yAhead(t);
      return [window.yrender.stamp(r.svg), r.errors];   // the renderer's version on the drawing (core.js ofRendererNow)
    }
    // the drawing view mode shows of the editor's GraphML, for every picture handed to view mode (the picture kept on
    // leaving, a private map's list picture): biological activities in SBGN's look (yrender actUnit), as the site's build
    // draws the saved file; the editor's plain look draws them as their entities. Null where the two drawings are the same
    var viewMemo;
    function viewGraphml(t) {
      if (!shared.F.afView || t.indexOf('biological activity') < 0) return null;
      var rk = ringKey();
      if (!viewMemo || viewMemo[0] !== t || viewMemo[2] !== rk) viewMemo = [t, window.yrender.stamp(window.yrender.render(t === docText && doc ? doc : t, { classes: true, groups: true, sbgn: !!shared.F.sbgnLook, circles: rings(), images: images() }).svg), rk];
      return viewMemo[1];
    }
    // the SBGN view of an Activity Flow map (the palette's AF tab, SBGN view; only on a map with no
    // process, create.js palLookNow): each entity drawn as a biological activity, as yrender draws one (a sharp-cornered
    // rectangle, its unit of information in its entity's shape: yrender actUnit), marked so in the drawing's copy (the
    // node properties SBGN class and SBGN unit, its entity's unit: sbJs.unitFor, none on a protein); an activity stays as
    // the file has it (its unit where the file puts it); a perturbation drawn as itself; an entity's state variables and
    // units of information and a complex's members not drawn (never deleted: the file keeps them, Reduced notation shows
    // them again), a line to a member drawn to its complex. The drawing only: the editor's GraphML and the file stay as
    // they are
    var AF_KINDS;
    function __run2() {   // run at start, in order (__start)
    AF_KINDS = /^(Macromolecule|SimpleChemical|NucleicAcidFeature|UnspecifiedEntity|Complex)$/;
    }
    function afGraphml(d) {   // d: a document of its own, changed in place
      var up = {}, keys = {}, root = d.documentElement;
      Array.prototype.forEach.call(d.getElementsByTagNameNS(G, 'key'), function (k) { if (k.getAttribute('for') === 'node') keys[k.getAttribute('attr.name')] = k.getAttribute('id'); });
      var keyOf = function (name) {   // the node property's key, declared where missing
        if (keys[name]) return keys[name];
        var k = d.createElementNS(G, 'key'), id = 'af' + Object.keys(keys).length;
        k.setAttribute('attr.name', name); k.setAttribute('attr.type', 'string'); k.setAttribute('for', 'node'); k.setAttribute('id', id);
        root.insertBefore(k, root.firstChild);
        return (keys[name] = id);
      };
      var prop = function (n, name) { var x = Array.prototype.filter.call(n.childNodes, function (c) { return c.localName === 'data' && c.getAttribute('key') === keys[name]; })[0]; return x ? x.textContent.trim() : null; };
      var setProp = function (n, name, v) { var k = keyOf(name), x = d.createElementNS(G, 'data'); Array.prototype.slice.call(n.childNodes).forEach(function (c) { if (c.localName === 'data' && c.getAttribute('key') === k) n.removeChild(c); }); x.setAttribute('key', k); x.textContent = v; n.insertBefore(x, n.firstChild); };
      var ownNode = function (e) { for (var q = e.parentNode; q; q = q.parentNode) if (q.localName === 'node' && q.namespaceURI === G) return q; return null; };
      Array.prototype.slice.call(d.getElementsByTagNameNS(G, 'node')).forEach(function (n) {
        if (up[n.getAttribute('id')]) return;   // a member, cut with its complex's graph
        var rs = ['GenericNode', 'GenericGroupNode'].reduce(function (a, k) { return a.concat(Array.prototype.slice.call(n.getElementsByTagNameNS(Y, k))); }, []).filter(function (r) { return ownNode(r) === n; });
        var kind = null;
        rs.forEach(function (r) { var k = (r.getAttribute('configuration') || '').replace('com.yworks.sbgn.', ''); if (AF_KINDS.test(k)) kind = kind || k; });
        if (!kind || prop(n, 'SBGN class') === 'biological activity') return;   // an activity: drawn by yrender as the file has it
        rs.forEach(function (r) { Array.prototype.slice.call(r.getElementsByTagNameNS(Y, 'NodeLabel')).forEach(function (l) { if (l.getAttribute('iconData')) l.parentNode.removeChild(l); }); });
        setProp(n, 'SBGN class', 'biological activity');
        var u = sbJs.unitFor(kind) || '';
        if (u) setProp(n, 'SBGN unit', u);
        Array.prototype.slice.call(n.childNodes).forEach(function (c) {   // a complex's members: not drawn, their lines to it
          if (c.localName !== 'graph') return;
          var names = [];
          Array.prototype.forEach.call(c.getElementsByTagNameNS(G, 'node'), function (m) {
            up[m.getAttribute('id')] = n.getAttribute('id');
            var ml = Array.prototype.filter.call(m.getElementsByTagNameNS(Y, 'NodeLabel'), function (l) { return !l.getAttribute('iconData') && l.textContent.trim(); })[0];
            if (ml && !m.getElementsByTagNameNS(G, 'graph').length) names.push(ml.textContent.trim());
          });
          n.removeChild(c);
          // an unnamed complex named by its members, as MINERVA and CellDesigner name one (A:B), centred as an activity's name
          rs.forEach(function (r) {
            var l = Array.prototype.filter.call(r.getElementsByTagNameNS(Y, 'NodeLabel'), function (x) { return !x.getAttribute('iconData'); })[0];
            if (!l) return;
            if (!l.textContent.trim() && names.length) { while (l.firstChild) l.removeChild(l.firstChild); l.appendChild(d.createTextNode(names.join(':'))); l.setAttribute('hasText', 'true'); }
            l.setAttribute('modelName', 'internal'); l.setAttribute('modelPosition', 'c');
          });
        });
      });
      Array.prototype.slice.call(d.getElementsByTagNameNS(G, 'edge')).forEach(function (e) {
        var p = e.getElementsByTagNameNS(Y, 'Path')[0];
        if (up[e.getAttribute('source')] && up[e.getAttribute('source')] === up[e.getAttribute('target')]) { e.parentNode.removeChild(e); return; }   // between two members of one complex: inside it
        [['source', 'sx', 'sy'], ['target', 'tx', 'ty']].forEach(function (q) {
          var to = up[e.getAttribute(q[0])];
          if (!to) return;
          e.setAttribute(q[0], to);
          if (p) { p.setAttribute(q[1], '0.0'); p.setAttribute(q[2], '0.0'); }
        });
      });
      return d;
    }
    // the live drawing of a move on a map the yEd renderer draws (GraphML, SBGN-ML): the arcs it touches, and the
    // processes and gates whose antennas turn with every arc at them, drawn by the renderer itself as the drop will
    // draw them (yrender.live: the map of the drawing on screen read once, then the boxes, bend points and ports of what
    // moves given each frame against it: a drag, and the arrow keys, which write their steps into the text ahead of the
    // drawing), so a line leaves a process from the port it will have; false (fullLines' copies) for the SBGN view of
    // an Activity Flow map, an end over another node, or anything the renderer cannot draw
    var yLive, liveY;
    function __run3() {   // run at start, in order (__start)
    yLive = null;
    liveY = { glyphs: function () {}, lines: yLines, holders: null, ahead: function (t) { yAhead(t); } };
    }
    function svgEl(svg) {   // a group of the renderer's drawing as an element of this page
      var g = new DOMParser().parseFromString('<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink">' + svg + '</svg>', 'image/svg+xml').documentElement.firstElementChild;
      if (!g) return null;
      g = document.importNode(g, true);
      g.removeAttribute('data-e'); g.removeAttribute('data-n'); g.classList.add('m2-ed-copy');
      return g;
    }
    function ySession(t) {   // the renderer's live session of text t, kept until another text is drawn
      var R = rings(), rk = ringKey();   // the circles too: an SBGN-ML map's change of them alone leaves the GraphML as it was
      if (yLive && yLive.t === t && yLive.rk === rk) return yLive;
      var ix = {};
      edges2.forEach(function (e, k) { ix[e.id] = k; });
      yLive = { t: t, rk: rk, ix: ix, s: window.yrender.live(t === docText && doc ? doc : t, { classes: true, sbgn: !!shared.F.sbgnLook, activities: false, circles: R, images: images() }) };
      return yLive;
    }
    function yAhead(t) {   // made while the browser is idle after a drawing, so the next drag starts at once (0.2 s on the largest map)
      var go = function () { try { if (on && !mv && !shared.keyed && window.yrender && window.yrender.live && t === shared.text) ySession(t); } catch (x) { failed("drawing.js go", x); } };
      if (window.requestIdleCallback) requestIdleCallback(go, { timeout: 2000 }); else setTimeout(go, 300);
    }
    function R2(as) {   // the circles with those the drag shows elsewhere (shared.ringAs: id -> [x, y, r]) put there; null when none is
      var R = rings();
      if (!R || !R.some(function (c) { return c.id && as[c.id]; })) return null;
      return R.map(function (c) { var a = c.id && as[c.id]; return a ? Object.assign({}, c, { x: a[0], y: a[1], r: a[2] }) : c; });
    }
    // the arcs at each node and at each point (indexes in edges2), made again when edges2 is another list or has changed
    var eIx;
    function edgeIndex() {
      var sig = edges2.length + ':' + points.length;
      if (eIx && eIx.e === edges2 && eIx.sig === sig && eIx.t === shared.text) return eIx;
      var at = {}, of = {};
      edges2.forEach(function (e, k) {
        [e.s, e.t].forEach(function (n) { if (n != null) (at[n] = at[n] || []).push(k); });
        e.pts.forEach(function (pi) { (of[pi] = of[pi] || []).push(k); });
      });
      eIx = { e: edges2, sig: sig, t: shared.text, at: at, of: of };
      return eIx;
    }
    function yLines(ks, pp) {
      if (!gE || shared.afSbgn || !lastFor || lastFor[3] || !window.yrender || !window.yrender.live || (pp && pp.n2 != null)) return false;
      var t = lastFor[0], out;   // the text of the drawing on screen
      try {
        if (!ySession(t).s) return false;
        var boxes = {}, paths = {}, ways = {}, moved = new Set();
        // only the nodes whose box can differ from where they rest: those the drag moves, poses or grows, and those the
        // keys moved (bx and restBox give boxOf for every other), in the order of nodes2
        var maybe = new Set(mv ? mv.n : []);
        [shared.poseNow, shared.liveC, shared.liveG].forEach(function (o) { if (o) Object.keys(o).forEach(function (k) { maybe.add(+k); }); });
        if (shared.keyed && shared.keyed.n) shared.keyed.n.forEach(function (i) { maybe.add(i); });
        Array.from(maybe).sort(function (a, b) { return a - b; }).forEach(function (i) {   // a node the drag poses at its posed box (bx) and way, so its lines end on its outline there
          var n = nodes2[i]; if (!n) return;
          var p = shared.poseNow && shared.poseNow[i], a = bx(i), b = restBox(i);
          if (p && p.way) ways[n.id] = p.way;
          if (a[0] !== b[0] || a[1] !== b[1] || a[2] !== b[2] || a[3] !== b[3]) { boxes[n.id] = a; moved.add(i); }
        });
        // every arc with an end or a bend point moving, its points as they are now (an arc whose two ends move is
        // shifted whole, but may be drawn again with a process at it); looked at: the arcs asked, the one whose end is
        // dragged, those at a node moved and those holding a point the drag or the keys move (pt and restPt agree
        // on every other point)
        var X = edgeIndex(), ek = new Set(ks);
        if (pp && pp.to && pp.k != null) ek.add(pp.k);
        moved.forEach(function (i) { (X.at[i] || []).forEach(function (k) { ek.add(k); }); });
        [mv && mv.p, shared.keyed && shared.keyed.p].forEach(function (P) { if (P) P.forEach(function (pi) { (X.of[pi] || []).forEach(function (k) { ek.add(k); }); }); });
        Array.from(ek).sort(function (a, b) { return a - b; }).forEach(function (k) {
          var e = edges2[k]; if (!e) return;
          var pts = e.pts.map(pt), mine = pp && pp.to && pp.k === k, plain = drag && shared.loose && shared.loose.has(e.id);   // plain: let go by a part (circles.js), drawn straight, its ends at a node's centre
          if (!mine && !ks.has(k)) {
            if (!moved.has(e.s) && !moved.has(e.t) && !e.pts.some(function (pi, j) { var r = restPt(pi); return r[0] !== pts[j][0] || r[1] !== pts[j][1]; })) return;
          }
          if (plain) pts = [];
          else if (!mine) { var rm = ringMid(k, pp); if (rm) pts = [rm]; }   // a circle's own line: along its circle, the way it ran (live.js ringMid)
          var q = ['sx', 'sy', 'tx', 'ty'].map(function (a) { return e.path ? parseFloat(e.path.getAttribute(a)) || 0 : 0; });
          q = posePort(e.s, q.slice(0, 2), k).concat(posePort(e.t, q.slice(2), k));   // a node the drag poses (a terminal turned on its border): its ports where the drop puts them
          if (plain) {
            var lz = shared.loose.get(e.id);   // a neighbour process's tip on its axis (circles.js looseEnds): its antenna drawn straight
            if (!nodes2[e.s].hub) { q[0] = 0; q[1] = 0; } else if (lz && lz[0]) { q[0] = lz[0][0]; q[1] = lz[0][1]; }
            if (!nodes2[e.t].hub) { q[2] = 0; q[3] = 0; } else if (lz && lz[1]) { q[2] = lz[1][0]; q[3] = lz[1][1]; }
          }
          if (mine) { var j = pp.end ? 2 : 0; q[j] = pp.to[0]; q[j + 1] = pp.to[1]; }
          paths[e.id] = { pts: pts, port: q };
        });
        var as = shared.ringAs, C = as && R2(as);   // a circle the drag shows carried or fitted again (circles.js depPose): its own lines drawn as arcs of it there
        out = yLive.s.draw(boxes, paths, Array.from(ks, function (k) { return edges2[k].id; }), ways, C);
      } catch (x) { out = null; }
      if (!out) return false;
      dropCopies();
      Object.keys(out.n).forEach(function (id) {
        var g = gN[id], c = svgEl(out.n[id]), tr = g && (g.getAttribute('transform') || '').match(/translate\(([-\d.e]+)[ ,]+([-\d.e]+)\)/);
        if (!g || !c || / rotate\(/.test(g.getAttribute('transform') || '')) return;   // turned by its pose (live.js posed): its own drawing turned whole, as the drop draws it
        if (!tr) { g.style.display = 'none'; g.parentNode.insertBefore(c, g.nextSibling); shared.copies.push([c, g, null]); return; }
        // one that moves itself: its group is shifted and holds the selection's fill, so its drawing is swapped inside
        // it, the shift taken back
        c.setAttribute('transform', 'translate(' + -tr[1] + ' ' + -tr[2] + ')');
        Array.prototype.forEach.call(g.children, function (x) { x.style.display = 'none'; shared.copies.push([document.createComment(''), x, null]); });
        g.insertBefore(c, g.firstChild); shared.copies.push([c, null, null]);
      });
      Object.keys(out.e).forEach(function (id) {
        var gs = gE[id], c = svgEl(out.e[id]);
        if (!gs || !c) return;
        gs.forEach(function (g, j) { g.style.display = 'none'; if (j) shared.copies.push([document.createComment(''), g, yLive.ix[id]]); });
        gs[0].parentNode.insertBefore(c, gs[0].nextSibling); shared.copies.push([c, gs[0], yLive.ix[id]]);
      });
      return true;
    }
    // no negative places (negative coordinates are invalid in CellDesigner, so corrected in every format):
    // a map moved past the left or the top edge is shifted right or down, each on its own, by whole blocks of the grid
    // (gridBlock, 16 on a grid of 8, so a map on the grid stays on it) to start at 40 or a little more; the drawing stays where it is on screen
    // (the renderer's frame follows). A GraphML here; a CellDesigner file in cd_edit.place
    // the same shift worked out ahead from a document alone (read ahead while the map is shown): the text it gives,
    // or the text itself when nothing moves; were it ever to differ from noNegative's, the drawing made ahead is simply
    // not used (it is kept with its text), so this can only cost time, never change a map
    function shiftedAhead(t, d) {
      var sh = shiftAhead(t, d);
      return sh ? GE.shift(t, sh[0], sh[1]) : t;
    }
    // the shift itself, [sx, sy], or null when nothing moves (also when no place in the text is negative, read from the
    // text alone, so most maps are never parsed for it); d: the text's document, when there is one
    function shiftAhead(t, d) {
      if (!/<y:(Geometry|Point)\b[^>]*\s[xy]="-/.test(t)) return null;
      var R; try { R = GE.read(t, d ? { doc: d } : {}); } catch (e) { return null; }   // a file parse() would refuse: left as it is (entering edit says why)
      return GE.shiftOf(R.nodes.map(function (n) { var g = R.geos[n.ag]; return [num(g, 'x'), num(g, 'y')]; }), R.points.map(function (p) { return [num(p, 'x'), num(p, 'y')]; }), gridBlock());
    }
    function noNegative() {
      // what is drawn counts (a closed group's other size, kept by yEd, does not), all of it moves
      var sh = GE.shiftOf(nodes2.map(function (n, i) { return boxOf(i); }), points.map(function (p) { return [num(p, 'x'), num(p, 'y')]; }), gridBlock());
      if (!sh) return null;
      setText(GE.shift(shared.text, sh[0], sh[1]));
      return sh;
    }

    export function __start() { __run1(); __run2(); __run3(); __run4(); }   // the part's statements, in their order
    export { imagesAsk, imagesIn, AF_KINDS, drawGraphml, liveY, noNegative, ringKey, rings, shiftedAhead, viewGraphml, yr };
