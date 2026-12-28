// The tests of the overlay code in overlay/ (begun as the rebuilt editor's tests/overlay/overlay.test.js); its data read from the data clone's test-maps/overlay, its helpers from lib/ beside it.
// Data visualisation's core with no screen (build plan row DV1; book #/viewer-from-scratch/data-visualisation-design,
// the master, and its methods statement data-visualisation-4): lib/overlay/table.js, match.js and colour.js under Node.
//   1. Files accepted as the design's section 3 says (with step 9's findings, 73962745), step 9's 27 files among them: comma, semicolon and tab text, a decimal comma where it can be told,
//      a quoted "1,5", the typographic minus, scientific notation, UTF-8 and UTF-16, pasted cells, no header, missing
//      values, names Excel turned into dates, p and q columns, an overlay file with # lines at its top, an .xlsx workbook
//      (its first sheet, shared strings, a date-styled name, an error cell), and the ten datasets of step 5 (cached in
//      notes/dataviz-trials/cache/), each read through the reader.
//   2. Files refused, each with its line from the design's table of refusals.
//   3. Matching (section 4): label with case and spaces ignored, identifiers, several elements, several rows (the
//      smallest q, then the largest |v|), unmatched rows listed, rows with no value faded.
//   4. Value type and significance (section 5).
//   5. The thirteen colours (section 7): CIELAB lightness of the two ends, the steps between neighbours (CIE 1976), the
//      contrast of a black label on each (Table 1 of the methods statement, read from the page), the faded label.
//   6. The spreads and their automatic choice (section 8): the table of step 5 (data-visualisation-5.md) reproduced from
//      the cached data, every count, H, tail, range and pick; equal shares; values beyond the limit counted.
//   7. Several datasets (section 9): one scale pooled by value type, eight at most, the legend's lines (section 10).
//   node tests/overlay/overlay.test.js
var assert = require('assert'), fs = require('fs'), path = require('path');
var ROOT = process.env.OVERLAY_DATA || path.join(process.env.VIEWER_DATA || (process.argv.filter(function (a) { return /^--data=/.test(a); })[0] || '--data=../data').slice(7), 'test-maps/overlay');   // the data clone's test-maps/overlay: the trials' files and caches, the two book pages whose tables are checked
var T = require('../../overlay/table.js'), M = require('../../overlay/match.js'), C = require('../../overlay/colour.js');
var O = require('../../overlay/overlay.js');
var ZW = require('./lib/zip-write.js'), D = require('./lib/drawing.js');
var bad = 0, ran = 0, queue = [];
function test(name, fn) { queue.push([name, fn]); }
var enc = function (s) { return new TextEncoder().encode(s); };
function utf16le(s, bom) {
  var b = new Uint8Array((bom ? 2 : 0) + s.length * 2), at = 0;
  if (bom) { b[0] = 0xFF; b[1] = 0xFE; at = 2; }
  for (var i = 0; i < s.length; i++) { var c = s.charCodeAt(i); b[at++] = c & 255; b[at++] = c >> 8; }
  return b;
}
function ok(r) { if (!r.ok) throw new Error('refused: ' + r.message); return r.table; }
function refused(r, words) {
  assert.ok(!r.ok, 'accepted, expected a refusal saying "' + words + '"');
  assert.ok(r.message.indexOf(words) >= 0, 'the message "' + r.message + '" does not say "' + words + '"');
}
var read = function (data, name) { return T.read(data, name); };
var set = function (t, title) { var s = t.sets.filter(function (x) { return x.title === title; })[0]; assert.ok(s, 'no dataset ' + title); return s; };

