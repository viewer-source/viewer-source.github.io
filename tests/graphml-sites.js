// sbgn_edit.graphmlSites (notes/sites-per-map.md, GraphML): a yEd GraphML map's sites drawn (labels P@S1177) or hidden
// (labels P, the sites in the node property PTM). On every GraphML file given (default: the data repository's maps and
// test maps, and notes/check-files), a map with sites: moved the other way, read as such (hidden: no site drawn;
// shown: drawn, none left hidden); moved back, every state variable's label as it was and the map read as at first.
//   node tests/graphml-sites.js [GraphML files or folders ...]
var fs = require('fs'), path = require('path'), DP = require('@xmldom/xmldom').DOMParser;
var E = require(path.join(__dirname, '..', 'renderers/converter/sbgn_edit.js')), opt = { DOMParser: DP };
var args = process.argv.slice(2), files = [], bad = 0;
if (!args.length) args = [path.join(__dirname, '..', 'maps'), path.join(__dirname, '..', 'test-maps'), path.join(__dirname, '..', '..', 'notes', 'check-files')];
(function walk(l) { l.forEach(function (p) { if (!fs.existsSync(p)) return; if (fs.statSync(p).isDirectory()) walk(fs.readdirSync(p).sort().map(function (f) { return path.join(p, f); })); else if (/\.graphml$/.test(p)) files.push(p); }); })(args);
function labels(t) {   // every state variable's text, in the file's order
  var d = new DP().parseFromString(t, 'application/xml'), R = {};
  Array.prototype.forEach.call(d.getElementsByTagName('y:Resource'), function (r) { var l = r.getElementsByTagName('y:NodeLabel')[0]; R[r.getAttribute('id')] = l ? l.textContent : ''; });
  return Array.prototype.filter.call(d.getElementsByTagName('y:NodeLabel'), function (l) { return l.getAttribute('iconData'); }).map(function (l) { return R[l.getAttribute('iconData')]; }).join('|');
}
var n = 0, shown = 0;
files.forEach(function (f) {
  var t = fs.readFileSync(f, 'utf8'), what = path.basename(f), st;
  try {
    st = E.graphmlSitesState(t, opt);
    if (!st.drawn && !st.hidden) return;
    n++; if (st.drawn) shown++;
    var t1 = E.graphmlSites(t, !st.drawn, opt), s1 = E.graphmlSitesState(t1, opt), t2 = E.graphmlSites(t1, st.drawn, opt), s2 = E.graphmlSitesState(t2, opt);
    var moved = st.drawn ? t1 === t || (!s1.drawn && s1.hidden) : s1.drawn && !E.graphmlSitesState(E.graphmlSites(t1, true, opt), opt).hidden;   // a map whose drawn sites cannot be hidden (a space inside) stays as it is
    var back = s2.drawn === st.drawn && s2.hidden === st.hidden && labels(t2) === labels(t);
    if (!moved || !back) { bad++; console.log('WRONG ' + what + (moved ? '' : ' (not moved)') + (back ? '' : ' (not back)')); }
  } catch (e) { bad++; console.log('WRONG ' + what + ': ' + e.message); }
});
console.log(n + ' maps with sites (' + shown + ' drawing them), each moved and back');
console.log(bad ? bad + ' WRONG' : 'all ok');
process.exit(bad ? 1 : 0);
