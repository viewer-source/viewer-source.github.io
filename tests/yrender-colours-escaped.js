// yrender's colours escaped: a yEd colour is cut to six characters after its #, and six characters are enough for
// markup (a border colour of "><!-- left the SVG with a comment never closed, the rest of the map gone). Glycolysis
// with markup in a node's fill, border and a label's text colour: the SVG well-formed, the markup in it as text, every
// way of drawing (the build's, the editor's, roles, SBGN-ML's).
//   node tests/yrender-colours-escaped.js <clone of the data repository>
var fs = require('fs'), path = require('path'), here = path.join(__dirname, '..');
var yr = require(path.join(here, 'renderers/yrender/yrender.js')), DP = require('@xmldom/xmldom').DOMParser;
var data = process.argv[2];
if (!data) { console.log('usage: node tests/yrender-colours-escaped.js <clone of the data repository>'); process.exit(2); }
var esc = function (s) { return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); };
var t = fs.readFileSync(path.join(data, 'maps/test-glycolysis-graphml.graphml'), 'utf8'), n = 0;
t = t.replace(/<y:Fill color="[^"]*"/, function () { n++; return '<y:Fill color="' + esc('"><b x') + '"'; });
t = t.replace(/<y:BorderStyle color="[^"]*"/, function () { n++; return '<y:BorderStyle color="' + esc('"><!--') + '"'; });
t = t.replace(/textColor="[^"]*"/, function () { n++; return 'textColor="' + esc('"><a ') + '"'; });
var bad = 0;
if (n !== 3) { console.log('WRONG the three colours placed: ' + n); process.exit(1); }
[['build', {}], ['editor', { classes: true, groups: true }], ['roles', { roles: true }], ['sbgn', { classes: true, groups: true, sbgn: true }]].forEach(function (w) {
  var svg = yr.render(t, Object.assign({ DOMParser: DP }, w[1])).svg, why = null;
  try { new DP({ onError: function (level, msg) { if (level !== 'warning') why = msg; } }).parseFromString(svg, 'image/svg+xml'); }
  catch (e) { why = e.message.split('\n')[0]; }
  var ok = !why && !/<!--|"><a |"><b x/.test(svg);
  if (!ok) bad++;
  console.log((ok ? 'ok    ' : 'WRONG ') + w[0] + ': the SVG well-formed, the colours\' markup as text' + (why ? '  ' + why : ''));
});
process.exit(bad ? 1 : 0);
