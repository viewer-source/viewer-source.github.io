// Frames of a gesture as the screen showed them, and what they are measured for. It follows the frame recorder of the
// second editor's video tests, with four changes for this editor: record() waits for o.until (a condition: the map
// drawn) before it waits for the screen to settle, so a page load can be the gesture (the screencast started on a blank
// page records the first open from its first painted frame); it returns tStart, the gesture's start on the epoch clock
// the frames' times use (performance.timeOrigin is on it too); strip() draws a row of frames into one PNG for the book;
// and a page busy with script (no frames painted) is never taken as settled.
// Chromium's screencast (CDP Page.startScreencast) is used, not Playwright's recordVideo: the screencast
// hands over every frame the compositor paints, with its time, so a blink of one frame (16 ms) is caught; recordVideo is
// the same stream re-encoded to VP8 at a fixed 25 frames a second, which drops or doubles frames and smears edges with
// its compression, so a one-frame blank can fall between two of its frames and a small move reads as noise. The clips
// for the book are made from the same frames (clip()), so what is shown is what was measured.
//   var F = require('./lib/frames.js');
//   var rec = await F.record(page, async function () { ...gesture... }, { settle: 500 })   -> { frames: [{ t, jpg }], w, h, scale }
//   var m = await F.measure(helperPage, rec, { regions: { map: rect, panel: rect }, patch: rect | area: rect })   (area: the patch of most ink in it)
//     -> per frame: ink, bg, dEnd, dStart per region; shift [dx, dy] of the patch (CSS px) against frame 0, its score
//   F.blank(m, 'map'), F.unsettled(m, 'panel'), F.moved(m, px[, endOnly]), F.flash(m, 'map'), F.behind(m, 'now', 'was'[, endOnly, now0, was0])   -> null or { frame, why }
//   F.clip(rec, file)   -> writes an mp4 of the frames at their own times (ffmpeg), for the book
var fs = require('fs'), os = require('os'), path = require('path'), cp = require('child_process');

exports.record = async function (page, gesture, o) {
  o = o || {};
  var vp = page.viewportSize(), cdp = await page.context().newCDPSession(page), frames = [], last = Date.now();
  cdp.on('Page.screencastFrame', function (f) {
    frames.push({ t: f.metadata.timestamp * 1000, jpg: Buffer.from(f.data, 'base64') }); last = Date.now();
    cdp.send('Page.screencastFrameAck', { sessionId: f.sessionId }).catch(function () {});
  });
  var W = o.width || 700;
  await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 90, maxWidth: W, maxHeight: Math.round(W * vp.height / vp.width), everyNthFrame: 1 });
  // the first frame is the state before the gesture: the screencast sends one at its start; wait for it
  var t0 = Date.now(); while (!frames.length && Date.now() - t0 < 3000) await page.waitForTimeout(30);
  await page.waitForTimeout(o.before || 250);
  var n0 = frames.length, tStart = Date.now();
  await gesture();
  // settled: no new frame for o.settle ms (and at most o.max ms)
  var end = Date.now() + (o.max || 4000); last = Date.now();
  if (o.until) { while (Date.now() < end && !(await o.until().catch(function () { return false; }))) await page.waitForTimeout(40); last = Date.now(); }
  while (Date.now() < end && Date.now() - last < (o.settle || 500)) await page.waitForTimeout(40);
  // a page busy with script paints nothing and would read as settled: settled only once it draws a frame again and
  // then stays still for o.settle ms
  for (var k = 0; k < 20 && Date.now() < end; k++) {
    var n1 = frames.length;
    await page.evaluate(function () { return new Promise(function (r) { requestAnimationFrame(function () { r(); }); }); }).catch(function () {});
    if (frames.length === n1 && Date.now() - last >= (o.settle || 500)) break;
    while (Date.now() < end && Date.now() - last < (o.settle || 500)) await page.waitForTimeout(40);
  }
  await cdp.send('Page.stopScreencast').catch(function () {});
  await cdp.detach().catch(function () {});
  // the frames from the last one before the gesture on: index 0 is the state the gesture starts from
  var fr = frames.slice(Math.max(0, n0 - 1));
  return { frames: fr, vw: vp.width, vh: vp.height, scale: W / vp.width, tStart: tStart };
};

