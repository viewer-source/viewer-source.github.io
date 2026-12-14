// A new simple chemical (simple molecule) is a circle, made wider only by a resize: the palette's Style From map takes the size most of the map's
// metabolites have only among its circles, else the built-in circle:
//   1. SBGN-ML circle-folate-cycle (its three metabolites 110 x 30): a new one 40 x 40;
//   2. SBGN-ML circle-urea-cycle (seven 40 x 40 circles, the rest wider): 40 x 40;
//   3. a map whose metabolites are all 30 x 30 circles but one stadium: 30 x 30 (the map's circles still give their size);
//   4. a macromolecule still takes the map's most common size;
//   5. CellDesigner: classSize of SIMPLE_MOLECULE on a map of 70 x 25 ellipses: none (the built-in 40 x 40); on one of
//      30 x 30 circles: 30 x 30.
//   node tests/molecule-circle.js <the site's data, cloned>
var path = require('path'), fs = require('fs'), here = path.join(__dirname, '..');
var se = require(path.join(here, 'renderers/converter/sbgn_edit.js')), cm = require(path.join(here, 'renderers/converter/cd_make.js'));
var DP = require('@xmldom/xmldom').DOMParser, opt = { DOMParser: DP };
var data = process.argv[2] || '', bad = 0;
var ok = function (what, v, more) { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + what + (more && !v ? '  ' + more : '')); };
var size = function (t, cls) { var d = se.defaults(t, opt, cls); return [Math.round(d.w), Math.round(d.h)]; };
var map = function (gl) { return '<?xml version="1.0" encoding="UTF-8"?>\n<sbgn xmlns="http://sbgn.org/libsbgn/0.3"><map id="m" language="process description">\n' + gl.map(function (g, k) { return '<glyph class="' + g[0] + '" id="g' + k + '"><label text="X' + k + '"/><bbox x="' + k * 200 + '" y="0" w="' + g[1] + '" h="' + g[2] + '"/></glyph>\n'; }).join('') + '</map></sbgn>\n'; };
var f1 = path.join(data, 'maps/circle-folate-cycle.sbgn'), f2 = path.join(data, 'maps/circle-urea-cycle.sbgn');
if (fs.existsSync(f1)) { var s1 = size(fs.readFileSync(f1, 'utf8'), 'simple chemical'); ok('1. folate cycle: ' + s1, s1[0] === 40 && s1[1] === 40); }
if (fs.existsSync(f2)) { var s2 = size(fs.readFileSync(f2, 'utf8'), 'simple chemical'); ok('2. urea cycle: ' + s2, s2[0] === 40 && s2[1] === 40); }
var t3 = map([['simple chemical', 30, 30], ['simple chemical', 30, 30], ['simple chemical', 110, 30], ['simple chemical', 110, 30], ['simple chemical', 110, 30], ['macromolecule', 90, 50], ['macromolecule', 90, 50]]);
var s3 = size(t3, 'simple chemical'), s4 = size(t3, 'macromolecule');
ok('3. the map\'s circles give their size: ' + s3, s3[0] === 30 && s3[1] === 30);
ok('4. a macromolecule the map\'s size: ' + s4, s4[0] === 90 && s4[1] === 50);
var cd = function (w, h) { var sp = '', al = ''; for (var k = 0; k < 3; k++) { sp += '<species id="s' + k + '" name="M' + k + '" compartment="default"><annotation><celldesigner:extension><celldesigner:speciesIdentity><celldesigner:class>SIMPLE_MOLECULE</celldesigner:class></celldesigner:speciesIdentity></celldesigner:extension></annotation></species>\n'; al += '<celldesigner:speciesAlias id="sa' + k + '" species="s' + k + '"><celldesigner:bounds x="' + k * 100 + '" y="0" w="' + w + '" h="' + h + '"/></celldesigner:speciesAlias>\n'; } return '<sbml><model><annotation><celldesigner:listOfSpeciesAliases>' + al + '</celldesigner:listOfSpeciesAliases></annotation><listOfSpecies>' + sp + '</listOfSpecies></model></sbml>'; };
var c1 = cm.classSize(cd(70, 25), 'SIMPLE_MOLECULE'), c2 = cm.classSize(cd(30, 30), 'SIMPLE_MOLECULE');
ok('5. CellDesigner, 70 x 25 ellipses: none (' + c1 + ')', !c1);
ok('5. CellDesigner, 30 x 30 circles: ' + c2, !!c2 && +c2[0] === 30 && +c2[1] === 30);
console.log(bad ? bad + ' wrong' : 'all ok');
process.exit(bad ? 1 : 0);
