// cd_make.js's copy and paste (clipOut, clipIn) on the demo's and the test set's CellDesigner maps, as the editor does it
// (editor/src/cdcreate.js cdClipIn): a piece of a map (a compartment with what it holds where there is one, else its first
// species and complexes; the reactions between them) cut from the file, pasted into the same map (shifted) and into
// another map, and the editor's GraphML made again from the file with the paste. Checks:
//   1. every id (aliases, species, compartments, reactions, proteins, genes, RNAs) and every metaid of the result unique;
//   2. every reference resolves: an alias's species, compartmentAlias and complexSpeciesAlias, a species' compartment and
//      reference, a residue its state names, an included species' complex, a reaction's aliases with their species;
//   3. each pasted alias's text is the copied one but for ids, references and places; a species the paste made keeps
//      the copied text (notes, annotation, identity) but for ids, references and its catalysed reactions;
//   4. pasted into its own map at the same compartment, every species is a new alias of the one copied (no new species);
//   5. cd_edit's GraphML of the result has a node for every pasted alias and a square for every pasted reaction that has
//      one, and writing that GraphML back (apply) leaves the file as it is;
//   6. what the paste added is all of what changed: the map's own aliases, species and reactions are as they were but for
//      the catalysed reactions listed on joined species and the map's size;
//   7. a joined species whose notes or annotation differ is named, the map's kept.
//   node tests/clip-cd.js --data=<clone of the site's data repository> | CellDesigner files or folders ...   (--data: its maps and test set)
var fs = require('fs'), path = require('path');
var here = path.join(__dirname, '..'), mk = require(path.join(here, 'renderers/converter/cd_make.js')), ed = require(path.join(here, 'renderers/converter/cd_edit.js'));
var X = require('@xmldom/xmldom'), opt = { DOMParser: X.DOMParser };
var args = process.argv.slice(2), dataArg = args.filter(function (a) { return /^--data=/.test(a); })[0], files = [];
args = args.filter(function (a) { return !/^--data=/.test(a); });
if (!args.length && !dataArg) { console.log('give --data=<clone of the site\'s data repository>, or CellDesigner files or folders'); process.exit(2); }
(args.length ? args : [path.join(dataArg.slice(7), 'maps'), path.join(dataArg.slice(7), 'test-maps/test-set/maps')]).forEach(function walk(p) {
  var st; try { st = fs.statSync(p); } catch (e) { return; }
  if (st.isDirectory()) fs.readdirSync(p).sort().forEach(function (f) { walk(path.join(p, f)); });
  else if (/\.xml$/.test(p) && /<celldesigner:modelDisplay/.test(fs.readFileSync(p, 'utf8').slice(0, 20000))) files.push(p);
});
function tags(t, re) { var out = [], m; re = new RegExp(re.source, 'g'); while ((m = re.exec(t))) out.push(m[0]); return out; }
function at(tag, k) { var m = new RegExp('\\s' + k + '="([^"]*)"').exec(tag); return m ? m[1] : null; }
var ALIAS = /<celldesigner:(?:compartmentAlias|complexSpeciesAlias|speciesAlias)\s[^>]*>/;
function els(t, open, close) {   // { id: text } of the elements opened by open
  var out = {}, re = new RegExp(open.source, 'g'), m;
  while ((m = re.exec(t))) { var e = t.indexOf(close, m.index); out[at(m[0], 'id')] = t.slice(m.index, e + close.length); }
  return out;
}
function aliasesOf(t) {
  var o = {};
  [['compartmentAlias'], ['complexSpeciesAlias'], ['speciesAlias']].forEach(function (k) {
    var e = els(t, new RegExp('<celldesigner:' + k[0] + '\\s[^>]*>'), '</celldesigner:' + k[0] + '>');
    Object.keys(e).forEach(function (id) { o[id] = e[id]; });
  });
  return o;
}
function speciesOf(t) { var a = els(t, /<species\s[^>]*>/, '</species>'), b = els(t, /<celldesigner:species\s[^>]*>/, '</celldesigner:species>'); Object.keys(b).forEach(function (k) { a[k] = b[k]; }); return a; }
function reactionsOf(t) { return els(t, /<reaction\s[^>]*>/, '</reaction>'); }
function check(t, why) {   // 1 and 2
  var bad = [], seen = {};
  tags(t, /<(?:celldesigner:(?:compartmentAlias|complexSpeciesAlias|speciesAlias|species|protein|gene|RNA|AntisenseRNA)|species|compartment|reaction)\s[^>]*>/).forEach(function (tag) {
    var id = at(tag, 'id'); if (id == null) return;
    if (seen[id]) bad.push('id ' + id + ' twice'); seen[id] = 1;
  });
  var metas = {};
  tags(t, /\smetaid="[^"]*"/).forEach(function (a) { var v = a.slice(9, -1); if (metas[v]) bad.push('metaid ' + v + ' twice'); metas[v] = 1; });
  var A = aliasesOf(t), S = speciesOf(t), R = els(t, /<celldesigner:(?:protein|gene|RNA|AntisenseRNA)\s[^>]*>/, '');
  var C = {}; tags(t, /<compartment\s[^>]*>/).forEach(function (tag) { C[at(tag, 'id')] = 1; });
  Object.keys(A).forEach(function (id) {
    var tag = ALIAS.exec(A[id])[0], sp = at(tag, 'species'), ca = at(tag, 'compartmentAlias'), cx = at(tag, 'complexSpeciesAlias');
    if (sp && !S[sp]) bad.push(id + ': no species ' + sp);
    if (ca && !(A[ca] && /^<celldesigner:compartmentAlias/.test(A[ca]))) bad.push(id + ': no compartment alias ' + ca);
    if (cx && !(A[cx] && /^<celldesigner:complexSpeciesAlias/.test(A[cx]))) bad.push(id + ': no complex ' + cx);
    if (/^<celldesigner:compartmentAlias/.test(tag) && !C[at(tag, 'compartment')]) bad.push(id + ': no compartment ' + at(tag, 'compartment'));
  });
  Object.keys(S).forEach(function (sid) {
    var x = S[sid], head = /^<[^>]*>/.exec(x)[0], c = at(head, 'compartment'), ref = /Reference>([^<]*)</.exec(x), cs = /<celldesigner:complexSpecies>([^<]*)</.exec(x);
    if (c && !C[c]) bad.push(sid + ': no compartment ' + c);
    if (ref && R[ref[1]] == null) bad.push(sid + ': no reference ' + ref[1]);
    if (cs && !S[cs[1]]) bad.push(sid + ': no complex species ' + cs[1]);
    if (ref && R[ref[1]] != null) {
      var rt = new RegExp('<celldesigner:(protein|gene|RNA|AntisenseRNA)(?=\\s)[^>]*\\sid="' + ref[1] + '"').exec(t);
      var end = rt ? t.indexOf('</celldesigner:' + rt[1] + '>', rt.index) : -1, body = rt ? t.slice(rt.index, end < 0 ? rt.index + rt[0].length : end) : '';
      tags(x.replace(/<celldesigner:listOfCatalyzedReactions>[\s\S]*?<\/celldesigner:listOfCatalyzedReactions>/, ''), /<celldesigner:modification\s[^>]*residue="[^"]*"[^>]*>/).forEach(function (m) {
        if (body.indexOf('id="' + at(m, 'residue') + '"') < 0) bad.push(sid + ': no residue ' + at(m, 'residue'));
      });
    }
  });
  var RX = reactionsOf(t);
  Object.keys(RX).forEach(function (rid) {
    tags(RX[rid], /<[^>]*\salias="[^"]*"[^>]*>/).forEach(function (tag) {
      var a = at(tag, 'alias'), s = at(tag, 'species') || at(tag, 'reactant') || at(tag, 'product');
      if (!A[a]) bad.push(rid + ': no alias ' + a);
      else if (s && at(ALIAS.exec(A[a])[0], 'species') !== s) bad.push(rid + ': ' + a + ' is not of ' + s);
    });
    tags(RX[rid], /<[^>]*\saliases="[^"]*"[^>]*>/).forEach(function (tag) { at(tag, 'aliases').split(',').forEach(function (a) { if (!A[a]) bad.push(rid + ': no alias ' + a); }); });
  });
  return bad.map(function (b) { return why + ': ' + b; });
}
// an element's text with ids, references, places and its catalysed reactions taken out: what must stay as copied
function bare(x) {
  return x.replace(/<celldesigner:listOfCatalyzedReactions>[\s\S]*?<\/celldesigner:listOfCatalyzedReactions>\s*/, '')
    .replace(/\s(id|metaid|species|compartment|compartmentAlias|complexSpeciesAlias|rdf:about|x|y)="[^"]*"/g, '')
    .replace(/(Reference>|complexSpecies>)[^<]*</g, '$1<').replace(/\sresidue="[^"]*"/g, '');
}
function piece(t) {   // the aliases copied: a compartment and what it holds where there is one, else the first five tops
  var A = aliasesOf(t), tops = Object.keys(A).filter(function (id) { return !at(ALIAS.exec(A[id])[0], 'complexSpeciesAlias'); });
  var comp = tops.filter(function (id) { return /^<celldesigner:compartmentAlias/.test(A[id]) && tops.some(function (j) { return at(ALIAS.exec(A[j])[0], 'compartmentAlias') === id; }); })[0];
  var pick = comp ? [comp].concat(tops.filter(function (id) { return at(ALIAS.exec(A[id])[0], 'compartmentAlias') === comp; })) : tops.filter(function (id) { return !/^<celldesigner:compartmentAlias/.test(A[id]); }).slice(0, 5);
  var cx = tops.filter(function (id) { return /^<celldesigner:complexSpeciesAlias/.test(A[id]) && pick.indexOf(id) < 0; })[0];
  return cx ? pick.concat([cx]) : pick;
}
function nodes(g) { var o = {}; g.replace(/<node id="([^"]*)"/g, function (a, b) { o[b] = 1; }); return o; }

