// The developer panel (book viewer/interface-looks-3): looks of the interface switched, changed and compared. Fetched by
// the page's devLoad on Ctrl+Shift+D, ?dev in the address, or a look or an open panel kept in this browser; never
// loaded otherwise. A look is a small file of named values (dev/looks/<look>.css, its names in dev/looks/names.tsv)
// laid over the page's own: put in as one style of attribute selectors, html[data-look="<look>"], light themes only.
// Kept in this browser: atlas-dev-open (the panel open), atlas-dev-look and atlas-dev-css (the look and its style, put
// in by the page's first script before anything is painted), atlas-dev-theme (the look's theme), atlas-dev-flip (the
// look before, for the flip key), atlas-dev-looks (looks saved here), atlas-dev-draft (values changed, not saved).
(function () {
  function failed(where, e) { var l = self.__failures || (self.__failures = []); if (l.length < 500) l.push({ where: where, at: Date.now(), what: String(e && e.message ? (e.name || 'Error') + ': ' + e.message : e).slice(0, 300) }); }
  var DARK_NOT = ':not([data-theme="cast-iron"]):not([data-theme="dark-flat"])';   // the dark themes keep their own greys
  var cfg = { base: '/dev/', build: '', theme: function () {} }, names = [], files = {}, order = [], panel = null, ready = null;
  var sections = [];   // the panel's parts, in order; another kind of experiment is one more: M2Dev.section(title, draw)
  function get(k) { try { return localStorage.getItem(k); } catch (e) { failed('dev/looks.js get', e); return null; } }
  function put(k, v) { try { if (v === null || v === undefined) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) { failed('dev/looks.js put', e); } }
  function json(k) { try { return JSON.parse(get(k) || 'null'); } catch (e) { failed('dev/looks.js json', e); return null; } }
  function scopeOf(sel) { var s = sel.replace(/\s+/g, ' ').trim(); return /^(:where\(:root\)|:root|html)$/.test(s) ? ':root' : s.split(',').map(function (x) { return x.trim(); }).join(', '); }
  function parse(text) {   // a look file, as tests/looks.js reads it: its header (theme) and scope -> name -> value
    var head = (text.match(/\/\*([\s\S]*?)\*\//) || ['', ''])[1], theme = (head.match(/^\s*theme:\s*(\S+)/m) || [])[1] || '';
    var name = (head.match(/^\s*look:\s*([\w-]+)/m) || [])[1] || '', body = text.replace(/\/\*[\s\S]*?\*\//g, ''), out = {}, m, re = /([^{}]+)\{([^}]*)\}/g;
    while ((m = re.exec(body))) { var sc = scopeOf(m[1]), d, dre = /(--[\w-]+)\s*:\s*([^;]+);/g; while ((d = dre.exec(m[2]))) (out[sc] = out[sc] || {})[d[1]] = d[2].trim(); }
    var about = head.replace(/^\s*(look|theme):.*$/gm, '').replace(/\s+/g, ' ').trim();
    return { name: name, theme: theme, values: out, about: about };
  }
  function fileOf(lk) {   // a look written as its file, the form dev/looks/ keeps
    var t = '/* look: ' + lk.name + '\n   theme: ' + (lk.theme || 'white') + (lk.about ? '\n   ' + lk.about : '') + ' */\n';
    Object.keys(lk.values).forEach(function (sc) {
      t += sc + ' {\n' + Object.keys(lk.values[sc]).map(function (n) { return '  ' + n + ': ' + lk.values[sc][n] + ';\n'; }).join('') + '}\n';
    });
    return t;
  }
  function slug(s) { return String(s || '').toLowerCase().replace(/[^a-z0-9-]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40); }
  function cssOf(name, values) {
    var root = 'html[data-look="' + name + '"]' + DARK_NOT;
    return Object.keys(values).map(function (sc) {
      return (sc === ':root' ? root : root + ' :is(' + sc + ')') + ' { ' + Object.keys(values[sc]).map(function (n) { return n + ': ' + values[sc][n] + ';'; }).join(' ') + ' }';
    }).join('\n');
  }
  function saved() { return json('atlas-dev-looks') || {}; }
  function looks() {   // every look: the files (dev/looks/index.tsv) first, then the ones saved in this browser
    var s = saved(), out = order.map(function (n) { return files[n]; });
    Object.keys(s).sort().forEach(function (n) { if (!files[n]) out.push(Object.assign({ name: n, here: true }, s[n])); });
    return out;
  }
  function find(n) { return looks().filter(function (l) { return l.name === n; })[0] || null; }
  function deflt() { return looks().filter(function (l) { return l.end === 'default'; })[0] || null; }
  function current() { return document.documentElement.getAttribute('data-look') || ''; }
  function draft() { var d = json('atlas-dev-draft'); return d && d.of === current() ? d : null; }
  function valuesNow() { var d = draft(), l = find(current()); return d ? d.values : l ? l.values : null; }
  function scopeEl(sc) {
    if (sc === ':root') return document.documentElement;
    var ids = sc.split(', '); for (var i = 0; i < ids.length; i++) { var e = document.querySelector(ids[i]); if (e) return e; }
    return null;
  }
  function read(sc, n, fallback) {   // the value in force: the property, or what the page's rules fall back to
    var e = scopeEl(sc); if (!e) return '';
    var cs = getComputedStyle(e), v = cs.getPropertyValue(n).trim();
    if (!v && fallback === 'inherited') { var r = names.filter(function (x) { return x.name === n && x.scope === ':root'; })[0]; return r ? read(':root', n, r.fallback) : ''; }
    var m = !v && /^var\((--[\w-]+)\)$/.exec(fallback || '');
    return v || (m ? cs.getPropertyValue(m[1]).trim() : '');
  }
  function base(sc, n, fallback) {   // the page's own value, read with no look in force
    var h = document.documentElement, was = h.getAttribute('data-look');
    if (was) h.removeAttribute('data-look');
    var v = read(sc, n, fallback);
    if (was) h.setAttribute('data-look', was);
    return v;
  }
  function apply(name, values, theme) {   // the look in force, kept so the page's first script puts it in at the next load
    var st = document.getElementById('m2-dev-look');
    if (!name) {
      if (st) st.remove();
      document.documentElement.removeAttribute('data-look');
      ['atlas-dev-look', 'atlas-dev-css', 'atlas-dev-theme'].forEach(function (k) { put(k, null); });
      cfg.theme(null);
      return;
    }
    if (!st) { st = document.createElement('style'); st.id = 'm2-dev-look'; document.head.appendChild(st); }
    st.textContent = cssOf(name, values);
    document.documentElement.setAttribute('data-look', name);
    put('atlas-dev-look', name); put('atlas-dev-css', st.textContent);
    if (theme) { put('atlas-dev-theme', theme); cfg.theme(theme); } else { put('atlas-dev-theme', null); cfg.theme(null); }
  }
  function use(name) {   // switch to a look ('' the page as it is); the one before is kept for the flip key
    var was = current();
    if (name === was && !draft()) { draw(); return; }
    var lk = name ? find(name) : null;
    if (name && !lk) return;
    if (name !== was) put('atlas-dev-flip', was || '-');
    put('atlas-dev-draft', null);
    apply(name, lk ? lk.values : null, lk ? lk.theme : null);
    draw();
  }
  function flip() { var b = get('atlas-dev-flip'); if (b === null) return; use(b === '-' ? '' : b); }
  function change(sc, n, v) {   // a value changed in the panel: a draft over the look in force (or over the page's own)
    var name = current() || 'draft', lk = find(name), d = draft() || { of: name, values: JSON.parse(JSON.stringify(lk ? lk.values : pageValues())) };
    (d.values[sc] = d.values[sc] || {})[n] = v;
    d.of = name;
    put('atlas-dev-draft', JSON.stringify(d));
    apply(name, d.values, lk ? lk.theme : get('atlas-dev-theme'));
    draw();
  }
  function pageValues() { var out = {}; names.forEach(function (r) { (out[r.scope] = out[r.scope] || {})[r.name] = base(r.scope, r.name, r.fallback); }); return out; }
  function saveAs() {
    var n = slug(prompt('Name of the new look (letters, digits, dashes)', current() ? current() + '-2' : 'new-look'));
    if (!n) return;
    if (files[n]) { alert('A look file is named ' + n + ': choose another name.'); return; }
    var s = saved(), lk = find(current()), v = valuesNow() || pageValues();
    s[n] = { values: v, theme: (lk && lk.theme) || get('atlas-dev-theme') || 'white', about: 'saved in this browser ' + new Date().toISOString().slice(0, 10) + (current() ? ', from ' + current() : '') };
    put('atlas-dev-looks', JSON.stringify(s));
    put('atlas-dev-draft', null);
    use(n);
  }
  function remove(n) { var s = saved(); delete s[n]; put('atlas-dev-looks', JSON.stringify(s)); if (current() === n) use(''); else draw(); }
  function exportFile() {
    var lk = find(current()), v = valuesNow() || pageValues(), name = current() || 'page';
    var text = fileOf({ name: name, theme: (lk && lk.theme) || 'white', about: (lk && lk.about) || '', values: v });
    var a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type: 'text/css' })); a.download = name + '.css';
    document.body.appendChild(a); a.click(); a.remove();
  }
  function importFile() {
    var i = document.createElement('input'); i.type = 'file'; i.accept = '.css,text/css';
    i.onchange = function () {
      var f = i.files && i.files[0]; if (!f) return;
      f.text().then(function (t) {
        var lk = parse(t), n = slug(lk.name || f.name.replace(/\.css$/, ''));
        if (files[n]) n = n + '-here';
        var s = saved(); s[n] = { values: lk.values, theme: lk.theme || 'white', about: lk.about || 'imported ' + f.name };
        put('atlas-dev-looks', JSON.stringify(s)); use(n);
      }, function (e) { failed('dev/looks.js import', e); });
    };
    i.click();
  }
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; }
  function where(sc) { return sc === ':root' ? '' : sc === '#m2-setwin' ? 'Settings' : sc === '#m2-editwin' ? 'Edit window' : 'Settings and Edit'; }
  function hex(v) { var m = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(v); if (!m) return ''; var h = m[1]; return '#' + (h.length === 3 ? h.replace(/./g, '$&$&') : h).toLowerCase(); }
  function drawLooks(box) {
    var now = current(), d = draft();
    var row = function (name, label, note) {
      var b = el('button', 'm2-ui-radio' + (now === name ? ' m2-on' : ''), label); b.type = 'button'; b.dataset.look = name;
      b.addEventListener('click', function () { use(name); });
      var r = el('div', 'm2-dev-row'); r.appendChild(b); if (note) r.appendChild(el('span', 'm2-ui-note', note));
      return r;
    };
    box.appendChild(row('', 'None', 'the page as it is'));
    looks().forEach(function (l) {
      var r = row(l.name, l.name + (now === l.name && d ? ' (changed)' : ''), l.here ? 'in this browser' : l.end === 'default' ? 'the default, written out' : 'until ' + l.end);
      if (l.here) { var x = el('button', 'm2-ui-quiet', 'delete'); x.type = 'button'; x.addEventListener('click', function () { if (confirm('Delete the look ' + l.name + ' from this browser?')) remove(l.name); }); r.appendChild(x); }
      box.appendChild(r);
    });
    var f = get('atlas-dev-flip');
    box.appendChild(el('div', 'm2-ui-note m2-dev-gap', f === null ? 'Ctrl+Shift+L flips between the last two looks, once you have chosen two.' : 'Ctrl+Shift+L flips: ' + (now || 'None') + ' and ' + (f === '-' ? 'None' : f) + '.'));
    var lk = find(now);
    if (lk && lk.theme) box.appendChild(el('div', 'm2-ui-note', 'Theme: ' + lk.theme + ', the look\'s own; a theme chosen in Settings wins until the next switch. Dark themes keep their own greys.'));
  }
  function drawValues(box) {
    var now = current(), v = valuesNow(), kind = '';
    names.forEach(function (r) {
      if (r.kind !== kind) { kind = r.kind; box.appendChild(el('div', 'm2-ui-label m2-dev-kind', kind)); }
      var val = v && v[r.scope] && v[r.scope][r.name] !== undefined ? v[r.scope][r.name] : base(r.scope, r.name, r.fallback), was = base(r.scope, r.name, r.fallback);
      var line = el('div', 'm2-dev-val'), lab = el('span', 'm2-dev-name', r.name.replace(/^--m2-/, '') + (where(r.scope) ? ' · ' + where(r.scope) : ''));
      lab.title = r.what + (r.scope !== ':root' ? ' (set on ' + r.scope + ')' : '');
      line.appendChild(lab);
      var h = hex(val);
      if (h) {
        var c = el('input'); c.type = 'color'; c.value = h; c.title = r.name;
        c.addEventListener('input', function () { change(r.scope, r.name, c.value); });
        line.appendChild(c);
      }
      var t = el('input', 'm2-dev-field'); t.type = 'text'; t.value = val; t.spellcheck = false; t.dataset.name = r.name; t.dataset.scope = r.scope;
      t.addEventListener('change', function () { if (t.value.trim()) change(r.scope, r.name, t.value.trim()); });
      line.appendChild(t);
      if (now && val.replace(/\s+/g, '') !== was.replace(/\s+/g, '')) line.classList.add('m2-dev-diff');
      box.appendChild(line);
    });
    var acts = el('div', 'm2-dev-acts');
    [['Save as new look', saveAs], ['Export file', exportFile], ['Import file', importFile]].forEach(function (a) {
      var b = el('button', 'm2-ui-text', a[0]); b.type = 'button'; b.addEventListener('click', a[1]); acts.appendChild(b);
    });
    if (draft()) { var u = el('button', 'm2-ui-text', 'Undo changes'); u.type = 'button'; u.addEventListener('click', function () { put('atlas-dev-draft', null); var lk = find(now); apply(now === 'draft' ? '' : now, lk ? lk.values : null, lk ? lk.theme : null); draw(); }); acts.appendChild(u); }
    box.appendChild(acts);
  }
  function drawRecipe(box) {   // what the look in force changes against the default look, by kind
    var now = current(), d = deflt(), v = valuesNow();
    if (!now || !v) { box.appendChild(el('div', 'm2-ui-note', 'Choose a look to see what it changes against the default (' + (d ? d.name : 'none') + ').')); return; }
    var dv = d ? d.values : pageValues(), n = 0, kind = '';
    names.forEach(function (r) {
      var a = (dv[r.scope] || {})[r.name], b = (v[r.scope] || {})[r.name];
      if (b === undefined || a === b) return;
      if (r.kind !== kind) { kind = r.kind; box.appendChild(el('div', 'm2-ui-label m2-dev-kind', kind)); }
      var line = el('div', 'm2-dev-rec'); line.textContent = r.name + (where(r.scope) ? ' (' + where(r.scope) + ')' : '') + ': ' + (a || 'not set') + ' → ' + b;
      line.title = r.what; box.appendChild(line); n++;
    });
    var lk = find(now), th = lk ? lk.theme : '';
    if (th && d && th !== d.theme) { box.appendChild(el('div', 'm2-ui-label m2-dev-kind', 'theme')); box.appendChild(el('div', 'm2-dev-rec', 'theme: ' + (d.theme || 'white') + ' → ' + th)); n++; }
    if (!n) box.appendChild(el('div', 'm2-ui-note', now + ': the same values as the default (' + (d ? d.name : 'the page') + ').'));
    var how = el('div', 'm2-ui-note m2-dev-gap');
    if (lk && !lk.here && !draft() && lk.end !== 'default') how.textContent = 'Make it the default: from viewer/, node tests/looks.js adopt ' + now + ' --write, then commit.';
    else if (lk && lk.end === 'default') how.textContent = now + ' is the default.';
    else how.textContent = 'Make it the default: Export file, then from viewer/, node tests/looks.js add <file> and node tests/looks.js adopt <look> --write.';
    box.appendChild(how);
  }
  sections.push(['Looks', drawLooks], ['Values', drawValues], ['What this look changes', drawRecipe]);
  var STYLE = '#m2-dev { display: block; position: fixed; left: 16px; bottom: 16px; z-index: 100000; width: 360px; max-height: 72vh; overflow: auto; box-sizing: border-box; padding: 8px 12px 12px;'
    + ' background: var(--m2-pop, #fff); border: var(--m2-hair, 1px) solid var(--m2-line); border-radius: var(--m2-radius); box-shadow: 0 2px 10px rgba(0,0,0,.18); font-size: var(--m2-type); color: var(--m2-text-soft); }'
    + ' #m2-dev[hidden] { display: none; }'
    + ' #m2-dev .m2-dev-top { display: flex; align-items: center; justify-content: space-between; cursor: move; padding-bottom: 4px; }'
    + ' #m2-dev .m2-dev-row { display: flex; align-items: center; gap: 8px; margin: 3px 0; }'
    + ' #m2-dev .m2-dev-kind { margin: 8px 0 2px; }'
    + ' #m2-dev .m2-dev-gap { margin-top: 6px; }'
    + ' #m2-dev .m2-dev-val { display: flex; align-items: center; gap: 6px; margin: 2px 0; padding: 0 4px; border-radius: var(--m2-radius); }'
    + ' #m2-dev .m2-dev-val.m2-dev-diff { background: var(--m2-soft); }'
    + ' #m2-dev .m2-dev-name { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: var(--m2-ed-name, #5f6368); }'
    + ' #m2-dev input[type="color"] { width: 22px; height: 20px; padding: 0; border: var(--m2-hair, 1px) solid var(--m2-frame); border-radius: 3px; background: none; }'
    + ' #m2-dev .m2-dev-field { width: 112px; height: 20px; box-sizing: border-box; padding: 0 4px; font: inherit; font-size: var(--m2-type); border: var(--m2-hair, 1px) solid var(--m2-dd-edge, var(--m2-button)); border-radius: var(--m2-radius-button); }'
    + ' #m2-dev .m2-dev-acts { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 8px; }'
    + ' #m2-dev .m2-dev-rec { margin: 1px 0; color: var(--m2-text-soft); }';
  function draw() {
    if (!panel) return;
    var top = panel.querySelector('.m2-dev-top'), keep = panel.scrollTop;
    while (panel.lastChild !== top) panel.removeChild(panel.lastChild);
    sections.forEach(function (s) {
      var title = s[0] === 'Values' ? 'Values of ' + (current() || 'the page') : s[0];
      panel.appendChild(el('div', 'm2-ui-head', title));
      var box = el('div', 'm2-dev-sec'); box.dataset.sec = s[0]; panel.appendChild(box);
      try { s[1](box); } catch (e) { failed('dev/looks.js section ' + s[0], e); box.textContent = 'This part failed: ' + e.message; }
    });
    panel.scrollTop = keep;
  }
  function open() {
    if (!panel) {
      var st = el('style'); st.id = 'm2-dev-style'; st.textContent = STYLE; document.head.appendChild(st);
      panel = el('div'); panel.id = 'm2-dev';
      var top = el('div', 'm2-dev-top'), t = el('div', 'm2-ui-title', 'Developer: looks'), x = el('button', 'm2-ui-close');
      x.type = 'button'; x.title = 'Close (Ctrl+Shift+D)';
      x.innerHTML = '<svg viewBox="0 0 12 12"><path d="M2 2l8 8M10 2l-8 8"/></svg>';
      x.addEventListener('click', close);
      top.appendChild(t); top.appendChild(x); panel.appendChild(top);
      top.addEventListener('mousedown', function (e) {   // moved by its title
        if (e.target.closest('button')) return;
        var r = panel.getBoundingClientRect(), dx = e.clientX - r.left, dy = e.clientY - r.top;
        var mv = function (m) { panel.style.left = Math.max(0, m.clientX - dx) + 'px'; panel.style.top = Math.max(0, m.clientY - dy) + 'px'; panel.style.bottom = 'auto'; };
        var up = function () { document.removeEventListener('mousemove', mv); document.removeEventListener('mouseup', up); };
        document.addEventListener('mousemove', mv); document.addEventListener('mouseup', up); e.preventDefault();
      });
      document.body.appendChild(panel);
      var mv = document.getElementById('m2-view'), r = mv && mv.getBoundingClientRect(), z = parseFloat(getComputedStyle(document.documentElement).zoom) || 1;
      if (r && r.width) panel.style.left = Math.round(r.left / z + 12) + 'px';   // over the map's lower left corner, never over the panels beside it
    }
    panel.hidden = false; put('atlas-dev-open', '1'); draw();
  }
  function close() { if (panel) panel.hidden = true; put('atlas-dev-open', null); }
  function toggle() { if (panel && !panel.hidden) close(); else open(); }
  function tsv(t) { return t.split('\n').filter(function (l) { return l.trim() && l[0] !== '#'; }).map(function (l) { return l.split('\t'); }).slice(1); }
  function fetchText(p) { return fetch(cfg.base + p + cfg.build, { cache: 'no-cache' }).then(function (r) { if (!r.ok) throw new Error(p + ': ' + r.status); return r.text(); }); }
  function load() {   // the names and the look files, read once
    return Promise.all([fetchText('looks/names.tsv'), fetchText('looks/index.tsv')]).then(function (a) {
      names = tsv(a[0]).map(function (r) { return { name: r[0], scope: scopeOf(r[1]), kind: r[2], what: r[3] || '', fallback: r[4] || '' }; });
      var idx = tsv(a[1]);
      return Promise.all(idx.map(function (r) { return fetchText('looks/' + r[0] + '.css').then(function (t) { var lk = parse(t); lk.name = r[0]; lk.end = r[1]; lk.note = r[2] || ''; files[r[0]] = lk; return r[0]; }); }));
    }).then(function (ns) {
      order = ns;
      var now = current(), lk = now && find(now), d = draft();
      if (now && lk && !d) apply(now, lk.values, lk.theme);   // a look file changed since it was kept: its values of today
    }).catch(function (e) { failed('dev/looks.js load', e); });
  }
  document.addEventListener('keydown', function (e) {
    if (e.ctrlKey && e.shiftKey && !e.metaKey && !e.altKey && e.code === 'KeyL') { e.preventDefault(); e.stopPropagation(); flip(); }
  }, true);
  window.M2Dev = {
    init: function (c) { cfg = Object.assign(cfg, c || {}); return ready || (ready = load()); },
    open: open, close: close, toggle: toggle, use: use, flip: flip, change: change,
    isOpen: function () { return !!(panel && !panel.hidden); },
    looks: function () { return looks().map(function (l) { return { name: l.name, theme: l.theme, end: l.end, here: !!l.here }; }); },
    look: function (n) { var l = find(n); return l ? JSON.parse(JSON.stringify(l)) : null; },
    names: function () { return names.slice(); },
    current: current, read: read, base: base, parse: parse, fileOf: fileOf,
    section: function (title, drawIt) { sections.push([title, drawIt]); draw(); }
  };
})();
