{
const $ = i => document.getElementById(i), W = 1080, H = 1920, FPS = 30, PPS = 64, MARK = '#2f62e0', LINE = '#2456c7', FACE = 'Onest, system-ui, sans-serif';
const cv = $('cv'), cx = cv.getContext('2d'), SC = cv.width / W, CDN = ['https://cdn.jsdelivr.net/npm/', 'https://unpkg.com/'];
const IMG = {}, URLS = {}, SND = {};
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), f1 = v => v.toFixed(1).replace('.', ','), clean = w => w.toLowerCase().replace(/[.,!?…:;«»"()]/g, '');
const SNAP = 'snap', IOS = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

/* ---------- ролик-пример: в нём нарочно две ошибки ---------- */
let ids = 0;
const I = (k, a, b, o) => ({ id: ++ids, k, a, b, ...o });
let R = {
  len: 14, sub: { x: .5, y: .6, s: 1 },
  items: [
    I('ttl', 0, 2.8, { x: .5, y: .67, s: 1, text: 'три привычки\nдля спокойного\nутра', hot: ['спокойного'], snd: SNAP }),
    I('sub', 3, 3.9, { text: 'первая' }), I('sub', 3.9, 5.8, { text: 'стакан воды\nсразу', hot: ['воды'] }),
    I('pic', 3.9, 5.8, { src: 'water', x: .5, y: .74, w: .5, r: 1.5, snd: SNAP }),
    I('sub', 6, 6.9, { text: 'вторая' }), I('sub', 6.9, 8.8, { text: 'окно вместо\nтелефона', hot: ['окно'] }),
    I('pic', 6.9, 8.8, { src: 'window', x: .34, y: .745, w: .28, r: .8, snd: SNAP }), I('pic', 7.6, 8.8, { src: 'plant', x: .66, y: .745, w: .28, r: .8, snd: SNAP }),
    I('sub', 9, 9.8, { text: 'третья' }), I('sub', 9.8, 11.8, { text: 'чай\nв тишене', hot: ['тишене'] }),
    I('pic', 9.8, 11.8, { src: 'cup', x: .52, y: .4, w: .4, r: .95, snd: SNAP }),
    I('ttl', 12, 14, { x: .5, y: .67, s: 1, text: 'попробуйте\nзавтра утром', hot: ['завтра'], snd: 'pop' })
  ]
};
const cup = R.items[10], tea = R.items[9];
let orig = '', sel = null, t = 10.6, playing = false, V = null, hist = [], fut = [];

/* ---------- рисование: один и тот же код для экрана и для готового файла ---------- */
function layout(c, it) {
  const big = it.k === 'ttl', p = big ? it : R.sub, fs = (big ? 88 : 58) * p.s, max = big ? 930 : 860, lh = fs * 1.28, hot = new Set((it.hot || []).map(clean)), rows = it.text.split('\n').map(l => l.trim().split(/\s+/).filter(Boolean)).filter(l => l.length);
  c.font = `600 ${fs}px ${FACE}`; if ('letterSpacing' in c) c.letterSpacing = (-fs * .02).toFixed(2) + 'px';
  const sp = c.measureText(' ').width, wide = new Map(); rows.flat().forEach(s => wide.set(s, c.measureText(s).width));
  const wrap = m => { const lines = []; for (const l of rows) {
    let a = [], w = 0; const end = () => { if (a.length) lines.push({ a, w }); a = []; w = 0; };
    for (const s of l) { const k = wide.get(s), h = hot.has(clean(s)); let q = a.length ? w + sp + (a[a.length - 1].hot !== h ? fs * .13 : 0) : 0; if (a.length && q + k > m) { end(); q = 0; } a.push({ s, m: k, x: q, hot: h }); w = q + k; }
    end();
  } return lines; };
  let lines = wrap(max);
  /* перенёсся сам – делим строки поровну, чтобы внизу не висело одно слово */
  if (lines.length > rows.length) { let lo = max * .4, hi = max; for (let k = 0; k < 7; k++) { const m = (lo + hi) / 2; if (wrap(m).length > lines.length) lo = m; else hi = m; } lines = wrap(hi); }
  const w = Math.max(60, ...lines.map(l => l.w)), h = Math.max(1, lines.length) * lh;
  return { fs, lh, lines, w, h, x: w > W - 48 ? W / 2 : clamp(p.x * W, w / 2 + 24, W - w / 2 - 24), y: clamp(p.y * H, h / 2, H - h / 2) };
}
const box = (c, it) => it.k === 'pic' ? { x: it.x * W, y: it.y * H, w: it.w * W, h: it.w * W / it.r } : layout(c, it);
function rr(c, x, y, w, h, r) { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }
function text(c, it) {
  const L = layout(c, it), F = L.fs; c.textBaseline = 'alphabetic'; c.textAlign = 'left';
  L.lines.forEach((l, i) => {
    const y = L.y - L.h / 2 + L.lh * (i + .5) + F * .3, x = L.x - l.w / 2, p = F * .17; c.fillStyle = MARK;
    for (let j = 0; j < l.a.length; j++) if (l.a[j].hot) { let e = j; while (l.a[e + 1] && l.a[e + 1].hot) e++; rr(c, x + l.a[j].x - p, y - F * .86, l.a[e].x + l.a[e].m - l.a[j].x + 2 * p, F * 1.17, F * .14); c.fill(); j = e; }
    c.fillStyle = '#fff';
    l.a.forEach(w => { c.shadowColor = w.hot ? 'transparent' : 'rgba(10,16,34,.6)'; c.shadowBlur = w.hot ? 0 : F * .2 * c.getTransform().a; c.fillText(w.s, x + w.x, y); });
    c.shadowColor = 'transparent'; c.shadowBlur = 0;
  });
}
function fit(c, im, iw, ih, x, y, w, h, z = 1, ax = .5, ay = .5) { const k = Math.max(w / iw, h / ih) * z, sw = w / k, sh = h / k; c.drawImage(im, Math.max(0, iw - sw) * ax, Math.max(0, ih - sh) * ay, sw, sh, x, y, w, h); }
const vis = (it, time = t) => time >= it.a - .001 && time < it.b;
function frame(c, time, bg) {
  if (bg) c.drawImage(bg, 0, 0, W, H);
  else if (V) { c.fillStyle = '#000'; c.fillRect(0, 0, W, H); if (V.el.readyState > 1) fit(c, V.el, V.w, V.h, 0, 0, W, H); }
  else if (IMG.bg) fit(c, IMG.bg, IMG.bg.width, IMG.bg.height, 0, 0, W, H, 1 + .05 * time / R.len, .5, .4);
  const L = R.items.filter(i => vis(i, time));
  L.forEach(i => { if (i.k === 'pic' && IMG[i.src]) fit(c, IMG[i.src], IMG[i.src].width, IMG[i.src].height, i.x * W - i.w * W / 2, i.y * H - i.w * W / i.r / 2, i.w * W, i.w * W / i.r); });
  L.forEach(i => { if (i.k !== 'pic') text(c, i); });
}
const knob = it => { const b = box(cx, it), m = it.k === 'pic' ? 0 : 20; return { x: clamp(b.x + b.w / 2 + m, 40, W - 40), y: clamp(b.y + b.h / 2 + m, 40, H - 40) }; };
function paint() {
  cx.setTransform(SC, 0, 0, SC, 0, 0); frame(cx, t);
  if (!playing && sel && vis(sel)) {
    const b = box(cx, sel), m = sel.k === 'pic' ? 0 : 20, k = knob(sel);
    if (g && g.m === 'move' && g.n) {
      cx.strokeStyle = cx.fillStyle = 'rgba(255,255,255,.85)'; cx.lineWidth = 4; cx.setLineDash([18, 16]); cx.beginPath(); cx.moveTo(0, H * .83); cx.lineTo(W, H * .83); cx.stroke(); cx.setLineDash([]);
      cx.font = `500 38px ${FACE}`; cx.textAlign = 'left'; cx.shadowColor = 'rgba(0,0,0,.6)'; cx.shadowBlur = 10; cx.fillText('ниже кнопки и подпись Reels', 40, H * .83 + 52); cx.shadowBlur = 0;
      if (Math.abs(place(sel).x - .5) < .001) { cx.strokeStyle = MARK; cx.lineWidth = 6; cx.beginPath(); cx.moveTo(W / 2, 0); cx.lineTo(W / 2, H); cx.stroke(); }
    }
    cx.lineWidth = 14; cx.strokeStyle = 'rgba(36,86,199,.9)'; rr(cx, b.x - b.w / 2 - m, b.y - b.h / 2 - m, b.w + 2 * m, b.h + 2 * m, 16); cx.stroke(); cx.lineWidth = 6; cx.strokeStyle = '#fff'; cx.stroke();
    cx.beginPath(); cx.arc(k.x, k.y, 34, 0, 7); cx.fillStyle = '#fff'; cx.fill(); cx.lineWidth = 8; cx.strokeStyle = LINE; cx.stroke();
    cx.lineWidth = 7; cx.beginPath(); cx.moveTo(k.x - 13, k.y - 13); cx.lineTo(k.x + 13, k.y + 13); cx.stroke();
  }
  $('tm').textContent = f1(t); $('kd').textContent = 'из ' + f1(R.len);
}

/* ---------- палец на кадре ---------- */
const P = new Map(); let g = null;
const at = e => { const r = cv.getBoundingClientRect(); return { x: (e.clientX - r.left) / r.width * W, y: (e.clientY - r.top) / r.height * H }; };
const place = it => it.k === 'sub' ? R.sub : it, size = it => it.k === 'pic' ? it.w : place(it).s;
const resize = (it, v) => { if (it.k === 'pic') it.w = clamp(v, .12, 1); else place(it).s = clamp(v, .5, 2.4); };
function hit(p) {
  const L = R.items.filter(i => vis(i)).reverse(), T = L.filter(i => i.k !== 'pic'), C = L.filter(i => i.k === 'pic'), inb = m => i => { const b = box(cx, i); return Math.abs(p.x - b.x) < b.w / 2 + m && Math.abs(p.y - b.y) < b.h / 2 + m; };
  return T.find(inb(14)) || C.find(inb(0)) || T.find(inb(80)) || C.find(inb(40)) || null;
}
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
cv.addEventListener('pointerdown', e => {
  e.preventDefault(); try { cv.setPointerCapture(e.pointerId); } catch (x) {} if (playing) stop(); const p = at(e); P.set(e.pointerId, p);
  if (P.size === 2 && sel) { const [a, b] = [...P.values()]; if (!(g && g.n)) keep(); g = { m: 'pinch', d: dist(a, b), s: size(sel), n: 1 }; return; }
  if (sel && vis(sel) && dist(p, knob(sel)) < 95) { const b = box(cx, sel); g = { m: 'size', d: dist(p, b), s: size(sel), n: 0, c: { x: b.x, y: b.y } }; return; }
  const it = hit(p); if (it !== sel) { sel = it; acts(); tape(); } g = it ? { m: 'move', p, o: { ...place(it) }, n: 0 } : null; paint();
});
cv.addEventListener('pointermove', e => {
  if (!P.has(e.pointerId) || !g || !sel) return; const p = at(e); P.set(e.pointerId, p);
  if (!g.n) { if (g.m === 'move' && dist(p, g.p) < 16) return; keep(); g.n = 1; }
  if (g.m === 'move') { let x = clamp(g.o.x + (p.x - g.p.x) / W, .02, .98); if (Math.abs(x - .5) < .014) x = .5; Object.assign(place(sel), { x, y: clamp(g.o.y + (p.y - g.p.y) / H, .02, .98) }); }
  else if (g.m === 'size') resize(sel, g.s * dist(p, g.c) / g.d);
  else if (P.size === 2) { const [a, b] = [...P.values()]; resize(sel, g.s * dist(a, b) / g.d); }
  paint();
});
for (const n of ['pointerup', 'pointercancel']) cv.addEventListener(n, e => { P.delete(e.pointerId); if (P.size) return; const was = g; g = null; if (was && was.n) changed(); else paint(); });

/* ---------- лента ---------- */
let lock = 0; const TL = $('tl');
function tape() {
  for (const [id, fn] of [['l1', i => i.k !== 'pic'], ['l2', i => i.k === 'pic']]) {
    const l = $(id); l.style.width = R.len * PPS + 'px'; l.textContent = '';
    R.items.filter(fn).forEach(i => { const b = document.createElement('b'), s = document.createElement('span'); b.dataset.i = i.id; b.style.left = i.a * PPS + 'px'; b.style.width = (i.b - i.a) * PPS - 2 + 'px';
      if (i.k === 'pic') { b.className = 'pic'; b.style.backgroundImage = `url("${URLS[i.src]}")`; } else s.textContent = i.text.replace(/\n/g, ' ');
      if (i === sel) { b.classList.add('on'); for (const k of 'ab') { const u = document.createElement('u'); u.dataset.e = k; b.append(u); } } b.append(s); l.append(b); });
  }
}
function seek(v, scrolled) { t = clamp(v, 0, R.len - .001); if (V) V.el.currentTime = t; if (!scrolled) { lock = performance.now() + 300; TL.scrollLeft = t * PPS; } paint(); }
let calm = 0;
TL.addEventListener('scroll', () => { if (playing || performance.now() <= lock) return; seek(TL.scrollLeft / PPS, true); clearTimeout(calm); calm = setTimeout(() => { if (sel && !vis(sel) && !playing) { sel = null; acts(); tape(); paint(); } }, 250); }, { passive: true });
TL.addEventListener('pointerdown', () => { if (playing) stop(); lock = 0; });
TL.addEventListener('wheel', e => { if (playing) stop(); lock = 0; if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) { e.preventDefault(); TL.scrollLeft += e.deltaY; } }, { passive: false });
$('in').addEventListener('click', e => { const b = e.target.closest('b'); if (!b || e.target.closest('u')) return; sel = R.items.find(i => i.id === +b.dataset.i); if (!vis(sel)) seek(sel.a + Math.min(.4, (sel.b - sel.a) / 2)); acts(); tape(); paint(); });
$('in').addEventListener('pointerdown', e => {
  const u = e.target.closest('u'); if (!u) return; e.preventDefault(); if (playing) stop(); keep(); const it = sel, k = u.dataset.e, v = it[k], x0 = e.clientX, b = u.parentNode;
  const mv = m => { const n = v + (m.clientX - x0) / PPS; it[k] = Math.round((k === 'a' ? clamp(n, 0, it.b - .3) : clamp(n, it.a + .3, R.len)) * FPS) / FPS; b.style.left = it.a * PPS + 'px'; b.style.width = (it.b - it.a) * PPS - 2 + 'px'; t = k === 'a' ? it.a : it.b - .04; paint(); };
  const up = () => { removeEventListener('pointermove', mv); removeEventListener('pointerup', up); removeEventListener('pointercancel', up); seek(t); changed(); };
  addEventListener('pointermove', mv); addEventListener('pointerup', up); addEventListener('pointercancel', up);
});

/* ---------- звук и просмотр ---------- */
let AC = null, live = [], n0 = 0, t0 = 0;
function ac() { if (!AC) { AC = new (self.AudioContext || self.webkitAudioContext)(); try { navigator.audioSession.type = 'playback'; } catch (e) {} } if (AC.state !== 'running') AC.resume(); return AC; }
function sounds(c, out, when, from) { return R.items.filter(i => i.snd && SND[i.snd] && i.a >= from - .03).map(i => { const s = c.createBufferSource(), v = c.createGain(); s.buffer = SND[i.snd].b; v.gain.value = SND[i.snd].g; s.connect(v).connect(out); s.start(when + Math.max(0, i.a - from)); return s; }); }
const PLAY = '<svg viewBox="0 0 24 24"><path d="M7 4.500v15l12.500-7.500z"/></svg>', STOP = '<svg viewBox="0 0 24 24"><path d="M6.500 5h4v14h-4zM13.500 5h4v14h-4z"/></svg>';
async function play() {
  ac(); if (t > R.len - .15) t = 0; playing = true; $('pl').innerHTML = STOP; $('pl').ariaLabel = 'Пауза';
  if (V) { V.el.currentTime = t; try { await V.el.play(); } catch (e) { return stop(); } }
  t0 = t; n0 = performance.now(); live = sounds(AC, AC.destination, AC.currentTime + .03, t); requestAnimationFrame(tick);
}
function tick(n) { if (!playing) return; t = V ? V.el.currentTime : t0 + Math.max(0, n - n0) / 1000; if (t >= R.len - .02 || (V && V.el.ended)) { stop(); return seek(0); } TL.scrollLeft = t * PPS; paint(); requestAnimationFrame(tick); }
function stop() { playing = false; lock = performance.now() + 300; if (V) V.el.pause(); live.forEach(s => { try { s.stop(); } catch (e) {} }); live = []; $('pl').innerHTML = PLAY; $('pl').ariaLabel = 'Играть'; paint(); }
$('pl').onclick = () => playing ? stop() : play();

/* ---------- правки, отмена ---------- */
const snap = () => JSON.stringify({ items: R.items, sub: R.sub });
function keep() { hist.push(snap()); if (hist.length > 80) hist.shift(); fut = []; }
function back(a, b) { if (!a.length) return; if (playing) stop(); b.push(snap()); Object.assign(R, JSON.parse(a.pop())); sel = sel && R.items.find(i => i.id === sel.id) || null; changed(); }
$('un').onclick = () => back(hist, fut); $('re').onclick = () => back(fut, hist);
function changed() { $('un').disabled = !hist.length; $('re').disabled = !fut.length; acts(); tape(); hints(); paint(); }
const HOT = () => { const c = R.items.find(i => i.id === cup.id), s = R.items.find(i => i.id === tea.id); return !!c && c.y * H - c.w * W / c.r / 2 < .5 * H && c.x > .2 && c.x < .95 ? 0 : s && /тишене/i.test(s.text) ? 1 : 2; };
function hints() { $('hint').textContent = V ? (V.cut ? 'Взял первые 3 минуты. ' : '') + 'Ваш ролик открыт. Подвиньте титр, добавьте картинку и сохраните' : ['Здесь две ошибки. Первая: чашка залезла на лицо. Потяните её пальцем вниз', 'Вторая: в титре «тишене». Нажмите на него, потом на «Текст»', 'Обе исправлены. Включите ролик или сохраните: соберёт его сам телефон'][HOT()]; }
const SPK = on => `<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9.500v5h3.500L12 18.500v-13L7.500 9.500z"/>${on ? '<path d="M15.500 9a4.200 4.200 0 010 6M18 6.500a8 8 0 010 11"/>' : '<path d="M16 9.500l5 5M21 9.500l-5 5"/>'}</svg>`;
function acts() {
  const B = (k, n, l) => `<button class="t" data-k="${k}"${l ? ` aria-label="${l}"` : ''}>${n}</button>`;
  $('act').innerHTML = !sel ? B('ttl', '+ Титр') + B('pic', '+ Картинка') + B('own', 'Свой ролик')
    : B('no', '✕', 'Снять выделение') + (sel.k === 'pic' ? B('swap', 'Фото') + B('less', '−', 'Меньше') + B('more', '+', 'Больше') + B('snd', SPK(sel.snd), sel.snd ? 'Убрать звук' : 'Вернуть звук') : B('text', 'Текст') + B('less', 'А−', 'Меньше') + B('more', 'А+', 'Больше')) + B('del', 'Убрать');
}
$('act').onclick = e => {
  const b = e.target.closest('[data-k]'); if (!b) return; if (playing) stop(); const k = b.dataset.k;
  if (k === 'no') { sel = null; changed(); }
  if (k === 'less' || k === 'more') { keep(); resize(sel, size(sel) * (k === 'more' ? 1.08 : 1 / 1.08)); changed(); }
  if (k === 'del') { keep(); R.items = R.items.filter(i => i !== sel); sel = null; changed(); }
  if (k === 'snd') { keep(); sel.snd = sel.snd ? null : SNAP; changed(); }
  if (k === 'text') sheet();
  if (k === 'ttl') { keep(); sel = I('ttl', t, Math.min(R.len, t + 2.5), { x: .5, y: .64, s: .9, text: 'новый титр', hot: ['титр'], snd: null }); if (sel.b - sel.a < .5) sel.a = Math.max(0, sel.b - 1); R.items.push(sel); changed(); sheet(); }
  if (k === 'pic' || k === 'swap') pick('image/*', async file => { const id = 'u' + (++ids), [im, url] = await photo(file); IMG[id] = im; URLS[id] = url; keep(); const r = clamp(im.width / im.height, .6, 1.8);
    if (k === 'swap' && sel) sel.src = id; else { sel = I('pic', t, Math.min(R.len, t + 2.5), { src: id, x: .5, y: .72, w: r > 1 ? .66 : .44, r, snd: SNAP }); if (sel.b - sel.a < .5) sel.a = Math.max(0, sel.b - 1); R.items.push(sel); } changed(); });
  if (k === 'own') pick('video/*', own);
};
function pick(accept, fn) { const i = document.createElement('input'); i.type = 'file'; i.accept = accept; document.body.append(i); i.onchange = async () => { const f = i.files[0]; i.remove(); if (f) try { await fn(f); } catch (e) { $('hint').textContent = 'Этот файл не открылся: ' + (e.message || e) + '. Попробуйте другой'; } }; i.click(); }
async function photo(file, most = 1400) { const url = URL.createObjectURL(file), im = new Image(); im.src = url; await im.decode(); const k = Math.min(1, most / Math.max(im.naturalWidth, im.naturalHeight)), c = document.createElement('canvas'); c.width = im.naturalWidth * k; c.height = im.naturalHeight * k; c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); return [c, url]; }
async function own(file) {
  const el = document.createElement('video'); el.playsInline = true; el.muted = true; el.preload = 'auto'; el.style.cssText = 'position:fixed;left:0;top:0;width:2px;height:2px;opacity:.01;pointer-events:none'; el.src = URL.createObjectURL(file); document.body.append(el); $('hint').textContent = 'Открываю ваш ролик'; el.play().catch(() => {});
  await new Promise((y, n) => { el.onloadeddata = y; el.onerror = () => n(new Error('формат не поддерживается')); setTimeout(() => el.videoWidth ? y() : n(new Error('слишком долго')), 15000); });
  el.pause(); el.muted = false; if (V) V.el.remove();
  V = { el, file, w: el.videoWidth, h: el.videoHeight, cut: el.duration > 180 }; el.addEventListener('seeked', () => { playing || paint(); el.requestVideoFrameCallback && el.requestVideoFrameCallback(() => playing || paint()); });
  R = { len: Math.min(180, el.duration), sub: { x: .5, y: .6, s: 1 }, items: [] }; const L = R.len;
  R.items.push(I('ttl', 0, Math.min(3, L), { x: .5, y: .67, s: 1, text: 'двигайте\nэтот титр', hot: ['титр'], snd: SNAP })); if (L > 5) R.items.push(I('pic', 3.4, Math.min(6, L), { src: 'cup', x: .5, y: .72, w: .4, r: .95, snd: SNAP }));
  hist = []; fut = []; sel = null; orig = snap(); seek(0); changed();
}

