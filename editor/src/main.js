// The editor's entry: the viewer loads the built editor.js (editor/build.js bundles this file and what it imports) once
// its style turns --m2-edit on, and calls window.m2Editor with V. The parts start in this order.
import { V, addFormats, plant, setV, stateNow } from './state.js';
import { __start as start_core, graphmlOf } from './core.js';
import { __start as start_live } from './live.js';
import { __start as start_drawing } from './drawing.js';
import { __start as start_celldesigner } from './celldesigner.js';
import { __start as start_engines, sbJs, sbpy, sbScript } from './engines.js';
import { __start as start_sbgn } from './sbgn.js';
import { __start as start_create } from './create.js';
import { __start as start_cdcreate } from './cdcreate.js';
import { __start as start_sbcreate } from './sbcreate.js';
import { __start as start_help } from './help.js';
import { __start as start_own } from './own.js';
import { __start as start_circles } from './circles.js';
import { workWaiting, aheadSoon, away, between, buttons, chooseFolder, layout, map, on, paint, picWait, repo, sendWaiting, shown, stop, syncFolder, token, unkeep } from './core.js';
import { cdFormat, cdJs, cdKept, cdMap, cdpy, cdShown, warmUp } from './celldesigner.js';
import { graphmlFormat } from './graphml.js';
import { sbFormat, sbMap } from './sbgn.js';
import { own } from './own.js';
import { shared } from './state.js';
import { registry } from './tools.js';

// the code every map's editing runs (sbgn_edit, sbml_edit, the renderer, the layout tools), loaded and run in the first idle
// moment once the editor is in, where the Edit tab is, so pressing Edit waits on no script; a CellDesigner map's own
// scripts come with its read-ahead (warmUp)
function engines() {
  var done = function () { if (V.codeIn) V.codeIn(); };   // the viewer's other maps come once this code is in (atlas-app.html restNow)
  (V.pressed ? function (f) { f(); } : window.requestIdleCallback || function (f) { setTimeout(f, 0); })(function () {   // Edit pressed and waiting: at once
    var eb = document.querySelector('#m2-rail .m2-ri[data-win="edit"]');
    if (!eb || !eb.offsetParent || (V.lean && !V.pressed)) return done();   // a lean connection: at the press (ready)
    Promise.all([sbpy(true), layout(true)]).then(done, done);   // quiet: offline or a script missing, nothing is said until Edit asks for it
  }, { timeout: 3000 });
}
// what editing the map shown waits on: the drawing code, the layout tools and the map's own reader (an SBGN-ML or SBML
// map's sbgnml_read, as sbgn.js sbReader asks for it; a CellDesigner map's scripts);
// the page opens a window pressed early once these are in (atlas-app.html editEarly); a failure is said by editing itself
function ready() {
  var all = [sbpy(true), layout(true)];
  if (cdMap(V.current)) all.push(cdpy());
  if (sbMap(V.current)) all.push(sbScript('sbgnml_read'));
  return Promise.all(all.map(function (p) { return p.catch(function () {}); }));
}
function readyNow() { return !!sbJs && !!window.layout && !!window.yrender && (!cdMap(V.current) || !!cdJs) && (!sbMap(V.current) || !!window.sbgnml_read); }
window.m2Editor = function (v) {
    addFormats({ graphml: graphmlFormat(), cd: cdFormat(), sb: sbFormat() });   // before setV: the map's F starts as GraphML's
    setV(v);
    window.m2EditState = function () { var s = stateNow(); s.cdKept = cdKept(); return s; };   // the editor's shared fields by lifetime and the map whose CellDesigner document is kept, read by the tests (tests/map-switch.js)
    window.m2EditPlant = plant;   // the tests' values put into the map's fields before a switch (tests/map-switch.js)
    start_core();
    start_live();
    start_drawing();
    start_celldesigner();
    start_engines();
    start_sbgn();
    start_create();
    start_cdcreate();
    start_sbcreate();
    start_help();
    start_own();
    start_circles();
    var tools = registry();   // tools' commands for the map shown (tools.js); a run is handed the map, its text and add, a new map under it (own.js fromTool)
    var shownMap = function () { var m = v.current; return m ? { id: m.id, name: own.tool.name(m.id), kind: own.tool.kind(m.id) } : null; };
    window.m2Tools = {
      register: tools.register,
      forMap: function () { var m = shownMap(); return m ? tools.forMap(m) : []; },
      run: function (id) {
        var m = shownMap();
        if (!m) return Promise.reject(new Error('no map is shown'));
        return tools.run(id, m, { map: m, text: function () { return own.tool.text(m.id); }, add: function (t, name) { return own.tool.add(m.id, t, name || m.name + ' (' + tools.label(id) + ')'); } });
      }
    };
    // for tests/editable-rule.js: every map of the list, the page's rule beside the formats' own answer
    window.m2EditJudge = function () { return (v.maps || []).map(function (m) { var w = (v.workOf && v.workOf(m)) || m; return [m.id, v.editable(m), !w.binned && !!graphmlOf(w)]; }); };
    buttons();
    engines();
    aheadSoon();
    syncFolder();   // the reader's folder read for the list of own maps, when the browser still allows it
    sendWaiting();   // saves left in the outbox (a send that failed, the last visit) sent now
    if (v.current) setTimeout(shown, 0);   // the Edit window already open (a reload in edit mode, or opened while this loaded): editing starts
    return { fresh: function () { shared.redo = []; shared.listAhead = []; }, paint: paint, away: away, unkeep: unkeep, chooseFolder: chooseFolder, own: own, hasToken: function () { return !!(repo() && token()); }, leaving: function (m) { if (on && m !== map) { shared.switching = true; if (v.grid.classList.contains('m2-win-edit')) between(true); try { stop(); } finally { shared.switching = false; } } }, left: function (m) { cdShown(m && m.id); if (on && m !== map) stop(); buttons(); setTimeout(shown, 0); warmUp(); engines(); aheadSoon(); }, ready: ready, readyNow: readyNow, pictured: function (failed) { if (picWait) shown(!!failed); }, judge: buttons, again: function () { if (!on && workWaiting()) setTimeout(shown, 0); } };   // judge: the Edit tab weighed again (a public version's working map known later)
};
