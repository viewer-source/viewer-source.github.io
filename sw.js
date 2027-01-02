// The page kept for offline: a service worker the viewer's page registers (atlas-app.html, include sw). It keeps a copy
// of what the page fetches from this site, so the same address opens the page, its code and the maps already seen
// when there is no connection. Changes a reader makes wait in the page's own outbox; nothing here sends anything.
//   The page itself (a navigation to this worker's scope): the network first, the copy kept when there is no answer in
//   WAIT ms or no connection (FIRST 'network'); with FIRST 'kept' (the default) the copy at once, the newer page staged behind it and taken at a quiet moment or the next load. Never under an edit or a question.
//   A versioned address (a query, the browser's usual cache mode): the copy kept when it is that same address, else the
//   network (and kept), else the copy of any version. An address without a version, or asked with no-cache: the
//   network first, the copy when it fails. Other sites (GitHub's API) are never touched.
// One copy per path (the query is left out of the key; the full address it came from is in a header).
// KILL: a release with true drops every copy this scope kept and unregisters the worker, with no reload (a page that
// registers it again at its next load only repeats this); sw="off" on the include unregisters it from the page. The
// unregister is asked for while it installs, before it takes over: a navigation the earlier worker answers while this
// one takes over can be left unanswered in Chromium (as WebKit bug 191986), and a registration marked for removal is
// passed over by the next navigation, which then goes to the network.
// a failure handled here noted where tests read it (self.__failures; release/empty-handlers.js)
function failed(where, e) { var l = self.__failures || (self.__failures = []); if (l.length < 500) l.push({ where: where, at: Date.now(), what: String(e && e.message ? (e.name || 'Error') + ': ' + e.message : e).slice(0, 300) }); }
var LAYOUT = 1;   // the kept copies' layout: a new number drops the copies of the earlier one
var KILL = false;
var WAIT = 4000;
// FIRST: 'kept' (the default): the page kept answers at once and a newer one is fetched behind it, kept only once the
// code it names is kept at the versions it names (staged: under their full address, so the page served now keeps its
// own code), so the next load shows the new release whole, offline too. A page kept with none: the network's.
// 'network' (the way back, a browser's switch: the page registers sw.js?first=network): the network first, as above.
var FIRST = new URL(self.location.href).searchParams.get('first') === 'network' ? 'network' : 'kept';
var SCOPE = new URL(self.registration.scope).pathname;
var NAME = 'offline-' + LAYOUT + ':' + SCOPE;
var FROM = 'x-kept-from';
var pruned = 0;
var down = false;   // a fetch of this site failed for want of a connection, none has come through since
function net(d) {   // the pages are told when that changes: navigator.onLine stays true in some browsers with no network
  if (d === down) return;
  down = d;
  self.clients.matchAll({ type: 'window' }).then(function (cs) { cs.forEach(function (c) { c.postMessage({ net: d ? 'down' : 'up' }); }); });
}

self.addEventListener('install', function (e) {
  if (!KILL) return void self.skipWaiting();
  self.registration.unregister().catch(function (e) { failed("sw.js top", e); });   // queued behind this install, never waited on here: waiting on it would wait on itself
  e.waitUntil(caches.keys().then(function (ks) { return Promise.all(ks.filter(mine).map(function (k) { return caches.delete(k); })); })
    .catch(function (e) { failed("sw.js top", e); }).then(function () { return self.skipWaiting(); }));
});
self.addEventListener('activate', function (e) { e.waitUntil(activate()); });
function mine(k) { return k.indexOf('offline-') === 0 && k.slice(k.indexOf(':') + 1) === SCOPE; }
function activate() {
  return caches.keys().then(function (ks) {
    return Promise.all(ks.filter(function (k) { return mine(k) && (KILL || k !== NAME); }).map(function (k) { return caches.delete(k); }));
  }).then(function () {
    if (!KILL) return self.clients.claim();
    return self.registration.unregister();   // pages open stay as they are (this worker answers nothing now); the next load is the network's
  });
}
self.addEventListener('message', function (e) {   // the page asks which layout and scope answer it
  if (e.data === 'kept?' && e.source) e.source.postMessage({ kept: NAME, net: down ? 'down' : 'up' });
  // { fresh: the asking page's release }: a newer release kept whole is said to it (fresh: its release), else one is
  // looked for behind it (stage, which says it to every page once kept); FIRST 'kept' only
  if (e.data && typeof e.data.fresh === 'number' && FIRST === 'kept' && !KILL) {
    var src = e.source, at = e.data.fresh;
    e.waitUntil(kept(self.registration.scope).then(function (k) {
      if (!k) return;
      return k.clone().text().then(function (t) {
        var s = stampOf(t);
        if (s > at) { if (src) src.postMessage({ fresh: s }); return; }
        return stage(self.registration.scope, k);
      });
    }).catch(function (x) { failed("sw.js fresh", x); }));
  }
});
// a page's release: its build time (the page's BUILD, '?v=<seconds>'); 0 when it names none
function stampOf(t) { var m = /var BUILD = '\?v=(\d+)'/.exec(t || ''); return m ? +m[1] : 0; }
function freshSay(s) { return self.clients.matchAll({ type: 'window' }).then(function (cs) { cs.forEach(function (c) { c.postMessage({ fresh: s }); }); }); }

