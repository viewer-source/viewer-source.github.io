// Gradient fills an SBGN-ML file already has: drawn, kept through a save, replaced only where a fill is changed.
// A linear gradient's first and last stop are the GraphML's y:Fill color and color2 (the converter's sbgnml.read,
// sbgnml_read here), drawn by yrender from the shape's top left corner to its bottom right; a radial one is its middle
// colour. Checks: the reader's GraphML; the editor reopens it the same and an unedited save changes nothing; every
// gradient shape drawn with its own definition (none with roles); a fill changed in Properties moves that glyph to a
// plain colour and leaves the gradient to the others; a gradient look given to another glyph takes the file's gradient
// (its style too, where that style states a font size); a GraphML color2 holding markup stays text.
//   node tests/gradients.js
var path = require('path'), here = path.join(__dirname, '..');
var rd = require(path.join(here, 'renderers/converter/sbgnml_read.js')), se = require(path.join(here, 'renderers/converter/sbgn_edit.js'));
var yr = require(path.join(here, 'renderers/yrender/yrender.js')), DP = require('@xmldom/xmldom').DOMParser, opt = { DOMParser: DP };
var S = '<?xml version="1.0" encoding="UTF-8"?>\n<sbgn xmlns="http://sbgn.org/libsbgn/0.3">\n  <map language="process description">\n' +
  '    <extension>\n      <renderInformation xmlns="http://www.sbml.org/sbml/level3/version1/render/version1" id="r">\n' +
  '        <listOfColorDefinitions>\n          <colorDefinition id="line" value="#00A5C8"/>\n          <colorDefinition id="end" value="#10b4d6"/>\n        </listOfColorDefinitions>\n' +
  '        <listOfGradientDefinitions>\n          <linearGradient id="lg" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="#E8F8FB"/><stop offset="100%" stop-color="end"/></linearGradient>\n' +
  '          <radialGradient id="rg"><stop offset="0%" stop-color="#FFFFFF"/><stop offset="100%" stop-color="#000000"/></radialGradient>\n        </listOfGradientDefinitions>\n' +
  '        <listOfStyles>\n          <style id="s1" idList="a b"><g stroke="line" fill="lg" stroke-width="1.5"/></style>\n          <style id="s2" idList="c"><g stroke="line" fill="rg" stroke-width="1.5"/></style>\n        </listOfStyles>\n' +
  '      </renderInformation>\n    </extension>\n' +
  '    <glyph class="macromolecule" id="a">\n      <label text="ChAT"/>\n      <bbox x="10" y="10" w="64" h="32"/>\n    </glyph>\n' +
  '    <glyph class="macromolecule" id="b">\n      <label text="AChE"/>\n      <bbox x="110" y="10" w="64" h="32"/>\n    </glyph>\n' +
  '    <glyph class="simple chemical" id="c">\n      <label text="ACh"/>\n      <bbox x="210" y="10" w="30" h="30"/>\n    </glyph>\n' +
  '  </map>\n</sbgn>\n';
var bad = 0;
function check(ok, what, why) { if (!ok) bad++; console.log((ok ? 'ok    ' : 'WRONG ') + what + (ok || !why ? '' : '  ' + why)); }
function fills(g) {   // node id -> its y:Fill color and color2
  var d = new DP().parseFromString(g, 'application/xml'), out = {};
  Array.prototype.forEach.call(d.getElementsByTagName('node'), function (n) {
    var f = n.getElementsByTagNameNS('http://www.yworks.com/xml/graphml', 'Fill')[0];
    out[n.getAttribute('id')] = f ? [f.getAttribute('color'), f.getAttribute('color2') || null] : null;
  });
  return out;
}
function wellFormed(svg) { var why = null; try { new DP({ onError: function (l, m) { if (l !== 'warning') why = m; } }).parseFromString(svg, 'image/svg+xml'); } catch (e) { why = e.message; } return why; }

var g = rd.graphml(S, opt).text, f = fills(g);
check(JSON.stringify([f.a, f.b, f.c]) === JSON.stringify([['#E8F8FB', '#10B4D6'], ['#E8F8FB', '#10B4D6'], ['#808080', null]]),
  'reader: a linear gradient as color and color2, a radial one its middle colour', JSON.stringify(f));
check(se.graphml(S, g, opt) === g, 'editor: the file reopened as the reader draws it');
check(se.write(S, g, opt) === S, 'editor: an unedited save changes nothing');
check(se.lookOf(new DP().parseFromString(g, 'application/xml').getElementsByTagNameNS('http://www.yworks.com/xml/graphml', 'ShapeNode')[0] ||
  new DP().parseFromString(g, 'application/xml').getElementsByTagNameNS('http://www.yworks.com/xml/graphml', 'GenericNode')[0]).fill === '#E8F8FB>#10B4D6', 'editor: a gradient\'s look is its two colours');

