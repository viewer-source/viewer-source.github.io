// Images on state variables and units of information of SBGN-ML maps (notes/unit-images-plan.md), in Node: kept as a
// glyph's image is, an SBML Render style naming the icon's own id (sbgn_edit setImage), read as '<glyph>#s<j>' or
// '<glyph>#u<j>' (imagesOf) and drawn by yrender stretched over the icon's box in place of its outline. Checks:
//   1. APP breakdown with images (maps/sample-lloret-app-breakdown-images.sbgn): six images read, one per unit, at its
//      activity's key; drawn as six images, no fragment part left; the file written unchanged; each
//      picture made from its own unit.
//   2. A Process Description map (colour-glycolysis-sbgn): an image on every state variable and unit, each drawn at its
//      place; a unit's text still drawn over its image.
//   3. Two units on one protein, an image on each: the first deleted, the second keeps its image, the deleted one's
//      style gone.
//   4. A unit's image taken off by setImage(null): no images render information left, the file as it came.
//   5. The packs (minerva.js packPlan): every unit's image named, at its unit's box.
//   6. The build (render.js): the copy drawn with its six SVGs from maps/glyphs/.
//   node tests/sbgn-unit-images.js
var fs = require('fs'), path = require('path'), cp = require('child_process'), es = require('esbuild');
var here = path.join(__dirname, '..'), se = require(path.join(here, 'renderers/converter/sbgn_edit.js'));
var RB = require('./lib/readback.js'), yr = require(path.join(here, 'renderers/yrender/yrender.js'));
var DP = require('@xmldom/xmldom').DOMParser, opt = { DOMParser: DP, file: true };
var bad = 0, n = 0;
function ok(c, what) { n++; if (!c) { bad++; console.log('FAIL ' + what); } }
function draw(g, L) { var by = {}; L.forEach(function (q) { by[q.id] = 'data:image/png;base64,AA' + q.id; }); return yr.render(g, { DOMParser: DP, sbgn: true, groups: true, images: function (id) { return by[id] || null; } }).svg; }
function drawnKeys(svg) { return (svg.match(/<image data-u="[^"]+"/g) || []).map(function (x) { return x.slice(15, -1); }).sort(); }

// 1. the APP breakdown copy
var app = fs.readFileSync(path.join(here, 'maps/sample-lloret-app-breakdown-images.sbgn'), 'utf8'), ga = RB.graphml(app), La = se.imagesOf(app, opt);
ok(La.length === 6 && La.every(function (q) { return /^\w+#u0$/.test(q.id) && q.unit && q.of && /^glyphs\/app-fragment-[\w]+\.png$/.test(q.href); }), 'APP: six unit images read at their activities\' keys (' + JSON.stringify(La.map(function (q) { return q.id; })) + ')');
var sa = draw(ga, La);
ok(drawnKeys(sa).join(' ') === La.map(function (q) { return q.id; }).sort().join(' '), 'APP: the six drawn as images');
ok(!/stroke-dasharray/.test(sa), 'APP: no fragment part drawn');
ok(se.write(app, ga, opt) === app, 'APP: written unchanged, the file stable');

['sample-lloret-app-breakdown-images', 'proposal-images-app-breakdown'].forEach(function (name) {
  var text = fs.readFileSync(path.join(here, 'maps', name + '.sbgn'), 'utf8'), L = se.imagesOf(text, opt), widths = {};
  var own = L.filter(function (q) {   // each picture file drawn from its own unit, at its size: its viewBox is that unit's box, so nothing is stretched
    var svg = fs.readFileSync(path.join(here, 'maps', q.href.replace(/\.png$/, '.svg')), 'utf8'), v = /viewBox="([^"]+)"/.exec(svg)[1].split(' ').map(Number);
    var b = new RegExp('<glyph id="' + q.unit + '"[\\s\\S]*?<bbox x="([^"]+)" y="([^"]+)" w="([^"]+)" h="([^"]+)"').exec(text);
    (svg.match(/stroke-width="[^"]+"/g) || []).forEach(function (w) { widths[Number(w.slice(14, -1)).toFixed(2)] = 1; });
    return b && v.every(function (x, i) { return Math.abs(x - b[i + 1]) < 0.01; });
  });
  ok(own.length === 6, name + ': each picture made from its own unit, at its size (' + own.map(function (q) { return q.unit; }) + ')');
  // the plain units' border as wide as the pictures'
  var looks = (RB.graphml(text).match(/>#[0-9A-Fa-f]{6,8} #[0-9A-Fa-f]{6,8} [\d.-]+</g) || []);
  looks.forEach(function (l) { var w = Number(l.slice(1, -1).split(' ')[2]); widths[isFinite(w) ? w.toFixed(2) : 'the activity\'s'] = 1; });
  ok(looks.length >= 11 && Object.keys(widths).join() === '1.17', name + ': plain units and pictures with one border width (' + looks.length + ' looks; ' + Object.keys(widths) + ')');
});

// 2. a Process Description map: every state variable and unit
var pd = fs.readFileSync(path.join(here, 'maps/colour-glycolysis-sbgn.sbgn'), 'utf8'), ids = [], re = /<glyph class="(?:state variable|unit of information)" id="([^"]+)"/g, m;
while ((m = re.exec(pd))) ids.push(m[1]);
var pd2 = se.setImage(pd, ids, 'glyphs/x.png', opt), Lp = se.imagesOf(pd2, opt), sp = draw(RB.graphml(pd2), Lp);
ok(ids.length > 3 && Lp.length === ids.length, 'PD: every state variable and unit read (' + Lp.length + ' of ' + ids.length + ')');
ok(drawnKeys(sp).join(' ') === Lp.map(function (q) { return q.id; }).sort().join(' '), 'PD: each drawn at its place');
var u1 = /data-n="n1__n0"[\s\S]*?<image data-u="n1__n0#u0"[^>]*\/>(<text[^>]*>[^<]*<\/text>)/.exec(sp);
ok(!!u1 && /N:2/.test(u1[1]), 'PD: the unit\'s text drawn over its image');
Lp.forEach(function (q) { ok(se.iconId(pd2, q.of, /#u/.test(q.id) ? 'UnitOfInformation' : 'StateVariable', +q.id.split('#')[1].slice(1), opt) === q.unit, 'PD: iconId gives ' + q.unit + ' for ' + q.id); });

// 3. two units, the first deleted
var g0 = RB.graphml(pd), g1 = se.unit(g0, 'n1__n0', 'second', opt), s1 = se.write(pd, g1, opt);
var a0 = se.iconId(s1, 'n1__n0', 'UnitOfInformation', 0, opt), a1 = se.iconId(s1, 'n1__n0', 'UnitOfInformation', 1, opt);
var s2 = se.setImage(se.setImage(s1, [a0], 'glyphs/a.png', opt), [a1], 'glyphs/b.png', opt), G2 = se.graphml(s2, g1, opt);
var s3 = se.write(s2, se.unitDelete(G2, 'n1__n0', 0, { DOMParser: DP, file: true, sbgn: s2 }), opt), L3 = se.imagesOf(s3, opt);
ok(L3.length === 1 && L3[0].id === 'n1__n0#u0' && L3[0].unit === a1 && L3[0].href === 'glyphs/b.png', 'delete: the second unit keeps its image (' + JSON.stringify(L3) + ')');
ok(s3.indexOf('glyphs/a.png') < 0 && s3.indexOf('"' + a0 + '"') < 0, 'delete: the deleted one\'s image style gone');

// 4. taken off
ok(se.setImage(se.setImage(pd, [ids[0]], 'glyphs/x.png', opt), [ids[0]], null, opt) === pd, 'remove: the file as it came');

// 5. the packs
var src = es.buildSync({ entryPoints: [path.join(here, 'editor', 'src', 'minerva.js')], bundle: true, format: 'cjs', write: false }).outputFiles[0].text;
var mod = { exports: {} }; new Function('module', 'exports', src)(mod, mod.exports); var M = mod.exports;
var plan = M.packPlan([{ path: 'app.xml', text: app, title: 'APP breakdown' }]);
ok(plan.length === 6 && plan.every(function (p) { return /^glyphs\/app-fragment-/.test(p.name) && p.box && Math.abs(p.box[0] / p.box[1] - 43 / 15) < 0.01; }), 'packs: six images named at their units\' boxes (' + JSON.stringify(plan.map(function (p) { return [p.name, p.box]; })) + ')');

// 6. the build
var tmpG = path.join(require('os').tmpdir(), 'unit-images-' + process.pid + '.graphml'); fs.writeFileSync(tmpG, ga);
var job = JSON.stringify({ kind: 'yed', src: tmpG, sbgn: true, groups: true, images: path.join(here, 'maps/sample-lloret-app-breakdown-images.sbgn') });
var rr = cp.spawnSync('node', [path.join(here, 'renderers/render.js')], { input: job + '\n', encoding: 'utf8' }), bo = rr.stdout || '';
ok((bo.match(/data-u=\\?"[^"\\]+\\?"/g) || []).length === 6 && (bo.match(/data:image\/svg\+xml;base64/g) || []).length === 6, 'build: the six SVGs drawn (' + (rr.stderr || '').trim().slice(0, 300) + ')');
fs.unlinkSync(tmpG);

console.log((bad ? 'FAILED ' + bad + ' of ' : 'ok ') + n + ' checks');
process.exit(bad ? 1 : 0);
