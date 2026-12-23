// A residue removed on a map hiding its sites (cd_make.residueRemove, next): its site goes with it, never to a later
// residue. On the CellDesigner-saved file of hidden sites (the data repository's quick set): hidden, the first residue
// removed: its Residue sites entry and its PTM entry gone, a new residue gets a new id and, shown, no name. Removed as
// another tool would (the residue alone, its notes entry left): the new residue still gets an id of its own.
//   node tests/cd-sites-remove.js [the test-maps folder]
var fs = require('fs'), path = require('path');
global.DOMParser = require('@xmldom/xmldom').DOMParser;
var mk = require(path.join(__dirname, '..', 'renderers/converter/cd_make.js'));
var f = path.join(process.argv[2] || path.join(__dirname, '..', 'test-maps'), 'sets/quick/sites-hidden-ways-v01-saved-celldesigner.xml'), bad = 0;
function ok(c, what) { if (!c) { bad++; console.log('WRONG ' + what); } }
function res(t, ref) { var p = new RegExp('<celldesigner:protein\\s[^>]*id="' + ref + '"[\\s\\S]*?</celldesigner:protein>').exec(t)[0], o = {}, re = /<celldesigner:modificationResidue\s[^>]*>/g, x; while ((x = re.exec(p))) { var nm = /\sname="([^"]*)"/.exec(x[0]); o[/\sid="([^"]*)"/.exec(x[0])[1]] = nm ? nm[1] : ''; } return o; }
var t = mk.sitesOut(fs.readFileSync(f, 'utf8'));
ok(/Residue sites: rs1=S1177/.test(t) && /PTM: P@S1177/.test(t), 'hidden: S1177 not in the notes');
// removed in the editor
var a = mk.residueRemove(t, 'sa1', 0);
ok(!/rs1=S1177/.test(a), 'removed: its Residue sites entry left');
ok(!/P@S1177/.test(a.slice(a.indexOf('<species metaid="s1"'), a.indexOf('<species metaid="s2"'))), 'removed: its PTM entry left on its species');
var b = mk.residue(a, 'sa1', { state: 'phosphorylated' }).text, ids = Object.keys(res(b, 'pr1'));
ok(ids.indexOf('rs1') < 0, 'a new residue took the removed one\'s id rs1');
var shown = res(mk.sitesIn(b), 'pr1');
ok(Object.keys(shown).every(function (k) { return shown[k] !== 'S1177'; }), 'shown: the new residue named S1177');
ok(shown.rs2 === 'C26' && shown.rs3 === 'C15' && shown.rs4 === 'G2', 'shown: the other residues not back on their names');
// removed as another tool would: rs1 renamed one above the highest id, its residue and state gone, the notes entry left
var c = t.replace(/\brs1(?=[="])/g, 'rs17');
c = c.replace(/<celldesigner:modificationResidue [^>]*id="rs17"[^>]*\/>\n/, '').replace(/<celldesigner:modification residue="rs17"[^>]*\/>\n/, '');
ok(/rs17=S1177/.test(c) && !/id="rs17"/.test(c), 'the case: rs17 not removed as another tool would');
var d = mk.residue(c, 'sa1', { state: 'empty' }).text;
ok(Object.keys(res(d, 'pr1')).indexOf('rs17') < 0, 'another tool\'s removal: a new residue took the id rs17 its notes still name');
ok(Object.values(res(mk.sitesIn(d), 'pr1')).indexOf('S1177') < 0, 'another tool\'s removal: shown, the new residue named S1177');
console.log(bad ? bad + ' WRONG' : 'all ok');
process.exit(bad ? 1 : 0);
