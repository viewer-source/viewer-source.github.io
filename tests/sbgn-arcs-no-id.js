// SBGN-ML arcs with no id (libSBGN's schema asks for one; a file another tool wrote may have none): each read as a line
// of its own, its id given on reading (arc_e1, arc_e2, ...: the first ids no element of the file has, in the order of
// the file), the same in the reader (sbgnml_read arcIds) and the editor's writer (sbgn_edit sbgn()), so an edit to one
// line reaches that line only. A save that changes the file writes each its id; one that changes nothing, none. Checks
// on a file of three such arcs, a consumption, a production and a catalysis:
//   1. the reader gives three edges, each an id of its own, none "null", none an id the file has;
//   2. a width set on the production line is written on the production arc (a style naming its id), the others with
//      their ids and nothing else changed; read back, the production drawn 3 wide, the others 1, every line its id;
//   3. the production line deleted: the production arc out of the file, the consumption and the catalysis kept, the
//      catalysis with its own id (not the deleted line's);
//   4. a plain save leaves the file as it was;
//   5. an id the file has already (arc_e1 on another arc) is skipped;
//   6. the reader's and the writer's ids agree on every SBGN-ML file of the test set with an arc without an id.
//   node tests/sbgn-arcs-no-id.js
var path = require('path'), here = path.join(__dirname, '..'), RB = require('./lib/readback.js');
var se = require(path.join(here, 'renderers/converter/sbgn_edit.js')), sr = require(path.join(here, 'renderers/converter/sbgnml_read.js'));
var DP = require('@xmldom/xmldom').DOMParser, opt = { DOMParser: DP }, bad = 0;
function ok(what, v, more) { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + what + (more && !v ? '  ' + more : '')); }
function edges(g) { var es = new DP().parseFromString(g, 'application/xml').getElementsByTagName('edge'), o = []; for (var i = 0; i < es.length; i++) o.push(es[i]); return o; }
function look(e) { var ls = e.getElementsByTagName('y:LineStyle')[0]; return ls.getAttribute('width'); }
function by(g, s, t) { return edges(g).filter(function (e) { return e.getAttribute('source') === s && e.getAttribute('target') === t; })[0]; }
function glyph(c, i, x, y, w, h, p) { return '    <glyph class="' + c + '" id="' + i + '"><bbox x="' + x + '" y="' + y + '" w="' + w + '" h="' + h + '"/>' + (p || '') + '</glyph>\n'; }
function arc(c, s, t, a, b, id) { return '    <arc class="' + c + '"' + (id ? ' id="' + id + '"' : '') + ' source="' + s + '" target="' + t + '">\n      <start x="' + a[0] + '" y="' + a[1] + '"/>\n      <end x="' + b[0] + '" y="' + b[1] + '"/>\n    </arc>\n'; }
function file(extra) {
  return '<?xml version="1.0" encoding="UTF-8"?>\n<sbgn xmlns="http://sbgn.org/libsbgn/0.3">\n  <map language="process description">\n' + glyph('macromolecule', 'A', 20, 50, 80, 40) +
    glyph('process', 'P', 250, 60, 20, 20, '<port id="P.1" x="240" y="70"/><port id="P.2" x="280" y="70"/>') + glyph('macromolecule', 'B', 400, 50, 80, 40) + glyph('macromolecule', 'E', 220, 180, 80, 40) +
    (extra || '') + arc('consumption', 'A', 'P.1', [100, 70], [240, 70]) + arc('production', 'P.2', 'B', [280, 70], [400, 70]) + arc('catalysis', 'E', 'P', [260, 180], [260, 80]) + '  </map>\n</sbgn>\n';
}
var S = file(), g = RB.graphml(S), ids = edges(g).map(function (e) { return e.getAttribute('id'); });
ok('1. three lines, each an id of its own', ids.length === 3 && new Set(ids).size === 3, JSON.stringify(ids));
ok('1. none "null", none an id of the file', ids.every(function (i) { return i && i !== 'null' && S.indexOf('id="' + i + '"') < 0; }), JSON.stringify(ids));
var prod = by(g, 'P', 'B').getAttribute('id'), cons = by(g, 'A', 'P').getAttribute('id'), cat = by(g, 'E', 'P').getAttribute('id');
var s2 = se.write(S, se.rewidth(g, prod, 3, opt), opt), tagOf = function (t, c) { return (t.match(new RegExp('<arc class="' + c + '"[^>]*>')) || [''])[0]; };
ok('2. the production arc given its id', new RegExp('\\sid="' + prod + '"').test(tagOf(s2, 'production')), tagOf(s2, 'production'));
var withId = function (c, id) { return tagOf(S, c).replace(/>$/, ' id="' + id + '">'); };
ok('2. the consumption and the catalysis: their ids, nothing else', tagOf(s2, 'consumption') === withId('consumption', cons) && tagOf(s2, 'catalysis') === withId('catalysis', cat), tagOf(s2, 'consumption') + ' ' + tagOf(s2, 'catalysis'));
ok('2. nothing else changed', s2.replace(/ id="arc_e\d+"/g, '').replace(/\s*<renderInformation[\s\S]*<\/renderInformation>|\s*<extension>[\s\S]*<\/extension>/, '') === S);
ok('2. a style names the production line', new RegExp('idList="' + prod + '"').test(s2), (s2.match(/idList="[^"]*"/g) || []).join(' '));
var b2 = RB.graphml(s2);
ok('2. read back: the production 3 wide, the others 1', look(by(b2, 'P', 'B')) === '3.0' && look(by(b2, 'A', 'P')) === '1.0' && look(by(b2, 'E', 'P')) === '1.0',
  [look(by(b2, 'A', 'P')), look(by(b2, 'P', 'B')), look(by(b2, 'E', 'P'))].join(' '));
ok('2. read back: every line keeps its id', by(b2, 'A', 'P').getAttribute('id') === cons && by(b2, 'P', 'B').getAttribute('id') === prod && by(b2, 'E', 'P').getAttribute('id') === cat);
var s3 = se.write(S, se.arcRemove(g, [prod], opt), opt);
ok('3. the production line deleted: out of the file', !tagOf(s3, 'production'), tagOf(s3, 'production'));
ok('3. the consumption and the catalysis kept, each its own id', tagOf(s3, 'consumption') === withId('consumption', cons) && tagOf(s3, 'catalysis') === withId('catalysis', cat), tagOf(s3, 'consumption') + ' ' + tagOf(s3, 'catalysis'));
ok('3. their start and end as they were', s3.indexOf('<start x="260" y="180"/>') > 0 && s3.indexOf('<end x="240" y="70"/>') > 0 && s3.indexOf('<end x="400" y="70"/>') < 0);
ok('4. a plain save leaves the file as it was', se.write(S, g, opt) === S);
var S5 = file(arc('consumption', 'B', 'P.1', [400, 60], [240, 70], 'arc_e1')), i5 = edges(RB.graphml(S5)).map(function (e) { return e.getAttribute('id'); });
ok('5. an id the file has is skipped', i5.length === 4 && new Set(i5).size === 4 && i5.filter(function (i) { return i === 'arc_e1'; }).length === 1, JSON.stringify(i5));
// 6. the reader's ids against the writer's, on the files of the test set and the outside sets that have such arcs
var fs = require('fs'), seen = 0;
function walk(d) { (fs.existsSync(d) ? fs.readdirSync(d) : []).forEach(function (f) { var p = path.join(d, f); if (fs.statSync(p).isDirectory()) walk(p); else if (/\.sbgn$/.test(f)) one(fs.readFileSync(p, 'utf8'), p); }); }
function one(t, p) {   // each line without an id in the file widened alone: read back, that line 3 wide and the others as they were
  if (!/<(?:\w+:)?arc\b(?![^>]*\sid=)[^>]*>/.test(t)) return;
  seen++;
  var g0 = RB.graphml(t), w0 = {}, mine = edges(g0).map(function (e) { w0[e.getAttribute('id')] = look(e); return e.getAttribute('id'); }).filter(function (i) { return t.indexOf('id="' + i + '"') < 0; }), wrong = [];
  mine.forEach(function (id) {
    var back = edges(RB.graphml(se.write(t, se.rewidth(g0, id, 3, opt), opt)));
    if (!back.every(function (e) { var i = e.getAttribute('id'); return i === id ? look(e) === '3.0' : look(e) === w0[i]; })) wrong.push(id);
  });
  ok('6. ' + p + ': ' + mine.length + ' lines without an id, each widened alone, that line only', mine.length && !wrong.length, wrong.join(' '));
}
one(S, 'three-arcs'); one(S5, 'with-arc_e1');
walk(path.join(here, 'test-maps')); walk(path.join(here, 'maps'));
console.log(seen + ' files with an arc without an id');
console.log(bad ? bad + ' WRONG' : 'all ok');
process.exit(bad ? 1 : 0);