// ---- 1. accepted --------------------------------------------------------------------------------------------------
test('comma-separated, header, as R write.csv writes a DESeq2 table (quoted names, row names first)', function () {
  return read(enc('"","baseMean","log2FoldChange","pvalue","padj"\n"TP53",120.5,-1.25,0.0001,0.002\n"AKT1",88,0.8,0.2,0.4\n'), 'res.csv').then(function (r) {
    var t = ok(r);
    assert.strictEqual(t.separator, ',');
    assert.strictEqual(t.header, true);
    assert.deepStrictEqual(t.rows.map(function (x) { return x.name; }), ['TP53', 'AKT1']);
    assert.deepStrictEqual(set(t, 'log2FoldChange').values, [-1.25, 0.8]);
    assert.deepStrictEqual(t.q, [0.002, 0.4]);        // padj is the q values
    assert.deepStrictEqual(t.p, [0.0001, 0.2]);        // DESeq2's "pvalue" the p values (design, section 3, rule 3, step 9)
    assert.deepStrictEqual(t.sets.map(function (x) { return x.title; }), ['baseMean', 'log2FoldChange']);
  });
});
test('semicolon-separated with a decimal comma, as Excel writes CSV in a French or German setting', function () {
  return read(enc('Gene;Wert\r\nTP53;-1,5\r\nAKT1;2,25\r\nMAPK1;3\r\n'), 'de.csv').then(function (r) {
    var t = ok(r);
    assert.strictEqual(t.separator, ';'); assert.strictEqual(t.decimal, ',');
    assert.deepStrictEqual(set(t, 'Wert').values, [-1.5, 2.25, 3]);
  });
});
test('a quoted "1,5" in a comma-separated file', function () {
  return read(enc('name,fc\nTP53,"1,5"\nAKT1,"-0,25"\n'), 'q.csv').then(function (r) {
    assert.deepStrictEqual(set(ok(r), 'fc').values, [1.5, -0.25]);
  });
});
test('tab-separated, the typographic minus and scientific notation', function () {
  return read(enc('id\tlfc\nTP53\t\u22121.5\nAKT1\t1.5E-3\nEGFR\t+2e1\n'), 'a.tsv').then(function (r) {
    var t = ok(r); assert.strictEqual(t.separator, '\t');
    assert.deepStrictEqual(set(t, 'lfc').values, [-1.5, 0.0015, 20]);
  });
});
test('UTF-16 with its mark, tab-separated: Excel\'s "Unicode text"', function () {
  return read(utf16le('Gene\tlog2FC\r\nTP53\t-0.5\r\nAKT1\t1.25\r\n', true), 'unicode.txt').then(function (r) {
    assert.deepStrictEqual(set(ok(r), 'log2FC').values, [-0.5, 1.25]);
  });
});
test('UTF-8 with its mark', function () {
  return read(enc('\uFEFFGene,v\nTP53,1\nAKT1,2\n'), 'bom.csv').then(function (r) {
    var t = ok(r); assert.strictEqual(t.rows[0].name, 'TP53'); assert.deepStrictEqual(set(t, 'v').values, [1, 2]);
  });
});
test('cells pasted from a spreadsheet: tab-separated text, no file', function () {
  return read('Gene\tDay 3\tDay 7\nTP53\t1.2\t-0.4\nAKT1\t0.3\t2.1', null).then(function (r) {
    var t = ok(r); assert.strictEqual(t.separator, '\t');
    assert.deepStrictEqual(t.sets.map(function (x) { return x.title; }), ['Day 3', 'Day 7']);   // each value column a dataset
    assert.deepStrictEqual(set(t, 'Day 7').values, [-0.4, 2.1]);
  });
});
test('no header: the first row is data when its cells in the number columns are numbers', function () {
  return read('TP53\t1.2\nAKT1\t-0.5\n', null).then(function (r) {
    var t = ok(r); assert.strictEqual(t.header, false);
    assert.strictEqual(t.rows.length, 2); assert.deepStrictEqual(t.sets[0].values, [1.2, -0.5]);
    assert.strictEqual(t.sets[0].title, 'column 2');
  });
});
test('missing values: empty, NA, N/A, #N/A, NaN; the row kept as named and counted', function () {
  return read(enc('g,v\nA,1\nB,\nC,NA\nD,N/A\nE,#N/A\nF,NaN\nG,2\n'), 'm.csv').then(function (r) {
    var t = ok(r), s = set(t, 'v');
    assert.deepStrictEqual(s.values, [1, null, null, null, null, null, 2]);
    assert.strictEqual(s.missing, 5); assert.strictEqual(t.rows.length, 7);
  });
});
test('names Excel turned into dates: counted, listed, never matched; the file still read', function () {
  return read(enc('g,v\n2-Sep,1\n1-Mar,2\nSEPT2,3\nMarch1,4\n2016-09-02,5\n'), 'd.csv').then(function (r) {
    var t = ok(r);
    assert.deepStrictEqual(t.dates.map(function (i) { return t.rows[i].name; }), ['2-Sep', '1-Mar', '2016-09-02']);
  });
});
test('p and q columns: titled p, pval, q, padj or FDR, case ignored, every value in [0, 1]', function () {
  return read(enc('name,fc,PVal,FDR\nA,1,0.01,0.04\nB,-1,0.5,0.9\n'), 'pq.csv').then(function (r) {
    var t = ok(r);
    assert.deepStrictEqual(t.p, [0.01, 0.5]); assert.deepStrictEqual(t.q, [0.04, 0.9]);
    assert.deepStrictEqual(t.sets.map(function (x) { return x.title; }), ['fc']);
  }).then(function () {
    return read(enc('name,fc,p\nA,1,3\nB,-1,0.5\n'), 'p.csv');   // a p column with a value past 1 is a dataset
  }).then(function (r) {
    var t = ok(r); assert.strictEqual(t.p, null); assert.deepStrictEqual(t.sets.map(function (x) { return x.title; }), ['fc', 'p']);
  });
});
test('p and q by their titles: edgeR, limma and GEO2R, Expression Atlas\'s contrast names; case, dots and hyphens ignored', function () {
  var R = function (t) { return T.role(t); };
  assert.deepStrictEqual(['p', 'pval', 'pvalue', 'PValue', 'P.Value', 'g2_g3.p-value', 'Day 3 p'].map(R), ['p', 'p', 'p', 'p', 'p', 'p', 'p']);
  assert.deepStrictEqual(['q', 'padj', 'FDR', 'adj.P.Val', 'g2_g3.padj'].map(R), ['q', 'q', 'q', 'q', 'q']);
  assert.deepStrictEqual(['log2FC', 'Day 3', 'pathway', 'qPCR', 'B'].map(R), [null, null, null, null, null]);
});
test('an untitled column of consecutive whole numbers is a row number, left out (pandas)', function () {
  return read(enc(',gene,logFC\n0,TP53,1.5\n1,AKT1,-2\n2,EGFR,0.5\n'), 'pd.csv').then(function (r) {
    assert.deepStrictEqual(ok(r).sets.map(function (x) { return x.title; }), ['logFC']);
  });
});
test('the names column: the text column whose cells match the most elements of the open map (GEO2R\'s probe IDs first)', function () {
  return read('ID\tlogFC\tsymbol\n200000_at\t1\tTP53\n200001_at\t2\tAKT1\n200002_at\t3\tnone', null).then(function (r) {
    var t = ok(r); assert.strictEqual(t.names, 0);
    assert.strictEqual(M.names(t, drawing()), 2);
    var o = O.compute(t, [0], drawing()); assert.strictEqual(o.names, 2); assert.deepStrictEqual(Object.keys(o.fills).sort(), ['a', 'b']);
  });
});
test('an overlay file with # lines at its top (name and value) opens as it is', function () {
  return read(enc('#NAME=Patients\n#DESCRIPTION=log2 ratio\n#TYPE=GENERIC\nname\tvalue\nTP53\t0.5\nAKT1\t-0.8\n'), 'overlay.txt').then(function (r) {
    assert.deepStrictEqual(set(ok(r), 'value').values, [0.5, -0.8]);
  });
});
test('a text column beside the names is neither names nor values', function () {
  return read(enc('symbol,description,lfc\nTP53,tumour protein p53,1\nAKT1,AKT serine/threonine kinase 1,-2\n'), 'x.csv').then(function (r) {
    var t = ok(r); assert.strictEqual(t.names, 0); assert.deepStrictEqual(t.sets.map(function (x) { return x.title; }), ['lfc']);
  });
});
function xlsx(rows, opts) {   // a workbook as Excel writes one: shared strings, a style table, the first sheet by the rels
  opts = opts || {};
  var strings = [], idx = {}, cols = 'ABCDEFGH';
  var sheet = rows.map(function (row, r) {
    return '<row r="' + (r + 1) + '">' + row.map(function (c, i) {
      var ref = cols[i] + (r + 1);
      if (c === null) return '';
      if (typeof c === 'number') return '<c r="' + ref + '"><v>' + c + '</v></c>';
      if (c.date != null) return '<c r="' + ref + '" s="1"><v>' + c.date + '</v></c>';
      if (c.error) return '<c r="' + ref + '" t="e"><v>' + c.error + '</v></c>';
      if (!(c in idx)) { idx[c] = strings.length; strings.push(c); }
      return '<c r="' + ref + '" t="s"><v>' + idx[c] + '</v></c>';
    }).join('') + '</row>';
  }).join('');
  var x = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
  var other = opts.second ? '<sheet name="Other" sheetId="2" r:id="rId2"/>' : '';
  return ZW.zip([
    { name: '[Content_Types].xml', data: x + '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"/>' },
    { name: 'xl/workbook.xml', data: x + '<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="Data" sheetId="1" r:id="rId1"/>' + other + '</sheets></workbook>' },
    { name: 'xl/_rels/workbook.xml.rels', data: x + '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet2.xml"/></Relationships>' },
    { name: 'xl/worksheets/sheet1.xml', data: x + '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData><row r="1"><c r="A1" t="inlineStr"><is><t>not this sheet</t></is></c></row></sheetData></worksheet>' },
    { name: 'xl/worksheets/sheet2.xml', data: x + '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>' + sheet + '</sheetData></worksheet>' },
    { name: 'xl/sharedStrings.xml', data: x + '<sst xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">' + strings.map(function (s) { return '<si><t>' + s.replace(/&/g, '&amp;').replace(/</g, '&lt;') + '</t></si>'; }).join('') + '</sst>' },
    { name: 'xl/styles.xml', data: x + '<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><cellXfs count="2"><xf numFmtId="0"/><xf numFmtId="15" applyNumberFormat="1"/></cellXfs></styleSheet>' }
  ]);
}
test('.xlsx: the first sheet (by the workbook, not the file name), shared strings, numbers, a date-styled name, an error cell', function () {
  return xlsx([['Gene', 'log2FC', 'padj'], ['TP53', -1.5, 0.001], ['A&B', 0.25, 0.5], [{ date: 42615 }, 2, 0.01], ['EGFR', { error: '#N/A' }, 0.2], ['KRAS', 3, null]], { second: true })
    .then(function (bytes) { return read(bytes, 'book.xlsx'); }).then(function (r) {
      var t = ok(r);
      assert.deepStrictEqual(t.rows.map(function (x) { return x.name; }).slice(0, 2), ['TP53', 'A&B']);
      assert.deepStrictEqual(set(t, 'log2FC').values, [-1.5, 0.25, 2, null, 3]);
      assert.deepStrictEqual(t.q, [0.001, 0.5, 0.01, 0.2, null]);
      assert.deepStrictEqual(t.dates, [2]);   // SEPT2 stored as a date by Excel
    });
});
var CACHE = path.join(ROOT, 'notes/dataviz-trials/cache');
var SETS = ['dex', 'dexalb', 'crc', 'lung', 'mliver', 'ad-prot', 'rcc-prot', 'lym-prot', 'lung-t', 'flux'];
var cached = {};
test('the ten datasets of step 5, read through the reader as the files are kept', function () {
  return SETS.reduce(function (p, id) {
    return p.then(function () {
      return read(fs.readFileSync(path.join(CACHE, id + '.tsv')), id + '.tsv').then(function (r) {
        var t = ok(r); cached[id] = t;
        var lines = fs.readFileSync(path.join(CACHE, id + '.tsv'), 'utf8').split('\n').filter(function (l) { return l && l[0] !== '#'; }).length - 1;
        assert.strictEqual(t.rows.length, lines, id);
        assert.strictEqual(t.sets.length, 1, id);
      });
    });
  }, Promise.resolve());
});

