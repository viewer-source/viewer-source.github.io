// A CellDesigner reaction between two species (no process square) ends in CellDesigner's head for its type: a TRIGGER
// in the bar and open triangle of a reduced trigger, a MODULATION in the open diamond of a reduced modulation, never a
// product's filled head (cdrender REDUCED_HEAD). On the PD map's Microglial phagocytosis (the test set's CellDesigner PDF
// exports), its one TRIGGER (cAMP:NLRP3 to autophagy) drawn with each type in turn and compared with the reduced type
// CellDesigner draws the same: TRIGGER as REDUCED_TRIGGER, MODULATION as REDUCED_MODULATION, UNKNOWN_TRIGGER as
// UNKNOWN_REDUCED_TRIGGER; every type of the table drawn otherwise than a production's head.
//   node tests/cd-reaction-heads.js <the site's data folder>
var fs = require('fs'), path = require('path'), here = path.join(__dirname, '..');
var DP = require('@xmldom/xmldom').DOMParser, cd = require(path.join(here, 'renderers/converter/cdrender.js'));
var data = process.argv[2];
if (!data) { console.error('the site\'s data folder needed'); process.exit(2); }
var src = fs.readFileSync(path.join(data, 'test-maps/celldesigner-pdf/pd-microglial-phagocytosis-v01.xml'), 'utf8');
var bad = 0;
function ok(what, v, more) { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + what + (more && !v ? '  ' + more : '')); }
var m = /<reaction [^>]*id="([^"]+)"[^>]*>(?:(?!<\/reaction>)[\s\S])*?reactionType>TRIGGER</.exec(src);
ok('the map\'s TRIGGER reaction found', !!m);
if (!m) process.exit(1);
var rid = m[1];
function drawn(type) {   // the reaction's drawing with its type set to type
  var t = src.replace(new RegExp('(<reaction [^>]*id="' + rid + '"[^>]*>(?:(?!</reaction>)[\\s\\S])*?reactionType>)TRIGGER<'), '$1' + type + '<');
  var r = cd.elements(t, { DOMParser: DP, log: function () {} }).one(rid);
  return r ? r.out.concat(r.lines).join('') : null;
}
var prod = drawn('STATE_TRANSITION_NO_SUCH');   // a type the table does not know: a product's head
[['TRIGGER', 'REDUCED_TRIGGER'], ['MODULATION', 'REDUCED_MODULATION'], ['UNKNOWN_TRIGGER', 'UNKNOWN_REDUCED_TRIGGER'], ['UNKNOWN_MODULATION', 'UNKNOWN_REDUCED_MODULATION']].forEach(function (q) {
  var a = drawn(q[0]), b = drawn(q[1]);
  ok(q[0] + ' drawn as ' + q[1], !!a && a === b, (a || '').slice(0, 160) + ' / ' + (b || '').slice(0, 160));
});
['TRIGGER', 'MODULATION', 'CATALYSIS', 'INHIBITION', 'PHYSICAL_STIMULATION', 'POSITIVE_INFLUENCE', 'NEGATIVE_INFLUENCE', 'REDUCED_TRIGGER', 'REDUCED_MODULATION', 'REDUCED_PHYSICAL_STIMULATION'].forEach(function (t) {
  ok(t + ': not a product\'s head', drawn(t) !== prod);
});
console.log(bad ? bad + ' WRONG' : 'all ok');
process.exit(bad ? 1 : 0);
