// Builds editor/editor.js, the one file the viewer loads, from the modules in editor/src/ (entry src/main.js), unminified,
// with editor/editor.js.map (a stack trace on a site reads as src/ lines; the sources themselves are served beside it).
// Run after any change in editor/src/ or editor/worker/ (or the annotation engines the tables' worker carries):   node editor/build.js
// release/check.js builds it again and refuses a release whose editor.js or map differs from its sources.
const path = require('path'), fs = require('fs');
const OUT = path.join(__dirname, 'editor.js');
const WORKER = path.join(__dirname, '..', 'renderers', 'converter', 'sbgn_worker.js');   // beside sbgn_edit.js, which it loads
const AWORKER = path.join(__dirname, '..', 'renderers', 'annotation', 'worker.js');   // the name tables' worker (editor/worker/annotate.js)
const AHEAD = '// Built by editor/build.js from editor/worker/annotate.js and the annotation engines it imports; edit the sources, then run the build.';
const WHEAD = '// Built by editor/build.js from editor/worker/sbgn.js and @xmldom/xmldom, whose licence follows.\n';
const HEAD = '// Built by editor/build.js from editor/src/ (entry src/main.js); edit the sources, then run the build.\n';
function files(esbuild) {   // { js, map }
  const r = esbuild.buildSync({ entryPoints: [path.join(__dirname, 'src', 'main.js')], bundle: true, format: 'iife', write: false,
    absWorkingDir: path.join(__dirname, '..'), outfile: OUT, sourcemap: 'linked', sourcesContent: false, banner: { js: HEAD.trim() },
    legalComments: 'none', charset: 'ascii', logLevel: 'silent' });
  const get = ext => r.outputFiles.find(f => f.path.endsWith(ext)).text;
  // the read-ahead's worker (editor/worker/sbgn.js, written to renderers/converter/sbgn_worker.js) with the XML parser it carries, minified, its licence kept
  const w = esbuild.buildSync({ entryPoints: [path.join(__dirname, 'worker', 'sbgn.js')], bundle: true, format: 'iife', write: false,
    absWorkingDir: path.join(__dirname, '..'), minify: true, legalComments: 'inline', charset: 'ascii', logLevel: 'silent',
    banner: { js: WHEAD + '/*\n' + fs.readFileSync(require.resolve('@xmldom/xmldom/LICENSE', { paths: [path.join(__dirname, '..')] }), 'utf8').trim() + '\n*/' } });
  const a = esbuild.buildSync({ entryPoints: [path.join(__dirname, 'worker', 'annotate.js')], bundle: true, format: 'iife', write: false,
    absWorkingDir: path.join(__dirname, '..'), minify: true, legalComments: 'none', charset: 'ascii', logLevel: 'silent', banner: { js: AHEAD } });
  return { js: get('.js'), map: get('.js.map'), worker: w.outputFiles[0].text, aworker: a.outputFiles[0].text };
}
function bundle(esbuild) { return files(esbuild).js; }
module.exports = { bundle, files, OUT, WORKER, AWORKER };
if (require.main === module) {
  const f = files(require('esbuild'));
  fs.writeFileSync(OUT, f.js); fs.writeFileSync(OUT + '.map', f.map); fs.writeFileSync(WORKER, f.worker); fs.writeFileSync(AWORKER, f.aworker);
  console.log('editor/editor.js, its map, renderers/converter/sbgn_worker.js and renderers/annotation/worker.js written');
}
