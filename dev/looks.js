// The developer window (book viewer/developer-window-1; looks: viewer/interface-looks-3 and -4): one tool at a time,
// chosen by the drop-down at its top: Right-click menus (the page's menu editor, m2Menus.mount), Looks (the interface's
// looks switched, changed and compared), Panel widths (the panels' default widths tried) and Themes (which themes
// Settings offers, any theme shown). Framed as the About this
// map window, at two thirds of its width, nothing greyed behind it. Fetched by the page's devLoad on Ctrl+Shift+D, ?dev
// in the address, or a look, widths or an open window kept in this browser; never loaded otherwise.
// A look is a small file of named values (dev/looks/<look>.css, its names and roles in dev/looks/names.tsv) laid over
// the page's own, whatever the theme: its light block on the light themes, its dark block (the colours that must differ)
// on Dark, its sizes on every theme. A look never changes the theme; Settings keeps it.
// Kept in this browser: atlas-dev-open, atlas-dev-tool (the tool used last), atlas-dev-themes (themes tried offered or
// not) and atlas-dev-theme (a theme not offered, shown from here, kept over a reload), atlas-dev-place (where the window stands, and folded), atlas-dev-look and
// atlas-dev-css (the look and its style, put in by the page's first script before anything is painted), atlas-dev-flip
// (the look before, for the flip key), atlas-dev-looks (looks saved here), atlas-dev-draft (values changed, not saved),
// atlas-dev-widths and atlas-dev-wcss (the panels' default widths tried, and their style), atlas-dev-theme-order (the
// order of the themes in Settings tried here).
(function () {
  function failed(where, e) { var l = self.__failures || (self.__failures = []); if (l.length < 500) l.push({ where: where, at: Date.now(), what: String(e && e.message ? (e.name || 'Error') + ': ' + e.message : e).slice(0, 300) }); }
  var DARKS = ['dark-flat'];
  var DARK_NOT = ':not([data-theme="dark-flat"])', DARK_IS = '[data-theme="dark-flat"]';
  var cfg = { base: '/dev/', build: '', listW: 260, infoW: 230 }, names = [], roles = {}, files = {}, order = [], panel = null, ready = null;
  var tools = [];   // the window's tools, in the drop-down's order: [name, hover text, draw(box)]; another kind of experiment is one more: M2Dev.section(title, draw)
  function get(k) { try { return localStorage.getItem(k); } catch (e) { failed('dev/looks.js get', e); return null; } }
  function put(k, v) { try { if (v === null || v === undefined) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) { failed('dev/looks.js put', e); } }
  function json(k) { try { return JSON.parse(get(k) || 'null'); } catch (e) { failed('dev/looks.js json', e); return null; } }
  function clone(o) { return JSON.parse(JSON.stringify(o || {})); }
  function scopeOf(sel) { var s = sel.replace(/\s+/g, ' ').trim(); return /^(:where\(:root\)|:root|html)$/.test(s) ? ':root' : s.split(',').map(function (x) { return x.trim(); }).join(', '); }
  function parse(text) {   // a look file, as tests/looks.js reads it: scope -> name -> value, light and dark ("dark " blocks)
    var head = (text.match(/\/\*([\s\S]*?)\*\//) || ['', ''])[1], body = text.replace(/\/\*[\s\S]*?\*\//g, ''), out = {}, dark = {}, m, re = /([^{}]+)\{([^}]*)\}/g;
    while ((m = re.exec(body))) {
      var sel = m[1].trim(), isD = /^dark\s/.test(sel), sc = scopeOf(sel.replace(/^dark\s+/, '')), d, dre = /(--[\w-]+)\s*:\s*([^;]+);/g, to = isD ? dark : out;
      while ((d = dre.exec(m[2]))) (to[sc] = to[sc] || {})[d[1]] = d[2].trim();
    }
    return { name: (head.match(/^\s*look:\s*([\w-]+)/m) || [])[1] || '', values: out, dark: dark, about: head.replace(/^\s*(look|theme):.*$/gm, '').replace(/\s+/g, ' ').trim() };
  }
  function fileOf(lk) {   // a look written as its file, the form dev/looks/ keeps
    var t = '/* look: ' + lk.name + (lk.about ? '\n   ' + lk.about : '') + ' */\n';
    [['', lk.values || {}], ['dark ', lk.dark || {}]].forEach(function (b) {
      Object.keys(b[1]).forEach(function (sc) {
        var ks = Object.keys(b[1][sc]); if (!ks.length) return;
        t += b[0] + sc + ' {\n' + ks.map(function (n) { return '  ' + n + ': ' + b[1][sc][n] + ';\n'; }).join('') + '}\n';
      });
    });
    return t;
  }
  function slug(s) { return String(s || '').toLowerCase().replace(/[^a-z0-9-]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40); }
  function row(sc, n) { return names.filter(function (x) { return x.scope === sc && x.name === n; })[0] || null; }
  function isSize(sc, n) { var r = row(sc, n); return !!(r && r.role === 'sizes'); }
  function cssOf(name, lk) {   // light colours on the light themes, sizes on all, the dark block on the dark themes: one style
    var h = 'html[data-look="' + name + '"]', out = [];
    var rule = function (pre, sc, decl) { if (decl.length) out.push((sc === ':root' ? pre : pre + ' :is(' + sc + ')') + ' { ' + decl.join(' ') + ' }'); };
    Object.keys(lk.values || {}).forEach(function (sc) {
      var v = lk.values[sc], ks = Object.keys(v);
      rule(h + DARK_NOT, sc, ks.filter(function (n) { return !isSize(sc, n); }).map(function (n) { return n + ': ' + v[n] + ';'; }));
      rule(h, sc, ks.filter(function (n) { return isSize(sc, n); }).map(function (n) { return n + ': ' + v[n] + ';'; }));
    });
    Object.keys(lk.dark || {}).forEach(function (sc) {
      var v = lk.dark[sc]; rule(h + DARK_IS, sc, Object.keys(v).filter(function (n) { return !isSize(sc, n); }).map(function (n) { return n + ': ' + v[n] + ';'; }));
    });
    return out.join('\n');
  }
  function saved() { return json('atlas-dev-looks') || {}; }
  function looks() {   // every look: the files (dev/looks/index.tsv) first, then the ones saved in this browser
    var s = saved(), out = order.map(function (n) { return files[n]; });
    Object.keys(s).sort().forEach(function (n) { if (!files[n]) out.push(Object.assign({ name: n, here: true, dark: {} }, s[n])); });
    return out;
  }
  function find(n) { return looks().filter(function (l) { return l.name === n; })[0] || null; }
  function deflt() { return looks().filter(function (l) { return l.end === 'default'; })[0] || null; }
  function current() { return document.documentElement.getAttribute('data-look') || ''; }
  function themeNow() { return document.documentElement.getAttribute('data-theme') || 'white'; }
  function dark() { return DARKS.indexOf(themeNow()) >= 0; }
  function themeName() {   // the theme drawn, as Settings names it
    var s = document.getElementById('m2-set-theme'), t = themeNow();
    if (s) for (var i = 0; i < s.options.length; i++) if (s.options[i].value === t) return s.options[i].textContent;
    return { white: 'Light', fog: 'Fog', washi: 'Washi', manga: 'Manga', 'dark-flat': 'Dark' }[t] || t;
  }
  function draft() { var d = json('atlas-dev-draft'); return d && d.of === current() ? d : null; }
  function lookNow() { var d = draft(), l = find(current()); return d ? d : l ? { values: l.values, dark: l.dark || {} } : null; }
  function scopeEl(sc) {
    if (sc === ':root') return document.documentElement;
    var ids = sc.split(', '); for (var i = 0; i < ids.length; i++) { var e = document.querySelector(ids[i]); if (e) return e; }
    return null;
  }
  function read(sc, n, fallback) {   // the value in force: the property, or what the page's rules fall back to
    var e = scopeEl(sc); if (!e) return '';
    var cs = getComputedStyle(e), v = cs.getPropertyValue(n).trim();
    if (!v && fallback === 'inherited') { var r = names.filter(function (x) { return x.name === n && x.scope === ':root'; })[0]; return r ? read(':root', n, r.fallback) : ''; }
    if (!v && /^#[0-9a-f]{3,8}$/i.test(fallback || '')) return fallback;
    var m = !v && /^var\((--[\w-]+)\)$/.exec(fallback || '');
    return v || (m ? cs.getPropertyValue(m[1]).trim() : '');
  }
  function base(sc, n, fallback) {   // the page's own value under the theme in force, read with no look in force
    var h = document.documentElement, was = h.getAttribute('data-look');
    if (was) h.removeAttribute('data-look');
    var v = read(sc, n, fallback);
    if (was) h.setAttribute('data-look', was);
    return v;
  }
  function apply(name, lk) {   // the look in force, kept so the page's first script puts it in at the next load
    var st = document.getElementById('m2-dev-look');
    if (!name) {
      if (st) st.remove();
      document.documentElement.removeAttribute('data-look');
      ['atlas-dev-look', 'atlas-dev-css'].forEach(function (k) { put(k, null); });
      return;
    }
    if (!st) { st = document.createElement('style'); st.id = 'm2-dev-look'; document.head.appendChild(st); }
    st.textContent = cssOf(name, lk);
    document.documentElement.setAttribute('data-look', name);
    put('atlas-dev-look', name); put('atlas-dev-css', st.textContent);
  }
  function use(name) {   // switch to a look ('' the page as it is); the one before is kept for the flip key
    var was = current();
    if (name === was && !draft()) { draw(); return; }
    var lk = name ? find(name) : null;
    if (name && !lk) return;
    if (name !== was) put('atlas-dev-flip', was || '-');
    put('atlas-dev-draft', null);
    apply(name, lk);
    draw();
  }
  function flip() { var b = get('atlas-dev-flip'); if (b === null) return; use(b === '-' ? '' : b); }
  function pageLook() {   // the page as it is, as a look: the default look's values (dark block too), else those read now
    var d = deflt(); if (d) return { values: clone(d.values), dark: clone(d.dark) };
    var out = {}; names.forEach(function (r) { if (!r.byTheme) (out[r.scope] = out[r.scope] || {})[r.name] = base(r.scope, r.name, r.fallback); });
    return { values: out, dark: {} };
  }
  function change(sc, n, v, toDark) {   // a value changed in the panel: a draft over the look in force (or over the page's own)
    if (toDark === undefined) toDark = dark() && !isSize(sc, n);
    var name = current() || 'draft', lk = find(name), p = pageLook(), d = draft() || { of: name, values: clone(lk ? lk.values : p.values), dark: clone(lk ? lk.dark : p.dark) };
    var blk = toDark ? d.dark : d.values;
    (blk[sc] = blk[sc] || {})[n] = v;
    d.of = name;
    put('atlas-dev-draft', JSON.stringify(d));
    apply(name, d);
    draw();
  }
  function saveAs(nameGiven) {
    var n = slug(nameGiven || prompt('Name of the new look (letters, digits, dashes). It is kept in this browser only.', current() ? current() + '-2' : 'new-look'));
    if (!n) return;
    if (files[n]) { alert('A look file is named ' + n + ': choose another name.'); return; }
    var s = saved(), now = lookNow() || pageLook(), from = current();
    // a new look's dark block: the look's own, else the default's, untouched; work on a light theme never changes the dark ones
    s[n] = { values: clone(now.values), dark: clone(now.dark && Object.keys(now.dark).length ? now.dark : pageLook().dark), about: 'saved in this browser ' + new Date().toISOString().slice(0, 10) + (from ? ', from ' + from : '') };
    put('atlas-dev-looks', JSON.stringify(s));
    put('atlas-dev-draft', null);
    use(n);
    if (!nameGiven && confirm('Saved in this browser only: another browser, a private window or cleared site data will not have it.\nExport it as a file now?')) exportFile();
  }
  function remove(n) { var s = saved(); delete s[n]; put('atlas-dev-looks', JSON.stringify(s)); if (current() === n) use(''); else draw(); }
  function exportFile() {
    var lk = find(current()), now = lookNow() || pageLook(), name = current() || 'page';
    var text = fileOf({ name: name, about: (lk && lk.about) || '', values: now.values, dark: now.dark });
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
        var s = saved(); s[n] = { values: lk.values, dark: Object.keys(lk.dark).length ? lk.dark : pageLook().dark, about: lk.about || 'imported ' + f.name };
        put('atlas-dev-looks', JSON.stringify(s)); use(n);
      }, function (e) { failed('dev/looks.js import', e); });
    };
    i.click();
  }
  // contrast (WCAG 2): the value against the ground it is drawn on
  function rgb(v) {
    var s = document.createElement('span'); s.style.color = v; s.style.display = 'none'; (panel || document.body).appendChild(s);
    var c = getComputedStyle(s).color; s.remove();
    var m = c.match(/[\d.]+/g); return m && m.length >= 3 ? { r: +m[0], g: +m[1], b: +m[2], a: m.length > 3 ? +m[3] : 1 } : null;
  }
  function lum(c) { var f = function (x) { x /= 255; return x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4); }; return 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b); }
  function ground(e) {   // the first background under an element that is not see-through
    for (; e && e.nodeType === 1; e = e.parentElement) { var c = rgb(getComputedStyle(e).backgroundColor); if (c && c.a > 0.5) return c; }
    return { r: 255, g: 255, b: 255, a: 1 };
  }
  function groundOf(r) {
    var p = r.probe && r.probe.split('|')[0], e = null;
    try { e = p && document.querySelector(p.replace(/:hover/g, '')); } catch (x) { failed('dev/looks.js groundOf', x); }
    return ground(e || scopeEl(r.scope === ':root' ? '#m2-setwin' : r.scope) || document.body);
  }
  function contrast(v, g) { var c = rgb(v); if (!c) return 0; var a = lum(c), b = lum(g); return Math.round((Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05) * 100) / 100; }
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; }
  function where(sc) { return sc === ':root' ? '' : sc === '#m2-setwin' ? 'Settings' : sc === '#m2-editwin' ? 'Edit window' : 'Settings and Edit'; }
  function hex(v) {
    var m = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(v);
    if (m) { var h = m[1]; return '#' + (h.length === 3 ? h.replace(/./g, '$&$&') : h).toLowerCase(); }
    var c = /^rgba?\(/.test(v) && rgb(v);
    return c ? '#' + [c.r, c.g, c.b].map(function (x) { return ('0' + Math.round(x).toString(16)).slice(-2); }).join('') : '';
  }
  function drawLooks(box) {
    var now = current(), d = draft();
    box.appendChild(el('div', 'm2-ui-note m2-dev-theme', 'Theme: ' + themeName().replace(/\s*\(default\)$/, '') + ', chosen in Settings. A look never changes it; ' + (dark() ? 'on this dark theme the panel shows and edits the look\'s dark block.' : 'on Dark a look draws its dark block.')));
    var line = function (name, label, note) {
      var b = el('button', 'm2-ui-radio' + (now === name ? ' m2-on' : ''), label); b.type = 'button'; b.dataset.look = name;
      b.addEventListener('click', function () { use(name); });
      var r = el('div', 'm2-dev-row'); r.appendChild(b); if (note) r.appendChild(el('span', 'm2-ui-note', note));
      return r;
    };
    box.appendChild(line('', 'None', 'the page as it is'));
    looks().forEach(function (l) {
      var r = line(l.name, l.name + (now === l.name && d ? ' (changed)' : ''), l.here ? 'in this browser' : l.end === 'default' ? 'the default, written out' : 'until ' + l.end);
      if (l.here) { var x = el('button', 'm2-ui-quiet', 'delete'); x.type = 'button'; x.addEventListener('click', function () { if (confirm('Delete the look ' + l.name + ' from this browser?')) remove(l.name); }); r.appendChild(x); }
      box.appendChild(r);
    });
    var f = get('atlas-dev-flip');
    box.appendChild(el('div', 'm2-ui-note m2-dev-gap', f === null ? 'Ctrl+Shift+L flips between the last two looks, once you have chosen two.' : 'Ctrl+Shift+L flips: ' + (now || 'None') + ' and ' + (f === '-' ? 'None' : f) + '.'));
  }
  function drawValues(box) {
    var now = current(), lk = lookNow(), onDark = dark(), role = '';
    if (onDark) box.appendChild(el('div', 'm2-ui-note', 'Dark block: colours changed here reach Dark only; sizes are one for every theme.'));
    names.forEach(function (r) {
      if (r.role !== role) {
        role = r.role; box.appendChild(el('div', 'm2-ui-label m2-dev-kind', role));
        if (roles[role]) box.appendChild(el('div', 'm2-ui-note m2-dev-where', roles[role]));
      }
      var toDark = onDark && r.role !== 'sizes', blk = lk ? (toDark ? lk.dark : lk.values) : null;
      var mine = blk && blk[r.scope] && blk[r.scope][r.name] !== undefined, was = base(r.scope, r.name, r.fallback);
      var val = mine ? blk[r.scope][r.name] : read(r.scope, r.name, r.fallback) || was;
      var line = el('div', 'm2-dev-val'), lab = el('span', 'm2-dev-name', r.name.replace(/^--m2-/, '') + (where(r.scope) ? ' · ' + where(r.scope) : ''));
      lab.title = r.what + (r.scope !== ':root' ? ' (set on ' + r.scope + ')' : '') + (r.byTheme ? '; each theme has its own, a look sets one for all light themes' : '');
      line.dataset.name = r.name; line.dataset.scope = r.scope;
      line.appendChild(lab);
      var h = r.role !== 'sizes' && hex(val);
      if (h) {
        var c = el('input'); c.type = 'color'; c.value = h; c.title = r.name;
        c.addEventListener('input', function () { change(r.scope, r.name, c.value, toDark); });
        line.appendChild(c);
        if (r.floor) {
          var k = contrast(val, groundOf(r)), fl = parseFloat(r.floor), q = el('span', 'm2-dev-cr' + (k < fl ? ' m2-dev-low' : ''), k.toFixed(1) + ':1');
          q.title = 'contrast against the ground it is drawn on; the floor ' + r.floor + ':1 (' + (fl >= 4.5 ? 'text, WCAG 1.4.3' : 'control edges and signs, WCAG 1.4.11') + ')' + (k < fl ? ': under it' : '');
          q.dataset.ratio = k; q.dataset.floor = fl;
          line.appendChild(q);
        }
      }
      var t = el('input', 'm2-dev-field'); t.type = 'text'; t.value = val; t.spellcheck = false; t.dataset.name = r.name; t.dataset.scope = r.scope;
      t.addEventListener('change', function () { if (t.value.trim()) change(r.scope, r.name, t.value.trim(), toDark); });
      line.appendChild(t);
      if (now && val.replace(/\s+/g, '') !== was.replace(/\s+/g, '')) line.classList.add('m2-dev-diff');
      box.appendChild(line);
    });
    box.appendChild(el('div', 'm2-ui-note m2-dev-gap', 'Floors: 4.5:1 for text (WCAG 1.4.3), 3:1 for control edges and signs (WCAG 1.4.11); a figure in red is under its floor.'));
    var acts = el('div', 'm2-dev-acts');
    [['Save as new look', function () { saveAs(); }], ['Export file', exportFile], ['Import file', importFile]].forEach(function (a) {
      var b = el('button', 'm2-ui-text', a[0]); b.type = 'button'; b.addEventListener('click', a[1]); acts.appendChild(b);
    });
    if (draft()) { var u = el('button', 'm2-ui-text', 'Undo changes'); u.type = 'button'; u.addEventListener('click', function () { put('atlas-dev-draft', null); apply(now === 'draft' ? '' : now, find(now)); draw(); }); acts.appendChild(u); }
    box.appendChild(acts);
    box.appendChild(el('div', 'm2-ui-note m2-dev-here', 'Saved looks are kept in this browser only: Export keeps one as a file.'));
  }
  function drawRecipe(box) {   // what the look in force changes against the default look, by role, light and dark
    var now = current(), d = deflt(), v = lookNow();
    if (!now || !v) { box.appendChild(el('div', 'm2-ui-note', 'Choose a look to see what it changes against the default (' + (d ? d.name : 'none') + ').')); return; }
    var dv = d || pageLook(), n = 0, role = '';
    names.forEach(function (r) {
      [['values', ''], ['dark', ' (dark)']].forEach(function (k) {
        var a = ((dv[k[0]] || {})[r.scope] || {})[r.name], b = ((v[k[0]] || {})[r.scope] || {})[r.name];
        if (b === undefined || a === b) return;
        if (r.role !== role) { role = r.role; box.appendChild(el('div', 'm2-ui-label m2-dev-kind', role)); }
        var line = el('div', 'm2-dev-rec'); line.textContent = r.name + (where(r.scope) ? ' (' + where(r.scope) + ')' : '') + k[1] + ': ' + (a || (r.byTheme ? 'the theme\'s' : 'not set')) + ' → ' + b;
        line.title = r.what; box.appendChild(line); n++;
      });
    });
    if (!n) box.appendChild(el('div', 'm2-ui-note', now + ': the same values as the default (' + (d ? d.name : 'the page') + ').'));
    var lk = find(now), how = el('div', 'm2-ui-note m2-dev-gap');
    if (lk && !lk.here && !draft() && lk.end !== 'default') how.textContent = 'Make it the default: from viewer/, node tests/looks.js adopt ' + now + ' --write, then commit (it adds Fresh\'s catch-up row).';
    else if (lk && lk.end === 'default') how.textContent = now + ' is the default.';
    else how.textContent = 'Make it the default: Export file, then from viewer/, node tests/looks.js add <file> and node tests/looks.js adopt <look> --write.';
    box.appendChild(how);
  }
  // the panels' default widths, apart from looks: a look never moves them
  function widthsNow() { var w = json('atlas-dev-widths'); return { l: (w && w.l) || cfg.listW, r: (w && w.r) || cfg.infoW, kept: !!w }; }
  function setWidths(l, r) {
    var st = document.getElementById('m2-dev-widths');
    if (l === null) { if (st) st.remove(); put('atlas-dev-widths', null); put('atlas-dev-wcss', null); window.dispatchEvent(new Event('resize')); draw(); return; }
    l = Math.max(160, Math.min(600, Math.round(l))); r = Math.max(200, Math.min(480, Math.round(r)));
    if (!st) { st = document.createElement('style'); st.id = 'm2-dev-widths'; document.head.appendChild(st); }
    st.textContent = '.m2 { --m2-list-w: ' + l + 'px; --m2-info-w: ' + r + 'px; }';
    put('atlas-dev-widths', JSON.stringify({ l: l, r: r })); put('atlas-dev-wcss', st.textContent);
    window.dispatchEvent(new Event('resize'));
    var f = document.activeElement; if (!(f && f.closest && f.closest('#m2-dev .m2-dev-wrow'))) draw();   // the fields follow, unless one is in hand
  }
  function dragged() {   // a width dragged by hand, kept in this browser: it wins over the default
    var g = document.querySelector('.m2'); if (!g) return {};
    return { l: g.style.getPropertyValue('--m2-list-w'), r: g.style.getPropertyValue('--m2-info-w') };
  }
  function drawWidths(box) {
    var w = widthsNow(), dr = dragged();
    [['l', 'Left panel (the list)', 160, 600], ['r', 'Right panel (Edit, Settings)', 200, 480]].forEach(function (p) {
      var line = el('div', 'm2-dev-wrow'), lab = el('span', 'm2-dev-name', p[1]), s = el('input'), t = el('input', 'm2-dev-num');
      s.type = 'range'; s.min = p[2]; s.max = p[3]; s.value = w[p[0]]; t.type = 'number'; t.min = p[2]; t.max = p[3]; t.value = w[p[0]]; s.dataset.side = t.dataset.side = p[0];
      var go = function (v) { var n = widthsNow(); n[p[0]] = +v; setWidths(n.l, n.r); s.value = t.value = widthsNow()[p[0]]; };
      s.addEventListener('input', function () { t.value = s.value; go(s.value); });
      s.addEventListener('change', function () { draw(); });
      t.addEventListener('change', function () { go(t.value); draw(); });
      line.appendChild(lab); line.appendChild(s); line.appendChild(t);
      box.appendChild(line);
      var mine = dr[p[0]];
      if (mine) {
        var n = el('div', 'm2-ui-note m2-dev-drag', 'Your dragged width ' + mine + ' wins here. ');
        var f = el('button', 'm2-ui-quiet', 'forget it'); f.type = 'button';
        f.addEventListener('click', function () {
          var g = document.querySelector('.m2'), k = (p[0] === 'l' ? 'atlas-list-width:' : 'atlas-info-width:') + location.pathname;
          put(k, null); if (g) g.style.removeProperty(p[0] === 'l' ? '--m2-list-w' : '--m2-info-w'); window.dispatchEvent(new Event('resize')); draw();
        });
        n.appendChild(f); box.appendChild(n);
      }
    });
    if (w.kept) { var acts = el('div', 'm2-dev-acts'), b = el('button', 'm2-ui-text', 'Back to the page\'s'); b.type = 'button'; b.addEventListener('click', function () { setWidths(null); }); acts.appendChild(b); box.appendChild(acts); }
    box.appendChild(el('div', 'm2-ui-note m2-dev-gap', w.kept ? 'Make them the default: from viewer/, node tests/looks.js widths ' + w.l + ' ' + w.r + ' --write, then commit.' : 'The page\'s defaults: ' + cfg.listW + ' and ' + cfg.infoW + ' px, in px before the page\'s zoom.'));
  }
  function drawMenus(box) {   // the page's own editor of the right-click menus, drawn into the window
    if (window.m2Menus && window.m2Menus.mount) window.m2Menus.mount(box);
    else box.appendChild(el('div', 'm2-ui-note', 'This page has no right-click menus to arrange.'));
  }
  function lookParts(box) {   // Looks: the looks, the values of the one in force, what it changes
    [['Looks', drawLooks], ['Values', drawValues], ['What this look changes', drawRecipe]].forEach(function (s) {
      box.appendChild(el('div', 'm2-ui-head', s[0] === 'Values' ? 'Values of ' + (current() || 'the page') + (dark() ? ', dark block' : '') : s[0]));
      var b = el('div', 'm2-dev-sec'); b.dataset.sec = s[0]; box.appendChild(b);
      try { s[1](b); } catch (e) { failed('dev/looks.js section ' + s[0], e); b.textContent = 'This part failed: ' + e.message; }
    });
  }
  function widthParts(box) { var b = el('div', 'm2-dev-sec'); b.dataset.sec = 'Panel widths'; box.appendChild(b); drawWidths(b); }
  // Themes: which themes Settings offers to visitors (the page's m2Themes marks, written by node tests/looks.js themes),
  // each tried on or off here (atlas-dev-themes), and any theme shown, offered or not
  function themeTried() { return json('atlas-dev-themes') || {}; }
  // the order tried here (atlas-dev-theme-order, the keys in order; none kept while it is the release's)
  function themeOrder() { var o = json('atlas-dev-theme-order'); return Array.isArray(o) ? o : null; }
  function releaseOrder() { return (window.m2Themes || []).map(function (x) { return x[0]; }); }
  function setThemeOrder(keys, focus) {
    put('atlas-dev-theme-order', keys.join() === releaseOrder().join() ? null : JSON.stringify(keys));
    window.m2ThemeTool.refresh(); draw(true);
    if (focus) { var g = panel && panel.querySelector('.m2-dev-theme-row[data-theme="' + focus + '"] .m2-dev-grip'); if (g) g.focus(); }
  }
  var GRIP = '<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" fill="currentColor"><circle cx="9" cy="6" r="1.6"/><circle cx="15" cy="6" r="1.6"/><circle cx="9" cy="12" r="1.6"/><circle cx="15" cy="12" r="1.6"/><circle cx="9" cy="18" r="1.6"/><circle cx="15" cy="18" r="1.6"/></svg>';
  function themeGrip(box, r, t, keys) {   // the row's handle: dragged, the row follows the pointer among the others; the arrow keys move it by one
    var g = el('button', 'm2-ui-sign m2-ui-silent m2-dev-grip'); g.type = 'button'; g.innerHTML = GRIP;
    g.title = 'Move: drag, or the arrow keys'; g.setAttribute('aria-label', 'Move ' + t.name);
    g.m2Move = function (by) {   // the arrow keys (the window's listener below, before the page's own arrows)
      var i = keys.indexOf(t.key), j = i + by;
      if (j < 0 || j >= keys.length) return;
      var k = keys.slice(); k.splice(i, 1); k.splice(j, 0, t.key); setThemeOrder(k, t.key);
    };
    g.addEventListener('pointerdown', function (e) {
      if (e.button !== 0) return;
      e.preventDefault(); r.classList.add('m2-dev-drag');   // the document's listeners, as moving the row in the page would drop a pointer capture
      var move = function (ev) {
        var rows = Array.prototype.slice.call(box.querySelectorAll('.m2-dev-theme-row')).filter(function (x) { return x !== r; });
        var before = rows.filter(function (x) { var b = x.getBoundingClientRect(); return ev.clientY < b.top + b.height / 2; })[0];
        if (before) { if (r.nextSibling !== before) box.insertBefore(r, before); }
        else { var last = rows[rows.length - 1]; if (last && last.nextSibling !== r) box.insertBefore(r, last.nextSibling); }
      };
      var up = function () {
        document.removeEventListener('pointermove', move); document.removeEventListener('pointerup', up); document.removeEventListener('pointercancel', up);
        r.classList.remove('m2-dev-drag');
        var k = Array.prototype.map.call(box.querySelectorAll('.m2-dev-theme-row'), function (x) { return x.dataset.theme; });
        if (k.join() !== keys.join()) setThemeOrder(k);
      };
      document.addEventListener('pointermove', move); document.addEventListener('pointerup', up); document.addEventListener('pointercancel', up);
    });
    return g;
  }
  function drawThemes(box) {
    var T = window.m2ThemeTool; if (!T) { box.appendChild(el('div', 'm2-ui-note', 'This page has no themes.')); return; }
    var now = T.now(), tried = themeTried(), list = T.list(), keys = list.map(function (t) { return t.key; }), order = themeOrder();
    box.appendChild(el('div', 'm2-ui-note', 'A theme ticked is offered in this browser\'s Settings; one not ticked is shown only from here. Settings lists them in this order: drag a row by its handle to move it.'));
    var rowsBox = el('div', 'm2-dev-theme-rows'); box.appendChild(rowsBox);
    list.forEach(function (t) {
      var r = el('div', 'm2-dev-row m2-dev-theme-row'), b = el('button', 'm2-ui-radio' + (now === t.key ? ' m2-on' : ''), t.name), lab = el('label', 'm2-dev-offer'), c = el('input');
      r.dataset.theme = t.key; b.type = 'button'; b.title = 'Show ' + t.name;
      b.addEventListener('click', function () { T.show(t.key); draw(true); });
      c.type = 'checkbox'; c.checked = t.offered; c.dataset.theme = t.key;
      c.addEventListener('change', function () {
        var m = themeTried(); if (c.checked === !t.off) delete m[t.key]; else m[t.key] = c.checked;
        put('atlas-dev-themes', Object.keys(m).length ? JSON.stringify(m) : null); T.refresh(); draw(true);
      });
      lab.appendChild(c); lab.appendChild(document.createTextNode(' offered in Settings'));
      r.appendChild(themeGrip(rowsBox, r, t, keys)); r.appendChild(b); r.appendChild(lab);
      if (typeof tried[t.key] === 'boolean') r.appendChild(el('span', 'm2-ui-note', 'tried here; the release: ' + (t.off ? 'not offered' : 'offered')));
      rowsBox.appendChild(r);
    });
    var ks = Object.keys(tried);
    if (order) {
      var names = {}; (window.m2Themes || []).forEach(function (x) { names[x[0]] = x[1]; });
      box.appendChild(el('div', 'm2-ui-note m2-dev-gap m2-dev-order', 'Order tried here; the release: ' + releaseOrder().map(function (k) { return names[k]; }).join(', ') + '.'));
    }
    if (ks.length || order) {
      var acts = el('div', 'm2-dev-acts'), back = el('button', 'm2-ui-text', 'Back to the release\'s'); back.type = 'button';
      back.addEventListener('click', function () { put('atlas-dev-themes', null); put('atlas-dev-theme-order', null); T.refresh(); draw(true); });
      acts.appendChild(back); box.appendChild(acts);
      box.appendChild(el('div', 'm2-ui-note m2-dev-gap', 'Make it the release: from viewer/, node tests/looks.js themes ' + ks.map(function (k) { return k + '=' + (tried[k] ? 'on' : 'off'); }).concat(order ? ['order=' + keys.join(',')] : []).join(' ') + ' --write, then commit.'));
    } else box.appendChild(el('div', 'm2-ui-note m2-dev-gap', 'Not offered in the release: ' + (list.filter(function (t) { return t.off; }).map(function (t) { return t.name; }).join(', ') || 'none') + '.'));
  }
  tools.push(['Right-click menus', function () { return (window.m2Menus && window.m2Menus.about) || ''; }, drawMenus],
    ['Looks', function () { return 'Looks of the interface laid over the page, whatever the theme'; }, lookParts],
    ['Panel widths', function () { return 'The panels\' default widths tried, apart from looks'; }, widthParts],
    ['Themes', function () { return 'Which themes Settings offers; any theme shown from here'; }, drawThemes],
    ['GitHub reads', function () { return 'This visit\'s requests to GitHub by kind, and what is left of the hour'; }, drawReads],
    ['Reloads', function () { return 'How a reload is shown in this browser'; }, drawReloads]);
  function drawReloads(box) {   // atlas-app.html top: html.m2-hold only where this key is '1', a tick kept in this browser
    var lab = el('label', 'm2-dev-offer'), c = el('input');
    c.type = 'checkbox'; c.checked = get('atlas-dev-smooth-reload') === '1';
    lab.title = 'The last page stays on screen as a static picture, not answering, until the new one is ready';
    c.addEventListener('change', function () { put('atlas-dev-smooth-reload', c.checked ? '1' : null); });
    lab.appendChild(c); lab.appendChild(document.createTextNode(' Static picture at reload up to 0.4 s'));
    box.appendChild(lab);
    box.appendChild(el('div', 'm2-ui-note m2-dev-gap', 'Off: no static picture, the page is shown as it is built. Takes effect at the next reload.'));
  }
  function drawReads(box) {   // core.js m2GhReads: counted against the hourly allowance, free (a 304), held (not sent in a wait)
    var d = window.m2GhReads ? window.m2GhReads() : null, tb = el('table', 'm2-dev-reads');
    if (!d) return box.appendChild(el('div', 'm2-ui-note', 'Not known on this page (no editor).'));
    box.appendChild(el('div', 'm2-ui-note', d.left ? d.left.remaining.toLocaleString('en-US') + ' of ' + d.left.limit.toLocaleString('en-US') + ' left this hour, back at ' + d.left.reset : 'Nothing asked of GitHub yet.'));
    var ks = Object.keys(d.reads).sort(function (a, b) { return d.reads[b].counted - d.reads[a].counted; }), sum = { counted: 0, free: 0, held: 0 };
    var row = function (c) { var tr = el('tr'); c.forEach(function (x) { tr.appendChild(el('td', '', String(x))); }); tb.appendChild(tr); };
    row(['Kind', 'Counted', 'Free (304)', 'Held']);
    ks.forEach(function (k) { var r = d.reads[k]; sum.counted += r.counted; sum.free += r.free; sum.held += r.held; row([k, r.counted, r.free, r.held]); });
    row(['All', sum.counted, sum.free, sum.held]);
    box.appendChild(tb);
    var again = el('button', 'm2-ui-btn', 'Read again'); again.onclick = function () { box.innerHTML = ''; drawReads(box); }; box.appendChild(again);
  }
  // the window's frame and text: the About this map window's (#m2-textwin), two thirds of its width
  var STYLE = '#m2-dev { position: fixed; top: 16px; left: 40%; z-index: 100000; width: 640px; height: 600px; box-sizing: border-box; display: flex; flex-direction: column;'
    + ' background: var(--m2-view-bg, var(--m2-bg)); border: var(--m2-hair, 1px) solid var(--m2-frame, var(--m2-line)); border-radius: 10px; box-shadow: 0 8px 32px #0000002e;'
    + ' font-size: 16px; line-height: 1.4; color: var(--m2-text-soft); --m2-type: 14px; }'
    + ' #m2-dev[hidden] { display: none; } #m2-dev:focus { outline: none; }'
    + ' #m2-dev.m2-dev-shut { height: auto !important; }'
    + ' #m2-dev .m2-dev-top { position: relative; display: flex; align-items: center; gap: 14px; cursor: move; padding: 20px 64px 12px 28px; flex: none; user-select: none; }'
    + ' #m2-dev.m2-dev-shut .m2-dev-top { padding-bottom: 16px; }'
    + ' #m2-dev .m2-dev-top .m2-dev-title { font-size: 22px; font-weight: 400; line-height: 1.25; color: var(--m2-text); margin: 0; }'
    + ' #m2-dev .m2-dev-top select { cursor: pointer; font-size: 14px; height: 26px; }'
    + ' #m2-dev .m2-dev-top .m2-ui-close { position: absolute; top: 23px; right: 14px; padding: 4px; }'
    + ' #m2-dev .m2-dev-fold { position: absolute; top: 23px; right: 40px; width: 20px; height: 20px; padding: 0; border: 0; background: none; color: var(--m2-sign); cursor: pointer; font-size: 13px; line-height: 20px; }'
    + ' #m2-dev .m2-dev-body { flex: 1 1 auto; display: flex; flex-direction: column; overflow: auto; overscroll-behavior: contain; padding: 0 28px 24px; min-height: 0; }'
    + ' #m2-dev .m2-dev-body[data-tool="Right-click menus"] { overflow: hidden; padding-bottom: 12px; }'
    + ' #m2-dev.m2-dev-shut .m2-dev-body { display: none; }'
    + ' #m2-dev .m2-dev-row { display: flex; align-items: center; gap: 8px; margin: 3px 0; }'
    + ' #m2-dev .m2-dev-kind { margin: 10px 0 0; }'
    + ' #m2-dev .m2-dev-where { margin: 0 0 2px; }'
    + ' #m2-dev .m2-dev-gap { margin-top: 8px; }'
    + ' #m2-dev .m2-dev-val, #m2-dev .m2-dev-wrow { display: flex; align-items: center; gap: 8px; margin: 3px 0; padding: 0 4px; border-radius: var(--m2-radius); }'
    + ' #m2-dev .m2-dev-val.m2-dev-diff { background: var(--m2-soft); }'
    + ' #m2-dev .m2-dev-name { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: var(--m2-ed-name, #5f6368); font-size: var(--m2-type); }'
    + ' #m2-dev .m2-dev-cr { flex: none; width: 44px; text-align: right; font-variant-numeric: tabular-nums; color: var(--m2-ed-name, #5f6368); font-size: var(--m2-type); }'
    + ' #m2-dev .m2-dev-cr.m2-dev-low { font-weight: 600; }'
    + ' #m2-dev input[type="color"] { flex: none; width: 26px; height: 22px; padding: 0; border: var(--m2-hair, 1px) solid var(--m2-frame); border-radius: 3px; background: none; }'
    + ' #m2-dev .m2-dev-field { flex: none; width: 110px; height: 24px; box-sizing: border-box; padding: 0 6px; font: inherit; font-size: var(--m2-type); border: var(--m2-hair, 1px) solid var(--m2-dd-edge, var(--m2-button)); border-radius: var(--m2-radius-button); }'
    + ' #m2-dev .m2-dev-wrow input[type="range"] { flex: none; width: 160px; }'
    + ' #m2-dev .m2-dev-num { flex: none; width: 64px; height: 24px; box-sizing: border-box; font: inherit; font-size: var(--m2-type); }'
    + ' #m2-dev .m2-dev-acts { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 10px; }'
    + ' #m2-dev .m2-dev-theme-row { gap: 16px; margin: 6px 0; }'
    + ' #m2-dev .m2-dev-theme-row.m2-dev-drag { background: var(--m2-soft); border-radius: var(--m2-radius); }'
    + ' #m2-dev .m2-dev-grip { cursor: grab; touch-action: none; color: var(--m2-sign); }'
    + ' #m2-dev .m2-dev-drag .m2-dev-grip { cursor: grabbing; }'
    + ' #m2-dev .m2-dev-theme-row .m2-ui-radio { min-width: 190px; font-size: var(--m2-type); }'
    + ' #m2-dev .m2-dev-offer { display: inline-flex; align-items: center; gap: 4px; font-size: var(--m2-type); color: var(--m2-text-soft); cursor: pointer; }'
    + ' #m2-dev .m2-dev-rec { margin: 2px 0; color: var(--m2-text-soft); font-size: var(--m2-type); }'
    + ' #m2-dev .m2-ui-head { font-size: 16px; margin: 16px 0 6px; }'
    + ' #m2-dev .m2-dev-body > .m2-ui-head:first-child { margin-top: 4px; }'
    // the menus tool: its list and the menu side by side, the other menus under the menu; the editor's words at the window's sizes
    + ' #m2-dev .m2-me-nav { width: 230px; padding: 0; }'
    + ' #m2-dev .m2-me-h { margin: 0 12px 6px 0; font-size: 14px; }'
    + ' #m2-dev .m2-me-pickmenu { padding: 4px 12px 4px 8px; font-size: 14px; }'
    + ' #m2-dev .m2-me-mhead, #m2-dev .m2-me-n { font-size: 12px; }'
    + ' #m2-dev .m2-me-stage { padding-top: 0; }'
    + ' #m2-dev .m2-me-name, #m2-dev .m2-me-say, #m2-dev .m2-me-btn { font-size: 14px; }'
    + ' #m2-dev .m2-me-name { margin: 0 0 8px; }'
    + ' @media (max-width: 700px) { #m2-dev .m2-me-nav { width: auto; } #m2-dev .m2-me-stage { padding-left: 0; } }'
    // the window's own text in the theme's greys (root level, so readable on Dark too), never a look's
    + ' #m2-dev :is(.m2-ui-title, .m2-ui-head) { color: var(--m2-text); }'
    + ' #m2-dev .m2-ui-label { color: var(--m2-text-soft); font-weight: 600; }'
    + ' #m2-dev :is(.m2-ui-note, .m2-dev-name, .m2-dev-cr) { color: var(--m2-muted); }'
    + ' #m2-dev .m2-dev-cr.m2-dev-low { color: var(--m2-error, #c62828); }';
  function body() { return panel && panel.querySelector('.m2-dev-body'); }
  function toolNow() { var t = get('atlas-dev-tool'); return tools.filter(function (x) { return x[0] === t; })[0] || tools[0]; }
  function setTool(name) {   // the tool shown, kept as the one used last
    if (!tools.some(function (x) { return x[0] === name; })) return;
    put('atlas-dev-tool', name === tools[0][0] ? null : name);
    draw(true);
  }
  function drawPick() {   // the drop-down at the top: one line per tool, the one shown chosen
    var sel = panel.querySelector('.m2-dev-tool'), t = toolNow();
    while (sel.firstChild) sel.removeChild(sel.firstChild);
    tools.forEach(function (x) { var o = el('option', null, x[0]); o.value = x[0]; o.title = x[1]() || ''; sel.appendChild(o); });
    sel.value = t[0]; sel.title = t[1]() || '';
  }
  function draw(fresh) {
    if (!panel) return;
    var b = body(), t = toolNow();
    drawPick();
    if (t[0] === 'Right-click menus' && !fresh && b.dataset.tool === t[0] && b.querySelector('.m2-me')) return;   // the menus tool draws itself
    var keep = b.dataset.tool === t[0] ? b.scrollTop : 0;
    if (window.m2Menus && window.m2Menus.unmount) window.m2Menus.unmount();
    while (b.firstChild) b.removeChild(b.firstChild);
    b.dataset.tool = t[0];
    try { t[2](b); } catch (e) { failed('dev/looks.js tool ' + t[0], e); b.textContent = 'This tool failed: ' + e.message; }
    b.scrollTop = keep;
  }
  function place() { return json('atlas-dev-place') || {}; }
  function keepPlace(p) { put('atlas-dev-place', JSON.stringify(Object.assign(place(), p))); }
  function fold(v) {   // folded to its title bar, or open again
    if (!panel) return;
    if (v === undefined) v = !panel.classList.contains('m2-dev-shut');
    panel.classList.toggle('m2-dev-shut', v); keepPlace({ shut: v });
    var f = panel.querySelector('.m2-dev-fold'); f.textContent = v ? '▸' : '▾'; f.title = v ? 'Unfold' : 'Fold to the title bar';
    settle();
  }
  function zoom() { return parseFloat(getComputedStyle(document.documentElement).zoom) || 1; }
  function frame() {   // [left, top, width, height]: the About this map window's place, two thirds of its width, centred on it
    var z = zoom(), r = cfg.rect && cfg.rect(), W = innerWidth / z, H = innerHeight / z;
    if (!r) r = [8, 16, Math.min(W - 16, 980), H - 28];
    var w = Math.max(Math.min(360, W - 16), Math.min(W - 16, Math.round(r[2] * 2 / 3)));
    return [Math.round(r[0] + (r[2] - w) / 2), r[1], w, r[3]];
  }
  function settle() {   // where About this map stands, unless it was moved; kept inside the window
    if (!panel) return;
    var p = place(), z = zoom(), f = frame();
    panel.style.width = f[2] + 'px'; panel.style.height = f[3] + 'px';
    if (p.x !== undefined) { panel.style.left = Math.max(0, Math.min(innerWidth / z - 60, p.x)) + 'px'; panel.style.top = Math.max(0, Math.min(innerHeight / z - 30, p.y)) + 'px'; }
    else { panel.style.left = f[0] + 'px'; panel.style.top = f[1] + 'px'; }
    if (p.x !== undefined) panel.style.height = Math.max(120, Math.min(f[3], innerHeight / z - 12 - parseFloat(panel.style.top))) + 'px';   // moved down: it still ends above the window's bottom
  }
  function open() {
    if (!panel) {
      var st = el('style'); st.id = 'm2-dev-style'; st.textContent = STYLE; document.head.appendChild(st);
      panel = el('div'); panel.id = 'm2-dev';
      var top = el('div', 'm2-dev-top'), t = el('div', 'm2-ui-title m2-dev-title', 'Developer'), pick = el('select', 'm2-dev-tool'), fd = el('button', 'm2-dev-fold', '▾'), x = el('button', 'm2-ui-close');
      pick.setAttribute('aria-label', 'Tool'); pick.addEventListener('change', function () { setTool(pick.value); });
      fd.type = 'button'; fd.title = 'Fold to the title bar'; fd.addEventListener('click', function () { fold(); });
      x.type = 'button'; x.title = 'Close (Ctrl+Shift+D)';
      x.innerHTML = '<svg viewBox="0 0 12 12"><path d="M2 2l8 8M10 2l-8 8"/></svg>';
      x.addEventListener('click', close);
      top.appendChild(t); top.appendChild(pick); top.appendChild(fd); top.appendChild(x); panel.appendChild(top); panel.appendChild(el('div', 'm2-dev-body'));
      top.addEventListener('dblclick', function (e) { if (!e.target.closest('button, select')) fold(); });
      window.addEventListener('resize', function () { if (panel && !panel.hidden) settle(); });
      top.addEventListener('mousedown', function (e) {   // moved by its title bar, the place kept
        if (e.target.closest('button, select')) return;
        var z = zoom(), r = panel.getBoundingClientRect(), dx = e.clientX - r.left, dy = e.clientY - r.top;
        var mv = function (m) { panel.style.left = Math.max(0, (m.clientX - dx) / z) + 'px'; panel.style.top = Math.max(0, (m.clientY - dy) / z) + 'px'; };
        var up = function () { document.removeEventListener('mousemove', mv); document.removeEventListener('mouseup', up); keepPlace({ x: parseFloat(panel.style.left), y: parseFloat(panel.style.top) }); };
        document.addEventListener('mousemove', mv); document.addEventListener('mouseup', up); e.preventDefault();
      });
      panel.tabIndex = -1;   // a press in it takes the focus, so the keys typed next are the window's, not the map's
      panel.addEventListener('pointerdown', function (e) { if (!e.target.closest('input, select, textarea, button, [tabindex]:not(#m2-dev)')) panel.focus({ preventScroll: true }); }, true);
      document.body.appendChild(panel);
      fold(!!place().shut);
    }
    panel.hidden = false; settle(); put('atlas-dev-open', '1'); draw(true);
  }
  function close() {
    if (!panel) return;
    panel.hidden = true; put('atlas-dev-open', null);
    if (window.m2Menus && window.m2Menus.unmount) window.m2Menus.unmount();
    var b = body(); while (b.firstChild) b.removeChild(b.firstChild); delete b.dataset.tool;
  }
  function toggle() { if (panel && !panel.hidden) close(); else open(); }
  function tsv(t) { return t.split('\n').filter(function (l) { return l.trim() && l[0] !== '#'; }).map(function (l) { return l.split('\t'); }).slice(1); }
  function fetchText(p) { return fetch(cfg.base + p + cfg.build, { cache: 'no-cache' }).then(function (r) { if (!r.ok) throw new Error(p + ': ' + r.status); return r.text(); }); }
  function load() {   // the names and the look files, read once
    return Promise.all([fetchText('looks/names.tsv'), fetchText('looks/index.tsv')]).then(function (a) {
      a[0].split('\n').forEach(function (l) { var m = /^#\s*role:\s*([^=]+?)\s*=\s*(.+)$/.exec(l); if (m) roles[m[1]] = m[2]; });
      names = tsv(a[0]).map(function (r) {
        var fb = r[4] || '', bt = /^by theme/.test(fb);
        return { name: r[0], scope: scopeOf(r[1]), role: r[2], what: r[3] || '', fallback: bt ? fb.replace(/^by theme\s*\(?|\)$/g, '').trim() : fb, byTheme: bt, probe: r[5] || '', floor: r[6] || '' };
      });
      var idx = tsv(a[1]);
      return Promise.all(idx.map(function (r) { return fetchText('looks/' + r[0] + '.css').then(function (t) { var lk = parse(t); lk.name = r[0]; lk.end = r[1]; lk.note = r[2] || ''; files[r[0]] = lk; return r[0]; }); }));
    }).then(function (ns) {
      order = ns;
      var now = current(), lk = now && find(now), d = draft();
      if (now && lk && !d) apply(now, lk);   // a look file changed since it was kept: its values of today
      // a theme switched in Settings: the panel follows (its name, the dark block)
      new MutationObserver(function () { if (panel && !panel.hidden) draw(); }).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    }).catch(function (e) { failed('dev/looks.js load', e); });
  }
  document.addEventListener('keydown', function (e) {
    if (e.ctrlKey && e.shiftKey && !e.metaKey && !e.altKey && e.code === 'KeyL') { e.preventDefault(); e.stopPropagation(); flip(); }
  }, true);
  window.addEventListener('keydown', function (e) {   // Esc closes the window, as every other, once nothing over it (a menu, a question, Gestures and keys) has taken the key
    if (e.key !== 'Escape' || e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey || !panel || panel.hidden) return;
    if ([].some.call(document.querySelectorAll('.m2-me-rowmenu, .m2-me-veil, .m2-cx'), function (m) { return m.getClientRects().length && (!panel.contains(m) || m.classList.contains('m2-me-rowmenu')); })) return;   // the menus tool's own card of a menu stays, not one over the page
    e.preventDefault(); close();
  });
  window.addEventListener('keydown', function (e) {   // a theme's handle focused: the arrow keys up and down move its row, not the map
    var g = document.activeElement;
    if (!g || !g.m2Move || e.ctrlKey || e.metaKey || e.altKey || (e.key !== 'ArrowUp' && e.key !== 'ArrowDown')) return;
    e.preventDefault(); e.stopImmediatePropagation(); g.m2Move(e.key === 'ArrowUp' ? -1 : 1);
  }, true);
  window.addEventListener('keydown', function (e) {   // a press in the window took the focus: the page's keys (E, S, the arrows, Delete, + and -) stay out until a press elsewhere; a field keeps its keys, and Esc, ?, undo and redo and the window's own keys pass
    var a = document.activeElement;
    if (!panel || panel.hidden || !a || !panel.contains(a) || /input|textarea|select/i.test(a.tagName) || a.isContentEditable) return;
    if (e.key === 'Escape' || (e.ctrlKey && e.shiftKey) || (e.key === '?' && !e.ctrlKey && !e.metaKey && !e.altKey)) return;
    if ((e.ctrlKey || e.metaKey) && !e.altKey && /^Key[ZY]$/.test(e.code || '')) return;
    e.stopPropagation();   // not the window's other listeners of this phase (a theme's handle, the menus tool), which come first in their own way
  }, true);
  window.M2Dev = {
    init: function (c) { cfg = Object.assign(cfg, c || {}); return ready || (ready = load()); },
    open: open, close: close, toggle: toggle, use: use, flip: flip, change: change, fold: fold, saveAs: saveAs,
    isOpen: function () { return !!(panel && !panel.hidden); },
    looks: function () { return looks().map(function (l) { return { name: l.name, end: l.end, here: !!l.here }; }); },
    look: function (n) { var l = find(n); return l ? clone(l) : null; },
    names: function () { return names.slice(); },
    current: current, read: read, base: base, parse: parse, fileOf: fileOf, cssOf: cssOf, contrast: contrast, themeName: themeName,
    widths: widthsNow, setWidths: setWidths,
    tool: function (n) { if (n === undefined) return toolNow()[0]; setTool(n); },
    tools: function () { return tools.map(function (x) { return x[0]; }); },
    section: function (title, drawIt) { tools.push([title, function () { return ''; }, drawIt]); draw(); }
  };
})();