// Step 9's files (notes/dataviz-trials/files/, written by make-files.py as each tool writes them) against what step 9's
// prototype reader found (reader-results.jsonl), with the design's changes folded in after it (step 9's findings, commit
// 73962745): DESeq2's pvalue, edgeR's PValue, GEO2R's P.Value and adj.P.Val and Expression Atlas's "<contrast>.p-value"
// read as p and q, pandas' row number left out, the names column by the most matches on a map of the twelve genes.
var FILES = path.join(ROOT, 'notes/dataviz-trials/files');
var LATER = {
  '04-r-write-csv.csv': { 'datasets': ['baseMean', 'log2FoldChange', 'lfcSE', 'stat'], p: 'pvalue' },
  '05-pandas-to-csv.csv': { 'datasets': ['logFC'], p: 'PValue' },
  '06-geo2r.tsv': { 'datasets': ['t', 'B', 'logFC'], p: 'P.Value', q: 'adj.P.Val', 'names column': 'Gene.symbol' },
  // Windows-1252 read when a file is not UTF-8: Excel's French CSV with accents in its titles
  '03-excel-fr-semicolon-accents.csv': { accepted: true, rows: 12, 'names column': 'G\u00e8ne', 'datasets': ['Expression (\u00e9pith\u00e9lium)'],
    q: 'padj', 'decimal sign': 'comma', 'missing values': 0, 'names that look like Excel dates': 0, 'first values': { 'Expression (\u00e9pith\u00e9lium)': [0.3101, -1.4342, -0.9512] } },
  '22-expression-atlas.tsv': { 'datasets': ['g2_g3.log2foldchange'], p: 'g2_g3.p-value', 'names column': 'Gene Name' }
};
var REFUSED = { '13': 'ambiguous', '14': 'thousands', '15': 'mixed', '16': 'columns', '17': 'columns',
  '18': 'columns', '21': 'columns', '23': 'format', '24': 'format', '25': 'format' };
