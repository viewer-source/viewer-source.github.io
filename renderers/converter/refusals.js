// refusals: the editor's words for a file it does not open, one master for the editor (editor/src/graphml.js, sbgn.js)
// and the test files' runner (tests/test-files/draw.js), so the runner checks the editor's own words. Under Node and in
// the page; it imports nothing.
//   noLayout(text) -> 'a GraphML file with no layout' for a GraphML file with no yEd namespace (Cytoscape, Gephi and
//     NetworkX write nodes and edges only: nothing in it says where to draw), else null
//   erMap(text) -> 'an Entity Relationship map, not read yet' for an SBGN-ML map in that language, else null (the editor
//     asks it only when the reader drew nothing)
(function (root) {
  'use strict';
  var api = {
    noLayout: function (t) { return /<graphml[\s>]/.test(t.slice(0, 3000)) && !/yworks\.com/.test(t.slice(0, 5000)) ? 'a GraphML file with no layout' : null; },
    erMap: function (t) { return /<([\w.-]+:)?map\s[^>]*language\s*=\s*["']entity relationship/.test(t.slice(0, 5000)) ? 'an Entity Relationship map, not read yet' : null; }
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.refusals = api;
})(typeof window !== 'undefined' ? window : globalThis);
