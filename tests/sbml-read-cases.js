// renderers/converter/sbml_read.js on the SBML cases of what it draws and says (tests/sbml-cases, files written by
// libSBML, the same as the converter's tests/sbml):
//   drawn-transitions.xml: SBML-qual transitions drawn as lines (a general glyph naming each transition, its reference
//     glyphs): the three lines drawn, and no general glyph said to be left out, as the lines draw it.
//   free-text.xml: a free text glyph (a text glyph naming no glyph) drawn as its text alone, the kind Text, in GraphML a
//     node with no fill and no border; moved, the save moves its text glyph's box alone, the species' name with its
//     glyph. sbml-edit.js checks the save back on the same folder.
//   node tests/sbml-read-cases.js
var fs = require('fs'), path = require('path');
var sr = require(path.join(__dirname, '..', 'renderers/converter/sbml_read.js'));
var DP = require('@xmldom/xmldom').DOMParser, bad = 0;
var ok = function (what, v, more) { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + what + (more ? '  ' + more : '')); };
var read = function (f) { return sr.read(fs.readFileSync(path.join(__dirname, 'sbml-cases', f), 'utf8'), { DOMParser: DP }); };

var M = read('drawn-transitions.xml');
ok('drawn transitions: their three lines drawn', M.arcs.map(function (a) { return a.id; }).sort().join(' ') === 'ref_t1_0 ref_t1_1 ref_t2_0', M.arcs.map(function (a) { return a.id; }).join(' '));
ok('drawn transitions: no general glyph said left out', !M.messages.some(function (m) { return /general glyph/.test(m[1]); }), JSON.stringify(M.messages));

var F = read('free-text.xml'), t = F.nodes.get('tg_free');
ok('free text: drawn as its text alone', !!t && t.kind === 'Text' && t.labels[0] === 'a free label' && t.box.join(' ') === '300 60 160 30', t ? t.kind + ' ' + t.labels[0] + ' ' + t.box.join(' ') : 'no node');
ok('free text: the species keeps its text glyph\'s name', F.nodes.get('sg_s1').labels[0] === "the text glyph's text");
ok('free text: nothing said left out', !F.messages.length, JSON.stringify(F.messages));
var src = fs.readFileSync(path.join(__dirname, 'sbml-cases', 'free-text.xml'), 'utf8'), g = sr.graphml(src, { DOMParser: DP }).text;
var gn = /<node id="tg_free">[\s\S]*?<\/node>/.exec(g);
ok('free text: in GraphML a node with no fill and no border', !!gn && /<y:ShapeNode>/.test(gn[0]) && /<y:Fill[^>]*hasColor="false"/.test(gn[0]) && /<y:BorderStyle hasColor="false"/.test(gn[0]) && />a free label</.test(gn[0]));
var se = require(path.join(__dirname, '..', 'renderers/converter/sbml_edit.js'));
var moved = g.replace(/(<node id="tg_free">[\s\S]*?<y:Geometry [^>]*?)x="300\.0" y="60\.0"/, '$1x="350.0" y="100.0"');
var out = se.write(src, moved, { DOMParser: DP });
ok('free text: moved, its text glyph saved at its new place', /<layout:textGlyph layout:id="tg_free"[^>]*>\s*<layout:boundingBox>\s*<layout:position layout:x="350" layout:y="100"\/>/.test(out), (/<layout:textGlyph layout:id="tg_free"[\s\S]*?<\/layout:position|<layout:position[^>]*>/.exec(out.slice(out.indexOf('tg_free'))) || [''])[0]);
ok('free text: only those two numbers changed', out.replace('layout:x="350" layout:y="100"', 'layout:x="300" layout:y="60"') === src);

console.log(bad ? bad + ' WRONG' : 'all ok');
process.exit(bad ? 1 : 0);
