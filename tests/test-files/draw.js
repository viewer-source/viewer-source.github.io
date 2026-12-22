// The windowless part of the test files' runner: every file there is for a row, opened and drawn by the build's own
// renderers (renderers/render.js, started once and asked one line of JSON per file, as build.py asks it), and each
// row's result counted per format as passed, unsupported or red (as the SBML Test Suite's result kinds):
//   - a row whose behaviour says refused (refused or skipped at opening, with its message: tags.tsv) passes when the
//     file is refused (an Entity Relationship map, a file that is no XML, a GraphML file with no yEd layout, an SBML
//     file with nothing to draw: the editor's own refusals, in its own words, renderers/converter/refusals.js) or
//     drawn with a part left out and the reader's message saying so, and is red when it is drawn whole with no message;
//   - any other row passes when its file is drawn with no error, and is red when the renderer fails on it;
//   - a file this part cannot open (a MINERVA zip, a COMBINE archive, VANTED's GML, KEGG's KGML, a picture or text
//     given to the folder's reading) is unsupported here: the browser part opens it;
//   - every tag a row lists as unsupported is counted apart, never as red.
// Names, counts and the renderers' messages only, never a file's content.
//   require('./draw.js')(rows, root) -> Promise of { rows: [{ name, kind, format, result, why }], by }
//   require('./draw.js').drawing(R, file, format, tmp, groups, editorLook) -> Promise of { svg } or { error, refusal }: one file's
//     drawing (groups: each node and line in a group of its own, data-n and data-e, as the editor takes it; editorLook: a
//     GraphML file's activities as the Edit window draws them, as their entities), R from
//     .renderer(), tmp a folder for the GraphML the readers make
var zlib = require('zlib'), fs = require('fs'), path = require('path'), os = require('os'), cp = require('child_process'), readline = require('readline');
var VIEWER = path.join(__dirname, '..', '..');
var DP = require(path.join(VIEWER, 'node_modules', '@xmldom', 'xmldom')).DOMParser;
var readers = { sbgnml: require(path.join(VIEWER, 'renderers', 'converter', 'sbgnml_read.js')), sbml: require(path.join(VIEWER, 'renderers', 'converter', 'sbml_read.js')) };
// the reader's messages on what it left out (the editor shows them on opening), for a row that expects one
function messages(k, text) {
  if (!readers[k]) return [];
  try { return (readers[k].graphml(text, { DOMParser: DP }).messages || []).map(function (m) { return Array.isArray(m) ? m[1] || m[0] : String(m); }); } catch (e) { return []; }
}
var RF = require(path.join(VIEWER, 'renderers', 'converter', 'refusals.js'));   // the editor's own words for a file it refuses

var STOPPED = 'the renderer stopped';
function renderer() {
  var child = cp.spawn('node', [path.join(VIEWER, 'renderers', 'render.js')], { stdio: ['pipe', 'pipe', 'ignore'], cwd: VIEWER });
  var waiting = [], dead = false, rl = readline.createInterface({ input: child.stdout });
  rl.on('line', function (l) { var w = waiting.shift(); if (w) w(JSON.parse(l)); });
  child.on('exit', function () { dead = true; while (waiting.length) waiting.shift()({ error: STOPPED }); });
  child.stdin.on('error', function () {});   // a write after the renderer stopped: answered below
  return {
    ask: function (job) { return new Promise(function (ok) { if (dead) return ok({ error: STOPPED }); waiting.push(ok); child.stdin.write(JSON.stringify(job) + '\n'); }); },
    end: function () { child.stdin.end(); }
  };
}

