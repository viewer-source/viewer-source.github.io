// The read-ahead's worker (book/loading-order.md, step 3): sbgn_edit's reading and writing of an SBGN-ML map, the
// longest steps of making a map ready to edit, run here, off the page's thread, so a click while they run is not kept
// waiting. Built into renderers/converter/sbgn_worker.js by editor/build.js, with the XML parser the build and the checks use in Node
// (@xmldom/xmldom), as a worker has no DOMParser of its own. The page sends sbgn_edit's address once ({ load }), then
// calls ({ id, fn, args }) answered with { id, out } or { id, err }; a call that fails here is made again on the page.
import { DOMParser, XMLSerializer } from '@xmldom/xmldom';

// a failure handled here noted where tests read it (self.__failures; release/empty-handlers.js)
function failed(where, e) { var l = self.__failures || (self.__failures = []); if (l.length < 500) l.push({ where: where, at: Date.now(), what: String(e && e.message ? (e.name || 'Error') + ': ' + e.message : e).slice(0, 300) }); }
self.DOMParser = DOMParser;
self.XMLSerializer = XMLSerializer;
var se = null;
// gml: the GraphML of a text as the editor reads it (sbgn.js sbGraphml: the glyphs of one id renamed first)
var OWN = { gml: function (t, base) { return se.graphml(se.unique ? se.unique(t, base) : t, base); } };
self.onmessage = function (e) {
  var m = e.data;
  if (m.load) {
    try { importScripts(m.load); se = self.sbgn_edit || null; } catch (x) { se = null; }
    if (m.read) try { importScripts(m.read); } catch (x) { failed("sbgn.js top", x); }   // the editor's reader, for iconsBack (else iconsBack leaves the GraphML as it is)
    self.postMessage({ id: 0, ok: !!se });
    return;
  }
  try {
    if (!se) throw new Error('sbgn_edit not loaded');
    var f = OWN[m.fn] || se[m.fn];
    if (typeof f !== 'function') throw new Error('no ' + m.fn);
    self.postMessage({ id: m.id, out: f.apply(null, m.args) });
  } catch (x) {
    self.postMessage({ id: m.id, err: String(x && x.message || x) });
  }
};
