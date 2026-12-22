// A colour and a width set on an SBGN-ML line whose arc has no id (libSBGN's schema asks for one; some files have
// none): the editor sets them on its GraphML (recolour, rewidth), then s2 = write(s, g2), the file saved. Checks:
//   1. the arc is given an id of its own in s2, not taken by any element, and the style names it (never "null");
//   2. the reader reads s2 back with that colour and width;
//   3. write(s, g2) twice gives the same text (each save starts from the file as opened); write(s2, conv(s2)) is s2;
//   4. a plain save (nothing set on the line) leaves the file as it was, no id added;
//   5. the line set back to black and 1 writes no id and no style.
//   node tests/sbgn-line-no-id.js
var path = require('path'), here = path.join(__dirname, '..'), RB = require('./lib/readback.js');
var se = require(path.join(here, 'renderers/converter/sbgn_edit.js')), DP = require('@xmldom/xmldom').DOMParser, opt = { DOMParser: DP };
var bad = 0;
function ok(what, v, more) { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + what + (more && !v ? '  ' + more : '')); }
function edges(g) { var es = new DP().parseFromString(g, 'application/xml').getElementsByTagName('edge'), o = []; for (var i = 0; i < es.length; i++) o.push(es[i]); return o; }
function look(e) { var ls = e.getElementsByTagName('y:LineStyle')[0]; return ls.getAttribute('color') + ' ' + ls.getAttribute('width'); }
function glyph(c, i, x, y, w, h, p) { return '    <glyph class="' + c + '" id="' + i + '"><bbox x="' + x + '" y="' + y + '" w="' + w + '" h="' + h + '"/>' + (p || '') + '</glyph>\n'; }
var S = '<?xml version="1.0" encoding="UTF-8"?>\n<sbgn xmlns="http://sbgn.org/libsbgn/0.3">\n  <map language="process description">\n' + glyph('macromolecule', 'A', 20, 50, 80, 40) +
  glyph('process', 'P', 250, 60, 20, 20, '<port id="P.1" x="240" y="70"/><port id="P.2" x="280" y="70"/>') + glyph('macromolecule', 'B', 400, 50, 80, 40) +
  '    <arc class="consumption" id="c" source="A" target="P.1">\n      <start x="100" y="60"/>\n      <end x="240" y="70"/>\n    </arc>\n' +
  '    <arc class="production" source="P.2" target="B">\n      <start x="280" y="70"/>\n      <end x="400" y="70"/>\n    </arc>\n  </map>\n</sbgn>\n';
var g = RB.graphml(S), noId = edges(g).filter(function (e) { return !/^c$/.test(e.getAttribute('id')); })[0].getAttribute('id');
ok('a plain save leaves the file as it was', se.write(S, g, opt) === S);
var g2 = se.recolour(se.rewidth(g, noId, 3, opt), noId, '#FF0000', opt), s2 = se.write(S, g2, opt);
var arc = (s2.match(/<arc class="production"[^>]*>/) || [''])[0], id = (arc.match(/\sid="([^"]*)"/) || [])[1];
ok('the line is given an id', !!id && id !== 'null', arc);
ok('the id is taken by no other element', id && s2.split('id="' + id + '"').length === 2);
ok('no style names "null"', !/idList="[^"]*\bnull\b/.test(s2), (s2.match(/idList="[^"]*"/g) || []).join(' '));
ok('a style names the line', id && new RegExp('idList="(?:[^"]* )?' + id + '(?: [^"]*)?"').test(s2));
var b2 = RB.graphml(s2), e2 = edges(b2).filter(function (e) { return e.getAttribute('id') === id; })[0];
ok('read back with its colour and width', e2 && look(e2) === '#FF0000 3.0', e2 && look(e2));
ok('the other line keeps its look', look(edges(b2).filter(function (e) { return e.getAttribute('id') === 'c'; })[0]) === '#000000 1.0');
ok('the same save twice writes the same text', se.write(S, g2, opt) === s2);
ok('the written file is stable', se.write(s2, b2, opt) === s2);
var g3 = se.recolour(se.rewidth(g2, noId, 1, opt), noId, null, opt);
ok('set back to black and 1: the file as it was', se.write(S, g3, opt) === S);
console.log(bad ? bad + ' WRONG' : 'all ok');
process.exit(bad ? 1 : 0);
