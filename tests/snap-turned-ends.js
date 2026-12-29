// Snap map to grid on an SBGN-ML map already on the grid (tests/sbgn-cases/made-here-two-copies.sbgn, grid 16): a turned
// process's ends (PFKFB2's phosphorylation, upright, its ends 4 px from the two level processes' rows) hold no line they
// are not joined to, so nothing moves (layout.js tidy, opt.joined, as the editor asks on SBGN-ML maps). Without
// opt.joined (CellDesigner and GraphML maps, whose rule is kept: a line lined up with a fixed port follows it) the two
// processes still go to the turned process's ends, as before.
//   node tests/snap-turned-ends.js
var path = require('path'), fs = require('fs'), here = path.join(__dirname, '..');
var se = require(path.join(here, 'renderers/converter/sbgn_edit.js')), sr = require(path.join(here, 'renderers/converter/sbgnml_read.js'));
var lay = require(path.join(here, 'renderers/layout/layout.js')), DP = require('@xmldom/xmldom').DOMParser, opt = { DOMParser: DP }, bad = 0;
var ok = function (w, v, m) { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + w + (v ? '' : '  ' + (m || ''))); };
var t = fs.readFileSync(path.join(__dirname, 'sbgn-cases', 'made-here-two-copies.sbgn'), 'utf8'), g = se.graphml(t, sr.graphml(t, opt).text, opt);
var y = function (s, id) { var m = new RegExp('id="' + id + '"[^>]*>[\\s\\S]*?<bbox [^>]*y="([^"]+)"').exec(s); return m ? parseFloat(m[1]) : null; };
var r = lay.tidy(g, 'grid', [], false, { DOMParser: DP, grid: 16, route: 8, joined: true });
ok('joined: nothing changed', r[1] === 0, r[1] + ' changed');
var w = se.write(t, r[0], opt);
ok('joined: the level processes at 166 and 198', y(w, 'glyph_3') === 166 && y(w, 'glyph_4') === 198, y(w, 'glyph_3') + ', ' + y(w, 'glyph_4'));
ok('joined: a second run changes nothing', lay.tidy(r[0], 'grid', [], false, { DOMParser: DP, grid: 16, route: 8, joined: true })[1] === 0);
var r2 = lay.tidy(g, 'grid', [], false, { DOMParser: DP, grid: 16, route: 8 }), w2 = se.write(t, r2[0], opt);
ok('without joined: the old rule (processes to the turned one\'s ends, 162 and 202)', y(w2, 'glyph_3') === 162 && y(w2, 'glyph_4') === 202, y(w2, 'glyph_3') + ', ' + y(w2, 'glyph_4'));
console.log(bad ? bad + ' WRONG' : 'all ok');
process.exit(bad ? 1 : 0);
