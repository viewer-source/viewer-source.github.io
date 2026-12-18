// Where the editor's messages are said, by what each does for the person (the Edit window says none of them):
// 1. a window (say.js), only where work is in danger or the person must act, once per cause while the cause lasts;
// 2. a red dot on the Edit button while a trouble lasts (a save failing, offline with changes waiting, the folder to
//    allow again); a press on the dot opens a window with the state now;
// 3. a short note by the pointer, gone in a few seconds, for one action not done;
// 4. nothing, for the routine and for refusals and cancels.
// Every message of 1 to 3 is kept in one list (Settings, Messages), with its time and map. The editor's warn() and
// quiet() (core.js) come here; the place of a text is found in PLACES, the one table.
import { choose } from './say.js';

// [the text's start or kind, place, cause]: a cause is the trouble a window or a dot stands for; the first match wins
function places() { return [
  // the person's own choice (Disconnect, a place chosen) or a cancel: nothing
  [/^No folder chosen|^Line not moved: |^Disconnected: /, 'none'],
  [/^GitHub refused the token/, 'win', 'token'],
  [/was changed in another tab|changed on GitHub since you opened it/, 'win', 'changed'],
  [/^Last change not kept in this browser|^Not kept in this browser\. /, 'win', 'kept'],
  [/^Saved, but the website is not updated/, 'win', 'build'],
  [/^Something went wrong/, 'win', 'fault'],
  [/ is still being built|^Default not kept/, 'note'],
  // the list's outcomes where information can be lost: edits not back after an undo of Restore example maps, a MINERVA zip
  // missing what the map holds
  [/^Restore (not )?undone|^(?:MINERVA zip|COMBINE archive) downloaded, with these changes/, 'win'],
  [/ cannot be edited| is not in this browser\. Open it once online|did not load|^Not drawn|^Map not read (from GitHub|again)|has unsaved changes/, 'win'],
  [/^Not saved|^Not on GitHub|^Not moved in the folder|not saved to the folder|not kept in this browser|not moved with its map|colours kept in this browser only|(renamed|moved|changed) in this browser only|[Nn]ot written to the SBGN-ML file/, 'mark', 'save'],
  [/./, 'note']
]; }
// causes let go by the next thing that works (quiet); the others by their own state (offline, folder, build) or, for
// the token and a fault, by the next thing that works too, their window not opened again in this visit (oneWin)
function passing(k) { return k === 'save' || k === 'changed' || k === 'kept' || k === 'token' || k === 'fault'; }
function oneWin(k) { return k === 'kept' || k === 'build' || k === 'folder' || k === 'token' || k === 'fault'; }
// the list's length; a text said again within AGAIN ms (a redraw saying it again) is not shown or listed again
var MAX, AGAIN, PLACES;
var ctx, log, causes, shownWin, once, current, waitNow, seen, dot, noteEl, noteTimer, px, py;
function ready() {
  if (ctx) return;
  MAX = 200; AGAIN = 3000; PLACES = places();
  ctx = { map: function () { return ''; }, allow: null, editing: function () { return false; } };
  log = []; causes = {}; shownWin = {}; once = {}; current = ''; waitNow = ''; seen = {}; dot = null; noteEl = null; px = py = null;
}

function place(t) { for (var i = 0; i < PLACES.length; i++) if (PLACES[i][0].test(t)) return { at: PLACES[i][1], cause: PLACES[i][2] }; }
function fresh(t) {   // not said in the last few seconds
  var now = Date.now(), was = seen[t];
  if (Object.keys(seen).length > 100) for (var k in seen) if (now - seen[k] > AGAIN) delete seen[k];
  seen[t] = now;
  return !was || now - was > AGAIN;
}
function keep(t, where) {
  log.push({ at: new Date(), map: ctx.map() || '', text: t, where: where });
  if (log.length > MAX) log.splice(0, log.length - MAX);
  listCount();
}

