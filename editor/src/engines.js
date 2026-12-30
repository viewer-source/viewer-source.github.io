import { V } from './state.js';
import { warn } from './core.js';
import { yr } from './drawing.js';

    // ---------- the converter's engines in the browser (editor/src/engines.js) ----------
    // renderers/converter/sbgn_edit.js and sbml_edit.js (which uses it), loaded once a map is edited, whatever its format:
    // besides writing SBGN-ML and SBML, sbgn_edit's stacking and moveInto serve every map edited as GraphML. sbJs is
    // sbgn_edit once loaded; sbScript loads another of the converter's scripts (sbgn.js loads sbgnml_read with it).
    var sbp, sbJs;
    function __run1() {   // run at start, in order (__start)
    sbp = null, sbJs = null;   // the engines loading, loaded
    }
    function sbScript(name, dir, ordered) {   // dir: the renderers' folder, converter/ unless named; ordered: fetched beside the others asked so, run in the order asked (a script reading one asked before it)
      return new Promise(function (res, rej) {
        if (window[name]) return res();
        var s = document.createElement('script');
        if (ordered) s.async = false;
        s.src = V.renderers + (dir || 'converter/') + name + '.js' + V.build; s.onload = res; s.onerror = function () { rej(name + ' not found'); };
        document.head.appendChild(s);
      });
    }
    function sbpy(quiet) {   // sbgn_edit.js, sbml_edit.js (which reads it as it runs) and the yEd renderer, fetched side by side; quiet: a load in the background, its failure said only to a caller that asked for it since
      if (sbp) { if (!quiet) sbp.asked = true; return sbp; }
      var se = sbScript('sbgn_edit', 0, true), sm = sbScript('sbml_edit', 0, true).catch(function () {});   // a copy without sbml_edit keeps SBGN-ML
      var p = sbp = Promise.all([se, sm, yr()]).then(function () { sbJs = window.sbgn_edit; return sbJs; });
      p.asked = !quiet;
      p.catch(function (e) { if (sbp === p) sbp = null; if (p.asked) warn('Part of the editor did not load (engine). Reload the page.'); console.warn(e); });
      return p;
    }
    export function __start() { __run1(); }   // the part's statements, in their order
    export { sbJs, sbScript, sbpy };
