import { shared } from './state.js';
import { liveY, yr } from './drawing.js';
import { sbJs, sbpy } from './engines.js';

    // ---------- the GraphML part (editor/src/graphml.js) ----------
    // A yEd GraphML file, edited as it is and drawn by the shared drawing (drawing.js).

    // a GraphML file with no yEd layout (no yEd namespace: Cytoscape, Gephi and NetworkX write nodes and edges only):
    // refused with this reason, whatever the way in, since nothing in it says where to draw; else null
    function noLayout(t) {
      return /<graphml[\s>]/.test(t.slice(0, 3000)) && !/yworks\.com/.test(t.slice(0, 5000)) ? 'a GraphML file with no layout' : null;
    }
    var circMemo;   // [text, its circles as JSON]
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
    // GraphML's format object (state.js formats): the GraphML edited is the file itself
    function graphmlFormat() {
      return { name: 'graphml', pasteNo: function (c) { return c && c.fmt !== 'graphml' ? 'Not pasted. Paste it into a map of the same format (' + c.said + ' to GraphML comes later).' : 'Not pasted. Untick Settings, Editing, Layout only to paste (Layout only changes the drawing alone).'; }, textClip: true, load: yr, engineCd: false, now: gFile, nowEd: function () { return shared.text; }, ownFrame: false, live: function () { return liveY; }, mainLines: false, afView: true, stacks: true, insets: true, fileType: { description: 'yEd GraphML', accept: { 'application/xml': ['.graphml'] } }, stackComp: function (t, id) { return sbJs && sbJs.stack ? sbJs.stack(t, id) : t; }, square: function () { return null; }, beside: function () { return null; },
        beads: function () { return 'outline'; },   // a process put on its line (Process on its line, experimental; core.js m2EditTurn), a style property of the node, its two lines ending on its level box's outline
        bends: function () { return true; },   // a line's bends sharp or rounded (yEd's smoothed), line by line
        // Make a circle's circles, kept in the file as a property of the graph (sbgn_edit graphmlCircles, setGraphmlCircles), so
        // an undo step carries them and yEd keeps them; read once per file text
        circles: { read: function () {
          var t = shared.text;
          if (!t || !sbJs || !sbJs.graphmlCircles) return [];
          var key = t.indexOf('attr.name="Circles"') < 0 ? null : t.match(/<key\s(?=[^>]*attr\.name="Circles")(?=[^>]*for="graph")[^>]*\sid="([^"]+)"/);
          var at = key ? t.indexOf('key="' + key[1] + '"', t.indexOf('<graph')) : -1, k = at < 0 ? '' : t.slice(at, t.indexOf('</data>', at));   // the property's text alone: a change elsewhere reads nothing again
          if (!k) return [];
          if (!circMemo || circMemo[0] !== k) { try { circMemo = [k, JSON.stringify(sbJs.graphmlCircles(t))]; } catch (e) { circMemo = [k, '[]']; } }
          return JSON.parse(circMemo[1]);
        }, write: function (L, setText) {   // setText: the editor's writer of the map's text (core.js); a file the engine cannot write into kept as it is
          if (!shared.text || !sbJs || !sbJs.setGraphmlCircles) return;
          try { var t = sbJs.setGraphmlCircles(shared.text, L.map(function (c) { return { id: c.id, x: c.x, y: c.y, r: c.r, m: c.m }; })); } catch (e) { return; }
          setText(t);
        } },
        // edited as it is, but for lines at complex members put right (sbgn_edit.membersOut), said once the map is drawn and
        // written at the next save; at once when the engine is loaded, else once it is
        open: function (t, g0, still) {
          var fix = function () {   // a file the engine cannot read, or an engine without it: edited as it is, as before
            try { var mo = sbJs && sbJs.membersOut ? sbJs.membersOut(t) : null; } catch (e) { mo = null; }
            var t1 = mo && mo.said.length ? mo.text : t;
            try { if (sbJs && sbJs.graphmlCirclesCheck) t1 = sbJs.graphmlCirclesCheck(t1); } catch (e) {}   // a circle of Make a circle that no longer fits (another tool moved a member or a line): dropped (a member off its rail let go), written at the next save
            t1 = turnBack(t1);   // its processes turned back on their circles and lines, the circle's lines laid along it (the file holds them level)
            return mo && mo.said.length ? { g: t1, t: t1, t0: t, said: sbJs.membersSaid(mo.said), redraw: true } : t1 !== t ? { g: t1, t: t1, t0: t } : { g: t, t: t };
          };
          return sbJs ? fix() : sbpy().then(function () { return still && !still() ? null : fix(); }, function () { return still && !still() ? null : { g: t, t: t }; });
        },
        drawOwn: function (t) { var no = noLayout(t); if (no) return Promise.reject(new Error(no)); return yr().then(function () { return sbpy().catch(function () {}); }).then(function () { return window.yrender.stamp(window.yrender.render(turnBack(t), { classes: true, groups: true, sbgn: false }).svg); }); },   // a reader's own map drawn for the list (core.js drawText), as the build draws
        renderer: function () { return window.yrender || null; },   // the renderer its drawings are made by, once loaded
        ahead: { load: yr },   // the read-ahead: the renderer; the file is edited as it is
        reads: function (t) { return /<graphml[\s>]/.test(t.slice(0, 3000)); },
        entry: function (m) { var d = m && m.downloads && m.downloads[0]; return !!(d && d.label === 'GraphML'); },
        kind: function (n) { return n.shape && n.shape.kind || null; },   // a node's shape
        nameable: function () { return !!sbJs; } };   // any node's label, written by the engine
    }
    export { graphmlFormat, noLayout };
