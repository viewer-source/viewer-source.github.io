// State variables and units of information take their glyph's border colour on an SBGN-ML map, and its name colour
// for their text, or the border colour where the name would not show on their white fill (yrender iconSvg, actUnit,
// unitText): a red macromolecule with a blue name, its state variable and unit drawn red with blue text, their fill
// white; a white name on a dark fill gives black text in a black-bordered unit (CaMKII); an orange border with a black
// name keeps black text (nAChR); a white name in a pale yellow border, black text; an orange name and border (2 to 1), orange text;
// an activity's unit the same; a state variable with a style of its own in the file keeps it.   node tests/sv-colours.js
var fs = require('fs'), path = require('path'), V = path.join(__dirname, '..') + '/';
var { DOMParser } = require(V + 'node_modules/@xmldom/xmldom');
var read = require(V + 'renderers/converter/sbgnml_read.js'), Y = require(V + 'renderers/yrender/yrender.js');
var bad = 0, ok = function (what, v, more) { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + what + (v ? '' : '  ' + (more || ''))); };
function map(lang, glyphs, styles) {
  return '<?xml version="1.0" encoding="UTF-8"?><sbgn xmlns="http://sbgn.org/libsbgn/0.3" xmlns:render="http://www.sbml.org/sbml/level3/version1/render/version1"><map id="m" language="' + lang + '"><extension>' +
    '<render:renderInformation id="r"><render:listOfColorDefinitions><render:colorDefinition id="red" value="#cc0000"/><render:colorDefinition id="blue" value="#0000cc"/>' +
    '<render:colorDefinition id="white" value="#ffffff"/><render:colorDefinition id="green" value="#00aa00"/></render:listOfColorDefinitions><render:listOfStyles>' + styles + '</render:listOfStyles></render:renderInformation></extension>' + glyphs + '</map></sbgn>';
}
function svg(t) { return Y.render(read.graphml(t, { DOMParser }).text, { DOMParser, sbgn: true }).svg; }
var pd = map('process description',
  '<glyph id="a" class="macromolecule"><label text="RAF"/><bbox x="100" y="100" w="80" h="40"/>' +
  '<glyph id="sv" class="state variable"><state value="P" variable="S"/><bbox x="90" y="92" w="20" h="16"/></glyph>' +
  '<glyph id="u" class="unit of information"><label text="mt:prot"/><bbox x="150" y="92" w="34" h="14"/></glyph></glyph>' +
  '<glyph id="b" class="macromolecule"><label text="MEK"/><bbox x="300" y="100" w="80" h="40"/>' +
  '<glyph id="sv2" class="state variable"><state value="P"/><bbox x="290" y="92" w="20" h="16"/></glyph></glyph>',
  '<render:style id="s1" idList="a"><render:g fill="white" stroke="red" stroke-width="2" font-color="blue"/></render:style>' +
  '<render:style id="s2" idList="b"><render:g fill="white" stroke="red" stroke-width="2"/></render:style>' +
  '<render:style id="s3" idList="sv2"><render:g fill="white" stroke="green" stroke-width="1"/></render:style>');
var s = svg(pd);
var texts = function (word) { return (s.match(new RegExp('<text[^>]*>' + word + '</text>', 'g')) || []); };
ok('the name drawn blue', texts('RAF').some(function (x) { return /fill="#0000cc"/i.test(x); }), texts('RAF').join(' '));
ok('state variable text blue', texts('P@S').some(function (x) { return /fill="#0000cc"/i.test(x); }), texts('P@S').join(' '));   // drawn value@variable
ok('unit text blue', texts('mt:prot').some(function (x) { return /fill="#0000cc"/i.test(x); }), texts('mt:prot').join(' '));
var red = (s.match(/<path[^>]*stroke="#cc0000"[^>]*>/gi) || []).length;
ok('glyph, state variable and unit outlines red (at least 3 for RAF, 1 for MEK)', red >= 4, red + ' red outlines');
ok('the fill of state variables stays white, never the border colour', !/fill="#cc0000"/i.test(s));
ok('a state variable styled on its own in the file keeps its own outline (an icon\'s own look, iconProps)', /<path[^>]*stroke="#00aa00"/i.test(s));
var af = map('activity flow',
  '<glyph id="c" class="biological activity"><label text="ERK"/><glyph id="cu" class="unit of information"><label text="mt:prot"/><entity name="macromolecule"/><bbox x="130" y="92" w="34" h="14"/></glyph><bbox x="100" y="100" w="80" h="40"/></glyph>',
  '<render:style id="s1" idList="c"><render:g fill="white" stroke="red" stroke-width="2" font-color="blue"/></render:style>');
