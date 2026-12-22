// The copies of Python's ways with numbers and text kept in the renderers that load alone, held to their master,
// sbgnml_read.js: repr (sbgn_edit.js, cdrender.js), Helvetica's widths (sbgn_edit.js HELV, yrender.js NAME_W) and a
// state variable's width (sbgn_edit.js stateWidth). Each module loads without the others (sbgn_edit on GraphML maps and
// in the read-ahead's worker, cdrender and yrender on the sites), so the copies stay, and differ in nothing.
//   node tests/py-copies.js
var path = require('path'), R = path.join(__dirname, '..', 'renderers');
var M = require(path.join(R, 'converter', 'sbgnml_read.js')).py;
var E = require(path.join(R, 'converter', 'sbgn_edit.js')).py;
var C = require(path.join(R, 'converter', 'cdrender.js')).py;
var Y = require(path.join(R, 'yrender', 'yrender.js'));
var bad = 0, n = 0;
function same(what, a, b) { n++; if (a !== b) { bad++; console.log('WRONG ' + what + ': ' + JSON.stringify(a) + ' against ' + JSON.stringify(b) + ' (the master)'); } }
var vals = [0, -0, 1, -1, 0.5, 0.1, 0.2 + 0.1, 1 / 3, 2 / 3, 100, 1e-4, 9.999e-5, 1e-5, 1.5e-7, 1e15, 1e16, 9.999999999999998e15, 1.2345e21, 1e100, -1e-300,
  5e-324, Number.MAX_VALUE, 123.456, 1234567.0, 12.0, 0.30000000000000004, NaN, Infinity, -Infinity, 17.5, 2.675, 1e22, 123456789012345680];
for (var i = 0; i < 400; i++) { var x = Math.pow(10, (i % 41) - 20) * ((i * 7919) % 1000 + 1) / 997; vals.push(i % 2 ? -x : x); }
vals.forEach(function (v) { var m = M.repr(v); same('sbgn_edit repr(' + v + ')', E.repr(v), m); same('cdrender repr(' + v + ')', C.repr(v), m); });
same('sbgn_edit HELV', JSON.stringify(E.HELV), JSON.stringify(M.HELV));
same('yrender NAME_W', JSON.stringify(Y.NAME_W), JSON.stringify(M.HELV));
var texts = ['P', 'Ub', 'P@S1177', 'active', 'inactive', 'S', 'Ac', 'WWWWWWW', 'iiiiiii', 'longer than seven', '\u03b1', 'Me\u2082', ''];
texts.forEach(function (t) {
  same('sbgn_edit stateWidth(' + t + ')', E.stateWidth(texts, t), M.stateWidth(texts, t));
  same('sbgn_edit stateWidth alone(' + t + ')', E.stateWidth([t], null), M.stateWidth([t], null));
  same('yrender textWidth(' + t + ')', Y.textWidth(t, 10), M.textWidth(t, 10));
});
console.log((bad ? 'WRONG' : 'ok') + '    ' + n + ' comparisons, ' + bad + ' differ');
process.exit(bad ? 1 : 0);