function genes() {
  var gl = {}, order = [];
  ['GSK3B', 'PYGM', 'UGP2', 'ADRB2', 'PTEN', 'GYS1', 'AKT2', 'PDPK1', 'IRS1', 'PHKA1', 'PHKB', 'PHKG1'].forEach(function (g, i) {
    gl['g' + i] = { kind: 'macromolecule', box: [0, 0, 60, 30], label: g }; order.push('g' + i);
  });
  return D.create({ glyphs: gl, aux: {}, arcs: {}, groups: {}, layer: {}, order: order });
}
test('step 9\'s files, as Excel, R, pandas, GEO2R, Expression Atlas, LibreOffice and the overlay files write them', function () {
  var want = fs.readFileSync(path.join(ROOT, 'notes/dataviz-trials/reader-results.jsonl'), 'utf8').split('\n').filter(Boolean).map(JSON.parse);
  assert.strictEqual(want.length, fs.readdirSync(FILES).length);
  var G = genes();
  return want.reduce(function (pr, w) {
    return pr.then(function () {
      return read(fs.readFileSync(path.join(FILES, w.file)), w.file).then(function (r) {
        var f = w.file, key = REFUSED[f.slice(0, 2)];
        if (key) { assert.ok(!r.ok, f + ' accepted'); assert.strictEqual(r.message, T.MESSAGES[key], f); return; }
        var L = LATER[f] || {};
        if (L.accepted) { w = Object.assign({}, w, L); w['p column'] = null; w['q column'] = L.q || null; }
        assert.ok(w.accepted, f); var t = ok(r);
        t = T.withNames(t, M.names(t, G));
        assert.strictEqual(t.rows.length, w.rows, f + ' rows');
        assert.strictEqual(t.titles[t.names], L['names column'] || w['names column'], f + ' names column');
        assert.deepStrictEqual(t.sets.map(function (x) { return x.title; }), L['datasets'] || w['data sets'], f + ' datasets');   // w['data sets']: the key as reader-results.jsonl writes it
        assert.strictEqual(t.p ? 'p' : null, (L.p || w['p column']) ? 'p' : null, f + ' p');
        assert.strictEqual(t.q ? 'q' : null, (L.q || w['q column']) ? 'q' : null, f + ' q');
        assert.strictEqual(t.decimal === ',' ? 'comma' : 'point', w['decimal sign'], f + ' decimal');
        assert.strictEqual(t.sets.reduce(function (a, x) { return a + x.missing; }, 0), w['missing values'], f + ' missing');
        assert.strictEqual(t.dates.length, w['names that look like Excel dates'], f + ' dates');
        Object.keys(w['first values'] || {}).forEach(function (k) {
          var s = t.sets.filter(function (x) { return x.title === k; })[0];
          if (!s) return;   // a column now read as p or q, or left out
          w['first values'][k].forEach(function (v, i) { assert.ok(Math.abs(s.values[i] - v) < 1e-9, f + ' ' + k + ' ' + i); });
        });
      });
    });
  }, Promise.resolve());
});

// ---- 2. refused ---------------------------------------------------------------------------------------------------
var SAVE = 'save it as .xlsx or .csv';
test('other formats: .ods, .xls, a password workbook, PDF, Word, an image, any other name', function () {
  var ole = new Uint8Array([0xD0, 0xCF, 0x11, 0xE0, 0xA1, 0xB1, 0x1A, 0xE1, 0, 0, 0, 0]);
  return Promise.all([
    ZW.zip([{ name: 'mimetype', data: 'application/vnd.oasis.opendocument.spreadsheet' }, { name: 'content.xml', data: '<x/>' }]).then(function (b) { return read(b, 'a.ods'); }),
    ZW.zip([{ name: 'mimetype', data: 'application/vnd.oasis.opendocument.spreadsheet' }]).then(function (b) { return read(b, 'renamed.xlsx'); }),
    read(ole, 'old.xls'), read(ole, 'locked.xlsx'),
    read(enc('%PDF-1.7\n...'), 'paper.pdf'),
    ZW.zip([{ name: 'word/document.xml', data: '<x/>' }]).then(function (b) { return read(b, 'letter.docx'); }),
    read(new Uint8Array([0x89, 0x50, 0x4E, 0x47, 13, 10, 26, 10]), 'figure.png'),
    read(enc('{"a": 1}'), 'data.json'),
    read(new Uint8Array([0x89, 0x50, 0x4E, 0x47, 13, 10, 26, 10]), 'figure.csv')
  ]).then(function (rs) { rs.forEach(function (r) { refused(r, SAVE); }); });
});
test('no column of names, or no column of numbers (a file with colours and no numbers)', function () {
  return Promise.all([read(enc('a,b\n1,2\n3,4\n'), 'n.csv'), read(enc('name\tcolor\nTP53\t#ff0000\nAKT1\t#00ff00\n'), 'colours.txt'),
    read(enc('TP53\nAKT1\n'), 'one.txt')]).then(function (rs) {
    rs.forEach(function (r) { refused(r, 'the table needs a column of names and a column of numbers'); });
  });
});
test('"1,234": a comma with exactly three digits after it in every value of a number column', function () {
  return read(enc('g;v\nA;1,234\nB;12,500\nC;-3,000\n'), 'k.csv').then(function (r) {
    refused(r, 'it cannot be told whether the comma is a decimal sign or a thousands separator');
    refused(r, 'write the numbers with a decimal point, or save as .xlsx');
  });
});
test('a thousands separator, or a point and a comma in one number', function () {
  return Promise.all([read(enc('g;v\nA;1.234,5\nB;2\n'), 'a.csv'), read(enc('g,v\nA,"1,234,567"\nB,2\n'), 'b.csv'),
    read(enc('g\tv\nA\t1,234.5\nB\t2\n'), 'c.tsv'), read(enc('g;v\nA;1.234.567\nB;2\n'), 'd.csv')]).then(function (rs) {
    rs.forEach(function (r) { refused(r, 'remove the thousands separators'); });
  });
});
test('decimal points and decimal commas mixed in one file', function () {
  return read(enc('g;a;b\nA;1,5;2.5\nB;0,25;1.75\n'), 'mix.csv').then(function (r) { refused(r, 'use the same decimal sign throughout'); });
});
test('lines that split into the same number of cells by no separator', function () {
  return read(enc('g,v\nA,1\nB,2,3\nC\n'), 'ragged.csv').then(function (r) { refused(r, 'the rows do not have the same number of columns'); });
});
test('at most 100,000 rows and 20 MB', function () {
  var rows = ['g,v']; for (var i = 0; i <= 100000; i++) rows.push('G' + i + ',1');
  var big = new Uint8Array(20 * 1048576 + 1); big.fill(65);
  return Promise.all([read(enc(rows.join('\n')), 'long.csv'), read(big, 'big.csv')]).then(function (rs) {
    refused(rs[0], '100,000 rows'); refused(rs[1], '20 MB');
  });
});

