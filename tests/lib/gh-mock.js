// GitHub played by a test (tests/gh-to-folder.js, tests/routes.js): the data repository's files are the site's published
// ones (/downloads/), its pages made from the site's list; writes kept in S.files, their paths in S.puts. The site's
// list cut to keep (ids), a map's build given by S.built[id]. S.refuse, S.refusePut: a path read or written refused. S.listing:
// the paths the folder maps/ lists (the owner's own maps, read from it), else not found as before;
// S.lists: { folder: [paths] } for any other folder (maps/colours). A version by its sha (git/blobs/<sha>) from S.seen.
//   var S = await require('./lib/gh-mock.js')(target, ctx, base, keep)   (target: a page or a context)
var crypto = require('crypto');
var gitSha = function (t) { var b = Buffer.from(t, 'utf8'); return crypto.createHash('sha1').update(Buffer.concat([Buffer.from('blob ' + b.length + '\0'), b])).digest('hex'); };
module.exports = async function (target, ctx, base, keep) {
  var G = { head: 'c0', trees: {}, blobs: {}, n: 0 };
  var S = { files: {}, puts: [], refuse: null, refusePut: null, site: null, built: {}, listing: null, gitSha: gitSha, seen: {} };   // seen: every text read or written, by its sha (GET git/blobs)
  await target.route('**/index.json*', async function (route) {
    var res = await route.fetch(), list = JSON.parse(await res.text());
    list = list.filter(function (m) { return !keep || keep.indexOf(m.id) >= 0; }).map(function (m) { return S.built[m.id] ? Object.assign({}, m, { src: S.built[m.id], v: 'b' + S.built[m.id].slice(0, 6) }) : m; });
    S.site = list;
    route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(list) });
  });
  var fileOf = async function (p) {   // the data repository's file: the site's published one
    if (S.files[p] !== undefined) return S.files[p];
    var m = /^maps\/([^/]+)$/.exec(p);
    if (!m) return (S.files[p] = null);
    var pg = /^(.+)\.md$/.exec(m[1]), sm = pg && (S.site || []).filter(function (x) { return x.id === pg[1]; })[0];
    if (pg) return (S.files[p] = sm ? '---\ntitle: "' + sm.title + '"\ntopic: "' + sm.topic + '"\ngroup: "' + sm.group + '"\n---\n' : null);
    var r = await ctx.request.get(new URL('/downloads/' + m[1], base).href);
    S.files[p] = r.ok() ? await r.text() : null;
    if (S.files[p] != null) S.seen[gitSha(S.files[p])] = S.files[p];
    return S.files[p];
  };
  await target.route('https://api.github.com/**', async function (route) {
    var r = route.request(), u = new URL(r.url()), m = u.pathname.match(/^\/repos\/[^/]+\/[^/]+(\/.*)?$/), rest = m ? m[1] || '' : '', meth = r.method();
    var json = function (s, o) { return route.fulfill({ status: s, contentType: 'application/json', body: JSON.stringify(o) }); };
    if (!m) return json(404, {});
    if (/dispatches$/.test(rest)) return route.fulfill({ status: 204, body: '' });
    if (rest === '') return json(200, { permissions: { push: true } });
    if (rest === '/git/ref/heads/main') return json(200, { object: { sha: G.head } });   // a commit of several files (own.js toSiteMany: a new map)
    if (/^\/git\/commits\//.test(rest) && meth === 'GET') return json(200, { sha: G.head, tree: { sha: 't-' + G.head } });
    if (/^\/git\/blobs\/[0-9a-f]+$/.test(rest) && meth === 'GET') {   // a version by its sha (own.js blobText)
      var bt = S.seen[rest.slice(11)];
      if (bt == null) Object.keys(S.files).forEach(function (k) { if (S.files[k] != null && gitSha(S.files[k]) === rest.slice(11)) bt = S.files[k]; });
      return bt == null ? json(404, { message: 'Not Found' }) : json(200, { sha: rest.slice(11), content: Buffer.from(bt).toString('base64'), encoding: 'base64' });
    }
    if (rest === '/git/blobs' && meth === 'POST') { var bs = 'b' + (++G.n); G.blobs[bs] = Buffer.from(JSON.parse(r.postData()).content, 'base64').toString('utf8'); return json(201, { sha: bs }); }
    if (rest === '/git/trees' && meth === 'POST') { var ts = 'tree' + (++G.n); G.trees[ts] = JSON.parse(r.postData()).tree; return json(201, { sha: ts }); }
    if (rest === '/git/commits' && meth === 'POST') { var cs = 'c' + (++G.n); G.trees[cs] = G.trees[JSON.parse(r.postData()).tree]; return json(201, { sha: cs }); }
    if (rest === '/git/refs/heads/main') { G.head = JSON.parse(r.postData()).sha; (G.trees[G.head] || []).forEach(function (x) { if (x.sha === null) delete S.files[x.path]; else S.files[x.path] = x.content != null ? x.content : G.blobs[x.sha]; }); return json(200, { object: { sha: G.head } }); }
    var c = rest.match(/^\/contents\/(.+)$/);
    if (c && meth === 'PUT') {
      var p = decodeURIComponent(c[1]), d = JSON.parse(r.postData()), now = await fileOf(p);
      S.puts.push(p);
      if (S.refusePut && p === S.refusePut) return json(500, { message: 'test: refused' });
      if (now != null && d.sha !== gitSha(now)) return json(409, { message: 'test: sha does not match' });
      S.files[p] = Buffer.from(d.content, 'base64').toString('utf8'); S.seen[gitSha(S.files[p])] = S.files[p];
      return json(200, { content: { sha: gitSha(S.files[p]) } });
    }
    if (c) {
      var p2 = decodeURIComponent(c[1]).split('?')[0];
      if (S.lists && S.lists[p2]) return json(200, S.lists[p2].filter(function (k) { return S.files[k] != null; }).map(function (k) { return { type: 'file', name: k.slice(p2.length + 1), path: k, sha: gitSha(S.files[k]) }; }));
      if (S.listing && p2 === 'maps') return json(200, S.listing.filter(function (k) { return S.files[k] != null; }).map(function (k) { return { type: 'file', name: k.slice(5), path: k, sha: gitSha(S.files[k]) }; }));
      if (S.refuse && p2 === S.refuse) return json(500, { message: 'test: refused' });
      var t = await fileOf(p2);
      if (t == null) return json(404, { message: 'Not Found' });
      if (/raw/.test(r.headers().accept || '')) return route.fulfill({ status: 200, contentType: 'text/plain', body: t });
      return json(200, { sha: gitSha(t), content: Buffer.from(t).toString('base64') });
    }
    return json(404, { message: 'Not Found' });
  });
  return S;
};
