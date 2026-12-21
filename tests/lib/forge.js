// The files the old test set shares with the editor's test files (a test-files folder with its catalogue.tsv, whose
// source column names each file's first place in the data repository): a test asks for a file by its place in the data
// clone and reads it from the test files when their folder is given (--forge=<the test files' folder> on the test's
// command line, else VIEWER_FORGE), from the data clone otherwise. A copy kept in the test set
// (test-maps/test-set/<place>) is found by its first place. Only rows kept as written count (the same bytes).
//   var forge = require('./lib/forge.js');   forge(data, 'test-maps/sbgn-ml/...') -> the path to read
var fs = require('fs'), path = require('path');
var index = null;
function root() {
  var a = process.argv.filter(function (x) { return /^--forge=/.test(x); })[0];
  return a ? path.resolve(a.slice(8)) : process.env.VIEWER_FORGE ? path.resolve(process.env.VIEWER_FORGE) : null;
}
function find(dir, name) {   // a file by its name under dir, as the test files' runner finds an outside file
  if (!fs.existsSync(dir)) return null;
  var ents = fs.readdirSync(dir, { withFileTypes: true });
  for (var i = 0; i < ents.length; i++) if (ents[i].isFile() && ents[i].name === name) return path.join(dir, name);
  for (var j = 0; j < ents.length; j++) if (ents[j].isDirectory()) { var h = find(path.join(dir, ents[j].name), name); if (h) return h; }
  return null;
}
function build(r) {
  var L = fs.readFileSync(path.join(r, 'catalogue.tsv'), 'utf8').split('\n').filter(Boolean), head = L.shift().split('\t'), out = {};
  var si = head.indexOf('source'), fi = head.indexOf('folder'), ti = head.indexOf('state');
  L.forEach(function (l) {
    var f = l.split('\t'), s = (f[si] || '').trim();
    var m = /^[\w.-]+-data\/(\S+)$/.exec(s);   // the data repository's name, then the place in it
    if (!m || !/^kept as written/.test(f[ti] || '')) return;   // only a copy as written
    var rel = m[1], hit = find(path.join(r, f[fi]), path.basename(rel));
    if (hit) out[rel] = hit;
  });
  return out;
}
module.exports = function forge(data, rel) {
  var r = root();
  if (r) {
    if (!index) index = fs.existsSync(path.join(r, 'catalogue.tsv')) ? build(r) : {};
    var k = rel.replace(/^test-maps\/test-set\//, ''), hit = index[rel] || index[k];
    if (hit) return hit;
  }
  return path.join(data, rel);
};
module.exports.given = function () { return !!root(); };