// ---- 3. matching --------------------------------------------------------------------------------------------------
function drawing() {
  var g = function (label, refs, group) { return { kind: 'macromolecule', box: [0, 0, 60, 30], label: label, refs: refs, group: group }; };
  return D.create({ glyphs: {
    a: g('TP53', []), b: g('Akt 1', []), c: g('MAPK1', []), d: g('MAPK1', []),            // MAPK1 drawn twice
    e: g('p38', ['urn:miriam:hgnc.symbol:MAPK14']), f: g('glucose', ['https://identifiers.org/CHEBI:17234']),
    h: g('ERK', [], 'G1'), i: g('ATP', ['chebi:CHEBI:15422']), j: g('EGFR', [])
  }, aux: {}, arcs: {}, groups: { G1: { name: 'ERK', refs: ['uniprot:P28482'] } }, layer: {}, order: ['a', 'b', 'c', 'd', 'e', 'f', 'h', 'i', 'j'] });
}
test('a label as the drawing holds it ({ text, name }) matched by its text (DV2: an opened map matched nothing)', function () {
  var d = D.create({ glyphs: { a: { kind: 'macromolecule', box: [0, 0, 60, 30], label: { text: 'COX-2', name: 'COX_minus_2' }, refs: [] } }, aux: {}, arcs: {}, groups: {}, layer: {}, order: ['a'] });
  return read('name\tv\tq\ncox-2\t1\t0.01', null).then(function (r) { assert.deepStrictEqual(Object.keys(M.match(ok(r), 0, d).byGlyph), ['a']); });
});
test('names to elements: label with case and spaces ignored, identifiers, several elements, unmatched and missing rows', function () {
  return read('name\tv\tq\ntp53\t1\t0.01\nAKT1\t-2\t0.01\nmapk1\t0.5\t0.2\nMAPK14\t3\t0.001\nCHEBI:17234\t-1\t0.04\nP28482\t2\t0.03\nNOPE\t1\t0.01\nEGFR\tNA\t0.5\n1-Mar\t1\t0.01', null).then(function (r) {
    var t = ok(r), m = M.match(t, 0, drawing());
    assert.deepStrictEqual(Object.keys(m.byGlyph).sort(), ['a', 'b', 'c', 'd', 'e', 'f', 'h']);
    assert.strictEqual(t.rows[m.byGlyph.c].name, 'mapk1'); assert.strictEqual(m.byGlyph.c, m.byGlyph.d);
    assert.deepStrictEqual(m.unmatched.map(function (i) { return t.rows[i].name; }), ['NOPE']);
    assert.deepStrictEqual(m.missing.map(function (i) { return t.rows[i].name; }), ['EGFR']);
    assert.deepStrictEqual(m.dates.map(function (i) { return t.rows[i].name; }), ['1-Mar']);
    assert.strictEqual(m.matched, 6);   // rows with a value that found an element
    assert.strictEqual(m.rows, 9);
  });
});
test('several rows on one element: the smallest q, then the largest |v|; the p value with no q', function () {
  return read('name\tv\tq\nTP53\t1\t0.04\nTP53\t-0.5\t0.01\nAKT1\t1\t0.01\nAKT1\t-3\t0.01', null).then(function (r) {
    var t = ok(r), m = M.match(t, 0, drawing());
    assert.strictEqual(t.sets[0].values[m.byGlyph.a], -0.5); assert.strictEqual(t.sets[0].values[m.byGlyph.b], -3);
    return read('name\tv\tp\nTP53\t1\t0.5\nTP53\t2\t0.001', null);
  }).then(function (r) {
    var t = ok(r), m = M.match(t, 0, drawing()); assert.strictEqual(t.sets[0].values[m.byGlyph.a], 2);
  });
});

