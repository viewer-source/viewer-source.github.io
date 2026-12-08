// A CellDesigner antisense RNA drawn as CellDesigner draws it: RNA's parallelogram mirrored, its slant the box's height
// (CellDesigner's RNA in pd-dopaminergic-transcription's PDF: top edge from x+25 on a 90 by 25 box), its 16 line places on
// that outline (cdrender outline, anchorAt).
// 1. the 16 places of a 90 by 25 box lie on the outline;
// 2. every antisense RNA of the maps given (the ACSN maps of the quick outside set) is drawn as that polygon.
// 3. one made as the palette makes it (cd_make.species): its reference in listOfAntisenseRNAs, CellDesigner's pink, drawn as
//    that polygon; removed, the empty map back byte for byte.
//   node tests/cd-antisense.js [<map.xml> ...] [--data=<the site's data folder>]
var path = require('path'), fs = require('fs');
var here = path.join(__dirname, '..'), DP = require('@xmldom/xmldom').DOMParser;
global.DOMParser = DP;
var cdr = require(path.join(here, 'renderers/converter/cdrender.js'));
var n = 0, bad = 0;
function ok(c, what) { n++; if (!c) { bad++; console.log('WRONG: ' + what); } }
function shape(b) { var x = b[0], y = b[1], w = b[2], h = b[3]; return [[x, y], [x + w - h, y], [x + w, y + h], [x + h, y + h]]; }
function onSeg(p, a, q) {
  var cr = (q[0] - a[0]) * (p[1] - a[1]) - (q[1] - a[1]) * (p[0] - a[0]), e = 1e-6;
  return Math.abs(cr) < e && p[0] >= Math.min(a[0], q[0]) - e && p[0] <= Math.max(a[0], q[0]) + e && p[1] >= Math.min(a[1], q[1]) - e && p[1] <= Math.max(a[1], q[1]) + e;
}
// 1.
var B = [100, 50, 90, 25], P = shape(B);
Object.keys(cdr.ANCHOR).forEach(function (s) {
  var p = cdr.anchorAt('ANTISENSE_RNA', B, s);
  ok(P.some(function (a, i) { return onSeg(p, a, P[(i + 1) % 4]); }), '1. place ' + s + ' ' + p + ' on the outline');
});
// 3.
var mk = require(path.join(here, 'renderers/converter/cd_make.js')), E = mk.empty({ W: 600, H: 400 });
var made = mk.species(E, { cls: 'ANTISENSE_RNA', name: 'asMIR21', box: [100, 50] }), mt = made.text;
ok(/<celldesigner:listOfAntisenseRNAs>\s*<celldesigner:AntisenseRNA id="arn1" name="asMIR21" type="ANTISENSE_RNA"\/>/.test(mt), '3. its reference in listOfAntisenseRNAs');
ok(/<celldesigner:class>ANTISENSE_RNA<\/celldesigner:class>\s*<celldesigner:antisensernaReference>arn1</.test(mt), '3. the species names it');
ok(/paint color="ffff6666"/.test(mt) && /w="80.0" h="40.0"/.test(mt), '3. CellDesigner\u2019s pink, 80 by 40');
var mp = shape([100, 50, 80, 40]), msvg = cdr.render(mt, { DOMParser: DP });
ok((msvg.match(/<polygon points="[^"]+"/g) || []).some(function (x) { var v = /points="([^"]+)"/.exec(x)[1].trim().split(/[\s,]+/).map(Number); return v.length === 8 && mp.every(function (w, i) { return Math.abs(v[2 * i] - w[0]) < 0.01 && Math.abs(v[2 * i + 1] - w[1]) < 0.01; }); }), '3. drawn as the mirrored parallelogram');
ok(mk.remove(mt, [made.alias]) === E, '3. removed, the empty map back byte for byte');
// 2.
var files = process.argv.slice(2).filter(function (a) { return !/^--data=/.test(a); }), da = process.argv.filter(function (a) { return /^--data=/.test(a); })[0];
if (da) {   // the site's data folder: the quick outside set's CellDesigner files
  var q = path.join(da.slice(7), 'test-maps', 'sets', 'quick');
  if (fs.existsSync(q)) files = files.concat(fs.readdirSync(q).filter(function (f) { return /\.xml$/.test(f); }).map(function (f) { return path.join(q, f); }));
}
var seen = 0;
files.forEach(function (f) {
  var t = fs.readFileSync(f, 'utf8');
  if (t.indexOf('<celldesigner:class>ANTISENSE_RNA<') < 0) return;
  var cls = {}, m, R = /<species [^>]*id="([^"]+)"[\s\S]*?<\/species>/g;
  while ((m = R.exec(t))) { var c = /<celldesigner:class>([^<]+)</.exec(m[0]); cls[m[1]] = c && c[1]; }
  var svg = cdr.render(t, { DOMParser: DP }), polys = (svg.match(/<polygon points="[^"]+"/g) || []).map(function (x) { return /points="([^"]+)"/.exec(x)[1]; });
  var A = /<celldesigner:speciesAlias [^>]*species="([^"]+)"[\s\S]*?<celldesigner:bounds x="([^"]+)" y="([^"]+)" w="([^"]+)" h="([^"]+)"/g, k = 0, drawn = 0;
  while ((m = A.exec(t))) {
    if (cls[m[1]] !== 'ANTISENSE_RNA') continue;
    k++;
    var want = shape(m.slice(2).map(Number));
    if (polys.some(function (pp) {
      var v = pp.trim().split(/[\s,]+/).map(Number);
      return v.length === 8 && want.every(function (w, i) { return Math.abs(v[2 * i] - w[0]) < 0.01 && Math.abs(v[2 * i + 1] - w[1]) < 0.01; });
    })) drawn++;
  }
  seen += k;
  ok(k > 0 && drawn === k, '2. ' + path.basename(f) + ': ' + drawn + ' of ' + k + ' antisense RNAs drawn as the mirrored parallelogram');
});
if (!seen) console.log('skip  2. (no map with an antisense RNA given or found)');
console.log(n + ' checks: ' + (bad ? bad + ' wrong' : 'all right') + (seen ? ', ' + seen + ' antisense RNAs drawn' : ''));
process.exit(bad ? 1 : 0);
