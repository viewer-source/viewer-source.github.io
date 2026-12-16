// cd_make.sitesOut and sitesIn (notes/sites-per-map.md, Piece 2 decided): a CellDesigner map's sites hidden and shown.
// On every CellDesigner file given (default: the data repository's maps and test maps, and notes/check-files), a map
// drawing sites: hidden, no name drawn and the map read as hiding them; shown again, every name back on its own residue
// (by the protein's line Residue sites, the residue's id); where the file holds no hidden site of its own, shown again
// byte for byte and hidden again the same text. A map holding only hidden sites: shown, then hidden again, drawing none.
//   node tests/cd-sites.js [CellDesigner files or folders ...]
var fs = require('fs'), path = require('path');
global.DOMParser = require('@xmldom/xmldom').DOMParser;
var mk = require(path.join(__dirname, '..', 'renderers/converter/cd_make.js'));
var args = process.argv.slice(2), files = [], bad = 0;
if (!args.length) args = [path.join(__dirname, '..', 'maps'), path.join(__dirname, '..', 'test-maps'), path.join(__dirname, '..', '..', 'notes', 'check-files')];
(function walk(l) { l.forEach(function (p) { if (!fs.existsSync(p)) return; if (fs.statSync(p).isDirectory()) walk(fs.readdirSync(p).sort().map(function (f) { return path.join(p, f); })); else if (/\.xml$/.test(p)) files.push(p); }); })(args);
function names(t) {   // protein|residue -> its name
  var o = {}, re = /<celldesigner:protein\s[^>]*id="([^"]*)"[\s\S]*?<\/celldesigner:protein>/g, m;
  while ((m = re.exec(t))) { var r = /<celldesigner:modificationResidue\s[^>]*>/g, x; while ((x = r.exec(m[0]))) { var nm = /\sname="([^"]*)"/.exec(x[0]); o[m[1] + '|' + /\sid="([^"]*)"/.exec(x[0])[1]] = nm ? nm[1] : ''; } }
  return o;
}
var n = 0, exact = 0, hid = 0;
files.forEach(function (f) {
  var t = fs.readFileSync(f, 'utf8');
  if (t.indexOf('celldesigner:') < 0) return;
  var st = mk.sitesState(t), what = path.basename(f);
  try {
    if (!st.drawn) {
      if (!st.hidden) return;
      hid++;
      var s1 = mk.sitesIn(t), h1 = mk.sitesOut(s1);
      if (!mk.sitesState(s1).drawn || mk.sitesState(h1).drawn) { bad++; console.log('WRONG ' + what + ': its hidden sites not shown and hidden again'); }
      return;
    }
    n++;
    var o = mk.sitesOut(t), b = mk.sitesIn(o), so = mk.sitesState(o), A = names(t), B = names(b);
    var moved = Object.keys(A).filter(function (k) { return A[k] && A[k] !== B[k]; });
    if (so.drawn || !so.hidden) { bad++; console.log('WRONG ' + what + ': hidden, still drawn or not read as hidden'); }
    var own = /PTM:|Residue sites:/.test(t);   // the file's own hidden sites: shown with the others, so neither text comes back
    if (!own && mk.sitesOut(b) !== o) { bad++; console.log('WRONG ' + what + ': hidden again, not the same text'); }
    if (moved.length) { bad++; console.log('WRONG ' + what + ': ' + moved.length + ' names not back on their residue, ' + moved.slice(0, 2).map(function (k) { return A[k] + ' on ' + (B[k] || 'none'); }).join(', ')); }
    if (b === t) exact++;
    else if (!own) { bad++; console.log('WRONG ' + what + ': shown again, not byte for byte'); }
  } catch (e) { bad++; console.log('WRONG ' + what + ': ' + e.message); }
});
console.log(n + ' maps drawing sites, every name back on its residue' + ', ' + exact + ' byte for byte; ' + hid + ' maps hiding theirs');
console.log(bad ? bad + ' WRONG' : 'all ok');
process.exit(bad ? 1 : 0);
