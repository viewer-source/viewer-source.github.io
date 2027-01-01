// refusals: the editor's words for a file it does not open, one master for the editor (editor/src/graphml.js, sbgn.js)
// and the test files' runner (tests/test-files/draw.js), so the runner checks the editor's own words. Under Node and in
// the page; it imports nothing.
//   noLayout(text) -> 'a GraphML file with no layout: lay it out in yEd and save it again' for a GraphML file with no yEd namespace (Cytoscape, Gephi and
//     NetworkX write nodes and edges only: nothing in it says where to draw), else null
//   erMap(text) -> what is said of an SBGN-ML map in the Entity Relationship language (libsbgn 0.2's language attribute,
//     or 0.3's version naming sbgn.er), else null (the editor asks it only when the reader drew nothing)
//   sbgnml(message) -> why an SBGN-ML file cannot be drawn, from the reader's error (sbgnml_read.js keeps the converter's
//     Python wording, which says nothing to a person); a message already in words is given as it is
(function (root) {
  'use strict';
  var api = {
    noLayout: function (t) { return /<graphml[\s>]/.test(t.slice(0, 3000)) && !/yworks\.com/.test(t.slice(0, 5000)) ? 'a GraphML file with no layout: lay it out in yEd and save it again' : null; },
    erMap: function (t) { var h = t.slice(0, 5000); return /<([\w.-]+:)?map\s[^>]*language\s*=\s*["']entity relationship/.test(h) || /<([\w.-]+:)?map\s[^>]*version\s*=\s*["'][^"']*sbgn\.er\./.test(h) ? 'Entity Relationship maps are not read; Process Description and Activity Flow are' : null; },
    sbgnml: function (m) {
      m = String(m);
      if (/^could not convert string to float: /.test(m)) return 'a position or size is not a number';
      if (/NoneType|^(TypeError|AttributeError|KeyError|IndexError|ValueError)\b/.test(m)) return 'a glyph or arc lacks its class, id or box (SBGN-ML requires them)';
      return m;
    }
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.refusals = api;
})(typeof window !== 'undefined' ? window : globalThis);