// Each frame decoded in a helper page (a canvas) and measured there: no image module needed in node.
exports.measure = async function (hp, rec, o) {
  var out = [];
  var regions = o.regions || {}, patch = o.patch || null, s = rec.scale;
  var R = {}; Object.keys(regions).forEach(function (k) { var r = regions[k]; if (r) R[k] = { x: Math.round(r.x * s), y: Math.round(r.y * s), w: Math.max(1, Math.round(r.width * s)), h: Math.max(1, Math.round(r.height * s)) }; });
  var A = o.area && { x: Math.round(o.area.x * s), y: Math.round(o.area.y * s), w: Math.round(o.area.width * s), h: Math.round(o.area.height * s) };
  var P = patch && { x: Math.round(patch.x * s), y: Math.round(patch.y * s), w: Math.round(patch.width * s), h: Math.round(patch.height * s) };
  var b64 = rec.frames.map(function (f) { return f.jpg.toString('base64'); });
  var res = await hp.evaluate(async function (a) {
    async function grey(src) {
      var im = new Image(); im.src = 'data:image/jpeg;base64,' + src; await im.decode();
      var c = document.createElement('canvas'); c.width = im.width; c.height = im.height;
      var x = c.getContext('2d'); x.drawImage(im, 0, 0);
      var d = x.getImageData(0, 0, c.width, c.height).data, g = new Float32Array(c.width * c.height), rgb = new Uint8Array(c.width * c.height * 3);
      for (var i = 0, j = 0; i < d.length; i += 4, j++) { g[j] = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]; rgb[j * 3] = d[i]; rgb[j * 3 + 1] = d[i + 1]; rgb[j * 3 + 2] = d[i + 2]; }
      return { w: c.width, h: c.height, g: g, rgb: rgb };
    }
    function clampR(r, im) { var x = Math.max(0, r.x), y = Math.max(0, r.y); return { x: x, y: y, w: Math.max(1, Math.min(im.w, r.x + r.w) - x), h: Math.max(1, Math.min(im.h, r.y + r.h) - y) }; }
    // the region's background: its most common colour (quantised); ink: the share of pixels far from it
    function bgInk(im, r) {
      r = clampR(r, im); var cnt = {}, best = null, bn = 0;
      for (var y = r.y; y < r.y + r.h; y += 2) for (var x = r.x; x < r.x + r.w; x += 2) {
        var k = (x + y * im.w) * 3, q = (im.rgb[k] >> 4) + ',' + (im.rgb[k + 1] >> 4) + ',' + (im.rgb[k + 2] >> 4);
        cnt[q] = (cnt[q] || 0) + 1; if (cnt[q] > bn) { bn = cnt[q]; best = q; }
      }
      var b = best.split(',').map(function (v) { return v * 16 + 8; }), bl = 0.299 * b[0] + 0.587 * b[1] + 0.114 * b[2], ink = 0, n = 0;
      for (y = r.y; y < r.y + r.h; y += 2) for (x = r.x; x < r.x + r.w; x += 2) { n++; if (Math.abs(im.g[x + y * im.w] - bl) > 40) ink++; }
      return { bg: b, ink: ink / n };
    }
    function diff(A, B, r) { r = clampR(r, A); var s = 0, n = 0; for (var y = r.y; y < r.y + r.h; y++) for (var x = r.x; x < r.x + r.w; x++) { s += Math.abs(A.g[x + y * A.w] - B.g[x + y * B.w]); n++; } return s / n; }
    // where the patch of frame 0 is in frame B: the offset of least mean difference within +-L px, coarse then fine
    function find(A, B, p, L) {
      p = clampR(p, A);
      function sad(dx, dy, st) { var s = 0, n = 0; for (var y = p.y; y < p.y + p.h; y += st) { var yy = y + dy; if (yy < 0 || yy >= B.h) continue; for (var x = p.x; x < p.x + p.w; x += st) { var xx = x + dx; if (xx < 0 || xx >= B.w) continue; s += Math.abs(A.g[x + y * A.w] - B.g[xx + yy * B.w]); n++; } } return n ? s / n : 1e9; }
      var best = [0, 0], bs = sad(0, 0, 2);
      if (bs > 0.5) for (var dy = -L; dy <= L; dy += 2) for (var dx = -L; dx <= L; dx += 2) { var v = sad(dx, dy, 3); if (v < bs) { bs = v; best = [dx, dy]; } }
      var c = best.slice(); bs = sad(c[0], c[1], 1);
      for (dy = -2; dy <= 2; dy++) for (dx = -2; dx <= 2; dx++) { v = sad(c[0] + dx, c[1] + dy, 1); if (v < bs) { bs = v; best = [c[0] + dx, c[1] + dy]; } }
      return { d: best, score: bs };
    }
    var ims = []; for (var i = 0; i < a.b64.length; i++) ims.push(await grey(a.b64[i]));
    var first = ims[0], lastI = ims[ims.length - 1], out = [];
    // the patch is kept only where it has something to find (a blank patch matches everywhere)
    // given an area (a.A) in place of a patch: the patch of most ink in it, on a grid (what the eye would follow)
    if (!a.P && a.A) {
      var A = clampR(a.A, first), pw = Math.min(A.w, Math.round(110 * a.s)), ph = Math.min(A.h, Math.round(80 * a.s)), bestP = null, bi = -1;
      for (var yy = A.y; yy + ph <= A.y + A.h; yy += Math.max(4, ph >> 1)) for (var xx = A.x; xx + pw <= A.x + A.w; xx += Math.max(4, pw >> 1)) {
        var q = { x: xx, y: yy, w: pw, h: ph }, v = bgInk(first, q).ink; if (v > bi && v < 0.6) { bi = v; bestP = q; }
      }
      a.P = bestP;
    }
    var pInk = a.P ? bgInk(first, a.P).ink : 0;
    ims.forEach(function (im, i) {
      var f = { i: i, reg: {} };
      Object.keys(a.R).forEach(function (k) { var r = a.R[k], bi = bgInk(im, r); f.reg[k] = { ink: bi.ink, bg: bi.bg, dEnd: diff(im, lastI, r), dStart: diff(im, first, r) }; });
      if (a.P && pInk > 0.01) { var m = find(first, im, a.P, a.L); f.shift = [m.d[0] / a.s, m.d[1] / a.s]; f.score = m.score; }
      out.push(f);
    });
    return { frames: out, patchInk: pInk, patch: a.P && { x: a.P.x / a.s, y: a.P.y / a.s, width: a.P.w / a.s, height: a.P.h / a.s } };
  }, { b64: b64, R: R, P: P, A: A, L: Math.round((o.reach || 60) * s), s: s });
  res.frames.forEach(function (f, i) { f.t = Math.round(rec.frames[i].t - rec.frames[0].t); });
  return res;
};