// ---- 4. value type and significance -------------------------------------------------------------------------------
test('value type: a negative value, a ratio (all positive, median 0.5 to 2, log2 taken), a level', function () {
  assert.strictEqual(C.valueType([1, -0.2, 3]), 'log ratio');
  assert.strictEqual(C.valueType([0.6, 1.4, 2.5]), 'ratio');
  assert.strictEqual(C.valueType([5, 120, 30]), 'level');
  assert.strictEqual(C.valueType([0, 1, 1.5]), 'level');    // zero is not positive
  assert.deepStrictEqual(C.transform([2, 0.5, 1], 'ratio'), [1, -1, 0]);
  assert.deepStrictEqual(C.transform([2, null], 'log ratio'), [2, null]);
});
test('significance: q under 0.05, else p, else all, unless a threshold t on |v|', function () {
  assert.deepStrictEqual(C.significant([1, 2, 3], { q: [0.01, 0.05, null], p: [0.001, 0.001, 0.001] }), [true, false, false]);
  assert.deepStrictEqual(C.significant([1, 2], { p: [0.049, 0.06] }), [true, false]);
  assert.deepStrictEqual(C.significant([1, -0.2, null], {}), [true, true, false]);
  assert.deepStrictEqual(C.significant([1, -0.2, 0.5], { t: 0.5 }), [true, false, true]);
});

// ---- 5. the thirteen colours --------------------------------------------------------------------------------------
test('the ends at L* 55; neighbours 11.8 to 12.2 apart up and 9.1 to 10.0 down (CIE 1976); faded #A6A6A6, 2.4 to 1', function () {
  assert.strictEqual(C.COLOURS.length, 13); assert.strictEqual(C.COLOURS[6], '#FFFFFF');
  assert.strictEqual(Math.round(C.lab(C.COLOURS[0])[0]), 55); assert.strictEqual(Math.round(C.lab(C.COLOURS[12])[0]), 55);
  var d = [], u = [];
  for (var i = 0; i < 6; i++) d.push(C.deltaE(C.COLOURS[i], C.COLOURS[i + 1]));
  for (i = 6; i < 12; i++) u.push(C.deltaE(C.COLOURS[i], C.COLOURS[i + 1]));
  var r1 = function (x) { return Math.round(x * 10) / 10; };
  // to the page's one decimal, within 0.06: the largest blue step is 10.0506 by the sRGB matrix of seven digits and
  // 10.0498 by the four-digit one, so it sits on the rounding edge between 10.0 and 10.1
  var near = function (a, b) { assert.ok(Math.abs(a - b) < 0.06, a + ' is not ' + b); };
  near(Math.min.apply(null, u), 11.8); near(Math.max.apply(null, u), 12.2);
  near(Math.min.apply(null, d), 9.1); near(Math.max.apply(null, d), 10.0);
  assert.strictEqual(C.FADED, '#A6A6A6'); assert.strictEqual(r1(C.contrast(C.FADED, '#FFFFFF')), 2.4);
  assert.strictEqual(C.LABEL, '#000000');
});
test('Table 1 of the methods statement: every fill and the contrast of a black label on it', function () {
  var page = fs.readFileSync(path.join(ROOT, 'notes/book/data-visualisation-4.md'), 'utf8').split('\n');
  var at = page.indexOf('| Step | Fill | Contrast |'), rows = [];
  for (var i = at + 2; page[i] && page[i][0] === '|'; i++) rows.push(page[i].split('|').slice(1, 4).map(function (s) { return s.trim(); }));
  assert.strictEqual(rows.length, 13);
  rows.forEach(function (row, k) {
    assert.strictEqual(C.COLOURS[k], row[1], row[0]);
    assert.strictEqual(C.contrast(C.LABEL, C.COLOURS[k]).toFixed(1) + ' to 1', row[2], row[0]);
  });
});

// ---- 6. the spreads -----------------------------------------------------------------------------------------------
function page5() {
  var page = fs.readFileSync(path.join(ROOT, 'notes/book/data-visualisation-5.md'), 'utf8').split('\n');
  var at = page.indexOf('| Data set | n | tail | range | linear to max | linear to p95 | signed log | entropy picks | ratios pick |'), rows = [];   // the header as the page writes it
  for (var i = at + 2; page[i] && page[i][0] === '|'; i++) rows.push(page[i]);
  return rows;
}
function line(id, vals) {   // the row of step 5's table, as notes/dataviz-trials/trial.py writes it, from lib/overlay
  var s = C.stats(vals), cells = C.SPREADS.map(function (sp) {
    var c = C.counts(vals, sp, s); return c.join(' ') + ', H ' + C.entropy(c).toFixed(2);
  });
  var pick = C.choose(vals);
  return '| ' + [id, s.n, (s.max / s.p95).toFixed(2), (s.p95 / s.med).toFixed(2)].concat(cells, [pick, C.ratiosPick(s)]).join(' | ') + ' |';
}
test('step 5\'s table reproduced from the cached data: counts, H, tail, range and both picks on all eleven', function () {
  var want = page5(); assert.strictEqual(want.length, 11);
  var got = SETS.map(function (id) { return line(id, cached[id].sets[0].values); });
  got.push(line('dex+dexalb', cached.dex.sets[0].values.concat(cached.dexalb.sets[0].values)));
  for (var i = 0; i < 11; i++) assert.strictEqual(got[i], want[i]);
});
test('δ = 0.05 ln 12; the 95th percentile of type 7; a significant value never white; equal shares by rank', function () {
  assert.strictEqual(C.DELTA.toFixed(3), '0.124');
  assert.strictEqual(C.percentile([1, 2, 3, 4, 5], 0.95).toFixed(6), '4.800000');
  var s = C.stats([0.001, 1, -2, 4]);
  assert.strictEqual(C.step(0.001, 'linear to max', s), 1); assert.strictEqual(C.step(-2, 'linear to max', s), -3);
  assert.strictEqual(C.step(4, 'linear to max', s), 6);
  assert.deepStrictEqual(C.equalShares([1, 2, 2, 3, 4, 5, -1, -2, -3]), [1, 3, 3, 4, 5, 6, -2, -4, -6]);
});
test('values beyond the limit take step 6 and are counted; c = 0 leaves the signed log out', function () {
  var vals = []; for (var i = 1; i <= 100; i++) vals.push(i / 100); vals.push(10);
  var s = C.stats(vals);
  assert.strictEqual(C.step(10, 'linear to p95', s), 6); assert.strictEqual(C.beyond(vals, 'linear to p95', s), 5);   // 0.97 to 1.00 and 10, past the 95th percentile 0.96
  assert.notStrictEqual(C.choose([0, 0, 0, 0.001, 50]), 'signed log');
});

