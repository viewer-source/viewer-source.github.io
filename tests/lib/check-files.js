// The small check files the browser tests add (a NOT gate with one input, curve cases): read from the data clone's
// test-maps/check-files (--data=<clone> on the test's command line, else VIEWER_DATA, set by tests/run-browser-list.js),
// so the end-of-block run on GitHub has them; from the working repository's notes/check-files when no clone holds them.
//   var checks = require('./lib/check-files.js')();   path.join(checks, 'not-gate-one-input-v01.xml')
var fs = require('fs'), path = require('path');
module.exports = function () {
  var a = process.argv.filter(function (x) { return /^--data=/.test(x); })[0], d = a ? a.slice(7) : process.env.VIEWER_DATA;
  if (d && fs.existsSync(path.join(d, 'test-maps', 'check-files'))) return path.resolve(d, 'test-maps', 'check-files');
  return path.join(__dirname, '..', '..', '..', 'notes', 'check-files');
};
