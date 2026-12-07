// The site's list (index.json) as a test needs it: the maps it names given the title, topic, group and order of a page
// the test holds (maps/<id>.md), as build.py entry() takes them from a map's page, so a test makes the site groups it
// works on (AsthmaMap, GraphML) itself and never depends on how the live site groups its maps (since setup 2 every map
// the tests open is in the group Tests). The list is then in the pages' order, as the build writes it.
function front(md) {   // a page's front matter: key: value lines, quotes taken off (build.py front)
  var o = {}, h = String(md || '').replace(/\r\n/g, '\n').split('---\n');
  if (h.length < 3) return o;
  h[1].split('\n').forEach(function (l) { var i = l.indexOf(':'); if (i > 0) o[l.slice(0, i).trim()] = l.slice(i + 1).trim().replace(/^"+|"+$/g, ''); });
  return o;
}
// pages: { 'maps/<id>.md': text }; the list changed in place and given back
function fromPages(list, pages) {
  var paged = {};
  list.forEach(function (m) {
    var t = pages['maps/' + m.id + '.md']; if (t == null) return;
    var f = front(t); paged[m.id] = m;
    if ('title' in f) { m.title = f.title; m.topic = 'topic' in f ? f.topic : f.title; }
    if ('group' in f) m.group = f.group;
    if ('order' in f) m.order = parseInt(f.order, 10) || 0;
  });
  // a GraphML map's SBGN-ML twin (no page of its own) in the group SBGN-ML after the paged maps, as the build puts twins
  // outside Tests, so the group stays in one piece
  list.forEach(function (m) {
    var g = /-sbgn$/.test(m.id) && paged[m.id.replace(/-sbgn$/, '-graphml')];
    if (g && !paged[m.id]) { m.group = 'SBGN-ML'; m.order = 900 + (g.order || 0); }
  });
  // maps/deleted.json's "forever" leaves a map with no page out, as build.py binned()
  var bin = {}; try { bin = JSON.parse(pages['maps/deleted.json'] || '{}'); } catch (e) {}
  list = list.filter(function (m) { return !(bin[m.id] && bin[m.id].deleted === 'forever'); });
  return list.map(function (m, i) { return [m.order || 0, i, m]; }).sort(function (a, b) { return a[0] - b[0] || a[1] - b[1]; }).map(function (r) { return r[2]; });
}
// a page as the tests write one
function page(title, group, order) { return '---\ntitle: "' + title + '"\ntopic: "' + title + '"\ngroup: "' + group + '"\norder: ' + order + '\n---\n'; }
// the viewer's page as a site of setup 3 (publish: all in _config.yml): every map of the data repository built and listed
// as a map of the site, no owner's tabs; the tests of deleting site maps by their pages are written for it (setup 2's
// private maps are deleted in tests/private-maps.js)
function setup3(html) {
  var a = "null === 'all'";
  if (html.indexOf(a) < 0) throw new Error('site-list.js: the page no longer has ' + a + ' (PUBLISH_ALL): update setup3');
  return html.replace(a, "'all' === 'all'");
}
async function routeSetup3(page, base) {
  await page.route(function (u) { return u.href.split('#')[0] === base.split('#')[0]; }, async function (r) {
    var res = await r.fetch();
    r.fulfill({ response: res, body: setup3(await res.text()), headers: Object.assign({}, res.headers(), { 'content-type': 'text/html; charset=utf-8' }) });
  });
}
module.exports = { front: front, fromPages: fromPages, page: page, setup3: setup3, routeSetup3: routeSetup3 };