/* ---------- текст титра ---------- */
let hot = new Set();
const uniq = () => [...new Map($('ta').value.split(/\s+/).filter(Boolean).map(w => [clean(w), w])).entries()].filter(x => x[0]);
function chips() { $('ch').textContent = ''; uniq().forEach(([k, w]) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = w; b.setAttribute('aria-pressed', hot.has(k)); b.onclick = () => { hot.has(k) ? hot.delete(k) : hot.add(k); chips(); }; $('ch').append(b); }); }
function sheet() { hot = new Set((sel.hot || []).map(clean)); $('ta').value = sel.text; was = words(); gap = -1; chips(); $('tx').showModal(); }
let was = [], gap = -1; const words = () => $('ta').value.split(/\s+/).filter(Boolean).map(clean);
$('ta').addEventListener('input', () => { const now = words(); let p = 0, q = 0; while (p < was.length && p < now.length && was[p] === now[p]) p++; while (q < was.length - p && q < now.length - p && was[was.length - 1 - q] === now[now.length - 1 - q]) q++;
  const old = was.slice(p, was.length - q), fresh = now.slice(p, now.length - q), h = old.some(w => hot.has(w)) && !(old.length > 1 && old.length === was.length); old.forEach(w => { if (!now.includes(w)) hot.delete(w); });
  if (fresh.length && (h || (!old.length && gap === p))) { fresh.forEach(w => hot.add(w)); gap = -1; } else if (h) gap = p; was = now; chips(); });