s = svg(af);
ok('an activity\'s unit text blue', texts('mt:prot').some(function (x) { return /fill="#0000cc"/i.test(x); }), texts('mt:prot').join(' '));
ok('an activity\'s unit outline red', (s.match(/stroke="#cc0000"/gi) || []).length >= 2);
var dark = map('process description',
  '<glyph id="d" class="macromolecule"><label text="CaMKII"/><bbox x="100" y="100" w="80" h="40"/>' +
  '<glyph id="dsv" class="state variable"><state value="Q" variable="T287"/><bbox x="90" y="92" w="20" h="16"/></glyph>' +
  '<glyph id="du" class="unit of information"><label text="mt:x"/><bbox x="150" y="92" w="34" h="14"/></glyph></glyph>' +
  '<glyph id="o" class="macromolecule"><label text="nAChR"/><bbox x="300" y="100" w="80" h="40"/>' +
  '<glyph id="osv" class="state variable"><state value="open"/><bbox x="290" y="92" w="30" h="16"/></glyph></glyph>',
  '<render:style id="s1" idList="d"><render:g fill="#660033" stroke="#000000" stroke-width="2" font-color="#ffffff"/></render:style>' +
  '<render:style id="s2" idList="o"><render:g fill="#ffeedd" stroke="#eb9664" stroke-width="2" font-color="#000000"/></render:style>');
s = svg(dark);
ok('a white name stays white', texts('CaMKII').some(function (x) { return /fill="#ffffff"/i.test(x); }), texts('CaMKII').join(' '));
ok('under a white name, the state variable text takes the black border, not white on white', /fill="#000000"/i.test((s.match(/<text[^>]*>Q@T287<\/text>|<text[^>]*>Q<\/text>/g) || []).join(' ')), (s.match(/<text[^>]*>Q[^<]*<\/text>/g) || []).join(' '));
ok('under a white name, the unit text black', texts('mt:x').some(function (x) { return /fill="#000000"/i.test(x); }), texts('mt:x').join(' '));
ok('an orange border with a black name: the state variable text stays black', texts('open').some(function (x) { return /fill="#000000"/i.test(x); }), texts('open').join(' '));
ok('an orange border: the state variable outline orange', /stroke="#eb9664"/i.test(s));
var pale = map('process description',
  '<glyph id="y" class="macromolecule"><label text="PALE"/><bbox x="100" y="100" w="80" h="40"/>' +
  '<glyph id="ysv" class="state variable"><state value="Z"/><bbox x="90" y="92" w="20" h="16"/></glyph></glyph>',
  '<render:style id="s1" idList="y"><render:g fill="#336699" stroke="#ffff99" stroke-width="2" font-color="#ffffff"/></render:style>');
s = svg(pale);
ok('white name and pale yellow border, neither reads on white: the state variable text black', texts('Z').some(function (x) { return /fill="#000000"/i.test(x); }), texts('Z').join(' '));
var orange = map('process description',
  '<glyph id="t" class="nucleic acid feature"><label text="Tetm"/><bbox x="100" y="100" w="80" h="40"/>' +
  '<glyph id="tu" class="unit of information"><label text="ct:mRNA"/><bbox x="120" y="92" w="40" h="14"/></glyph></glyph>',
  '<render:style id="s1" idList="t"><render:g fill="#fff2cc" stroke="#f5a623" stroke-width="2" font-color="#f5a623"/></render:style>');
s = svg(orange);
ok('orange name and orange border, under 3 to 1 but showing (2 to 1): the unit text orange', texts('ct:mRNA').some(function (x) { return /fill="#f5a623"/i.test(x); }), texts('ct:mRNA').join(' '));
console.log(bad ? bad + ' wrong' : 'all ok'); process.exit(bad ? 1 : 0);
