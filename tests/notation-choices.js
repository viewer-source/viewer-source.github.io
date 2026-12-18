// A map's own notation choices in its SBGN-ML file (sbgn_edit choices, setChoice, choiceProps, colourProps, follow;
// notes/notation-choices.md): kept in the map's extension, read back; the editor's GraphML properties written into
// the file and read from it; a GraphML made without the clone property leaves the file's markers as they are; on a
// file with no choice written, only the copies made in the editor are marked; a new map has neither choice.
//   node tests/notation-choices.js
var path = require('path'), here = path.join(__dirname, '..');
var se = require(path.join(here, 'renderers/converter/sbgn_edit.js')), rd = require(path.join(here, 'renderers/converter/sbgnml_read.js'));
var opt = { DOMParser: require('@xmldom/xmldom').DOMParser }, bad = 0, ok = 0;
var check = function (c, what, more) { if (c) ok++; else { bad++; console.log('WRONG ' + what + (more !== undefined ? '  ' + JSON.stringify(more) : '')); } };
var ent = function (id, cls, label, x, clone) { return '    <glyph id="' + id + '" class="' + cls + '">\n      <label text="' + label + '"/>\n' + (clone ? '      <clone/>\n' : '') + '      <bbox x="' + x + '" y="0" w="60" h="40"/>\n    </glyph>\n'; };
var file = function (body, ext) { return '<?xml version="1.0" encoding="UTF-8"?>\n<sbgn xmlns="http://sbgn.org/libsbgn/0.3">\n  <map id="m" language="process description">\n' + (ext || '') + body + '  </map>\n</sbgn>\n'; };
var clones = function (t) { return (t.match(/<clone[\s/>]/g) || []).length; };
var gml = function (t) { return se.graphml(t, rd.graphml(t, opt).text, opt); };

// a new map
var empty = file('');
check(JSON.stringify(se.choices(empty, opt)) === JSON.stringify({ association: false, clones: false, colour: null, strict: null, pdOnly: null, cdc: null, sites: null }), 'a new map: neither choice', se.choices(empty, opt));
// kept and read back
var t1 = se.setChoice(empty, 'clones', 'on', opt);
check(/<extension><drawing xmlns="https:\/\/viewer-source\.github\.io\/ns\/drawing" clones="on"\/><\/extension>/.test(t1), 'the choice kept in the map\'s extension', t1);
var t2 = se.setChoice(se.setChoice(t1, 'clone-colour', '#3366cc80', opt), 'association', 'on', opt);
var c2 = se.choices(t2, opt);
check(c2.clones && c2.association && c2.colour === '#3366CC80', 'read back', c2);
check(se.setChoice(t2, 'clone-colour', null, opt).indexOf('clone-colour') < 0, 'a colour taken away');
check((t2.match(/<drawing /g) || []).length === 1, 'one drawing element');
// a file with markers on two copies of ATP, and a third ATP
var base = file(ent('a1', 'simple chemical', 'ATP', 0, true) + ent('a2', 'simple chemical', 'ATP', 100, true) + ent('b', 'macromolecule', 'B', 200));
check(se.choices(base, opt).clones === true, 'markers in the file: clones deduced on');
var g = gml(base);
check(/SBGN clone/.test(g), 'the reading gives the clone property');
check(se.write(base, g, opt) === base, 'written back unchanged');
// the tick off, then on
var off = se.setChoice(base, 'clones', 'off', opt), gOff = se.setPropsAll(g, se.choiceProps(off, 'clones', false, opt), opt), wOff = se.write(off, gOff, opt);
check(clones(wOff) === 0 && /clones="off"/.test(wOff), 'unticked: no marker written', clones(wOff));
var on = se.setChoice(wOff, 'clones', 'on', opt), gOn = se.setPropsAll(gOff, se.choiceProps(on, 'clones', true, opt), opt), wOn = se.write(on, gOn, opt);
check(clones(wOn) === 2, 'ticked: the two copies marked, B not', clones(wOn));
// the colour
var col = se.setChoice(wOn, 'clone-colour', '#3366CC80', opt), gCol = se.setPropsAll(gOn, se.colourProps(col, gOn, '#3366CC80', opt), opt);
check((gCol.match(/#3366CC80/g) || []).length === 2, 'the colour on every marked copy', (gCol.match(/#3366CC80/g) || []).length);
// a GraphML from a reader without the property: the file's markers kept
var old = g.replace(/<data key="[^"]*">yes<\/data>/g, '').replace(/<key [^>]*attr\.name="SBGN clone[^"]*"[^>]*\/>/g, '');
check(!/SBGN clone/.test(old) && se.write(base, old, opt) === base, 'an older GraphML: markers kept');
check(Object.keys(se.follow(base, old, opt)).length === 2, 'and the GraphML follows the file (two copies)', se.follow(base, old, opt));
// a third ATP made in the editor, on a file with no choice written: only the new copy marked
var three = file(ent('a1', 'simple chemical', 'ATP', 0, true) + ent('a2', 'simple chemical', 'ATP', 100, false) + ent('b', 'macromolecule', 'B', 200));
var g3 = gml(three), made = g3.replace(/(<node id="a2"[\s\S]*?<\/node>)/, function (n) { return n + n.replace(/id="a2"/, 'id="a3"').replace(/ x="100(\.0)?"/, ' x="300"'); });   // a copy of ATP made
var w3 = se.write(three, made, opt);
check(/<glyph [^>]*id="a3"[^>]*>\s*<label text="ATP"\/>\s*<clone\/>/.test(w3), 'no choice written: the new copy marked');
check(/<glyph id="a2"[^>]*>\s*<label text="ATP"\/>\s*<bbox/.test(w3), 'and the unmarked copy left as its author left it');
if (process.env.DBG) console.log(w3);
console.log(bad ? bad + ' WRONG, ' + ok + ' ok' : 'all ok (' + ok + ' checks)');
process.exit(bad ? 1 : 0);
