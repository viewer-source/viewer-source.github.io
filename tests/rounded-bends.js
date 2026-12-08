// A line's rounded bends on SBGN-ML maps (sbgn_edit.js: rebend, bends, write, graphml; the converter's Arc.rounded,
// sbgnml_read.js its copy): on an SBGN-ML file written by the converter from a yEd map with rounded and sharp lines,
//   1. graphml(s, conv(s)) reads the file's rounded lines as smoothed, and write(s, conv(s)) is s;
//   2. a sharp line made rounded and a rounded one made sharp are written into the file (the arc's drawing extension
//      made, or taken out with its extension), every other arc as it was, and conv() of the result reads them back;
//   3. the extension is written after the arc's notes, into an extension the arc already has, and into an <extension/>;
//   4. a process made reversible keeps its turned lines' bends.
//   node tests/rounded-bends.js <the converter's repository>
var fs = require('fs'), path = require('path');
var here = path.join(__dirname, '..'), se = require(path.join(here, 'renderers/converter/sbgn_edit.js')), sr = require(path.join(here, 'renderers/converter/sbgnml_read.js'));
var DP = require('@xmldom/xmldom').DOMParser, opt = { DOMParser: DP };
var conv = function (t) { return sr.graphml(t, { DOMParser: DP }).text; };
var repo = process.argv[2];
if (!repo) { console.log('usage: node tests/rounded-bends.js <the converter\'s repository>'); process.exit(2); }
var fails = 0, ok = function (c, what) { console.log((c ? 'ok   ' : 'FAIL ') + what); if (!c) fails++; };
var s = fs.readFileSync(path.join(repo, 'tests/maps/F001-glycolysis/expected.sbgn'), 'utf8'), g = conv(s), B = se.bends(g, opt);
var on = Object.keys(B).filter(function (k) { return B[k]; }), off = Object.keys(B).filter(function (k) { return !B[k]; });
ok(on.length > 0 && off.length > 0, '1. the file\'s rounded lines read as smoothed (' + on.length + ' rounded, ' + off.length + ' sharp)');
ok(se.graphml(s, g, opt) === g, '1. graphml(s, conv(s)) is conv(s)');
ok(se.write(s, g, opt) === s, '1. write(s, conv(s)) is s');
var g2 = se.rebend(se.rebend(g, [off[0]], true, opt), [on[0]], false, opt), s2 = se.write(s, g2, opt), B2 = se.bends(conv(s2), opt);
ok(B2[off[0]] === true && B2[on[0]] === false, '2. one line made rounded, one made sharp, read back so');
ok(Object.keys(B).every(function (k) { return k === off[0] || k === on[0] || B2[k] === B[k]; }), '2. every other line as it was');
var arcText = function (t, id) { var m = t.match(new RegExp('<arc [^>]*id="' + id + '"[\\s\\S]*?</arc>')); return m && m[0]; };
ok(!/extension/.test(arcText(s2, on[0])), '2. the extension taken out of the line made sharp');
ok(se.graphml(s2, g, opt) === conv(s2), '2. graphml(write(s, g2), conv(s)) is conv(write(s, g2))');
var cases = [['<notes><html xmlns="http://www.w3.org/1999/xhtml"><body>n</body></html></notes>', 'after notes'],
             ['<extension><annotation/></extension>', 'into an extension it has'], ['<extension/>', 'into an <extension/>']];
cases.forEach(function (c) {
  var re = new RegExp('(<arc [^>]*id="' + off[0] + '"[^>]*>)'), s3 = s.replace(re, '$1' + c[0]), g3 = se.rebend(conv(s3), [off[0]], true, opt), s4 = se.write(s3, g3, opt);
  var a4 = arcText(s4, off[0]), ok4 = se.bends(conv(s4), opt)[off[0]] === true && new DP().parseFromString(s4, 'application/xml').getElementsByTagName('parsererror').length === 0;
  ok(ok4 && (c[1] !== 'after notes' || a4.indexOf('</notes>') < a4.indexOf('<extension>')) && (a4.match(/<extension[\s>\/]/g) || []).length === 1, '3. ' + c[1]);
});
var G0 = new DP().parseFromString(g, 'application/xml'), pids = [];
Array.prototype.forEach.call(G0.getElementsByTagName('node'), function (n) { var r = n.getElementsByTagNameNS('http://www.yworks.com/xml/graphml', 'GenericNode')[0]; if (r && /\.Process$/.test(r.getAttribute('configuration') || '')) pids.push(n.getAttribute('id')); });
var done = false;
pids.some(function (pid) {   // a process made reversible: the lines into it turned, their bends kept
  var ins = Array.prototype.filter.call(G0.getElementsByTagName('edge'), function (e) { return e.getAttribute('target') === pid; }).map(function (e) { return e.getAttribute('id'); });
  if (!ins.length) return false;
  var gr = se.rebend(g, ins, true, opt), g5 = se.reversible(gr, pid, true, ins.map(function (k) { return k + '_r'; }), opt);
  if (g5 === gr) return false;
  var B5 = se.bends(g5, opt);
  ok(ins.every(function (k) { return B5[k + '_r'] === true; }), '4. a process made reversible keeps its turned lines rounded (' + ins.length + ')');
  return (done = true);
});
if (!done) ok(false, '4. no process to make reversible');
// 5. two drawings in one extension, the line made sharp: the extension goes whole
var re6 = new RegExp('(<arc [^>]*id="' + on[0] + '"[\\s\\S]*?)<extension>[\\s\\S]*?</extension>'), s6 = s.replace(re6, '$1<extension><drawing xmlns="https://viewer-source.github.io/ns/drawing" rounded="true"/><drawing xmlns="https://viewer-source.github.io/ns/drawing" rounded="true"/></extension>');
var s7 = se.write(s6, se.rebend(conv(s6), [on[0]], false, opt), opt);
ok(s6 !== s && !/extension/.test(arcText(s7, on[0])) && se.bends(conv(s7), opt)[on[0]] === false, '5. two drawings in one extension: taken out whole');
// 6. yEd's curved edges have no bend style: not listed, not switched
var gq = g.replace(/<y:PolyLineEdge>([\s\S]*?)<\/y:PolyLineEdge>/, '<y:ArcEdge>$1</y:ArcEdge>'), qid = (gq.match(/<edge [^>]*id="([^"]+)"[\s\S]*?ArcEdge/) || [])[1];
ok(!!qid && !(qid in se.bends(gq, opt)) && se.rebend(gq, [qid], true, opt) === gq, '6. an arc edge is not offered and not changed');
// 7. no rounded line anywhere: write() returns the file untouched
var sh = s.replace(/<extension>\s*<drawing [^>]*\/>\s*<\/extension>\s*/g, ''), gsh = conv(sh);
ok(se.write(sh, gsh, opt) === sh && sh.indexOf('ns/drawing') < 0, '7. a map with no rounded line written as it was');
console.log(fails ? fails + ' failed' : 'all passed');
process.exit(fails ? 1 : 0);