function name(m, i) { return 'frame ' + i + ' of ' + m.frames.length + ' (' + m.frames[i].t + ' ms)'; }
exports.frameName = name;
// the region empty in a frame between two that are not (the map gone for a moment)
exports.blank = function (m, k) {
  if (!m.frames[0].reg[k]) return null;   // not measured here (the region covered)
  var F = m.frames, a = F[0].reg[k].ink, z = F[F.length - 1].reg[k].ink, lo = Math.min(a, z);
  if (lo < 0.004) return null;   // nothing drawn at one end: nothing to lose
  for (var i = 1; i < F.length - 1; i++) if (F[i].reg[k].ink < lo * 0.35) return { frame: i, why: k + ' empty in ' + name(m, i) + ': ink ' + (F[i].reg[k].ink * 100).toFixed(2) + '% against ' + (lo * 100).toFixed(2) + '% before and after' };
  return null;
};
// the region's background a colour neither the first nor the last frame has (a flash)
exports.flash = function (m, k) {
  if (!m.frames[0].reg[k]) return null;   // not measured here (the region covered)
  var F = m.frames, d = function (p, q) { return Math.abs(p[0] - q[0]) + Math.abs(p[1] - q[1]) + Math.abs(p[2] - q[2]); };
  var a = F[0].reg[k].bg, z = F[F.length - 1].reg[k].bg;
  for (var i = 1; i < F.length - 1; i++) { var b = F[i].reg[k].bg; if (d(b, a) > 60 && d(b, z) > 60) return { frame: i, why: k + ' flashed rgb(' + b.join(',') + ') in ' + name(m, i) + ' (before rgb(' + a.join(',') + '), after rgb(' + z.join(',') + '))' }; }
  return null;
};
// the region drawn as it ends, then changed again, then back (drawn twice, or a blink after the change)
exports.unsettled = function (m, k, o) {
  if (!m.frames[0].reg[k]) return null;   // not measured here (the region covered)
  // off: a change again is half the region's own change at the gesture, at most 10 (a light panel can differ by less
  // than 10 from its own blank: a fixed 10 would let a panel hidden for a frame pass)
  o = o || {}; var F = m.frames, on = o.on || 1.5, span = F[F.length - 1].reg[k].dStart, off = o.off || Math.min(10, Math.max(3, span / 2)), done = -1;
  for (var i = 0; i < F.length - 1; i++) {
    var e = F[i].reg[k].dEnd, s0 = F[i].reg[k].dStart;
    if (done < 0 && e < on && F[F.length - 1].reg[k].dStart > off) done = i;
    else if (done >= 0 && e > off) return { frame: i, why: k + ' drawn as it ends in ' + name(m, done) + ', then changed again in ' + name(m, i) + ' (mean difference ' + e.toFixed(1) + ')' };
  }
  return null;
};
// the map moved: the patch found away from its place by more than px in any frame
exports.moved = function (m, px, endOnly) {
  if (!(m.patchInk > 0.01)) return { frame: 0, why: 'nothing to follow in the patch (ink ' + (m.patchInk * 100).toFixed(2) + '%)' };
  var F = m.frames, worst = null;
  for (var i = endOnly ? F.length - 1 : 1; i < F.length; i++) { var s = F[i].shift; if (!s) continue; var d = Math.max(Math.abs(s[0]), Math.abs(s[1])); if (d > px && (!worst || d > worst.d)) worst = { frame: i, d: d, s: s, score: F[i].score }; }
  if (!worst) return null;
  return { frame: worst.frame, why: 'the map moved by ' + worst.s.map(function (v) { return Math.round(v); }).join(', ') + ' px in ' + name(m, worst.frame) + (worst.frame === F.length - 1 ? ' and stays there' : ' (at the end ' + (F[F.length - 1].shift || [0, 0]).map(function (v) { return Math.round(v); }).join(', ') + ')') };
};