// c: { map(): the map's name, allow(): asks the browser to allow the folder again, editing(): the Edit window open }
export function msgSetup(c) {
  ready();
  for (var k in c) ctx[k] = c[k];
  document.addEventListener('pointermove', function (e) { px = e.clientX; py = e.clientY; }, true);
  document.addEventListener('pointerdown', function (e) { px = e.clientX; py = e.clientY; }, true);
  settingsRow();
  window.m2Messages = {   // read by the tests (tests/lib/messages.js), whatever place a message is shown in
    now: function () { return current; }, waiting: function () { return waitNow; },
    marks: function () { return Object.assign({}, causes); },
    list: function () { return log.map(function (e) { return { text: e.text, where: e.where, map: e.map }; }); },
    letGo: settle,
    say: say   // a text put through the table, as the editor's warn() does (tests/messages.js)
  };
}

// a fault or a change the person did not make, said in its place (core.js warn)
export function say(t) {
  ready();
  t = String(t);
  var p = place(t), again = t === current;
  current = t;
  if (p.at === 'none') return;
  if (p.at === 'note') { if (fresh(t)) { keep(t, 'note'); note(t); } return; }
  if (p.cause) { if (!again) markOn(p.cause, t, p.at === 'win'); }   // a trouble said again (each save) stays as it is
  else if (fresh(t)) { keep(t, 'window'); win(t); }
}
// the next thing worked (core.js quiet): what was said is let go, and the troubles that pass with it
export function settle() {
  ready();
  current = '';
  var gone = false;
  for (var k in causes) if (passing(k)) { delete causes[k]; delete shownWin[k]; gone = true; }
  if (gone) dotShow();
}
export function msgNow() { ready(); return current; }
// a trouble that lasts (cause), with its text: the dot while it lasts; asWin: its window once, the first time
export function markOn(cause, t, asWin) {
  ready();
  var was = causes[cause];
  causes[cause] = t;
  if (was !== t) keep(t, asWin ? 'window' : 'dot');
  if (asWin && !shownWin[cause] && !(oneWin(cause) && once[cause])) {
    shownWin[cause] = once[cause] = true;
    win(t, cause === 'folder');
  }
  dotShow();
}
export function markOff(cause) {
  ready();
  if (!(cause in causes)) return;
  delete causes[cause]; delete shownWin[cause];
  dotShow();
}
// the changes waiting and the passing lines (core.js waitShow): offline is a dot; a passing line a note while editing
export function sayWait(t) {
  ready();
  if (t === waitNow) return;
  waitNow = t || '';
  if (/^Offline/.test(waitNow)) markOn('offline', waitNow, false);
  else {
    markOff('offline');
    if (waitNow && fresh(waitNow)) { keep(waitNow, 'note'); if (ctx.editing()) note(waitNow, true); }
  }
}
// a window that is no fault (the first edit kept in this browser only), kept in the list: extra [{ word, key }]; resolves
// the key pressed
export function windowSay(t, extra, title, low) { ready(); keep(t, 'window'); return choose({ title: title, text: t, extra: extra, low: low }); }
// a line that tells what was done (no fault): a note, kept in the list
export function noteSay(t) { ready(); if (fresh(t)) { keep(t, 'note'); note(t, true); } }

function win(t, allow) {
  var extra = [];
  if (allow && ctx.allow) extra.push({ word: 'Allow', key: 'allow' });
  extra.push({ word: 'All messages', key: 'list' });
  return choose({ text: t, extra: extra }).then(answer);
}
function answer(k) {
  if (k === 'allow' && ctx.allow) ctx.allow();
  else if (k === 'list') showList();
}

// 2. the dot on the Edit button
function dotShow() {
  var ks = Object.keys(causes), eb = document.querySelector('#m2-rail .m2-ri[data-win="edit"]');
  if (!eb) return;
  if (!dot || !dot.isConnected) {
    dot = document.createElement('span');
    dot.className = 'm2-mdot'; dot.setAttribute('role', 'button'); dot.tabIndex = 0;
    dot.addEventListener('click', function (e) { e.stopPropagation(); e.preventDefault(); state(); });
    dot.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.stopPropagation(); e.preventDefault(); state(); } });
    eb.appendChild(dot);
  }
  dot.hidden = !ks.length;
  dot.title = ks.length ? (ks.length > 1 ? ks.length + ' problems: ' : '') + ks.map(function (k) { return causes[k]; }).join(' ') : '';
  dot.setAttribute('aria-label', 'Messages: ' + dot.title);
}
function state() {   // the window of the dot: every trouble now
  var ks = Object.keys(causes);
  if (!ks.length) return;
  var extra = [];
  if (causes.folder && ctx.allow) extra.push({ word: 'Allow', key: 'allow' });
  extra.push({ word: 'All messages', key: 'list' });
  choose({ title: 'Now', text: ks.map(function (k) { return causes[k]; }).join('\n\n'), extra: extra }).then(answer);
}

