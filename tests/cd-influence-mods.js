// CellDesigner's influences as a reaction's modifiers (CellDesigner 4.4 writes its transcriptional and translational
// activation and inhibition so, targetLineIndex -1,3): drawn with SBGN's signs, as the reduced notation draws them
// (cdcreate's CD_RED, the converter's HEAD): POSITIVE_INFLUENCE as a physical stimulation, NEGATIVE_INFLUENCE as an
// inhibition, their UNKNOWN_ forms dashed as UNKNOWN_INHIBITION is.
// 1. a map made by cd_make with one modifier, its type written as each influence: the modifier's drawing is the same as
//    with the modifier type it stands for;
// 2. the files given (the owner's CellDesigner 4.4 save of the CellDesigner round 1): no influence modifier drawn with a
//    stimulation's triangle where the file says negative.
//   node tests/cd-influence-mods.js [<map.xml> ...]
var path = require('path'), fs = require('fs');
var here = path.join(__dirname, '..'), DP = require('@xmldom/xmldom').DOMParser;
global.DOMParser = DP;
var cdr = require(path.join(here, 'renderers/converter/cdrender.js')), mk = require(path.join(here, 'renderers/converter/cd_make.js'));
var n = 0, bad = 0;
function ok(c, what) { n++; if (!c) { bad++; console.log('WRONG: ' + what); } }
// 1.
var t = mk.empty({ W: 600, H: 400 });
var a = mk.species(t, { cls: 'PROTEIN', name: 'A', box: [50, 100] }); t = a.text;
var b = mk.species(t, { cls: 'PROTEIN', name: 'B', box: [400, 100] }); t = b.text;
var m = mk.species(t, { cls: 'PROTEIN', name: 'M', box: [225, 250] }); t = m.text;
var R = mk.reaction(t, { from: a.alias, to: b.alias }); t = R.text;
var rid = R.reaction;
t = mk.modifier(t, rid, m.alias, 'INHIBITION').text;
function drawn(type) {
  var src = t.replace(/<celldesigner:modification type="INHIBITION"/, '<celldesigner:modification type="' + type + '"');
  var d = cdr.elements(src, { DOMParser: DP }).one(rid);
  return d ? d.lines.join('\n') : null;
}
[['POSITIVE_INFLUENCE', 'PHYSICAL_STIMULATION'], ['NEGATIVE_INFLUENCE', 'INHIBITION'],
  ['UNKNOWN_POSITIVE_INFLUENCE', 'UNKNOWN_CATALYSIS'], ['UNKNOWN_NEGATIVE_INFLUENCE', 'UNKNOWN_INHIBITION']].forEach(function (q) {
  var got = drawn(q[0]), want = drawn(q[1]);
  if (q[0] === 'UNKNOWN_POSITIVE_INFLUENCE') want = want && drawn('PHYSICAL_STIMULATION') && drawn('UNKNOWN_INHIBITION');   // the dashed stimulation: checked by its parts below
  ok(got && want, '1. ' + q[0] + ' drawn');
  if (q[0] !== 'UNKNOWN_POSITIVE_INFLUENCE') ok(got === want, '1. ' + q[0] + ' drawn as ' + q[1]);
});
var up = drawn('UNKNOWN_POSITIVE_INFLUENCE'), ps = drawn('PHYSICAL_STIMULATION');
ok(up && /stroke-dasharray/.test(up) && (up.match(/<polygon[^>]*>/g) || []).join() === (ps.match(/<polygon[^>]*>/g) || []).join(), '1. UNKNOWN_POSITIVE_INFLUENCE a dashed line with the stimulation\'s triangle');
// 2.
process.argv.slice(2).forEach(function (f) {
  var src = fs.readFileSync(f, 'utf8'), doc = new DP().parseFromString(src, 'application/xml'), E = cdr.elements(src, { DOMParser: DP });
  Array.from(doc.getElementsByTagName('reaction')).forEach(function (rx) {
    var id = rx.getAttribute('id'), mods = Array.from(rx.getElementsByTagName('celldesigner:modification'));
    if (!mods.some(function (q) { return /NEGATIVE_INFLUENCE$/.test(q.getAttribute('type')); })) return;
    var d = E.one(id), s = d ? d.lines.join('\n') : '';
    ok(s && !/<polygon[^>]*fill="#fff"/.test(s.replace(/<rect[^>]*>/g, '')) && /<line /.test(s), '2. ' + path.basename(f) + ' ' + id + ': a negative influence drawn as a bar, no triangle');
  });
});
console.log((bad ? 'FAILED ' : 'OK ') + (n - bad) + ' of ' + n);
process.exit(bad ? 1 : 0);
