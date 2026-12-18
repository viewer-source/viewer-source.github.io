// The GraphML maps' SBGN-ML twins as the converter wrote them, left out of the tests that walk maps/sbgn-ml/: they
// are the converter's writing of the GraphML examples, which those maps already cover. maps/sbgn-ml/written.json (in
// the data repository, beside the twins) holds the SHA-1 of each twin's text as written; a twin whose text no longer
// matches has been edited, and is tested as any other map.
//   unedited(file) -> true for a twin still as written
var fs = require('fs'), path = require('path'), crypto = require('crypto');
var seen = {};
function record(dir) {
  if (!(dir in seen)) {
    try { seen[dir] = JSON.parse(fs.readFileSync(path.join(dir, 'written.json'), 'utf8')); } catch (e) { seen[dir] = {}; }
  }
  return seen[dir];
}
function unedited(file) {
  var dir = path.dirname(file);
  if (path.basename(dir) !== 'sbgn-ml' || !/-sbgn\.sbgn$/.test(file)) return false;
  var shas = record(dir)[path.basename(file)];
  if (!shas) return false;
  return shas.indexOf(crypto.createHash('sha1').update(fs.readFileSync(file)).digest('hex')) >= 0;
}
module.exports = { unedited: unedited };
