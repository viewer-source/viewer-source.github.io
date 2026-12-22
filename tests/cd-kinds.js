// CellDesigner's own kinds as the file has them (notes/celldesigner-kinds.md): drawn in their own shapes, an ion one
// measure in the editor, Replace with SBGN glyphs, and renames (identifiers and notes dropped unless the name is the
// element's own; a renamed copy split off as a species of its own).
//   node tests/cd-kinds.js
var fs = require('fs'), path = require('path');
var here = path.join(__dirname, '..'), DP = require('@xmldom/xmldom').DOMParser;
global.DOMParser = DP;
var cdr = require(path.join(here, 'renderers/converter/cdrender.js')); global.cdrender = cdr;
var ed = require(path.join(here, 'renderers/converter/cd_edit.js')); global.cd_edit = ed;
var mk = require(path.join(here, 'renderers/converter/cd_make.js')), opt = { DOMParser: DP };
var n = 0, bad = 0;
function txt(r) { return typeof r === 'string' ? r : r.text; }
function ok(c, what) { n++; if (!c) { bad++; console.log('WRONG: ' + what); } }
function tagOf(t, id) { return new RegExp('<celldesigner:speciesAlias [^>]*id="' + id + '"[^>]*>').exec(t)[0]; }
function boundsOf(t, id) {
  var i = t.search(new RegExp('<celldesigner:speciesAlias [^>]*id="' + id + '"')), b = /<celldesigner:bounds [^>]*>/.exec(t.slice(i))[0];
  return ['x', 'y', 'w', 'h'].map(function (k) { return +new RegExp('\\s' + k + '="([^"]*)"').exec(b)[1]; });
}
function setBounds(t, id, q) {
  var i = t.search(new RegExp('<celldesigner:speciesAlias [^>]*id="' + id + '"')), m = /<celldesigner:bounds [^>]*>/.exec(t.slice(i));
  return t.slice(0, i + m.index) + '<celldesigner:bounds x="' + q[0] + '" y="' + q[1] + '" w="' + q[2] + '" h="' + q[3] + '"/>' + t.slice(i + m.index + m[0].length);
}
function speciesOf(t, id) { return /\sspecies="([^"]*)"/.exec(tagOf(t, id))[1]; }
function geo(g, id) { return /<y:Geometry x="([^"]+)" y="([^"]+)" width="([^"]+)" height="([^"]+)"/.exec(g.slice(g.indexOf('<node id="' + id + '"'))).slice(1).map(Number); }
function setGeo(g, id, q) {
  var i = g.indexOf('<node id="' + id + '"'), m = /<y:Geometry x="[^"]+" y="[^"]+" width="[^"]+" height="[^"]+"/.exec(g.slice(i));
  return g.slice(0, i + m.index) + '<y:Geometry x="' + q[0] + '" y="' + q[1] + '" width="' + q[2] + '" height="' + q[3] + '"' + g.slice(i + m.index + m[0].length);
}

// a map with one of each kind: the palette makes none of them, so each is made as a protein or a simple molecule and its
// type or class then written as CellDesigner writes it
var t = mk.empty({ W: 1200, H: 800 }), A = {};
function sp(key, o) { var r = mk.species(t, o); t = r.text; A[key] = r.alias; }
['RECEPTOR', 'ION_CHANNEL', 'TRUNCATED'].forEach(function (ty, k) { sp(ty, { cls: 'PROTEIN', name: ty.toLowerCase(), box: [60 + 200 * k, 60] }); });
sp('ION', { cls: 'SIMPLE_MOLECULE', name: 'Ca2+', box: [700, 60] });
sp('DRUG', { cls: 'SIMPLE_MOLECULE', name: 'a drug class', box: [900, 60] });
sp('DRUG2', { cls: 'SIMPLE_MOLECULE', name: 'aspirin', box: [1050, 60] });
['RECEPTOR', 'ION_CHANNEL', 'TRUNCATED'].forEach(function (ty) {
  var s = speciesOf(t, A[ty]);
  var ref = new RegExp('<species [^>]*id="' + s + '"[\\s\\S]*?<celldesigner:proteinReference>([^<]*)<').exec(t)[1];
  t = t.replace(new RegExp('(<celldesigner:protein id="' + ref + '"[^>]*\\stype=")GENERIC(")'), '$1' + ty + '$2');
});
['ION', 'DRUG', 'DRUG2'].forEach(function (key) {
  var s = speciesOf(t, A[key]), i = t.search(new RegExp('<species [^>]*id="' + s + '"')), j = t.indexOf('</species>', i);
  t = t.slice(0, i) + t.slice(i, j).replace(/(<celldesigner:class>)SIMPLE_MOLECULE(<)/g, '$1' + key.replace(/\d$/, '') + '$2') + t.slice(j);
});
// aspirin's ChEBI identifier as CellDesigner writes one; the drug class has none and a white fill
var rdfOf = function (sid, res) { return '<rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#" xmlns:bqbiol="http://biomodels.net/biology-qualifiers/">\n<rdf:Description rdf:about="#' + sid + '">\n<bqbiol:is>\n<rdf:Bag>\n<rdf:li rdf:resource="' + res + '"/>\n</rdf:Bag>\n</bqbiol:is>\n</rdf:Description>\n</rdf:RDF>\n'; };
(function () {
  var s = speciesOf(t, A.DRUG2), i = t.search(new RegExp('<species [^>]*id="' + s + '"')), j = t.indexOf('</celldesigner:extension>', i) + '</celldesigner:extension>'.length;
  t = t.slice(0, j) + '\n' + rdfOf(s, 'urn:miriam:chebi:CHEBI%3A15365') + t.slice(j);
  var k = t.search(new RegExp('<celldesigner:speciesAlias [^>]*id="' + A.DRUG + '"')), p = t.indexOf('<celldesigner:paint ', k);
  t = t.slice(0, p) + t.slice(p).replace(/color="[^"]*"/, 'color="ffffffff"');
})();
t = setBounds(t, A.ION, [700, 60, 50, 25]);   // an ion as a file may have it, wider than high
t = setBounds(t, A.DRUG, [900, 60, 80, 40]);

// 1. drawn as the file has them
var D = new cdr.Drawing(t, opt);
['RECEPTOR', 'ION_CHANNEL', 'TRUNCATED', 'ION', 'DRUG'].forEach(function (k) { ok(D.alias.get(A[k])[0] === k && D.alias.get(A[k])[6] === k, k + ' drawn as ' + D.alias.get(A[k])[0]); });
var svg = cdr.render(t, opt);
ok(/<circle (?=[^>]*cx="725")(?=[^>]*cy="72.5")[^>]*r="12.5"/.test(svg), 'the ion a circle of its smaller side in the box\'s middle');
ok(JSON.stringify(cdr.ionBox([700, 60, 50, 25])) === JSON.stringify([712.5, 60, 25, 25]), 'ionBox: the circle\'s square in the box\'s middle');
ok(JSON.stringify(cdr.anchorAt('ION', [700, 60, 50, 25], 'N')) === JSON.stringify([725, 60]) && JSON.stringify(cdr.anchorAt('ION', [700, 60, 50, 25], 'E')) === JSON.stringify([737.5, 72.5]), 'an ion\'s lines end on its circle');
ok(cdr.kindOf('PROTEIN', 'GENERIC') === 'PROTEIN' && cdr.kindOf('PROTEIN', 'RECEPTOR') === 'RECEPTOR' && cdr.kindOf('GENE', 'RECEPTOR') === 'GENE', 'kindOf');

// 2. an ion, one measure: shown as its circle's square, written back unchanged, moved by the same amount, resized round
var g = ed.graphml(t, null, opt);
ok(JSON.stringify(geo(g, A.ION)) === JSON.stringify([712.5, 60, 25, 25]), 'the ion shown as its square: ' + geo(g, A.ION));
ok(/circle/.test(g.slice(g.indexOf('<node id="' + A.ION + '"'), g.indexOf('</node>', g.indexOf('<node id="' + A.ION + '"')))), 'the ion\'s node marked round');
ok(ed.apply(t, g, opt) === t, 'nothing changed: the file byte for byte');
var t2 = ed.apply(t, setGeo(g, A.ION, [722.5, 65, 25, 25]), opt);
ok(JSON.stringify(boundsOf(t2, A.ION)) === JSON.stringify([710, 65, 50, 25]), 'moved: the file\'s 50 by 25 moved by the same amount: ' + boundsOf(t2, A.ION));
var t3 = ed.apply(t, setGeo(g, A.ION, [712.5, 60, 40, 40]), opt), b3 = boundsOf(t3, A.ION);
ok(b3[2] === 40 && b3[3] === 40, 'resized: written with w equal to h: ' + b3);

// 3. Replace with SBGN glyphs
ok(D.alias.get(A.DRUG2)[0] === 'DRUG', 'a drug with an identifier drawn as a drug too');
ok(mk.cdOnlyKinds(t) === 6, 'six of CellDesigner\'s own kinds: ' + mk.cdOnlyKinds(t));
var S = mk.sbgnKinds(t), D4 = new cdr.Drawing(S.text, opt);
ok(mk.cdOnlyKinds(S.text) === 0, 'none left');
ok(['RECEPTOR', 'ION_CHANNEL', 'TRUNCATED'].every(function (k) { return D4.alias.get(A[k])[0] === 'PROTEIN' && D4.alias.get(A[k])[3] === k.toLowerCase(); }), 'the three proteins generic, their names kept');
ok(D4.alias.get(A.ION)[0] === 'SIMPLE_MOLECULE' && D4.alias.get(A.DRUG2)[0] === 'SIMPLE_MOLECULE', 'the ion and the drug with a compound identifier simple molecules');
ok(D4.alias.get(A.DRUG)[0] === 'UNKNOWN', 'a drug with no compound identifier unknown: ' + D4.alias.get(A.DRUG)[0]);
ok(/color="ffcccccc"/.test(S.text.slice(S.text.search(new RegExp('<celldesigner:speciesAlias [^>]*id="' + A.DRUG + '"')), S.text.indexOf('</celldesigner:speciesAlias>', S.text.search(new RegExp('<celldesigner:speciesAlias [^>]*id="' + A.DRUG + '"'))))), 'a white unknown takes unknown\'s grey, so it shows');
ok(JSON.stringify(boundsOf(S.text, A.ION)) === JSON.stringify([712.5, 60, 25, 25]), 'the ion\'s box its circle\'s square, so nothing jumps: ' + boundsOf(S.text, A.ION));
ok(JSON.stringify(boundsOf(S.text, A.DRUG)) === JSON.stringify([900, 60, 80, 40]), 'the drug\'s box as it was');
ok(mk.sbgnKinds(S.text).text === S.text, 'a map with none of them: unchanged (the item greyed)');
// the drug's identifiers read as the converter's drug_kind reads them: an RDF block inside its notes (where a complex's
// member keeps it) counts, an identifier only written in the notes' text does not
var sD = speciesOf(t, A.DRUG), withNotes = function (inner) { var i = t.search(new RegExp('<species [^>]*id="' + sD + '"')); return t.slice(0, i) + t.slice(i).replace(/(<species [^>]*>)/, '$1\n<notes><html xmlns="http://www.w3.org/1999/xhtml"><body>' + inner + '</body></html></notes>'); };
ok(new cdr.Drawing(mk.sbgnKinds(withNotes(rdfOf(sD, 'urn:miriam:obo.chebi:CHEBI%3A15365'))).text, opt).alias.get(A.DRUG)[0] === 'SIMPLE_MOLECULE', 'a drug with its compound identifier in an RDF block inside its notes: a simple molecule');
ok(new cdr.Drawing(mk.sbgnKinds(withNotes('Also urn:miriam:obo.chebi:CHEBI:15365 in the text.')).text, opt).alias.get(A.DRUG)[0] === 'UNKNOWN', 'an identifier only in the notes\' text: unknown');

// 4. a renamed copy splits off
var u = mk.species(t, { cls: 'PROTEIN', name: 'PKA', box: [60, 300] }), P1 = u.alias; t = u.text;
u = mk.species(t, { cls: 'PROTEIN', name: 'target', box: [400, 300] }); var T1 = u.alias; t = u.text;
u = mk.species(t, { cls: 'PROTEIN', name: 'source', box: [400, 500] }); var Q1 = u.alias; t = u.text;
var R = mk.reaction(t, { from: Q1, to: T1 }); t = R.text;
t = txt(mk.residue(t, P1, { name: 'S15', state: 'phosphorylated' }));
var s0 = speciesOf(t, P1), si = t.search(new RegExp('<species [^>]*id="' + s0 + '"'));   // notes on the species, as an annotated map has them
t = t.slice(0, si) + t.slice(si).replace(/(<species [^>]*>)/, '$1\n<notes><html xmlns="http://www.w3.org/1999/xhtml"><body>kept on the original</body></html></notes>');
var c = mk.clipIn(t, mk.clipOut(t, [P1]), { dx: 0, dy: 120 }), P2 = c.ids[P1]; t = c.text;
ok(speciesOf(t, P2) === s0, 'the pasted copy shares the species');
t = txt(mk.modifier(t, R.reaction, P2, 'CATALYSIS'));
var t5 = txt(mk.rename(t, P2, 'PKA copy')), s2 = speciesOf(t5, P2);
ok(s2 !== s0 && speciesOf(t5, P1) === s0, 'renamed: a species of its own, the original kept');
var D5 = new cdr.Drawing(t5, opt);
ok(D5.alias.get(P1)[3] === 'PKA' && cdr.plainName(D5.alias.get(P2)[3]) === 'PKA copy', 'names: ' + D5.alias.get(P1)[3] + ', ' + D5.alias.get(P2)[3]);
var spec = function (x, s) { var i = x.search(new RegExp('<species [^>]*id="' + s + '"')); return x.slice(i, x.indexOf('</species>', i)); };
ok(/kept on the original/.test(spec(t5, s0)) && !/kept on the original|<notes>/.test(spec(t5, s2)), 'notes stay with the original, the copy has none');
ok(mk.features(t5, P2).residues.length === 1 && mk.features(t5, P2).residues[0].state === 'phosphorylated', 'the copy keeps its residue and state');
ok(new RegExp('<modifierSpeciesReference [^>]*species="' + s2 + '"').test(t5) && !new RegExp('<modifierSpeciesReference [^>]*species="' + s0 + '"').test(t5), 'its catalysis follows it');
ok(new RegExp('<species [^>]*id="' + s2 + '"[\\s\\S]*?<celldesigner:catalyzed reaction="' + R.reaction + '"').test(spec(t5, s2) + '</species>') && !/<celldesigner:catalyzed /.test(spec(t5, s0)), 'catalysis listed on the species that catalyses');
ok(cdr.render(t5, opt).length > 0 && ed.graphml(t5, null, opt).length > 0, 'the split map read by the drawing and the editor');
// a file of CellDesigner 4.0's form: SBML's references name no alias; the one at the split alias moves all the same
var t4 = t.replace(/<(speciesReference|modifierSpeciesReference)(\s[^>]*?)>[\s\S]*?<\/\1>/g, '<$1$2/>'), t7 = txt(mk.rename(t4, P2, 'PKA copy')), s7 = speciesOf(t7, P2);
ok(/<modifierSpeciesReference [^>]*\/>/.test(t4) && t4.indexOf('<celldesigner:alias>') < 0, 'the references written without aliases');
ok(new RegExp('<modifierSpeciesReference [^>]*species="' + s7 + '"\\s*/>').test(t7) && !new RegExp('<modifierSpeciesReference [^>]*species="' + s0 + '"').test(t7), 'a reference naming no alias follows the split');
// a copy renamed to a name holding a replacement pattern ("$&", "$'"): the name written as typed, the file still read
['A$&B', "a$'b", 'a$`b', '$$'].forEach(function (nm) {
  var tr = txt(mk.rename(t, P2, nm)), sr = speciesOf(tr, P2), Dr = null;
  try { Dr = new cdr.Drawing(tr, opt); } catch (e) { /* the check below says it */ }
  var nm1 = nm.replace(/&/g, '&amp;');
  ok(Dr && cdr.plainName(Dr.alias.get(P2)[3]) === nm && new RegExp('<species [^>]*name="' + nm1.replace(/[$`']/g, '\\$&') + '"').test(spec(tr, sr)) && (spec(tr, sr).indexOf('<celldesigner:name>') < 0 || spec(tr, sr).indexOf('<celldesigner:name>' + nm1 + '</celldesigner:name>') >= 0)
    && new RegExp('<celldesigner:protein [^>]*name="' + nm1.replace(/[$`']/g, '\\$&') + '"').test(tr), 'a copy renamed "' + nm + '": written as typed');
});
// a residue's site name holding a replacement pattern: written as typed
['S$&1', "T$'2"].forEach(function (nm) {
  var tu = txt(mk.residue(t, Q1, { state: 'phosphorylated' })), tr = txt(mk.residueName(tu, Q1, 0, nm)), f = null;   // a residue with no name yet
  try { f = mk.features(tr, Q1).residues[0]; new cdr.Drawing(tr, opt); } catch (e) { f = null; }
  ok(f && f.name === nm, 'a residue named "' + nm + '": written as typed');
});
// a sole alias: renamed in place; its identifiers and notes dropped, unless the file gives the new name as its own
var sT = speciesOf(t, T1), ti = t.search(new RegExp('<species [^>]*id="' + sT + '"')), tj = t.indexOf('</celldesigner:extension>', ti) + '</celldesigner:extension>'.length;
t = t.slice(0, tj) + '\n' + rdfOf(sT, 'urn:miriam:hgnc.symbol:TGT1') + t.slice(tj);
t = t.slice(0, ti) + t.slice(ti).replace(/(<species [^>]*>)/, '$1\n<notes><html xmlns="http://www.w3.org/1999/xhtml"><body>Synonyms: target one, TGT-A<br/>Binds target two.</body></html></notes>');
var t6 = txt(mk.rename(t, T1, 'target renamed'));
ok(speciesOf(t6, T1) === sT && cdr.plainName(new cdr.Drawing(t6, opt).alias.get(T1)[3]) === 'target renamed', 'a sole alias: renamed in place, its species kept');
ok(!/<notes>|TGT1/.test(spec(t6, sT)), 'a new name: identifiers and notes dropped');
ok(/Synonyms: target one/.test(spec(txt(mk.rename(t, T1, 'Target  One')), sT)) && /TGT1/.test(spec(txt(mk.rename(t, T1, 'Target  One')), sT)), 'a name in its Synonyms line (case and spaces aside): identity kept');
ok(/TGT1/.test(spec(txt(mk.rename(t, T1, 'tgt1')), sT)), 'its HGNC symbol: identity kept');
ok(!/TGT1/.test(spec(txt(mk.rename(t, T1, 'target two')), sT)), 'a name only mentioned in the notes\' text: dropped');
ok(txt(mk.rename(t, T1, 'target')) === t, 'the same name: nothing changed');
ok(/Synonyms: target one/.test(spec(txt(mk.rename(t, T1, 'TARGET')), sT)) && /TGT1/.test(spec(txt(mk.rename(t, T1, 'TARGET')), sT)), 'the same name but for case ("target" to "TARGET"): identity kept');
// a name in CellDesigner's codes (IFN_minus__gamma_), changed only in case or spaces as typed: identity kept
var tG = t.replace(new RegExp('(<(?:species|celldesigner:species) [^>]*id="' + sT + '"[^>]*name=")target"', 'g'), '$1IFN_minus__gamma_"').replace(/<celldesigner:name>target<\/celldesigner:name>/g, '<celldesigner:name>IFN_minus__gamma_</celldesigner:name>');
ok(/TGT1/.test(spec(tG, sT)) && /TGT1/.test(spec(txt(mk.rename(tG, T1, 'IFN-\u0393')), sT)) && /TGT1/.test(spec(txt(mk.rename(tG, T1, 'ifn-\u03b3 ')), sT)), 'a coded name changed only in case or spaces ("IFN-\u03b3" to "IFN-\u0393", "ifn-\u03b3 "): identity kept');
// a copy renamed to a name the file gives as its own: split off with its identifiers, which name its new metaid (SBML's
// rdf:about follows the metaid, else no tool reads them); a sole alias renamed in place keeps its metaid
var tk = t.slice(0, t.indexOf('</celldesigner:extension>', t.search(new RegExp('<species [^>]*id="' + s0 + '"'))) + '</celldesigner:extension>'.length);
tk = tk + '\n' + rdfOf(s0, 'urn:miriam:hgnc.symbol:PRKACA') + t.slice(tk.length);
var t8 = txt(mk.rename(tk, P2, 'prkaca')), s8 = speciesOf(t8, P2), sp8 = spec(t8, s8), mt8 = (/<species [^>]*metaid="([^"]*)"/.exec(sp8) || [])[1];
ok(s8 !== s0 && /PRKACA/.test(sp8), 'a copy renamed to its HGNC symbol: split off, its identifiers kept');
ok(!!mt8 && new RegExp('rdf:about="#' + mt8 + '"').test(sp8) && !new RegExp('rdf:about="#' + s0 + '"').test(sp8), 'its rdf:about names its own metaid (' + mt8 + ')');
var mT0 = (/<species [^>]*metaid="([^"]*)"/.exec(spec(t, sT)) || [])[1], t9 = txt(mk.rename(t, T1, 'TGT1'));
ok((/<species [^>]*metaid="([^"]*)"/.exec(spec(t9, sT)) || [])[1] === mT0, 'a sole alias renamed in place keeps its metaid');

// Replace with SBGN glyphs on maps whose receptor ends an arm of an association (lines the editor's GraphML does not
// carry): every bend point drawn where it was, the line's ends on the new outline (the data repository's
// test-maps/celldesigner-pdf, CellDesigner's own files and PDFs)
['covid-interferon-1-v01', 'covid-renin-angiotensin-v01'].forEach(function (m) {
  var f = path.join(here, 'test-maps/celldesigner-pdf', m + '.xml');
  if (!fs.existsSync(f)) { console.log('not found, skipped: ' + f); return; }
  var t0 = fs.readFileSync(f, 'utf8'), t1 = mk.sbgnKinds(t0).text, H = [t0, t1].map(function (x) { var D = new cdr.Drawing(x, opt); D.svg(); return D.hitReactions; });
  var moved = [];
  H[0].forEach(function (v, rid) {
    var w = H[1].get(rid);
    v.lines.forEach(function (pl, i) { for (var j = 1; j < pl.length - 1; j++) { var q = w && w.lines[i] && w.lines[i][j]; if (!q || Math.hypot(pl[j][0] - q[0], pl[j][1] - q[1]) > 0.15) moved.push(rid); } });
  });
  ok(!moved.length, m + ': every bend drawn where it was after Replace with SBGN glyphs' + (moved.length ? ' (moved: ' + moved.join(' ') + ')' : ''));
});

console.log(n + ' checks: ' + (bad ? bad + ' wrong' : 'all right'));
process.exit(bad ? 1 : 0);
