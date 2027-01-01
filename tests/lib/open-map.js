// Opening a map in a browser test so the test knows what it is looking at: a site map by its address, checked against
// the map the list shows as chosen (an address of a map no longer listed opens another map, which would otherwise be
// tested under the wrong name), or a file from the test set added by Add map from file, as a person outside adds one.
// The format is read from the map shown (its extension in the list), never from the address.
var mapAddr = require('./map-id.js');
var path = require('path'), fs = require('fs'), os = require('os');
var FORMAT = { '.xml': 'CellDesigner', '.sbgn': 'SBGN-ML', '.graphml': 'GraphML' };
// the map the list shows as chosen: { id, name, ext, format, keys } (keys: every name its row goes by, data-key)
async function shown(page) {
  return page.evaluate(function () {
    var e = document.querySelector('#m2-list .m2-item.m2-on'); if (!e) return null;
    var fx = e.querySelector('.m2-fx'), nm = e.querySelector('.m2-name');
    return { id: e.getAttribute('data-id'), keys: (e.getAttribute('data-key') || '').split(/\s+/).filter(Boolean), name: nm ? nm.textContent : e.textContent, ext: fx ? '.' + fx.textContent.trim().replace(/^\./, '') : '' };   // the list shows the kind without its dot
  }).then(function (s) { if (s) s.format = FORMAT[s.ext] || null; return s; });
}
// a site map by its address (its file name, its ID or its key); throws when the list shows another map
async function byAddress(page, base, id) {
  var u = await mapAddr.url(base + '#' + id), to = u.slice(u.indexOf('#') + 1);
  await page.goto(u, { waitUntil: 'load' });
  await page.waitForSelector('#m2-list .m2-item.m2-on', { state: 'attached', timeout: 30000 });   // the list may be behind the Edit window
  var s = await shown(page);
  if (!s || (s.id !== id && s.id !== to && s.keys.indexOf(id) < 0)) throw new Error('asked for the map ' + id + ', the list shows ' + (s ? s.id + ' (' + s.name + s.ext + ')' : 'none') + ': not listed any more?');
  return s;
}
// a file added by Add map from file (no token: kept in this browser); throws when it is not added and shown
async function byFile(page, base, file) {
  if (!fs.existsSync(file)) throw new Error('no file ' + file + ' (the data repository cloned beside this one?)');
  var dir = fs.mkdtempSync(path.join(os.tmpdir(), 'open-map-')), copy = path.join(dir, path.basename(file));
  fs.copyFileSync(file, copy);
  if (page.url().split('#')[0] !== base.split('#')[0]) await page.goto(base, { waitUntil: 'load' });
  await page.waitForSelector('input[type=file][accept*=".sbgn"]', { state: 'attached', timeout: 30000 });
  await page.setInputFiles('input[type=file][accept*=".sbgn"]', copy);
  var stem = path.basename(file).replace(/\.[^.]+$/, ''), held = heldName(fs.readFileSync(file, 'utf8'));
  await page.waitForFunction(function (n) {
    var e = document.querySelector('#m2-list .m2-item.m2-on .m2-name'), t = e ? e.textContent : '';
    if (!/^mine-/.test((document.querySelector('#m2-list .m2-map.m2-on') || { dataset: {} }).dataset.stem || '')) return false;   // this browser's map: its record id is its stem
    return n.some(function (x) { return t === x || (t.indexOf(x + ' (') === 0 && /^ \(\d+\)$/.test(t.slice(x.length))); });   // freeTitle's (1), (2) where the name is taken
  }, held ? [held, stem] : [stem], { timeout: 60000 });
  return shown(page);
}
// the name a map file holds, which Add map from file lists it by before its file's name (the editor's own.js nameIn, its
// master: an SBGN-ML map's drawing extension name, else Newt's mapName unless Newt's default; a CellDesigner or SBML
// model's name); '' for none
function heldName(t) {
  function un(v) { return String(v).replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&'); }
  var m = /<(\w+:)?map\b[^>]*?(\/?)>/.exec(t);
  if (!m) { var md = /<model\b[^>]*?\sname="([^"]*)"/.exec(t); return md ? un(md[1]).trim() : ''; }
  var a = m.index + m[0].length, rest = t.slice(a), e = rest.search(/<(\w+:)?(glyph|arc|arcgroup|bbox)\b|<\/(\w+:)?map>/), seg = rest.slice(0, e < 0 ? rest.length : e);
  var d = /<(\w+:)?drawing\b[^>]*?\sname="([^"]*)"/.exec(seg), nw = /<(\w+:)?mapName>([^<]*)<\/(\w+:)?mapName>/.exec(seg);
  if (d && un(d[2]).trim()) return un(d[2]).trim();
  var n = nw ? un(nw[2]).trim() : '';
  return /^Pathway #sbgn-network-container/.test(n) ? '' : n;
}
// maps the tests use that live in the test set, not on the site, so deleting a map from the site's list never touches a
// test: a test asks for one by this name, and resolve() adds the file once per browser and gives the address it got
var TESTSET = {
  'testing-glycolysis-sbgn': 'test-maps/test-set/maps/testing-glycolysis-sbgn.sbgn',
  'asthmamap-mast-cell-celldesigner': 'test-maps/test-set/maps/asthmamap-mast-cell-celldesigner.xml',
  'asthmamap-mast-cell-graphml': 'test-maps/test-set/maps/asthmamap-mast-cell-graphml.graphml',
  'colour-glycogen-muscle-sbgn': 'test-maps/kept-for-tests/colour-glycogen-muscle-sbgn.sbgn',
  'colour-glycolysis-sbgn': 'test-maps/kept-for-tests/colour-glycolysis-sbgn.sbgn',
  'sites-aspirin-2023-celldesigner': 'test-maps/kept-for-tests/sites-aspirin-2023-celldesigner.xml',
  'sites-tag-2026-celldesigner': 'test-maps/kept-for-tests/sites-tag-2026-celldesigner.xml',
  'sv-shared-glycolysis-sbgn': 'test-maps/kept-for-tests/sv-shared-glycolysis-sbgn.sbgn',
  'recon2-v01': 'test-maps/kept-for-tests/recon2-v01.graphml',
  'aspirin-stacked-celldesigner': 'test-maps/kept-for-tests/aspirin-stacked-celldesigner.xml',
  'hidden-lines-on-back-copy-sbgn': 'test-maps/kept-for-tests/hidden-lines-on-back-copy-sbgn.sbgn',
  'circle-urea-cycle-sbgn': 'test-maps/kept-for-tests/circle-urea-cycle-sbgn.sbgn',
  'camkii-shuttle-pd': 'test-maps/kept-for-tests/camkii-shuttle-pd-sbgn.sbgn',
  'test-acly-celldesigner': 'test-maps/kept-for-tests/test-acly-celldesigner.xml',
  'egfr-pathway-af': 'test-maps/sbgn-ml/af/sbgn-website/downloads/examples/epidermal_growth_factor_receptor_pathway.sbgn',
  'neuronal-muscle-signalling-sbgn': 'test-maps/sets/quick/neuronal_muscle_signaling.sbgn',
  'mapk-cascade-newt': 'test-maps/sbgn-ml/pd/newt-unstable/mapk_cascade.sbgn',
  'polyq-proteins-interference': 'test-maps/sbgn-ml/pd/newt-unstable/polyq_proteins_interference.nwt',
  'sbml-ota2015': 'test-maps/sbml/biomodels-BIOMD0000000899-ota2015.xml',
  'sbml-lipniacki2004': 'test-maps/sbml/biomodels-BIOMD0000000786-lipniacki2004.xml',
  'sbml-corral2021': 'test-maps/sbml/biomodels-MODEL2101150001-corral2021.xml',
  'sbml-glycolysis-cardiac': 'test-maps/sbml/minerva-glycolysis-cardiac.sbml',
  'autophagy-quick': 'test-maps/sets/quick/Autophagy.xml',
  'pd2af-n024-glycolysis-alt-af': 'test-maps/sbgn-ml/af/pd2af-engine/static/generated/N024-glycolysis_alt.af.sbgn',
  'external-newt-unstable-atm-mediated-phosphorylation-of-repair-proteins-nwt': 'test-maps/sbgn-ml/pd/newt-unstable/atm_mediated_phosphorylation_of_repair_proteins.nwt',
  'external-sbgn-website-downloads-examples-insulin-like-growth-factor-signaling-withsubmap-mapk-cascade-sbgn': 'test-maps/sbgn-ml/pd/sbgn-website/downloads/examples/insulin-like_growth_factor_signaling_withSubmap_mapk_cascade.sbgn'
};
function dataDir() {   // --data=<clone of the site's data repository> on the test's command line, else VIEWER_DATA (set by tests/run-browser-list.js)
  var a = process.argv.filter(function (x) { return /^--data=/.test(x); })[0] || (process.env.VIEWER_DATA ? '--data=' + process.env.VIEWER_DATA : '');
  var root = path.join(__dirname, '..', '..', '..'), beside = path.join(root, '..', path.basename(path.resolve(root)) + '-data');   // else the data clone beside this repository, named after it
  if (!a && fs.existsSync(beside)) return beside;
  if (!a) throw new Error('give --data=<clone of the site\'s data repository> (its test set)');
  return a.slice(7);
}
var added = new WeakMap();   // browser context -> { name: address }
// the address to use for a map: a site map's own, or for a test-set name the address of its copy in this browser
async function resolve(page, base, ref) {
  if (!TESTSET[ref]) return ref;
  var ctx = page.context(), got = added.get(ctx) || {};
  if (got[ref]) {
    var gone = await page.evaluate(function (id) {   // a list in sight without it (the browser's storage cleared): added again
      return !!document.querySelector('#m2-list .m2-map') && !document.querySelector('#m2-list .m2-map[data-key~="' + id + '"]'); }, got[ref]).catch(function () { return false; });
    if (!gone) return got[ref];
  }
  var s = await byFile(page, base, require('./forge.js')(dataDir(), TESTSET[ref]));   // a file the editor's test files keep, read there with --forge=
  got[ref] = s.id; added.set(ctx, got);
  return s.id;
}
// an address for page.goto: a test-set name in its hash turned into the address of its copy in this browser (added by
// Add map from file when it is not there), any other address through map-id.js
async function url(page, u) {
  var k = String(u).indexOf('#'), ref = k < 0 ? '' : u.slice(k + 1);
  if (!TESTSET[ref]) return mapAddr.url(u);
  return u.slice(0, k) + '#' + await resolve(page, u.slice(0, k), ref);
}
// open a map by a site address or a test-set name; throws when the list shows another map
async function open(page, base, ref) { return byAddress(page, base, await resolve(page, base, ref)); }
module.exports = { url: url, shown: shown, byAddress: byAddress, byFile: byFile, heldName: heldName, resolve: resolve, open: open, dataDir: dataDir, TESTSET: TESTSET, FORMAT: FORMAT };