function keyOf(url) { var u = new URL(url); return u.origin + u.pathname; }
function keep(req, r) {   // a whole answer kept under its path, with the address it came from
  if (!r || r.status !== 200 || r.type !== 'basic') return Promise.resolve();
  var c = r, idx = /\/index\.json$/.test(new URL(req.url).pathname) ? r.clone() : null;
  return c.blob().then(function (b) {
    var h = new Headers(c.headers);
    h.set(FROM, req.url);
    return caches.open(NAME).then(function (cache) { return cache.put(keyOf(req.url), new Response(b, { status: 200, statusText: c.statusText, headers: h })); });
  }).then(function () { if (idx) return prune(idx); }).catch(function (e) { failed("sw.js keep", e); });
}
function kept(url) { return caches.open(NAME).then(function (c) { return c.match(keyOf(url)); }); }
function network(req, e, wait) {   // the network's answer at once, kept beside it (e.waitUntil); null when it fails.
  // wait: the answer served; a page is kept only when it is the one served (a late one would leave code of another release)
  var copy, got = fetch(req).then(function (r) { net(false); copy = r.clone(); return r; }, function (x) { if (!x || x.name !== 'AbortError') net(true); return null; });
  e.waitUntil(got.then(function (r) {
    if (!r) return;
    return (wait || Promise.resolve(r)).then(function (served) { if (served === r) return keep(req, copy); });
  }));
  return got;
}
function late(p, ms) { return Promise.race([p, new Promise(function (res) { setTimeout(function () { res(null); }, ms); })]); }
function fallback(p, url) {
  return p.then(function (r) { return r || kept(url).then(function (k) { return k || Response.error(); }); });
}

self.addEventListener('fetch', function (e) {
  var req = e.request, u = new URL(req.url);
  if (KILL || req.method !== 'GET' || u.origin !== location.origin || req.headers.has('range')) return;
  if (req.mode === 'navigate') {
    if (u.pathname !== SCOPE && u.pathname !== SCOPE + 'index.html') return;   // another page of the site: as without the worker
    if (FIRST === 'kept') {
      e.respondWith(kept(req.url).then(function (k) {
        if (!k) return network(req, e).then(function (g) { return g || Response.error(); });   // nothing kept yet: the network's, kept
        e.waitUntil(stage(req.url, k.clone()));
        return k;
      }));
      return;
    }
    var served, said = new Promise(function (res) { served = res; });
    var got = network(req, e, said);
    var answer = late(got, WAIT).then(function (r) {
      if (r) return r;
      return kept(req.url).then(function (k) { return k || got.then(function (g) { return g || Response.error(); }); });   // nothing kept: the network's answer, however late
    });
    answer.then(served, function () { served(null); });
    e.respondWith(answer);
    return;
  }
  if (u.search && (req.cache === 'default' || req.cache === 'force-cache' || FIRST === 'kept')) {   // 'kept': a version names fixed content, so a reload's ask past the cache (no-cache) takes the copy of that very version too
    e.respondWith((FIRST === 'kept' ? fromStage(req.url, e) : Promise.resolve(null)).then(function (s) { return s || kept(req.url); }).then(function (k) {
      if (k && k.headers.get(FROM) === req.url) return k;
      return fallback(network(req, e), req.url);
    }));
    return;
  }
  if (FIRST === 'kept' && u.pathname.indexOf(SCOPE + 'fonts/') === 0) {   // the site's fonts and their sheets (a sheet in the page's head holds its first paint): the copy at once, the network's kept behind it
    e.respondWith(kept(req.url).then(function (k) { var got = network(req, e); return k || got.then(function (g) { return g || Response.error(); }); }));
    return;
  }
  e.respondWith(fallback(network(req, e), req.url));
});

