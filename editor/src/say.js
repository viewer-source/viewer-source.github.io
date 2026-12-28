// The viewer's own message windows in place of the browser's alert() and confirm(), whose pop-up darkens the page: the
// in-page window of Disconnect and of the reconnect summary (.m2-ask in atlas-app.html), the page behind left as it is. One window per message; the page behind
// takes no keys while it is open; Esc, or a press beside it, answers no (OK for a message). A free window (choose with
// free, for a message that opens by itself) holds nothing: the page's keys and presses go on behind it.
// A browser driven by a test gets the browser's own alert and confirm, so the tests that answer those keep working,
// unless it sets atlas-say-test (tests/say-window.js), as atlas-where-test.
function native() { try { return !!navigator.webdriver && !localStorage.getItem('atlas-say-test'); } catch (e) { return false; } }
function esc(t) { return String(t).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
// o: { title, text (plain; a blank line starts a paragraph), yes: the button's word (OK by default), no: the other
// button's word, for a question, extra: [{ word, key }] buttons before them }; resolves true for yes, false for no, Esc
// or a press beside the window, an extra button's key
function win(o) {
  return new Promise(function (done) {
    var veil = document.createElement('div'), w = document.createElement('div'), was = document.activeElement, h = 'm2-say-h' + document.querySelectorAll('.m2-say').length;
    veil.className = 'm2-me-veil' + (o.low ? ' m2-say-low' : ''); w.className = 'm2-ask m2-say';   // low: at the foot of the page, so what it speaks of stays in view
    w.setAttribute('role', 'alertdialog'); w.setAttribute('aria-modal', 'true');
    if (o.title) w.setAttribute('aria-labelledby', h);
    w.innerHTML = (o.title ? '<h3 id="' + h + '">' + esc(o.title) + '</h3>' : '') +
      String(o.text || '').split(/\n\s*\n/).map(function (p) { return '<p>' + esc(p.trim()).replace(/\n/g, '<br>') + '</p>'; }).join('') +
      '<div class="m2-ask-row">' + (o.extra || []).map(function (x, i) { return '<button type="button" class="m2-ui-ask m2-say-x" data-x="' + i + '">' + esc(x.word) + '</button>'; }).join('') +
      (o.no ? '<button type="button" class="m2-ui-ask m2-say-no">' + esc(o.no) + '</button>' : '') +
      '<button type="button" class="m2-ui-ask m2-say-yes">' + esc(o.yes || 'OK') + '</button></div>';
    if (o.free) { veil.classList.add('m2-say-free'); w.setAttribute('aria-modal', 'false'); }
    veil.appendChild(w); document.body.appendChild(veil);
    var bs = [].slice.call(w.querySelectorAll('button')), yes = bs[bs.length - 1];
    var byKey = false;   // closed by a key: focus goes back with its ring; by a click or press: back without it, so the button that opened the window never keeps an outline
    var close = function (a) {
      if (!veil.isConnected) return;
      veil.remove(); window.removeEventListener('keydown', key, true);
      if (o.free) window.removeEventListener('hashchange', moved);
      if (was && was.isConnected && was.focus) {
        was.focus(byKey ? undefined : { focusVisible: false });
        if (!byKey && was.matches && was.matches(':focus-visible') && was.blur) was.blur();   // a browser without that option: no focus at all after a click
      }
      done(a);
    };
    var key = function (e) {   // Enter or Space press the focused button (the browser's own); Tab goes between the buttons
      if (o.free && e.key !== 'Escape' && !w.contains(document.activeElement)) return;   // the page's own keys go on (the arrows to the next map)
      if (o.free && e.key === 'Escape' && document.querySelectorAll('.m2-me-veil:not(.m2-say-free), .m2-cx').length) return;   // a window or menu over it takes its own Escape
      e.stopImmediatePropagation(); byKey = true;
      if (e.key === 'Escape') { e.preventDefault(); close(!o.no); }
      else if (e.key === 'Tab') { e.preventDefault(); var i = bs.indexOf(document.activeElement); bs[(i + (e.shiftKey ? bs.length - 1 : 1)) % bs.length].focus(); }
    };
    yes.addEventListener('click', function () { close(true); });
    if (o.no) w.querySelector('.m2-say-no').addEventListener('click', function () { close(false); });
    w.querySelectorAll('.m2-say-x').forEach(function (b) { b.addEventListener('click', function () { close(o.extra[+b.getAttribute('data-x')].key); }); });
    w.addEventListener('pointerdown', function () { byKey = false; });
    veil.addEventListener('pointerdown', function (e) { if (e.target === veil) { byKey = false; close(!o.no); } });
    window.addEventListener('keydown', key, true);
    // free: the page stays in use behind it (CSS .m2-say-free lets presses through); a press beside it closes it and goes
    // on to what it was on, and another map shown closes it, as it spoke of the map before
    var beside = function () { was = null; close(!o.no); };   // told by the page's first press listener (atlas-app.html), before the editor's own stop the press
    var at = location.hash, moved = function () { if (location.hash !== at) { was = null; close(!o.no); } };
    if (o.free) { veil.addEventListener('m2-beside', beside); window.addEventListener('hashchange', moved); }
    else yes.focus();
  });
}
// a message with one OK, in place of alert(): resolves when it is closed
export function tell(text, title) {
  if (native()) { alert(text); return Promise.resolve(true); }
  return win({ title: title, text: text });
}
// a question in place of confirm(): o { title, text, yes, no }; resolves true or false
export function ask(o) {
  if (native()) return Promise.resolve(confirm(o.text));
  return win({ title: o.title, text: o.text, yes: o.yes, no: o.no || 'Cancel' });
}
// a message with buttons of its own beside OK (msgs.js: Allow, All messages): resolves the key pressed, true for
// OK; a browser driven by a test gets none (resolved OK at once): its tests read the message in the list (msgs.js)
export function choose(o) {
  if (native()) return Promise.resolve(true);
  return win({ title: o.title, text: o.text, extra: o.extra, yes: o.yes, low: o.low, free: o.free });
}