var bad = 0, n = 0, joinedAll = 0, made = 0;
function fail(f, msgs) { msgs.slice(0, 8).forEach(function (s) { console.log('  ' + path.basename(f) + ': ' + s); }); bad += msgs.length ? 1 : 0; }
var texts = files.map(function (f) { return fs.readFileSync(f, 'utf8'); });
files.forEach(function (f, fi) {
  var t = texts[fi], ids = piece(t), c, errs = [];
  if (!ids.length) return;
  try { c = mk.clipOut(t, ids); } catch (e) { fail(f, ['clipOut: ' + e.message]); return; }
  if (!c) return;
  n++;
  var cA = aliasesOf(c.text), cS = speciesOf(c.text), cR = reactionsOf(c.text), gc = nodes(ed.graphml(c.text, null, opt));
  [['itself', t, true], ['another', texts[(fi + 1) % texts.length], false]].forEach(function (q) {
    var t0 = q[1], r;
    var refs = {};   // in its own map each top lands in the compartment it was in (the editor's holder, at the copied place)
    if (q[2]) c.glyphs.forEach(function (g) { var ca = at(ALIAS.exec(aliasesOf(t)[g.id])[0], 'compartmentAlias'); if (!g.ref && ca) refs[g.id] = ca; });
    try { r = mk.clipIn(t0, c, { dx: 40, dy: 30, refs: refs }); } catch (e) { errs.push(q[0] + ': clipIn: ' + e.stack.split('\n').slice(0, 3).join(' | ')); return; }
    var t2 = r.text;
    errs = errs.concat(check(t2, q[0]));
    var A2 = aliasesOf(t2), S2 = speciesOf(t2), R2 = reactionsOf(t2), A0 = aliasesOf(t0), S0 = speciesOf(t0), R0 = reactionsOf(t0);
    Object.keys(cA).forEach(function (old) {   // 3
      var nw = r.ids[old];
      if (!A2[nw]) { errs.push(q[0] + ': ' + old + ' not pasted'); return; }
      if (bare(A2[nw]).replace(/<celldesigner:innerPosition[^>]*>/, '') !== bare(cA[old]).replace(/<celldesigner:innerPosition[^>]*>/, '')) errs.push(q[0] + ': ' + old + ' pasted as other text');
      var b0 = /<celldesigner:bounds [^>]*>/.exec(cA[old])[0], b2 = /<celldesigner:bounds [^>]*>/.exec(A2[nw])[0];
      if (Math.abs(+at(b2, 'x') - +at(b0, 'x') - 40) > 1e-6 || Math.abs(+at(b2, 'y') - +at(b0, 'y') - 30) > 1e-6) errs.push(q[0] + ': ' + old + ' not moved by the step');
    });
    var newS = Object.keys(S2).filter(function (s) { return !S0[s]; });
    made += newS.length; joinedAll += r.joined.length;
    newS.forEach(function (s) {
      var src = Object.keys(cS).filter(function (k) { return bare(cS[k]) === bare(S2[s]); })[0];
      if (!src) errs.push(q[0] + ': new species ' + s + ' is not a copied one');
    });
    if (q[2]) {   // 4: in its own map, no new species (every pasted alias lands where its copy was: same compartment)
      if (newS.length) errs.push('itself: ' + newS.length + ' new species made (' + newS.slice(0, 3).join(', ') + ')');
    }
    Object.keys(A0).forEach(function (id) {   // 6
      if (A2[id] !== A0[id]) errs.push(q[0] + ': the map\'s alias ' + id + ' changed');
    });
    Object.keys(S0).forEach(function (id) {
      if (S2[id] === undefined) errs.push(q[0] + ': the map\'s species ' + id + ' gone');
      else if (S2[id].replace(/<celldesigner:catalyzed reaction="[^"]*"\/>\s*/g, '').replace(/<celldesigner:listOfCatalyzedReactions>\s*<\/celldesigner:listOfCatalyzedReactions>\s*/, '') !==
               S0[id].replace(/<celldesigner:catalyzed reaction="[^"]*"\/>\s*/g, '').replace(/<celldesigner:listOfCatalyzedReactions>\s*<\/celldesigner:listOfCatalyzedReactions>\s*/, '')) errs.push(q[0] + ': the map\'s species ' + id + ' changed');
    });
    Object.keys(R0).forEach(function (id) { if (R2[id] !== R0[id]) errs.push(q[0] + ': the map\'s reaction ' + id + ' changed'); });
    if (Object.keys(cR).length !== r.reactions.length) errs.push(q[0] + ': ' + Object.keys(cR).length + ' reactions copied, ' + r.reactions.length + ' pasted');
    var g;   // 5
    try { g = ed.graphml(t2, null, opt); } catch (e) { errs.push(q[0] + ': GraphML: ' + e.message); return; }
    var N = nodes(g);
    Object.keys(r.ids).forEach(function (old) { if (!N[r.ids[old]]) errs.push(q[0] + ': no node for ' + r.ids[old]); });
    Object.keys(cR).forEach(function (old, k) { if (gc[old + '|proc'] && !N[r.reactions[k] + '|proc']) errs.push(q[0] + ': no square for ' + r.reactions[k]); });
    var back; try { back = ed.apply(t2, g, opt); } catch (e) { errs.push(q[0] + ': apply: ' + e.message); return; }
    if (back !== t2) errs.push(q[0] + ': writing its GraphML back changes the file');
  });
  fail(f, errs);
});
// 7. a joined species whose notes or annotation differ from the copied ones is named (differ), the map's kept
(function () {
  var f = files.filter(function (p) { return /aspirin-celldesigner\.xml$/.test(p); })[0];
  if (!f) return;
  var t = fs.readFileSync(f, 'utf8'), c = mk.clipOut(t, ['sa_n1', 'sa_n4']), t2 = t.replace('urn:miriam:obo.chebi:CHEBI%3A32395', 'urn:miriam:obo.chebi:CHEBI%3A15843'), r = mk.clipIn(t2, c, { dx: 20, dy: 20 });
  var errs = [];
  if (r.joined.join() !== 'arachidonate,PGG2') errs.push('joined ' + r.joined.join());
  if (r.differ.join() !== 'arachidonate') errs.push('differ ' + r.differ.join());
  if (r.text.indexOf('CHEBI%3A32395') >= 0) errs.push('the copied annotation was written over the map\'s');
  n++; fail(f, errs.map(function (e) { return 'notes differ: ' + e; }));
})();
console.log(n + ' maps, ' + bad + ' with problems; species joined ' + joinedAll + ', made ' + made);
process.exit(bad ? 1 : 0);
