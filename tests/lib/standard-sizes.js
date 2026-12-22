// An SBGN-ML map's text at the standard sizes, as the editor's Standard sizes makes it: sbgn_edit.js standardSizes, the one
// master of the rule, then every complex repacked round its members as Repack all complexes does (renderers/layout/
// layout.js tidy pack on the file's GraphML, written back by sbgn_edit write). With no browser: what the tests expect.
//   require: standard(text) -> { text, f, packed (the repack's changed numbers) }
var path = require('path'), viewer = path.join(__dirname, '..', '..');
var se = require(path.join(viewer, 'renderers/converter/sbgn_edit.js')), sr = require(path.join(viewer, 'renderers/converter/sbgnml_read.js'));
var lay = require(path.join(viewer, 'renderers/layout/layout.js')), DP = require('@xmldom/xmldom').DOMParser, opt = { DOMParser: DP };
function standard(text) {
  var r = se.standardSizes(text, opt), t = r.text;
  if (!/class="complex( multimer)?"/.test(t)) return { text: t, f: r.f, packed: 0 };
  var g = se.graphml(t, sr.graphml(t, opt).text, opt), p = lay.tidy(g, 'pack', [], false, opt);
  return p[1] > 0 ? { text: se.write(t, p[0], opt), f: r.f, packed: p[1] } : { text: t, f: r.f, packed: 0 };
}
module.exports = { standard: standard };
