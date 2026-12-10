// State variables and units of information take their glyph's border colour and name colour on an SBGN-ML map
// (yrender iconSvg, actUnit): a red macromolecule with a blue name, its state variable and unit drawn red with blue
// text, their fill white; an activity's unit the same.   node tests/sv-colours.js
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
ok('state variable text blue', texts('P').some(function (x) { return /fill="#0000cc"/i.test(x); }), texts('P').join(' '));
ok('unit text blue', texts('mt:prot').some(function (x) { return /fill="#0000cc"/i.test(x); }), texts('mt:prot').join(' '));
var red = (s.match(/<path[^>]*stroke="#cc0000"[^>]*>/gi) || []).length;
ok('glyph, state variable and unit outlines red (at least 3 for RAF, 1 for MEK)', red >= 4, red + ' red outlines');
ok('the fill of state variables stays white, never the border colour', !/fill="#cc0000"/i.test(s));
ok('a state variable styled on its own in the file follows its glyph too (the reader keeps no colour of theirs)', !/#00aa00/i.test(s));
var af = map('activity flow',
  '<glyph id="c" class="biological activity"><label text="ERK"/><glyph id="cu" class="unit of information"><label text="mt:prot"/><entity name="macromolecule"/><bbox x="130" y="92" w="34" h="14"/></glyph><bbox x="100" y="100" w="80" h="40"/></glyph>',
  '<render:style id="s1" idList="c"><render:g fill="white" stroke="red" stroke-width="2" font-color="blue"/></render:style>');
s = svg(af);
ok('an activity\'s unit text blue', texts('mt:prot').some(function (x) { return /fill="#0000cc"/i.test(x); }), texts('mt:prot').join(' '));
ok('an activity\'s unit outline red', (s.match(/stroke="#cc0000"/gi) || []).length >= 2);
console.log(bad ? bad + ' wrong' : 'all ok'); process.exit(bad ? 1 : 0);
