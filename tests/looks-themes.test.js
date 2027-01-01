// node tests/looks-themes.test.js: the writer of the page's window.m2Themes (node tests/looks.js themes ... --write),
// its marks and its order, on a copy of the list; the page itself is not written
var L = require('./looks.js'), bad = 0;
function ok(what, v, more) { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + what + (more && !v ? '  ' + more : '')); }
var base = [['white', 'Light'], ['fog', 'Fog'], ['washi', 'Washi (paper fibers)'], ['manga', 'Manga', 'off'], ['dark-flat', 'Dark']];
var keys = function (l) { return l.map(function (x) { return x[0]; }).join(); };
var r = L.themesApply(base, ['order=fog,white']);
ok('order: the keys named first, the rest in their places after', keys(r.list) === 'fog,white,washi,manga,dark-flat', keys(r.list));
ok('order: the marks go with the themes', r.list[3][2] === 'off');
ok('order: said as before and after', /^order Light, Fog, .* -> Fog, Light, /.test(r.said[0]), r.said[0]);
ok('the list given is not changed', keys(base) === 'white,fog,washi,manga,dark-flat');
r = L.themesApply(base, ['manga=on', 'order=dark-flat,manga']);
ok('a mark and an order together', keys(r.list) === 'dark-flat,manga,white,fog,washi' && r.list[1].length === 2 && r.said.length === 2, JSON.stringify(r));
r = L.themesApply(base, ['order=white,fog,washi,manga,dark-flat']);
ok('the same order: nothing said', r.said.length === 0, r.said.join());
var thrown = function (a) { try { L.themesApply(base, a); return false; } catch (e) { return true; } };
ok('an unknown key in the order is refused', thrown(['order=white,nope']));
ok('a word that is neither a mark nor an order is refused', thrown(['shuffle']));
var txt = L.themesText(L.themesApply(base, ['order=fog']).list);
ok('written back in the page\'s form', txt === "[['fog', 'Fog'], ['white', 'Light'], ['washi', 'Washi (paper fibers)'], ['manga', 'Manga', 'off'], ['dark-flat', 'Dark']]", txt);
console.log(bad ? bad + ' wrong' : 'all ok');
process.exit(bad ? 1 : 0);