// 3. the note by the pointer
function note(t, plain) {
  if (!noteEl || !noteEl.isConnected) {
    noteEl = document.createElement('div');
    noteEl.className = 'm2-mnote'; noteEl.setAttribute('role', 'status');
    document.body.appendChild(noteEl);
  }
  noteEl.textContent = t;
  noteEl.classList.toggle('m2-mnote-plain', !!plain);
  noteEl.hidden = false;
  var w = window.innerWidth, h = window.innerHeight, r;
  var x = px != null ? px + 14 : w / 2 - 160, y = py != null ? py + 18 : 80;
  noteEl.style.left = '0px'; noteEl.style.top = '0px';
  r = noteEl.getBoundingClientRect();
  var z = parseFloat(getComputedStyle(document.documentElement).zoom) || 1;   // the page's zoom scales a fixed place; the pointer is on screen
  noteEl.style.left = Math.max(8, Math.min(x, w - r.width - 8)) / z + 'px';
  noteEl.style.top = Math.max(8, Math.min(y, h - r.height - 8)) / z + 'px';
  clearTimeout(noteTimer);
  noteTimer = setTimeout(function () { if (noteEl) noteEl.hidden = true; }, Math.min(8000, 4000 + 40 * t.length));
}

// the one list: Settings, Messages
function settingsRow() {
  var sw = document.getElementById('m2-setwin');
  if (!sw || sw.querySelector('.m2-set-msgs-go')) return;
  var d = sw.querySelector('.m2-set-msgs'), made = !d;   // the viewer's empty section, else one made here
  if (made) { d = document.createElement('div'); d.className = 'm2-set-msgs'; d.innerHTML = '<p class="m2-set-k">Messages</p>'; }
  d.insertAdjacentHTML('beforeend', '<div class="m2-set-row"><button type="button" class="m2-set-msgs-go" title="Everything the editor told you since this page was opened, with the time">Message history</button></div>');
  if (!sw.querySelector('.m2-set-folder')) (sw.querySelector('.m2-set-edit') || d).insertAdjacentHTML('beforeend', '<p class="m2-set-note m2-set-folder" hidden></p>');   // where changes are saved, under Editing
  d.querySelector('.m2-set-msgs-go').addEventListener('click', showList);
  d.hidden = false;
  if (!made) return;
  sw.appendChild(d);   // last, with the warnings
}
function listCount() {
  var b = document.querySelector('#m2-setwin .m2-set-msgs-go');
  if (b) b.textContent = log.length ? 'Message history (' + log.length + ')' : 'Message history';
}
// where changes are saved, said in Settings (a folder's name, or nothing)
export function sayFolder(fn) {
  var p = document.querySelector('#m2-setwin .m2-set-folder');
  if (!p) return;
  p.textContent = fn ? 'Saving to the folder ' + fn + '.' : '';
  p.hidden = !fn;
}
function two(n) { return (n < 10 ? '0' : '') + n; }
function showList() {
  var text = log.length ? log.slice().reverse().map(function (e) {
    return two(e.at.getHours()) + ':' + two(e.at.getMinutes()) + (e.map ? ', ' + e.map : '') + '\n' + e.text;
  }).join('\n\n') : 'No messages since this page was opened.';
  var extra = log.length ? [{ word: 'Clear', key: 'clear' }] : [];
  choose({ title: 'Messages', text: text, extra: extra }).then(function (k) {
    if (k === 'clear') { log = []; seen = {}; listCount(); }
  });
}
