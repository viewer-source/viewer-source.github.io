// What the editor wrote, read back by the editor's own readers (renderers/converter/sbgnml_read.js, sbml_read.js), as
// the editor reopens a saved map and the build draws it: the tests of the writers check their files through these.
//   graphml(sbgnText) -> the GraphML the editor edits the SBGN-ML file as (throws when the reader refuses it)
//   graphmlOr(sbgnText) -> the same, or null where the reader refuses it
//   files(paths, kept) -> graphmlOr of each SBGN-ML file read from disk; texts(list, kept) -> graphmlOr of each text;
//   with kept true, each is also kept (below): the files the editor wrote
//   model(sbgnText) -> the map model { nodes, arcs, messages } the reader writes that GraphML from
//   sbml(sbmlText) -> the GraphML of an SBML file (throws when the reader refuses it)
//   keep(name, text) -> with READBACK_DIR set, the written file kept there as <test>-<name> (sbgnml-read.js and sbml-read.js
//   read that folder with the converter, a cross-check of the readers on the editor's own writing); else nothing
var fs = require('fs'), path = require('path');
var here = path.join(__dirname, '..', '..');
var SR = require(path.join(here, 'renderers/converter/sbgnml_read.js')), SM = require(path.join(here, 'renderers/converter/sbml_read.js'));
var DP = require('@xmldom/xmldom').DOMParser, opt = { DOMParser: DP };

function graphml(text) { return SR.graphml(text, opt).text; }
function graphmlOr(text) { try { return graphml(text); } catch (e) { return null; } }
function files(paths, kept) { return paths.map(function (f) { var t = fs.readFileSync(f, 'utf8'); if (kept) keep(path.basename(f), t); return graphmlOr(t); }); }
function texts(list, kept) { return list.map(function (t) { if (kept) keep('file.sbgn', t); return graphmlOr(t); }); }
function model(text) { return SR.read(text, opt); }
function sbml(text) { return SM.graphml(text, opt).text; }
var kept = {};
function keep(name, text) {
  var dir = process.env.READBACK_DIR;
  if (!dir || typeof text !== 'string') return;
  fs.mkdirSync(dir, { recursive: true });
  var who = require.main && require.main.filename ? path.basename(require.main.filename, '.js') + '-' : '';
  var base = who + String(name).replace(/[^A-Za-z0-9._-]+/g, '_'), ext = path.extname(base), stem = ext ? base.slice(0, -ext.length) : base;
  var n = kept[base] = (kept[base] || 0) + 1, f = n > 1 ? stem + '-' + n + ext : base;
  fs.writeFileSync(path.join(dir, f), text);
}

module.exports = { graphml: graphml, graphmlOr: graphmlOr, files: files, texts: texts, model: model, sbml: sbml, keep: keep };
