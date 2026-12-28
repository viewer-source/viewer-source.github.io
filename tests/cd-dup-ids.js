// two reactions of one id (SBML forbids it; VMH's nucleus map has one, R_DATPtn twice): each written back to its own
// element, by its key (cdrender.rxKey: the id, then 'id~2' for the second). A made map, tests/cd-cases/two-reactions-one-id.xml:
// A to B with two bend points (rectangleIndex 1) and A to C with one (rectangleIndex 0), both id re_d.
//   1. the GraphML has each reaction's lines under its own key, the drawing its groups;
//   2. every node and bend moved by 16, as select all and an arrow: each reaction's text as it was;
//   3. the second's bend moved alone: the first's text as it was, the second's bend where it was put;
//   4. cd_make: C taken off the map takes the second reaction alone, the first's text as it was; a modifier
//      added to the second goes into the second, and the species' list of catalysed reactions names re_d, never a key.
// node tests/cd-dup-ids.js
var fs = require('fs'), path = require('path');
var here = path.join(__dirname, '..'), ed = require(path.join(here, 'renderers/converter/cd_edit.js'));
var mk = require(path.join(here, 'renderers/converter/cd_make.js')), cdr = require(path.join(here, 'renderers/converter/cdrender.js'));
var DP = require('@xmldom/xmldom').DOMParser, opt = { DOMParser: DP };
var t = fs.readFileSync(path.join(__dirname, 'cd-cases/two-reactions-one-id.xml'), 'utf8'), bad = 0;
function ok(c, what) { if (!c) { bad++; console.log('FAIL ' + what); } else console.log('ok   ' + what); }
function rxs(s) { var out = [], i = 0, o; while ((o = s.indexOf('<reaction ', i)) >= 0) { var e = s.indexOf('</reaction>', o) + 11; out.push(s.slice(o, e)); i = e; } return out; }
function xmlOk(s) { var err = null; new DP({ onError: function (l, m) { if (l !== 'warning') err = m; } }).parseFromString(s, 'application/xml'); return !err; }
var R0 = rxs(t), g = ed.graphml(t, null, opt);
// 1
ok(/<edge id="re_d\|a"/.test(g) && /<edge id="re_d~2\|a"/.test(g), 'GraphML: the second reaction\'s lines under re_d~2');
var svg = cdr.render(new DP().parseFromString(t, 'application/xml'), { groups: true, DOMParser: DP });
ok(svg.indexOf('data-n="re_d~2|') >= 0 && svg.indexOf('data-n="re_d|') >= 0, 'drawing: each reaction\'s groups under its own key');
// 2
var all = g.replace(/(<y:Geometry x=")([-\d.]+)/g, function (m, a, b) { return a + (+b + 16); }).replace(/(<y:Point x=")([-\d.]+)/g, function (m, a, b) { return a + (+b + 16); });
var t2 = ed.place(t, all, opt)[0], R2 = rxs(t2);
ok(R2.length === 2 && R2[0] === R0[0] && R2[1] === R0[1], 'select all and an arrow: both reactions as they were');
ok(xmlOk(t2), 'the text reads as XML');
// 3: the second's one bend point moved down by 20
var e2 = g.indexOf('<edge id="re_d~2|'), pt = /<y:Point x="([-\d.]+)" y="([-\d.]+)"/.exec(g.slice(e2));
ok(!!pt, 'the second reaction has its bend in the GraphML');
var at = e2 + g.slice(e2).indexOf(pt[0]), g3 = g.slice(0, at) + '<y:Point x="' + pt[1] + '" y="' + (+pt[2] + 20) + '"' + g.slice(at + pt[0].length);
var t3 = ed.place(t, g3, opt)[0], R3 = rxs(t3);
ok(R3[0] === R0[0], 'the second\'s bend moved: the first as it was');
ok(R3[1] !== R0[1] && /rectangleIndex="0"/.test(R3[1]) && (R3[1].match(/<celldesigner:editPoints>[^<]*/) || [''])[0].split(' ').length === 1, 'the second\'s bend written into the second, one point');
var back = ed.graphml(t3, null, opt), e3 = back.indexOf('<edge id="re_d~2|'), p3 = /<y:Point x="([-\d.]+)" y="([-\d.]+)"/.exec(back.slice(e3));
ok(p3 && Math.abs(+p3[1] - +pt[1]) < 0.01 && Math.abs(+p3[2] - (+pt[2] + 20)) < 0.01, 'read back: the bend where it was put');
// 4
var t4 = mk.remove(t, ['sa_c']), R4 = rxs(t4);
ok(R4.length === 1 && R4[0] === R0[0], 'C taken off: the second reaction gone, the first as it was');
var t5 = mk.modifier(t, 're_d~2', 'sa_b', 'CATALYSIS').text, R5 = rxs(t5);
ok(R5[0] === R0[0] && R5[1].indexOf('<celldesigner:modification ') >= 0, 'a modifier added to the second: in the second, the first as it was');
ok(t5.indexOf('<celldesigner:catalyzed reaction="re_d"/>') >= 0 && t5.indexOf('re_d~') < 0, 'the list of catalysed reactions names re_d, no key in the file');
ok(xmlOk(t4) && xmlOk(t5), 'the texts read as XML');
console.log(bad ? bad + ' failed' : 'all ok');
process.exit(bad ? 1 : 0);
