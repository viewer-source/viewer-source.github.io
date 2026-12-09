// A submap is drawn after the compartments and before every other node, so its white fill never covers the glyphs
// inside it (an expanded submap), whichever order the file gives them (yrender rules.md, svg). One map in both orders,
// every way of drawing.
//   node tests/submap-under.js
var path = require('path'), here = path.join(__dirname, '..');
var yr = require(path.join(here, 'renderers/yrender/yrender.js')), sr = require(path.join(here, 'renderers/converter/sbgnml_read.js'));
var DP = require('@xmldom/xmldom').DOMParser;
var sub = '<glyph class="submap" id="s1"><label text="MAPK cascade"/><bbox x="0" y="0" w="300" h="200"/></glyph>';
var com = '<glyph class="compartment" id="c1"><label text="cytosol"/><bbox x="-40" y="-40" w="400" h="300"/></glyph>';
var gs = '<glyph class="macromolecule" id="g1"><label text="RAF"/><bbox x="40" y="60" w="60" h="40"/></glyph>' +
  '<glyph class="macromolecule" id="g2"><label text="MEK"/><bbox x="180" y="60" w="60" h="40"/></glyph>';
var file = function (body) { return '<?xml version="1.0" encoding="UTF-8"?><sbgn xmlns="http://sbgn.org/libsbgn/0.3"><map language="process description">' + body + '</map></sbgn>'; };
var bad = 0, say = function (ok, what) { if (!ok) bad++; console.log((ok ? 'ok    ' : 'WRONG ') + what); };
[['submap first', com + sub + gs], ['submap last', gs + sub + com]].forEach(function (c) {
  var t = sr.graphml(file(c[1]), { DOMParser: DP }).text;
  [['build', {}], ['editor', { classes: true, groups: true }], ['sbgn', { classes: true, groups: true, sbgn: true }]].forEach(function (w) {
    var s = yr.render(t, Object.assign({ DOMParser: DP }, w[1])).svg, at = function (x) { return s.indexOf(x); };
    say(at('>cytosol<') >= 0 && at('>cytosol<') < at('>MAPK cascade<') && at('>MAPK cascade<') < at('>RAF<') && at('>MAPK cascade<') < at('>MEK<'),
      c[0] + ', ' + w[0] + ': compartment, then submap, then the glyphs inside it');
  });
});
process.exit(bad ? 1 : 0);