// the view one move behind: a frame where the moved thing's new place ('now') lost most of its drawing
// and its old place ('was') gained it, against frame 0, which shows the move made; endOnly: the last frame alone (a map
// switched away and back, the frames between another map)
// now0, was0: the same places as frame 0 had them, where the map was placed anew between (now, was: where they are at the end)
exports.behind = function (m, now, was, endOnly, now0, was0) {
  if (!m.frames[0].reg[now] || !m.frames[0].reg[was]) return null;
  var F = m.frames, n0 = F[0].reg[now0 || now].ink, w0 = F[0].reg[was0 || was].ink;
  if (n0 < 0.02) return { frame: 0, why: 'nothing drawn at the new place in frame 0 (ink ' + (n0 * 100).toFixed(2) + '%)' };
  for (var i = endOnly ? F.length - 1 : 1; i < F.length; i++) {
    var n = F[i].reg[now].ink, w = F[i].reg[was].ink;
    if (n < n0 * 0.5 && w > w0 + n0 * 0.4) return { frame: i, why: 'the move undone on screen in ' + name(m, i) + (i === F.length - 1 ? ' and still at the end' : '') + ': the new place ' + (n * 100).toFixed(1) + '% ink (' + (n0 * 100).toFixed(1) + '% before), the old place ' + (w * 100).toFixed(1) + '% (' + (w0 * 100).toFixed(1) + '% before)' };
  }
  return null;
};

