// A yEd label in a font the renderer has no measures for (Verdana, any font installed on the computer that saved it):
// drawn in the default font, placed with Dialog's measures, never left out. Glycolysis with every label in Verdana
// against the same map in Dialog: no error, the same text at the same places, in every way of drawing (the build's, the
// editor's, roles, SBGN-ML's); the file's own font name kept (the editor writes the document it read).
//   node tests/yrender-unknown-font.js <clone of the data repository>
var fs = require('fs'), path = require('path'), here = path.join(__dirname, '..');
var yr = require(path.join(here, 'renderers/yrender/yrender.js')), DP = require('@xmldom/xmldom').DOMParser;
var data = process.argv[2];
if (!data) { console.log('usage: node tests/yrender-unknown-font.js <clone of the data repository>'); process.exit(2); }
var t = fs.readFileSync(path.join(data, 'maps/test-glycolysis-graphml.graphml'), 'utf8'), n = 0;
var v = t.replace(/fontFamily="Dialog"/g, function () { n++; return 'fontFamily="Verdana"'; });
var bad = 0;
var say = function (ok, what) { if (!ok) bad++; console.log((ok ? 'ok    ' : 'WRONG ') + what); };
say(n > 10, 'labels set to Verdana: ' + n);
var texts = function (svg) { return (svg.match(/<text [^>]*>[^<]*<\/text>/g) || []); };
[['build', {}], ['editor', { classes: true, groups: true }], ['roles', { roles: true }], ['sbgn', { classes: true, groups: true, sbgn: true }]].forEach(function (w) {
  var a = yr.render(t, Object.assign({ DOMParser: DP }, w[1])), b = yr.render(v, Object.assign({ DOMParser: DP }, w[1]));
  say(!b.errors.length, w[0] + ': no error for Verdana' + (b.errors.length ? '  ' + b.errors.slice(0, 2).join('; ') : ''));
  var ta = texts(a.svg), tb = texts(b.svg);
  say(ta.length > 10 && ta.length === tb.length, w[0] + ': every label drawn (' + tb.length + ' of ' + ta.length + ')');
  say(ta.join('') === tb.join(''), w[0] + ': the same text, font and places as in Dialog');
});
process.exit(bad ? 1 : 0);
