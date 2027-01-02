import { cdDrawing, shared, V } from './state.js';
import { noteSay, boxOf, drag, edges2, f1, gE, gN, gridBlock, lastFor, lastSvg, nodes2, num, on, parse, placed, points, pt, rebase, setText, spotNo, undo, warn } from './core.js';
import { bx, dropCopies, picOff, toPic } from './live.js';
import { glyphMid } from './geometry.js';
import { cdBreaks, cdSitesOk, cdSitesOn, cdSitesSet, cdBgItems, cdCardDown, cdCheck, cdClsOf, cdDragGate, cdFeat, cdFront, cdGateOf, cdHow, cdLineAt, cdLineKind, cdLink, cdLinkMarks, cdLiveEnds, cdMoveSays, cdNameOf, cdOnLine, cdPal, cdRename, cdRole, cdSsTyped, cdStartOk, cdSvDelete, cdSvFar, cdSvList, cdSvMove, cdSvOpen } from './cdcreate.js';

// a failure handled here noted where tests read it (self.__failures; release/empty-handlers.js)
function failed(where, e) { var l = self.__failures || (self.__failures = []); if (l.length < 500) l.push({ where: where, at: Date.now(), what: String(e && e.message ? (e.name || 'Error') + ': ' + e.message : e).slice(0, 300) }); }
    // ---------- the CellDesigner part (editor/src/celldesigner.js) ----------
    // A CellDesigner map edited in CellDesigner's own model: the GraphML renderers/converter/cd_edit.js makes of it, the
    // moves written back into the CellDesigner text by it, the map drawn by cdrender.js (both in JavaScript, their output
    // compared with the previous release's, tests/cd-compare.js: no Python in the editor);
    // the process glyph that follows its segment, the guides through it, the canvas left out while editing.

    // a CellDesigner map, edited with the same tools as a yEd map: as the GraphML that
    // renderers/converter/cd_edit.js makes of it (cd_edit-rules.md's header says how), the moves written back into the CellDesigner file
    // by it and the map drawn by cdrender, each part in a group of its own; text is that GraphML, cd.now the file
    var cdp, cdJs, cdMk;
    function __run1() {   // run at start, in order (__start)
    cdp = null, cdJs = null, cdMk = null, cdHoNow = null, cdAhead = null, cdLawHas = null;
    }
    // a CellDesigner map read with its holds (Process on its line, experimental, offered on every CellDesigner map): the edit points on the straight run round a reaction's square left out of the GraphML, written again by
    // cd_edit with the fewest that keep the square where it is, the square slid along its run (cdcreate.js cdSlideDown)
    var cdAhead;   // the GraphML last made ahead and the holds it was made with
    var cdHoNow;   // the flag the open map's GraphML was made with; null before an opening
    function cdHo() { return cdHoNow != null ? cdHoNow : true; }   // the CellDesigner side loading, once loaded (cd_edit, cd_make), the file edited ({ base, now })
    function isCd(t) { return cdDrawing(t); }   // its drawing, whole or the only one (state.js cdDrawing): a namespace alone stays SBML (17 BioModels files), a drawing COPASI left behind its model too (3)
    // the places a line's end takes on node n where the format fixes them, as offsets from its centre with the place's
    // name third: on a CellDesigner species its 16 (cdrender anchorAt, on a multimer's front copy as the line is drawn),
    // which cd_edit writes as that place; the centre apart (nodeCentre). A dragged end (core.js spot) and a new line
    // (cdcreate.js cdPort) land alike. null elsewhere
    function nodePlaces(n) {
      var R = window.cdrender, cl = shared.cd && R && R.anchorAt && cdRole(n) === 'epn' ? cdClsOf(nodes2[n].id) : null;
      if (!cl) return null;
      var b = bx(n), C = [b[0] + b[2] / 2, b[1] + b[3] / 2], f = R.frontBox(b, cl[1]);
      return Object.keys(R.ANCHOR).map(function (k) { var A = R.anchorAt(cl[2] || cl[0], f, k); return [A[0] - C[0], A[1] - C[1], k]; });
    }
    // a process glyph not moved itself stays midway on its segment of the main line wherever that goes (cd_edit), so
    // while a drag or the keys move a segment's end it follows at once (not only on
    // release): procs, each glyph with its two main arcs; liveG, the glyphs' shifts until the map is drawn again
    // an added reactant's or product's line as cdrender draws it, where that is not its points: CellDesigner's Curve
    // (cdrender curveIn), so a click finds the line along its curve (core.js curveLine); null for any other line. Read
    // from cdrender's own drawing of the reaction, once per text and reaction, only in a file with a Curve line
    var cdCurves;   // [text, { reaction: { line id: points } } or null]
    function cdDrawnLine(id) {
      var m = /^(.*)\|[rp]\d+$/.exec(id);
      if (!m || !shared.cd || !window.cdrender || !window.cdrender.one) return null;
      var t = shared.cd.now;
      if (!cdCurves || cdCurves[0] !== t) cdCurves = [t, t.indexOf('type="Curve"') >= 0 ? {} : null];
      var C = cdCurves[1];
      if (!C) return null;
      if (!Object.prototype.hasOwnProperty.call(C, m[1])) {
        var got = C[m[1]] = {}, o = null;
        try { o = window.cdrender.one(t, m[1], { groups: true }); } catch (e) { o = null; }
        var re = /<g data-e="([^"]*)">\s*<polyline points="([^"]*)"/g, q, all = o ? o.lines.join('\n') : '';
        while ((q = re.exec(all))) {
          var pts = q[2].trim().split(/\s+/).map(function (xy) { var v = xy.split(','); return [parseFloat(v[0]), parseFloat(v[1])]; });
          if (pts.length > 2) got[q[1].replace(/&quot;/g, '"').replace(/&amp;/g, '&')] = pts;
        }
      }
      return C[m[1]][id] || null;
    }
    function cdpy() {   // the CellDesigner side: cdrender.js, then cd_edit.js (it reads cdrender), quick to load
      if (cdp) return cdp;
      var script = function (f) {
        return new Promise(function (res, rej) {
          var s = document.createElement('script');
          s.src = V.renderers + 'converter/' + f + '.js' + (V.codeVer ? V.codeVer('converter/' + f + '.js') : V.build); s.onload = res; s.onerror = function () { rej(f + ' not found'); };
          document.head.appendChild(s);
        });
      };
      // cd_make, the writer of what the palette makes (cdcreate.js), last: it reads both. Not loaded, the maps are drawn and
      // moved as before and only the palette stays away (cdPal)
      cdp = (window.cdrender ? Promise.resolve() : script('cdrender')).then(function () { return window.cd_edit ? null : script('cd_edit'); })
        .then(function () { return window.cd_make ? null : script('cd_make').catch(function (e) { failed("celldesigner.js cdpy", e); }); })
        .then(function () { cdJs = window.cd_edit; cdMk = window.cd_make || null; if (cdMk) cdCheck(); return cdJs; });
      cdp.catch(function (e) { cdp = null; if (on || !warming) warn('Part of the editor did not load. Reload the page (CellDesigner renderer).'); console.warn(e); });
      return cdp;
    }
    // MINERVA's pictures ('Glyph: glyphs/x.png' in a compartment's, a species' or a layer text's notes), drawn by cdrender
    // from data addresses (a map's picture in the list is shown as an image, which loads nothing else): read before a map
    // is drawn (drawOwn, the opening) into one cache of the page by the reader own.js gives (cdPicSource: the zip being
    // opened, GitHub, the folder, this browser); the editor's redraws and live drawings read the same cache. A picture not found is not kept as none (it may come later: a zip, a folder allowed),
    // and a name not read is drawn as before and marked (cdPicMiss), so a read-ahead drawn before its pictures is not
    // taken at entry. names: the pictures a map's text names (own.js: minerva.js glyphsNamed on its unescaped text)
    var cdPics, cdPicRead, cdPicNames, cdPicMiss, cdPicKeeper;
    function __run8() {   // run at start, in order (__start)
    cdPics = {}; cdPicRead = null; cdPicNames = null; cdPicMiss = false; cdPicKeeper = null;
    // the same cache and keeping for another format's images by name (sbgn.js, sbcreate.js: an SBGN-ML map's render images)
    shared.pics = { url: cdPicUrl, read: picsRead, keep: cdPicKeep };
    }
    function cdPicSource(read, names, keep) { cdPicRead = read; cdPicNames = names; cdPicKeeper = keep; }
    // a picture put on here (cdcreate.js: Properties, the menu, a drop): kept by own.js where the maps are kept, then in the
    // page's cache under the name its note gives, so the change drawn next shows it. { note, file, type, bytes }
    function cdPicKeep(f) {
      if (!cdPicKeeper) return Promise.reject(new Error('images cannot be kept on this page'));
      return cdPicKeeper(f).then(function (r) {
        return new Promise(function (res) { var fr = new FileReader(); fr.onload = function () { res(fr.result); }; fr.onerror = function () { res(null); }; fr.readAsDataURL(new Blob([r.bytes], { type: r.type })); })
          .then(function (u) { if (u) cdPics[r.note] = u; return r; });
      });
    }
    function cdPicUrl(note) { return note && Object.prototype.hasOwnProperty.call(cdPics, note) ? cdPics[note] : null; }   // the picture a note names as drawn (Properties' preview), null when not read
    function cdGlyph(p) { if (Object.prototype.hasOwnProperty.call(cdPics, p)) return cdPics[p]; cdPicMiss = true; return null; }
    function cdPicsFor(t) { return cdPicRead ? picsRead(cdPicNames(t)) : Promise.resolve(); }
    function picsRead(names) {   // the pictures of those names not read yet, into the cache (a name not found stays unread)
      if (!cdPicRead) return Promise.resolve();
      var want = names.filter(function (p, i) { return names.indexOf(p) === i && !Object.prototype.hasOwnProperty.call(cdPics, p); });
      if (!want.length) return Promise.resolve();
      return Promise.all(want.map(function (p) {
        return cdPicRead(p).then(function (b) {
          return b && new Promise(function (res) { var r = new FileReader(); r.onload = function () { res(r.result); }; r.onerror = function () { res(null); }; r.readAsDataURL(b); });
        }).catch(function () { return null; }).then(function (u) { if (u) cdPics[p] = u; });
      }));
    }
    // a CellDesigner file made into the editor's GraphML once per text (read ahead while the map is shown, then at the
    // switch and for the click data the same text again): the last few kept
    var cdMemo;
    function __run3() {   // run at start, in order (__start)
    cdMemo = [];
    }
    // once the map has changed (an undo step taken), every drawing fits the canvas round the content (cd_edit.place's fit:
    // the canvas MARGIN past its right and bottom; the content moved only out of negative places, by whole blocks of
    // gridBlock), so the file saved, its downloads and the site's picture carry no canvas past the map at the right and
    // bottom, and every version keeps its places; a shift moves the frame with it (render, cdRebuild). Unchanged, the file draws as itself: opening it, or every change undone, saves nothing and
    // leaves the picture's frame as the site's. fit given: the read-ahead, before editing
    function cdDraw(t, g, fit) {   // [svg, file, GraphML]; the new file's document kept for the session while editing
      var q = cdJs.draw(t, g, { fit: fit == null ? undo.length > 0 : fit, block: gridBlock(), glyph: cdGlyph, holds: cdHo(), parsed: on ? function (c, d) { cdDocKeep(c, d, shownId()); } : null });
      q[0] = window.cdrender.stamp(q[0]);   // the renderer's version on the drawing (core.js ofRendererNow)
      return q;
    }
    // a CellDesigner file's XML parsed once for every reader of that text (cdrender's drawing on adding, cd_edit's GraphML
    // at the read-ahead or the opening, its live session after entry, the drawing and GraphML after a change): one
    // document kept, the shown map's, as the readers only read it (cd_edit.place parses its own). id: the map it is kept
    // for (by default the map shown); false: parsed, not kept (a map read ahead that is not shown, a folder's file);
    // 'adding': a file being added, whose map is the next one shown. Let go when another map is shown (cdShown), the
    // live session made from it with it
    var cdDocNow;   // { t, doc, id }; none at the start
    function shownId() { return V.chosen ? V.chosen.id : null; }
    function cdDoc(t, id) {
      if (cdDocNow && cdDocNow.t === t) return cdDocNow.doc;
      var doc = window.cdrender && window.cdrender.parse ? window.cdrender.parse(t) : new DOMParser().parseFromString(t, 'application/xml');   // cdrender.parse: the notes' titles, a minute a parse in Chromium on Recon2
      if (id !== false) cdDocKeep(t, doc, id === undefined ? shownId() : id);
      return doc;
    }
    function cdDocKeep(t, doc, id) { cdDocNow = { t: t, doc: doc, id: id }; }
    function cdKept() { return cdDocNow ? cdDocNow.id : null; }   // the map whose document is kept (the tests' view)
    function cdShown(id) {   // a map shown (the viewer's left)
      if (!cdDocNow) return;
      if (cdDocNow.id === 'adding') cdDocNow.id = id;
      else if (cdDocNow.id !== id) { cdDocNow = null; cdLive = null; }   // the live session reads it too
    }
    // the file as drawn now (a move not drawn yet put in) with the shift (out of negative places, or the fit) that drawing holds: the
    // drawing on screen when it is of this GraphML, else drawn here (x0 may still belong to an older drawing)
    function cdShift(svg) { var m = /<g transform="translate\(([-\d.]+),([-\d.]+)\)">/.exec(svg || ''); return m ? [+m[1], +m[2]] : [0, 0]; }
    function cdNow() {
      if (lastFor && lastFor[0] === shared.text && lastFor[1] === shared.cd.now) return { t: shared.cd.now, sh: cdShift(lastSvg) };
      var q = cdDraw(shared.cd.base, shared.text);
      return { t: q[1], sh: cdShift(q[0]) };
    }
    // a changed file made the map's base, its GraphML made again (the caller parses it): that GraphML is in the drawn file's
    // places, so the editor's places move by the drawing's shift, and the frame with them (rebase): nothing moves on screen
    function cdRebuild(t, sh) { var g = cdGraphml(t); shared.cd.base = t; setText(g); rebase(sh[0], sh[1]); }   // the GraphML first: a fault there leaves base and text as they were
    function cdGraphml(t) {
      var g = cdKnown(t);
      if (g) return g;
      g = cdJs.graphml(t, null, { doc: cdDoc(t), holds: cdHo() });
      cdRemember(t, g);
      return g;
    }
    function cdKnown(t, ho) { if (ho == null) ho = cdHo(); for (var i = 0; i < cdMemo.length; i++) if (cdMemo[i][0] === t && cdMemo[i][2] === ho) return cdMemo[i][1]; return null; }   // without adding to the memo; ho: read with holds or not
    function cdRemember(t, g, ho) { cdMemo.unshift([t, g, ho == null ? cdHo() : ho]); cdMemo.length = Math.min(cdMemo.length, 3); }   // also the editor's own text on leaving (keepAhead)
    // the glyphs whose segment moves: shifted by how far their middle moved (the same reckoning before and now, so a
    // glyph does not jump at the start), their lines drawn live. ns, ps: the nodes and bend points moving; back: how far
    // the keys moved them already in the file (null in a drag, where the file has them still where they were)
    // since cdLines draws a move with the drop's own code, glyphFollow's drawing is the fallback only; its glyph place
    // (liveG, corrected by cdLines) and the hiding of the lines still serve the guides and the selection
    function glyphFollow(ns, ps, back, pp) {   // pp: a port being dragged
      if (!shared.procs.length || !gN) return;
      var old = shared.liveG; shared.liveG = null;
      var rest = function (i) { var b = boxOf(i); return back && ns.has(i) ? [b[0] - back[0], b[1] - back[1], b[2], b[3]] : b; };
      var restP = function (pi) { var p = points[pi], o = back && ps.has(pi); return [num(p, 'x') - (o ? back[0] : 0), num(p, 'y') - (o ? back[1] : 0)]; };
      var out = {}, any = false;
      shared.procs.forEach(function (q) {
        var ea = edges2[q.a], eb = edges2[q.b];
        if (ns.has(q.g) || ea.s == null || eb.t == null) return;
        var port = pp && pp.to && (pp.k === q.a || pp.k === q.b);
        if (!(port || ns.has(ea.s) || ns.has(eb.t) || ea.pts.concat(eb.pts).some(function (p) { return ps.has(p); }))) return;
        var a = glyphMid(q, bx, pt, pp), b = glyphMid(q, rest, restP);
        out[q.g] = [a[0] - b[0], a[1] - b[1], isFinite(a[2] - b[2]) && b[3] ? a[2] - b[2] : 0, b[3] ? a[3] / b[3] : 1, b]; any = true;
      });
      if (old) Object.keys(old).forEach(function (i) { if (!out[i]) { var g = gN[nodes2[i].id]; if (g) g.removeAttribute('transform'); } });
      if (!any) return;
      shared.liveG = out; shared.live = shared.live || new Set();
      var linesAt = new Map();   // each glyph's lines in their order, read once (a select-all moves every glyph: a scan of every line per glyph)
      edges2.forEach(function (e, k) { [e.s, e.t].forEach(function (n, j) { if (n == null || (j && e.t === e.s)) return; var l = linesAt.get(n); if (l) l.push(k); else linesAt.set(n, [k]); }); });
      Object.keys(out).forEach(function (i) {
        var o2 = out[i], c0 = toPic(o2[4]), g = gN[nodes2[i].id];   // moved with its middle and turned with its segment (about its middle on the picture)
        if (g) g.setAttribute('transform', 'translate(' + f1(c0[0] + o2[0]) + ' ' + f1(c0[1] + o2[1]) + ') rotate(' + f1(o2[2] * 180 / Math.PI) + ') translate(' + f1(-c0[0]) + ' ' + f1(-c0[1]) + ')');
        (linesAt.get(+i) || []).forEach(function (k) {
          var gs = gE[edges2[k].id]; if (gs) gs.forEach(function (x) { x.style.display = 'none'; });
          shared.live.add(k);
        });
      });
    }
    // a move drawn live by the drop's own code (otherwise, during a drag, a held arrow key or a dragged anchor
    // point, the reaction comes apart until the drop): cd_edit.live, made once from the drawing on
    // screen (cdBase, set where the drawing is put in; made ahead when the browser is idle), writes the reactions the
    // move touches as the drop writes them and draws them with cdrender's own reaction drawing (the same text as the
    // drawing after the drop, tests/cd-live.js), put in place of their groups as copies; the glyph's place follows it
    var cdLive;
    function __run4() {   // run at start, in order (__start)
    cdLive = null;
    }
    function cdSession() {
      if (!shared.cd || !cdJs || !cdJs.live || !shared.cdBase) return null;
      if (cdLive && cdLive.base === shared.cdBase) return cdLive.s;
      try { cdLive = { base: shared.cdBase, s: cdJs.live(shared.cdBase.now, shared.cdBase.text, { doc: cdDoc(shared.cdBase.now), glyph: cdGlyph, holds: cdHo() }) }; } catch (e) { cdLive = null; }
      return cdLive ? cdLive.s : null;
    }
    function cdSessionSoon() {
      if (!shared.cdBase && shared.cd) shared.cdBase = { now: shared.cd.now, text: shared.text };   // a drawing taken as it is (adopt): the file opened, its GraphML
      (window.requestIdleCallback || function (f) { setTimeout(f, 0); })(function () { if (on) cdSession(); });
    }
    // the compartments and complexes growing round a move (ks, from liveDraw), drawn by cdrender's own code at their live
    // boxes (cd_edit.live's holder) in place of what their groups hold, until the map is drawn again (undraw puts it
    // back); drawn again only when a box changed, all in one parse per frame
    function cdHolders(ks) {
      var S = cdSession();
      if (!S || !S.holder) return;
      var todo = ks.filter(function (i) {
        var R = shared.liveOrig[i], b = shared.liveC[i];
        return !(R && R.at && R.at.every(function (v, j) { return v === b[j]; }));
      }).map(function (i) { return [i, S.holder(nodes2[i].id, toPic(shared.liveC[i]))]; }).filter(function (q) { return q[1] != null; });
      if (!todo.length) return;
      var doc = new DOMParser().parseFromString('<svg xmlns="http://www.w3.org/2000/svg">' + todo.map(function (q) { return '<g>' + q[1] + '</g>'; }).join('') + '</svg>', 'image/svg+xml').documentElement;
      var parts = Array.prototype.filter.call(doc.childNodes, function (c) { return c.nodeType === 1; });
      todo.forEach(function (q, k) {
        var i = q[0], g = gN[nodes2[i].id];
        if (!shared.liveOrig[i]) { var kids = Array.prototype.slice.call(g.childNodes); shared.liveOrig[i] = { back: function () { g.replaceChildren.apply(g, kids); } }; }
        shared.liveOrig[i].at = shared.liveC[i].slice();
        g.replaceChildren.apply(g, Array.prototype.map.call(parts[k].childNodes, function (c) { return document.importNode(c, true); }));
      });
    }
    // the CellDesigner part of the live drawing of a move (live.js, liveFmt): its process glyphs following their segments, its
    // reactions drawn by the drop's own code, its holders drawn by cdrender
    // a species resized by its handles drawn by cdrender at its live box (sizeLive, live.js): R its record, made with no box,
    // put back by liveBack
    function cdSizeLive(i, nb, R) {
      var S = cdSession(), g = gN && gN[nodes2[i].id];
      if (!S || !S.holder || !g) return R;
      if (!R) { var kids = Array.prototype.slice.call(g.childNodes); return { i: i, back: function () { g.replaceChildren.apply(g, kids); } }; }
      if (!nb || (R.at && R.at.every(function (v, j) { return v === nb[j]; }))) return R;
      var svg = S.holder(nodes2[i].id, toPic(nb));
      if (svg == null) return R;
      var doc = new DOMParser().parseFromString('<svg xmlns="http://www.w3.org/2000/svg"><g>' + svg + '</g></svg>', 'image/svg+xml').documentElement.firstElementChild;
      g.replaceChildren.apply(g, Array.prototype.map.call(doc.childNodes, function (c) { return document.importNode(c, true); }));
      R.at = nb.slice();
      return R;
    }
    var liveCd, RXE;
    function __run5() {   // run at start, in order (__start)
    liveCd = { glyphs: glyphFollow, lines: cdLines, holders: cdHolders, size: cdSizeLive };
    RXE = /^(.*)\|(a|b|[rpmi]\d+)$/;
    }   // i: an input of a gate between entities
    function cdLines(ks, pp) {   // false: not drawn this way (the copies of fullLines then)
      if (!shared.cd || !gE) return false;
      var rids = new Set();
      ks.forEach(function (k) { var m = edges2[k].id.match(RXE); if (m) rids.add(m[1]); });
      if (!rids.size) return false;
      var S = cdSession();
      if (!S) return false;
      var bends = new Map(), paths = new Map(), boxes = new Map(), byE = {};
      edges2.forEach(function (e, k) {
        byE[e.id] = k;
        var m = e.id.match(RXE);
        if (!m || !rids.has(m[1])) return;
        bends.set(e.id, e.pts.map(function (pi) { return toPic(pt(pi)); }));   // in the picture's frame, as the live session reads the file
        if (!e.path) return;
        var q = ['sx', 'sy', 'tx', 'ty'].map(function (a) { return parseFloat(e.path.getAttribute(a)) || 0; });
        var no = e.path.getAttribute('spot'); if (no) q.push(parseInt(no, 10));   // a modifier's place round its glyph
        if (pp && pp.to && pp.k === k) { var j = pp.end ? 2 : 0; q[j] = pp.to[0]; q[j + 1] = pp.to[1]; no = spotNo(pp, pp.to); if (no) q[4] = no; }
        paths.set(e.id, q);
      });
      // the boxes of every node of those reactions as they are now (also when the drawing on screen is older than the
      // file, a redraw under way)
      edges2.forEach(function (e) {
        var m = e.id.match(RXE);
        if (!m || !rids.has(m[1])) return;
        [e.s, e.t].forEach(function (i) {
          if (i == null) return;
          if (!/\|proc$/.test(nodes2[i].id)) boxes.set(nodes2[i].id, toPic(bx(i)));
          else if (shared.cdSlide && shared.cdSlide.i === i) boxes.set(nodes2[i].id, toPic(shared.cdSlide.b));   // a square being slid (cdcreate.js cdSlideDown)
        });
      });
      // an end over another node: the reaction written with it there, as the drop writes it (cd_edit rewire)
      var ends = null;
      if (pp && pp.to && pp.n2 != null && rids.has((edges2[pp.k].id.match(RXE) || [])[1])) {
        var ep = edges2[pp.k];
        ends = new Map([[ep.id, [nodes2[pp.end ? ep.s : pp.n2].id, nodes2[pp.end ? pp.n2 : ep.t].id]]]);
        boxes.set(nodes2[pp.n2].id, toPic(bx(pp.n2)));
      }
      var list = Array.from(rids), out = S.frame(boxes, bends, paths, list, ends);
      if (list.some(function (r) { return !out[r]; })) return false;
      dropCopies();
      // each reaction's groups, the glyph's index and the drawn copies read once for all of them, never per reaction
      // (a select-all moves every reaction: 5,535 on Recon2, where a scan of gE and nodes2 per reaction froze the page)
      var idsOf = new Map(), giOf = new Map(), docs = null;
      Object.keys(gE).forEach(function (id) {   // in gE's order, as the filter by prefix kept it
        for (var p = id.indexOf('|'); p > 0; p = id.indexOf('|', p + 1)) {
          var r = id.slice(0, p);
          if (rids.has(r)) { if (!idsOf.has(r)) idsOf.set(r, []); idsOf.get(r).push(id); }
        }
      });
      nodes2.forEach(function (n, i) { var m = /^(.*)\|proc$/.exec(n.id); if (m && rids.has(m[1]) && !giOf.has(m[1])) giOf.set(m[1], i); });
      var all = new DOMParser().parseFromString('<svg xmlns="http://www.w3.org/2000/svg">' + list.map(function (rid) { return '<g><g>' + out[rid].halo + '</g><g>' + out[rid].lines + '</g></g>'; }).join('') + '</svg>', 'image/svg+xml').documentElement;
      var kids = function (x) { return Array.prototype.filter.call(x.childNodes, function (c) { return c.nodeType === 1; }); };
      if (all.namespaceURI === 'http://www.w3.org/2000/svg' && kids(all).length === list.length) docs = kids(all);   // else (a reaction's text not well formed) each parsed alone, as before
      list.forEach(function (rid, ri) {
        var f = out[rid], ids = idsOf.get(rid) || [];
        if (!ids.length) return;
        var ref = gE[ids[0]], hRef = ref[0], lRef = ref[ref.length - 1], pg = gN[rid + '|proc'];
        ids.forEach(function (id) { gE[id].forEach(function (g) { g.style.display = 'none'; }); });
        if (pg) pg.style.display = 'none';
        var doc = docs ? docs[ri] : new DOMParser().parseFromString('<svg xmlns="http://www.w3.org/2000/svg"><g>' + f.halo + '</g><g>' + f.lines + '</g></svg>', 'image/svg+xml').documentElement;
        var parts = kids(doc);
        [[parts[0], hRef, 0], [parts[1], lRef, 1]].forEach(function (q) {
          Array.prototype.filter.call(q[0].childNodes, function (c) { return c.nodeType === 1; }).forEach(function (c) {
            var el = document.importNode(c, true), id = el.getAttribute('data-e'), pn = el.getAttribute('data-n');
            var orig = id && gE[id] ? gE[id][q[2] ? gE[id].length - 1 : 0] : pn ? gN[pn] : null;
            el.removeAttribute('data-e'); el.removeAttribute('data-n'); el.classList.add('m2-ed-copy');
            q[1].parentNode.insertBefore(el, q[1]);
            shared.copies.push([el, orig, id && byE[id] != null ? byE[id] : null]);
          });
        });
        // the glyph where it is drawn now (selection, guides, the ends of the lines at it)
        var gi = giOf.has(rid) ? giOf.get(rid) : -1, r0 = S.rest(rid);
        if (gi >= 0 && r0 && f.sq) {
          shared.liveG = shared.liveG || {};
          shared.liveG[gi] = [f.sq[0] - r0[0][0], f.sq[1] - r0[0][1], f.ang - r0[1], r0[2] ? f.len / r0[2] : 1, [r0[0][0] + picOff()[0], r0[0][1] + picOff()[1], r0[1], r0[2]]];   // the rest place in the editor's frame, as glyphFollow's
        }
      });
      return true;
    }
    // a CellDesigner drawing's white canvas left out while editing (an unbounded space, as a
    // GraphML map; white hides the grid): the site's picture shown at the start is the same picture without it (an
    // editor's drawing is in the page, where a rule of the viewer hides it)
    function cdOpened() {   // the canvas's white taken off
      plainCanvas();
    }
    function plainCanvas() {
      var el = V.img;
      if (!el || el.tagName !== 'IMG' || !el.src) return;
      fetch(el.src).then(function (r) { return r.text(); }).then(function (t) {
        var u = t.replace(/<rect width="100%" height="100%" fill="#fff"[^>]*\/>\n?/, '');   // its marks of the dark map window too
        if (u === t || !on || V.img !== el) return;
        var url = URL.createObjectURL(new Blob([u], { type: 'image/svg+xml' })), i = new Image();
        i.onload = function () {   // decoded first, so the picture never flickers
          if (!on || V.img !== el) { URL.revokeObjectURL(url); return; }
          var old = el.src; el.src = url;
          if (old.indexOf('blob:') === 0) setTimeout(function () { URL.revokeObjectURL(old); }, 1000);
        };
        i.src = url;
      }).catch(function (e) { failed("celldesigner.js plainCanvas", e); });
    }
    // the CellDesigner side loaded in the background in the first idle moment after the page has shown a CellDesigner map
    // where the Edit tab is (its scripts, so opening for editing does not wait on them)
    function cdMap(m) { var d = m && m.downloads && m.downloads[0]; return !!(d && d.label === 'CellDesigner'); }
    var warm, warming;
    function __run6() {   // run at start, in order (__start)
    warm = null; warming = false;
    }
    function warmUp() {
      clearTimeout(warm);
      warm = setTimeout(function () {
        var eb = document.querySelector('#m2-rail .m2-ri[data-win="edit"]');
        if (cdp || !eb || !eb.offsetParent || !cdMap(V.current)) return;
        (window.requestIdleCallback || function (f) { setTimeout(f, 0); })(function () {
          if (cdp || !cdMap(V.current)) return;
          warming = true;   // quietly: a renderer that does not load is said when editing asks for it
          var back = function () { warming = false; };
          cdpy().then(back, back);
        });
      }, 0);
    }
    function __run7() {   // run at start, in order (__start)
    warmUp();
    }

    // CellDesigner's way to put a species into a complex (state.js F.join), with cd_make, into the file and the GraphML made
    // again from it; its process glyphs and gates never join
    function cdJoin() {
      return {
        ok: function () { return !!cdMk && !!cdMk.join; },
        own: placed,
        joinable: function (id, cid) { return cdMk.joinable(shared.cd.now, id, cid); },
        write: function (joins) {   // the complexes that took a member
          var N = cdNow(), t = N.t, done = [];
          joins.forEach(function (q) { try { t = cdMk.join(t, q[0], q[1]); done.push(q[1]); } catch (err) { warn(String(err && err.message || err)); } });
          if (done.length) cdRebuild(t, N.sh);
          return done;
        }
      };
    }
    export function __start() { __run1(); __run3(); __run4(); __run5(); __run6(); __run7(); __run8(); }   // the part's statements, in their order
    // drawing a line (create.js linkEnd, linkDown, linkHow, moveSays, linkMake, linkPaint), CellDesigner's way (cdcreate.js)
    function cdLine() {
      return { role: cdRole, lineAt: cdLineAt, onLine: cdOnLine, startOk: cdStartOk, dragGate: cdDragGate, how: cdHow, moveSays: cdMoveSays, make: cdLink, liveEnds: cdLiveEnds, marks: cdLinkMarks, breaks: cdBreaks };
    }
    // state variables and units of information (create.js svList, svAt, svMove, svDelete, typeIn), CellDesigner's own:
    // residues, the structural state and the unit of information read from and written into its file (cdcreate.js)
    function cdSv() {
      return { list: cdSvList, box: function (i) { return cdFront(i, cdFeat(nodes2[i].id)); }, open: cdSvOpen, move: cdSvMove, del: cdSvDelete, unitStays: true, on: cdPal, far: cdSvFar, typed: cdSsTyped };
    }
    // a reaction lit whole (core.js lit): a main line or its square selected lights all its lines (hlE, line indices) and
    // its square (glyphs, node indices)
    function cdLit(hlE, glyphs) {
      var rx = new Set();
      var F = shared.F, of = function (id) { return id.slice(0, id.lastIndexOf('|')); };   // a line's reaction
      shared.selE.forEach(function (k) { if (/\|[ab]$/.test(edges2[k].id)) rx.add(of(edges2[k].id)); });
      shared.selN.forEach(function (i) { var r = F.square(nodes2[i].id); if (r != null) rx.add(r); });
      if (!rx.size) return;
      edges2.forEach(function (e, k) { if (F.ownLine(e.id) && rx.has(of(e.id))) hlE.add(k); });
      nodes2.forEach(function (n, i) { var r = F.square(n.id); if (r != null && rx.has(r)) glyphs.add(i); });
    }
    // an end of line k moved to node i (core.js takes0, full editing): a reaction's end at a species, to another species or
    // complex (no member, no compartment, no glyph or gate, none the reaction has already); its other end at a species or at
    // the reaction's glyph, never a gate's line (cd_edit rewire)
    function cdEndTo(k, end, i) {
      var e = edges2[k], nd = nodes2[i], here = end ? e.t : e.s, proc = function (x) { return /\|(proc|g\d*)$/.test(nodes2[x].id); }, rid = e.id.slice(0, e.id.lastIndexOf('|') + 1);
      if (edges2.some(function (f) { return f.id.indexOf(rid) === 0 && (f.s === i || f.t === i); })) return false;
      return !proc(here) && !/\|g\d*$/.test(nodes2[end ? e.s : e.t].id) && !proc(i) && !nd.comp && !(nd.up != null && !nodes2[nd.up].comp);
    }
    // a member that left its complex (Shift) made a species of the compartment it went to (cd_make.leave), the GraphML made
    // again from the file (core.js settle); moves: [[id, new holder id or null], ...]. Whether the file changed
    function cdLeave(moves) {
      if (!cdMk || !moves.some(function (m) { try { return !!cdMk.aliasInfo(shared.cd.now, m[0]).complex; } catch (err) { return false; } })) return false;
      var N = cdNow(), t = N.t, t0 = t;
      moves.forEach(function (m) { try { if (cdMk.aliasInfo(t, m[0]).complex) t = cdMk.leave(t, m[0], m[1]); } catch (err) { warn(String(err && err.message || err)); } });
      if (t === t0) return false;
      cdRebuild(t, N.sh);
      return true;
    }
    // a rate law left naming a species its reaction no longer has (a line's end moved to another species, a modifier or a
    // species deleted: cd_make.lawGaps), said by the pointer once the step's file is made; the law is left as it is. was:
    // the file the map held before this drawing (its opening's, or the last step's), so a drawing of the same file says
    // nothing; an undo or a redo that takes a named species off a reaction says it too, as the map then has that gap
    var cdLawHas;   // [the map opened (shared.cd), whether its file has a rate law]: read once per opening, as no edit writes a law
    function cdLawSay(was, t) {
      if (!cdMk || !cdMk.lawGaps || !was || was === t) return;
      if (!cdLawHas || cdLawHas[0] !== shared.cd) cdLawHas = [shared.cd, was.indexOf('<kineticLaw') >= 0];
      if (!cdLawHas[1]) return;
      var s = '';
      try { s = cdMk.lawSays(cdMk.lawGaps(was, t)); } catch (e) { s = ''; }
      if (s) noteSay(s);
    }
    // the map drawn now (core.js render, state.js F.redraw): the moves written into the file, drawn by cdrender, and the
    // GraphML made of it again; memo: the drawing made ahead unfitted, as the map before any change, used only on this Grid
    // size's block. [svg, warnings]
    function cdRedraw(memo) {
      var dm = memo && memo.cd && memo.base === shared.cd.base && memo.text === shared.text && memo.block === gridBlock() && !undo.length && !memo.miss ? memo : null;
      var q = dm ? dm.q : cdDraw(shared.cd.base, shared.text);
      if (!drag) {   // the file drawn made the base: the next drawing (a redo, a later change) reads its square holds and places, not an older file's, so a redo writes the step's file again byte for byte
        var sh = cdShift(q[0]);
        if (sh[0] || sh[1]) { var g = cdGraphml(q[1]); rebase(sh[0], sh[1]); q = cdDraw(q[1], g); }   // drawn out of negative places: the GraphML in the file's own places and the frame with them (as cdRebuild), else the next drawing would shift what the GraphML does not hold (free texts, backgrounds) again
        shared.cd.base = q[1];
      }
      var was = shared.cd.now;
      shared.cd.now = q[1]; shared.cdBase = { now: q[1], text: q[2] };   // what the live drawing of a move starts from
      if (!drag) cdLawSay(was, q[1]);
      if (q[2] !== shared.text && !drag) {   // the same map, its new bend points (a glyph moved) now its own
        var ids = shared.selN.map(function (i) { return nodes2[i].id; }), np = points.length;
        setText(q[2]); parse();
        var at = new Map(); nodes2.forEach(function (n, j) { if (!at.has(n.id)) at.set(n.id, j); });   // the first glyph of each id, as findIndex finds it, read once
        shared.selN = ids.map(function (id) { return at.has(id) ? at.get(id) : -1; }).filter(function (i) { return i >= 0; });
        if (points.length !== np) { shared.selP = []; shared.selE = []; }
      }
      return [q[0], []];
    }
    // Snap map to grid on a CellDesigner map (core.js layTool, state.js F.snapOwn): each free text's and background image's
    // top left on the grid, the box's size kept; their boxes are in the file's places, the grid in the drawing's (the file's
    // less the drawing's shift). Null when every one is on it already
    function cdSnapOwn(step) {
      if (!cdMk || !cdMk.freeTexts || !(step > 0)) return null;
      var t = shared.cd.base, sh = cdNow().sh, ch = [];
      var on = function (v, s) { return Math.round((Math.round((v - s) / step) * step + s) * 100) / 100; };
      var put = function (g, set) { if (!g.box) return; var x = on(g.box[0], sh[0]), y = on(g.box[1], sh[1]); if (Math.abs(x - g.box[0]) >= 0.005 || Math.abs(y - g.box[1]) >= 0.005) ch.push([set, g.n, [x, y, g.box[2], g.box[3]]]); };
      try { cdMk.freeTexts(t).forEach(function (g) { if (g) put(g, cdMk.freeTextSet); }); cdMk.backgrounds(t).forEach(function (g) { if (g) put(g, cdMk.backgroundSet); }); } catch (e) { return null; }
      if (!ch.length) return null;
      return function () { var u = shared.cd.base; ch.forEach(function (c) { u = c[0](u, c[1], { box: c[2] }); }); shared.cd.base = u; };
    }
    // why a file read as CellDesigner cannot be drawn, in a reader's words (the reader's own error, in the converter's
    // Python wording, says nothing to a person): a model of SBML Level 3, which CellDesigner never writes; a drawing whose
    // species the model no longer has (a tool such as COPASI changed the model after CellDesigner saved it, keeping the
    // drawing as it was); else the drawing unreadable. The error itself goes to the console.
    function cdWhy(t, e) {
      var m = String(e && e.message || e), head = t.slice(0, 3000);
      if (typeof console !== 'undefined') console.warn('CellDesigner reading: ' + m);
      if (!/^(AttributeError|KeyError|TypeError|ValueError|IndexError|Error)\b/.test(m) && !/NoneType|not subscriptable|index out of range/.test(m)) return m;   // already in words
      var v = /<celldesigner:modelVersion>\s*([0-3]\.[^<\s]*)/.exec(head);
      if (v) return 'a CellDesigner ' + v[1] + ' file, which this viewer cannot read yet: open it in CellDesigner 4.4, answer Yes to its File conversion needed, save it, and add the saved file';
      if (/<sbml\b[^>]*\blevel="3"/.test(head)) return 'an SBML Level 3 file that names CellDesigner, read as a CellDesigner map, whose drawing could not be read';
      if (/^KeyError/.test(m)) return 'its drawing names species the model no longer has';
      return 'its drawing could not be read';
    }
    // CellDesigner's format object (state.js formats): the file is kept beside the GraphML edited, the moves written in
    function cdFormat() {
      return { name: 'cd', load: cdpy, engineCd: true, now: function () { return shared.cd.now; }, ownFrame: true, live: function () { return liveCd; }, cardDown: cdCardDown, mainLines: true, afView: false, stacks: false, insets: false, magenta: true, opened: cdOpened, drawn: cdSessionSoon, redraw: cdRedraw, lit: cdLit, endTo: cdEndTo, undoKeep: function () { return { g: shared.text, b: shared.cd.base }; }, undoPut: function (t) { shared.cd.base = t.b; return t.g; }, snapOwn: cdSnapOwn, pasteNo: function (c) { return c && c.fmt !== 'cd' ? 'Copy-paste works between maps of the same format.' : 'Not pasted (this page edits the layout only).'; }, leave: cdLeave, nestReady: function () { return !!cdJs && !!cdJs.nestCheck; }, nestWhy: function (moves) { return cdJs && cdJs.nestCheck ? cdJs.nestCheck(shared.cd.now, moves, { doc: cdDoc(shared.cd.now) }) : null; }, modLine: function (id) { return /\|m\d+$/.test(id); }, ownLine: function (id) { return /\|(a|b|r\d+|p\d+)$/.test(id); }, fileType: { description: 'CellDesigner', accept: { 'application/xml': ['.xml'] } }, join: cdJoin(), line: cdLine(), sv: cdSv(), sites: { ok: cdSitesOk, on: cdSitesOn, set: cdSitesSet, full: function () { return null; }, typed: function () {} }, square: function (id) { var m = /^(.*)\|proc$/.exec(id); return m ? m[1] : null; }, drawnLine: cdDrawnLine, beside: function () { return shared.cd.now; },
        // a line's end at one of a node's places only, as a CellDesigner file keeps a species' line: places that follow each
        // node's size and so meet no line grid, its bend points lined up by the guides alone (state.js fixedEnds)
        fixedEnds: true, places: nodePlaces,
        // read with its holds, no bend point is offered on a square's straight run: one put there lies on the line, which
        // the file keeps as part of the hold (a drag on the line makes a bend point off it)
        bendOn: function (k, P) { return !cdHo() || !cdOnRun(k, P); },
        reads: isCd, entry: cdMap,
        // opening: the file as it is (a positive influence drawn as the open triangle by cdrender, kept in the file)
        open: function (t, g0, still) {
          return cdpy().then(function () { return cdPicsFor(t); }).then(function () {
            if (!still()) return null;
            cdHoNow = true;   // read with its holds or not, for as long as it is open
            return { g: cdGraphml(t), t: t, own: { cd: { base: t, now: t } } };
          });
        },
        // a reader's own map drawn for the list (core.js drawText) by cdrender; keep: 'adding' when the map is shown next
        // (its document kept for it, cdDoc)
        drawOwn: function (t, g0, keep) { return cdpy().then(function () { return cdPicsFor(t); }).then(function () { return window.cdrender.stamp(window.cdrender.render(cdDoc(t, keep || false), { classes: true, groups: true, glyph: cdGlyph })); }).catch(function (e) { throw new Error(cdWhy(t, e)); }); },
        renderer: function () { return window.cdrender || null; },   // the renderer its drawings are made by, once loaded
        asGraphml: function (t) { return cdJs ? cdGraphml(t) : t; },   // the site's file as the editor's GraphML (the reference of the site's drawing)
        // the read-ahead: the GraphML of its file (its document kept for the map shown), drawn by cdrender; that GraphML
        // handed to the opening (took); the drawing kept on leaving, with the file it was made from (keeper)
        ahead: { load: cdpy, slow: function (m) { return (m.size || 0) > 300000; },   // its conversion is made on the page: a large file read ahead only after 2 s still (core.js aheadSoon); the demo's of 100 to 220 KB 126 to 164 ms with the CPU four times slower
          graphml: function (t, b, keep) { var ho = true, g = cdKnown(t, ho) || cdJs.graphml(t, null, { doc: cdDoc(t, keep), holds: ho }); cdAhead = [g, ho]; return g; },   // read ahead with the holds the opening will read (open: cdHoNow from the tick)
          took: function (t, g) { if (cdAhead && cdAhead[0] === g) cdRemember(t, g, cdAhead[1]); },   // filed under the holds it was made with
          draw: function (t, g) { cdPicMiss = false; var q = cdDraw(t, g, false); return { cd: true, base: t, text: g, q: q, block: gridBlock(), miss: cdPicMiss }; },   // miss: drawn before its pictures were read
          keeper: function () { return function (t, g, svg) { cdRemember(t, g); return { cd: true, base: t, text: g, q: [svg, t, g] }; }; } },
        kind: function (n) {   // its kind as drawn (a species class, a protein's type: receptor, ion channel, truncated; cdrender kindOf), a logic gate's kind, or compartment
          if (/\|g\d*$/.test(n.id)) { var g = cdGateOf(nodes2.indexOf(n)); return g ? 'gate ' + g.kind : null; }
          var c = cdClsOf(n.id); return c ? c[2] : n.comp ? 'compartment' : null; },
        lineKind: cdLineKind,
        ownName: cdNameOf, rename: cdRename, nameable: function () { return !!cdMk; },   // names read from and written into its file
        mapItems: cdBgItems };   // empty map space's items of its own (core.js m2EditMapItems): MINERVA's background pictures
    }
    // whether P lies on the straight run of a reaction's square, line k being one of its main lines (|a or |b)
    function cdOnRun(k, P) {
      var e = edges2[k], m = e && /^(.*)\|[ab]$/.exec(e.id);
      if (!m) return false;
      var gi = nodes2.findIndex(function (n) { return n.id === m[1] + '|proc'; }), q = shared.procs.find(function (r) { return r.g === gi; });
      if (!q) return false;
      var g = glyphMid(q, bx, pt), u = [Math.cos(g[2]), Math.sin(g[2])], d = [P[0] - g[0], P[1] - g[1]], s = d[0] * u[0] + d[1] * u[1];
      return Math.abs(s) <= g[3] / 2 && Math.abs(d[0] * u[1] - d[1] * u[0]) <= 5 / V.z;
    }
    export { cdHo, cdFormat, cdKept, cdPicKeep, cdPicSource, cdPicUrl, cdPicsFor, cdJs, cdMap, cdMk, cdNow, cdRebuild, cdSessionSoon, cdShown, cdpy, isCd, liveCd, nodePlaces, plainCanvas, warmUp };
