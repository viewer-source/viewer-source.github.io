import { V } from './state.js';
import { warn } from './core.js';
import { yr } from './drawing.js';

// a failure handled here noted where tests read it (self.__failures; release/empty-handlers.js)
function failed(where, e) { var l = self.__failures || (self.__failures = []); if (l.length < 500) l.push({ where: where, at: Date.now(), what: String(e && e.message ? (e.name || 'Error') + ': ' + e.message : e).slice(0, 300) }); }
    // ---------- the converter's engines in the browser (editor/src/engines.js) ----------
    // renderers/converter/sbgn_edit.js and sbml_edit.js (which uses it), loaded once a map is edited, whatever its format:
    // besides writing SBGN-ML and SBML, sbgn_edit's stacking and moveInto serve every map edited as GraphML. sbJs is
    // sbgn_edit once loaded; sbScript loads another of the converter's scripts (sbgn.js loads sbgnml_read with it).
    var sbp, sbJs;
    function __run1() {   // run at start, in order (__start)
    sbp = null, sbJs = null;   // the engines loading, loaded
    }
    function sbScript(name, dir) {   // dir: the renderers' folder, converter/ unless named
      return new Promise(function (res, rej) {
        if (window[name]) return res();
        var s = document.createElement('script');
        s.src = V.renderers + (dir || 'converter/') + name + '.js' + (V.codeVer ? V.codeVer((dir || 'converter/') + name + '.js') : V.build); s.onload = res; s.onerror = function () { rej(name + ' not found'); };
        document.head.appendChild(s);
      });
    }
    function sbpy(quiet) {   // sbgn_edit.js, sbml_edit.js (which uses it), then the yEd renderer; quiet: a load in the background, its failure said only to a caller that asked for it since
      if (sbp) { if (!quiet) sbp.asked = true; return sbp; }
      var p = sbp = sbScript('sbgn_edit').then(function () { return sbScript('sbml_edit').catch(function (e) { failed("engines.js sbpy", e); }); }).then(yr).then(function () { sbJs = window.sbgn_edit; return sbJs; });   // a copy without sbml_edit keeps SBGN-ML
      p.asked = !quiet;
      p.catch(function (e) { if (sbp === p) sbp = null; if (p.asked) warn('Part of the editor did not load. Reload the page (engine).'); console.warn(e); });
      return p;
    }
    export function __start() { __run1(); }   // the part's statements, in their order
    export { sbJs, sbScript, sbpy };
