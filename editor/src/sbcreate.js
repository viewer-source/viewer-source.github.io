import { shared, V } from './state.js';
import { at, boxOf, commit, edgeAt, edges2, f1, hit, holds, ownCursors, fmt, grown, map, nodes2, on, paint, parse, realizerOf, refit, render, roomy, setBoxes, setText, srcEd, warn } from './core.js';
import { sbJs } from './engines.js';
import { isSb, sbArcClasses, sbClasses, sbImages, sbImagesNow, sbKind, sbNow, sbO } from './sbgn.js';
import { isScheme, sbFill, afUnitAt, countOff, multiOk, picChoose, picDims, picFitBox, svIcons, textsOf, tool, annItem, colsPick, confettiLine, confettiOne, confettiPick, confettiSquares, DEF_KEY, defOf, defsKept, EXTRA, field, freeId, hasMulti, hex, HUB_KINDS, idOwn, isMade, keepLook, keepMapChoice, keepSel, lookKey, mapCols, nameOf, origAll, palDrop, palId, propNode, propNodes, props, stdLetters, stdScale, styleRow, SV, svAddTo, svClash, svHold, svIconsOn, svIdx, svList, svOnly, svPt, svAt, svQ, svR, svSettle, svTwin, svVar, tagTurnT, termScaled, termsFix, UI, packRound } from './create.js';
import { liveOff, sizeOff } from './live.js';

