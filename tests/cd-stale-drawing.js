// A file whose CellDesigner drawing names species its model no longer has, carrying an SBML layout of the model as it
// is now, is read as SBML from that layout: COPASI changed the model after CellDesigner saved it (BioModels
// BIOMD0000000596 Philipson 2015, BIOMD0000000830 Giantsos-Adams 2013, BIOMD0000000546 Miao 2010). A whole drawing stays
// CellDesigner's, with or without an SBML layout beside it (BIOMD0000000849, BIOMD0000000899 Ota 2015), and so does a
// stale drawing with no SBML layout (refused with its reason, celldesigner.js cdWhy).
//   1. state.js cdDrawing: each file as BioModels wrote it, CellDesigner's or not
//   2. a stale drawing with its SBML layout taken out: CellDesigner's
//   3. the SBML reader draws BIOMD0000000596 from its layout (render.js sbml): its 15 species and 36 reactions
//   node tests/cd-stale-drawing.js <clone of the data repository>
var fs = require('fs'), path = require('path'), cp = require('child_process');
if (!process.argv[2]) { console.log('usage: node tests/cd-stale-drawing.js <clone of the data repository>'); process.exit(2); }
var data = process.argv[2], dir = path.join(data, 'test-maps', 'sbml');
var bad = 0, ok = function (what, v, more) { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + what + (more ? '  ' + more : '')); };
import(path.join(__dirname, '..', 'editor', 'src', 'state.js')).then(function (S) {
  var is = S.cdDrawing || function (t) { return /<sbml[\s>]/.test(t.slice(0, 3000)) && /<(?:\w+:)?modelDisplay\b/.test(t); };   // before: modelDisplay alone
  var want = { 'BIOMD0000000596-philipson2015': false, 'BIOMD0000000830-giantsosadams2013': false, 'BIOMD0000000546-miao2010': false,
    'BIOMD0000000849-potassium-cows': true, 'BIOMD0000000899-ota2015': true };
  Object.keys(want).forEach(function (k) {
    var t = fs.readFileSync(path.join(dir, 'biomodels-' + k + '.xml'), 'utf8');
    ok('1. ' + k + (want[k] ? ' CellDesigner' : ' SBML'), is(t) === want[k]);
  });
  var t = fs.readFileSync(path.join(dir, 'biomodels-BIOMD0000000596-philipson2015.xml'), 'utf8').replace(/<layout:listOfLayouts\b[\s\S]*?<\/layout:listOfLayouts>/, '');
  ok('2. its drawing with no SBML layout: CellDesigner', is(t) === true);
  var r = JSON.parse(cp.execFileSync('node', [path.join(__dirname, '..', 'renderers', 'render.js')],
    { input: JSON.stringify({ kind: 'sbml', src: path.join(dir, 'biomodels-BIOMD0000000596-philipson2015.xml') }) + '\n', maxBuffer: 1 << 26 }).toString().split('\n')[0]);
  var g = r.graphml || '';
  ok('3. the SBML reader draws it', !r.error && (g.match(/<node /g) || []).length > 15 && (g.match(/<edge /g) || []).length > 30, r.error || '');
  console.log(bad ? bad + ' WRONG' : 'all ok');
  process.exit(bad ? 1 : 0);
});