// a file the Forge keeps gzipped (Recon2, LimeMap, CaSQ's) is drawn from its text, as a person would unpack it
function textOf(file) { var b = fs.readFileSync(file); return (/\.gz$/i.test(file) ? zlib.gunzipSync(b) : b).toString('utf8'); }
// what the row's file is, for the renderer: cd, yed, sbgnml, sbml, or null (not opened here)
function kindOf(file, format) {
  var ext = path.extname(file.replace(/\.gz$/i, '')).toLowerCase(), f = format || '';
  if (ext === '.graphml') return 'yed';
  if (ext === '.sbgn' || ext === '.nwt') return 'sbgnml';
  if (ext === '.sbml') return 'sbml';
  if (ext === '.xml') return /^CellDesigner/.test(f) ? 'cd' : /^SBML/.test(f) ? 'sbml' : /^SBGN/.test(f) ? 'sbgnml' : null;
  return null;
}
// a file is CellDesigner's to draw when it has CellDesigner's drawing, whatever its extension (a CellDesigner file named
// .sbml): the rule of editor/src/state.js cdDrawing, its master, copied here as the runner is CommonJS and the editor's
// modules are not
function cdDrawing(t) {
  if (!/<sbml[\s>]/.test(t.slice(0, 3000)) || !/<(?:\w+:)?modelDisplay\b/.test(t)) return false;
  if (!/<(?:\w+:)?listOfLayouts\b/.test(t)) return true;
  var ids = new Set(), re = /<(?:\w+:)?species\s[^>]*?\bid="([^"]*)"/g, al = /<(?:\w+:)?(?:complexS|s)peciesAlias\s[^>]*?\bspecies="([^"]*)"/g, m;
  while ((m = re.exec(t))) ids.add(m[1]);
  while ((m = al.exec(t))) if (!ids.has(m[1])) return false;
  return true;
}
// a GraphML map as the Edit window opens it (editor/src/graphml.js open, its master): a line at a complex's member
// joined to the complex (sbgn_edit membersOut, said to the person), a circle of Make a circle checked against the file
// (graphmlCirclesCheck: its members found again when another tool renumbered them, one that no longer fits dropped),
// its turned processes turned back (roundForm)
var SE;
function opening(t) {
  SE = SE || require(path.join(VIEWER, 'renderers', 'converter', 'sbgn_edit.js'));
  var o = { DOMParser: DP }, t1 = t;
  try { var mo = SE.membersOut(t, o); if (mo && mo.said.length) t1 = mo.text; } catch (e) {}
  try { t1 = SE.graphmlCirclesCheck(t1, null, o); } catch (e) {}
  try { t1 = SE.roundForm(t1, { beadEnds: 'outline', DOMParser: DP }); } catch (e) {}
  return t1;
}
function tags(s) { return (s || '').split(',').map(function (t) { return t.trim(); }).filter(Boolean); }

// one file drawn, as the editor opens it: { svg, problems } or { error, refusal } (refusal: the editor's or a reader's
// own, never the renderer stopping)
async function drawing(R, file, format, tmp, groups, editorLook) {
  var k = kindOf(file, format);
  if (!k) return { error: 'not opened without a window (' + (path.extname(file) || 'no extension') + ')', unsupported: true };
  var text = textOf(file), base = path.join(tmp, String(drawing.n = (drawing.n || 0) + 1));
  if (k === 'sbml' && cdDrawing(text)) k = 'cd';   // as the editor opens it (state.js formatOfText, the SBML format leaving it to CellDesigner)
  if (/\.gz$/i.test(file)) { file = base + '-' + path.basename(file).replace(/\.gz$/i, ''); fs.writeFileSync(file, text); }
  if (k === 'yed' && RF.noLayout(text)) return { error: RF.noLayout(text), refusal: true, text: text };
  var src = file;
  if (editorLook && k === 'yed') {   // what the Edit window's opening does to a GraphML map first (editor/src/graphml.js open)
    var t1 = opening(text);
    if (t1 !== text) { src = base + '-opened.graphml'; fs.writeFileSync(src, t1); }
  }
  if (k === 'sbgnml' || k === 'sbml') {
    var g = await R.ask({ kind: k, src: file });
    // the reader's own refusal, in the editor's words for an SBGN-ML file (refusals.js sbgnml, as sbgn.js says it)
    if (g.error) return { error: k === 'sbgnml' && g.error !== STOPPED ? RF.sbgnml(g.error) : g.error, refusal: g.error !== STOPPED, text: text };
    // the editor refuses an Entity Relationship map when the reader left out every glyph it has (editor/src/sbgn.js
    // sbOwn); an empty one is opened
    if (k === 'sbgnml' && g.graphml.indexOf('<node ') < 0 && /<([\w.-]+:)?glyph[\s>]/.test(text) && RF.erMap(text)) return { error: RF.erMap(text), refusal: true, text: text };
    src = base + '.graphml'; fs.writeFileSync(src, g.graphml);
  }
  var job = k === 'cd' ? { kind: 'cd', src: src } : { kind: 'yed', src: src, sbgn: k !== 'yed', images: k === 'sbgnml' ? file : undefined };
  if (groups) job.groups = true;
  if (editorLook && k === 'yed') job.activities = false;   // a GraphML map's activities drawn as their entities, as the Edit window draws them (drawing.js drawGraphml: yEd's plain look)
  var d = await R.ask(job);
  if (d.error) return { error: d.error, refusal: d.error !== STOPPED && k === 'cd', text: text };
  if (!d.svg || d.svg.indexOf('<svg') < 0) return { error: 'no drawing', text: text };
  return { svg: d.svg, problems: d.errors || [], text: text, k: k };   // yrender's own notes on what it could not draw
}

module.exports = async function draw(rows, root) {
  var R = renderer(), tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'test-files-')), out = [], by = {}, unsupportedTags = {};
  function count(fmt, result) { by[fmt] = by[fmt] || { passed: 0, unsupported: 0, red: 0 }; by[fmt][result]++; }
  for (var i = 0; i < rows.length; i++) {
    var r = rows[i], file = path.join(root, r.file), fmt = r.kind + ' ' + (r.format || '-');
    tags(r.unsupported).forEach(function (t) { unsupportedTags[t] = (unsupportedTags[t] || 0) + 1; });
    var refused = tags(r.behaviour).indexOf('refused') >= 0, res, why = '';
    var d = await drawing(R, file, r.format, tmp, false);
    if (d.unsupported) { res = 'unsupported'; why = d.error + ': the browser part\'s'; }
    else {
      var err = d.error || null, said = refused && !err ? messages(d.k, d.text) : [];
      // a refused row passes on a refusal the reader or the editor gives (any skipped part with its message counts, as
      // tags.tsv defines refused; which message is the browser part's), never on the renderer stopping
      if (refused) { res = (err && d.refusal) || (!err && said.length) ? 'passed' : 'red'; why = err ? (d.refusal ? 'refused: ' : 'failed: ') + err : said.length ? 'skipped: ' + said.join('; ') : 'drawn whole, a refusal or a part skipped expected'; }
      else { res = err ? 'red' : 'passed'; why = err || (d.problems.length ? 'drawn; the renderer says: ' + d.problems.slice(0, 3).join('; ') : ''); }
    }
    count(fmt, res);
    out.push({ name: r.name, kind: r.kind, format: r.format, result: res, why: why });
  }
  R.end();
  fs.rmSync(tmp, { recursive: true, force: true });
  return { rows: out, by: by, unsupportedTags: unsupportedTags };
};
module.exports.renderer = renderer;
module.exports.drawing = drawing;