// an mp4 of the frames, each shown for its own time; label drawn over the top left
exports.clip = function (rec, file, label) {
  var dir = fs.mkdtempSync(path.join(os.tmpdir(), 'clip-')), list = [];
  rec.frames.forEach(function (f, i) {
    var p = path.join(dir, String(i).padStart(4, '0') + '.jpg'); fs.writeFileSync(p, f.jpg);
    var next = rec.frames[i + 1], dur = next ? Math.max(0.017, (next.t - f.t) / 1000) : 0.8;
    list.push("file '" + p + "'", 'duration ' + dur.toFixed(3));
  });
  list.push("file '" + path.join(dir, String(rec.frames.length - 1).padStart(4, '0') + '.jpg') + "'");
  fs.writeFileSync(path.join(dir, 'list.txt'), list.join('\n') + '\n');
  var vf = 'pad=ceil(iw/2)*2:ceil(ih/2)*2' + (label ? ",drawtext=text='" + label.replace(/[':\\]/g, ' ') + "':x=8:y=8:fontsize=16:fontcolor=white:box=1:boxcolor=black@0.6" : '');
  var r = cp.spawnSync('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', path.join(dir, 'list.txt'), '-vf', vf, '-vsync', 'vfr', '-pix_fmt', 'yuv420p', '-c:v', 'libx264', '-crf', '28', file], { encoding: 'utf8' });
  fs.rmSync(dir, { recursive: true, force: true });
  if (r.status !== 0) throw new Error('ffmpeg: ' + (r.stderr || r.error));
  return file;
};

// a row of frames (indices into rec.frames) drawn side by side into one PNG, each with its time under it; marked: the
// indices framed in red (the frame a test names). Drawn in the helper page, so no image module is needed.
exports.strip = async function (hp, rec, idx, file, o) {
  o = o || {};
  var b64 = idx.map(function (i) { return rec.frames[i].jpg.toString('base64'); });
  var t0 = o.t0 != null ? o.t0 : rec.frames[0].t;
  var labels = idx.map(function (i) { return (o.label ? o.label(i) : Math.round(rec.frames[i].t - t0) + ' ms'); });
  var mark = (o.mark || []).map(function (i) { return idx.indexOf(i); });
  var png = await hp.evaluate(async function (a) {
    var ims = []; for (var i = 0; i < a.b64.length; i++) { var im = new Image(); im.src = 'data:image/jpeg;base64,' + a.b64[i]; await im.decode(); ims.push(im); }
    var w = Math.round(ims[0].width * a.k), h = Math.round(ims[0].height * a.k), gap = 8, lab = 22, c = document.createElement('canvas');
    c.width = ims.length * w + (ims.length - 1) * gap; c.height = h + lab; var x = c.getContext('2d');
    x.fillStyle = '#ffffff'; x.fillRect(0, 0, c.width, c.height);
    ims.forEach(function (im, i) {
      var X = i * (w + gap); x.drawImage(im, X, 0, w, h);
      x.strokeStyle = a.mark.indexOf(i) >= 0 ? '#d93025' : '#bdc1c6'; x.lineWidth = a.mark.indexOf(i) >= 0 ? 3 : 1; x.strokeRect(X + 0.5, 0.5, w - 1, h - 1);
      x.fillStyle = '#202124'; x.font = '13px sans-serif'; x.fillText(a.labels[i], X + 4, h + 16);
    });
    return c.toDataURL('image/png').split(',')[1];
  }, { b64: b64, labels: labels, mark: mark, k: o.k || 0.5 });
  fs.writeFileSync(file, Buffer.from(png, 'base64'));
  return file;
};
