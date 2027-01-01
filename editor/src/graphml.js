import { shared } from './state.js';
import { liveY, yr } from './drawing.js';
import { sbJs, sbpy } from './engines.js';
import RF from '../../renderers/converter/refusals.js';   // the editor's words for a file it does not open, shared with the test files' runner

// a failure handled here noted where tests read it (self.__failures; release/empty-handlers.js)
function failed(where, e) { var l = self.__failures || (self.__failures = []); if (l.length < 500) l.push({ where: where, at: Date.now(), what: String(e && e.message ? (e.name || 'Error') + ': ' + e.message : e).slice(0, 300) }); }
    // ---------- the GraphML part (editor/src/graphml.js) ----------
    // A yEd GraphML file, edited as it is and drawn by the shared drawing (drawing.js).

    // a GraphML file with no yEd layout (no yEd namespace: Cytoscape, Gephi and NetworkX write nodes and edges only):
    // refused with this reason, whatever the way in, since nothing in it says where to draw; else null
    function noLayout(t) { return RF.noLayout(t); }
    var circMemo;   // [the Circles property's text, its circles as JSON, the map's text it was read from]
    // the file as saved: a process on a circle or on its line level or upright, the circle's lines straight (sbgn_edit
    // flatForm, book/file-form.md), the text edited holding them turned; once per text
    var fileMemo;
    function gFile() {
      var t = shared.text;
      if (!t || (t.indexOf('"Circles"') < 0 && t.indexOf('style.bead') < 0) || !sbJs || !sbJs.flatForm) return t;
      if (!fileMemo || fileMemo[0] !== t) { try { fileMemo = [t, sbJs.flatForm(t, { beadEnds: 'outline' })]; } catch (e) { return t; } }
      return fileMemo[1];
    }
    function turnBack(t) { try { return sbJs && sbJs.roundForm ? sbJs.roundForm(t, { beadEnds: 'outline' }) : t; } catch (e) { return t; } }   // a file's turned processes turned back (sbgn_edit roundForm); a bead's lines end on its level box's outline on a GraphML map (beads, below)
    // Show sites (notes/sites-per-map.md): a state variable's label P@S1177 drawn, or P with the site in the node's
    // property PTM (sbgn_edit graphmlSites); the row ticked while any is drawn, on a map with none the choice kept in this
    // browser (H: create.js sitesH). The map's sites read again only when its labels or PTM change, not at every move
    var sitesMemo;   // [labels and PTM, { drawn, hidden }, the text they were read from]
    function sitesOk() { return !!shared.text && !!sbJs && !!sbJs.graphmlSitesState; }
    function sitesSt() {
      if (sitesMemo && sitesMemo[2] === shared.text) return sitesMemo[1];   // the same text: no scan of it (a large map's every paint)
      var t = shared.text, k = t.match(/attr\.name="PTM"[^>]*\sid="([^"]+)"|\sid="([^"]+)"[^>]*attr\.name="PTM"/), K = k ? k[1] || k[2] : null;
      var re = K ? new RegExp('<node\\s|iconData="[^"]*"|<data key="' + K.replace(/[^\w-]/g, '\\$&') + '">[^<]*', 'g') : /<node\s|iconData="[^"]*"/g;
      var r0 = t.indexOf('<y:Resources'), sig = (t.match(re) || []).join('') + (r0 < 0 ? '' : t.slice(r0, t.indexOf('</y:Resources>', r0)));
      if (!sitesMemo || sitesMemo[0] !== sig) { var st = { drawn: false, hidden: false }; try { st = sbJs.graphmlSitesState(t); } catch (e) { failed("graphml.js sitesSt", e); } sitesMemo = [sig, st]; }
      sitesMemo[2] = t;
      return sitesMemo[1];
    }
    function sitesOn(H) { if (!sitesOk()) return false; var st = sitesSt(); return st.drawn || (!st.hidden && !!H && H.kept()); }
    function sitesSet(on, H) {
      if (!sitesOk() || !H || sitesOn(H) === on) return false;
      var st = sitesSt();
      if (!st.drawn && !st.hidden) { H.keep(on); return true; }
      try { var t2 = sbJs.graphmlSites(shared.text, on); } catch (e) { return false; }
      return H.commit(t2, { name: on ? 'sites shown' : 'sites hidden' });
    }
    // GraphML's format object (state.js formats): the GraphML edited is the file itself
    function graphmlFormat() {
      return { name: 'graphml', pasteNo: function (c) { return c && c.fmt !== 'graphml' ? 'Copy-paste works between maps of the same format.' : 'Not pasted (this page edits the layout only).'; }, textClip: true, load: yr, engineCd: false, now: gFile, nowEd: function () { return shared.text; }, ownFrame: false, live: function () { return liveY; }, mainLines: false, afView: true, stacks: true, insets: true, fileType: { description: 'yEd GraphML', accept: { 'application/xml': ['.graphml'] } }, stackComp: function (t, id) { return sbJs && sbJs.stack ? sbJs.stack(t, id) : t; }, square: function () { return null; }, beside: function () { return null; },
        beads: function () { return 'outline'; },   // a process put on its line (Process on its line, experimental; core.js m2EditTurn), a style property of the node, its two lines ending on its level box's outline
        bends: function () { return true; },   // a line's bends sharp or rounded (yEd's smoothed), line by line
        // Make a circle's circles, kept in the file as a property of the graph (sbgn_edit graphmlCircles, setGraphmlCircles), so
        // an undo step carries them and yEd keeps them; read once per file text
        circles: { read: function () {
          var t = shared.text;
          if (!t || !sbJs || !sbJs.graphmlCircles) return [];
          if (circMemo && circMemo[2] === t) return JSON.parse(circMemo[1]);   // the same text: no scan of it (a large map's every paint)
          var key = t.indexOf('attr.name="Circles"') < 0 ? null : t.match(/<key\s(?=[^>]*attr\.name="Circles")(?=[^>]*for="graph")[^>]*\sid="([^"]+)"/);
          var at = key ? t.indexOf('key="' + key[1] + '"', t.indexOf('<graph')) : -1, k = at < 0 ? '' : t.slice(at, t.indexOf('</data>', at));   // the property's text alone: a change elsewhere reads nothing again
          if (!k) { circMemo = ['', '[]', t]; return []; }
          if (!circMemo || circMemo[0] !== k) { try { circMemo = [k, JSON.stringify(sbJs.graphmlCircles(t))]; } catch (e) { circMemo = [k, '[]']; } }
          circMemo[2] = t;
          return JSON.parse(circMemo[1]);
        }, write: function (L, setText) {   // setText: the editor's writer of the map's text (core.js); a file the engine cannot write into kept as it is
          if (!shared.text || !sbJs || !sbJs.setGraphmlCircles) return;
          try { var t = sbJs.setGraphmlCircles(shared.text, L.map(function (c) { var o = { id: c.id, x: c.x, y: c.y, r: c.r, m: c.m }; if (c.step > 0) o.step = c.step; return o; })); } catch (e) { return; }
          setText(t);
        }, clip: function (t, covered) { return sbJs && sbJs.clipCircles ? sbJs.clipCircles(sbJs.graphmlCircles(t), covered) : []; },   // the circles a copy takes (sbgn_edit clipCircles)
        paste: function (t, CL, ids, dx, dy) { return CL && CL.length && sbJs ? sbJs.setGraphmlCircles(t, sbJs.pasteCircles(sbJs.graphmlCircles(t), CL, ids, dx, dy)) : t; } },   // and written on the pasted ids
        // edited as it is, but for lines at complex members put right (sbgn_edit.membersOut), said once the map is drawn and
        // written at the next save; at once when the engine is loaded, else once it is
        open: function (t, g0, still) {
          var fix = function () {   // a file the engine cannot read, or an engine without it: edited as it is, as before
            try { var mo = sbJs && sbJs.membersOut ? sbJs.membersOut(t) : null; } catch (e) { mo = null; }
            var t1 = mo && mo.said.length ? mo.text : t;
            try { if (sbJs && sbJs.graphmlCirclesCheck) t1 = sbJs.graphmlCirclesCheck(t1); } catch (e) { failed("graphml.js fix", e); }   // a circle of Make a circle that no longer fits (another tool moved a member or a line): dropped (a member off its rail let go), written at the next save
            t1 = turnBack(t1);   // its processes turned back on their circles and lines, the circle's lines laid along it (the file holds them level)
            return mo && mo.said.length ? { g: t1, t: t1, t0: t, said: sbJs.membersSaid(mo.said), redraw: true } : t1 !== t ? { g: t1, t: t1, t0: t } : { g: t, t: t };
          };
          return sbJs ? fix() : sbpy().then(function () { return still && !still() ? null : fix(); }, function () { return still && !still() ? null : { g: t, t: t }; });
        },
        drawOwn: function (t) { var no = noLayout(t); if (no) return Promise.reject(new Error(no)); return yr().then(function () { return sbpy().catch(function (e) { failed("graphml.js drawOwn", e); }); }).then(function () { return window.yrender.stamp(window.yrender.render(turnBack(t), { classes: true, groups: true, sbgn: false }).svg); }); },   // a reader's own map drawn for the list (core.js drawText), as the build draws
        renderer: function () { return window.yrender || null; },   // the renderer its drawings are made by, once loaded
        ahead: { load: yr },   // the read-ahead: the renderer; the file is edited as it is
        reads: function (t) { return /<graphml[\s>]/.test(t.slice(0, 3000)); },
        entry: function (m) { var d = m && m.downloads && m.downloads[0]; return !!(d && d.label === 'GraphML'); },
        kind: function (n) { return n.shape && n.shape.kind || null; },   // a node's shape
        lineKind: function (e) { return e.arr.slice().sort().join(' '); },   // a line's arrowheads, whichever end the file draws from
        sites: { ok: sitesOk, on: sitesOn, set: sitesSet, full: function () { return null; }, typed: function () {} },   // Show sites, the map's row (create.js sitesRow); no state variable typed here (create.js, its double click)
        noMake: 'No new node can be made in a yEd file here; add nodes in yEd.',   // no palette: said in the Edit window (create.js makeNote)
        nameable: function () { return !!sbJs; } };   // any node's label, written by the engine
    }
    export { graphmlFormat, noLayout };
