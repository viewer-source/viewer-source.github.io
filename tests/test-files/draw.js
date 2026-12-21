// The windowless part of the test files' runner: every file there is for a row, opened and drawn by the build's own
// renderers (renderers/render.js, started once and asked one line of JSON per file, as build.py asks it), and each
// row's result counted per format as passed, unsupported or red (as the SBML Test Suite's result kinds):
//   - a row whose behaviour says refused (refused or skipped at opening, with its message: tags.tsv) passes when the
//     file is refused (an Entity Relationship map, a file that is no XML, a GraphML file with no yEd layout, an SBML
//     file with nothing to draw: the editor's own refusals) or drawn with a part left out and the reader's message
//     saying so, and is red when it is drawn whole with no message;
//   - any other row passes when its file is drawn with no error, and is red when the renderer fails on it;
//   - a file this part cannot open (a MINERVA zip, a COMBINE archive, VANTED's GML, KEGG's KGML, a picture or text
//     given to the folder's reading) is unsupported here: the browser part opens it;
//   - every tag a row lists as unsupported is counted apart, never as red.
// Names, counts and the renderers' messages only, never a file's content.
//   require('./draw.js')(rows, root) -> Promise of { rows: [{ name, kind, format, result, why }], by }
var zlib = require('zlib'), fs = require('fs'), path = require('path'), os = require('os'), cp = require('child_process'), readline = require('readline');
var VIEWER = path.join(__dirname, '..', '..');
var DP = require(path.join(VIEWER, 'node_modules', '@xmldom', 'xmldom')).DOMParser;
var readers = { sbgnml: require(path.join(VIEWER, 'renderers', 'converter', 'sbgnml_read.js')), sbml: require(path.join(VIEWER, 'renderers', 'converter', 'sbml_read.js')) };
// the reader's messages on what it left out (the editor shows them on opening), for a row that expects one
function messages(k, text) {
  if (!readers[k]) return [];
  try { return (readers[k].graphml(text, { DOMParser: DP }).messages || []).map(function (m) { return Array.isArray(m) ? m[1] || m[0] : String(m); }); } catch (e) { return []; }
}
var ER = /<([\w.-]+:)?map\s[^>]*language\s*=\s*["']entity relationship/;   // editor/src/sbgn.js: not read yet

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
function tags(s) { return (s || '').split(',').map(function (t) { return t.trim(); }).filter(Boolean); }

module.exports = async function draw(rows, root) {
  var R = renderer(), tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'test-files-')), out = [], by = {}, unsupportedTags = {};
  function count(fmt, result) { by[fmt] = by[fmt] || { passed: 0, unsupported: 0, red: 0 }; by[fmt][result]++; }
  for (var i = 0; i < rows.length; i++) {
    var r = rows[i], file = path.join(root, r.file), fmt = r.kind + ' ' + (r.format || '-');
    tags(r.unsupported).forEach(function (t) { unsupportedTags[t] = (unsupportedTags[t] || 0) + 1; });
    var refused = tags(r.behaviour).indexOf('refused') >= 0, k = kindOf(file, r.format), res, why = '';
    if (!k) { res = 'unsupported'; why = 'not opened without a window (' + (path.extname(file) || 'no extension') + '): the browser part\'s'; }
    else {
      var text = textOf(file), err = null, refusal = false, problems = [];
      if (/\.gz$/i.test(file)) { file = path.join(tmp, i + '-' + path.basename(file).replace(/\.gz$/i, '')); fs.writeFileSync(file, text); }
      if (k === 'sbgnml' && ER.test(text.slice(0, 5000))) { err = 'an Entity Relationship map, not read yet'; refusal = true; }
      else if (k === 'yed' && /<graphml[\s>]/.test(text.slice(0, 3000)) && !/yworks\.com/.test(text.slice(0, 5000))) { err = 'a GraphML file with no layout'; refusal = true; }   // editor/src/graphml.js
      else {
        var src = file, job;
        if (k === 'sbgnml' || k === 'sbml') {
          var g = await R.ask({ kind: k, src: file });
          if (g.error) { err = g.error; refusal = g.error !== STOPPED; }   // the reader's own refusal, in its words
          else { src = path.join(tmp, i + '.graphml'); fs.writeFileSync(src, g.graphml); }
        }
        if (!err) {
          job = k === 'cd' ? { kind: 'cd', src: src } : { kind: 'yed', src: src, sbgn: k !== 'yed', images: k === 'sbgnml' ? file : undefined };
          var d = await R.ask(job);
          if (d.error) { err = d.error; refusal = d.error !== STOPPED && k === 'cd'; }
          else if (!d.svg || d.svg.indexOf('<svg') < 0) err = 'no drawing';
          else problems = d.errors || [];   // yrender's own notes on what it could not draw: said, not counted red
        }
      }
      var said = refused && !err ? messages(k, text) : [];
      // a refused row passes on a refusal the reader or the editor gives (any skipped part with its message counts, as
      // tags.tsv defines refused; which message is the browser part's), never on the renderer stopping
      if (refused) { res = (err && refusal) || (!err && said.length) ? 'passed' : 'red'; why = err ? (refusal ? 'refused: ' : 'failed: ') + err : said.length ? 'skipped: ' + said.join('; ') : 'drawn whole, a refusal or a part skipped expected'; }
      else { res = err ? 'red' : 'passed'; why = err || (problems.length ? 'drawn; the renderer says: ' + problems.slice(0, 3).join('; ') : ''); }
    }
    count(fmt, res);
    out.push({ name: r.name, kind: r.kind, format: r.format, result: res, why: why });
  }
  R.end();
  fs.rmSync(tmp, { recursive: true, force: true });
  return { rows: out, by: by, unsupportedTags: unsupportedTags };
};
