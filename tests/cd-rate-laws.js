// Rate laws left naming a species their reaction no longer has (cd_make.lawGaps, said by the editor's CellDesigner part,
// notes/rate-law-warning.md), on every CellDesigner file with rate laws among those named (default: test-maps/sbml, the
// BioModels files). Checked: (a) a file against itself and against a plain write by cd_edit: no gap; (b) for every
// reaction with a law, each participant species its law names taken off the reaction by moving that line's end to a
// species the reaction does not have (cd_edit, as the editor writes a moved end): lawGaps names exactly that species,
// not deleted, and the undo (the file before) names none; (c) each species alias deleted (cd_make.remove): every reaction
// left whose law names a species it lost is reported, deleted where the species went with it, and nothing else; (d)
// after every edit of (b) and (c), every name a law left uses exists in the file or is reported by lawGaps as deleted;
// lawSays gives one line ending with the law left unchanged; every file written reads as XML.
//   node tests/cd-rate-laws.js [CellDesigner files or folders ...]
var fs = require('fs'), path = require('path');
var here = path.join(__dirname, '..'), ed = require(path.join(here, 'renderers/converter/cd_edit.js')), mk = require(path.join(here, 'renderers/converter/cd_make.js'));
var DP = require('@xmldom/xmldom').DOMParser, opt = { DOMParser: DP };
var args = process.argv.slice(2), files = [];
(args.length ? args : [path.join(here, 'test-maps', 'sbml')]).forEach(function walk(p) {
  var st; try { st = fs.statSync(p); } catch (e) { return; }
  if (st.isDirectory()) fs.readdirSync(p).sort().forEach(function (f) { walk(path.join(p, f)); });
  else if (/\.xml$/.test(p)) { var t = fs.readFileSync(p, 'utf8'); if (/<sbml[\s>]/.test(t.slice(0, 3000)) && t.indexOf('celldesigner') >= 0 && t.indexOf('<kineticLaw') >= 0) files.push(p); }
});
var bad = 0, ran = 0, fail = function (m) { bad++; console.log('FAIL ' + m); };
function rx(t) {   // rid -> { parts: species ids, uses: species ids its law names }, and the species ids
  var sp = {}, out = {}, m, re = /<species(?=\s)[^>]*\sid="([^"]*)"/g;
  while ((m = re.exec(t))) sp[m[1]] = 1;
  var r = /<reaction(?=\s)[^>]*\sid="([^"]*)"[\s\S]*?<\/reaction>/g;
  while ((m = r.exec(t))) {
    var body = m[0], law = /<kineticLaw[\s\S]*?<\/kineticLaw>/.exec(body), own = {}, x;
    if (!law) continue;
    var pr = /<(?:parameter|localParameter)(?=\s)[^>]*\sid="([^"]*)"/g; while ((x = pr.exec(law[0]))) own[x[1]] = 1;
    var uses = {}, ci = /<ci(?:\s[^>]*)?>\s*([^<\s]+)\s*<\/ci>/g; while ((x = ci.exec(law[0]))) if (!own[x[1]]) uses[x[1]] = 1;
    var parts = {}, rf = /<(?:speciesReference|modifierSpeciesReference)(?=\s)[^>]*\sspecies="([^"]*)"/g; while ((x = rf.exec(body))) parts[x[1]] = 1;
    out[m[1]] = { parts: parts, uses: Object.keys(uses), all: law[0] };
  }
  return { rx: out, sp: sp };
}
function declared(t) {   // every id a law may name: species, compartments, parameters, function definitions, reactions
  var ids = {}, m, re = /<(?:species|compartment|parameter|functionDefinition|reaction)(?=\s)[^>]*\sid="([^"]*)"/g;
  while ((m = re.exec(t))) ids[m[1]] = 1;
  return ids;
}
function exists(tag, t, gaps) {   // (d): every name a law uses declared, or reported as a deleted species
  var D = declared(t), told = {}, R = rx(t);
  gaps.forEach(function (g) { g.names.forEach(function (n) { if (n.deleted) told[g.reaction + ' ' + n.species] = 1; }); });
  Object.keys(R.rx).forEach(function (rid) {
    var all = R.rx[rid].all, own = {}, x, pr = /<(?:parameter|localParameter)(?=\s)[^>]*\sid="([^"]*)"/g;
    while ((x = pr.exec(all))) own[x[1]] = 1;
    var ci = /<ci(?:\s[^>]*)?>\s*([^<\s]+)\s*<\/ci>/g;
    while ((x = ci.exec(all))) if (!own[x[1]] && !D[x[1]] && x[1] !== 'time' && !told[rid + ' ' + x[1]]) fail(tag + ': ' + rid + "'s law names " + x[1] + ', declared nowhere and not said');
  });
}
function xml(tag, t) {   // the file written reads as XML (a wrapper cut wrongly would leave tags unclosed)
  var err = null;
  try { new DP({ onError: function (level, msg) { if (level !== 'warning' && !err) err = msg; } }).parseFromString(t, 'application/xml'); } catch (e) { err = err || e.message; }
  if (err) fail(tag + ': the file written is not XML (' + String(err).split('\n')[0] + ')');
}
function says(tag, gaps) {
  var s = mk.lawSays(gaps);
  if (gaps.length && !/ (it was|they were) not changed\.$/.test(s)) fail(tag + ': the note reads "' + s + '"');
  if (!gaps.length && s !== '') fail(tag + ': a note with no gap');
}
files.forEach(function (f) {
  var name = path.basename(f), t = fs.readFileSync(f, 'utf8'), g, R0 = rx(t);
  try { g = ed.graphml(t, null, opt); } catch (err) { console.log(name + ': not drawn by the editor, left out (' + String(err && err.message || err).slice(0, 80) + ')'); return; }
  ran++;
  // (a)
  if (mk.lawGaps(t, t).length) fail(name + ': gaps against itself');
  var plain = ed.apply(t, g, opt);
  if (mk.lawGaps(t, plain).length) fail(name + ': gaps after a plain write');
  // (b): each line whose end is at a species the law names, moved to a species the reaction does not have
  var aliases = {}, m, re = /<celldesigner:(?:speciesAlias|complexSpeciesAlias) id="([^"]*)" species="([^"]*)"/g;
  while ((m = re.exec(t))) aliases[m[1]] = m[2];
  var inCx = {}, cx = /<celldesigner:speciesAlias id="([^"]*)"[^>]*\scomplexSpeciesAlias="/g;
  while ((m = cx.exec(t))) inCx[m[1]] = 1;
  var free = Object.keys(aliases).filter(function (a) { return !inCx[a] && g.indexOf('<node id="' + a + '"') >= 0; });   // never a complex's member (the editor refuses it)
  var edges = [], e = /<edge id="([^"|]*)\|([abmrp]\d*)" source="([^"]*)" target="([^"]*)"/g;
  while ((m = e.exec(g))) edges.push({ rid: m[1], part: m[2], s: m[3], t: m[4] });
  var moved = 0;
  edges.forEach(function (q) {
    var j = q.part === 'b' || /^p/.test(q.part) ? 1 : 0, at = j ? q.t : q.s, sid = aliases[at], r = R0.rx[q.rid];
    if (!r || !sid || r.uses.indexOf(sid) < 0) return;
    var mine = edges.filter(function (o) { return o.rid === q.rid; }).map(function (o) { return [o.s, o.t]; }).reduce(function (a, b) { return a.concat(b); }, []);
    var to = free.filter(function (a) { return mine.indexOf(a) < 0 && !r.parts[aliases[a]] && aliases[a] !== sid; })[0];
    if (!to) return;
    var id = q.rid + '|' + q.part, i = g.indexOf('<edge id="' + id + '"'), te = g.indexOf('>', i), att = j ? 'target' : 'source';
    var g1 = g.slice(0, i) + g.slice(i, te + 1).replace(new RegExp('(\\s' + att + '=")[^"]*"'), '$1' + to + '"') + g.slice(te + 1);
    var out = ed.apply(t, g1, opt), tag = name + ' ' + id + ' ' + at + ' -> ' + to;
    var R1 = rx(out);
    if (!R1.rx[q.rid]) return fail(tag + ': the reaction went');
    var still = R1.rx[q.rid].parts[sid];   // another of the reaction's lines may hold the same species (a modifier and a reactant)
    var gaps = mk.lawGaps(t, out), want = still ? [] : [q.rid + ' ' + sid + ' false'];
    var got = [].concat.apply([], gaps.map(function (x) { return x.names.map(function (n) { return x.reaction + ' ' + n.species + ' ' + n.deleted; }); }));
    if (got.join() !== want.join()) fail(tag + ': said ' + JSON.stringify(got) + ', expected ' + JSON.stringify(want));
    if (mk.lawGaps(out, t).length) fail(tag + ': the undo says a gap');
    says(tag, gaps); exists(tag, out, gaps); xml(tag, out);
    moved++;
  });
  // (c): each species alias deleted
  var deleted = 0;
  Object.keys(aliases).forEach(function (a) {
    var out, tag = name + ' delete ' + a;
    try { out = mk.remove(t, [a]); } catch (err) { if (!(err && err.refused)) fail(tag + ': ' + (err && err.message || err)); return; }
    var R1 = rx(out), want = [];
    Object.keys(R1.rx).forEach(function (rid) {
      var b = R0.rx[rid], n = R1.rx[rid];
      if (!b) return;
      n.uses.forEach(function (s) { if (R0.sp[s] && (!R1.sp[s] || b.parts[s] && !n.parts[s])) want.push(rid + ' ' + s + ' ' + !R1.sp[s]); });
    });
    var gaps = mk.lawGaps(t, out), got = [].concat.apply([], gaps.map(function (x) { return x.names.map(function (n) { return x.reaction + ' ' + n.species + ' ' + n.deleted; }); }));
    if (got.sort().join() !== want.sort().join()) fail(tag + ': said ' + JSON.stringify(got) + ', expected ' + JSON.stringify(want));
    if (mk.lawGaps(out, t).length) fail(tag + ': the undo says a gap');
    says(tag, gaps); exists(tag, out, gaps); xml(tag, out);
    if (got.length) deleted++;
  });
  console.log(name + ': ' + moved + ' ends moved off a species a law names, ' + deleted + ' deletes that leave a law naming a lost species');
  if (!moved) fail(name + ': no end moved (the test found no case)');
});
// cases read by hand in ota2015, so the test does not only check lawGaps against its own rule
var KNOWN = { 'biomodels-BIOMD0000000899-ota2015.xml': [['sa1', 're1 s1 true'], ['sa7', 're4 s7 true,re5 s7 true'], ['sa9', '']] };   // Activator re1's modifier; GDI re4's inhibitor and re5's; sa9 a base reactant, its reaction gone whole
files.forEach(function (f) {
  (KNOWN[path.basename(f)] || []).forEach(function (k) {
    var t = fs.readFileSync(f, 'utf8'), out = mk.remove(t, [k[0]]), got = [].concat.apply([], mk.lawGaps(t, out).map(function (x) { return x.names.map(function (n) { return x.reaction + ' ' + n.species + ' ' + n.deleted; }); }));
    if (got.sort().join() !== k[1]) fail(path.basename(f) + ' delete ' + k[0] + ': expected ' + k[1] + ', said ' + JSON.stringify(got)); else console.log(path.basename(f) + ' delete ' + k[0] + ': ' + k[1]);
  });
});
if (!ran) fail('no CellDesigner file with rate laws found');
console.log(bad ? bad + ' failed' : 'all ' + ran + ' files ok');
process.exit(bad ? 1 : 0);
