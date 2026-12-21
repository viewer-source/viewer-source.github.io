// cd_edit's write-back with nothing moved: the GraphML it makes of a CellDesigner map given back unchanged gives the
// map's text back byte for byte, its canvas (modelDisplay's sizeX and sizeY) included, also where an element already
// lies past the file's own canvas (emt_senescence's maps: sizeY was grown on a plain save). And one element moved past
// the canvas grows it to hold that element.
//   node tests/cd-plain-save.js [CellDesigner files or folders ...]   (default: test-maps/sets/quick and test-maps/test-set)
var fs = require('fs'), path = require('path');
var ed = require(path.join(__dirname, '..', 'renderers/converter/cd_edit.js'));
var opt = { DOMParser: require('@xmldom/xmldom').DOMParser }, bad = 0, n = 0;
var args = process.argv.slice(2), files = [];
(args.length ? args : [path.join(__dirname, '..', 'test-maps', 'sets', 'quick'), path.join(__dirname, '..', 'test-maps', 'test-set')]).forEach(function walk(p) {
  if (!fs.existsSync(p)) return;
  if (fs.statSync(p).isDirectory()) return fs.readdirSync(p).sort().forEach(function (q) { walk(path.join(p, q)); });
  if (!/\.xml$/.test(p)) return;
  var head = fs.readFileSync(p, 'utf8').slice(0, 3000);
  if (/<sbml[\s>]/.test(head) && head.indexOf('celldesigner') >= 0) files.push(p);
});
function size(t) { var m = /<celldesigner:modelDisplay [^>]*sizeX="([^"]*)"[^>]*sizeY="([^"]*)"/.exec(t); return m ? [+m[1], +m[2]] : null; }
files.forEach(function (f) {
  var t = fs.readFileSync(f, 'utf8'), g, out;
  try { g = ed.graphml(t, null, opt); out = ed.place(t, g, opt)[0]; } catch (e) { console.log('WRONG ' + path.basename(f) + ': ' + e.message); bad++; return; }
  n++;
  if (out !== t) { console.log('WRONG ' + path.basename(f) + ': a plain save changed the text (canvas ' + JSON.stringify(size(t)) + ' to ' + JSON.stringify(size(out)) + ')'); bad++; }
});
console.log((bad ? 'WRONG ' : 'ok    ') + n + ' CellDesigner maps saved with nothing moved, ' + (n - bad) + ' byte for byte');
// one element moved past the canvas grows it
var one = files.filter(function (f) { return size(fs.readFileSync(f, 'utf8')); })[0];
if (one) {
  var t1 = fs.readFileSync(one, 'utf8'), g1 = ed.graphml(t1, null, opt), wh1 = size(t1);
  var g2 = g1.replace(/(<y:Geometry [^>]*\by=")([-\d.]+)"/, function (_, a) { return a + (wh1[1] + 500) + '"'; });
  var wh2 = size(ed.place(t1, g2, opt)[0]);
  var grew = wh2 && wh2[1] > wh1[1];
  console.log((grew ? 'ok    ' : 'WRONG ') + 'an element moved below the canvas grows it (' + path.basename(one) + ': ' + wh1[1] + ' to ' + (wh2 && wh2[1]) + ')');
  if (!grew) bad++;
}
process.exit(bad ? 1 : 0);
