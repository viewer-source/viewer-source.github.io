// Free texts in cd_make and cdrender (book/free-text.md, The build), in Node: the texts of every CellDesigner file in
// the data's test-maps/celldesigner-pdf/free-text-*.xml read (words without MINERVA's lines, box, size, paint, a
// hidden layer's marked); on every CellDesigner demo map and two CellDesigner files with layers, a text added, changed
// (words, box, size, paint) and removed gives the file back byte for byte, a CRLF file too; a new text written on the
// layer Free text with MINERVA's two clear lines, its words escaped; a background added beside it keeps its own layer;
// cdrender draws it as words alone, in its colour, from the box's top left, MINERVA's lines left out; the fit's box no
// narrower than CellDesigner 4.4.2 needed for Glycolysis at 30 and 12 (free-text-edges-v07) and every text of
// free-text-check-v08 that CellDesigner showed whole, and v09's line at every size 8 to 30.
//   node tests/cd-free-text.js   (the data's maps/ and test-maps/ in viewer/, as for tests/cd-make.js)
var fs = require('fs'), path = require('path'), here = path.join(__dirname, '..');
var mk = require(here + '/renderers/converter/cd_make.js'), cd = require(here + '/renderers/converter/cdrender.js'), DP = require('@xmldom/xmldom').DOMParser;
var data = here, pdf = path.join(data, 'test-maps', 'celldesigner-pdf'), bad = 0, n = 0;
var ok = function (w, v, m) { n++; if (!v) { bad++; console.log('WRONG ' + w + (m ? '  ' + m : '')); } };
var draw = function (t) { return cd.render(t, { DOMParser: DP, groups: true }); };
// reading
var v08 = fs.readFileSync(path.join(pdf, 'free-text-check-v08.xml'), 'utf8'), F8 = mk.freeTexts(v08);
ok('v08: twelve texts read', F8.length === 12, F8.length);
ok('v08: words without MINERVA’s lines', F8[4].words === 'Pentose phosphate\npathway' && F8[4].keys.join() === 'BackgroundColor:#ffffff00,BorderColor:#ffffff00', JSON.stringify(F8[4]));
ok('v08: box, size, paint', F8[0].box.join() === '100,1420,152,47' && F8[0].size === 30 && F8[0].paint === 'ff000000');
var mito = fs.readFileSync(path.join(data, 'test-maps', 'sets', 'quick', 'Mitochondrial_biogenesis.xml'), 'utf8'), pdo = fs.readFileSync(path.join(data, 'test-maps', 'sets', 'quick', 'PD_map_overview.xml'), 'utf8');
fs.readdirSync(pdf).filter(function (f) { return /^free-text-.*\.xml$/.test(f); }).forEach(function (f) { try { mk.freeTexts(fs.readFileSync(path.join(pdf, f), 'utf8')); } catch (e) { ok(f + ': read', false, e.message); } });
// a text with no notes, notes written empty, MINERVA's lines first: its words changed
(function () {
  var r = mk.freeText(v08, { words: 'seed', box: [10, 20, 90, 40], size: 14 }), t = r.text, k = r.n, x = mk.freeTexts(t).filter(function (g) { return g.n === k; })[0];
  var noNotes = t.replace(/(<celldesigner:layerNotes>\nseed\n[^<]*<\/celldesigner:layerNotes>\n)/, '');
  var empty = t.replace(/<celldesigner:layerNotes>\nseed\n[^<]*<\/celldesigner:layerNotes>/, '<celldesigner:layerNotes/>');
  var first = t.replace(/<celldesigner:layerNotes>\nseed\n([^<]*)<\/celldesigner:layerNotes>/, '<celldesigner:layerNotes>\n$1seed\n</celldesigner:layerNotes>');
  ok('no notes: made', noNotes !== t && mk.freeTexts(noNotes).some(function (g) { return g.n === k && g.words === '' && g.box.join() === x.box.join(); }));
  ok('notes written empty: made', empty !== t && mk.freeTexts(empty).some(function (g) { return g.n === k && g.words === ''; }));
  [['no notes', noNotes], ['notes written empty', empty], ['MINERVA’s lines first', first]].forEach(function (c) {
    try {
      var t2 = mk.freeTextSet(c[1], k, { words: 'new words' }), g = mk.freeTexts(t2).filter(function (g) { return g.n === k; })[0];
      ok(c[0] + ': words changed', g && g.words === 'new words', JSON.stringify(g));
      if (c[0] === 'MINERVA’s lines first') ok(c[0] + ': kept first', /<celldesigner:layerNotes>\nBackgroundColor:#ffffff00\nBorderColor:#ffffff00\nnew words\n<\/celldesigner:layerNotes>/.test(t2));
      ok(c[0] + ': rest of the file unchanged', t2.replace(/<celldesigner:layerSpeciesAlias[^]*?<\/celldesigner:layerSpeciesAlias>/g, '') === c[1].replace(/<celldesigner:layerSpeciesAlias[^]*?<\/celldesigner:layerSpeciesAlias>/g, ''));
    } catch (e) { ok(c[0] + ': words changed', false, e.message); }
  });
})();
// a colour not AARRGGBB refused
['red', '#ff0000', 'ff00000'].forEach(function (c) { var e = ''; try { mk.freeText(v08, { words: 'x', box: [1, 2, 3, 4], paint: c }); } catch (x) { e = x.message; } ok('colour ' + c + ' refused', /AARRGGBB/.test(e), e); });
// add, change, remove: byte for byte back
var files = [];
fs.readdirSync(path.join(data, 'maps')).filter(function (f) { return /-celldesigner\.xml$/.test(f); }).forEach(function (f) { files.push([f, fs.readFileSync(path.join(data, 'maps', f), 'utf8')]); });
files.push(['free-text-check-v08.xml', v08], ['Mitochondrial_biogenesis.xml', mito], ['PD_map_overview.xml', pdo]);
files.push(['v08 with CRLF', v08.replace(/\r?\n/g, '\r\n')]);
files.push(['v08, its lists closed indented', v08.replace(/\n[ \t]*(<\/celldesigner:listOfTexts>)/g, '\n  $1')], ['v08, its lists closed on the last text\'s line', v08.replace(/>\s*(<\/celldesigner:listOfTexts>)/g, '>$1')]);
files.forEach(function (q) {
  var f = q[0], t = q[1], k0 = mk.freeTexts(t).length;
  try {
    var r = mk.freeText(t, { words: 'A & B <x>\nsecond line', box: [10, 20, 90, 40], size: 14, paint: 'ffcc0000' }), t1 = r.text;
    var g = mk.freeTexts(t1).filter(function (x) { return x.n === r.n; })[0];
    ok(f + ': added', g && g.words === 'A & B <x>\nsecond line' && g.size === 14 && g.paint === 'ffcc0000' && mk.freeTexts(t1).length === k0 + 1, JSON.stringify(g));
    ok(f + ': escaped in the file', t1.indexOf('A &amp; B &lt;x&gt;') >= 0);
    ok(f + ': on the layer Free text', /name="Free text" locked="false" visible="true"/.test(t1));
    var t2 = mk.freeTextSet(t1, r.n, { words: 'Changed', box: [11, 22, 33, 44], size: 20, paint: 'ff0000ff' }), g2 = mk.freeTexts(t2).filter(function (x) { return x.n === r.n; })[0];
    ok(f + ': changed, MINERVA’s lines kept', g2.words === 'Changed' && g2.box.join() === '11,22,33,44' && g2.size === 20 && g2.paint === 'ff0000ff' && g2.keys.length === 2, JSON.stringify(g2));
    ok(f + ': its own x and y with its box', /<celldesigner:layerSpeciesAlias x="11(\.0)?" y="22(\.0)?">/.test(t2));
    var svg = draw(t2), m = new RegExp('<g data-ft="' + r.n + '">\\s*<text x="([^"]*)" y="([^"]*)"[^>]*font-size="20"[^>]*fill="#0000ff"[^>]*>Changed</text>').exec(svg);
    ok(f + ': drawn as words in its colour from the top left', m && Math.abs(+m[1] - 14) < 0.01 && Math.abs(+m[2] - 42) < 0.01, m ? m.slice(1).join() : svg.slice(svg.indexOf('data-ft="' + r.n + '"'), svg.indexOf('data-ft="' + r.n + '"') + 300));
    ok(f + ': MINERVA’s lines not drawn', svg.indexOf('BackgroundColor') < 0 || (t.indexOf('BackgroundColor') >= 0));
    var t3 = mk.freeTextRemove(t2, r.n);
    ok(f + ': removed, the file back byte for byte', t3 === t);
    var b1 = mk.background(t1, 'glyphs/x.png', [0, 0, 50, 50]).text, gs = mk.freeTexts(b1);
    ok(f + ': a background beside it on its own layer', /name="Background images"/.test(b1) && gs.length === k0 + 1 && mk.backgrounds(b1).length === mk.backgrounds(t).length + 1);
    var b2 = mk.backgroundRemove(b1, mk.backgrounds(b1).filter(function (x) { return x.name === 'glyphs/x.png'; })[0].n);
    ok(f + ': both removed, the file back', mk.freeTextRemove(b2, mk.freeTexts(b2).filter(function (x) { return x.words.indexOf('A & B') === 0; })[0].n) === t);
  } catch (e) { ok(f + ': no fault', false, e.stack); }
});
// refusals
try { mk.freeText(v08, { words: '  ', box: [0, 0, 10, 10], size: 12 }); ok('empty words refused', false); } catch (e) { ok('empty words refused', /needs words/.test(e.message)); }
// the fit against CellDesigner 4.4.2's PDFs: whole at these widths, so the fit is no narrower
ok('fit: Glycolysis at 30 at least 148 wide (v07)', mk.freeTextFit('Glycolysis', 30)[0] >= 148, mk.freeTextFit('Glycolysis', 30)[0]);
ok('fit: Glycolysis at 12 at least 59 wide (v07)', mk.freeTextFit('Glycolysis', 12)[0] >= 59, mk.freeTextFit('Glycolysis', 12)[0]);
// the right end of the words' ink in CellDesigner's PDF of v08 (from the box's left; tools/free-text/measure.py): the fit
// leaves at least 3 more, the room CellDesigner keeps before it wraps (v07: Glycolysis at 30 whole at 148, its ink to 144)
[['Glycolysis', 30, 143.5], ['Regulation by PKA', 24, 214.5], ['adenylyl cyclase', 10, 78.5], ['Pentose phosphate\npathway', 20, 181.5], ['WWW MMM 0000', 20, 166], ['TCA', 8, 18], ['Signalling', 18, 84]].forEach(function (q) {
  var f = mk.freeTextFit(q[0], q[1]);
  ok('fit: ' + q[0].replace('\n', ' ') + ' at ' + q[1] + ' 3 past its ink in v08', f[0] >= q[2] + 3, f[0] + ' < ' + (q[2] + 3));
});
// the right end of the ink of one line at every size 8 to 30 in CellDesigner's PDF of free-text-widths-v09: the fit 3 past it
[[8, 209.5], [9, 247.1], [10, 257.7], [11, 285.3], [12, 314.8], [13, 337.4], [14, 367.0], [15, 386.5], [16, 418.1], [17, 443.6], [18, 465.2], [19, 498.8],
  [20, 518.3], [21, 549.9], [22, 575.5], [23, 600.0], [24, 626.6], [25, 655.2], [26, 670.8], [27, 710.3], [28, 729.9], [29, 750.5], [30, 781.0]].forEach(function (q) {
  var f = mk.freeTextFit('Pack my box with five dozen liquor jugs 0123456789', q[0]);
  ok('fit: the v09 line at ' + q[0] + ' 3 past its ink', f[0] >= q[1] + 3, f[0] + ' < ' + (q[1] + 3));
});
// cut in v08 (CellDesigner wrapped their last letters out of the box): the fit now wider than those boxes
[['also: PFK-1, phosphofructokinase', 12], ['illicit lipid fill', 20], ['α-D-glucose 6-phosphate', 16], ['Fatty acid oxidation', 30], ['Mitochondrion\ninner membrane\nmatrix side', 14]].forEach(function (q) {
  var g = F8.filter(function (x) { return x.words === q[0]; })[0], f = mk.freeTextFit(q[0], q[1]);
  ok('fit: ' + q[0].split('\n')[0] + ' at ' + q[1] + ' wider than v08’s cut box', f[0] > g.box[2], f[0] + ' <= ' + g.box[2]);
});
console.log(n + ' checks, ' + (bad ? bad + ' wrong' : 'all right')); process.exit(bad ? 1 : 0);