[['build', {}], ['editor', { classes: true, groups: true, sbgn: true }]].forEach(function (w) {
  var r = yr.render(g, Object.assign({}, opt, w[1])), svg = r.svg || '';
  var ids = (svg.match(/<linearGradient id="[^"]+"/g) || []).map(function (x) { return x.slice(20, -1); });
  var refs = (svg.match(/fill="url\(#[^)]+\)"/g) || []).map(function (x) { return x.slice(11, -2); });
  check(!r.errors.length && !wellFormed(svg) && ids.length === 2 && ids[0] !== ids[1] && refs.length === 2 && refs.every(function (x) { return ids.indexOf(x) >= 0; }) &&
    /gradientUnits="userSpaceOnUse" x1="10" y1="10" x2="74" y2="42"><stop offset="0" stop-color="#E8F8FB"\/><stop offset="1" stop-color="#10B4D6"\/>/.test(svg),
    w[0] + ': each gradient shape filled by its own definition, top left to bottom right', r.errors.join('; ') + ' ' + ids.join(','));
});
var rs = yr.render(g, Object.assign({}, opt, { roles: true })).svg || '';
check(rs && !/linearGradient|url\(#/.test(rs), 'roles: a gradient drawn in its role\'s colour');

var s2 = se.write(S, se.restyle(g, 'a', { fill: '#FF0000' }, opt), opt), f2 = fills(rd.graphml(s2, opt).text);
check(f2.a && f2.a[0] === '#FF0000' && !f2.a[1] && JSON.stringify(f2.b) === JSON.stringify(['#E8F8FB', '#10B4D6']) && /idList="b"/.test(s2) && /<linearGradient id="lg"/.test(s2),
  'a fill changed: that glyph plain, the gradient kept for the other', JSON.stringify(f2));
var s3 = se.write(S, se.restyle(g, 'c', { fill: '#E8F8FB>#10B4D6' }, opt), opt), f3 = fills(rd.graphml(s3, opt).text);
// the file's gradient style states no font size, so the glyph gets a style of its own that names the same gradient (a
// glyph joins only a style stating its size, tests/sbgn-style-font.js); with the size stated it joins that style
var grads = function (s) { return (s.match(/<(linear|radial)Gradient /g) || []).length; };
check(JSON.stringify(f3.c) === JSON.stringify(['#E8F8FB', '#10B4D6']) && /idList="a b"/.test(s3) && /<style id="[^"]+" idList="c">\s*<g [^>]*fill="lg"/.test(s3) && grads(s3) === grads(S) && !/colorDefinition id="color_e/.test(s3),
  'a gradient look given to another glyph: it takes the file\'s gradient, in a style of its own where the file\'s states no font size', JSON.stringify(f3.c));
var S4 = S.replace('fill="lg" stroke-width="1.5"/>', 'fill="lg" stroke-width="1.5" font-size="11"/>'), g4 = rd.graphml(S4, opt).text;
var s4 = se.write(S4, se.restyle(g4, 'c', { fill: '#E8F8FB>#10B4D6' }, opt), opt), f4 = fills(rd.graphml(s4, opt).text);
check(JSON.stringify(f4.c) === JSON.stringify(['#E8F8FB', '#10B4D6']) && /idList="a b c"/.test(s4) && grads(s4) === grads(S4) && !/colorDefinition id="color_e/.test(s4),
  'a gradient look given to another glyph: it joins the file\'s gradient style when that style states its font size', JSON.stringify(f4.c));
var m = g.replace('color2="#10B4D6"', 'color2="&quot;&gt;&lt;b x"'), ms = yr.render(m, opt).svg || '';
check(ms && !wellFormed(ms) && !/"><b x/.test(ms), 'markup in a GraphML color2 stays text');
// a gradient named as a stroke: the middle colour, as the converter reads it; an unedited save changes nothing
var SS = S.replace('<style id="s2" idList="c"><g stroke="line" fill="rg"', '<style id="s2" idList="c"><g stroke="lg" fill="rg"'), gs = rd.graphml(SS, opt).text;
var ss = yr.render(se.graphml(SS, gs, opt), Object.assign({}, opt, { classes: true, groups: true, sbgn: true })).svg || '';
check(se.graphml(SS, gs, opt) === gs && se.write(SS, gs, opt) === SS && !/stroke="url\(/.test(ss) && /stroke="#7CD6E8"/.test(ss), 'a gradient as a border: its middle colour, nothing changed on a save');
// two gradients of the same end colours: a look change keeps the glyph's own
var S2 = S.replace('</listOfGradientDefinitions>', '<linearGradient id="lg2" x1="0%" y1="0%" x2="0%" y2="100%"><stop offset="0%" stop-color="#E8F8FB"/><stop offset="50%" stop-color="#FF0000"/><stop offset="100%" stop-color="end"/></linearGradient>\n        </listOfGradientDefinitions>')
  .replace('<style id="s1" idList="a b">', '<style id="s1" idList="a"><g stroke="line" fill="lg" stroke-width="1.5"/></style>\n          <style id="s3" idList="b">').replace('<g stroke="line" fill="lg" stroke-width="1.5"/></style>\n          <style id="s2"', '<g stroke="line" fill="lg2" stroke-width="1.5"/></style>\n          <style id="s2"');
var g2 = rd.graphml(S2, opt).text, s4 = se.write(S2, se.restyle(g2, 'b', { line: '#FF0000' }, opt), opt);
check(se.write(S2, g2, opt) === S2 && /fill="lg2"[^>]*\/>\s*<\/style>/.test(s4.slice(s4.indexOf('idList="b"'))) && !/idList="a b"/.test(s4), 'a border changed on a glyph of a second gradient with the same ends: it keeps its own');
// a gradient look where the file has none: one colour, in the defaults and in the file
var s5 = se.write(S, se.restyle(g, 'c', { fill: '#AA0000>#0000AA' }, opt), opt);
check(se.flat('#E8F8FB>#10B4D6') === '#7CD6E8' && /value="#550055"/.test(s5), 'a gradient the file lacks: written and kept as its middle colour');
process.exit(bad ? 1 : 0);