// ---- 7. several datasets, the fills, the legend -----------------------------------------------------------------
test('the four states as fills; one scale pooled by value type; eight at most; the legend', function () {
  return read('name\tDay 3\tDay 7\tlevel\tq\nTP53\t2\t-1\t50\t0.01\nAKT1\t-4\t0.5\t10\t0.01\nMAPK1\t1\t1\t5\t0.2\nEGFR\tNA\t1\t1\t0.01', null).then(function (r) {
    var t = ok(r), d = drawing();
    var o = O.compute(t, [0, 1, 2], d);
    assert.deepStrictEqual(o.sets.map(function (s) { return s.type; }), ['log ratio', 'log ratio', 'level']);
    assert.strictEqual(o.sets[0].scale, o.sets[1].scale);       // pooled: Day 3 and Day 7 share one scale
    assert.notStrictEqual(o.sets[0].scale, o.sets[2].scale);
    assert.strictEqual(o.sets[0].scale.L, 4);                   // the pooled largest |v| over S: Day 3's -4
    assert.deepStrictEqual(o.fills.a, ['#F3B0A2', '#C2D8EA', '#D6604D']);  // TP53: up 3 of 6, down 2, a level's full
    assert.deepStrictEqual(o.fills.c, ['#FFFFFF', '#FFFFFF', '#FFFFFF']);  // MAPK1: q 0.2, measured, not significant
    assert.deepStrictEqual(o.fills.j, [null, '#F9CAC0', '#FDE4DF']);        // EGFR: no value on Day 3, faded
    assert.strictEqual(o.fills.e, undefined);                             // not in the data: faded in every band
    assert.strictEqual(o.faded.border, '#A6A6A6');
    var L = o.sets[0].legend;
    assert.strictEqual(L.colours.length, 13); assert.strictEqual(o.sets[2].legend.colours.length, 7);
    assert.ok(L.lines.indexOf('blue: down, red: up') >= 0);
    assert.ok(L.lines.indexOf('faded: not in the data') >= 0);
    assert.ok(L.lines.indexOf('significant: q under 0.05') >= 0);
    assert.strictEqual(L.counts, '3 of 4 rows on the map');
    assert.ok(L.lines.indexOf('Full colour at 4') >= 0 && !L.lines.some(function (l) { return /^On this map/.test(l); }), L.lines.join(' / '));
    assert.throws(function () { O.compute(t, [0, 1, 2, 0, 1, 2, 0, 1, 2], d); }, /eight at most/);
  });
});
test('S: the significant rows of the whole dataset; Scaled to this map only on the reader\'s choice, said', function () {
  return read('name\tv\nTP53\t1\nAKT1\t-0.5\nNOPE\t8', null).then(function (r) {
    var t = ok(r), whole = O.compute(t, [0], drawing()), here = O.compute(t, [0], drawing(), { onMap: true });
    assert.strictEqual(whole.sets[0].scale.L, 8);                                  // NOPE's 8, on no element, counts
    assert.deepStrictEqual(whole.fills.a, ['#FDE4DF']);                            // TP53's 1 of 8: up 1, the data's paleness
    assert.ok(whole.sets[0].legend.lines.indexOf('Full colour at 8') >= 0 && whole.sets[0].legend.lines.indexOf('On this map the largest is 1') >= 0, whole.sets[0].legend.lines.join(' / '));
    assert.strictEqual(here.sets[0].scale.L, 1); assert.deepStrictEqual(here.fills.a, ['#D6604D']);
    assert.ok(here.sets[0].legend.lines.indexOf('Scaled to this map') >= 0);
  });
});
test('a dataset with no significant value says so in its legend', function () {
  return read('name\tv\tq\nTP53\t1\t0.5\nAKT1\t-1\t0.9', null).then(function (r) {
    var o = O.compute(ok(r), [0], drawing());
    assert.ok(o.sets[0].legend.lines.indexOf('no value is significant') >= 0);
    assert.deepStrictEqual(o.fills.a, ['#FFFFFF']);
  });
});
test('the legend gives the spread in the words of the ratio rule and the limit in the data\'s own units', function () {
  var vals = cached.dex.sets[0].values, names = cached.dex.rows;
  var o = O.compute(cached.dex, [0], D.create({ glyphs: {}, aux: {}, arcs: {}, groups: {}, layer: {}, order: [] }));
  var L = o.sets[0].legend;
  assert.strictEqual(L.spread, 'linear to p95');
  assert.ok(L.lines.indexOf('spread: linear to the 95th percentile, the largest value is 2.82 times the 95th percentile') >= 0, L.lines.join('\n'));
  assert.ok(vals.length === names.length);
  assert.ok(/^values: log ratio, as given$/.test(L.lines[0]));
  assert.ok(L.beyond > 0 && L.lines.some(function (l) { return l === '\u25B2 ' + L.beyond + ' values beyond ' + L.ends[1]; }));
});