// a failure handled here noted where tests read it (self.__failures; release/empty-handlers.js)
function failed(where, e) { var l = self.__failures || (self.__failures = []); if (l.length < 500) l.push({ where: where, at: Date.now(), what: String(e && e.message ? (e.name || 'Error') + ': ' + e.message : e).slice(0, 300) }); }
    // ---------- the SBGN-ML palette's own part (editor/src/sbcreate.js) ----------
    // What the palette (create.js) asks of an SBGN-ML map, as it asks a CellDesigner map's of cdcreate.js: whether the
    // SBGN-ML palette is on, what the map is (PD, AF, hybrid, empty) and what its file starts as; Properties of an
    // SBGN-ML glyph or line (PF_SB, beside cdcreate.js's PF_CD), with the process and gate buttons. create.js holds the
    // palette's gestures and rows for every format with a palette; the answers that read an SBGN-ML file live here.

    var TAGS, sbRxSeen, sbCountMemo, antMemo, cardMemo, PF_SB;
    function __run1() {   // run at start, in order (__start)
    TAGS = /^(tag|terminal)$/;   // a tag's rows: Label, Font size, Width, Height, Fill colour, Border colour, Border width, Orientation (a terminal's shown, set by its side)
    sbRxSeen = [null, null];
    sbCountMemo = [null, {}];   // [text, every line's cardinality by id]: read once per text (Properties runs with every paint)
    antMemo = [null, {}];   // a process's or gate's antennas, read once per text (sbAnts)
    iconMemo = [null, null, null];   // an icon's look (sbIconOf)
    cardMemo = [null, null];   // [text, the cardinalities' boxes by line id] (cardAll)
    // Properties of an SBGN-ML glyph or line, as PF_CD is a CellDesigner map's (create.js propFmt)
    PF_SB = { sizable: sbSizable, size: sbSetSize, node: sbNode, set: sbSet, def: sbDef, ends: sbEnds, hub: function (i) { return !!hubGroup(i); },
      rx: { of: sbRxOf, set: function (pid, on) { return sbReversible(pid, on, true); }, withNode: true, all: sbRxAll, setAll: function (pids, on) { return sbReversibleAll(pids, on, true); } },
      refs: { of: sbRefsOf, set: sbRefsSet },   // a process's references (Properties, References)
      rxIds: { of: sbRxIdsOf, set: sbRxIdsSet },   // a process's identifiers (Properties, Identifiers of a process: its Rhea reaction)
      ids: { of: sbIdsOf, set: sbIdsSet, items: sbAnnItems, procs: sbAnnProcs, writeAll: sbAnnWrite, twins: true },   // twins: Find offers the other glyphs of the same name (a CellDesigner species is one for all its boxes)   // an entity's or a compartment's identifiers (Properties, Identifiers)
      line: { colour: sbLineColour, set: sbLineSet, width: function (k) { return sbJs.widthOf(sbEdgeEl(k)); }, setWidth: sbLineWidth, ports: true,   // a line's colour, width and its ports' rows (edgeShow, edgeSet)
        count: sbCount, setCount: function (k, v) { return sbLineTo(k, sbJs.recount(shared.text, edges2[k].id, v)); },   // a consumption's or production's cardinality
        many: sbLinesSet },   // several lines' colour, width or cardinality (linesSet)
      widths: sbWidths,   // glyphs' borders and lines' widths together (create.js bothSet)
      off: sbOff, nameFixed: procName,
      icon: { of: sbIconOf, set: sbIconSet, pic: { of: sbIconPicLook, set: sbIconPicSet } },   // a state variable's or unit of information's own rows (create.js iconShow, iconSet), its Image row
      pic: { ids: sbPicIds, set: sbPicSet },   // the Image row's buttons (cdcreate.js, create.js picChoose)
      clip: { fmt: 'sbgn', name: 'SBGN-ML', out: sbClipOut, put: sbClipIn, why: sbClipWhy },   // copy and paste (create.js, notes/copy-paste.md)
      look: function (i) {
        var r = realizerOf(nodes2[i].el), o = sbJs.lookOf(r), wf = field('way');
        if (wf) { wf.disabled = nodes2[i].sub != null; wf.title = wf.disabled ? 'Set by the side of the submap the terminal sits on' : ''; }
        var an = hubGroup(i) ? sbAnts()[nodes2[i].id] : null;   // read only for a process or gate (every antenna in one reading of the text)
        return { pic: sbPicLook(i), label: nameOf(i), font: o.font, fill: o.fill ? o.fill.slice(0, 7).toLowerCase() : '', line: (o.line || '#000000').slice(0, 7).toLowerCase(), width: o.width, multimer: o.multimer, mcount: sbMultiCount(i, o.multimer), tcol: (o.text || '#000000').slice(0, 7).toLowerCase(), bold: !!o.bold, way: (sbJs.wayOfR && sbJs.wayOfR(r)) || 'right', shape: sbJs.ovalOfR && sbJs.ovalOfR(r) ? 'Oval' : 'Rectangle', ant: an == null ? '' : an };
      } };
    }
    // the SBGN-ML palette on: an SBGN-ML map in Full editing (a CellDesigner map's: cdPal, cdcreate.js)
    function palOn() { return on && V.current === map && !!shared.sb && !!sbJs && V.level === 'full'; }
    function sbOn() { return on && V.current === map && !!shared.sb && !!sbJs; }   // an SBGN-ML map edited, at either level (Layout only too: a compartment's name place)
    // what the map is, read from its file as it is now: sbgn_edit.mapKind, the one
    // master write() also decides by (empty, pd, hybrid, af), the file turned to it as it changes; read once per change of
    // the editor's GraphML (sbKind, sbgn.js), never for a paint
    function palKind() { return sbKind(); }
    // the map itself Activity Flow (palKind), whichever palette is chosen: what a glyph's right-click menu offers and whether
    // its state variables are picked follow the map, never the tab (else the AF tab would take them from a PD map)
    function afKind() { return !!shared.sb && palKind() === 'af'; }
    // the activities of a hybrid SBGN-ML map (PD with activities), whose units of information are kept as on an AF map
    // (create.js svAt); null on any other map
    function hybridActs() { return shared.sb && palKind() === 'hybrid' ? sbJs.activities(shared.text) : null; }
    // a state variable or unit of information deleted from an SBGN-ML glyph (create.js svDelete; a CellDesigner map's goes
    // through F.sv): its copies' twins too, one undo step
    function svDeleteSb(i) {
      if (shared.svSel.af) {   // an Activity Flow activity's unit (create.js afEntry): taken off, its text with it, as Remove unit of information
        var aid = shared.svSel.id, tx = sbJs.iconPropsOf(shared.text, aid, 0, UI, sbO()), t0 = tx && !tx.bare ? sbJs.unitDelete(shared.text, aid, 0, sbO()) : shared.text;
        if (!commit(sbJs.activity(t0, aid, ''), { name: 'activity unit', sel: [aid], quiet: true, then: function () { shared.svSel = null; } })) { shared.svSel = null; render(); paint(); }
        return true;
      }
      var q = svList(i)[shared.svSel.j];
      var share = q[3] === SV ? svShareMove(i, q, svR(i, q), null) : null;   // the copies too
      var sid = shared.svSel.id;
      if (!commit((q[3] === UI ? sbJs.unitDelete : sbJs.stateDelete)(shared.text, sid, q[4], { sbgn: shared.sb.base }), { name: 'state variable deleted', ids: [sid], then: function () { shared.svSel = null; if (share) share(); } })) { shared.svSel = null; render(); paint(); }
      return true;
    }
    // a state variable's or unit of information's own look (sbgn_edit iconPropsOf, iconProps), q its svList entry
    // ([text, centre, size, kind, index among its kind]): an Activity Flow activity's unit with no text selected in the SBGN
    // AF view (q[5], create.js afEntry) has its own: with no text, the activity's (sbgn_edit actUnitOf, actUnitProps: bare),
    // with text, its icon's, as a Process Description unit's; none outside that view on an activity's unit (an AF map, a
    // hybrid map's activity); read once per icon and text, as Properties runs with every paint
    var iconMemo;   // [text, icon key, its look], set in __run1
    function sbIconOf(i, q) {
      var id = nodes2[i].id, key = id + '\u0000' + q[3] + '\u0000' + q[4] + (q[5] ? '\u0000af' : '');
      if (q[5]) {
        if (iconMemo[0] !== shared.text || iconMemo[1] !== key) { var L = sbJs.iconPropsOf(shared.text, id, 0, UI, sbO()); iconMemo = [shared.text, key, L || null]; }
        return iconMemo[2];
      }
      if (shared.afSbgn || afKind() || sbClasses()[id] === 'biological activity') return null;
      if (iconMemo[0] !== shared.text || iconMemo[1] !== key) iconMemo = [shared.text, key, sbJs.iconPropsOf(shared.text, id, q[4], q[3], sbO())];
      return iconMemo[2];
    }
    function sbIconSet(i, q, o) {   // o: { w, h, fill, line, width, text, font }, any of them; null: Back to default (its size); one undo step, the icon kept selected
      var tw = q[5] ? [] : iconTwins(i, q), id = nodes2[i].id, t2 = sbJs.iconProps(shared.text, id, q[4], q[3], o, sbO(), tw), ids = [id];   // Back to default: the twins going back with it not counted for the map's size
      var o2 = o === null && tw.length ? sbJs.iconPropsOf(t2, id, q[4], q[3], sbO()) : o;   // the twins given the icon's new size
      tw.forEach(function (w) { var t3 = sbJs.iconProps(t2, w[0], w[1], q[3], o2 && o === null ? { w: o2.w, h: o2.h } : o, sbO()); if (t3 !== t2) { t2 = t3; ids.push(w[0]); } });
      if (t2 === shared.text) return false;
      return commit(t2, { name: o ? 'icon properties' : 'icon size', ids: ids, quiet: true });
    }
    // the same icon on node i's copies (svCopies), as [copy id, index among its kind]: a state variable's twin by svTwin
    // (its variable, else its place), a unit of information the copy's one unit with the same text (none when several
    // or none have it)
    function iconTwins(i, q) {
      var r = svR(i, q);
      return svCopies(nodes2[i].id).map(function (c) {
        if (q[3] === SV) return [c, svTwin(c, q[0], r)];
        var us = svList(svIdx(c)).filter(function (u) { return u[3] === UI && u[0] === q[0]; });
        return [c, us.length === 1 ? us[0][4] : -1];
      }).filter(function (w) { return w[1] >= 0; });
    }
    // an SBGN-ML file that is Activity Flow as it was opened (the palette's start when the map has no choice kept)
    function sbFileAf() { return !!shared.sb && sbJs.isAf(shared.sb.base); }
    function sbSizable(i) {   // a glyph made from the palette, a complex's member too (the complex grows round it), a compartment
      var n = nodes2[i];
      return !!n.comp || isMade(n);   // a compartment too (holderSize); a process or gate too, its antennas kept as long (sbgn_edit.resize)
    }
    function sbSetSize(pairs) {   // each node given its box, one undo step with the compartments round them grown to hold them
      var ids = [], was = {}, t2 = shared.text, tids = [];   // tids: the terminals of a submap resized, kept on its sides (termsFix)
      pairs.forEach(function (q) {
        var b0 = boxOf(q[0]), b1 = q[1];
        nodes2.forEach(function (n, k) {
          if (n.sub !== q[0]) return;
          t2 = sbJs.resize(t2, n.id, termScaled(boxOf(k), b0, b1));
          tids.push(n.id);
        });
      });
      try { pairs.forEach(function (q) { var id = nodes2[q[0]].id; ids.push(id); was[id] = boxOf(q[0]); t2 = sbJs.resize(t2, id, q[1]); }); }
      catch (err) { warn('Not resized (' + (err && err.message || err) + ').'); liveOff(); sizeOff(); paint(); return; }
      if (t2 === shared.text) { liveOff(); sizeOff(); paint(); return; }
      commit(t2, { name: 'resized', ids: ids, then: function () {
      nodes2.forEach(function (n) { if (n.sub != null && ids.indexOf(n.id) >= 0) tids.push(n.id); });   // a terminal resized itself: kept on its side
      if (tids.length) termsFix(nodes2.map(function (n, k) { return tids.indexOf(n.id) >= 0 ? k : -1; }).filter(function (k) { return k >= 0; }), true);
      shared.selN = []; nodes2.forEach(function (n, k) { if (ids.indexOf(n.id) >= 0) shared.selN.push(k); });
      var ks = shared.selN.slice();   // their holders grown round them as round a drag (grown)
      if (ks.length) setBoxes(grown(ks, boxOf, function (k) { return was[nodes2[k].id] || boxOf(k); }, function () { return false; }));
      refit(ids);
      shared.sizeRec = null;
      } });
    }
    function sbNode(i) {   // a glyph Properties restyles (sbgn_edit LOOKS: entities, complexes, compartments, processes, gates, tags and terminals; its class read from the file once per selection and change)
      return sbJs.LOOKS.test(sbClasses()[nodes2[i].id] || '') ? i : -1;
    }
    function sbOff(k, i) {
      var c = sbClasses()[nodes2[i].id] || '';
      if (k === 'way') return !TAGS.test(c);
      if (k === 'shape') return c !== 'compartment';   // a compartment's outline, Rectangle or Oval
      if (TAGS.test(c)) return !/^(label|font|tcol|bold|w|h|fill|line|width)$/.test(k);   // Font size as every named glyph (NAMED has tag and terminal)
      if (k === 'label' && procName(i)) return false;   // a process's name its file gives (Reactome's), shown, not typed (nameFixed)
      if (k === 'font' && sbJs.GLT.test(c)) return false;   // AND, OR and NOT: their letters' size (sbgn_edit writes it as the gate's own font-size)
      if (k === 'label' || k === 'font' || k === 'tcol' || k === 'bold') return !sbJs.NAMED.test(c);   // a name's size, colour and bold where there is a name
      if (k === 'multimer') return !multiOk(i);   // as the menu's Make multimer
      if (k === 'mcount') return !multiOk(i);   // the count beside it (N:n), for the same kinds
      if (k === 'ant') return !hubGroup(i) || sbAnts()[nodes2[i].id] == null;   // a process's or gate's antenna, once it has ports
      if (k === 'pic') return !sbPicAble(i);   // an image on an entity pool, a complex, a compartment, a phenotype, a submap
      if (EXTRA.indexOf(k) >= 0) return true;   // another format's own rows (propRows)
      if (k === 'def') return !/^(macromolecule|simple chemical)( multimer)?$|^biological activity$/.test(c) && !hubGroup(i);
      return false;
    }
    function kindOf(i) {
      var c = (sbClasses()[nodes2[i].id] || '').replace(/ multimer$/, '');
      if (c === 'biological activity') return lookKey(c, sbJs.activities(shared.text)[nodes2[i].id]);
      return c || (nodes2[i].shape.kind === 'SimpleChemical' ? 'simple chemical' : 'macromolecule');
    }
    function sbWidths(is, ks, w) {   // every glyph of is its border w (0.25 to 20), every line of ks w (0.25 to 6), one undo step; the selection kept
      var t2 = shared.text, bw = Math.min(Math.max(w, 0.25), 20), lw = Math.round(Math.min(Math.max(w, 0.25), 6) * 100) / 100;
      is.forEach(function (i) { t2 = sbJs.restyle(t2, nodes2[i].id, { width: bw }); });
      t2 = sbJs.rewidth(t2, ks.map(function (k) { return edges2[k].id; }), lw);
      if (t2 === shared.text) return false;
      var sn = shared.selN.map(function (i) { return nodes2[i].id; }), se = shared.selE.map(function (k) { return edges2[k].id; });
      return commit(t2, { name: 'line widths', ids: sn.concat(se), quiet: true, then: function () {
        shared.selN = []; nodes2.forEach(function (q, i) { if (sn.indexOf(q.id) >= 0) shared.selN.push(i); });
        shared.selE = []; edges2.forEach(function (q, k) { if (se.indexOf(q.id) >= 0) shared.selE.push(k); });
      } });
    }
    // a multimer's count (Properties' Count): its unit of information N:n (SBGN's cardinality, as yEd's maps keep it beside
    // mcount 2); a single glyph 1, a multimer without a count empty. Typed: 1 makes it single (its N:x units with it, as
    // Make macromolecule), 2 to 99 makes it a multimer whose first N:x unit says the count, added where it has none;
    // emptied, its N:x units go and it stays a multimer (SBGN's count is optional); one undo step for every node
    function sbMultiCount(i, multi) {
      if (!multi) return '1';
      var u = svList(i).filter(function (q) { return q[3] === UI; }).map(function (q) { return /^N:\s*(\d+)$/.exec(q[0]); }).filter(Boolean)[0];
      return u ? u[1] : '';
    }
    function sbMultiCountSet(v, is) {
      var n = String(v).trim() === '' ? 0 : parseFloat(v), t2 = shared.text, ids = is.map(function (i) { return nodes2[i].id; }), added = [];
      if (!isFinite(n)) return false;
      n = n && Math.min(Math.max(Math.round(n), 1), 99);
      is.forEach(function (i, x) {
        var id = ids[x], multi = sbJs.lookOf(realizerOf(nodes2[i].el)).multimer;
        if (n === 1) { if (multi) { t2 = sbJs.multimer(t2, id, false, sbO()); t2 = countOff(t2, i); } return; }
        if (!n) { if (multi) t2 = countOff(t2, i); return; }
        if (!multi) t2 = sbJs.multimer(t2, id, true, sbO());
        var js = svList(i).filter(function (q) { return q[3] === UI; }).map(function (q, j) { return /^N:\s*\d*$/.test(q[0]) ? j : -1; }).filter(function (j) { return j >= 0; });
        if (js.length) t2 = sbJs.unitValue(t2, id, js[0], 'N:' + n, sbO());
        else { t2 = sbJs.unit(t2, id, 'N:' + n, sbO()); added.push(id); }
      });
      if (t2 === shared.text) return false;
      var was = added.map(function (id) { return [id, boxOf(nodes2.findIndex(function (q) { return q.id === id; }))]; });
      var done = commit(t2, { name: 'multimer count', ids: ids, quiet: true, reparse: true, then: function () { if (!shared.afSbgn) was.forEach(function (w) { if (svSettle(w[0], null)) svHold(w[0], w[1]); }); } });
      if (done) packRound(ids);   // a member's complex packed round it, in the same step
      return done;
    }
    function sbSet(k, v, is) {   // every node of is given the value, one undo step; true when the text changed
      var ids = is.map(function (i) { return nodes2[i].id; }), t2 = shared.text;
      if (k === 'ant') {   // 1 to 200: the nearest, silently; the processes and gates of them, in one reading (sbgn_edit.fit)
        var L = parseFloat(v);
        return isFinite(L) && fitHubs(is.filter(function (i) { return hubGroup(i); }).map(function (i) { return { id: nodes2[i].id, ant: Math.min(Math.max(L, 1), 200) }; }));
      }
      if (k === 'mcount') return sbMultiCountSet(v, is);
      ids.forEach(function (id) {
        if (k === 'label') t2 = sbJs.label(t2, id, v.replace(/[\r\n]+/g, ' '));
        else if (k === 'multimer') { t2 = sbJs.multimer(t2, id, v); if (!v) t2 = countOff(t2, is[ids.indexOf(id)]); }   // made single: its count (N:x) goes, as Make macromolecule; ticked: the count typed by Add unit of information
        else if (k === 'bold') t2 = sbJs.restyle(t2, id, { bold: !!v });   // the name's weight (Newt's Font Properties, Weight: Bold)
        else if (k === 'tcol') { var tc = hex(v); if (tc !== null) t2 = sbJs.restyle(t2, id, { text: tc && tc !== '#000000' ? tc : null }); }   // the name's colour, empty or black: black (the default)
        else if (k === 'width') { var x = parseFloat(v); if (isFinite(x)) t2 = sbJs.restyle(t2, id, { width: Math.min(Math.max(x, 0.25), 20) }); }   // outside 0.25 to 20: the nearest, silently
        else if (k === 'font') { var z = parseFloat(v); if (isFinite(z)) t2 = sbJs.restyle(t2, id, { font: Math.min(Math.max(Math.round(z * 2) / 2, 1), 200) }); }   // in halves, 1 to 200: the nearest, silently
        else if (k === 'shape') t2 = sbJs.shape(t2, id, v === 'Oval');   // Rectangle or Oval (a compartment's; sbgn_edit writes it into the file)
        else if (k === 'way') { var ti = is.filter(function (i) { return nodes2[i].id === id; })[0]; if (ti != null && nodes2[ti].sub == null) t2 = tagTurnT(t2, ti, v); }   // a free tag turned, spinning (a terminal's follows its side)
        else {
          var c = hex(v), o = {};
          if (c !== null && !(c === '' && k === 'line')) { o[k] = c === '#000000' && k === 'line' ? null : c || null; t2 = sbJs.restyle(t2, id, o); }
        }
      });
      if (t2 === shared.text) return false;
      if (commit(t2, { name: 'properties', sel: ids, quiet: true }) && k === 'multimer') packRound(ids);   // a member made a multimer or single: its complex packed round it
      return true;
    }
    function sbEnds(id, o, box) { var t2 = sbJs.scaleEnds(shared.text, id, o, box); if (t2 !== shared.text) { setText(t2); parse(); } }   // a complex's line ends after its box was set (dragEnd, core.js)
    // a process made reversible or irreversible (sbgn_edit.reversible), from its right-click menu or Properties' Reversible
    // tick box: one undo step; the turned lines selected (the menu) or the process kept selected (Properties); false when
    // nothing changed
    function sbReversible(pid, on, keepNode) {
      var rv = sbJs.reversibility(shared.text, pid, { sbgn: srcEd() }), n = rv ? (on ? rv.can : rv.rev) : 0, ids = [];
      if (!n) return false;
      for (var j = 0; j < n; j++) ids.push(freeId('arc_', ids));
      var t2 = sbJs.reversible(shared.text, pid, on, ids, { sbgn: srcEd() });
      return commit(t2, { name: 'reversible', ids: [pid], sel: keepNode ? [pid] : [], selE: keepNode ? [] : ids, quiet: true });
    }
    // several processes made reversible or irreversible in one undo step (Properties' Reversible on a selection of
    // processes, a process's right-click within it): those already so left as they are; keepNode: the processes selected
    // again, else the turned lines
    function sbReversibleAll(pids, on, keepNode) {
      var t = shared.text, ids = [], opt = { sbgn: srcEd() }, done = [];
      pids.forEach(function (pid) {
        var rv = sbJs.reversibility(t, pid, opt), n = rv ? (on ? rv.can : rv.rev) : 0, mine = [];
        if (!n) return;
        for (var j = 0; j < n; j++) { var q = freeId('arc_', ids); ids.push(q); mine.push(q); }
        var t2 = sbJs.reversible(t, pid, on, mine, opt);
        if (t2 !== t) { t = t2; done.push(pid); }
      });
      if (!done.length) return false;
      return commit(t, { name: 'reversible', ids: done, sel: keepNode ? pids : [], selE: keepNode ? [] : ids, quiet: true });
    }
    // the processes selected together, nothing else, each one that may be reversible: [{ rid, on }], else null (one
    // process alone is sbRxOf's); read once per selection and text, as Properties runs with every paint
    var sbRxAllSeen;
    function __run6b() {   // run at start, in order (__start)
    sbRxAllSeen = [null, null];
    }
    function sbRxAll() {
      if (shared.selN.length < 2 || shared.selE.length || shared.selP.length || shared.svSel) return null;
      var ids = shared.selN.map(function (i) { return nodes2[i] && nodes2[i].id; }), key = ids.join(',') + '\u0000' + shared.text;
      if (sbRxAllSeen[0] === key) return sbRxAllSeen[1];
      var cls = sbClasses(), out = [], opt = { sbgn: srcEd() };
      var ok = ids.every(function (id) {
        if (!id || sbJs.PROCESSES.indexOf(cls[id] || '') < 0) return false;
        var rv = null; try { rv = sbJs.reversibility(shared.text, id, opt); } catch (e) { rv = null; }
        if (!rv || !(rv.can || rv.rev)) return false;
        out.push({ rid: id, on: rv.rev > 0 }); return true;
      });
      sbRxAllSeen = [key, ok ? out : null];
      return sbRxAllSeen[1];
    }
    function sbRxOf() {
      if (shared.selN.length !== 1 || shared.selE.length || shared.selP.length || shared.svSel) return null;
      var id = nodes2[shared.selN[0]] && nodes2[shared.selN[0]].id;
      if (!id || sbJs.PROCESSES.indexOf(sbClasses()[id] || '') < 0) return null;
      var key = id + '\u0000' + shared.text;
      if (sbRxSeen[0] !== key) { var rv = null; try { rv = sbJs.reversibility(shared.text, id, { sbgn: srcEd() }); } catch (e) { rv = null; } sbRxSeen = [key, rv && (rv.can || rv.rev) ? { rid: id, on: rv.rev > 0 } : null]; }
      return sbRxSeen[1];
    }
    // a process's references (Properties, References; notes/annotation-editing.md): the process selected, or the one a
    // line selected alone goes to or from (a modifier's, a consumption's, a production's); the GraphML's property References
    // (sbgn_edit.refsOf), those the file holds under bqmodel shown as the file's, never removed (refsAbout)
    var sbRefsMemo;
    function __run6() {   // run at start, in order (__start)
    sbRefsMemo = [null, null, null, null, null];
    }   // [process, GraphML, file, its keys, those under bqmodel]: read once per text (Properties runs with every paint)
    function sbIsProc(i) { return i != null && !!nodes2[i] && sbJs.PROCESSES.indexOf(sbClasses()[nodes2[i].id] || '') >= 0; }
    function sbRefsOf() {
      if (!sbJs || !sbJs.refsOf || shared.selP.length || shared.svSel) return null;
      var pid = null, line = false;
      if (shared.selN.length === 1 && !shared.selE.length && sbIsProc(shared.selN[0])) pid = nodes2[shared.selN[0]].id;
      else if (shared.selE.length === 1 && !shared.selN.length && edges2[shared.selE[0]]) {
        var e = edges2[shared.selE[0]], n = sbIsProc(e.t) ? e.t : sbIsProc(e.s) ? e.s : null;
        if (n != null) { pid = nodes2[n].id; line = true; }
      }
      if (!pid) return null;
      var base = shared.sb && shared.sb.base;
      if (sbRefsMemo[0] !== pid || sbRefsMemo[1] !== shared.text || sbRefsMemo[2] !== base) {
        var keys = [], about = [];
        var sameBase = sbRefsMemo[0] === pid && sbRefsMemo[2] === base;   // those under bqmodel depend on the file alone
        try { keys = sbJs.refsOf(shared.text, pid).split(' ').filter(Boolean); about = sameBase ? sbRefsMemo[4] : base ? sbJs.refsAbout(base, pid) : []; } catch (e) { keys = null; }
        sbRefsMemo = [pid, shared.text, base, keys, about];
      }
      if (!sbRefsMemo[3]) return null;
      var ab = sbRefsMemo[4];
      return { id: pid, title: line ? 'References of its process' : 'References', items: sbRefsMemo[3].map(function (k) {
        var c = k.indexOf(':'), db = k.slice(0, c);
        return { key: k, db: db, val: k.slice(c + 1), q: ab.indexOf(k) >= 0 ? 'bqmodel:isDescribedBy' : 'bqbiol:isDescribedBy', own: ab.indexOf(k) < 0 && /^(pubmed|doi)$/.test(db), about: ab.indexOf(k) >= 0 };
      }) };
    }
    // a process's identifiers (Properties, Identifiers of a process): the links under bqbiol:is of its glyph (its Rhea
    // reaction), as an entity's (sbgn_edit idsOf, setIds)
    function sbRxIdsOf() {
      var R = sbRefsOf();
      if (!R || !sbJs.idsOf) return null;
      var L; try { L = sbJs.idsOf(shared.text, shared.sb.base, R.id); } catch (e) { return null; }
      return { id: R.id, items: L.filter(function (x) { return x.q === 'bqbiol:is'; }).map(function (x) { var c = x.key ? x.key.indexOf(':') : -1; return { key: x.key || x.link, db: c > 0 ? x.key.slice(0, c) : '', val: c > 0 ? x.key.slice(c + 1) : x.link, own: idOwn(x.q, x.key) }; }) , signal: sbRxSignal(R.id) };
    }
    // a macromolecule, nucleic acid feature or complex consumed or produced: a signalling step, which no Rhea reaction of
    // the name tables can match (process.js matches chemicals), so Properties offers it no Rhea identifier
    function sbRxSignal(pid) {
      var cls = sbClasses(), arc = sbArcClasses(), MACRO = /^(macromolecule|nucleic acid feature|complex)( multimer)?$/, p = -1;
      nodes2.some(function (n, i) { if (n.id === pid) { p = i; return true; } return false; });
      if (p < 0) return false;
      return edges2.some(function (e) {
        var c = e && arc[e.id];
        return (c === 'consumption' && e.t === p && nodes2[e.s] && MACRO.test(cls[nodes2[e.s].id] || '')) || (c === 'production' && e.s === p && nodes2[e.t] && MACRO.test(cls[nodes2[e.t].id] || ''));
      });
    }
    function sbRxIdsSet(pid, add, del) {
      var L = sbJs.idsOf(shared.text, shared.sb.base, pid), mine = L.filter(function (x) { return x.q === 'bqbiol:is' && idOwn(x.q, x.key); }).map(function (x) { return x.key; });
      var keys = mine.filter(function (k) { return del.indexOf(k) < 0; }), t2;
      add.forEach(function (k) { if (keys.indexOf(k) < 0) keys.push(k); });
      t2 = sbJs.setIds(shared.text, pid, keys);
      if (t2 === shared.text) return false;
      return commit(t2, { name: 'identifiers changed', ids: [pid], sel: shared.selN.map(function (i) { return nodes2[i].id; }), selE: shared.selE.map(function (k) { return edges2[k].id; }) });
    }
    function sbRefsSet(pid, add, del) {
      var now = sbJs.refsOf(shared.text, pid).split(' ').filter(function (k) { return k && del.indexOf(k) < 0; });
      var t2 = sbJs.setRefs(shared.text, pid, now.concat(add.filter(function (k) { return now.indexOf(k) < 0; })).join(' '));
      return commit(t2, { name: 'references changed', ids: [pid], sel: shared.selN.map(function (i) { return nodes2[i].id; }), selE: shared.selE.map(function (k) { return edges2[k].id; }) });
    }
    // an entity's or a compartment's identifiers (Properties, Identifiers): the glyph selected alone on an SBGN-ML map, its
    // kind by its class (create.js ID_DBS); sbgn_edit.idsOf reads them from the file, or from the GraphML's Identity once
    // changed here
    var sbIdsMemo, SB_ID_KIND;
    // an Activity Flow activity read as the entity it is the activity of: its unit's kind (none: a protein's, as Change
    // identity names it); a complex's or an unspecified entity's activity, a perturbation, none
    var SB_ACT_KIND;
    function sbIdKind(id, c) {
      if (c !== 'biological activity') return SB_ID_KIND[c || ''];
      var u = sbJs.activities ? sbJs.activities(shared.text)[id] : null;
      return SB_ACT_KIND[u == null ? '' : u];
    }
    var sbNm, sbXY, sbIconsMemo;
    // an SBGN-ML compartment's name dragged by itself (its drawn text pressed, the compartment selected first; also in
    // Layout only: the drawing alone), as a CellDesigner compartment's (cdcreate.js cdNameDown): it follows the pointer
    // from one of its nine places to the next (sbgn_edit.nameSpots), the nearest to where the name would be, and is
    // written there on release (sbgn_edit.nameAt, one undo step); a press with no move leaves the compartment selected.
    // A compartment's edge, a bend point, a line or a glyph over the name: theirs
    function sbNameUnder(cx, cy, P) {   // the innermost compartment whose drawn name is at the pointer (cx, cy on screen, P on the map), else -1
      var k = -1, area = Infinity, pad = 3, res = null;
      if (sbIconsMemo[0] !== shared.text) sbIconsMemo = [shared.text, null];   // the map's icons read once per text (the sign asks on every move)
      nodes2.forEach(function (n, i) {
        var b = boxOf(i);
        if (!n.comp || b[2] * b[3] >= area || P[0] < b[0] || P[1] < b[1] || P[0] > b[0] + b[2] || P[1] > b[1] + b[3]) return;
        if (textsOf(i, null, res = res || sbIconsMemo[1] || (sbIconsMemo[1] = svIcons())).some(function (el) { var r = el.getBoundingClientRect(); return cx >= r.left - pad && cx <= r.right + pad && cy >= r.top - pad && cy <= r.bottom + pad; })) { k = i; area = b[2] * b[3]; }
      });
      return k;
    }
    function sbNameCursor(P) {   // the move sign over the name of a selected compartment (core.js ownCursors), where a press would drag it (sbNameDown's own refusals)
      if (!sbOn() || tool || sbNm || !sbXY || sbXY[2] || !shared.selN.some(function (i) { return nodes2[i] && nodes2[i].comp; })) return null;
      var h = hit(P);
      if (edgeAt(P) || (h && (h.p != null || h.e != null || (h.n != null && !nodes2[h.n].comp)))) return null;
      var k = sbNameUnder(sbXY[0], sbXY[1], P);
      return k >= 0 && shared.selN.indexOf(k) >= 0 ? 'move' : null;
    }
    function sbNameDown(e, P, h) {
      if (!sbOn() || tool || e.shiftKey || e.pointerType !== 'mouse' || edgeAt(P) || (h && (h.p != null || h.e != null || (h.n != null && !nodes2[h.n].comp)))) return false;
      var k = sbNameUnder(e.clientX, e.clientY, P);
      if (k < 0 || shared.selN.indexOf(k) < 0) return false;   // the compartment selected first: a drag on the name of one not selected moves the map
      var sp = null;
      try { sp = sbJs.nameSpots(shared.text, nodes2[k].id); } catch (err) { sp = null; }
      if (!sp) return false;
      e.stopImmediatePropagation(); e.preventDefault();
      V.view.setPointerCapture(e.pointerId); V.view.focus({ preventScroll: true });
      sbNm = { k: k, id: nodes2[k].id, sp: sp, P: P, x: e.clientX, y: e.clientY, p: null, parts: null, pid: e.pointerId };
      return true;
    }
    function sbNameUp(cancel) {
      var d = sbNm; sbNm = null;
      if (!d) return;
      (d.parts || []).forEach(function (el) { el.removeAttribute('transform'); });
      if (cancel || !d.p) return;
      var t2 = sbJs.nameAt(shared.text, d.id, d.p);
      if (t2 !== shared.text) commit(t2, { name: 'compartment', sel: [d.id], quiet: true });
    }
    function __run8() {   // run at start, in order (__start)
    sbNm = null; sbXY = null; sbIconsMemo = [null, null];   // the name's drag; the pointer on screen and Shift, for its sign; [text, svIcons()]
    ownCursors.push(sbNameCursor);
    window.addEventListener('pointermove', function (e) {   // the name's drag (sbNameDown)
      sbXY = [e.clientX, e.clientY, e.shiftKey];
      var d = sbNm;
      if (!d || e.pointerId !== d.pid) return;
      if (!e.buttons) { sbNameUp(); return; }   // released outside the window
      if (!d.p && Math.hypot(e.clientX - d.x, e.clientY - d.y) < 4) return;
      var Q = at(e), want = [d.sp.at[0] + Q[0] - d.P[0], d.sp.at[1] + Q[1] - d.P[1]], best = null, bd = Infinity;
      Object.keys(d.sp.spots).forEach(function (q) { var c = d.sp.spots[q], dd = Math.hypot(c[0] - want[0], c[1] - want[1]); if (dd < bd) { bd = dd; best = q; } });
      if (!d.parts) d.parts = textsOf(d.k, null);   // the name's own text, moved as it is
      d.p = best;
      var dx = d.sp.spots[best][0] - d.sp.at[0], dy = d.sp.spots[best][1] - d.sp.at[1];
      d.parts.forEach(function (el) { if (dx || dy) el.setAttribute('transform', 'translate(' + f1(dx) + ' ' + f1(dy) + ')'); else el.removeAttribute('transform'); });
    }, true);
    window.addEventListener('pointerup', function (e) { if (sbNm && e.pointerId === sbNm.pid) sbNameUp(); }, true);
    window.addEventListener('pointercancel', function (e) { if (sbNm && e.pointerId === sbNm.pid) sbNameUp(true); }, true);
    }
    function __run7() {   // run at start, in order (__start)
    sbIdsMemo = [null, null, null, null];
    SB_ACT_KIND = { '': 'protein', 'macromolecule': 'protein', 'nucleic acid feature': 'gene', 'simple chemical': 'molecule' };
    SB_ID_KIND = { 'macromolecule': 'protein', 'macromolecule multimer': 'protein', 'nucleic acid feature': 'gene', 'nucleic acid feature multimer': 'gene', 'simple chemical': 'molecule', 'simple chemical multimer': 'molecule', 'phenotype': 'phenotype', 'compartment': 'compartment' };
    }
    function sbIdsOf() {
      var base = shared.sb && shared.sb.base;
      if (!sbJs || !sbJs.idsOf || !base || !/<([\w.-]+:)?sbgn[\s>]/.test(base.slice(0, 3000)) || shared.selP.length || shared.svSel || shared.selE.length || shared.selN.length !== 1 || !nodes2[shared.selN[0]]) return null;
      var id = nodes2[shared.selN[0]].id, kind = sbIdKind(id, sbClasses()[id]);
      if (!kind) return null;
      if (sbIdsMemo[0] !== id || sbIdsMemo[1] !== shared.text || sbIdsMemo[2] !== base) { var L; try { L = sbJs.idsOf(shared.text, base, id); } catch (e) { L = null; } sbIdsMemo = [id, shared.text, base, L]; }
      if (!sbIdsMemo[3]) return null;
      return { id: id, kind: kind, title: 'Identifiers', items: sbIdsMemo[3].map(annItem) };
    }
    // Annotate's items (annotate.js), on an SBGN-ML map: every entity and compartment, or those of ids, a complex with
    // its members (a selected complex brings them)
    function sbAnnItems(ids) {
      var base = shared.sb && shared.sb.base;
      if (!sbJs || !sbJs.idsOf || !base || !/<([\w.-]+:)?sbgn[\s>]/.test(base.slice(0, 3000))) return [];
      var cls = sbClasses(), kindOf = function (i) { var c = cls[nodes2[i].id] || ''; return /^complex( multimer)?$/.test(c) ? 'complex' : sbIdKind(nodes2[i].id, c); };
      var inside = function (i, c) { for (var u = nodes2[i].up; u != null; u = nodes2[u].up) if (u === c) return true; return false; };
      var all = nodes2.map(function (n, i) { return i; }).filter(kindOf);
      var want = ids ? all.filter(function (i) { return ids.indexOf(nodes2[i].id) >= 0 || all.some(function (c) { return ids.indexOf(nodes2[c].id) >= 0 && kindOf(c) === 'complex' && inside(i, c); }); }) : all;
      return want.map(function (i) {
        var id = nodes2[i].id, kind = kindOf(i), L; try { L = sbJs.idsOf(shared.text, base, id); } catch (e) { L = []; }
        return { id: id, kind: kind, label: kind === 'complex' ? '' : nameOf(i), keys: L.map(function (x) { return x.key; }).filter(Boolean),
          members: kind === 'complex' ? all.filter(function (m) { return inside(m, i); }).map(function (m) { return nodes2[m].id; }) : [] };
      });
    }
    // the map's processes for layer 2 (annotate.js): a process's consumed and produced glyphs and the glyphs that
    // catalyse, modulate or stimulate it, its ports read as the process itself
    function sbAnnProcs() {
      var base = shared.sb && shared.sb.base && isSb(shared.sb.base) ? sbNow() : null, D;   // the file with this session's arcs
      if (!base || typeof DOMParser === 'undefined') return [];
      try { D = new DOMParser().parseFromString(base, 'application/xml'); } catch (e) { return []; }
      var own = {}, P = {}, out = [], PROC = /^(process|omitted process|uncertain process|association|dissociation)$/, CAT = /^(catalysis|modulation|stimulation|necessary stimulation)$/;
      var gate = {}, into = {}, first = {}, side = {};   // logic operators (and their ports) and what goes into each; a process's first port
      Array.prototype.forEach.call(D.getElementsByTagNameNS('*', 'glyph'), function (g) {
        var id = g.getAttribute('id'), cl = g.getAttribute('class') || '', ports = Array.prototype.filter.call(g.childNodes, function (c) { return c.localName === 'port' && c.getAttribute('id'); });
        if (/^(and|or|not)$/.test(cl)) { gate[id] = id; ports.forEach(function (c) { gate[c.getAttribute('id')] = id; }); return; }
        if (!PROC.test(cl)) return;
        own[id] = id;
        ports.forEach(function (c, i) { own[c.getAttribute('id')] = id; if (!i) first[id] = c.getAttribute('id'); });
      });
      Array.prototype.forEach.call(D.getElementsByTagNameNS('*', 'arc'), function (a) {
        var t = a.getAttribute('target');
        if (a.getAttribute('class') === 'logic arc' && gate[t]) (into[gate[t]] || (into[gate[t]] = [])).push(a.getAttribute('source'));
      });
      var through = function (s, seen) {   // a catalyst drawn through a logic operator: the operator's inputs, nested ones followed
        if (!gate[s]) return [s];
        var g = gate[s], o = []; seen = seen || {};
        if (seen[g]) return o; seen[g] = 1;
        (into[g] || []).forEach(function (x) { through(x, seen).forEach(function (y) { if (o.indexOf(y) < 0) o.push(y); }); });
        return o;
      };
      var at = function (id) {   // keys: the process's own identifiers (its Rhea reaction); enz: its catalysts (catalysis arcs)
        if (P[id]) return P[id];
        var keys = []; try { keys = sbJs.idsOf(shared.text, shared.sb.base, id).map(function (x) { return x.key; }).filter(Boolean); } catch (e) { failed("sbcreate.js at", e); }
        return (P[id] = out[out.push({ id: id, nodes: [id], keys: keys, ins: [], outs: [], cats: [], enz: [] }) - 1]);
      };
      Array.prototype.forEach.call(D.getElementsByTagNameNS('*', 'arc'), function (a) {
        var c = a.getAttribute('class') || '', s = a.getAttribute('source'), t = a.getAttribute('target');
        if (c === 'consumption' && own[t]) at(own[t]).ins.push(s);
        else if (c === 'production' && own[s]) { at(own[s]).outs.push(t); (side[own[s]] || (side[own[s]] = [])).push([s, t]); }
        else if (CAT.test(c) && own[t]) through(s).forEach(function (x) { at(own[t]).cats.push(x); if (c === 'catalysis') at(own[t]).enz.push(x); });
      });
      out.forEach(function (p) {   // a reversible process: production arcs from both ports and none consumed; the first port's side read as its ins
        var L = side[p.id] || [];
        if (p.ins.length || !first[p.id] || !L.some(function (x) { return x[0] === first[p.id]; }) || L.every(function (x) { return x[0] === first[p.id]; })) return;
        p.ins = L.filter(function (x) { return x[0] === first[p.id]; }).map(function (x) { return x[1]; });
        p.outs = L.filter(function (x) { return x[0] !== first[p.id]; }).map(function (x) { return x[1]; });
      });
      return out;
    }
    function sbAnnWrite(list) {   // one step: each qualifier's own keys kept, the new ones after them, then the notes line
      var t2 = shared.text;
      list.forEach(function (w) {
        var L = sbJs.idsOf(t2, shared.sb.base, w.id);
        if (w.del && w.del.length) {   // Find replacing an identity: each qualifier's keys less those taken out
          ['is', 'hasVersion', 'isEncodedBy', 'hasProperty'].forEach(function (l) {
            var cur = L.filter(function (x) { return x.q === 'bqbiol:' + l && x.key && !/^https?:/i.test(x.key); }).map(function (x) { return x.key; });
            var keep = cur.filter(function (k) { return !w.del.some(function (d) { return d.q === 'bqbiol:' + l && d.key === k; }); });
            if (keep.length !== cur.length) t2 = sbJs.setIds(t2, w.id, keep, undefined, l);
          });
          L = sbJs.idsOf(t2, shared.sb.base, w.id);
        }
        var hv = L.some(function (x) { return x.q === 'bqbiol:hasVersion' && idOwn(x.q, x.key); });
        [[hv ? 'hasVersion' : 'is', w.is], ['hasVersion', w.version || []], ['isEncodedBy', w.encodedBy], ['hasProperty', w.property]].forEach(function (q) {
          if (!q[1].length) return;
          var mine = L.filter(function (x) { return x.q === 'bqbiol:' + q[0] && idOwn(x.q, x.key); }).map(function (x) { return x.key; });
          t2 = sbJs.setIds(t2, w.id, mine.concat(q[1].filter(function (k) { return mine.indexOf(k) < 0; })), undefined, q[0]);
        });
        if (w.note) t2 = sbJs.noteLine(t2, w.id, 'Annotated automatically:', w.note);
        else if (w.noteDrop) t2 = sbJs.noteLine(t2, w.id, 'Annotated automatically:', null);   // a pick by hand: Annotate's line no longer says what it holds
        if (w.online) t2 = sbJs.noteLine(t2, w.id, 'Searched online:', w.online);   // Find's Search online: where the pick came from
      });
      if (t2 === shared.text) return false;
      var sel = shared.selN.map(function (k) { return nodes2[k].id; });
      return commit(t2, { name: 'annotated', ids: list.map(function (w) { return w.id; }), sel: sel, selE: [] });
    }
    function sbIdsSet(id, add, del, name) {   // the glyph's own (any db:id under bqbiol:is) less del, with add; name: its label set in the same step
      var L = sbJs.idsOf(shared.text, shared.sb.base, id), t2 = shared.text;   // a family's members under bqbiol:hasVersion: a new one goes with them
      var hv = L.some(function (x) { return x.q === 'bqbiol:hasVersion' && idOwn(x.q, x.key); }) ? 'hasVersion' : 'is';
      ['is', 'hasVersion'].forEach(function (l) {
        var mine = L.filter(function (x) { return x.q === 'bqbiol:' + l && idOwn(x.q, x.key); }).map(function (x) { return x.key; });
        var keep = mine.filter(function (k) { return del.indexOf(k) < 0; }), more = l === hv ? add.filter(function (k) { return keep.indexOf(k) < 0; }) : [];
        if (keep.length !== mine.length || more.length) t2 = sbJs.setIds(t2, id, keep.concat(more), undefined, l);
      });
      if (name) t2 = sbJs.label(t2, id, name);
      return commit(t2, { name: 'identifiers changed', ids: [id], sel: [id], selE: [] });
    }
    function sbCount(k) {
      if (sbCountMemo[0] !== shared.text) { var c; try { c = sbJs.countsOf(shared.text); } catch (e) { c = {}; } sbCountMemo = [shared.text, c]; }
      return sbCountMemo[1][edges2[k].id];
    }
    function sbEdgeEl(k) { var el = edges2[k].path.parentNode; while (el && el.localName !== 'edge') el = el.parentNode; return el; }
    function sbLineColour(k) { return sbJs.lineOf(sbEdgeEl(k)) || '#000000'; }
    function sbLineSet(k, c) { return sbLineTo(k, sbJs.recolour(shared.text, edges2[k].id, c)); }   // c '#rrggbb', null for black (yEd's default, no colour written); false when nothing changed
    function sbLineWidth(k, w) { return sbLineTo(k, sbJs.rewidth(shared.text, edges2[k].id, w)); }   // w 1 the default
    function sbLinesSet(ks, key, v) {   // one undo step, the lines selected again
      var ids = ks.map(function (k) { return edges2[k].id; }), t2 = (key === 'ewid' ? sbJs.rewidth : key === 'ecol' ? sbJs.recolour : sbJs.recount)(shared.text, ids, v);
      return commit(t2, { name: 'line look', ids: ids, then: function () { shared.selE = []; edges2.forEach(function (q, j) { if (ids.indexOf(q.id) >= 0) shared.selE.push(j); }); } });
    }
    function sbLineTo(k, t2) {   // the line's text changed: one undo step, the line selected again
      var id = edges2[k].id;
      return commit(t2, { name: 'line look', ids: [id], then: function () { shared.selE = []; edges2.forEach(function (q, j) { if (q.id === id) shared.selE = [j]; }); } });
    }
    function sbDef(i) {
      var o = sbJs.lookOf(realizerOf(nodes2[i].el)), b = boxOf(i), all = defsKept(), g = hubGroup(i);
      if (g) HUB_KINDS[g].forEach(function (c) { all[c] = { w: b[2], h: b[3], fill: sbJs.flat(o.fill), line: o.line, width: o.width, ant: sbAnts()[nodes2[i].id] }; });   // every kind drawn alike (a process's three, the gates), the letters left standard
      else all[kindOf(i)] = { w: b[2], h: b[3], fill: sbJs.flat(o.fill), line: o.line, width: o.width, multimer: o.multimer, font: o.font };   // kept for every map: a gradient as one colour   // as it is, no share of another size
      if (!keepLook(DEF_KEY, all)) return;
      keepMapChoice('style', 'custom'); keepMapChoice('cols', 'custom'); styleRow(); sbColsRow();
    }
    // a process's name (Reactome writes each reaction's name on its process): drawn hidden unless Settings, Display, Show
    // names on processes (yrender rules.md, Process names), shown in Properties' Label row, read only: the writers keep it
    // as the file has it, and a process's name is not one the editor changes (sbgn_edit write: names of NAMED classes only)
    function procName(i) { return hubGroup(i) === 'process' && !/^(\?|\\\\|\/\/)?$/.test(nameOf(i).trim()); }
    function hubGroup(i) {
      var c = i != null && nodes2[i] ? sbClasses()[nodes2[i].id] || '' : '';
      return HUB_KINDS.process.indexOf(c) >= 0 ? 'process' : HUB_KINDS.gate.indexOf(c) >= 0 ? 'gate' : null;
    }
    function sbAnts() { if (antMemo[0] !== shared.text) antMemo = [shared.text, sbJs.antennas(shared.text, { sbgn: srcEd() })]; return antMemo[1]; }
    // Properties' Apply to all of this kind and Standard size, for processes and gates
    function __run2() {   // run at start, in order (__start)
    props.querySelector('.m2-ed-pall').addEventListener('click', function () {
      var i = propNode(), g = i >= 0 ? hubGroup(i) : null;
      if (!g) return;
      var b = boxOf(i), ant = sbAnts()[nodes2[i].id], lt = sbJs.GLT.test(sbClasses()[nodes2[i].id] || '') ? sbJs.lookOf(realizerOf(nodes2[i].el)).font : null;
      var items = nodes2.map(function (n, k) {
        if (k === i || hubGroup(k) !== g) return null;
        var o = boxOf(k);
        return { id: n.id, box: [+fmt(o[0] + o[2] / 2 - b[2] / 2), +fmt(o[1] + o[3] / 2 - b[3] / 2), b[2], b[3]], ant: ant, letters: lt };
      }).filter(Boolean);
      var bw = sbJs.lookOf(realizerOf(nodes2[i].el)).width, M = {};   // the border width too, so their antennas match (they take the glyph's)
      items.forEach(function (it) { M[it.id] = { width: bw }; });
      keepSel(function () { return fitHubs(items, function (t) { return sbJs.restyleAll(t, M); }); });   // nothing to change: nothing done
    });
    props.querySelector('.m2-ed-pstd').addEventListener('click', function () {
      var ns = propNodes().filter(function (i) { return hubGroup(i); });
      if (!ns.length) return;
      var s = stdScale(), lt = stdLetters();
      var items = ns.map(function (i) {
        var gate = hubGroup(i) === 'gate', S = sbJs.SIZE[gate ? 'and' : 'process'], o = boxOf(i), w = S[0] * s, h = S[1] * s;
        return { id: nodes2[i].id, box: [+fmt(o[0] + o[2] / 2 - w / 2), +fmt(o[1] + o[3] / 2 - h / 2), w, h], ant: sbJs.ANT * s, letters: gate ? lt : null };
      });
      keepSel(function () { return fitHubs(items); });
    });
    }
    // Colours on SBGN-ML maps, kept per map or read from it (mapCols): the map's own (sbgn_edit.defaults: the fill most glyphs of the
    // kind have; the Default colours for a kind the map lacks), the viewer's Default colours, none, or Confetti
    function sbCols() { return mapCols(['file', 'none', 'default', 'linen', 'confetti', 'custom'], sbIs); }
    function sbSquares(mode) {   // five at most, the first at the right (row-reverse), each colour once
      if (mode === 'confetti') return confettiSquares();
      var seen = {}, h = '', kept = mode === 'custom' ? defsKept() : {};
      SB_SQ.forEach(function (c) {
        var k = kept[c], x = mode === 'none' ? '#FFFFFF' : isScheme(mode) ? sbFill(mode, c) : k && k.fill ? k.fill : sbJs.defaults(srcEd(), null, c).fill || '#FFFFFF';
        x = String(sbJs.flat(x)).toUpperCase();
        if (seen[x]) return; seen[x] = 1;
        h += '<i style="background:' + x + '" title="' + c + ', ' + x + '"></i>';
      });
      return '<span class="m2-cs-sw">' + h + '</span>';
    }
    function sbColsRow() { return palDrop({ key: 'cols', label: 'Colours', title: 'Colours of the map and of new glyphs', list: SB_COLS, get: sbCols, set: function (v) { colsPick(v, sbCols(), function () { return sbJs.colours(shared.text); }, sbOriginal, sbRecolour); }, sq: sbSquares }); }
    function sbOriginal(r) {   // the colours kept put back: each node's fill and border, each line's, those the record knows
      var now = sbJs.colours(shared.text), M = {}, added = 0;
      Object.keys(now.node).forEach(function (id) { var o = r.node && r.node[id], a = now.node[id]; if (!o) added++; else if (o.fill !== a.fill || o.line !== a.line) M[id] = { fill: o.fill, line: o.line }; });
      Object.keys(now.edge).forEach(function (id) { if (!r.edge || !(id in r.edge)) added++; });
      var t2 = sbJs.restyleAll(shared.text, M, null, function (id) { return r.edge && id in r.edge && r.edge[id] !== now.edge[id] ? r.edge[id] : undefined; });
      commit(t2, { name: 'colours from a file', sel: [], quiet: true });
      return added;
    }
    // a choice of Colours recolours the whole map, one undo step: every entity, complex, compartment, tag and terminal its fill by the
    // choice (its border black), as a new one of its kind would get it (defOf); Original puts back the map's own (colsPick); Custom a
    // kind with a kept look its fill, border and width, the rest as they are; Confetti every entity, complexes too, a pastel
    // of its own, one after another (compartments as they are). Every line black, under Confetti a colour of its own
    // (confettiLine); processes and logic gates (AND, OR, NOT) white with an outline of the lines' kind, a colour of its own
    // (sbConfLine), the other glyphs their border black. One parse (sbgn_edit.restyleAll)
    function sbConfLine(c) { return /^(process|omitted process|uncertain process|association|dissociation|and|or|not)$/.test(c); }   // outlined under Confetti
    function sbPlan(mode, pick, lh) {   // [[node index, its look], ...] under a choice of Colours, as sbRecolour sets them (pick: Confetti's colours picked; lh: the line hues already taken, shared with the map's lines)
      if (sbActMemo[0] !== shared.text) sbActMemo = [shared.text, sbJs.activities(shared.text)];   // one parse per change of the map (sbIs asks for each choice)
      var cls = sbClasses(), acts = sbActMemo[1], kept = mode === 'custom' ? defsKept() : {}, hues = [], P = [];
      nodes2.forEach(function (n, i) {
        var c = cls[n.id] || '';
        if (!SB_FILLED.test(c)) { if (sbJs.LOOKS.test(c) && mode !== 'custom') P.push([i, { line: mode === 'confetti' && pick && sbConfLine(c) ? confettiLine(lh || []).toUpperCase() : null }]); return; }
        var base = c.replace(/ multimer$/, ''), u = acts[n.id], o;
        var ff = sbJs.fillFor(u != null ? 'biological activity' : base === 'terminal' ? 'tag' : base, u);   // a terminal coloured as a tag
        if (isScheme(mode)) o = { fill: sbFill(mode, u != null ? 'biological activity' : base === 'terminal' ? 'tag' : base, u), line: null };
        else if (mode === 'none') o = { fill: null, line: null };
        // Custom: a look kept the old way (a share of a size, no w) left out, as defOf
        else if (mode === 'custom') { var k = kept[lookKey(base, u)]; if (!k || !(k.w > 0)) return; o = {}; ['fill', 'line', 'width'].forEach(function (q) { if (q in k) o[q] = k[q]; }); }
        else { if (!ff || base === 'compartment') return; o = { fill: pick ? confettiPick(hues).toUpperCase() : true, line: null }; }   // Confetti (fill true: filled, no colour picked)
        P.push([i, o]);
      });
      return P;
    }
    function sbIs(mode) {   // the map's glyphs filled as the choice fills them (Confetti: each a confetti pastel; Original: as kept); null: none to read
      if (!palOn()) return false;
      if (mode === 'file') {
        var r = origAll()[palId()];
        if (!r) return null;
        var now = sbJs.colours(shared.text);
        return Object.keys(r.node || {}).every(function (id) { var a = now.node[id], o = r.node[id]; return !a || (a.fill === o.fill && a.line === o.line); }) &&
          Object.keys(r.edge || {}).every(function (id) { return !(id in now.edge) || now.edge[id] === r.edge[id]; });
      }
      var P = sbPlan(mode, false).filter(function (q) { return 'fill' in q[1]; });
      if (!P.length) return null;
      return P.every(function (q) {
        var f = sbJs.lookOf(realizerOf(nodes2[q[0]].el)).fill;
        return mode === 'confetti' ? confettiOne(f) : (f ? f.slice(0, 7).toUpperCase() : null) === (q[1].fill ? q[1].fill.toUpperCase() : null);
      });
    }
    function sbRecolour(mode) {
      if (mode === 'file' || !palOn()) return false;
      var M = {};
      var lh = [];
      sbPlan(mode, true, lh).forEach(function (q) { M[nodes2[q[0]].id] = q[1]; });
      var t2 = sbJs.restyleAll(shared.text, M, null, mode === 'custom' ? null : function () { return mode === 'confetti' ? confettiLine(lh).toUpperCase() : null; });
      return commit(t2, { name: 'colours', sel: [], quiet: true });   // true when the map changed (an undo step made)
    }
    function svBase(i) {
      var c = ((sbClasses()[nodes2[i].id] || '').replace(/ multimer$/, '')) || 'macromolecule', b = boxOf(i);
      try { var D = defOf(c); if (D && D.w && D.h) return [D.w, D.h]; } catch (e) { failed("sbcreate.js svBase", e); }
      return [b[2], b[3]];
    }
    function svCopies(id) {   // the other macromolecules named as node id (an SBGN-ML map's, Process Description): their ids
      var i = svIdx(id);
      if (!shared.sb || shared.afSbgn || afKind() || i < 0 || nodes2[i].shape.kind !== 'Macromolecule' || !svNm(i)) return [];
      var nm = svNm(i);
      return nodes2.filter(function (n, k) { return k !== i && n.shape.kind === 'Macromolecule' && svNm(k) === nm; }).map(function (n) { return n.id; });
    }
    // after state variable n of node id was typed from was to now (at place r0 before): its variable named or renamed on
    // every copy (their values kept), added where a copy has none; a copy that has the new variable already keeps that
    // one, its twin dropped when empty (else left, its value its own)
    function svShareText(id, was, r0, n, now) {
      var ov = svVar(was), nv = svVar(now), i = svIdx(id), q = i >= 0 ? svOnly(i)[n] : null, r = q ? svR(i, q) : r0;
      if (!ov && !nv) return;   // a value alone: each glyph's own
      svCopies(id).forEach(function (c) {
        var m = svTwin(c, was, r0), has = nv ? svTwin(c, now, r) : -1;
        if (m >= 0 && ov !== nv) {
          var k = svIdx(c), wb = boxOf(k), cur = svOnly(k)[m][0];
          if (has >= 0 && has !== m) { if (!cur) { setText(sbJs.stateDelete(shared.text, c, m, { sbgn: shared.sb.base })); parse(); } return; }
          setText(sbJs.stateValue(shared.text, c, m, svVal(cur) + (nv ? '@' + nv : ''), sbO())); parse();
          if (svSettle(c, m)) svHold(c, wb);
        } else if (m < 0 && nv && has < 0) svAddTo(c, r, '@' + nv);
      });
    }
    // state variable q of node i (at r0) taken to place r, or deleted (r null), on every copy
    function svShareMove(i, q, r0, r) {
      var ws = svCopies(nodes2[i].id).map(function (c) { return [c, svTwin(c, q[0], r0)]; }).filter(function (w) { return w[1] >= 0; });
      return function () {
        ws.forEach(function (w) {
          var k = svIdx(w[0]);
          if (k < 0) return;
          if (!r) { setText(sbJs.stateDelete(shared.text, w[0], w[1], { sbgn: shared.sb.base })); return; }
          var b = boxOf(k), ic = svIconsOn(k), me = ic.filter(function (o) { return o.k === SV && o.n === w[1]; })[0];
          if (me && !svClash(svPt(b, r), me.s, b, ic.filter(function (o) { return o !== me; }))) setText(sbJs.stateMove(shared.text, w[0], w[1], r[0], r[1]));
        });
        parse();
      };
    }
    function cardAll() { if (cardMemo[0] !== shared.text) cardMemo = [shared.text, shared.sb && sbJs && sbJs.countsAt ? sbJs.countsAt(shared.text) : {}]; return cardMemo[1]; }
    function cardAt(P) {   // the id of the line whose cardinality's box is under P (map units)
      if (!shared.sb || !sbJs || !sbJs.countsAt || shared.text.indexOf('<y:EdgeLabel') < 0) return null;
      var o = cardAll(), pad = 2 / V.z, got = null;
      Object.keys(o).forEach(function (id) { var b = o[id].box; if (P[0] >= b[0] - pad && P[0] <= b[0] + b[2] + pad && P[1] >= b[1] - pad && P[1] <= b[1] + b[3] + pad) got = id; });
      return got;
    }
    var SB_COLS;
    function __run3() {   // run at start, in order (__start)
    SB_COLS = [['file', 'Original', 'The map\u2019s own colours. New glyphs in the colour most of their kind have.'], ['default', 'Mist and sage', 'The whole map and new glyphs in the starting colours: pale blue proteins, pale green small molecules'], ['linen', 'Sage and linen', 'The whole map and new glyphs in sage green proteins, linen small molecules'], ['none', 'No colours', 'The whole map and new glyphs unfilled'], ['custom', 'Custom default', 'The whole map and new glyphs in the colours kept by Set as default'], ['confetti', 'Confetti', 'Every glyph of the map, and every new one, a pastel of its own']];
    }
    var SB_SQ;
    function __run4() {   // run at start, in order (__start)
    SB_SQ = ['macromolecule', 'simple chemical', 'nucleic acid feature', 'phenotype', 'compartment'];
    }
    var SB_FILLED, sbActMemo;
    function __run5() {   // run at start, in order (__start)
    SB_FILLED = /^(macromolecule|simple chemical|nucleic acid feature|unspecified entity|perturbing agent|phenotype|complex|compartment|submap|biological activity|perturbation|tag|terminal)( multimer)?$/;
    sbActMemo = [null, {}];
    }
    function svVal(s) { var a = (s || '').indexOf('@'); return a < 0 ? s || '' : s.slice(0, a); }
    function svNm(i) { return nameOf(i).replace(/\s+/g, ' ').trim(); }
    function fitHubs(items, also) {   // also(text) -> text: a further change in the same undo step (Apply to all of this kind's border width)
      if (!items.length) return false;
      var was = {}; items.forEach(function (it) { var i = nodes2.findIndex(function (n) { return n.id === it.id; }); was[it.id] = boxOf(i); });
      var t2;
      try { t2 = sbJs.fit(shared.text, items, { sbgn: srcEd() }); if (also) t2 = also(t2); } catch (err) { warn('Not changed (' + (err && err.message || err) + ').'); return false; }
      if (t2 === shared.text) return false;
      var sel = shared.selN.map(function (i) { return nodes2[i].id; });
      commit(t2, { name: 'size', ids: Object.keys(was), then: function () {   // the nodes selected again, lines and bend points kept
      shared.selN = []; nodes2.forEach(function (n, k) { if (sel.indexOf(n.id) >= 0) shared.selN.push(k); });
      var ks = nodes2.map(function (n, k) { return was[n.id] ? k : -1; }).filter(function (k) { return k >= 0; });
      if (ks.length) setBoxes(grown(ks, boxOf, function (k) { return was[nodes2[k].id] || boxOf(k); }, function () { return false; }));   // their holders grown round them (sbSetSize)
      refit(Object.keys(was));
      } });
      return true;
    }

    // copy and paste (notes/copy-paste.md): the copy cut from the file as written now (sbgn_edit.clipOut), with the look
    // the GraphML gives its glyphs and arcs; the paste put into that file (clipIn), which becomes the file the map is
    // written from (sb.base, kept by the undo step), and the GraphML made again from it with the copied look
    function sbWritten() {   // the file as written from the GraphML now; null for an SBML map
      srcEd();
      var L = shared.sbLast;
      return L && L[0] === shared.text && L[2] === shared.sb && isSb(L[1]) ? L[1] : null;
    }
    function sbClipOut(ids) {
      var raw = sbWritten(), c = raw && sbJs.clipOut ? sbJs.clipOut(raw, ids) : null;
      if (!c) return null;
      var all = {}, arcs = {};
      c.all.forEach(function (id) { all[id] = 1; }); c.arcs.forEach(function (a) { if (a.id) arcs[a.id] = 1; });
      c.said = 'SBGN-ML';   // its format, said where a map cannot take it (create.js clipWhy)
      c.look = {}; c.line = {}; c.width = {}; c.img = {};
      if (isSb(raw)) sbImages(raw).forEach(function (q) { if (all[q.unit ? q.of : q.id]) c.img[q.unit || q.id] = q.href; });   // its images go with it, its state variables' and units' by their own ids (clipIn renames them)
      nodes2.forEach(function (n) { var r = all[n.id] && realizerOf(n.el); if (r) { var lk = sbJs.lookOf(r); delete lk.multimer; c.look[n.id] = lk; } });
      edges2.forEach(function (e, k) { if (!arcs[e.id]) return; var el = sbEdgeEl(k); c.line[e.id] = sbJs.lineOf(el); var w = sbJs.widthOf(el); if (w !== 1) c.width[e.id] = w; });
      return c;
    }
    function sbClipWhy(c) {   // why this map cannot take the copy c; null when it can (an empty map takes either kind)
      var k = sbKind();
      if (k === 'empty' || (c.kind === 'af') === (k === 'af')) return null;
      return c.kind === 'af' ? 'Not pasted. Paste it into an Activity Flow map (the copy is Activity Flow, this map Process Description).' : 'Not pasted. Paste it into a Process Description map (the copy is Process Description, this map Activity Flow).';
    }
    function sbClipIn(c, dx, dy, refs) {   // refs: a top glyph's compartment where it lands, by its id in the copy; false when nothing was pasted
      var raw = sbWritten();
      if (!raw) return false;
      var G = {}, gone = sbJs.gone(shared.text), r, g;
      nodes2.forEach(function (n) { G[n.id] = 1; }); edges2.forEach(function (e) { G[e.id] = 1; });
      try {
        r = sbJs.clipIn(raw, c, { dx: dx, dy: dy, refs: refs, taken: function (q) { return !!G[q] || gone.indexOf(q) >= 0; } });
        var I = {};   // the copy's images, by href, on the new ids
        Object.keys(c.img || {}).forEach(function (k) { if (r.ids[k] != null) (I[c.img[k]] = I[c.img[k]] || []).push(r.ids[k]); });
        Object.keys(I).forEach(function (h) { r.text = sbJs.setImage(r.text, I[h], h); });
        var M = {}, L = {};
        Object.keys(c.look).forEach(function (k) { if (r.ids[k] != null) M[r.ids[k]] = c.look[k]; });
        Object.keys(c.line).forEach(function (k) { if (r.ids[k] != null) L[r.ids[k]] = c.line[k]; });
        g = sbJs.restyleAll(sbJs.graphml(r.text, shared.text), M, null, L);
        Object.keys(c.width).forEach(function (k) { if (r.ids[k] != null) g = sbJs.rewidth(g, r.ids[k], c.width[k]); });
        g = sbJs.graphml(sbJs.write(r.text, g), g);   // as a reopen draws it
      } catch (err) { warn('Not pasted (' + (err && err.message || err) + ').'); return false; }
      var b = r.text, sb = shared.sb;
      return commit(g, { name: 'pasted', write: function () { sb.base = b; shared.sbLast = null; setText(g); }, sel: r.tops, selE: r.arcs, ids: r.tops.concat(r.arcs) });
    }
    // ---------- images in place of a glyph's outline (notes/sbgn-images-plan.md, piece 1) ----------
    // As a CellDesigner map's (cdcreate.js): Properties' Image row (Upload, Remove), the right-click's Set image... or
    // Replace image..., Fit box to image and Remove image, a PNG or SVG dropped on the glyph. Kept in the file's render
    // styles (sbgn_edit setImage), one undo step; the image kept first where the maps are kept (shared.pics.keep, own.js
    // picKeep), so its name in the file is the one the stores give (glyphs/x.png). On an entity pool, a complex, a
    // compartment, a phenotype, a submap; not on a complex's member (as on CellDesigner maps, MINERVA's top level)
    var PIC_CLS, picMemo;
    function __run9() {   // run at start, in order (__start)
    PIC_CLS = /^(macromolecule|simple chemical|nucleic acid feature|complex)( multimer)?$|^(unspecified entity|perturbing agent|compartment|phenotype|submap)$/;
    picMemo = [null, {}];
    // a PNG or SVG dropped on a glyph in edit mode: put on it (before the list's drop, which would take it for a map); one at a time
    document.addEventListener('drop', function (e) {
      var fs = e.dataTransfer ? Array.prototype.slice.call(e.dataTransfer.files || []) : [];
      if (!fs.length || !palOn() || !isSb(shared.sb.base || '') || !V.view.contains(e.target)) return;
      if (!fs.every(function (f) { return /\.(png|svg)$/i.test(f.name) || /^image\/(png|svg\+xml)$/.test(f.type); })) return;
      e.preventDefault(); e.stopPropagation();
      var P = at(e), sq = svAt(P) || afUnitAt(P), h = hit(P), i = h && h.n != null && h.p == null ? h.n : -1;
      if (fs.length > 1) { warn('One image at a time.'); return; }
      if (sq) { var sqe = sq[2] ? afEntryOf(sq[0]) : svList(sq[0])[sq[1]]; if (sqe) sbIconPicSet(sq[0], sqe, fs[0]); return; }   // a state variable or unit under it: on it
      if (i >= 0 && sbPicAble(i)) sbPicSet([nodes2[i].id], fs[0]);
      else warn('An image goes on an entity pool, a complex, a compartment, a phenotype, a submap, a state variable or a unit of information.');
    }, true);
    }
    function sbPicAble(i) {
      var n = nodes2[i];
      if (!n || !shared.sb || !isSb(shared.sb.base || '') || !PIC_CLS.test(sbClasses()[n.id] || '')) return false;
      for (var u = n.up; u != null; u = nodes2[u].up) if (nodes2[u].shape.kind === 'Complex') return false;
      return true;
    }
    function sbPicOf(id) {   // the image a glyph is drawn with (its name in the file), null for none; read once per file text
      var L = sbImagesNow();
      if (picMemo[0] !== L) { var by = {}; L.forEach(function (q) { by[q.id] = q.href; }); picMemo = [L, by]; }
      return Object.prototype.hasOwnProperty.call(picMemo[1], id) ? picMemo[1][id] : null;
    }
    function sbPicLook(i) { var h = sbPicOf(nodes2[i].id); return h ? { name: h, src: shared.pics ? shared.pics.url(h) : null } : null; }   // Properties' Image row
    function sbPicIds() { return shared.selN.filter(sbPicAble).map(function (i) { return nodes2[i].id; }); }
    function sbPicSet(ids, f) {   // f a File: kept, then put on every glyph of ids; null: taken off
      if (!f) return sbPicWrite(ids, null);
      var m0 = map;
      if (!shared.pics) { warn('Image not added (images cannot be kept on this page).'); return; }
      return shared.pics.keep(f).then(function (r) {
        if (!(on && V.current === m0 && palOn())) { warn('Image not added: the map was closed before it was ready.'); return; }
        sbPicWrite(ids, r.note);
      }, function (e) { warn('Image not added (' + String(e && e.message ? e.message : e).replace(/\.$/, '') + ').'); });
    }
    function sbPicWrite(ids, href) {   // one undo step: written into the file as written now (a glyph made since opening is in it), as sitesSet does
      var sb = shared.sb, s = srcEd(), f2, t2;
      try { f2 = sbJs.setImage(s, ids, href); t2 = f2 === s ? shared.text : sbJs.graphml(f2, shared.text); } catch (e) { warn('Image not ' + (href ? 'added' : 'removed') + ' (' + (e && e.message || e) + ').'); return false; }
      if (f2 === s) {   // an image the file gives every glyph of a kind (a roleList or typeList style): not one glyph's to take off
        if (!href && ids.some(function (id) { return !!sbPicOf(id); })) warn('Image not removed: the file gives it to every glyph of this kind.');
        return false;
      }
      return commit(t2, { name: href ? 'image' : 'image removed', write: function () { sb.base = f2; shared.sbLast = null; setText(t2); }, sel: ids, quiet: true });
    }
    function sbPicFit(i) {   // the box given the image's proportions, its centre and width kept, one undo step
      var id = nodes2[i].id, src = shared.pics ? shared.pics.url(sbPicOf(id)) : null, m0 = map;
      if (!src) { warn('Image still loading. Try again when it shows.'); return; }
      picDims(src).then(function (d) {
        var k = nodes2.findIndex(function (n) { return n.id === id; });
        if (!d || k < 0 || !on || V.current !== m0) return;
        var b = boxOf(k), nb = picFitBox(b, d);
        if (holds(k) && !nodes2[k].comp) nb = roomy(k, nb, 'tb', b);   // a complex never smaller than its members need, as its handles
        sbSetSize([[k, nb]]);
      });
    }
    function sbPicItems(i) {   // the glyph's image items on the right-click, after its own
      if (!palOn() || i < 0 || !sbPicAble(i)) return [];
      var id = nodes2[i].id, has = !!sbPicOf(id);
      var out = [[has ? 'Replace image\u2026' : 'Set image\u2026', function () { picChoose(function (f) { sbPicSet([id], f); }); }]];
      if (has) out.push(['Fit box to image', function () { sbPicFit(i); }], ['Remove image', function () { sbPicSet([id], null); }]);
      return out;
    }
    // ---------- images on a state variable or unit of information (notes/unit-images-plan.md) ----------
    // As a glyph's: Properties' Image row, the right-click's Set image... or Replace image..., Fit box to image and
    // Remove image, a PNG or SVG dropped on it; kept in the file's render styles by the icon's own id (sbgn_edit
    // setImage), drawn by yrender at the icon's key, '<glyph>#s<j>' or '<glyph>#u<j>' (sbgn_edit imagesOf); q its
    // svList entry ([text, centre, size, kind, index among its kind], an Activity Flow unit's with true: afEntry)
    function sbIconKey(i, q) { return nodes2[i].id + '#' + (q[3] === UI ? 'u' : 's') + (q[5] ? 0 : q[4]); }
    function sbIconPicLook(i, q) { var h = sbPicOf(sbIconKey(i, q)); return h ? { name: h, src: shared.pics ? shared.pics.url(h) : null } : null; }   // its Image row
    function sbIconPicSet(i, q, f) {   // f a File: kept, then put on the icon; null: taken off
      if (!f) return sbIconPicWrite(i, q, null);
      var m0 = map, id = nodes2[i].id, uid = sbIconUid(i, q);
      if (!shared.pics) { warn('Image not added (images cannot be kept on this page).'); return; }
      return shared.pics.keep(f).then(function (r) {
        var k = nodes2.findIndex(function (n) { return n.id === id; });
        if (!(on && V.current === m0 && palOn()) || k < 0) { warn('Image not added: the map was closed before it was ready.'); return; }
        if (sbIconUid(k, q) !== uid) { warn('Image not added: the ' + (q[3] === UI ? 'unit of information' : 'state variable') + ' changed place while the image was read.'); return; }
        sbIconPicWrite(k, q, r.note);
      }, function (e) { warn('Image not added (' + String(e && e.message ? e.message : e).replace(/\.$/, '') + ').'); });
    }
    // the icon's own id in the file as written now (null when none): what an image waiting for its file checks it still names
    function sbIconUid(i, q) { try { return sbJs.iconId(srcEd(), nodes2[i].id, q[3], q[5] ? 0 : q[4], sbO()); } catch (e) { return null; } }
    function sbIconPicWrite(i, q, href) {   // one undo step, the icon kept selected: written into the file as written now (an icon made since opening is in it)
      var sb = shared.sb, s = srcEd(), id = nodes2[i].id, f2, t2, uid;
      try {
        uid = sbJs.iconId(s, id, q[3], q[5] ? 0 : q[4], sbO());
        if (!uid) { warn('Image not ' + (href ? 'added' : 'removed') + ' (the ' + (q[3] === UI ? 'unit of information' : 'state variable') + ' has no id in the file).'); return false; }
        f2 = sbJs.setImage(s, [uid], href); t2 = f2 === s ? shared.text : sbJs.graphml(f2, shared.text);
      } catch (e) { warn('Image not ' + (href ? 'added' : 'removed') + ' (' + (e && e.message || e) + ').'); return false; }
      if (f2 === s) {
        if (!href && sbPicOf(sbIconKey(i, q))) warn('Image not removed: the file gives it to every ' + (q[3] === UI ? 'unit of information.' : 'state variable.'));
        return false;
      }
      return commit(t2, { name: href ? 'image' : 'image removed', write: function () { sb.base = f2; shared.sbLast = null; setText(t2); }, ids: [id], quiet: true });
    }
    function sbIconPicFit(i, q) {   // its box given the image's proportions, its centre and width kept, one undo step
      var id = nodes2[i].id, uid = sbIconUid(i, q), src = shared.pics ? shared.pics.url(sbPicOf(sbIconKey(i, q))) : null, m0 = map;
      if (!src) { warn('Image still loading. Try again when it shows.'); return; }
      picDims(src).then(function (d) {
        var k = nodes2.findIndex(function (n) { return n.id === id; });
        if (!d || k < 0 || !on || V.current !== m0 || sbIconUid(k, q) !== uid) return;
        var w = q[2][0], h = Math.round(w * d[1] / d[0] * 100) / 100;
        if (Math.abs(h - q[2][1]) >= 0.005) sbIconSet(k, q, { h: h });
      });
    }
    function afEntryOf(i) { var e = shared.svSel; shared.svSel = { id: nodes2[i].id, j: 0, af: true }; var q = svQ(i); shared.svSel = e; return q; }   // node i's Activity Flow unit as an svList entry (create.js afEntry)
    // the icon's image items on its right-click (its own menu, create.js nodeItems): SBGN-ML maps in Full editing
    function sbIconPicItems(P) {
      var sq = palOn() && P ? svAt(P) || afUnitAt(P) : null, q = sq ? (sq[2] ? afEntryOf(sq[0]) : svList(sq[0])[sq[1]]) : null;
      if (!q) return [];
      var i = sq[0], has = !!sbPicOf(sbIconKey(i, q));
      var out = [[has ? 'Replace image\u2026' : 'Set image\u2026', function () { picChoose(function (f) { sbIconPicSet(i, q, f); }); }]];
      if (has) out.push(['Fit box to image', function () { sbIconPicFit(i, q); }], ['Remove image', function () { sbIconPicSet(i, q, null); }]);
      return out;
    }
    // the map's own notation choices (sbgn_edit.choices): association and dissociation drawn as their glyphs where the
    // software finds a binding, clone markers on every glyph drawn more than once; each tick shown on an SBGN-ML Process
    // Description map
    var notMemo;   // [file, its choices]
    function sbNotation(pal) {
      var b = pal.querySelector('.m2-ed-pbind'), c = pal.querySelector('.m2-ed-pclone'), col = pal.querySelector('.m2-ed-pccol');
      var pd = !!shared.sb && palKind() !== 'af', ch = {};
      if (pd) { var s = srcEd(); if (!notMemo || notMemo[0] !== s) notMemo = [s, sbJs.choices(s)]; ch = notMemo[1]; }   // read once per change: palShow runs at every paint
      b.hidden = !pd; c.hidden = !pd; col.hidden = c.hidden || !ch.clones;
      var bi = b.querySelector('input'), ci = c.querySelector('input[type="checkbox"]'), cf = col.querySelector('input[type="text"]'), cp = col.querySelector('input[type="color"]'), ct = col.querySelector('input[type="number"]');
      if (bi.checked !== !!ch.association) bi.checked = !!ch.association;
      if (ci.checked !== !!ch.clones) ci.checked = !!ch.clones;
      var cc = (ch.colour || '').replace(/^#/, ''), rgb = cc ? '#' + cc.slice(0, 6).toUpperCase() : '';   // the code field: the colour alone; its opacity in Transparency
      var tr = cc.length === 8 ? String(Math.round((1 - parseInt(cc.slice(6), 16) / 255) * 100)) : '0';
      if (document.activeElement !== cf && cf.value !== rgb) cf.value = rgb;
      if (document.activeElement !== ct && ct.value !== tr) ct.value = tr;
      var sw = (rgb || '#BDBDBD').toLowerCase();   // the swatch: the default grey when empty
      if (!cp.hasAttribute('data-choosing') && cp.value !== sw) cp.value = sw;
    }
    function sbNotationSet(k, on) {   // k: association, clones, strict-sbgn, pd-only or cd-compatible; the file's choice and every glyph it changes, one undo step
      var sb = shared.sb, s = srcEd(), b2, t2, lim = k === 'strict-sbgn' || k === 'pd-only' || k === 'cd-compatible';   // a limit changes no glyph
      try {
        b2 = sbJs.setChoice(sb.base, k, on ? 'on' : 'off');
        t2 = lim ? shared.text : sbJs.setPropsAll(shared.text, sbJs.choiceProps(sbJs.setChoice(s, k, on ? 'on' : 'off'), k, on));
      } catch (err) { warn('Not changed (' + (err && err.message || err) + ').'); return false; }
      if (b2 === sb.base && t2 === shared.text) return false;   // nothing changed: no undo step
      var name = { association: 'association and dissociation', clones: 'clone markers', 'strict-sbgn': 'Strict SBGN', 'pd-only': 'Process Description only', 'cd-compatible': 'CellDesigner compatible' }[k];
      return commit(t2, { name: name, write: function () { sb.base = b2; shared.sbLast = null; setText(t2); } });
    }
    // the map's form, the Activity Flow views (create.js palLookNow): written as Activity Flow (its language, or its
    // activities), else as reduced notation, entities linked directly in a Process Description file; read once per text
    var formMemo;
    function sbFormOk() { return !!shared.sb && !!sbJs && !!sbJs.turn && isSb(shared.sb.base || ''); }
    function sbFormAf() {
      if (!sbFormOk()) return false;
      var s = srcEd(); if (!formMemo || formMemo[0] !== s) formMemo = [s, sbJs.isAf(s) || /\sclass\s*=\s*["']biological activity["']/.test(s)];
      return formMemo[1];
    }
    // a view chosen: the map turned to its form (sbgn_edit.turn: every activity the entity its unit names and the
    // influences under Process Description's names, or back), the file and its GraphML made again, one undo step.
    // Back to Activity Flow refused, said, where the map holds what only Process Description has
    function sbLookSet(look) {
      var sb = shared.sb, af = look === 'sbgn', s, f2, t2;
      if (!sbFormOk() || sbFormAf() === af) return false;
      s = srcEd();
      try { f2 = sbJs.turn(s, af); }
      catch (err) { warn('Not switched to the SBGN AF view: ' + (err && err.message || err)); return false; }
      try { t2 = sbJs.graphml(f2, shared.text); }
      catch (err) { warn('Not switched (' + (err && err.message || err) + ').'); return false; }
      return commit(t2, { name: af ? 'SBGN AF view' : 'Reduced notation view', write: function () { sb.base = f2; shared.sbLast = null; setText(t2); } });
    }
    // the limits an SBGN-ML map's file holds: { strict, pdOnly, cdc }, each true, false or null (none written); null on other maps
    var limMemo;
    function sbLimits() {
      if (!shared.sb || !sbJs || !sbJs.choices) return null;
      var s = srcEd(); if (!limMemo || limMemo[0] !== s) { var c = {}; try { c = sbJs.choices(s); } catch (e) { failed("sbcreate.js sbLimits", e); } limMemo = [s, { strict: c.strict == null ? null : c.strict, pdOnly: c.pdOnly == null ? null : c.pdOnly, cdc: c.cdc == null ? null : c.cdc }]; }
      return limMemo[1];
    }
    function sbCloneColour(v) {   // #RRGGBB or #RRGGBBAA; empty: the default grey
      v = (v || '').trim();
      if (v && !/^#?[0-9a-fA-F]{6}([0-9a-fA-F]{2})?$/.test(v)) return false;
      if (v && v[0] !== '#') v = '#' + v;
      var sb = shared.sb, b2, t2, col = v || null;
      try { b2 = sbJs.setChoice(sb.base, 'clone-colour', col); t2 = sbJs.setPropsAll(shared.text, sbJs.colourProps(srcEd(), shared.text, col)); }
      catch (err) { warn('Not changed (' + (err && err.message || err) + ').'); return false; }
      if (b2 === sb.base && t2 === shared.text) return false;   // nothing changed: no undo step
      return commit(t2, { name: 'clone marker colour', write: function () { sb.base = b2; shared.sbLast = null; setText(t2); } });
    }
    export function __start() { __run1(); __run2(); __run3(); __run4(); __run5(); __run6b(); __run6(); __run7(); __run8(); __run9(); }   // the part's statements, in their order
    export { sbPicItems, sbIconPicItems, afKind, cardAll, cardAt, hubGroup, hybridActs, palKind, palOn, sbNameDown, sbOn, PF_SB, sbAnts, sbCols, sbColsRow, sbFileAf, sbFormAf, sbFormOk, sbLookSet, sbReversible, svBase, svCopies, svDeleteSb, svShareMove, svShareText, sbNotation, sbNotationSet, sbCloneColour, sbLimits };