// The newer page, behind the kept one (FIRST 'kept'): fetched past the browser's own copy; when it differs, the code files
// it names (CODE_V, its versioned src and href) that this scope kept at another version are fetched at the new one and
// put under their full address (the staged copies; a path's copy stays the page's served now), then the page is kept.
// One failed: the page is not kept, so the next load stays on the release it has, whole. A staged copy goes to its path's
// place when the page asks for it (fromStage); a new staging drops the staged copies of an earlier one.
// Never backwards: a page whose release is not newer than the kept one's (a CDN's older copy) is left. Once kept, every
// page of this scope is told (freshSay), so it can take the release at a quiet moment (atlas-app.html freshTake).
// One staging at a time: a navigation and a page's ask at once share it.
var staging = null;
function stage(url, k) {
  if (staging) return staging;
  staging = fetch(url, { cache: 'no-cache', credentials: 'same-origin' }).then(function (r) {
    net(false);
    if (!r || r.status !== 200 || r.type !== 'basic') return;
    return Promise.all([r.clone().text(), k.text()]).then(function (t) {
      if (t[0] === t[1]) return;
      var s = stampOf(t[0]), was = stampOf(t[1]);
      if (s && was && s <= was) return;
      return caches.open(NAME).then(function (c) {
        return c.keys().then(function (ks) { return Promise.all(ks.filter(function (q) { return !!new URL(q.url).search; }).map(function (q) { return c.delete(q); })); })
          .then(function () { return code(c, t[0]); })
          .then(function (ok) { if (ok) return keep(new Request(url), r).then(function () { if (s) return freshSay(s); }); });
      });
    });
  }, function (x) { if (!x || x.name !== 'AbortError') net(true); }).catch(function (e) { failed("sw.js stage", e); })
    .then(function () { staging = null; });
  return staging;
}
function code(c, t) {   // true once every code file the page names, kept here at another version, is staged at its own
  var m = /var CODE_V = (\{[^\n]*?\});/.exec(t), cv = null, urls = {};
  try { cv = m ? JSON.parse(m[1]) : null; } catch (x) { cv = null; }
  if (cv) Object.keys(cv).forEach(function (f) { urls[new URL(SCOPE + f + '?v=' + cv[f], self.location.origin).href] = 1; });
  (t.match(/(?:src|href)="\/[^"?]+\?v=[^"]+"/g) || []).forEach(function (a) { urls[new URL(a.replace(/^(?:src|href)="|"$/g, ''), self.location.origin).href] = 1; });
  return Promise.all(Object.keys(urls).map(function (full) {
    return c.match(keyOf(full)).then(function (h) {
      if (!h || h.headers.get(FROM) === full) return true;   // never used here (the page fetches it when it needs it), or kept at this version
      return fetch(full).then(function (r) {
        if (!r || r.status !== 200 || r.type !== 'basic') return false;
        return r.blob().then(function (b) { var hd = new Headers(r.headers); hd.set(FROM, full); return c.put(full, new Response(b, { status: 200, headers: hd })); }).then(function () { return true; });
      }, function () { return false; });
    });
  })).then(function (a) { return a.every(Boolean); });
}
function fromStage(url, e) {   // a staged copy of this very address: answered, and put in its path's place
  return caches.open(NAME).then(function (c) {
    return c.match(url).then(function (s) {
      if (!s || !new URL(url).search) return null;
      e.waitUntil(c.put(keyOf(url), s.clone()).then(function () { return c.delete(url); }).catch(function (x) { failed("sw.js fromStage", x); }));
      return s;
    });
  });
}

// index.json kept: the files of maps it no longer lists are let go (at most once an hour)
function prune(r) {   // r: the index's answer (its own body, not read elsewhere)
  if (Date.now() - pruned < 3600000) return Promise.resolve();
  pruned = Date.now();
  var mark = self.registration.scope + '.pruned';   // the time of the last prune, kept, so a worker restarted does not prune again
  return caches.open(NAME).then(function (c) { return c.match(mark); }).then(function (m) { return m ? m.text() : '0'; }).then(function (t) {
    if (Date.now() - (+t || 0) < 3600000) return;
    return caches.open(NAME).then(function (c) { return c.put(mark, new Response(String(Date.now()))); }).then(function () { return r.json(); }).then(function (list) {
    if (!Array.isArray(list)) return;
    var used = {};
    var add = function (p) { if (typeof p === 'string' && p.charAt(0) === '/') used[p.split('?')[0]] = 1; };
    list.forEach(function (m) {
      if (!m) return;
      [m.image, m.annotation, m.data, m.editBase].forEach(add);   // editBase: the working GraphML an SBGN-ML or SBML map is edited from
      if (m.sbgn) [m.sbgn.image, m.sbgn.annotation, m.sbgn.file, m.sbgn.editBase].forEach(add);
      (m.downloads || []).forEach(function (d) { add(d && d.url); });
    });
    return caches.open(NAME).then(function (c) {
      return c.keys().then(function (ks) {
        return Promise.all(ks.map(function (k) {
          var p = new URL(k.url).pathname, r = p.indexOf(SCOPE) === 0 ? '/' + p.slice(SCOPE.length) : p;   // r: within the scope, so a site under a project path prunes too
          if (/^\/(downloads|atlas-data|data)\//.test(r) && r !== '/atlas-data/search.json' && !used[p]) return c.delete(k);
        }));
      });
    });
    });
  }).catch(function (e) { failed("sw.js prune", e); });
}