test('as given: the values drawn directly, limit 1, beyond held at full colour and counted (overlays-13)', function () {
  return read('name\tv\nTP53\t0.8\nAkt 1\t-1.4\nMAPK1\t0.1\nEGFR\t-0.5', null).then(function (r) {
    var t = ok(r), o = O.compute(t, [0], drawing(), { spread: { 'log ratio': 'as given' } }), x = o.sets[0];
    assert.strictEqual(x.scale.L, 1);
    assert.deepStrictEqual(o.fills.a, [C.COLOURS[6 + 5]]);                         // 0.8: the fifth of six steps up
    assert.deepStrictEqual(o.fills.b, [C.COLOURS[0]]);                             // -1.4: full down, held at the end
    assert.deepStrictEqual(o.fills.c, [C.COLOURS[7]]);                             // 0.1: the first step up
    assert.deepStrictEqual(x.legend.ends, ['-1', '1']);
    assert.strictEqual(x.legend.beyond, 1);
    assert.ok(x.legend.lines.indexOf('spread: as given, -1 to 1, beyond held at full colour') >= 0, x.legend.lines.join('\n'));
  });
});

// ---- 8. the scale for the view (book #/viewer/overlays-scale-3): three choices, the band, white near 0 --------------
test('the menu Scale: Untransformed, Linear and Log normalised to the largest; as given between -1 and 1, else fitted (overlays-scale-3)', function () {
  assert.deepStrictEqual(C.METHODS, ['as given', 'linear to max', 'log']);
  assert.strictEqual(C.defaultMethod([-1, -0.4, 0.8, null, 1]), 'as given');
  assert.strictEqual(C.defaultMethod([-1.6, 1.4, 0.2]), 'linear to max');
  assert.strictEqual(C.defaultMethod([null]), 'linear to max');
});
test('the band: a fitted value in steps 1 to 5 of 6, never the darkest; under 1/20 of the end white (step 0)', function () {
  var s = C.stats([5.8, 3.1, 1.9, 0.7, 0.2]);
  assert.strictEqual(C.bandStep(5.8, 'linear to max', s), 5);
  assert.strictEqual(C.bandStep(-5.8, 'linear to max', s), -5);
  assert.strictEqual(C.bandStep(3.1, 'linear to max', s), 3);       // 0.53 of the end
  assert.strictEqual(C.bandStep(0.7, 'linear to max', s), 1);       // 0.12
  assert.strictEqual(C.bandStep(0.2, 'linear to max', s), 0);       // 0.034, under 1/20: white
  assert.strictEqual(C.bandStep(0.9, 'as given', C.stats([0.9])), 6); // as given keeps its own steps, no band
});
test('Log scale: sign(x) log10(1 + |x|), fitted to the largest', function () {
  var s = C.stats([12, 3.1, 1.9, 0.7]);
  assert.ok(Math.abs(C.limit('log', s) - Math.log10(13)) < 1e-12);
  assert.strictEqual(C.bandStep(12, 'log', s), 5);
  assert.strictEqual(C.bandStep(3.1, 'log', s), 3);                 // 0.55 of the end (linear: 0.26, step 2)
  assert.strictEqual(C.bandStep(-1.9, 'log', s), -3);               // 0.42
  assert.strictEqual(C.bandStep(0.7, 'log', s), 2);                 // 0.21
});
test('compute with the band and a pooled scale: the end shared across files, the method line, the two lines reworded', function () {
  return read('name\tv\nTP53\t1.45\nAkt 1\t-0.8\nMAPK1\t0.01\nEGFR\t0.5', null).then(function (r) {
    var t = ok(r), o = O.compute(t, [0], drawing(), { spread: { 'log ratio': 'linear to max' }, band: true, pooled: { 'log ratio': [5.8, 1.45, -0.8, 0.5] }, sets: 2 }), x = o.sets[0];
    assert.strictEqual(x.scale.L, 5.8);
    assert.deepStrictEqual(o.fills.a, [C.COLOURS[6 + 2]]);              // 1.45 of 5.8: 0.25, step 2
    assert.deepStrictEqual(o.fills.c, [C.COLOURS[6]]);                  // 0.01: white
    assert.deepStrictEqual(x.legend.ends, ['-5.8', '5.8']);
    assert.ok(x.legend.lines.indexOf('Darkest colour at 5.8') >= 0, x.legend.lines.join('\n'));
    assert.ok(x.legend.lines.indexOf('On this map the largest is 1.45') >= 0, x.legend.lines.join('\n'));
    assert.strictEqual(x.legend.method, 'Colour: linear, normalised to [\u22121, 1] by dividing by the largest absolute value (5.8) across 2 datasets; shades 20 to 80% of full colour; values under 1/20 of 5.8 white; 0 white.');
    var g = O.compute(t, [0], drawing(), { spread: { 'log ratio': 'log' }, band: true }).sets[0];
    assert.strictEqual(g.legend.method, 'Colour: log-transformed, sign(x)\u00B7log10(1+|x|), then normalised to [\u22121, 1] by dividing by the largest absolute value (1.45); shades 20 to 80% of full colour; values under 1/20 of 1.45 white; 0 white.');
    var a = O.compute(t, [0], drawing(), { spread: { 'log ratio': 'as given' } }).sets[0];
    assert.ok(a.legend.lines.indexOf('Full colour at 1') >= 0, a.legend.lines.join('\n'));
    assert.strictEqual(a.legend.method, 'Colour: untransformed values, full colour at \u22121 and 1; values beyond are held at full colour; 0 white.');
  });
});

(function run(i) {
  if (i >= queue.length) { console.log(ran + ' passed, ' + bad + ' failed'); process.exit(bad ? 1 : 0); }
  var name = queue[i][0];
  Promise.resolve().then(queue[i][1]).then(function () { ran++; console.log('ok  ', name); },
    function (e) { bad++; console.log('FAIL', name, '\n   ', String(e.stack || e).split('\n').slice(0, 4).join('\n    ')); })
    .then(function () { run(i + 1); });
})(0);
