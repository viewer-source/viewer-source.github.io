// The pieces' layout (renderers/annotation/pieces.js layout, CUT; book viewer/smart-opening-8, improvement 3): the page
// reads a piece only when pieces.json was cut by its own PARTS. The keys functions are minified in the page, so their
// text is not in the layout: a change to one must raise CUT. Recorded here: CUT and a hash of the keys functions' text;
// a change to either without the other is red. With --data, the data clone's pieces.json must carry this code's layout
// (else the site reads the whole tables: split.js run again on its annotation folder).
//   node tests/annotate-pieces-layout.js [--data=<the site's data clone>]
'use strict';
var path = require('path'), fs = require('fs'), crypto = require('crypto');
var P = require(path.join(__dirname, '..', 'renderers/annotation/pieces.js'));
var RECORDED = { cut: 1, keys: '08e4b373fab2' };
var bad = 0, ok = function (what, v, more) { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + what + (more && !v ? '  ' + more : '')); };
var h = crypto.createHash('sha1');
Object.keys(P.PARTS).sort().forEach(function (n) { Object.keys(P.PARTS[n]).forEach(function (p) { h.update(n + '|' + p + '|' + String(P.PARTS[n][p].keys)); }); });
var keys = h.digest('hex').slice(0, 12), cut = +P.layout().split(':')[0];
ok('the keys functions as recorded, or CUT raised with them', keys === RECORDED.keys && cut === RECORDED.cut,
  'keys ' + keys + ', CUT ' + cut + ': a keys function changed? raise CUT in pieces.js, then record { cut: ' + (keys === RECORDED.keys ? cut : RECORDED.cut + 1) + ", keys: '" + keys + "' } here");
var d = (process.argv.slice(2).filter(function (a) { return /^--data=/.test(a); })[0] || '').slice(7);
if (d) {
  var head = JSON.parse(fs.readFileSync(path.join(d, 'annotation', 'pieces.json'), 'utf8'));
  ok("the data's pieces cut by this layout", head.layout === P.layout(), String(head.layout) + ' against ' + P.layout());
}
console.log(bad ? bad + ' wrong' : 'all ok');
process.exit(bad ? 1 : 0);
