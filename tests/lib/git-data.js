// The Git data calls of a commit of several files (own.js tabWrite, toSiteMany: the ref, its commit, blobs, a tree on the
// commit's, a commit, the ref moved), for a test that plays GitHub with D = { files: { path: text }, commits: [sha],
// at: { sha: files } }. Gives [status, answer], or null for a call of another kind. D.refuse (a number): so many moves
// of the ref refused first (422, the branch moved meanwhile); D.trees: the paths written, a list per commit.
//   var git = require('./lib/git-data.js')(D); ... var g = git(rest, meth, r.postData()); if (g) return json(g[0], g[1]);
var crypto = require('crypto');
var sha1 = function (t) { return crypto.createHash('sha1').update(t).digest('hex'); };
module.exports = function (D) {
  var blobs = {}, trees = {}, commits = {}, n = 0;
  D.trees = D.trees || [];
  return function (rest, meth, body) {
    var b = function () { return JSON.parse(body || '{}'); }, c = rest.match(/^\/git\/commits\/([0-9a-f]+)$/);
    if (c && meth === 'GET') return [200, { sha: c[1], tree: { sha: 'tree-' + c[1] } }];
    if (rest === '/git/blobs' && meth === 'POST') { var x = b(), t = x.encoding === 'base64' ? Buffer.from(x.content, 'base64').toString('utf8') : x.content, bs = sha1('blob' + t); blobs[bs] = t; return [201, { sha: bs }]; }
    if (rest === '/git/trees' && meth === 'POST') {
      var tb = b(), base = Object.assign({}, trees[tb.base_tree] ? trees[tb.base_tree].files : D.at[String(tb.base_tree).replace(/^tree-/, '')] || D.files);
      tb.tree.forEach(function (f) { if (f.sha === null) delete base[f.path]; else base[f.path] = f.content != null ? f.content : blobs[f.sha]; });
      var ts = 'tree-' + sha1('tree' + (++n)); trees[ts] = { files: base, paths: tb.tree.map(function (f) { return f.path; }) }; return [201, { sha: ts }];
    }
    if (rest === '/git/commits' && meth === 'POST') { var cb = b(), cs = sha1('commit' + (++n)); commits[cs] = { tree: trees[cb.tree], message: cb.message, parent: cb.parents[0] }; return [201, { sha: cs }]; }
    if (rest === '/git/refs/heads/main' && meth === 'PATCH') {
      var s = b().sha, k = commits[s];
      if (D.refuse > 0 || k.parent !== D.commits[D.commits.length - 1]) { if (D.refuse > 0) D.refuse--; return [422, { message: 'Update is not a fast forward' }]; }
      D.files = Object.assign({}, k.tree.files); D.commits.push(s); D.at[s] = Object.assign({}, D.files); D.trees.push({ message: k.message, paths: k.tree.paths });
      return [200, { object: { sha: s } }];
    }
    return null;
  };
};
