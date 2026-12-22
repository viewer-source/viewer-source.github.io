// The build's renderers in JavaScript (the master for the viewer's own build and the
// editor): build.py starts this once and asks it, one line of JSON per map, for a drawing; it answers one line each.
//   {"kind":"yed","src":path,"sbgn":true}  -> {"svg":...,"errors":[...]}   (yrender.js, classes on; sbgn: a GraphML made from SBGN-ML;
//                                 "images": the SBGN-ML file it was made from, its glyphs' images drawn: images())
//   {"kind":"cd","src":path}   -> {"svg":...,"hits":{...}}     (cdrender.js, classes on, with the click data)
//   "activities":false on a yed job: biological activities drawn as their entities, the editor's plain look of a GraphML map
//   either with "groups":true  -> the same, each node and line in a group of its own (data-n, data-e): the published
//                                 picture is this drawing, which the editor takes as its own on entering edit (no redraw),
//                                 and the build reads the lines a click lights from it; stamped with the renderer's
//                                 version (data-drawn), which the editor checks before taking the picture as its own
//   {"kind":"sbgnml","src":path} -> {"graphml":...}                  (converter/sbgnml_read.js: an SBGN-ML file read into
//                                 the GraphML the editor edits it as and yrender draws; the converter's reading, copied)
//   {"kind":"sbml","src":path}   -> {"graphml":...}                  (converter/sbml_read.js: an SBML model read the same way,
//                                 the browser's own reader; a model with no layout given the editor's first layout first,
//                                 converter/sbml_first.js, as the editor opens it)
//   {"kind":"sbml-boxes","src":path} -> the same with an SBML-qual model's lines as the file draws them only (sbml_read
//                                 fileLines): a file that draws none shown as its boxes alone
//   {"kind":"names"}           -> {"names":[[text, written], ...], "sub", "sup"}  (cdrender.js NAME, SUB, SUP: CellDesigner's written names)
//   anything that fails           -> {"error": message}
// A CellDesigner map whose compartments, species or layer texts name a picture in their notes ('Glyph: glyphs/x.png',
// MINERVA's way) gets the picture drawn in their boxes when that file is beside the map (an SVG of the same name in its
// place), embedded as a data address; without the file they are drawn as before.
// Needs @xmldom/xmldom (npm install in the repository, or NODE_PATH).
var fs = require('fs'), path = require('path'), readline = require('readline');
var DP = require('@xmldom/xmldom').DOMParser;
var yr = require(path.join(__dirname, 'yrender', 'yrender.js')), cd = require(path.join(__dirname, 'converter', 'cdrender.js'));
var sr = require(path.join(__dirname, 'converter', 'sbgnml_read.js')), se = require(path.join(__dirname, 'converter', 'sbgn_edit.js'));
var sbr = require(path.join(__dirname, 'converter', 'sbml_read.js')), sbf = require(path.join(__dirname, 'converter', 'sbml_first.js'));
var log = function (s) { process.stderr.write(s + '\n'); };
function glyphs(src) {
  var file = function (f) { return fs.existsSync(f) && fs.statSync(f).isFile(); };
  return function (rel) {
    var dir = path.dirname(path.resolve(src)), f = path.resolve(dir, rel), up = path.relative(dir, f);
    if (path.isAbsolute(rel) || up.split(path.sep)[0] === '..' || !/\.(png|svg)$/i.test(f)) return null;   // only a picture in the map's own folder
    var svg = f.replace(/\.(png|svg)$/i, '.svg');
    if (file(svg)) return 'data:image/svg+xml;base64,' + fs.readFileSync(svg).toString('base64');   // an SVG kept beside the PNG a note names: drawn in its place
    return /\.png$/i.test(f) && file(f) ? 'data:image/png;base64,' + fs.readFileSync(f).toString('base64') : null;
  };
}
// an SBGN-ML map's images (its render styles' Image, sbgn_edit imagesOf) for yrender: each found beside the map, else
// one folder up (the site keeps maps/sbgn-ml/ beside maps/glyphs/), as a data address; one not found drawn as its shape
function images(src) {
  var list = se.imagesOf(fs.readFileSync(src, 'utf8'), { DOMParser: DP }), here = glyphs(src), up = glyphs(path.join(path.dirname(src), '..', 'map')), by = {}, url = {};
  list.forEach(function (q) {
    if (!Object.prototype.hasOwnProperty.call(url, q.href)) { url[q.href] = here(q.href) || up(q.href); if (!url[q.href]) log(src + ': image ' + q.href + ' not found' + (q.box ? '' : ', drawn as its shape')); }
    by[q.id] = url[q.href];
  });
  if (!list.length) return undefined;
  var f = function (id) { return Object.prototype.hasOwnProperty.call(by, id) ? by[id] : null; };
  list.forEach(function (q) { if (q.box) f.background = q.box; });   // the map's background image (yrender images)
  return f;
}
readline.createInterface({ input: process.stdin }).on('line', function (line) {
  var out;
  try {
    var job = JSON.parse(line);
    if (job.kind === 'names') { process.stdout.write(JSON.stringify({ names: cd.NAME, sub: cd.SUB, sup: cd.SUP }) + '\n'); return; }
    var text = fs.readFileSync(job.src, 'utf8'), g = !!job.groups;
    if (job.kind === 'sbgnml') out = { graphml: se.backgroundIn(text, se.circlesIn(text, se.beadsIn(text, sr.graphml(text, { DOMParser: DP }).text, { DOMParser: DP }), { DOMParser: DP }), { DOMParser: DP }) };   // a process on its line, the circles and the background's box as the file keeps them (sbgn_edit beadsIn, circlesIn, backgroundIn)
    else if (job.kind === 'sbml' || job.kind === 'sbml-boxes') {
      if (!sbf.has(text)) text = sbf.add(text, { DOMParser: DP }).text;
      var m = sbr.graphml(text, { DOMParser: DP, fileLines: job.kind === 'sbml-boxes' });
      if (m.text.indexOf('<node ') < 0) throw new Error('nothing in it can be drawn');   // as the editor refuses it (sbgn.js sbOwn)
      out = { graphml: m.text }; }
    else if (job.kind === 'yed') {
      if (/"Circles"|style\.bead/.test(text)) text = se.roundForm(text, job.sbgn ? { DOMParser: DP } : { DOMParser: DP, beadEnds: 'outline' });   // a process on a circle or on its line turned back, as the editor shows it (the file holds it level: sbgn_edit flatForm)
      var r = yr.render(text, { classes: true, groups: g, sbgn: !!job.sbgn, activities: job.activities, DOMParser: DP, images: job.images ? images(job.images) : undefined }); out = { svg: g ? yr.stamp(r.svg) : r.svg, errors: r.errors }; }
    else { var h = cd.renderHits(text, { classes: true, groups: g, DOMParser: DP, log: log, glyph: glyphs(job.src) }); out = { svg: g ? cd.stamp(h[0]) : h[0], hits: h[1] }; }
  } catch (e) { out = { error: String(e && e.message || e) }; }
  process.stdout.write(JSON.stringify(out) + '\n');
});
