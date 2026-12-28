// [old, new] pieces of _includes/atlas-app.html changed since rev, for the live page's text: each hunk without context
// lines, cut to its changed part with 80 characters before and 12 after: a long line (the windows'
// markup) holds Liquid that the live page no longer has, so a whole line is never looked for.
//   require('./lib/page-hunks.js')(<viewer folder>, rev)
var cp = require('child_process');
module.exports = function (dir, rev) {
  var d = cp.execFileSync('git', ['diff', '-U0', rev || 'HEAD', '--', '_includes/atlas-app.html'], { cwd: dir, maxBuffer: 1 << 26 }).toString(), out = [];
  d.split(/\n(?=@@ )/).slice(1).forEach(function (h) {
    var o = [], n = [];
    h.split('\n').slice(1).forEach(function (l) { if (l[0] === '-') o.push(l.slice(1)); else if (l[0] === '+') n.push(l.slice(1)); });
    var A = o.join('\n'), B = n.join('\n'), i = 0, j = 0;
    if (!A) return;   // a line added alone: no place to find (the page still works without it in a test)
    while (i < A.length && A[i] === B[i]) i++;
    while (j < A.length - i && A[A.length - 1 - j] === B[B.length - 1 - j]) j++;
    var a = Math.max(0, i - 80), e = Math.min(j, 12);   // little after: the release adds attributes (a sign button's class) the source has not
    out.push([A.slice(a, A.length - j + e), B.slice(a, B.length - j + e)]);
  });
  return out;
};
