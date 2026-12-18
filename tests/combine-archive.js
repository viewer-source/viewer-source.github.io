// A project packed as a COMBINE archive and as a MINERVA zip (editor/src/minerva.js; notes/sbgn-images-plan.md, piece
// 2), in Node: the upload check's archive (an SBGN-ML map naming three images by its render styles) read by its
// manifest, packed again, read back as the same project, the archive read by libcombine; an SBGN-ML MINERVA zip with no
// manifest read; an image found in another folder kept as glyphs/<name>; a mix of formats and an archive with no map
// refused; a glyph's box under its label's.
//   node tests/combine-archive.js <clone of the data repository>
var fs = require('fs'), path = require('path'), es = require('esbuild'), os = require('os'), cp = require('child_process'), zlib = require('zlib');
var src = es.buildSync({ entryPoints: [path.join(__dirname, '..', 'editor', 'src', 'minerva.js')], bundle: true, format: 'cjs', write: false }).outputFiles[0].text;
var mod = { exports: {} }; new Function('module', 'exports', src)(mod, mod.exports); var M = mod.exports;
var data = process.argv[2], dir = path.join(data, 'test-maps', 'minerva', 'images-archive-2026-12-18'), bad = 0, tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'omex-'));
var ok = function (what, v, more) { if (!v) bad++; console.log((v ? 'ok    ' : 'WRONG ') + what + (more && !v ? '  ' + more : '')); };
var ab = function (b) { return b.buffer.slice(b.byteOffset, b.byteOffset + b.length); };
var dec = new TextDecoder();
async function read(buf) { return M.minervaProject(await M.unzip(ab(buf))); }
async function pack(p) {
  var maps = p.maps.map(function (m) { return { path: m.path.split('/').length > 1 ? 'submaps/' + m.path.split('/').pop() : m.path, text: m.text, title: m.path }; });
  var plan = M.packPlan(maps), pics = {};
  plan.forEach(function (n) { if (p.glyphs[n.name]) pics[n.name] = p.glyphs[n.name]; });
  var e = M.packEntries(maps.map(function (m) { return { path: m.path, text: m.text }; }), pics, p.kept, []);
  return { bytes: Buffer.from(await M.zip(e.entries)), e: e, plan: plan };
}
function zipOf(entries) {   // a small zip: [name, text or bytes]
  var parts = [], cd = [], off = 0;
  entries.forEach(function (e) {
    var name = Buffer.from(e[0]), d = Buffer.isBuffer(e[1]) ? e[1] : Buffer.from(e[1]), crc = zlib.crc32(d) >>> 0, h = Buffer.alloc(30), c = Buffer.alloc(46);
    h.writeUInt32LE(0x04034b50, 0); h.writeUInt16LE(20, 4); h.writeUInt32LE(crc, 14); h.writeUInt32LE(d.length, 18); h.writeUInt32LE(d.length, 22); h.writeUInt16LE(name.length, 26);
    c.writeUInt32LE(0x02014b50, 0); c.writeUInt16LE(20, 4); c.writeUInt16LE(20, 6); c.writeUInt32LE(crc, 16); c.writeUInt32LE(d.length, 20); c.writeUInt32LE(d.length, 24); c.writeUInt16LE(name.length, 28); c.writeUInt32LE(off, 42);
    parts.push(h, name, d); cd.push(c, name); off += 30 + name.length + d.length;
  });
  var cdb = Buffer.concat(cd), end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(entries.length, 8); end.writeUInt16LE(entries.length, 10); end.writeUInt32LE(cdb.length, 12); end.writeUInt32LE(off, 16);
  return Buffer.concat(parts.concat([cdb, end]));
}
(async function () {
  // 1. the upload check's archive D, read by its manifest
  var D = fs.readFileSync(path.join(dir, 'D-combine-render.zip')), p = await read(D);
  ok('1. D read as a COMBINE archive: one SBGN-ML map, the master', p.omex && p.maps.length === 1 && p.maps[0].path === 'glycolysis-images.xml' && M.formatName(p.maps[0].text) === 'SBGN-ML', p.maps.map(function (m) { return m.path; }).join(', '));
  ok('1. its three images kept, config.json kept, the manifest not kept', Object.keys(p.glyphs).sort().join('|') === 'glyphs/config-gpi.png|glyphs/config-oval.png|glyphs/notes-pfk1.png' && Object.keys(p.kept).join('|') === 'config.json', Object.keys(p.glyphs).concat(Object.keys(p.kept)).join(', '));
  // 2. packed again: the same files, the manifest and .minervaignore written
  var r = await pack(p), out = path.join(tmp, 'D-again.omex');
  fs.writeFileSync(out, r.bytes);
  var es2 = await M.unzip(ab(r.bytes)), names = cp.spawnSync('python3', ['-I', '-c', 'import sys,zipfile;print("|".join(zipfile.ZipFile(sys.argv[1]).namelist()))', out], { encoding: 'utf8' }).stdout.trim().split('|');   // the zip's own list: unzip leaves hidden files out
  ok('2. packed: map, images, config.json, manifest.xml, .minervaignore', names.join('|') === 'glycolysis-images.xml|glyphs/config-gpi.png|glyphs/config-oval.png|glyphs/notes-pfk1.png|config.json|manifest.xml|.minervaignore', names.join(', '));
  var ig = r.e.entries.filter(function (e) { return e.name === '.minervaignore'; })[0];
  ok('2. .minervaignore names manifest.xml', ig && ig.data === 'manifest.xml\n');
  var man = M.manifestOf(dec.decode(es2.filter(function (e) { return e.name === 'manifest.xml'; })[0].data));
  var fmt = function (l) { return (man.filter(function (c) { return c.location === l; })[0] || {}).format || ''; };
  ok('2. the manifest: the map as SBGN-ML and master, images as PNG, config.json as JSON', /combine\.specifications\/sbgn$/.test(fmt('glycolysis-images.xml')) && man.filter(function (c) { return c.master; }).map(function (c) { return c.location; }).join() === 'glycolysis-images.xml' && /image\/png$/.test(fmt('glyphs/config-gpi.png')) && /application\/json$/.test(fmt('config.json')), JSON.stringify(man));
  ok('2. the map and images byte for byte as they came', dec.decode(es2[0].data) === p.maps[0].text && ['glyphs/config-gpi.png', 'glyphs/config-oval.png', 'glyphs/notes-pfk1.png'].every(function (g) { return Buffer.compare(Buffer.from(es2.filter(function (e) { return e.name === g; })[0].data), Buffer.from(p.glyphs[g])) === 0; }));
  ok('2. the plan: three images, each with its glyph\'s box', r.plan.length === 3 && r.plan.filter(function (n) { return n.box; }).length === 3 && !r.plan.other.length, JSON.stringify(r.plan));
  var back = await read(r.bytes);
  ok('2. read back: the same project', back.omex && back.maps[0].text === p.maps[0].text && Object.keys(back.glyphs).length === 3 && Object.keys(back.kept).join() === 'config.json');
  var py = cp.spawnSync('python3', ['-I', path.join(__dirname, 'combine-check.py'), out], { encoding: 'utf8' });
  ok('2. read by libcombine: every entry found, the master', py.status === 0 && /\nOK\n?$/.test(py.stdout), py.stdout + py.stderr);
  // 3. A, a MINERVA zip with no manifest and an SBGN-ML map at its root (refused before piece 2)
  var a = await read(fs.readFileSync(path.join(dir, 'A-minerva.zip')));
  ok('3. A read as a MINERVA project: the SBGN-ML map, its three images (two by config.json, one by a Glyph line)', !a.omex && a.maps.length === 1 && Object.keys(a.glyphs).length === 3, Object.keys(a.glyphs).join(', '));
  // 4. a CellDesigner map packed: its manifest names it as SBML
  var cdText = '<?xml version="1.0"?><sbml xmlns="http://www.sbml.org/sbml/level2/version4" xmlns:celldesigner="http://www.sbml.org/2001/ns/celldesigner"><model><annotation><celldesigner:extension><celldesigner:modelDisplay sizeX="100" sizeY="100"/></celldesigner:extension></annotation></model></sbml>';
  var e4 = M.packEntries([{ path: 'one.xml', text: cdText }], {}, {}, []), m4 = M.manifestOf(dec.decode(Buffer.from(e4.entries.filter(function (e) { return e.name === 'manifest.xml'; })[0].data)));
  ok('4. a CellDesigner map in the manifest as SBML, master', m4.some(function (c) { return c.location === 'one.xml' && /combine\.specifications\/sbml$/.test(c.format) && c.master; }), JSON.stringify(m4));
  // 5. two formats in one pack refused
  var mix = null; try { M.packPlan([{ path: 'a.xml', text: cdText, title: 'A' }, { path: 'submaps/b.xml', text: p.maps[0].text, title: 'B' }]); } catch (e) { mix = e.message; }
  ok('5. CellDesigner and SBGN-ML in one pack refused, saying why', /one format/.test(mix || ''), mix);
  // 6. an archive whose map sits in a folder and names its image there by ../: kept as glyphs/<name>, the href written so
  var sb = p.maps[0].text.replace('href="glyphs/config-gpi.png"', 'href="../pictures/gpi.png"').replace(/Glyph:[ \t]*glyphs\/notes-pfk1\.png/g, '');   // no Glyph line: a missing one refuses the archive
  var z6 = zipOf([['manifest.xml', '<omexManifest xmlns="http://identifiers.org/combine.specifications/omex-manifest"><content location="." format="http://identifiers.org/combine.specifications/omex"/><content location="./model/map.sbgn" format="http://identifiers.org/combine.specifications/sbgn" master="true"/><content location="./pictures/gpi.png" format="http://purl.org/NET/mediatypes/image/png"/><content location="./metadata.rdf" format="http://identifiers.org/combine.specifications/omex-metadata"/></omexManifest>'],
    ['model/map.sbgn', sb], ['pictures/gpi.png', Buffer.from(p.glyphs['glyphs/config-gpi.png'])], ['metadata.rdf', '<rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#"/>']]);
  var p6 = await read(z6);
  ok('6. a map in model/ with ending .sbgn read by its content', p6.maps.length === 1 && p6.maps[0].path === 'model/map.sbgn');
  ok('6. its image from pictures/ kept as glyphs/gpi.png, the href written so', !!p6.glyphs['glyphs/gpi.png'] && /href="glyphs\/gpi\.png"/.test(p6.maps[0].text) && !/pictures\/gpi/.test(p6.maps[0].text) && !p6.kept['pictures/gpi.png'], Object.keys(p6.glyphs).concat(Object.keys(p6.kept)).join(', '));
  ok('6. two images not in the archive left as the map names them, not refused', /href="glyphs\/config-oval\.png"/.test(p6.maps[0].text) && /href="glyphs\/notes-pfk1\.png"/.test(p6.maps[0].text));
  ok('6. metadata.rdf kept and packed as omex-metadata', !!p6.kept['metadata.rdf'] && /omex-metadata$/.test(M.manifestOf(dec.decode(Buffer.from((await pack(p6)).e.entries.filter(function (e) { return e.name === 'manifest.xml'; })[0].data))).filter(function (c) { return c.location === 'metadata.rdf'; })[0].format));
  // 7. an archive with no map this editor reads
  var no = null; try { await read(zipOf([['manifest.xml', '<omexManifest><content location="./sim.sedml" format="http://identifiers.org/combine.specifications/sed-ml"/></omexManifest>'], ['sim.sedml', '<sedML/>']])); } catch (e) { no = e.message; }
  ok('7. an archive with no map refused, saying why', /no map in it/.test(no || ''), no);
  // 8. an image not in glyphs/ is left and said by the plan
  var p8 = M.packPlan([{ path: 'x.xml', text: p.maps[0].text.replace('href="glyphs/config-gpi.png"', 'href="pictures/gpi.png"'), title: 'X' }]);
  ok('8. an image in another folder left as it is, said', p8.other.join() === 'pictures/gpi.png' && p8.length === 2, JSON.stringify(p8.other));
  // 9. an SVG image named as SVG: planned as its PNG, the zip's copy of the map naming the PNG
  var m9 = { path: 'x.xml', text: p.maps[0].text.replace('href="glyphs/config-gpi.png"', 'href="glyphs/gpi.svg"'), title: 'X' }, p9 = M.packPlan([m9]);
  ok('9. an SVG href: planned as glyphs/gpi.png with its box, the copy naming the PNG', p9.some(function (n) { return n.name === 'glyphs/gpi.png' && n.box; }) && /href="glyphs\/gpi\.png"/.test(m9.text) && !/gpi\.svg/.test(m9.text), JSON.stringify(p9));
  // 10. images named only in a kept config.json go back with it
  ok('10. config.json\'s images among those packed with the kept files', M.keptGlyphs(p.kept).sort().join('|') === 'glyphs/config-gpi.png|glyphs/config-oval.png', M.keptGlyphs(p.kept).join(', '));
  // 11. a self-closing style before an image style: the image's box is its own glyph's
  var m11 = p.maps[0].text.replace('<style id="s-sa_n9"', '<style id="empty" idList="ca_t_oval"/><style id="s-sa_n9"'), p11 = M.packPlan([{ path: 'x.xml', text: m11, title: 'X' }]), p0 = M.packPlan([{ path: 'x.xml', text: p.maps[0].text, title: 'X' }]);
  ok('11. a self-closing style does not take the next style\'s image', JSON.stringify(p11.map(function (n) { return n.box; })) === JSON.stringify(p0.map(function (n) { return n.box; })));
  // 12. an archive holding an SVG beside the PNG its map names (the master, as the editor's archive writes it): both kept
  var z12 = zipOf([['manifest.xml', '<omexManifest><content location="./m.xml" format="http://identifiers.org/combine.specifications/sbgn" master="true"/><content location="./glyphs/config-gpi.png" format="x"/><content location="./glyphs/config-gpi.svg" format="x"/></omexManifest>'],
    ['m.xml', p.maps[0].text.replace(/Glyph:[ \t]*glyphs\/notes-pfk1\.png/g, '')], ['glyphs/config-gpi.png', Buffer.from(p.glyphs['glyphs/config-gpi.png'])], ['glyphs/config-gpi.svg', '<svg xmlns="http://www.w3.org/2000/svg"/>']]);
  var p12 = await read(z12);
  ok('12. an SVG beside its PNG kept with it, not counted unused', !!p12.glyphs['glyphs/config-gpi.svg'] && !!p12.glyphs['glyphs/config-gpi.png'] && p12.unused === 0, Object.keys(p12.glyphs).join(', ') + ' unused ' + p12.unused);
  var e12 = M.packEntries([{ path: 'm.xml', text: p12.maps[0].text }], { 'glyphs/config-gpi.png': p12.glyphs['glyphs/config-gpi.png'], 'glyphs/config-gpi.svg': p12.glyphs['glyphs/config-gpi.svg'] }, {}, []);
  ok('12. packed: the SVG in the manifest as image/svg+xml', /<content location="\.\/glyphs\/config-gpi\.svg" format="http:\/\/purl\.org\/NET\/mediatypes\/image\/svg\+xml"/.test(e12.entries.filter(function (e) { return e.name === 'manifest.xml'; })[0].data));
  console.log(bad ? bad + ' WRONG' : 'all ok');
  process.exit(bad ? 1 : 0);
})().catch(function (e) { console.log('WRONG ' + (e && e.stack || e)); process.exit(1); });
