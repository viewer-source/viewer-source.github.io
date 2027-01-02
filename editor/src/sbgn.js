import { cdDrawing, shared, V } from './state.js';
import { boxOf, commit, drag, full, layTool, layout, nodes2, noteSay, overlap, paint, parse, render, scaleView, setText, src, srcEd, under, warn } from './core.js';
import { liveY, yr } from './drawing.js';
import { sbJs, sbScript, sbpy } from './engines.js';
import { sbJoinEnds } from './sbjoin.js';
import RF from '../../renderers/converter/refusals.js';   // the editor's words for a file it does not open, shared with the test files' runner

// a failure handled here noted where tests read it (self.__failures; release/empty-handlers.js)
function failed(where, e) { var l = self.__failures || (self.__failures = []); if (l.length < 500) l.push({ where: where, at: Date.now(), what: String(e && e.message ? (e.name || 'Error') + ': ' + e.message : e).slice(0, 300) }); }
    // ---------- the SBGN-ML part (editor/src/sbgn.js) ----------
    // An SBGN-ML map edited as the GraphML the converter makes of it (as a GraphML map, layout only):
    // the build keeps that GraphML (atlas-data/<id>.graphml, the entry's editBase), renderers/converter/sbgn_edit.js
    // makes the GraphML of the text being edited from it and writes the moves back into the SBGN-ML text, only the numbers
    // that change; the map is drawn by the yEd renderer as any GraphML map, so a GraphML map and an SBGN-ML map are edited
    // alike. text is that GraphML, sb.base the SBGN-ML text editing started from, src() the SBGN-ML text with the moves.
    // A map of the site saves its edited copy to its editPath (maps/sbgn-ml/...), the file it came from left unchanged.
    var EMPTY_BASE, baseURL;
    function __run1() {   // run at start, in order (__start)
    // a join of versions (core.js joined, merge.js) puts a line's end back on its glyph when the two came from different sides
    shared.joinFits = shared.joinFits || [];
    if (shared.joinFits.indexOf(sbJoinEnds) < 0) shared.joinFits.push(sbJoinEnds);
    // a map made here (New map, own.js): drawn and edited from the converter's GraphML of an empty map, sbgn_edit.graphml
    // making every glyph drawn since (the same drawing as the converter's, checked on every kind the palette makes); its
    // map id says so. Another editor's file (Add map from file, a folder, a tool) is edited from the converter's GraphML
    // of it, made in the browser by renderers/converter/sbgnml_read.js (sbOwn)
    EMPTY_BASE = '<?xml version=\'1.0\' encoding=\'UTF-8\'?>\n<graphml xmlns="http://graphml.graphdrawing.org/xmlns" xmlns:y="http://www.yworks.com/xml/graphml">\n' +
      '  <key for="node" id="ng" yfiles.type="nodegraphics"/>\n  <key for="graphml" id="res" yfiles.type="resources"/>\n  <key for="edge" id="eg" yfiles.type="edgegraphics"/>\n' +
      '  <graph edgedefault="directed" id="G"/>\n  <data key="res">\n    <y:Resources/>\n  </data>\n</graphml>\n';
    baseURL = null;
    }
    function emptyBase() { return baseURL || (baseURL = URL.createObjectURL(new Blob([EMPTY_BASE], { type: 'application/xml' }))); }
    var NEW_ID;
    function __run2() {   // run at start, in order (__start)
    NEW_ID = 'viewer-new-map';
    }
    function madeHere(t) { return new RegExp('<map\\s[^>]*id="' + NEW_ID + '"').test(t.slice(0, 3000)); }
    function isSb(t) { return /<([\w.-]+:)?sbgn[\s>]/.test(t.slice(0, 3000)); }
    function onSbgnml() { return !!shared.sb && isSb(shared.sb.base || ''); }   // the map open is an SBGN-ML file (not an SBML layout)
    // an SBML file, edited the same way, layout only, through renderers/converter/sbml_edit.js (the map's entry has
    // layoutOnly), read by renderers/converter/sbml_read.js (sbOwn: a model with no layout refused with its words); an
    // <sbml> root that names CellDesigner anywhere is CellDesigner's (celldesigner.js isCd), whatever layout it also
    // has (BioModels' Ota 2015). edOf: the converter part for a text, sbml_edit for SBML, sbgn_edit for the rest
    function isSbml(t) { t = t || ''; return /<sbml[\s>]/.test(t.slice(0, 3000)) && !cdDrawing(t); }   // CellDesigner only with its drawing whole or the only one (state.js cdDrawing)
    function viaGraphml(t) { return isSb(t) || isSbml(t); }
    function edOf(t) { return isSbml(t) && window.sbml_edit ? window.sbml_edit : sbJs; }
    function sbMap(m) { return !!(m && m.editBase); }
    // the converter's GraphML of a map, as the build kept it (fetched once per version); a reader's own map's made here
    function sbBase(m, low) {
      if (m.ownText) return sbpy().then(function () { return sbReader(m.ownText()); }).then(function () { return sbOwn(sbLaid(m.ownText())); });
      return fetch(m.editBase + V.ver(m), { priority: low ? 'low' : 'auto' }).then(function (r) { if (!r.ok) throw r.status; return r.text(); });
    }
    // the GraphML a reader's own SBGN-ML text is edited as: the empty base for a map made here, else the converter's
    // GraphML of the text (sbgnml_read, its JavaScript copy; sbgn_edit.graphml(t, it) is it), the last one kept
    // (sbReader loads the reader first, only for such a text, again after a failed load). A file of which nothing can be
    // drawn (an Entity Relationship map) is refused with what was left out; an empty map is taken
    // An SBML text is read by sbml_read (loaded after sbgnml_read, which it uses), its GraphML the converter's of it
    var ownMemo, readerP, sbmlP;
    function hasIcons(t) { return /class\s*=\s*["'](?:state variable|unit of information)["']/.test(t); }   // a state variable or a unit of information in the file
    function sbReader(t) {
      var sbml = isSbml(t);
      if ((madeHere(t) && !hasIcons(t)) || (sbml ? window.sbml_read && window.sbml_first : window.sbgnml_read)) return Promise.resolve();   // a map made here with state variables or units still needs it: sbgn_edit.graphml takes their places and sizes from it, else every one at the map's width and a unit at its copy's place
      readerP = readerP || sbScript('sbgnml_read');
      readerP.catch(function () { readerP = null; });
      if (!sbml) return readerP;
      sbmlP = sbmlP || readerP.then(function () { return sbScript('sbml_read'); }).then(function () {   // and what lays out a model with no layout: missing, a file with a layout still opens
        return Promise.all([layout(), sbScript('first_layout', 'layout/')]).then(function () { return sbScript('sbml_first'); }).catch(function (e) { console.warn(e); });
      });
      sbmlP.catch(function () { sbmlP = null; });
      return sbmlP;
    }
    // an SBML model with no layout of its own: its text with a first layout added (sbml_first.js), the text it is
    // opened, drawn and edited as; written at the next save, as the opening's other changes
    var laidMemo;   // [[text, its text laid out], ...], the last few
    function sbLaid(t) {
      if (!isSbml(t) || !window.sbml_first || window.sbml_first.has(t)) return t;
      var hit = laidMemo.filter(function (m) { return m[0] === t; })[0];
      if (!hit) { hit = [t, window.sbml_first.add(t).text]; laidMemo.unshift(hit); laidMemo.length = Math.min(laidMemo.length, 4); }
      return hit[1];
    }
    function sbOwn(t) {
      if (madeHere(t)) return EMPTY_BASE;
      var sbml = isSbml(t), R = sbml ? window.sbml_read : window.sbgnml_read;
      if (!R) throw new Error('the ' + (sbml ? 'SBML' : 'SBGN-ML') + ' reader did not load. Reload the page.');
      if (!ownMemo || ownMemo[0] !== t) {
        var r = R.graphml(t);
        if (r.text.indexOf('<node ') < 0 && r.messages.some(function (x) { return x[0] === 'left out'; })) {   // glyphs, none drawable (an empty map is taken)
          if (RF.erMap(t)) throw new Error(RF.erMap(t));
          var gone = r.messages.filter(function (x) { return x[0] === 'left out'; }).map(function (x) { return x[1].replace(/: (\d+) left out \(.*$/, ' ($1)'); });
          throw new Error('nothing in it can be drawn' + (gone.length ? '. Left out: ' + gone.join(', ') : ''));
        }
        ownMemo = [t, r.text];
      }
      return ownMemo[1];
    }
    var sbMemo;
    function __run3() {   // run at start, in order (__start)
    sbMemo = []; ownMemo = null; laidMemo = [];
    }   // [SBGN-ML text, the GraphML it was made from, its GraphML], the last few: one text gives another GraphML from another base (else the empty base's would be served for the build's)
    // what opening a text makes (open, below): its GraphML, the file with the opening's fixes, the moves written back once
    var openMemo;
    function opening(t, g0, off) {   // off: made in the read-ahead, its longest steps in the worker where it can (sbOff)
      var t0 = t, members = [], early = null;
      return sbpy().then(function () { early = sbPicsRead(t); return isSbml(t) || hasIcons(t) ? sbReader(t) : null; }).then(function () {   // early: the file's images asked for at once, beside its reading and conversion
        var t1 = sbLaid(t), via = off && isSb(t1) && sbJs && sbJs.membersOut ? sbOff() : null;   // a first layout for a model with none
        var here = function () { var mo = { text: t1, said: [] }; try { if (sbJs && sbJs.membersOut) mo = sbJs.membersOut(t1); } catch (e) { failed("sbgn.js here", e); } return mo; };   // lines at complex members put right (membersOut); a file it cannot read as it is
        return via ? via('membersOut', [t1]).then(null, here) : here();
      }).then(function (mo) {
        members = mo.said;
        var tin = mo.text;
        if (tin === t) return g0;
        t = tin;
        return sbReader(t).then(function () { return sbOwn(t); });
      }).then(function (g1) {
        if (!g1) throw 'part of it did not load. Reload the page.';
        var via = off && edOf(t) === sbJs && isSb(t) ? sbOff() : null;
        return (via ? openedOff(via, t, g1).then(null, function () { return opened(t, g1); }) : opened(t, g1)).then(function (r) {
          var sb1 = { base: r.t, g0: g1 };
          var said = members.length ? sbJs.membersSaid(members) : null;
          return Promise.resolve(early).then(function () { return sbPicsRead(r.t); }).then(function () {   // those the conversion added, read after the first ones (a name already read is not read again); its images read before the editor's first drawing, as drawOwn's (else drawn once as plain shapes, then again with them)
            return { g: r.g, t: r.t, t0: t0, said: said, redraw: !!members.length, own: { sb: sb1, sbLast: [r.g, r.w, sb1] } };   // sbLast kept for src()
          });
        });
      });
    }
    // the images an SBGN-ML text names, read into the page's image cache (celldesigner.js picsRead); never refused: a name
    // not found is drawn as its shape and said by drawing.js
    function sbPicsRead(t) {
      var L = isSb(t) ? sbImages(t) : [], P = shared.pics;
      if (!L.length || !P) return Promise.resolve();
      return P.read(L.map(function (q) { return q.href; })).catch(function (e) { failed("sbgn.js sbPicsRead", e); });
    }
    // the opening's own steps on the GraphML it opens on (g1): { t: the file with its fixes, g: its GraphML, w: the moves
    // written back once }. opened makes them here; openedOff the same steps in the worker, kept step for step the same
    // (tests/ahead-worker.js compares the two on every SBGN-ML map of the demo)
    function opened(t, g1) {
      return Promise.resolve().then(function () {
        var ed0 = edOf(t);
        if (ed0.unique) t = ed0.unique(t, g1);   // two glyphs of one id: the later renamed as the build's GraphML has it, written at the next save
        if (ed0.circlesCheck) t = ed0.circlesCheck(t);   // a circle of Make a circle that no longer fits (another tool moved a member or a line): dropped, written at the next save
        var g = turnBack(sbGraphml(t, g1));   // its processes turned back on their circles and lines (the file holds them level)
        return { t: t, g: g, w: edOf(t).write(t, g) };
      });
    }
    function openedOff(call, t, g1) {
      return call('unique', [t, g1]).then(function (t1) { return call('circlesCheck', [t1]); }).then(function (t2) {
        var known = sbMemoOf(t2, g1);
        return (known != null ? Promise.resolve(known) : call('gml', [t2, g1]).then(function (g) { sbRemember(t2, g, g1); return g; }))
          .then(function (g) { return call('roundForm', [g]).then(null, function () { return g; }); })
          .then(function (g) { return call('write', [t2, g]).then(function (w) { return { t: t2, g: g, w: w }; }); });
      });
    }
    // the read-ahead's worker (renderers/converter/sbgn_worker.js, built from editor/worker/sbgn.js): sbgn_edit's reading
    // and writing of an SBGN-ML text made there, off the page's thread (book/loading-order.md, step 3), so a map made
    // ready to edit never holds up a click. sbOff gives its call(fn, args), a promise; null where it cannot run (no
    // worker in this browser, a copy of the viewer without its file, a failure once), and the page makes them as before
    var offW, offCalls, offSeq, offNo;
    function sbOff() {
      if (offNo || typeof Worker === 'undefined' || !V.renderers) return null;
      if (!offW) {
        offCalls = {}; offSeq = 0;
        try { offW = new Worker(V.renderers + 'converter/sbgn_worker.js' + (V.codeVer ? V.codeVer('converter/sbgn_worker.js') : V.build)); } catch (e) { offNo = true; offW = null; return null; }
        offW.onmessage = function (e) {
          var m = e.data, c = offCalls[m.id];
          if (m.id === 0) { if (!m.ok) offDown(); return; }
          if (!c) return;
          delete offCalls[m.id];
          if ('err' in m) c[1](m.err); else c[0](m.out);
        };
        offW.onerror = function (e) { if (e && e.preventDefault) e.preventDefault(); offDown(); };
        offW.postMessage({ load: new URL(V.renderers + 'converter/sbgn_edit.js' + (V.codeVer ? V.codeVer('converter/sbgn_edit.js') : V.build), location.href).href, read: new URL(V.renderers + 'converter/sbgnml_read.js' + (V.codeVer ? V.codeVer('converter/sbgnml_read.js') : V.build), location.href).href });
      }
      return offCall;
    }
    function offCall(fn, args) {
      if (!offW) return Promise.reject('no worker');
      return new Promise(function (res, rej) { var id = ++offSeq; offCalls[id] = [res, rej]; offW.postMessage({ id: id, fn: fn, args: args }); });
    }
    function offDown() {   // the worker failed: its calls made on the page, and no worker asked for again in this visit
      offNo = true;
      var w = offW, c = offCalls || {};
      offW = null; offCalls = {};
      if (w) try { w.terminate(); } catch (e) { failed("sbgn.js offDown", e); }
      Object.keys(c).forEach(function (k) { c[k][1]('worker failed'); });
    }
    // the read-ahead's GraphML of an SBGN-ML text made in the worker (core.js readyOf); null: made on the page
    function sbGraphmlOff(t, base) {
      var via = isSb(t) && sbJs ? sbOff() : null;
      if (!via) return null;
      var known = sbMemoOf(t, base);
      if (known != null) return Promise.resolve(known);
      return via('gml', [t, base]).then(function (g) { sbRemember(t, g, base); return g; });
    }
    function sbMemoOf(t, base) { for (var i = 0; i < sbMemo.length; i++) if (sbMemo[i][0] === t && sbMemo[i][1] === base) return sbMemo[i][2]; return null; }
    function sbGraphml(t, base) {
      var known = sbMemoOf(t, base);
      if (known != null) return known;
      var ed = edOf(t), g = ed.graphml(ed.unique ? ed.unique(t, base) : t, base);   // two glyphs of one id read as the build reads them (read-ahead, the site's reference)
      sbRemember(t, g, base);
      return g;
    }
    function sbRemember(t, g, base) { sbMemo.unshift([t, base, g]); sbMemo.length = Math.min(sbMemo.length, 3); }
    function sbNow() {   // a write that fails is said, and the last text written stands (never the file without its moves silently)
      if (!shared.sbLast || shared.sbLast[0] !== shared.text || shared.sbLast[2] !== shared.sb) {
        try { shared.sbLast = [shared.text, edOf(shared.sb.base).write(shared.sb.base, shared.text), shared.sb]; }
        catch (e) { warn('Not written to the ' + (isSbml(shared.sb.base) ? 'SBML' : 'SBGN-ML') + ' file (' + (e && e.message || e) + '). The last saved version is kept.'); return shared.sbLast && shared.sbLast[2] === shared.sb ? shared.sbLast[1] : shared.sb.base; }
      }
      return shared.sbLast[1];
    }
    // the file as saved (book/file-form.md): a process on a circle or on its line level or upright, the circle's lines
    // straight (sbgn_edit flatForm), written into the file as any move; the text edited (sbNow) holds them turned. Once per
    // text; a write that fails gives the file as the editor holds it
    var fileMemo;
    function sbFile() {
      var w = sbNow(), g = shared.text, b = shared.sb && shared.sb.base;
      if (!g || !b || (b.indexOf('<circle') < 0 && g.indexOf('style.bead') < 0) || !sbJs || !sbJs.flatForm || !isSb(b)) return w;
      if (!fileMemo || fileMemo[0] !== g || fileMemo[1] !== b) {   // the circles as the file keeps them now (circlesIn), the GraphML's from its opening
        try { fileMemo = [g, b, edOf(b).write(b, sbJs.flatForm(sbJs.circlesIn(b, g)))]; } catch (e) { return w; }
      }
      return fileMemo[2];
    }
    function turnBack(g) { try { return sbJs && sbJs.roundForm ? sbJs.roundForm(g) : g; } catch (e) { return g; } }   // a file's turned processes turned back (sbgn_edit roundForm)
    // what the map is (sbgn_edit.mapKind), read once per change of the editor's GraphML: a change of
    // places only (a move, a resize) keeps the kind read before, so a drag or a paint writes nothing (a key
    // made on every paint cost 10 ms a call on a 2 MB map, three calls a paint). Two languages are kept apart:
    // the file's as written now (af), read at any call, a paint's too, and the GraphML's (g), the file's it was made from,
    // set only when the GraphML is opened, brought back (undo, redo) or made again. Where they differ, a change made here
    // turned the file (toAf, toPd), and the GraphML is made again from the file written (sbKind('follow'): parse() after a
    // change, sbFollow() after a move, never during a drag), so the drawing, the menus and later changes are the file's as
    // written (else a unit changed after a process turned the file PD is drawn but never written); a failed write
    // reads nothing from the last file written, and a failed rebuild is tried again at the next change of the file's content
    // (not at a move, else it re-runs and warns after every move)
    // every cardinality drawn again at its place on its line as the line runs now (sbgn_edit countsPlace), after a change
    // (sbKind from parse) and after a move (sbFollow); once per text
    var sbPlaced;
    function __run5() {   // run at start, in order (__start)
    sbPlaced = null;
    }
    function sbPlace() {
      if (!sbJs.countsPlace || shared.text === sbPlaced || shared.text.indexOf('<y:EdgeLabel') < 0) return false;
      var t2 = sbJs.countsPlace(shared.text), was = shared.text !== t2;
      setText(sbPlaced = t2);
      return was;
    }
    // the line ends that the file written is read back with at a glyph's centre (sbgn_edit endsRead: a glyph moved or
    // resized brings a line's other end within 1.5 of the line toward the centre) set there in the GraphML too, so the
    // editor draws the line as the map viewed or opened again draws it; true when one was set
    var endsWas;   // [map, file, GraphML] at the last sbEnds: the state before the change now followed
    function sbEnds(back) {   // back: after an undo or redo, the text as it was kept, nothing set
      if (!sbJs || !sbJs.endsRead) return false;
      var was = !back && endsWas && endsWas[0] === shared.sb ? endsWas.slice(1) : null, t3;
      try { t3 = sbJs.endsRead(src(), shared.text, undefined, was); } catch (e) { t3 = shared.text; }
      endsWas = [shared.sb, src(), t3];
      if (t3 === shared.text) return false;
      setText(t3);
      return true;
    }
    var sbK, GEO;
    function __run6() {   // run at start, in order (__start)
    sbK = { sb: null };
    GEO = /\s(?:x|y|width|height|sx|sy|tx|ty|ratio|modelPosition|nodeRatioX|nodeRatioY|labelRatioX|labelRatioY|offsetX|offsetY|borderDistance)="[^"]*"/g;
    }
    function sbRead() {   // the file written from the GraphML now: its kind and language, none when the write failed
      var s = src();
      sbK.text = shared.text; sbK.key = shared.text.replace(GEO, '');
      sbK.bad = !(shared.sbLast && shared.sbLast[0] === shared.text && shared.sbLast[2] === shared.sb);
      if (!sbK.bad) { sbK.kind = edOf(s).mapKind(s); sbK.af = (edOf(s).afShape || edOf(s).isAf)(s); }   // its form: a hybrid file's activities turned to entities change it too
    }
    var folMemo;   // [file, GraphML] last followed
    function sbKind(how) {   // how: 'follow' (a change made here), 'back' (undo, redo), none (a paint: reads only)
      if (!shared.sb || !sbJs) return 'empty';
      if (how) sbPlace();   // a change (parse)
      if (sbK.sb !== shared.sb) sbK = { sb: shared.sb, text: null, key: null, kind: 'empty', af: false, g: null, bad: false };
      if (sbK.text !== shared.text) {
        if (sbK.bad || sbK.key !== shared.text.replace(GEO, '')) sbRead();   // read again when more than places changed (a move writes nothing)
        else sbK.text = shared.text;
      }
      if (sbK.bad) return sbK.kind;
      if (how === 'follow') {   // the map's notation choices (sbgn_edit.follow): a process found to bind drawn as association, a glyph drawn twice marked
        var M, f = src();
        if (folMemo && folMemo[0] === f && folMemo[1] === shared.text) M = {};   // read once per change: the same file and GraphML follow already
        else { try { M = sbJs.follow(f, shared.text); } catch (e) { M = {}; } }
        if (Object.keys(M).length) { setText(sbJs.setPropsAll(shared.text, M)); sbRead(); if (sbK.bad) return sbK.kind; }
        if (!(folMemo && folMemo[0] === src() && folMemo[1] === shared.text) && sbEnds(how === 'back')) { sbRead(); if (sbK.bad) return sbK.kind; }
        folMemo = [src(), shared.text];
      }
      iconsSettle(how);   // a paint (no how): only a map opened noted
      if (sbK.g == null || how === 'back') sbK.g = sbK.af;
      else if (how === 'follow' && sbK.g !== sbK.af) {
        var g, key = shared.text.replace(GEO, '');
        if (sbK.failed === key) return sbK.kind;   // a rebuild that failed: neither tried nor said again until the file's content changes (moves alone do not)
        try { g = edOf(src()).graphml(src(), shared.text); }
        catch (e) { sbK.failed = key; warn('Map not read again after it became ' + (sbK.af ? 'Activity Flow' : 'Process Description') + ' (' + (e && e.message || e) + ').'); return sbK.kind; }
        setText(g); sbRead();
        if (!sbK.bad) sbK.g = sbK.af;
      }
      return sbK.kind;
    }
    // the state variables and units of information at the size and place the file written gives them (sbgn_edit iconsBack:
    // the reader's GraphML of the file, as a reopened map draws them), after a change that touched one: its icon labels
    // or their looks changed (a state variable or unit added, given a value, deleted, a glyph made, made another kind;
    // the writer then lays a node's units out again). Made in the worker, so the page does not wait for a reading of
    // the whole file, and set when it answers, with no undo step of its own (undo goes back to before the change, redo
    // brings the sizes); where there is no worker, made on the page once the reader is loaded. A change made before the
    // answer: the answer dropped, asked again for the map as it is when its icons did not change since
    var icKey, icSb;
    function iconKey(g) { return (g.match(/iconData="[^"]*"/g) || []).join() + '|' + (g.match(/<y:Resource\s/g) || []).length; }
    function iconsSettle(how, again) {
      if (!sbJs || !sbJs.iconsBack || isSbml(shared.sb.base)) return;
      var g = shared.text, k = iconKey(g);
      if (icSb !== shared.sb) { icSb = shared.sb; icKey = k; return; }   // a map opened: its icons the reader's already
      if (!how) return;
      if (how !== 'follow' || (k === icKey && !again)) { icKey = k; return; }
      icKey = k;
      var f = src(), sb = shared.sb, via = sbOff();
      var done = function (g2) {
        if (shared.sb !== sb || typeof g2 !== 'string') return;
        if (shared.text !== g) { if (iconKey(shared.text) === k) iconsSettle('follow', true); return; }
        if (g2 === g) return;
        setText(g2); icKey = iconKey(g2); parse(); shared.dirty = true; render(); paint();
      };
      var here = function () {
        readerP = readerP || sbScript('sbgnml_read');
        readerP.then(function () { if (shared.text === g) done(sbJs.iconsBack(g, f)); else done(null); }, function () { readerP = null; });
      };
      if (via) via('iconsBack', [g, f]).then(done, here); else here();
    }
    function sbFollow() {   // after a move (changed()): a file the move turned, seen at a paint, followed now
      if (!shared.sb || !sbJs || drag || sbK.sb !== shared.sb) return;
      if (sbPlace()) { parse(); shared.dirty = true; render(); paint(); }   // a line moved: its cardinality with it
      if (sbEnds()) { parse(); shared.dirty = true; render(); paint(); }   // a glyph moved: a line's far end now read at its glyph's centre
      sbKind();
      if (sbK.bad || sbK.g == null || sbK.g === sbK.af || sbK.failed === shared.text.replace(GEO, '')) return;   // a failed rebuild: not again after every move
      parse(); shared.selP = []; shared.selE = []; shared.dirty = true; render(); paint();   // the GraphML made again: its lines in another order
    }

    // every glyph's class in the SBGN-ML file as written now, read once per change of the editor's text (src() writes the file)
    var sbClsMemo, circMemo;
    function __run7() {   // run at start, in order (__start)
    sbClsMemo = [null, {}, {}]; circMemo = null;
    }
    function sbClassesRead() {   // the glyphs' and the arcs' classes by id, read once per text
      if (sbClsMemo[0] !== shared.text) {
        var d = new DOMParser().parseFromString(src(), 'application/xml');
        var by = function (tag) { var m = {}; Array.prototype.forEach.call(d.getElementsByTagNameNS('*', tag), function (g) { if (g.getAttribute('id')) m[g.getAttribute('id')] = g.getAttribute('class') || ''; }); return m; };
        sbClsMemo = [shared.text, by('glyph'), by('arc')];
      }
      return sbClsMemo;
    }
    function sbClasses() { return sbClassesRead()[1]; }
    function sbArcClasses() { return sbClassesRead()[2]; }
    // SBGN-ML's way to put a glyph into a complex (state.js F.join), with sbgn_edit; not on an Activity Flow map or view
    function sbJoin() {
      return {
        ok: function () { return !!sbJs && !!sbJs.join && sbKind() !== 'af' && !shared.afSbgn; },
        joinable: function (id, cid) { return sbJs.joinable(shared.text, id, cid); },
        write: function (joins) {   // into the editor's GraphML; the complexes that took a member
          var done = [];
          joins.forEach(function (q) { try { setText(sbJs.join(shared.text, q[0], q[1], { checked: true })); done.push(q[1]); } catch (err) { warn('Glyph not put into the complex.'); } });
          return done;
        }
      };
    }
    // An SBGN-ML Process Description file added that uses association and dissociation but writes no choice in the
    // viewer's drawing extension (another tool's file): where its glyphs read as on (sbgn_edit choices: more than half of its bindings drawn as
    // them), the choice is written and the rule decides every process,
    // its own included, so the map is automatic from the start and reading and editing show the same. A file that the
    // rule leaves as it is comes in unchanged
    function sbUpAuto(t) {
      var empty = '<sbgn xmlns="http://sbgn.org/libsbgn/0.3"><map language="process description"></map></sbgn>';
      if (!/<([\w.-]+:)?sbgn[\s>]/.test(t) || !/class\s*=\s*["'](association|dissociation)["']/.test(t)) return t;
      return sbpy().then(function (E) {
        try {
          if (!E || (E.isAf && E.isAf(t))) return t;
          var c = E.choices(t), t1 = t, said = function (k) { return new RegExp('<([\\w.-]+:)?drawing\\s[^>]*\\s' + k + '\\s*=').test(t); };
          if (c.association && !said('association')) t1 = E.setChoice(t1, 'association', 'on');
          if (t1 === t) return t;
          var t2 = E.binding(empty, t1);   // against an empty map: every process decided by the rule (clone markers as the file has them)
          return t2 === t1 ? t : t2;
        } catch (e) { return t; }   // the file as it came
      }, function () { return t; });
    }
    export function __start() { __run1(); __run2(); __run3(); __run5(); __run6(); __run7(); }   // the part's statements, in their order
    // SBGN-ML's format object (state.js formats): the file written from the one opened with the moves of the GraphML
    // why an SBGN-ML file cannot be drawn, in words (refusals.js sbgnml); the reader's own error goes to the console
    function sbWhy(e) {
      var m = String(e && e.message || e);
      if (typeof console !== 'undefined') console.warn('SBGN-ML reading: ' + m);
      return RF.sbgnml(m);
    }
    // Show sites (notes/sites-per-map.md): drawn as the file has them, a state variable's site or a site kept on its glyph
    // (sbgn_edit sitesOut, sitesIn); the row ticked while any is drawn, on a map with none the file's own choice
    // (sites on the drawing extension; none: unticked). A click moves every site one way, or on a map with none sets the
    // choice: one undo step. A site typed on a map that hides them is kept hidden
    var sitesMemo;   // [file, its sites, its choices]
    function sitesNew() { return !!(V.notation && V.notation.val.sitesShown); }   // Settings, Notation, New maps: Sites shown
    function sitesOk() { return onSbgnml() && !!sbJs && !!sbJs.sitesState; }
    function sitesOn() {
      if (!sitesOk()) return false;
      var s = srcEd();
      if (!sitesMemo || sitesMemo[0] !== s) { var st = { drawn: false, hidden: false }, ch = {}; try { st = sbJs.sitesState(s); ch = sbJs.choices(s); } catch (e) { failed("sbgn.js sitesOn", e); } sitesMemo = [s, st, ch]; }
      var S = sitesMemo[1], C = sitesMemo[2];
      return S.drawn || (!S.hidden && (C.sites != null ? C.sites === true : sitesNew()));   // a file with no choice: Settings' New maps
    }
    function sitesSet(on) {
      if (!sitesOk() || sitesOn() === on) return false;
      var sb = shared.sb, s = srcEd(), f2, t2, st, ch;
      try {
        st = sbJs.sitesState(s); ch = sbJs.choices(s);
        f2 = st.drawn || st.hidden ? (on ? sbJs.sitesIn(s) : sbJs.sitesOut(s)) : s;
        if (ch.sites != null || !(st.drawn || st.hidden)) f2 = sbJs.setChoice(f2, 'sites', on ? 'on' : (st.drawn || st.hidden || sitesNew()) ? 'off' : null);   // a map with none: unticked is no choice written, unless Settings ticks it
        t2 = f2 === s ? shared.text : sbJs.graphml(f2, shared.text);
      } catch (err) { warn('Not changed (' + (err && err.message || err) + ').'); return false; }
      if (f2 === s) return false;
      return commit(t2, { name: on ? 'sites shown' : 'sites hidden', write: function () { sb.base = f2; shared.sbLast = null; setText(t2); } });
    }
    function sitesFull(id, j) { if (!sitesOk() || sitesOn()) return null; try { return sbJs.siteOf(srcEd(), id, j); } catch (e) { return null; } }   // a hidden site's whole text, typed over
    function sitesTyped(id, j, v) {   // after a state variable typed or given a site (v holding @) on a map hiding its sites: the site kept hidden, else taken out
      var sb = shared.sb, s = srcEd(), f2;
      try { f2 = v.indexOf('@') >= 0 ? sbJs.sitesOut(s) : sbJs.siteOf(s, id, j, true); } catch (e) { return; }
      if (f2 === s) return;
      sb.base = f2; shared.sbLast = null; setText(sbJs.graphml(f2, shared.text)); parse();
    }
    // Standard sizes, on empty map space in Full editing (core.js m2EditMapItems): the map at the protein scale and every
    // kind at its standard size and font (sbgn_edit standardSizes), then every complex repacked round its members (Repack
    // all complexes' own code, core.js layTool), one undo step; the zoom follows, so the view looks the same just after
    // (core.js scaleView). The new file is opened as a file is (the reader's GraphML of it, then opened()), so what the
    // reader works out from the map's scale (the font of a glyph with no style of its own) is as a reopening shows it;
    // that GraphML is the map's base from then on (sb.g0, left as it is by an undo: the base GraphML serves only the
    // reading of a draft). Boxes that overlap after it and did not before are counted in one note; nothing else said
    function overlaps() {   // the pairs of boxes that overlap, neither holding the other, compartments aside: { 'id id': 1 }
      var out = {}, L = nodes2.map(function (n, i) { return i; }).filter(function (i) { return !nodes2[i].comp; });
      L.forEach(function (i, a) { var b = boxOf(i); L.slice(a + 1).forEach(function (j) { if (!under(i, j) && !under(j, i) && overlap(b, boxOf(j))) out[[nodes2[i].id, nodes2[j].id].sort().join(' ')] = 1; }); });
      return out;
    }
    function stdItems() { return full() && onSbgnml() && sbJs && sbJs.standardSizes ? [['Standard sizes', stdSizes]] : []; }
    function stdSizes() {
      var sb = shared.sb, s = srcEd(), m0 = V.current, r;
      try { r = sbJs.standardSizes(s); } catch (err) { warn('Not changed (' + (err && err.message || err) + ').'); return Promise.resolve(false); }
      if (r.text === s) return Promise.resolve(false);
      var still = function () { return V.current === m0 && shared.sb === sb && srcEd() === s; };   // the map left or changed meanwhile: nothing done
      var g1, was = overlaps();
      return sbReader(r.text).then(function () { if (!still()) return null; g1 = sbOwn(r.text); return opened(r.text, g1); }).then(function (o) {
        if (!o || !still()) return false;
        var g0 = shared.text;
        if (!commit(o.g, { name: 'standard sizes', write: function () { sb.base = o.t; sb.g0 = g1; shared.sbLast = null; setText(o.g); } })) return false;
        var g2 = shared.text;
        scaleView(g0, g2, r.f);
        return Promise.resolve(layTool('pack', [], true)).then(function () {
          if (V.current !== m0) return true;
          if (shared.text !== g2) scaleView(g0, shared.text, r.f, g2);
          var now = overlaps(), boxes = {};
          Object.keys(now).forEach(function (k) { if (!was[k]) k.split(' ').forEach(function (i) { boxes[i] = 1; }); });
          var n = Object.keys(boxes).length;
          if (n) noteSay(n + ' boxes now overlap.');
          return true;
        });
      }).catch(function (err) { warn('Not changed (' + (err && err.message || err) + ').'); return false; });
    }
    function sbFormat() {
      return { name: 'sb', load: yr, engineCd: false, snapJoined: true, now: sbFile, nowEd: sbNow, ownFrame: false, live: function () { return liveY; }, mainLines: false, afView: true, sbgnLook: true, stacks: true, insets: true, get fileType() { return shared.sb && isSbml(shared.sb.base) ? { description: 'SBML', accept: { 'application/xml': ['.sbml', '.xml'] } } : { description: 'SBGN-ML', accept: { 'application/xml': ['.sbgn', '.nwt'] } }; }, stackComp: function (t, id) { return sbJs && sbJs.stack ? sbJs.stack(t, id) : t; }, square: function () { return null; }, beside: function () { return null; },
        mapItems: stdItems,   // empty map space's items of its own (core.js m2EditMapItems): Standard sizes
        ports: sbNow,   // the file whose ports give a process's in and out sides (sbgn_edit revSides), for Put on line as for Make reversible
        beads: onSbgnml,
        turns: function () { return !shared.sb || !isSbml(shared.sb.base || ''); },   // Turn process: not on an SBML layout, whose reader takes no port where a line meets a reaction, so a turn could not be saved   // a process put on its line (Process on its line, experimental; core.js m2EditTurn), kept in its glyph's extension (sbgn_edit beadsOut); not an SBML layout's
        bends: onSbgnml,   // a line's bends, kept in the arc's extension (sbgn_edit bendsOut); not an SBML layout's
        reads: viaGraphml, entry: sbMap,   // an SBML file with a layout too, edited the same way
        base: { keep: function () { return shared.sb ? shared.sb.base : null; }, put: function (b) { if (shared.sb) shared.sb.base = b; } },   // the SBGN-ML file the GraphML was read from (sbKind may read it again)
        // an undo step keeps the file too, as a paste changes it (sbcreate.js sbClipIn)
        undoKeep: function () { return { g: shared.text, b: shared.sb ? shared.sb.base : '' }; },
        undoPut: function (t) { if (shared.sb && t.b && shared.sb.base !== t.b) { shared.sb.base = t.b; shared.sbLast = null; } return t.g; },
        pasteNo: function (c) { return shared.sb && !isSb(shared.sb.base) ? 'Not pasted (an SBML map takes layout changes only).' : c && c.fmt !== 'sbgn' ? 'Copy-paste works between maps of the same format.' : 'Not pasted (this page edits the layout only).'; },   // why no paste (create.js clipWhy); the paste itself: sbcreate.js
        sites: { ok: sitesOk, on: sitesOn, set: sitesSet, full: sitesFull, typed: sitesTyped },   // Show sites, the map's row (create.js sitesRow)
        asRead: true,   // the history and the picture on screen are of the file as read, before the opening's fixes (lines at complex members, a first layout)
        // opening: the GraphML of its text, from the build's (g0) where the text matches it, else the reader's (sbOwn); its
        // sites are left where the file keeps them (a state variable's site, or a line in the notes written by an
        // earlier version): the map is drawn as its file says; the moves written back at once, so a file whose moves
        // cannot be is said now, not at the first save
        open: function (t, g0, still) {
          var m = openMemo; openMemo = null;
          var p = m && m.t === t && m.g0 === g0 ? m.p : opening(t, g0);   // made by the read-ahead for this very text: used once
          return p.then(function (r) { return still() ? r : null; });
        },
        // a reader's own map drawn for the list (core.js drawText): SBGN-ML from the empty base if made here, else read by
        // sbgnml_read; SBML read by sbml_read; g0: a site map's build GraphML
        drawOwn: function (t, g0) {
          if (!viaGraphml(t)) return null;
          var by = null, bgBox = null;
          return sbpy().then(function () { return g0 ? null : sbReader(t); }).then(function () {   // its images read first, as a CellDesigner map's (celldesigner.js cdPicsFor)
            var L = isSb(t) ? sbImages(t) : [], P = shared.pics;
            if (!L.length || !P) return null;
            return P.read(L.map(function (q) { return q.href; })).then(function () { by = {}; L.forEach(function (q) { by[q.id] = P.url(q.href); if (q.box) bgBox = q.box; }); });
          }).then(function () {
            if (!g0) t = sbLaid(t);
            var img = by ? function (id) { return by[id] || null; } : undefined;
            if (img && bgBox) img.background = bgBox;   // the map's background image (yrender images)
            return window.yrender.stamp(window.yrender.render(turnBack(sbGraphml(t, g0 || sbOwn(t))), { classes: true, groups: true, sbgn: true, images: img }).svg);
          }).catch(function (e) { throw new Error(sbWhy(e)); });
        },
        renderer: function () { return window.yrender || null; },   // the renderer its drawings are made by, once loaded
        asGraphml: function (t) { return shared.sb ? sbGraphml(sbLaid(t), shared.sb.g0) : t; },   // the site's file as the editor's GraphML, from the open map's base (a model with no layout with its first layout, as it was opened)
        // the read-ahead: its edited copy (maps/sbgn-ml/...), the converter's GraphML it is edited from, drawn as SBGN; on
        // leaving, the text kept with its GraphML, so it is reopened on the very GraphML it was left with (keeper)
        ahead: { load: sbpy, path: function (m) { return m.editPath; }, base: sbBase, graphml: sbGraphml, graphmlOff: sbGraphmlOff, sbgn: true,
          slow: function (m) { return !!m.layoutOnly || !!offNo || typeof Worker === 'undefined'; },   // read ahead only after 2 s still (core.js aheadSoon): an SBML map (its reading made on the page), or no worker
          open: function (t, g0) { var p = opening(t, g0, true); p.catch(function (e) { failed("sbgn.js open", e); }); openMemo = { t: t, g0: g0, p: p }; },   // the opening made in an idle moment (core.js drawAhead), its longest steps in the worker
          keeper: function () { var g0 = shared.sb && shared.sb.g0; return function (t, g) { openMemo = null; sbRemember(t, g, g0); return null; }; } },   // an opening made ahead before the leaving is let go: reopened on the GraphML left with
        kind: function (n) { var c = sbClasses()[n.id]; return c ? c.replace(/ multimer$/, '') : null; },   // a glyph's class, a multimer with its plain kind
        lineKind: function (e) { return sbArcClasses()[e.id] || null; },   // an arc's class
        nameable: function (id) { var t = src(); return !!sbJs && edOf(t).nameable(t, id); },   // a glyph whose class takes a name
        join: sbJoin(),
        // Make a circle's circles, kept in the file's drawing extension (circles.js; sbgn_edit circlesOf, setCircles): read
        // once per file text, written into the file the GraphML is written over, so an undo step carries them
        circles: { stamp: function () { return shared.sb ? shared.sb.base : null; }, read: function () {
          var b = shared.sb && shared.sb.base;
          if (!b || !sbJs || !sbJs.circlesOf) return [];
          if (!circMemo || circMemo[0] !== b) { try { circMemo = [b, JSON.stringify(sbJs.circlesOf(b))]; } catch (e) { circMemo = [b, '[]']; } }
          return JSON.parse(circMemo[1]);
        }, write: function (L) {
          if (!shared.sb || !sbJs || !sbJs.setCircles) return;
          var b = sbJs.setCircles(shared.sb.base, L.map(function (c) { var o = { id: c.id, x: c.x, y: c.y, r: c.r, m: c.m }; if (c.step > 0) o.step = c.step; return o; }));
          if (b !== shared.sb.base) { shared.sb.base = b; shared.sbLast = null; }
        } },
        // images in place of glyphs' outlines, kept in the file's render styles (sbgn_edit imagesOf, setImage; drawing.js images):
        // read once per file text, written into the file the GraphML is written over, so an undo step carries them
        images: { stamp: function () { return shared.sb ? shared.sb.base + '|' + (sbIconPics(shared.sb.base) ? shared.text : '') + '|' + sbBack(shared.text) : null; }, read: function () {
          var L = sbImagesNow(), gb = sbBack(shared.text);
          return gb ? L.map(function (q) { return q.box ? { id: q.id, href: q.href, box: gb.split(' ').map(Number) } : q; }) : L;   // the background's box as the editor's GraphML has it (moved with the map out of negative places)
        } },
        moved: sbFollow,   // after a move: a file the move turned followed
        parsing: function (how) { sbKind(how); },   // before the GraphML is read: a change that turned the file followed
        g0: function () { return shared.sb ? shared.sb.g0 : null; } };   // the GraphML the map was opened on (a site map's: the build's)
    }
    // The map's background box in the editor's GraphML (sbgn_edit backgroundIn: the graph's property Background), as x y w h, empty for none
    function sbBack(g) {
      if (!g || g.indexOf('"Background"') < 0) return '';
      var memo = sbBack.memo; if (memo && memo[0] === g) return memo[1];
      var k = g.match(/<key\s(?=[^>]*attr\.name="Background")(?=[^>]*for="graph")[^>]*\sid="([^"]+)"/), m = k && g.match(new RegExp('<data\\s[^>]*key="' + k[1].replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '"[^>]*>([^<]*)</data>'));
      var v = m ? m[1].trim().split(/\s+/).join(' ') : '';
      sbBack.memo = [g, /^\S+ \S+ \S+ \S+$/.test(v) ? v : ''];
      return sbBack.memo[1];
    }
    // whether a file's images name a state variable or unit: their keys count icons by place, so they are read from the
    // file as written now (a delete or an add of an icon commits only the GraphML until the next write)
    function sbIconPics(b) {
      var m = sbIconPics.memo; if (m && m[0] === b) return m[1];
      sbIconPics.memo = [b, !!b && isSb(b) && sbImages(b).some(function (q) { return q.unit; })];
      return sbIconPics.memo[1];
    }
    // the images as the map stands now: the file the GraphML is written over, or, with icon images, the file written from
    // the GraphML now; the same list while neither changes
    function sbImagesNow() {
      var b = shared.sb && shared.sb.base;
      if (!b || !isSb(b)) return [];
      var g = sbIconPics(b) ? shared.text : null, m = sbImagesNow.memo;
      if (m && m[0] === b && m[1] === g) return m[2];
      var t = b; if (g !== null) { try { t = srcEd(); } catch (e) { t = b; } }
      sbImagesNow.memo = [b, g, sbImages(t)];
      return sbImagesNow.memo[2];
    }
    // A reader's own file this part edits (Add map from file, a folder, GitHub's maps/): its format's name and the ending
    // the site keeps it under (SBML as .sbml: the build reads maps/*.xml as CellDesigner), or null for another format
    function sbImages(t) { try { return sbJs && sbJs.imagesOf ? sbJs.imagesOf(t) : []; } catch (e) { return []; } }   // [{ id, href }] of an SBGN-ML text, none when it cannot be read
    function sbOwnKind(t) { return isSb(t) ? { label: 'SBGN-ML', ext: '.sbgn' } : isSbml(t) ? { label: 'SBML', ext: '.sbml' } : null; }
    // its entry's fields (own.js mineEntry, privEntry): edited from the GraphML sbOwn makes of its text, saved to path;
    // an SBML model for its layout alone
    function sbOwnEntry(e, text, path) {
      e.editBase = emptyBase(); e.ownText = text; e.editPath = path;
      if (isSbml(text())) { e.layoutOnly = true; if (!/<([\w.-]+:)?listOfLayouts[\s>\/]/.test(text())) e.drawnHere = true; }   // drawnHere: no layout in the file, the first one drawn here (sbLaid; About says so); the test as sbml_first.has
      return e;
    }
    // what sbgn_edit is given on an SBGN-ML map: its new state variables and units made at the box the file will hold
    // (opt.file), where a GraphML map's take the map's shared size
    function sbO() { return onSbgnml() ? { file: true } : undefined; }
    export { sbImages, sbImagesNow, sbNow, sbUpAuto, GEO, NEW_ID, emptyBase, isSb, madeHere, sbKind, sbMap, sbFormat, sbClasses, sbArcClasses, sbOwnKind, sbOwnEntry, sbO };