$('tx').addEventListener('close', () => { if (!sel) return; const s = $('ta').value.replace(/[ \t]+/g, ' ').replace(/\n{2,}/g, '\n').trim().replace(/([^.])\.$/, '$1'), h = uniq().map(x => x[0]).filter(k => hot.has(k)); if (s === sel.text && h.join() === (sel.hot || []).map(clean).join()) return; keep(); if (s) { sel.text = s; sel.hot = h; } else { R.items = R.items.filter(i => i !== sel); sel = null; } changed(); });

/* ---------- сборка на телефоне ---------- */
let off = false, blob = null, ext = 'mp4';
const script = src => new Promise((y, n) => { const s = document.createElement('script'); s.src = src; s.onload = y; s.onerror = () => n(new Error('не загрузилась библиотека')); document.head.append(s); });
async function lib() { if (self.Mediabunny) return self.Mediabunny; let bad; for (const u of CDN) try { return self.Mediabunny = await import(u + 'mediabunny@1.66.5/dist/bundles/mediabunny.min.mjs'); } catch (e) { bad = e; } throw new Error('не загрузилась библиотека сборки' + (bad && bad.name ? ' (' + bad.name + ')' : '')); }
async function aac() { for (const u of CDN) try { return await script(u + '@mediabunny/aac-encoder@1.66.5/dist/bundles/mediabunny-aac-encoder.min.js'); } catch (e) {} throw new Error('не загрузилась библиотека звука'); }
async function voice(M, input) {
  if (self.AudioDecoder) { const tr = await input.getPrimaryAudioTrack(); if (!tr) return null; if (await tr.canDecode()) { const parts = []; let end = 0, sr = 48000, ch = 1; for await (const w of new M.AudioBufferSink(tr).buffers(0, R.len)) { parts.push(w); sr = w.buffer.sampleRate; ch = w.buffer.numberOfChannels; end = Math.max(end, w.timestamp + w.buffer.duration); }
    const o = new AudioBuffer({ length: Math.ceil(end * sr) + 1, sampleRate: sr, numberOfChannels: Math.min(2, ch) }); parts.forEach(w => { const s = Math.round(w.timestamp * sr); for (let c = 0; c < o.numberOfChannels; c++) { const d = w.buffer.getChannelData(c); o.copyToChannel(s < 0 ? d.subarray(-s) : d, c, Math.max(0, s)); } }); return o; } }
  const o = new M.Output({ format: new M.Mp4OutputFormat(), target: new M.BufferTarget() }), cn = await M.Conversion.init({ input, output: o, video: { discard: true } });
  if (cn.isValid) { await cn.execute(); return new OfflineAudioContext(2, 1, 48000).decodeAudioData(o.target.buffer); }
  if (!cn.utilizedTracks.length && !(await input.getPrimaryAudioTrack())) return null; throw new Error('браузер не разбирает звук этого видео');
}
async function fast(on) {
  if (!self.VideoEncoder) throw new Error('нет быстрой сборки в этом браузере');
  const M = await lib(); if (!await M.canEncodeVideo('avc', { width: W, height: H, bitrate: 8e6 })) throw new Error('браузер не кодирует H.264');
  let own = 'звук кодирует браузер'; if (!await M.canEncodeAudio('aac', { numberOfChannels: 2, sampleRate: 48000, bitrate: 192e3 })) { await aac(); self.MediabunnyAacEncoder.registerAacEncoder(); own = 'звук кодирует библиотека'; }
  const N = Math.round(R.len * FPS), c0 = document.createElement('canvas'); c0.width = W; c0.height = H; const c = c0.getContext('2d', { alpha: false });
  let input = null, frames = null, out = null;
  try {
  if (V) { input = new M.Input({ source: new M.BlobSource(V.file), formats: M.ALL_FORMATS }); const tr = await input.getPrimaryVideoTrack(); if (!tr || !await tr.canDecode()) throw new Error('браузер не разбирает это видео'); frames = new M.CanvasSink(tr, { width: W, height: H, fit: 'cover', poolSize: 3 }).canvasesAtTimestamps((function* () { for (let i = 0; i < N; i++) yield i / FPS + .001; })()); }
  const mixer = new OfflineAudioContext(2, Math.ceil(R.len * 48000), 48000); sounds(mixer, mixer.destination, 0, 0);
  if (V) { const b = await voice(M, input); if (b) { const s = mixer.createBufferSource(); s.buffer = b; s.connect(mixer.destination); s.start(0); } }
  const mix = await mixer.startRendering(); out = new M.Output({ format: new M.Mp4OutputFormat({ fastStart: 'in-memory' }), target: new M.BufferTarget() });
  const vs = new M.CanvasSource(c0, { codec: 'avc', bitrate: 8e6, keyFrameInterval: 2 }), as = new M.AudioBufferSource({ codec: 'aac', bitrate: 192e3 });
  out.addVideoTrack(vs, { frameRate: FPS }); out.addAudioTrack(as); await out.start(); let bg = null;
  for (let i = 0; i < N; i++) {
    if (off) throw new Error('отменено');
    if (frames) { const w = (await frames.next()).value; if (w) bg = w.canvas; }
    frame(c, i / FPS, bg); await vs.add(i / FPS, 1 / FPS);
    if (i % FPS === 0) { const a = i / FPS * 48000, n = Math.min(48000, mix.length - a); if (n > 0) { const p = new AudioBuffer({ length: n, sampleRate: 48000, numberOfChannels: 2 }); for (let k = 0; k < 2; k++) p.copyToChannel(mix.getChannelData(k).subarray(a, a + n), k); await as.add(p); } }
    if (i % 6 === 0) { on(i / N); await new Promise(y => setTimeout(y)); }
  }
  await out.finalize(); ext = 'mp4'; return [new Blob([out.target.buffer], { type: 'video/mp4' }), 'быстрый способ, ' + own];
  } catch (e) { try { frames && await frames.return(); } catch (x) {} try { out && await out.cancel(); } catch (x) {} throw e; }
}
async function slow(on) {
  if (!self.MediaRecorder || !HTMLCanvasElement.prototype.captureStream) throw new Error('браузер не умеет записывать видео');
  const c0 = document.createElement('canvas'); c0.width = W; c0.height = H; const c = c0.getContext('2d', { alpha: false }), a = ac(), dest = a.createMediaStreamDestination(), st = c0.captureStream(FPS); st.addTrack(dest.stream.getAudioTracks()[0]);
  const type = ['video/mp4;codecs=avc1.64002a,mp4a.40.2', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm'].find(x => MediaRecorder.isTypeSupported(x)); if (!type) throw new Error('нет подходящего формата');
  let bg = null; const shot = () => { if (V && V.el.readyState > 1) { if (!bg) { bg = document.createElement('canvas'); bg.width = W; bg.height = H; } fit(bg.getContext('2d', { alpha: false }), V.el, V.w, V.h, 0, 0, W, H); } return bg; };
  if (V) { V.node ||= a.createMediaElementSource(V.el); V.node.connect(dest); await new Promise(y => { V.el.addEventListener('seeked', y, { once: true }); setTimeout(y, 1500); V.el.currentTime = 0; }); }
  const r = new MediaRecorder(st, { mimeType: type, videoBitsPerSecond: 8e6, audioBitsPerSecond: 192e3 }), parts = [], done = new Promise((y, n) => { r.onstop = y; r.onerror = e => n(e.error || new Error('запись прервалась')); }); r.ondataavailable = e => parts.push(e.data);
  frame(c, 0, shot()); if (V) await V.el.play(); r.start(1000); const s0 = performance.now(), src = sounds(a, dest, a.currentTime, 0);
  const next = f => { let once = 0; const go = () => once++ || f(performance.now()); requestAnimationFrame(go); setTimeout(go, 45); };
  await new Promise(y => { const f = n => { const x = V ? V.el.currentTime : (n - s0) / 1000; if (off || x >= R.len - .02 || (V && V.el.ended)) return y(); frame(c, Math.max(0, x), shot()); on(Math.max(0, x) / R.len); next(f); }; next(f); });
  if (V) { V.el.pause(); V.node.disconnect(); V.node.connect(a.destination); } src.forEach(s => { try { s.stop(); } catch (e) {} }); r.stop(); await done; if (V) V.el.currentTime = t; if (off) throw new Error('отменено');
  ext = /mp4/.test(type) ? 'mp4' : 'webm'; return [new Blob(parts, { type: type.split(';')[0] }), 'запасной способ, запись в реальном времени'];
}
/* ---------- итог на экране: его хватает одного снимка ---------- */
const mb = v => (v >= 1e8 ? Math.round(v / 1e6) : f1(v / 1e6)) + ' МБ', part = (w, h, sec, bytes) => `${w}\u00a0×\u00a0${h}, ${f1(sec)}\u00a0с, ${mb(bytes).replace(' ', '\u00a0')}`;
const who = () => { const u = navigator.userAgent, d = (u.match(/iPhone|iPad|Android|Windows|Macintosh|Linux/) || ['неизвестно'])[0], b = u.match(/(CriOS|FxiOS|EdgiOS|YaBrowser|Firefox|Chrome|Version)\/(\d+(?:\.\d+)?)/); return d + (b ? ', ' + ({ CriOS: 'Chrome', EdgiOS: 'Edge', FxiOS: 'Firefox', Version: 'Safari' }[b[1]] || b[1]) + ' ' + b[2] : ''); };
const from = () => V ? part(V.w, V.h, V.el.duration, V.file.size) + (/\.(\w{2,4})$/.test(V.file.name) ? ', ' + RegExp.$1.toUpperCase() : '') : 'пример';
function report(head, note, rows, ok) {
  $('sv').classList.toggle('ok', !!ok);  $('sh').textContent = head; $('ss').textContent = note; $('sb').parentNode.hidden = true; const d = $('rp'); d.textContent = ''; d.hidden = false;
  rows.forEach(([k, v]) => { if (!v) return; const a = document.createElement('dt'), b = document.createElement('dd'); a.textContent = k; b.textContent = v; d.append(a, b); });
}
/* если браузер закрыл страницу посреди сборки, при следующем открытии скажем об этом */
const memo = o => { try { o ? localStorage.setItem('build', JSON.stringify(o)) : localStorage.removeItem('build'); } catch (e) {} };
$('save').onclick = async () => {
  if (playing) stop(); ac(); let free = null; if (V) { V.el.muted = true; free = V.el.play().then(() => V.el.pause()).catch(() => {}).then(() => V.el.muted = false); }
  off = false; blob = null; sel = null; changed(); const c1 = document.createElement('canvas'); c1.width = 432; c1.height = 768; const p1 = c1.getContext('2d'); p1.setTransform(.4, 0, 0, .4, 0, 0); frame(p1, t); $('sp').poster = c1.toDataURL('image/jpeg', .8);
  const src = from(); let mark = -1; const ui = p => { const n = Math.round(p * 100); $('sb').style.width = n + '%'; $('ss').textContent = `${n} %. Не закрывайте страницу`; if (n - mark >= 5) { mark = n; memo({ src, p: n }); } };
  $('sv').classList.remove('ok'); $('sh').textContent = 'Собираю на этом устройстве'; $('sb').parentNode.hidden = false; $('sp').hidden = $('sg').hidden = $('rp').hidden = true; $('sp').removeAttribute('src'); $('sx').textContent = 'Отменить'; ui(0); $('sv').showModal();
  let wake = null; try { wake = await navigator.wakeLock.request('screen'); } catch (e) {}
  await Promise.race([Promise.all([heard, free]), new Promise(y => setTimeout(y, 4000))]);
  const s = performance.now(); let why = '';
  try {
    let r; try { r = await fast(ui); } catch (e) { if (off) throw e; why = e.message || String(e); $('sh').textContent = 'Собираю запасным способом'; r = await slow(ui); }
    blob = r[0]; const sec = (performance.now() - s) / 1000;
    report('Ролик готов', IOS ? 'Нажмите кнопку и выберите «Сохранить видео»' : 'Осталось сохранить', [['Готовый', part(W, H, R.len, blob.size)], ['Исходник', src], ['Собрал за', `${f1(sec)}\u00a0с, ${r[1]}`], ['Причина', why], ['Устройство', who()]], true);
    $('sp').src = URL.createObjectURL(blob); $('sp').hidden = $('sg').hidden = false; $('sx').textContent = 'Вернуться к правке';
  } catch (e) { if (!off) { report('Ролик не собрался', 'Сделайте снимок этого экрана. Правки можно скопировать строкой внизу страницы', [['Ошибка', e.message || String(e)], ['До неё', why], ['Исходник', src], ['Устройство', who()]]); $('sx').textContent = 'Закрыть'; } }
  memo(null); try { wake && wake.release(); } catch (e) {}
};

/* ---------- сохранение: на айфоне меню «Поделиться», на остальных обычное скачивание ---------- */
function down(f) { const a = document.createElement('a'); a.href = URL.createObjectURL(f); a.download = f.name; document.body.append(a); a.click(); a.remove(); }
$('sg').onclick = async () => {
  const f = new File([blob], 'rolik.' + ext, { type: blob.type }), say = x => $('ss').textContent = x; let menu = false; try { menu = IOS && navigator.canShare({ files: [f] }); } catch (e) {}
  if (menu) try { await navigator.share({ files: [f] }); return say('Готово. Если выбрали «Сохранить видео», ролик уже в «Фото»'); }
    catch (e) { if (e.name === 'AbortError') return say('Меню закрыто. Если ролика нет в «Фото», нажмите ещё раз'); down(f); return say(`Меню не открылось (${e.name}). Скачиваю файлом: он будет в «Файлах», папка «Загрузки»`); }
  down(f); say(IOS ? 'Скачиваю файлом: он будет в «Файлах», папка «Загрузки». Не вышло – откройте страницу в Safari' : 'Файл rolik.' + ext + ' в загрузках');
};
$('sx').onclick = () => { off = true; $('sv').close(); }; $('sv').addEventListener('close', () => { if ($('sv').open) return; off = true; $('sp').pause(); }); /* событие приходит с опозданием, окно уже может быть открыто под новую сборку */

/* ---------- запасной путь: правки строкой ---------- */
function line() {
  const o = JSON.parse(orig), out = [], pc = v => Math.round(v * 100) + ' %', nm = i => i.k === 'pic' ? `картинка на ${f1(i.a)} с` : `титр «${i.text.replace(/\n/g, ' ')}»`;
  o.items.forEach(a => { const b = R.items.find(i => i.id === a.id); if (!b) return out.push('убрать: ' + nm(a)); const d = []; if (a.text !== b.text) d.push(`текст «${b.text.replace(/\n/g, ' ')}»`); if ((a.hot || []).join() !== (b.hot || []).join()) d.push('на плашке ' + ((b.hot || []).join(', ') || 'ничего'));
    if (a.x !== b.x || a.y !== b.y) d.push(`центр ${pc(b.x)} по ширине, ${pc(b.y)} по высоте`); if (a.w !== b.w) d.push('ширина ' + pc(b.w)); if (a.s !== b.s) d.push('размер ' + pc(b.s)); if (a.a !== b.a || a.b !== b.b) d.push(`время ${f1(b.a)}–${f1(b.b)} с`); if (a.src !== b.src) d.push('другая картинка, пришлю файлом'); if (!a.snd !== !b.snd) d.push(b.snd ? 'со звуком' : 'без звука'); if (d.length) out.push(nm(a) + ': ' + d.join(', ')); });
  if (JSON.stringify(o.sub) !== JSON.stringify(R.sub)) out.push(`все титры сбоку: центр ${pc(R.sub.x)} по ширине, ${pc(R.sub.y)} по высоте, размер ${pc(R.sub.s)}`);
  R.items.filter(i => !o.items.some(a => a.id === i.id)).forEach(i => out.push(`добавить ${nm(i)}: ${f1(i.a)}–${f1(i.b)} с, центр ${pc(i.x)} и ${pc(i.y)}`));
  return out.length ? 'Правки к ролику:\n' + out.map((x, i) => `${i + 1}. ${x}`).join('\n') : 'Правок нет';
}
$('line').onclick = async () => { const s = line(); try { await navigator.clipboard.writeText(s); $('line').textContent = 'Скопировано'; } catch (e) { const a = document.createElement('textarea'); a.value = s; a.rows = 6; $('line').after(a); a.select(); } setTimeout(() => $('line').textContent = 'Скопировать правки строкой', 2200); };

/* ---------- запуск ---------- */
(async () => {
  $('pl').innerHTML = PLAY; const get = async u => { const r = await fetch(u); if (!r.ok) throw new Error(u); return r; };
  await Promise.all(['bg', 'water', 'window', 'plant', 'cup'].map(async n => { const [c, u] = await photo(new Blob([await (await get(`img/${n}.svg`)).text()], { type: 'image/svg+xml' }), 1920); IMG[n] = c; URLS[n] = u; }));
  orig = snap(); changed(); seek(t);
  /* кадр виден сразу, а сохранять можно, когда загрузился шрифт титров */
  try { await Promise.race([document.fonts.load('600 88px Onest', 'абвАБ1'), new Promise(y => setTimeout(y, 4000))]); } catch (e) {}
  paint(); $('save').disabled = false; document.fonts.addEventListener && document.fonts.addEventListener('loadingdone', paint); addEventListener('resize', () => seek(t));
  let old = null; try { old = JSON.parse(localStorage.getItem('build')); } catch (e) {} memo(null);
  if (old) { report('Прошлая сборка прервалась', `Страница закрылась на ${+old.p || 0} %. Сделайте снимок этого экрана и попробуйте ещё раз`, [['Исходник', String(old.src || '')], ['Устройство', who()]]); $('sx').textContent = 'Закрыть'; $('sv').showModal(); }
  lib().catch(() => {});
})();
const dec = new OfflineAudioContext(1, 1, 48000);
const heard = Promise.all([SNAP, 'pop'].map(n => fetch(`snd/${n}.wav`).then(r => r.arrayBuffer()).then(b => dec.decodeAudioData(b)).then(b => { let p = 0; for (const v of b.getChannelData(0)) p = Math.max(p, Math.abs(v)); SND[n] = { b, g: Math.min(4, .42 / (p || .42)) }; }).catch(() => {})));
}
