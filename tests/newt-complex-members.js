// A Newt SBML-type map's complex members named by compartmentRef (the members drawn beside their complex, each glyph's
// compartmentRef its complex's id, as Newt writes them; sbgnml.read takes them as members): a save with no change gives
// the file's own text back (sbgn_edit.nest left them where they are), a member taken out of its complex changes its
// compartmentRef alone, and the save after it is stable.
//   node tests/newt-complex-members.js
// Files: tests/newt-sbml/*.nwt (RUNX1_regulates_transcription_of_genes_involved_in_WNT_signaling.nwt, from the test
// files' corpus, newt/, holds such members).
var fs = require('fs'), path = require('path');
var here = path.join(__dirname, '..'), se = require(path.join(here, 'renderers/converter/sbgn_edit.js')), sr = require(path.join(here, 'renderers/converter/sbgnml_read.js'));
var DP = require('@xmldom/xmldom').DOMParser, opt = { DOMParser: DP };
var dir = path.join(__dirname, 'newt-sbml'), bad = 0, n = 0;
function check(ok, what) { n++; if (!ok) { bad++; console.log('WRONG ' + what); } }
function gOf(t) { return se.graphml(t, sr.graphml(t, opt).text, opt); }
function lines(a, b) { var x = a.split('\n'), y = b.split('\n'), d = []; if (x.length !== y.length) return null; x.forEach(function (l, i) { if (l !== y[i]) d.push(i); }); return d; }

fs.readdirSync(dir).filter(function (f) { return /\.(nwt|sbgn)$/.test(f); }).forEach(function (f) {
  var t = fs.readFileSync(path.join(dir, f), 'utf8');
  check(se.write(t, gOf(t), opt) === t, f + ': a save with no change differs from the file');
});

var f = 'RUNX1_regulates_transcription_of_genes_involved_in_WNT_signaling.nwt', t = fs.readFileSync(path.join(dir, f), 'utf8');
var members = (t.match(/<glyph id="[^"]+"[^>]*compartmentRef="species_5"/g) || []).length;
check(members === 5, f + ': members named by compartmentRef: ' + members + ', expected 5');
var s2 = se.write(t, se.moveInto(gOf(t), [['species_0', 'comp_0']]), opt), d = lines(t, s2);
check(d && d.length === 1 && /<glyph id="species_0" class="protein" compartmentRef="comp_0">/.test(s2.split('\n')[d[0]]), f + ': RUNX1 taken out of its complex: lines changed ' + JSON.stringify(d));
check(se.write(s2, gOf(s2), opt) === s2, f + ': the save after taking RUNX1 out is not stable');

console.log(bad ? bad + ' of ' + n + ' checks wrong' : 'all ' + n + ' checks ok');
process.exit(bad ? 1 : 0);
