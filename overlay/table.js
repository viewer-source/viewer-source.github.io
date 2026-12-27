// The master of the overlay code for the first edition; begun as the rebuilt editor's lib/overlay/table.js at e7b0be5d, which takes it back later.
// Data visualisation: a data file read into a table (build plan row DV1; book #/viewer-from-scratch/data-visualisation-design,
// section 3, the requirements as settled, and the methods statement data-visualisation-4,
// Accepted files and Table content). No screen and no library: an .xlsx is a zip of XML, unpacked by lib/zip.js.
//   FreshOverlayTable.read(input, name) -> Promise of { ok: true, table } or { ok: false, message }
//     input: the file's bytes (Uint8Array or ArrayBuffer) and its name, or a string of pasted cells (name ignored)
//   table: { header, separator, decimal, titles [..], texts [the text columns], names (the names column: the first of
//            texts here; lib/overlay/match.js names picks the one matching the most elements of the open map),
//            rows [{ name, date }] (a cell Excel styled as a date: its name as shown, date true),
//            sets [{ title, column, values [number or null], missing, notNumbers }], p, q ([number or null] or null),
//            dates [row indices of names in date form] }
//   FreshOverlayTable.MESSAGES: the one line of each refusal, as the design's table of refusals gives it
//   FreshOverlayTable.withNames(table, col) -> the table with another text column as its names
//   FreshOverlayTable.dateLike(name) -> true for a name in the form spreadsheets give some gene symbols (2-Sep, 1-Mar)
// Text: UTF-8, UTF-16, and Windows-1252 when a file is not UTF-8 (design section 3).
// Settled on the go (said in the finish of DV1, for the owner to change): lines starting with # above the table are
// skipped (an overlay file's #NAME= lines, the cache's notes); empty lines are dropped; a text cell in a number column
// is read as missing and counted apart (notNumbers); pasted rows shorter than the longest are filled with empty cells.
(function () {
  'use strict';
  var req = typeof require === 'function';
  var Z = req ? require('./zip.js') : globalThis.FreshZip;
  var MB20 = 20 * 1048576, ROWS = 100000;
  var MESSAGES = {
    format: 'Not read: only .xlsx, .csv, .tsv and .txt files and pasted cells are read: save it as .xlsx or .csv',
    encoding: 'The text is neither UTF-8 nor UTF-16: save it as .xlsx or .csv',
    columns: 'Not read: the table needs a column of names and a column of numbers',
    ambiguous: 'Not read: it cannot be told whether the comma is a decimal sign or a thousands separator: write the numbers with a decimal point, or save as .xlsx',
    thousands: 'Not read: a number holds a thousands separator: remove the thousands separators',
    mixed: 'Not read: decimal points and decimal commas are mixed: use the same decimal sign throughout',
    ragged: 'Not read: the rows do not have the same number of columns',
    rows: 'Not read: the table has more than 100,000 rows, the most that is read',
    size: 'Not read: the file is larger than 20 MB, the most that is read'
  };
  function no(key) { return { ok: false, message: MESSAGES[key] }; }

  // ---- the way in --------------------------------------------------------------------------------------------------
  function read(input, name) {
    if (typeof input === 'string') return Promise.resolve(fromText(input, true));
    var b = input instanceof Uint8Array ? input : new Uint8Array(input);
    if (b.length > MB20) return Promise.resolve(no('size'));
    var ext = (/\.([a-z0-9]+)$/i.exec(name || '') || [])[1];
    ext = ext ? ext.toLowerCase() : '';
    if (Z.isZip(b)) return ext === 'xlsx' ? fromXlsx(b) : Promise.resolve(no('format'));
    if (ext !== 'csv' && ext !== 'tsv' && ext !== 'txt') return Promise.resolve(no('format'));
    if (binary(b)) return Promise.resolve(no('format'));
    var text = decode(b);
    if (text == null) return Promise.resolve(no('encoding'));
    return Promise.resolve(fromText(text, false));
  }
  function binary(b) {   // magic numbers of the formats a person may pick by mistake: OLE (.xls, .doc, a locked workbook), PDF, images
    var at = function (sig) { for (var i = 0; i < sig.length; i++) if (b[i] !== sig[i]) return false; return b.length >= sig.length; };
    return at([0xD0, 0xCF, 0x11, 0xE0]) || at([0x25, 0x50, 0x44, 0x46]) || at([0x89, 0x50, 0x4E, 0x47]) || at([0xFF, 0xD8, 0xFF]) ||
      at([0x47, 0x49, 0x46, 0x38]) || at([0x49, 0x49, 0x2A, 0]) || at([0x4D, 0x4D, 0, 0x2A]) || at([0x7B, 0x5C, 0x72, 0x74, 0x66]);
  }
  function decode(b) {
    try {
      if (b[0] === 0xFF && b[1] === 0xFE) return new TextDecoder('utf-16le', { fatal: true }).decode(b.subarray(2));
      if (b[0] === 0xFE && b[1] === 0xFF) return new TextDecoder('utf-16be', { fatal: true }).decode(b.subarray(2));
      var odd = 0, even = 0, n = Math.min(b.length, 4000);
      for (var i = 0; i < n; i++) if (b[i] === 0) { if (i % 2) odd++; else even++; }
      if (odd > n / 4 && !even) return new TextDecoder('utf-16le', { fatal: true }).decode(b);
      if (even > n / 4 && !odd) return new TextDecoder('utf-16be', { fatal: true }).decode(b);
      if (odd || even) return null;
      var s;
      try { s = new TextDecoder('utf-8', { fatal: true }).decode(b); }
      catch (e) { return new TextDecoder('windows-1252').decode(b); }   // not UTF-8: Excel's French CSV
      return s.charCodeAt(0) === 0xFEFF ? s.slice(1) : s;
    } catch (e) { return null; }
  }

  // ---- text: the separator ------------------------------------------------------------------------------------------
  function split(text, sep) {   // RFC 4180 cells: a quoted cell may hold the separator, quotes doubled, line breaks
    var rows = [], row = [], cell = '', quoted = false, inQ = false, i = 0, n = text.length;
    function end() { row.push({ v: quoted ? cell : cell.trim(), q: quoted }); cell = ''; quoted = false; }
    for (; i < n; i++) {
      var ch = text[i];
      if (inQ) {
        if (ch === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else inQ = false; }
        else cell += ch;
      } else if (ch === '"' && cell.trim() === '') { inQ = true; quoted = true; cell = ''; }
      else if (ch === sep) end();
      else if (ch === '\n' || ch === '\r') { end(); rows.push(row); row = []; if (ch === '\r' && text[i + 1] === '\n') i++; }
      else cell += ch;
    }
    end(); rows.push(row);
    return rows.filter(function (r) { return r.some(function (c) { return c.v !== ''; }); });
  }
  function fromText(text, pasted) {
    var lines = text.split(/\r\n|\n|\r/), k = 0;
    while (k < lines.length && (lines[k].charAt(0) === '#' || lines[k].trim() === '')) k++;   // an overlay file's # lines
    text = lines.slice(k).join('\n');
    if (pasted) {
      var rows = split(text, '\t'), w = 0;
      rows.forEach(function (r) { w = Math.max(w, r.length); });
      rows.forEach(function (r) { while (r.length < w) r.push({ v: '', q: false }); });
      return w < 2 ? no('columns') : fromCells(rows, '\t');
    }
    var some = false;
    for (var s = 0; s < 3; s++) {
      var sep = '\t;,'[s], g = split(text, sep), same = g.length > 0, wide = false;
      for (var i = 0; i < g.length; i++) { if (g[i].length !== g[0].length) same = false; if (g[i].length > 1) wide = true; }
      if (same && g[0].length > 1) return fromCells(g, sep);
      if (wide) some = true;
    }
    return no(some ? 'ragged' : 'columns');
  }

  // ---- a cell's number --------------------------------------------------------------------------------------------
  var MISSING = /^(na|n\/a|#n\/a|nan)$/i;
  // kind: 'missing', 'int', 'point' (decimal point), 'comma' (decimal comma), 'comma3' (1,234: either), 'thousands', 'text'
  function kind(s) {
    if (s === '' || MISSING.test(s)) return 'missing';
    s = s.replace(/\u2212/g, '-');
    var m = /^[-+]?([0-9.,]*[0-9][0-9.,]*|[.,][0-9]+)([eE][-+]?[0-9]+)?$/.exec(s);
    if (!m) return 'text';
    var body = m[1], pts = body.split('.').length - 1, cms = body.split(',').length - 1;
    if (pts && cms) return 'thousands';
    if (pts > 1 || cms > 1) return 'thousands';
    if (pts) return 'point';
    if (cms) return /^[0-9]+,[0-9]{3}$/.test(body) ? 'comma3' : 'comma';
    return 'int';
  }
  function num(s) { return Number(s.replace(/\u2212/g, '-').replace(',', '.')); }
  var isNum = function (k) { return k !== 'text' && k !== 'missing'; };

  // ---- the table --------------------------------------------------------------------------------------------------
  function fromCells(rows, sep) {
    var w = rows[0].length, cells = rows.map(function (r) { return r.map(function (c) { return c.v; }); });
    var kinds = cells.map(function (r) { return r.map(kind); });
    function mostly(col, from, numbers) {
      var yes = 0, all = 0;
      for (var i = from; i < kinds.length; i++) { var k = kinds[i][col]; if (k === 'missing') continue; all++; if (isNum(k) === numbers) yes++; }
      return all > 0 && yes * 2 > all;
    }
    var from = rows.length > 1 ? 1 : 0, numCols = [], c;
    for (c = 0; c < w; c++) if (mostly(c, from, true)) numCols.push(c);
    var header = numCols.some(function (c) { return kinds[0][c] === 'text'; });
    var first = header ? 1 : 0, data = cells.slice(first), dk = kinds.slice(first);
    if (data.length > ROWS) return no('rows');
    var texts = [];
    for (c = 0; c < w; c++) if (mostly(c, first, false)) texts.push(c);
    numCols = numCols.filter(function (c) { return texts.indexOf(c) < 0; });
    var titles = header ? cells[0] : cells[0].map(function (x, i) { return 'column ' + (i + 1); });
    // an untitled column of consecutive whole numbers is a row number (pandas writes one), left out
    var rowNumber = function (col) {
      if (header && String(cells[0][col]).trim() !== '') return false;
      return data.every(function (r, i) { return /^-?[0-9]+$/.test(r[col]) && (i === 0 || +r[col] === +data[i - 1][col] + 1); });
    };
    if (numCols.length > 1) numCols = numCols.filter(function (c) { return !rowNumber(c); });
    if (!texts.length || !numCols.length || !data.length) return no('columns');
    // the decimal sign: the same in the whole file; "1,234" alone in a column cannot be told
    var points = 0, commas = 0;
    for (var j = 0; j < numCols.length; j++) {
      var col = numCols[j], ks = dk.map(function (r) { return r[col]; }).filter(isNum);
      if (ks.indexOf('thousands') >= 0) return no('thousands');
      if (ks.length && ks.every(function (k) { return k === 'comma3'; })) return no('ambiguous');
      ks.forEach(function (k) { if (k === 'point') points++; else if (k === 'comma' || k === 'comma3') commas++; });
    }
    if (points && commas) return no('mixed');
    function values(col) {
      var missing = 0, notNumbers = 0;
      var v = dk.map(function (r, i) {
        var k = r[col];
        if (isNum(k)) return num(data[i][col]);
        if (k === 'missing') missing++; else notNumbers++;
        return null;
      });
      return { values: v, missing: missing, notNumbers: notNumbers };
    }
    var unit = function (v) { return v.values.every(function (x) { return x == null || (x >= 0 && x <= 1); }); };
    var p = null, q = null, sets = [];
    numCols.forEach(function (col) {
      var v = values(col), t = header ? role(titles[col]) : null;
      if (p == null && t === 'p' && unit(v)) { p = v.values; return; }
      if (q == null && t === 'q' && unit(v)) { q = v.values; return; }
      sets.push({ title: String(titles[col]), column: col, values: v.values, missing: v.missing + v.notNumbers, notNumbers: v.notNumbers });
    });
    if (!sets.length) return no('columns');
    var text = {};
    texts.forEach(function (col) { text[col] = data.map(function (r, i) { return { name: r[col], shown: rows[first + i][col].date }; }); });
    return { ok: true, table: withNames({ header: header, separator: sep, decimal: commas ? ',' : '.', titles: titles.map(String),
      texts: texts, text: text, sets: sets, p: p, q: q }, texts[0]) };
  }
  // the table with col as its names column: rows [{ name, date }] and dates read again from that column
  function withNames(table, col) {
    var t = {}, dates = [];
    Object.keys(table).forEach(function (k) { t[k] = table[k]; });
    t.names = col;
    t.rows = table.text[col].map(function (c, i) {
      var nm = c.shown || c.name, d = !!c.shown || dateLike(nm);
      if (d) dates.push(i);
      return { name: nm, date: d };
    });
    t.dates = dates;
    return t;
  }
  // a column's role by its title: p, pval, pvalue (DESeq2), PValue (edgeR), P.Value (limma, GEO2R); q, padj, FDR,
  // adj.P.Val; case, dots and hyphens ignored, and the part after the last dot or space counts too ("g2_g3.p-value")
  function role(title) {
    var t = String(title).trim().toLowerCase(), last = t.split(/[. ]/).pop();
    var of = function (s) { s = s.replace(/[.\-]/g, ''); return /^(p|pval|pvalue)$/.test(s) ? 'p' : /^(q|padj|fdr|adjpval)$/.test(s) ? 'q' : null; };
    return of(t) || (last !== t ? of(last) : null);
  }
  var MON = 'jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec|janv|f[eé]vr|mars|avr|mai|juin|juil|ao[uû]t|d[eé]c|m[aä]r|okt|dez';
  var DATES = [new RegExp('^\\d{1,2}[- .](' + MON + ')\\.?([- .]\\d{2,4})?$', 'i'), new RegExp('^(' + MON + ')\\.?[- ]\\d{1,4}$', 'i'),
    /^\d{4}-\d{1,2}-\d{1,2}([ T].*)?$/, /^\d{1,2}[/.]\d{1,2}[/.]\d{2,4}$/];
  function dateLike(s) { s = String(s).trim(); return DATES.some(function (re) { return re.test(s); }); }

  // ---- .xlsx: the first sheet -------------------------------------------------------------------------------------
  function ent(s) {
    return s.replace(/&(#x[0-9a-f]+|#[0-9]+|amp|lt|gt|quot|apos);/gi, function (m, e) {
      if (e[0] === '#') return String.fromCodePoint(e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10));
      return { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" }[e.toLowerCase()];
    }).replace(/_x([0-9A-F]{4})_/g, function (m, h) { return String.fromCharCode(parseInt(h, 16)); });
  }
  function texts(xml) { var out = '', re = /<t(?:\s[^>]*)?>([\s\S]*?)<\/t>|<t\s*\/>/g, m; while ((m = re.exec(xml))) out += m[1] || ''; return ent(out); }
  function attr(tag, a) { var m = new RegExp('\\s' + a + '="([^"]*)"').exec(tag); return m ? ent(m[1]) : null; }
  var DATE_IDS = { 14: 1, 15: 1, 16: 1, 17: 1, 18: 1, 19: 1, 20: 1, 21: 1, 22: 1, 27: 1, 30: 1, 36: 1, 45: 1, 46: 1, 47: 1, 50: 1, 57: 1 };
  function dateStyles(xml) {
    var custom = {}, out = [], m, re = /<numFmt\s[^>]*>/g;
    while ((m = re.exec(xml))) {
      var code = (attr(m[0], 'formatCode') || '').replace(/"[^"]*"|\[[^\]]*\]|\\./g, '');
      custom[attr(m[0], 'numFmtId')] = /[dy]/i.test(code);
    }
    var xfs = /<cellXfs[^>]*>([\s\S]*?)<\/cellXfs>/.exec(xml);
    if (xfs) { re = /<xf\s[^>]*>|<xf\s*\/>/g; while ((m = re.exec(xfs[1]))) { var id = attr(m[0], 'numFmtId'); out.push(!!(DATE_IDS[id] || custom[id])); } }
    return out;
  }
  function serialDate(n) {   // Excel's 1900 system, as the name was shown before it became a date
    var d = new Date(Date.UTC(1899, 11, 30) + Math.round(n * 86400000));
    return d.toISOString().slice(0, 10);
  }
  function colIndex(ref) { var s = /^[A-Z]+/.exec(ref)[0], n = 0; for (var i = 0; i < s.length; i++) n = n * 26 + s.charCodeAt(i) - 64; return n - 1; }
  function fromXlsx(bytes) {
    return Z.unzip(bytes).then(function (entries) {
      var files = {}, dec = new TextDecoder('utf-8');
      entries.forEach(function (e) { files[e.name] = e.data; });
      var get = function (n) { return files[n] ? dec.decode(files[n]) : null; };
      var wb = get('xl/workbook.xml'), rels = get('xl/_rels/workbook.xml.rels');
      if (!wb) return no('format');
      var sheet = /<sheet\s[^>]*>/.exec(wb), rid = sheet && (attr(sheet[0], 'r:id') || attr(sheet[0], 'id')), target = null;
      if (rid && rels) {
        var re = /<Relationship\s[^>]*>/g, m;
        while ((m = re.exec(rels))) if (attr(m[0], 'Id') === rid) target = attr(m[0], 'Target');
      }
      if (!target) return no('format');
      target = target.charAt(0) === '/' ? target.slice(1) : 'xl/' + target;
      var xml = get(target), sst = get('xl/sharedStrings.xml'), styles = get('xl/styles.xml');
      if (!xml) return no('format');
      var shared = [];
      if (sst) { var sr = /<si>([\s\S]*?)<\/si>|<si\/>/g, sm; while ((sm = sr.exec(sst))) shared.push(texts((sm[1] || '').replace(/<rPh[\s\S]*?<\/rPh>/g, ''))); }
      var isDate = styles ? dateStyles(styles) : [];
      var rows = [], rr = /<row[\s>][\s\S]*?<\/row>|<row\s[^>]*\/>/g, rm, w = 0, count = 0;
      while ((rm = rr.exec(xml))) {
        if (++count > ROWS + 1) return no('rows');
        var row = [], cr = /<c\s([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g, cm, at = 0;
        while ((cm = cr.exec(rm[0]))) {
          var tag = ' ' + cm[1], body = cm[2] || '', ref = attr(tag, 'r'), t = attr(tag, 't'), s = attr(tag, 's');
          var i = ref ? colIndex(ref) : at, v = /<v>([\s\S]*?)<\/v>/.exec(body), cell = { v: '', q: false };
          if (t === 's') cell.v = v ? shared[+v[1]] || '' : '';
          else if (t === 'inlineStr') cell.v = texts(body);
          else if (t === 'str') cell.v = v ? ent(v[1]) : '';
          else if (t === 'e') cell.v = '#N/A';   // an error cell is missing
          else if (t === 'b') cell.v = v && v[1] === '1' ? 'TRUE' : 'FALSE';
          else if (v) { cell.v = v[1].trim(); if (s != null && isDate[+s]) cell.date = serialDate(+cell.v); }
          cell.v = cell.v.trim();
          while (row.length < i) row.push({ v: '', q: false });
          row[i] = cell; at = i + 1;
        }
        if (row.some(function (c) { return c.v !== ''; })) { rows.push(row); w = Math.max(w, row.length); }
      }
      rows.forEach(function (r) { while (r.length < w) r.push({ v: '', q: false }); });
      return w < 2 ? no('columns') : fromCells(rows, null);
    }, function () { return no('format'); });
  }

  var api = { read: read, MESSAGES: MESSAGES, dateLike: dateLike, kind: kind, withNames: withNames, role: role };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else globalThis.FreshOverlayTable = api;
})();
