// [old, new] pieces of _includes/atlas-app.html changed since rev, for the live page's text: each hunk without context
// lines, cut to its changed part with 80 characters before and 12 after (lines added alone: after the end of the lines
// before them, enough of them to be found once): a long line (the windows'
// markup) holds Liquid that the live page no longer has, so a whole line is never looked for.
//   require('./lib/page-hunks.js')(<viewer folder>, rev)
var cp = require('child_process');
module.exports = function (dir, rev) {
  var d = cp.execFileSync('git', ['diff', '-U0', rev || 'HEAD', '--', '_includes/atlas-app.html'], { cwd: dir, maxBuffer: 1 << 26 }).toString(), out = [];
  var was = null, old = function () { return was || (was = cp.execFileSync('git', ['show', (rev || 'HEAD') + ':./_includes/atlas-app.html'], { cwd: dir, maxBuffer: 1 << 26 }).toString().split('\n')); };
  d.split(/\n(?=@@ )/).slice(1).forEach(function (h) {
    var o = [], n = [];
    h.split('\n').slice(1).forEach(function (l) { if (l[0] === '-') o.push(l.slice(1)); else if (l[0] === '+') n.push(l.slice(1)); });
    var A = o.join('\n'), B = n.join('\n'), i = 0, j = 0;
    if (!A) {   // lines added alone: put after the end of the line before them (its last 80 characters, Liquid-free as a rule)
      var at = +((/^@@ -(\d+)/.exec(h) || [])[1]), L = old(), k = at, tail = '';
      while (k > 0 && k > at - 6 && (tail.length < 120 || !tail.trim())) { tail = L[k - 1] + (tail ? '\n' + tail : ''); k--; }   // enough lines before to be found once
      if (tail.trim()) { tail = tail.slice(-160); out.push([tail + '\n', tail + '\n' + B + '\n']); }
      return;
    }
    while (i < A.length && A[i] === B[i]) i++;
    while (j < A.length - i && A[A.length - 1 - j] === B[B.length - 1 - j]) j++;
    var a = Math.max(0, i - 80), e = Math.min(j, 12);   // little after: the release adds attributes (a sign button's class) the source has not
    out.push([A.slice(a, A.length - j + e), B.slice(a, B.length - j + e)]);
  });
  return out;
};
