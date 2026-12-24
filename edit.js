if (!self.LOST) {
/* Рисование ролика: один и тот же код для страницы и для компьютера, на котором чат собирает ролик без неё.
   Здесь проверка файла от чата, время, титры, приёмы, картинки, видео в карточке и весь кадр целиком. Кнопок, видео и звука здесь нет.
   Как рисовать: R = ролик, потом cook(время, кадр видео, ширина, другой кадр) и frame(холст, время, кадр видео, что вернул cook).
   Рядом нужны box.js (приёмы кодом) и man.js (вырезать человека) */
const W = 1080, H = 1920, FPS = 30, IMG = {};
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), mix = (a, b, p) => a + (b - a) * p, f1 = v => v.toFixed(1).replace('.', ','), clean = w => w.toLowerCase().replace(/[.,!?…:;«»"()]/g, '').replace(/^[–—-]+|[–—-]+$/g, '');
/* R – открытый ролик, t – какой сейчас момент на экране, K – куски видео подряд, len – длина готового ролика */
let R = null, t = 0, K = [], len = 0;
/* что страница делает по-своему: пересчитали время, пора перерисовать, сохранить правку, чем закрасить кадр, пока видео нет, догрузить толщины шрифтов, которые попросил код приёма */
const HOST = { cut() {}, view() {}, saved() {}, empty() {}, async more() {} };
const leaf = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }, RULE = leaf(8, 8).getContext('2d'); /* RULE – холст, на котором только измеряем */

/* ---------- время. Всё привязано к секундам исходника: убрали кусок – титры сами встали на место ---------- */
const out = s => { for (const k of K) if (s < k.b - 1e-6) return s <= k.a ? k.at : k.at + s - k.a; return len; };
const seg = o => { let i = K.length - 1; while (i > 0 && K[i].at > o + 1e-6) i--; return i; };
const src = o => { const k = K[seg(o)]; return k.a + clamp(o - k.at, 0, k.n / FPS - .001); };
function cutlist() {
  let f = 0; thaw(); K = R.keep.map(([a, b]) => { const n = Math.max(1, Math.round((b - a) * FPS)), k = { a, b: a + n / FPS, at: f / FPS, n }; f += n; return k; }); len = f / FPS;
  /* от вырезанной фразы может остаться хвостик в пару кадров: такой титр не показываем, иначе он мигнёт */
  const taken = new Set(); [...R.items].reverse().forEach(i => {
    if (i.k !== 'join') { i.A = out(i.a); i.B = out(i.b); if (i.B - i.A < Math.min(.3, (i.b - i.a) * .4)) i.B = i.A; return; }
    /* переход держится за вырезанное место. Вернули вырезанное – стыка нет, и переход просто не виден */
    const j = K.findIndex((k, n) => n && i.at > K[n - 1].b - .05 && i.at < k.a + .05), ok = j > 0 && !taken.has(j), d = ok ? Math.min((i.dur || .4) / 2, K[j - 1].n / FPS / 2, K[j].n / FPS / 2) : 0; if (ok) taken.add(j); i.j = ok ? j : 0; i.A = ok ? K[j].at - d : len; i.B = ok ? K[j].at + d : len;
  });
  HOST.cut();
}
const minus = (A, B) => B.reduce((L, [c, d]) => L.flatMap(([a, b]) => d <= a || c >= b ? [[a, b]] : [[a, c], [d, b]].filter(([x, y]) => y - x > .06)), A);

/* ---------- рисование: один и тот же код для экрана и для готового файла ---------- */
const face = (c, w, fs, font, it) => { c.font = `${it ? 'italic ' : ''}${w} ${fs}px "${font}", system-ui, sans-serif`; };
const place = it => it.k === 'sub' ? R.sub : it;
/* рамка Reels: за ней кнопки, подпись и срезанные края. Слова за неё не выходят, даже если ошибся чат или их вытащили пальцем. Картинкам можно */
const SAFE = { l: .078, r: .918, t: .129, b: .796, low: .631, lr: .798 }, edge = bottom => (bottom > SAFE.low * H + 1 ? SAFE.lr : SAFE.r) * W;
const tame = (x, y, w, h) => { const l = SAFE.l * W, t = SAFE.t * H; y = clamp(y, t, Math.max(t, SAFE.b * H - h)); const r = edge(y + h); return [w > r - l ? (l + r - w) / 2 : clamp(x, l, r - w), y]; };
function fence(c) { const [l, r, t, b, m, q] = [SAFE.l * W, SAFE.r * W, SAFE.t * H, SAFE.b * H, SAFE.low * H, SAFE.lr * W]; c.beginPath(); c.moveTo(l, t); c.lineTo(r, t); c.lineTo(r, m); c.lineTo(q, m); c.lineTo(q, b); c.lineTo(l, b); c.closePath(); }
/* ---------- титры. У каждой строки свой шрифт, размер, цвет и плашка, у главного слова свой вид. Считаем так же, как карточка стиля: места слов и плашек совпадают с её образцами ---------- */
const LAID = new WeakMap(), WID = new Map(), SPACED = 'letterSpacing' in CanvasRenderingContext2D.prototype, PREP = new Set('а без в во для до за и из к ко на над не ни но о об обо от по под при про с со у'.split(' ')); let fontsAt = 0;
const ink = (c, q) => { face(c, q.w, q.fs, q.font, q.it); c.textRendering = 'geometricPrecision'; if (SPACED) c.letterSpacing = '0px'; };
/* ширина куска и его высота в долях размера букв: измеряем один раз */
const metr = (c, q, s) => { const k = `${fontsAt}|${q.it ? 'i' : ''}${q.w}|${q.font}|${s}`; let m = WID.get(k); if (!m) { if (WID.size > 4000) WID.clear(); ink(c, { ...q, fs: 200 }); const t = c.measureText(s); WID.set(k, m = { w: t.width / 200, h: (t.actualBoundingBoxAscent + t.actualBoundingBoxDescent) / 200 || .5 }); } return m; };
const wid = (c, q, s) => (metr(c, q, s).w + Math.max(0, [...s].length - 1) * (q.track || 0)) * q.fs;
/* главное слово: свой вид у заголовка или титров заменяет общий look.hot целиком, отличия одного титра ложатся сверху */
const chief = (l, base, st = {}) => ({ ...(base.hot || l.hot), ...st.hot }), marks = it => { const m = chief(R.look, R.look[it.k === 'ttl' ? 'ttl' : 'sub'], it.st); return !!(m.bg || m.fill || m.font || m.w || m.it || m.up || m.sh || m.dim || (m.k || 1) !== 1); };
/* вид строки номер i и главного слова в ней. Описаний меньше, чем строк, – последнее действует и дальше. st у титра сильнее вида из look */
function manner(c, it) {
  const base = R.look[it.k === 'ttl' ? 'ttl' : 'sub'], st = it.st || {}, q = { ...base, ...st }, rows = q.rows && q.rows.length ? q.rows : [{}], k = st.size && base.size ? st.size / base.size : 1, m = chief(R.look, base, st), memo = [];
  return { base, q, m, rows, line: n => memo[n = Math.min(n, rows.length - 1)] ??= (() => {
    const r = rows[n], a = { ...q, ...r, ...st, size: r.size ? r.size * k : q.size }, b = { ...a };
    for (const f of ['w', 'it', 'up', 'track', 'sy']) if (m[f] !== undefined) b[f] = m[f];
    /* другой шрифт того же размера часто кажется мельче: равняем по букве «о» */
    if (m.font) { b.font = m.font; b.w = m.w || 400; b.it = !!m.it; b.size *= clamp(metr(c, a, 'о').h / metr(c, b, 'о').h, 1, 1.35); }
    b.size *= m.k || 1; if (m.fill) { b.fill = m.fill; delete b.fill2; } return [a, b];
  })() };
}
const rim = (b, k, d) => b[k] ?? b.py ?? d; /* запас плашки сверху и снизу, доля размера букв */
function layout(c, it) {
  const p = place(it), face0 = visage((it.A + it.B) / 2), key = [p.x, p.y, p.s, it.text, it.hot, fontsAt, face0].join('|'), was = LAID.get(it); if (was && was.key === key && was.look === R.look && was.st === it.st) return was;
  const { base, q, m, rows, line } = manner(c, it), al = q.al || 'center', hot = new Set((it.hot || []).map(clean)), src = it.text.split('\n').map(l => l.trim().split(/\s+/).filter(Boolean)).filter(l => l.length), l = SAFE.l * W, top = SAFE.t * H, low = SAFE.b * H, sub = it.k === 'sub', right = [], home = { x: base.x ?? p.x, y: base.y ?? p.y };
  let S = p.s, L, G, dx, dy;
  /* раскладываем слова по строкам. part – на какую долю рамки переносить, free – как легло бы без рамки Reels */
  const flow = (part = 1, free) => {
    const out = []; let grp = 0;
    for (const words of src) for (let rest = words; rest.length;) {
      const i = out.length, r = rows[Math.min(i, rows.length - 1)], [A, B] = line(i).map(z => ({ ...z, fs: z.size * S })), own = i < rows.length && r.y !== undefined; if (i && own) grp++;
      const lo = free ? -1e5 : l, hi = free ? 1e5 : (right[grp] || SAFE.r) * W, ax = r.x === undefined ? p.x : r.x + p.x - home.x, X = clamp(ax * W, lo, hi), plate = A.bg, tag = A.bg === undefined && m.bg;
      const ws = rest.map(s => { const h = hot.has(clean(s)), z = h ? B : A, t = z.up ? s.toUpperCase() : s; return { s: t, hot: h, q: z, m: wid(c, z, t), v: 1 }; }), sp = metr(c, A, ' ').w * A.fs, big = n => Math.max(...ws.slice(0, n).map(w => w.q.fs * (w.q.sy || 1)));
      /* титры речи сбоку встают столбиком, текст по центру остаётся по центру, а то, что поставили сбоку руками, просто упирается в рамку */
      const side = al === 'left' ? hi - X : al === 'right' ? X - lo : 2 * Math.min(X - lo, hi - X), lim = Math.min((r.max ?? q.max) * p.s * W, hi - lo, sub || Math.abs(ax - .5) < .02 ? Math.max(side, ...ws.map(w => w.m)) : hi - lo);
      const pad = h => plate ? plate.px * h : 0, inset = h => tag && al !== 'center' ? m.px * h : 0, room = h => lim - 2 * pad(h) - 2 * inset(h), give = A.fit === 'size' || A.fit === 'stretch' ? 1 / .6 : 1, solo = sub && rest === words && ws.every(w => w.hot);
      let n = ws.length, w = ws.reduce((s, x) => s + x.m, 0) + sp * (n - 1), h = big(n);
      /* строку из файла не рвём из-за пары точек: шрифт в телефоне бывает чуть шире, чем у чата. Главное слово на своей строке лучше сделать мельче, чем порвать */
      if (w > room(h) * give * (part < 1 ? part : 1.03) && !(solo && w * .65 <= room(h))) {
        n = w = h = 0; for (const x of ws) { const h1 = Math.max(h, x.q.fs * (x.q.sy || 1)), w1 = n ? w + sp + x.m : x.m; if (n && w1 > room(h1) * give * part) break; n++; w = w1; h = h1; }
        if (n < ws.length && n > 1 && PREP.has(clean(ws[n - 1].s))) { n--; w -= sp + ws[n].m; h = big(n); }
      }
      const a = ws.slice(0, n), space = room(h), sd = pad(h), ins = inset(h); let v = 1, z = 1, gap = sp, x = 0;
      if (A.fit === 'stretch') v = clamp(space / w, .6, 2.6); else if (solo && n === ws.length && w > space) z = Math.max(.65, space / w); else if (A.fit === 'size') z = Math.min(270 * p.s / h, Math.max(.6, space / w)); else if (A.fit === 'words' && n > 1 && space > w) gap += (space - w) / (n - 1);
      for (const u of a) { if (z !== 1) u.q = { ...u.q, fs: u.q.fs * z }; u.v = v; u.m *= z * v; u.x = x; x += u.m + gap * z * v; } w = x - gap * z * v; h *= z;
      const x0 = al === 'left' ? X + ins + sd : al === 'right' ? X - ins - sd - w : X - w / 2, f0 = al === 'left' ? X : al === 'right' ? X - lim : X - lim / 2;
      out.push({ a, w, h, q: A, sd, grp, own: own && r, plate, tag, x0, off: X - ax * W, f: [f0 + ins, f0 + lim - ins], pt: plate ? plate.all ? 0 : rim(plate, 'pt', .05) : tag ? rim(m, 'pt', .01) : 0, pb: plate ? plate.all ? 0 : rim(plate, 'pb', .05) : tag ? rim(m, 'pb', .16) : 0 }); rest = rest.slice(n);
    } return out;
  };
  /* строки одна под другой. Строка со своим местом начинает новую кучку, остальные идут за ней */
  const stack = L => {
    const G = []; for (const o of L) { const g = G[o.grp] ||= { L: [], own: o.own }, e = g.L[g.L.length - 1]; o.cy = e ? e.cy + q.line * Math.max(o.h, (e.h + o.h) / 2) : .6 * o.h; g.L.push(o); g.h = o.cy + .6 * o.h; }
    let under = null; for (const g of G) {
      const a = g.L[0], b = g.L[g.L.length - 1], f = face0; let y = g.own ? (g.own.y + p.y - home.y) * H : p.y * H - (q.va === 'top' ? 0 : q.va === 'bottom' ? g.h : g.h / 2);
      if (g.own && f && !q.fix && !(it.behind ?? q.behind ?? a.q.behind) && y < f[3] * H && y + g.h > f[1] * H && g.L.some(o => Math.min(o.f[1], f[2] * W) - Math.max(o.f[0], f[0] * W) > 8)) y = y + g.h / 2 > (f[1] + f[3]) / 2 * H ? (f[3] + .014) * H : (f[1] - .014) * H - g.h;
      const was = y; y = clamp(y, top, Math.max(top, low - g.h)); if (under !== null) y = Math.max(y, under + (a.pt + .1) * a.h); g.y = y; g.dy = y - was; under = y + g.h + b.pb * b.h;
    }
    const e = G[G.length - 1], up = e ? Math.min(Math.max(0, e.y + e.h - low), G[0].y - top) : 0; if (up > 0) for (const g of G) { g.y -= up; g.dy -= up; } for (const g of G) for (const o of g.L) o.y = g.y + o.cy; return G;
  };
  for (let n = 0; n < 14; n++) {
    L = flow();
    /* перенёсся сам – делим строки поровну, чтобы внизу не висело одно слово */
    if (L.length > src.length) { let lo = .4, hi = 1; for (let k = 0; k < 7; k++) { const e = (lo + hi) / 2; if (flow(e).length > L.length) lo = e; else hi = e; } L = flow(hi); }
    G = stack(L); let again = false; for (const [n, g] of G.entries()) if (!right[n] && g.y + g.h > SAFE.low * H + 1) { right[n] = SAFE.lr; again = true; } if (again) continue;
    const k = Math.min(...L.map(o => ((right[o.grp] || SAFE.r) * W - l) / (o.w + 2 * o.sd)), ...G.map(g => (low - top) / g.h)); if (k < .995) { S *= Math.max(.5, k * .99); continue; } break;
  }
  dx = dy = 0; G.forEach((g, n) => { const a = Math.min(...g.L.map(o => o.x0 - o.sd)), b = Math.max(...g.L.map(o => o.x0 + o.w + o.sd)), hi = (right[n] || SAFE.r) * W, d = a < l ? l - a : b > hi ? Math.max(l - a, hi - b) : 0; for (const o of g.L) o.x0 += d; if (!n) { dx = d + g.L[0].off; dy = g.dy; } g.x0 = Math.min(...g.L.map(o => o.x0)); g.w = Math.max(...g.L.map(o => o.x0 + o.w)) - g.x0; });
  const x0 = G.length ? Math.min(...G.map(g => g.x0)) : p.x * W, w = Math.max(60, ...G.map(g => g.x0 + g.w - x0)), y0 = G.length ? G[0].y : p.y * H, h = Math.max(1, ...G.map(g => g.y + g.h - y0)), cut = L.length > src.length && flow(1, true).length < L.length;
  const o = { q, m, al, lines: L, x: x0 + w / 2, y: y0 + h / 2, w, h, x0, y0, parts: G.map(g => ({ x: g.x0 + g.w / 2, y: g.y + g.h / 2, w: g.w, h: g.h })), to: { x: p.x + dx / W, y: p.y + dy / H, s: S }, moved: cut || S < p.s * .98 || Math.abs(dx) > 8 || Math.abs(dy) > 8, key, look: R.look, st: it.st };
  LAID.set(it, o); return o;
}
/* ---------- где в приёме слова и где вообще что-то нарисовано. Смотрим по готовой картинке, размеру коробки приёма не верим ---------- */
const TB = {}, INK = {}, ROWS = {}, tkey = i => (i.ref || i.id) + '|' + (i.txt || []).join('|'), forget = i => { const k = tkey(i); delete INK[k]; delete TB[k]; delete ROWS[k]; };
function track(c, seen) { for (const n of ['fillText', 'strokeText']) { const f = c[n]; c[n] = (s, x, y, ...a) => { f.call(c, s, x, y, ...a); if (c.globalAlpha < .06 || !String(s).trim()) return; const m = c.measureText(s), t = c.getTransform(); let b = null; for (const X of [x - m.actualBoundingBoxLeft, x + m.actualBoundingBoxRight]) for (const Y of [y - m.actualBoundingBoxAscent, y + m.actualBoundingBoxDescent]) b = grow(b, t.a * X + t.c * Y + t.e, t.b * X + t.d * Y + t.f); seen(b); }; } return c; }
const grow = (b, x, y) => b ? [Math.min(b[0], x), Math.min(b[1], y), Math.max(b[2], x), Math.max(b[3], y)] : [x, y, x, y];
async function feel(L) {
  for (const i of L) { const key = tkey(i); if (i.k !== 'fx' || key in INK) continue; const w = 96, k = w / i.w, h = Math.max(4, Math.round(i.h * k)), c0 = leaf(w, h); let tb = null; const rows = [], words = b => { tb = grow(grow(tb, b[0], b[1]), b[2], b[3]); }, c = track(c0.getContext('2d', { willReadFrequently: true }), b => { b = b.map(v => v / k); words(b); rows.push(b); });
    for (const p of [.45, .65]) try { const time = i.A + (i.B > i.A ? i.B - i.A : i.dur || 2) * p;
      if (KIT(i).js) { const o = {}, b = await Box.draw(i.ref, give({ ...i, B: i.B > i.A ? i.B : i.A + (i.dur || 2) }, time), w * 2, h * 2, {}, o); if (b) { c.setTransform(1, 0, 0, 1, 0, 0); c.drawImage(b, 0, 0, w, h); b.close(); } if (o.tb) words(o.tb); rows.push(...o.rows || []); }
      else { c.setTransform(k, 0, 0, k, (i.w - W) / 2 * k, (i.h - H) / 2 * k); (KIT(i).sheet ? strip : fx)(c, { ...i, x: .5, y: .5, s: 1 }, time, 1); }
    } catch (e) {}
    const d = c.getImageData(0, 0, w, h).data; let ink = null; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (d[(y * w + x) * 4 + 3] > 40) ink = grow(grow(ink, x / k, y / k), (x + 1) / k, (y + 1) / k); INK[key] = ink; TB[key] = tb; ROWS[key] = rows; }
  /* код попросил толщину шрифта, которой ещё не было: место слов измеряем заново, уже с ней */
  const js = L.filter(i => i.k === 'fx' && KIT(i).js); if (js.length && await HOST.more(js.map(i => i.ref))) { js.forEach(forget); await feel(L); }
}
/* место приёма на экране: слова внутри рамки, рисунку вокруг них за рамку можно */
function spot(i) {
  const b = (i.txt || []).length ? TB[tkey(i)] : null; if (!b || (i.w * i.s > .95 * W && i.h * i.s > .95 * H)) return i;
  const X = i.x * W, Y = i.y * H, at = s => [X + (b[0] - i.w / 2) * s, Y + (b[1] - i.h / 2) * s, (b[2] - b[0]) * s, (b[3] - b[1]) * s]; let s = i.s, [x, y, w, h] = at(s), k = Math.min(1, (edge(tame(x, y, w, h)[1] + h) - SAFE.l * W) / w, (SAFE.b - SAFE.t) * H / h);
  if (k < .7) return i; if (k < 1) { s *= k * .995; [x, y, w, h] = at(s); } const [nx, ny] = tame(x, y, w, h); return s === i.s && Math.abs(nx - x) < .5 && Math.abs(ny - y) < .5 ? i : { x: (X + nx - x) / W, y: (Y + ny - y) / H, s };
}
/* каждая строка отдельно: справа внизу кнопки Reels, и широкой строке наверху они не мешают */
const reads = i => { const L = (i.txt || []).length && ROWS[tkey(i)]; if (!L) return true; const z = spot(i), X = v => z.x * W + (v - i.w / 2) * z.s, Y = v => z.y * H + (v - i.h / 2) * z.s; return L.every(b => X(b[0]) > SAFE.l * W - 12 && Y(b[1]) > SAFE.t * H - 12 && Y(b[3]) < SAFE.b * H + 12 && X(b[2]) < edge(Y(b[3]) - 12) + 12); };
/* что из элемента реально видно: по этому решаем, закрыл ли он лицо или соседа */
const shape = (c, it) => { const b = it.k === 'fx' && INK[tkey(it)]; if (!b) return box(c, it); const z = spot(it); return { x: z.x * W + ((b[0] + b[2]) / 2 - it.w / 2) * z.s, y: z.y * H + ((b[1] + b[3]) / 2 - it.h / 2) * z.s, w: (b[2] - b[0]) * z.s, h: (b[3] - b[1]) * z.s }; };
const box = (c, it) => it.k === 'pic' ? { x: it.x * W, y: it.y * H, w: it.w * W, h: it.w * W / it.r } : it.k === 'fx' ? (z => ({ x: z.x * W, y: z.y * H, w: it.w * z.s, h: it.h * z.s }))(spot(it)) : layout(c, it);
function rr(c, x, y, w, h, r) { r = Math.max(0, Math.min(r, w / 2, h / 2)); c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }
const shade = (c, s, F) => { const k = c.getTransform().a; c.shadowColor = s ? s[0] : 'transparent'; c.shadowBlur = s ? F * s[1] * k : 0; c.shadowOffsetX = 0; c.shadowOffsetY = s ? F * (s[2] || 0) * k : 0; };
/* букв на листе не видно: цвета слишком близкие */
const LUM = {}, light = (c, v) => LUM[v] ??= (() => { c.fillStyle = '#000'; c.fillStyle = v; const h = String(c.fillStyle), n = h[0] === '#' ? [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)) : (h.match(/[\d.]+/g) || [0, 0, 0]).slice(0, 3).map(Number); return n.reduce((s, x, i) => s + [.2126, .7152, .0722][i] * (x / 255) ** 2.2, 0); })(), pale = (c, a, b) => { const [x, y] = [light(c, a), light(c, b)].sort((p, q) => q - p); return (x + .05) / (y + .05) < 1.9; };
/* мягкая тёмная дымка под строками: под самими словами темнота ровно o, наружу плавно сходит на нет. Считаем формулой: готовые фильтры холста на айфоне выключены */
function dusk(L, o) {
  const w = 90, h = 160, cv = leaf(w, h), c = cv.getContext('2d'), k = W / w, D = c.createImageData(w, h), A = new Float32Array(w * h).fill(1), off = (n, a, b) => Float32Array.from({ length: n }, (_, i) => Math.max(0, a - (i + .5) * k, (i + .5) * k - b) ** 2);
  for (const l of L) { const X = off(w, l.x0 - 26, l.x0 + l.w + 26), Y = off(h, l.y - .6 * l.h - 14, l.y + .6 * l.h + 14); for (let y = 0, j = 0; y < h; y++) for (let x = 0; x < w; x++, j++) A[j] *= 1 - Math.exp(-(X[x] + Y[y]) / 4608); }
  for (let j = 0; j < A.length; j++) D.data[j * 4 + 3] = Math.round((1 - A[j]) * Math.min(1, o) * 255); c.putImageData(D, 0, 0); return cv;
}
/* каждая буква отдельно: для печати по буквам и для браузеров, которые не умеют расстояние между буквами */
const spell = (c, q, s, f) => { const H = [...s], tr = (q.track || 0) * q.fs; let p = ''; H.forEach((h, n) => { f(h, (n ? c.measureText(p).width : 0) + n * tr, n); p += h; }); };
/* когда появляется каждая буква. Мелкая строка печатается быстрее крупной, вся печать занимает не больше share времени титра */
function typed(L, cps, rows, dur, share) { let t = 0; const T = L.lines.map((o, i) => o.a.map(u => [...u.s].map(() => { if (i >= rows) return -1; const v = t; t += 1 / (o.h < 60 ? cps * 1.6 : cps); return v; }))), k = Math.min(1, dur * share / (t || 1)); return { T: T.map(l => l.map(w => w.map(v => v < 0 ? -1 : v * k))), end: t * k + .12 }; }
/* e – сколько титр уже на экране, calm – ролик стоит на паузе и титр виден целиком. part: 1 – только строки за человеком, 2 – только остальные */
function text(c, it, e = 1e9, calm = true, part = 0) {
  const L = layout(c, it), { q, m } = L, V = L.lines.filter(o => !part || !!o.q.behind === (part === 1)); if (!V.length) return; const dur = (it.B ?? it.b) - (it.A ?? it.a), scr = stage(it.A + e, 1), lay = scr && (scr.cut || L.x < scr.x || L.x > scr.x + scr.w || L.y < scr.y || L.y > scr.y + scr.h) ? scr.text : '', sh = lay ? null : q.sh, IN = calm ? '' : q.in, up = p => 1 - (1 - p) ** 3;
  c.save(); c.textBaseline = 'alphabetic'; c.textAlign = 'left'; const a0 = c.globalAlpha;
  if (IN === 'soft' && e < .25) c.globalAlpha *= up(clamp(e / .25, 0, 1)); if (IN === 'jump' && e < .3) { const p = clamp(e / .3, .001, 1), k = .7 + .3 * EASE.back(p); c.globalAlpha *= Math.min(1, p * 4); c.translate(L.x, L.y); c.scale(k, k); c.translate(-L.x, -L.y); }
  const ty = calm ? null : q.type ? typed(L, q.type.cps || 30, +q.type.rows || 99, dur, .6) : IN === 'letters' ? typed(L, 30, 99, dur, .4) : null, now = ty && e < ty.end ? ty.T : null;
  if (q.dim && q.dim.o && !lay) c.drawImage(L['dusk' + part] ||= dusk(V, q.dim.o), 0, 0, W, H);
  const born = (i, j) => { const B = now && now[i][j]; return !B || B[0] < 0 ? 1 : clamp((e - B[0]) / .12, 0, 1); }; /* при печати плашка появляется вместе с первой буквой */
  /* слова, которые ещё не сказаны, бледнее. Время слов чат кладёт в say, без него делим время титра по буквам */
  let said = null; if (q.later < 1) { const N = L.lines.flatMap(o => o.a), S = N.reduce((s, u) => s + [...u.s].length + 1, 0), T = Array.isArray(it.say) && it.say.length === N.length ? it.say.map(v => out(v) - it.A) : null; let n = 0; said = new Map(N.map((u, i) => { const t = T ? T[i] : n / S * dur * .9; n += [...u.s].length + 1; return [u, mix(q.later, 1, clamp((e - t) / .1 + .5, 0, 1))]; })); }
  /* дымка только под главным словом. Появляется вместе с ним */
  if (m.dim && m.dim.o && !lay) { const A = V.flatMap(o => o.a.map((u, j) => u.hot && { x0: o.x0 + u.x, y: o.y, w: u.m, h: u.q.fs * (u.q.sy || 1), a: born(L.lines.indexOf(o), j) * (said ? said.get(u) : 1) }).filter(Boolean)), a = Math.max(0, ...A.map(u => u.a)); if (a) { const g = c.globalAlpha; c.globalAlpha *= a; c.drawImage(L['haze' + part] ||= dusk(A, m.dim.o), 0, 0, W, H); c.globalAlpha = g; } }
  /* плашки: под всем титром, под строкой, под главным словом. Соседние главные слова стоят на одной плашке */
  const sheet = (b, x, y, w, h, r, a = 1) => { if (a <= 0) return; c.save(); c.globalAlpha *= (b.o ?? 1) * a; c.fillStyle = b.fill1 || b.fill; if (b.rot) { c.translate(x + w / 2, y + h / 2); c.rotate(b.rot * Math.PI / 180); c.translate(-x - w / 2, -y - h / 2); } rr(c, x, y, w, h, r); c.fill(); c.restore(); }, whole = V.filter(o => o.plate && o.plate.all);
  if (whole.length) { const b = whole[0].plate, z = whole[0].h, x = Math.min(...whole.map(o => o.x0)) - b.px * z, y = Math.min(...whole.map(o => o.y - .6 * o.h)) - rim(b, 'pt', .05) * z; sheet(b, x, y, Math.max(...whole.map(o => o.x0 + o.w)) + b.px * z - x, Math.max(...whole.map(o => o.y + .6 * o.h)) + rim(b, 'pb', .05) * z - y, (b.r || 0) * z); }
  for (const o of V) {
    const i = L.lines.indexOf(o); if (o.plate && !o.plate.all) sheet(o.plate, o.x0 - o.sd, o.y - (.6 + o.pt) * o.h, o.w + 2 * o.sd, (1.2 + o.pt + o.pb) * o.h, (o.plate.r || 0) * o.h, born(i, 0));
    if (o.tag) for (let j = 0; j < o.a.length; j++) if (o.a[j].hot) { let n = j; while (o.a[n + 1] && o.a[n + 1].hot) n++; const u = o.a[j], F = u.q.fs, z = F * (u.q.sy || 1), x = o.x0 + u.x - m.px * F; sheet({ ...m, fill1: m.bg }, x, o.y - z * (.5 + o.pt), o.x0 + o.a[n].x + o.a[n].m + m.px * F - x, z * (1 + o.pt + o.pb), (m.r || 0) * F, born(i, j)); j = n; }
  }
  /* сначала тени всех строк, потом буквы: тень нижней строки не ложится на верхнюю. У главного слова тень может быть своя */
  const hsh = lay ? null : m.sh;
  for (const pass of sh || hsh ? [1, 2] : [2]) L.lines.forEach((o, i) => V.includes(o) && o.a.forEach((u, j) => {
    const z = u.q, sy = z.sy || 1, dark = pass === 1, light = said ? said.get(u) : 1, own = u.hot && hsh || (u.hot && o.tag ? null : sh); if (dark ? !own : own && light < 1) return;
    c.save(); c.globalAlpha *= light; c.translate(o.x0 + u.x, o.y + .35 * z.fs * sy); if (u.v !== 1 || sy !== 1) c.scale(u.v, sy); ink(c, z); shade(c, dark ? own : null, z.fs);
    if (z.fill2) { const g = c.createLinearGradient(-u.x / u.v, 0, (o.w - u.x) / u.v, 0); g.addColorStop(0, z.fill); g.addColorStop(1, z.fill2); c.fillStyle = g; } else c.fillStyle = lay && !o.plate && !(u.hot && o.tag) && ((it.k !== 'ttl' && !(u.hot && m.fill)) || pale(c, z.fill, scr.fill)) ? lay : z.fill;
    const put = (s, x) => { if (z.ol) { c.lineJoin = 'round'; c.lineWidth = z.fs * z.ol[1] * 2; c.strokeStyle = z.ol[0]; c.strokeText(s, x, 0); if (dark) shade(c); } c.fillText(s, x, 0); }, B = now && now[i][j];
    if (B && B[B.length - 1] + .12 > e) spell(c, z, u.s, (s, x, n) => { const p = B[n] < 0 ? 1 : up(clamp((e - B[n]) / .12, 0, 1)); if (p <= 0) return; c.save(); c.globalAlpha *= p; c.translate(0, 6 * (1 - p)); put(s, x); c.restore(); });
    else if (z.track && !SPACED) spell(c, z, u.s, put); else { if (SPACED) c.letterSpacing = ((z.track || 0) * z.fs).toFixed(2) + 'px'; put(u.s, 0); }
    c.restore();
  })); c.globalAlpha = a0; c.restore();
}
/* приёмы лежат в шаблоне один раз, в kit. На ленте только место и то, что отличается */
const KIT = i => i.ref && R.kit && R.kit[i.ref] || {}, copy = x => JSON.parse(JSON.stringify(x));
const dress = i => { const b = KIT(i); for (const n of ['w', 'h', 'txt', 'img', 'col', 'snd', 'vol', 'dur']) if (i[n] === undefined && b[n] !== undefined) i[n] = copy(b[n]); if (i.k === 'fx') { i.x ??= b.x ?? .5; i.y ??= b.y ?? .5; i.s ??= 1; } return i; };
/* приём собран из пяти деталей: плашка, текст, число, картинка, линия. У каждой есть начало, длина и откуда она выезжает */
const EASE = { out: p => 1 - (1 - p) ** 3, back: p => 1 + 2.7 * (p - 1) ** 3 + 1.7 * (p - 1) ** 2, line: p => p };
function fx(c, it, time, raw) {
  const z = raw ? it : spot(it);
  const e = time - it.A, G = give(it, time), as = v => typeof v === 'string' && v[0] === '@' ? G.col[v.slice(1)] ?? G.font[v.slice(1)] ?? '#fff' : v; c.save(); c.translate(z.x * W, z.y * H); c.scale(z.s, z.s); c.translate(-it.w / 2, -it.h / 2); if ('letterSpacing' in c) c.letterSpacing = '0px';
  for (const l of it.L || KIT(it).L || []) {
    const at = l.when === undefined ? l.at || 0 : Math.max(0, out(l.when) - it.A); if (e < at - .001) continue;
    const p = l.dur ? EASE[l.ease || 'out'](clamp((e - at) / l.dur, 0, 1)) : 1, v = (k, d) => mix((l.from || {})[k] ?? l[k] ?? d, (l.to || {})[k] ?? l[k] ?? d, p);
    c.save(); c.translate(l.x + v('dx', 0), l.y + v('dy', 0)); c.rotate(v('rot', 0) * Math.PI / 180); const big = Math.max(.001, v('k', 1)); c.scale(big, big); c.globalAlpha = clamp(v('o', 1), 0, 1);
    if (l.t === 'rect') { const w = v('w', 100), h = v('h', 100); if (w > .5) { c.fillStyle = as(l.fill); rr(c, l.al === 'left' ? 0 : -w / 2, -h / 2, w, h, l.r || 0); c.fill(); } }
    const im = l.t === 'img' && IMG[l.slot === undefined ? l.src : (it.img || [])[l.slot]]; if (im) { if (l.r) { rr(c, -l.w / 2, -l.h / 2, l.w, l.h, l.r); c.clip(); } fit(c, im, im.width, im.height, -l.w / 2, -l.h / 2, l.w, l.h); }
    if (l.t === 'text' || l.t === 'num') { const s = l.slot === undefined ? l.text : it.txt[l.slot]; face(c, l.w || 400, l.size, as(l.font) || R.look.sub.font, l.it); c.textAlign = l.al || 'center'; c.textBaseline = 'alphabetic'; c.fillStyle = as(l.fill) || '#fff'; shade(c, l.sh, l.size); c.fillText(l.t === 'num' ? (s || '{n}').replace('{n}', Math.round(v('n', 0)).toLocaleString('ru-RU')) : s || '', 0, l.size * .35); }
    if (l.t === 'path' && p > .01) { c.strokeStyle = as(l.fill); c.lineWidth = l.lw || 10; c.lineCap = c.lineJoin = 'round'; if (l.len && p < 1) c.setLineDash([l.len * p, l.len * 3]); c.stroke(new Path2D(l.d)); }
    c.restore();
  }
  c.restore();
}
/* движущаяся картинка: все её кадры лежат на одном листе с прозрачным фоном */
function strip(c, it, time, raw) {
  const z = raw ? it : spot(it);
  const s = KIT(it).sheet, im = IMG[s.src]; if (!im) return; const n = Math.floor((time - it.A) * (s.fps || 15) + 1e-6), f = s.loop ? n % s.n : Math.min(n, s.n - 1), w = im.width / s.cols, h = im.height / Math.ceil(s.n / s.cols);
  c.drawImage(im, f % s.cols * w, Math.floor(f / s.cols) * h, w, h, z.x * W - it.w * z.s / 2, z.y * H - it.h * z.s / 2, it.w * z.s, it.h * z.s);
}
function fit(c, im, iw, ih, x, y, w, h, z = 1, ax = .5, ay = .5) { const k = Math.max(w / iw, h / ih) * z, sw = w / k, sh = h / k; c.drawImage(im, Math.max(0, iw - sw) * ax, Math.max(0, ih - sh) * ay, sw, sh, x, y, w, h); }
const vis = (it, time = t) => time >= it.A - .001 && time < it.B - .001;
/* наезд камеры на слове */
function cam(time) { let r = [1, .5, .5]; for (const i of R.items) if (i.k === 'cam' && vis(i, time)) r = [mix(1, i.z, EASE[i.ease || 'out'](clamp((time - i.A) / (i.in || .01), 0, 1))), i.x, i.y]; return r; }
const Z = { pic: 1, fx: 2 }, ONVIDEO = new Set(['cam', 'shot', 'join', 'screen']);
/* «Ровные цвета»: мягко приглушает светлое, кожу бережёт. Ложится на каждый кадр видео сразу, до титров и картинок. "tone": "net" в шаблоне – как снято.
   Две записи одной формулы: первая для видеокарты, вторая для всего остального. Цвета от 0 до 1 */
const EVEN = 'vec3 even(vec3 c){float t=min(dot(c,vec3(.2126,.7152,.0722))*2.,1.),w=clamp((c.r-c.b)*2.,0.,1.),d=.05*t*(2.-t)*(1.-.5*w);return c-min(vec3(d),c*.5);}';
function even(r, g, b) { const t = Math.min((.2126 * r + .7152 * g + .0722 * b) * 2, 1), d = .05 * t * (2 - t) * (1 - .5 * clamp((r - b) * 2, 0, 1)); return [r - Math.min(d, r * .5), g - Math.min(d, g * .5), b - Math.min(d, b * .5)]; }
/* само видео: кадр с наездом камеры, без титров */
function footage(c, time, bg) {
  const [z, ax, ay] = cam(time);
  if (bg) fit(c, bg, bg.videoWidth || bg.width, bg.videoHeight || bg.height, 0, 0, W, H, z, ax, ay);
  else { c.fillStyle = '#1c2747'; c.fillRect(0, 0, W, H); HOST.empty(c, time); }
}
/* made – то, что к этому кадру нарисовала коробка: видео с переходом и приёмы поверх */
function frame(c, time, bg, made = {}) {
  const s = stage(time), e = i => time - i.A, film = () => { if (made.bg) c.drawImage(made.bg, 0, 0, W, H); else footage(c, time, bg); };
  if (!s || s.cut) { film(); if (!made.dim) gloom(c); if (s && made.man) { c.save(); c.globalAlpha *= s.p; c.fillStyle = s.fill; c.fillRect(0, 0, W, H); c.restore(); } } else { c.fillStyle = s.fill; c.fillRect(0, 0, W, H); inside(c, s, film); }
  const put = (i, part = 0, c1 = c) => {
    if (i.k === 'fx') { const b = KIT(i); if (b.js) { const z = spot(i), m = made.fx && made.fx[i.id]; m && c1.drawImage(m, z.x * W - i.w * z.s / 2, z.y * H - i.h * z.s / 2, i.w * z.s, i.h * z.s); } else b.sheet ? strip(c1, i, time) : fx(c1, i, time); } else if (i.k === 'pic') photoOn(c1, i, e(i), !!made.calm); else text(c1, i, e(i), !!made.calm, part);
  }, all = (L, part) => { for (let n = 0; n < L.length; n++) if (L[n].k === 'pic') { const a = [L[n]]; while (L[n + 1] && L[n + 1].k === 'pic') a.push(L[++n]); veil(c, l => a.forEach(i => put(i, 0, l))); } else put(L[n], half(L[n]) ? part : 0); };
  const L = R.items.filter(i => !ONVIDEO.has(i.k) && vis(i, time)).sort((a, b) => (a.z ?? Z[a.k] ?? 3) - (b.z ?? Z[b.k] ?? 3));
  if (made.man) { all(L.filter(i => rear(i) || half(i)), 1); (made.dim ? (x, draw) => draw(x) : veil)(c, l => inside(l, s && !s.cut ? s : null, () => l.drawImage(made.man, 0, 0, W, H), true)); all(L.filter(i => !rear(i)), 2); } else all(L, 0);
}
/* ---------- видео не на весь кадр: в карточке или круге, на половине листа, человек на цветном фоне. Вид лежит в look.screen. «Весь ролик» страница держит сама, «в начале» и «местами» – там, где стоит элемент screen ---------- */
/* куда встаёт видео: окно в точках кадра, углы, увеличение и сдвиг. Лицо встаёт в середину окна, макушка может выходить за верхний край */
function pane(q) {
  if (q.kind === 'person') return { cut: true, x: 0, y: 0, w: W, h: H, r: 0, z: 1, ox: 0, oy: 0 };
  const f = R.face || [.36, .3, .64, .48], fx = (f[0] + f[2]) / 2 * W, fy = f[1] * H, fh = (f[3] - f[1]) * H, half = q.kind === 'half', ring = q.kind === 'circle', brow = fy + .15 * fh; let x = 0, y = 0, w = W, h = H / 2, r = 0, z, oy;
  if (half) { y = q.man === 'bottom' ? H / 2 : 0; z = clamp(.36 * h / fh, 1, 1.5); oy = y + .46 * h - (fy + fh / 2) * z; }
  else { w = (q.w ?? (ring ? .74 : .84)) * W; h = ring ? w : (q.h ?? .5) * H; x = (q.x ?? .5) * W - w / 2; y = (q.y ?? .63) * H - h / 2; r = ring ? w / 2 : q.r ?? 56; z = clamp((q.head ? .34 : .3) * h / fh, w / W, 1.6); if (q.head) z = Math.max(z, Math.min(1.6, h / (H - brow))); oy = q.head ? y - brow * z : y + .42 * h - (fy + fh / 2) * z; }
  z = Math.max(z, w / W, h / H); const fw = (f[2] - f[0]) * W * z, ox = clamp(x + w / 2 - fx * z, x + w - W * z, x); oy = clamp(oy, y + h - H * z, y);
  return { x, y, w, h, r, z, ox, oy, head: q.head && !half ? [Math.max(x, ox + fx * z - 1.35 * fw), Math.min(x + w, ox + fx * z + 1.35 * fw)] : null };
}
/* какой экран сейчас. Включается и уходит плавно, за треть секунды. whole – каким он будет, когда встанет */
function stage(time, whole) {
  const l = R.look.screen, i = R.items.find(i => i.k === 'screen' && vis(i, time)); if (!i && !(l && l.all)) return null; const q = { ...l, ...(i && i.st) }, s = pane(q), e = i && !whole ? clamp(Math.min(i.A < .05 ? 1 : (time - i.A) / .35, i.B > len - .05 ? 1 : (i.B - time) / .35), 0, 1) : 1, p = e * e * (3 - 2 * e);
  if (p < 1 && !s.cut) for (const [k, v] of Object.entries({ x: 0, y: 0, w: W, h: H, r: 0, z: 1, ox: 0, oy: 0 })) s[k] = mix(v, s[k], p); return { ...s, p, fill: q.fill, text: q.text };
}
const needs = s => !!s && !!(s.cut || s.head), visage = time => { const f = R.face, s = f && stage(time, 1); return !s || s.cut ? f : [(f[0] * W * s.z + s.ox) / W, (f[1] * H * s.z + s.oy) / H, (f[2] * W * s.z + s.ox) / W, (f[3] * H * s.z + s.oy) / H]; };
/* рисуем внутри окна. out – голове можно выйти за верхний край */
function inside(c, s, draw, out) { if (!s) return draw(); c.save(); rr(c, s.x, s.y, s.w, s.h, s.r); if (out && s.head) c.rect(s.head[0], -10, s.head[1] - s.head[0], s.y + Math.min(s.h / 2, s.r + 40) + 10); c.clip(); c.save(); c.translate(s.ox, s.oy); c.scale(s.z, s.z); draw(); c.restore(); if (!out) gloom(c); c.restore(); }
/* затемнение ложится на видео и на картинки, а на слова нет. Картинки и человека поэтому сначала рисуем на отдельный прозрачный слой */
function gloom(c) { const s = R.look.shade; if (!s) return; const k = v => `rgba(0,0,0,${v})`; if (s.where === 'all') c.fillStyle = k(s.o); else { const g = s.where === 'top' ? c.createLinearGradient(0, 0, 0, .6 * H) : c.createLinearGradient(0, H, 0, .4 * H); g.addColorStop(0, k(s.o)); g.addColorStop(1, k(0)); c.fillStyle = g; } c.fillRect(0, 0, W, H); }
let LAY = null;
function veil(c, draw) {
  if (!R.look.shade) return draw(c); const { width, height } = c.canvas; if (!LAY || LAY.width !== width || LAY.height !== height) LAY = leaf(width, height);
  const l = LAY.getContext('2d'); l.setTransform(1, 0, 0, 1, 0, 0); l.globalCompositeOperation = 'source-over'; l.clearRect(0, 0, width, height); l.setTransform(c.getTransform()); draw(l); l.globalCompositeOperation = 'source-atop'; gloom(l); c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.drawImage(LAY, 0, 0); c.restore();
}
/* картинка: углы, наклон, белая рамка и появление из look.pic, у самой картинки могут быть свои. Соседние наклоняются в разные стороны */
function photoOn(c, i, e, calm) {
  const im = IMG[i.src]; if (!im) return; const q = { ...R.look.pic, ...i.st }, w = i.w * W, h = w / i.r, n = im.clear ? 0 : q.ol || 0, r = im.clear ? 0 : q.round || 0, tilt = i.rot ?? (q.rot || 0) * (R.items.filter(x => x.k === 'pic' && (x.A < i.A || (x.A === i.A && x.x < i.x))).length % 2 ? 1 : -1), IN = calm ? '' : q.in;
  if (!n && !r && !tilt && !IN) return fit(c, im, im.width, im.height, i.x * W - w / 2, i.y * H - h / 2, w, h);
  c.save(); c.translate(i.x * W, i.y * H); if (tilt) c.rotate(tilt * Math.PI / 180); if (IN === 'soft' && e < .25) c.globalAlpha *= EASE.out(clamp(e / .25, 0, 1)); if (IN === 'jump' && e < .3) { const p = clamp(e / .3, .001, 1), k = .7 + .3 * EASE.back(p); c.globalAlpha *= Math.min(1, p * 4); c.scale(k, k); }
  if (n) { c.fillStyle = '#fff'; rr(c, -w / 2 - n, -h / 2 - n, w + 2 * n, h + 2 * n, r ? r + n : 0); c.fill(); } if (r) { rr(c, -w / 2, -h / 2, w, h, r); c.clip(); } fit(c, im, im.width, im.height, -w / 2, -h / 2, w, h); c.restore();
}
/* ---------- за человеком. Чат ставит behind у элемента, у приёма в kit или у вида в look, на странице это кнопка «За головой». Самого человека вырезает man.js ---------- */
const rear = i => !ONVIDEO.has(i.k) && !!(i.behind ?? KIT(i).behind ?? ('ttl pic'.includes(i.k) ? R.look[i.k] || {} : {}).behind), half = i => 'sub ttl cap'.includes(i.k) && i.behind !== false && !rear(i) && (({ ...R.look[i.k === 'ttl' ? 'ttl' : 'sub'], ...i.st }).rows || []).some(r => r.behind), cutter = i => rear(i) || half(i) || (KIT(i).man && !Box.bad[i.ref]), manned = time => needs(stage(time)) || R.items.some(i => vis(i, time) && cutter(i)), wants = () => R.items.some(i => i.B > i.A && (cutter(i) || (i.k === 'screen' && needs(stage((i.A + i.B) / 2))))) || needs(stage(0));
let MAN = 0, lift = null, CUT = [0, 0]; const HID = {}; const snip = (...a) => { const t = performance.now(), m = Man.cut(...a); CUT[0]++; CUT[1] += performance.now() - t; return m; }; /* MAN: 0 – ещё не был нужен, 1 – загружается, 2 – готов, -1 – не вышло. lift – кого только что поставили за голову */
async function crew() { if (MAN === 2 || !wants()) return; MAN = 1; try { await Man.ready(); MAN = 2; ODD = ODD.filter(o => !/^человек не вырезан/.test(o[0])); } catch (e) { MAN = -1; odd(`человек не вырезан, модель не загрузилась (${e.message}). То, что должно стоять за ним, стоит перед ним, а вместо цветного фона видно само видео`); } }
const person = () => { if (!MAN) crew().then(() => HOST.view()); return MAN === 2; };
const hides = (i, time = t) => { const b = shape(RULE, i), s = stage(time, 1) || { z: 1, ox: 0, oy: 0 }, X = v => (v - s.ox) / s.z / W, Y = v => (v - s.oy) / s.z / H; return Man.cover(X(b.x - b.w / 2), Y(b.y - b.h / 2), X(b.x + b.w / 2), Y(b.y + b.h / 2)); };
/* поставили за голову, а там ничего не видно: поднимаем к макушке, пока не откроется большая часть */
function raise(i) { const y = i.y, was = hides(i), few = i.k === 'pic' ? .34 : .14; if (was < few + .12) return; let best = was - .08, at = y; for (let n = 0; n < 70 && i.y > .1; n++) { i.y -= .012; const c = hides(i); if (c < best) { best = c; at = i.y; } if (c < few) break; } i.y = at; settle(i); }
/* ---------- приёмы, которые чат нарисовал кодом. Их выполняет коробка (box.js), сюда возвращается готовая картинка ---------- */
const coded = time => R.kit ? R.items.filter(i => vis(i, time) && KIT(i).js && !Box.bad[i.ref]) : [], joinAt = time => R.kit && R.items.find(i => i.k === 'join' && vis(i, time));
function give(i, time) {
  const L = R.look, d = i.B - i.A, p = clamp((time - i.A) / d, 0, 1), full = i.k !== 'fx', f = full ? R.face : visage(time), z = { x: i.x ?? .5, y: i.y ?? .5, s: i.s || 1 };
  return { p, face: f ? full ? [f[0] * W, f[1] * H, f[2] * W, f[3] * H] : f.map((v, n) => n % 2 ? (v * H - z.y * H) / z.s + i.h / 2 : (v * W - z.x * W) / z.s + i.w / 2) : null, t: p * d, dur: d, w: full ? W : i.w, h: full ? H : i.h, txt: i.txt || [], img: i.img || [], col: { text: L.sub.fill, accent: L.hot.bg || L.hot.fill || L.sub.fill, dark: '#14161c', light: '#ffffff', ...L.col, ...i.col }, font: { main: L.sub.font, title: L.ttl.font, accent: L.hot.font || L.ttl.font, hand: L.hot.font || L.ttl.font, ...L.font }, wt: L.wt };
}
let pot = null;
function plate(time, im, px) { const h = Math.round(px * H / W); if (!pot || pot.width !== px) pot = self.OffscreenCanvas ? new OffscreenCanvas(px, h) : leaf(px, h); const c = pot.getContext('2d', { alpha: false }); c.setTransform(px / W, 0, 0, px / W, 0, 0); footage(c, time, im); return pot.transferToImageBitmap ? pot.transferToImageBitmap() : pot; }
/* затемнённая копия кадра или человека для приёма кодом: видео темнеет, а лист, который кладёт сам приём, остаётся светлым */
function dusky(im, px) { const o = new OffscreenCanvas(px, Math.round(px * H / W)), c = o.getContext('2d'); c.setTransform(px / W, 0, 0, px / W, 0, 0); c.drawImage(im, 0, 0, W, H); c.globalCompositeOperation = 'source-atop'; gloom(c); if (im.close) im.close(); return o.transferToImageBitmap(); }
/* стоп-кадр: у приёма shot стоит "hold": true. Пока он идёт, видео стоит на кадре, с которого он начался, а голос продолжается.
   Сборка доходит до этого кадра сама и запоминает его. Открыли ролик на середине приёма – кадр приносит страница: other(-1, false, приём). null – кадра пока нет, видно само видео.
   thaw – запомненное больше не годится. Холсты остаются для следующих кадров: айфон не любит, когда новые заводят на каждую перемотку.
   У быстрой сборки память своя, other.frozen: просмотр под окном сборки продолжает рисовать и подменил бы ей кадр */
const FROZEN = new Map(), isFrozen = i => i.k === 'shot' && !!(i.hold ?? KIT(i).hold), freezeStart = i => Math.ceil(i.A * FPS - .03) / FPS, frozenAt = time => coded(time).filter(isFrozen), thaw = () => { for (const f of FROZEN.values()) f.key = ''; };
function frozenFrame(i, time, bg, other) {
  const kept = other.frozen || FROZEN, from = freezeStart(i), key = `${from} ${bg.width} ${bg.height}`, was = kept.get(i.id); if (was && was.key === key) return was.im; const im = time < from + .99 / FPS ? bg : other(-1, false, i); if (!im) return null;
  const fits = was && was.im.width === bg.width && was.im.height === bg.height, copy = fits ? was.im : leaf(bg.width, bg.height); copy.getContext('2d').drawImage(im, 0, 0, copy.width, copy.height); kept.set(i.id, { key, im: copy }); if (kept.size > 2) kept.delete(kept.keys().next().value); return copy;
}
/* px – ширина кадра в точках, other(j, after) – кадр с другой стороны стыка j */
let HOLD = null; /* пока тянут пальцем, кадр стоит: человека второй раз не вырезаем */
async function cook(time, bg, px, other, still) {
  const L = coded(time), made = {}, who = manned(time) && person(); if (!L.length && !who) return made; const scr = stage(time), dim = !!R.look.shade && !!self.OffscreenCanvas && (!scr || scr.cut); let now = null; const shot = joinAt(time) ? NaN : seg(time);
  const frozen = new Map(); if (bg) for (const i of L.filter(isFrozen)) { const im = frozenFrame(i, time, bg, other); if (!im) break; frozen.set(i, im); }
  /* наезд камеры во время стоп-кадра идёт дальше, но не дальше куска, с которого взят кадр: на склейке замерший кадр не прыгает */
  const frozenPlate = i => { const k = K[seg(freezeStart(i))]; return plate(Math.min(time, k.at + (k.n - 1) / FPS), frozen.get(i), px); };
  for (const i of L.filter(i => i.k !== 'fx').sort((a, b) => (a.k === 'join') - (b.k === 'join'))) {
    const one = now || (frozen.has(i) ? frozenPlate(i) : plate(time, bg, px)); let pics = { now: one };
    if (i.k === 'join') { const at = K[i.j].at, after = time >= at - 1e-6, o = other(i.j, after), two = o || !bg ? plate(after ? at - 1 / FPS : at, o, px) : await createImageBitmap(one); pics = after ? { prev: two, next: one } : { prev: one, next: two }; }
    else if (who && KIT(i).man) pics.man = snip(one, time, px, i.id, shot);
    if (dim) { const old = now && pics.next === one ? 'next' : now && pics.prev === one ? 'prev' : ''; for (const n of Object.keys(pics)) if (i.k === 'join' ? n !== old : !now) pics[n] = dusky(pics[n], px); }
    now = await Box.draw(i.ref, give(i, time), px, px * H / W, pics);
  }
  if (now) { made.bg = now; made.dim = dim; } const k = px / W, back = who ? R.items.filter(i => vis(i, time) && (rear(i) || half(i))) : [];
  if (who && (back.length || needs(scr) || L.some(i => i.k === 'fx' && KIT(i).man))) { if (HOLD && still && HOLD.at === time) made.man = HOLD.man; else { const p = now || plate(time, bg, px); made.man = snip(p, time, px, '', shot); if (p !== now && p.close) p.close(); if (still) { HOLD && HOLD.man.close(); HOLD = made.man.close ? { at: time, man: made.man } : null; } }
    for (const i of back.filter(rear)) { if (lift === i.id) { lift = null; raise(i); HOST.saved(); } const c = hides(i, time), h = HID[i.id]; HID[i.id] = h ? [h[0] + 1, Math.min(h[1], c)] : [1, c]; } }
  /* приёму поверх видео человек приходит уже обрезанным по размеру приёма: нарисовал в нуле, и он встал ровно на себя */
  const crop = i => { const z = spot(i), w = i.w * z.s * k, h = i.h * z.s * k, o = new OffscreenCanvas(Math.max(1, Math.round(w)), Math.max(1, Math.round(h))), c = o.getContext('2d'); c.setTransform(k, 0, 0, k, w / 2 - z.x * px, h / 2 - z.y * px * H / W); inside(c, scr && !scr.cut ? scr : null, () => c.drawImage(made.man, 0, 0, W, H), true); if (R.look.shade && !made.dim) { c.globalCompositeOperation = 'source-atop'; gloom(c); } return o.transferToImageBitmap(); };
  made.fx = {}; await Promise.all(L.filter(i => i.k === 'fx').map(async i => { made.fx[i.id] = await Box.draw(i.ref, give(i, time), i.w * i.s * k, i.h * i.s * k, made.man && KIT(i).man ? { man: crop(i) } : {}); })); return made;
}
const free1 = made => [made.bg, made.man, ...Object.values(made.fx || {})].forEach(b => b && b.close && !(HOLD && HOLD.man === b) && b.close());

/* ---------- место на экране ---------- */
/* упёрлись в рамку: в правках остаётся то место, которое видно, а не то, куда ушёл палец */
function settle(it) {
  if (it.k === 'pic') return; if (it.k === 'fx') { const z = spot(it); if (z !== it) Object.assign(it, { x: z.x, y: z.y, s: z.s }); return; }
  const L = layout(RULE, it); if (L.moved) Object.assign(place(it), L.to);
}
/* ставим туда, где не закрыты лицо, титры и картинки, и как можно ближе к обычному месту */
const over = (a, b, m = 0) => Math.max(0, (a.w + b.w) / 2 + m - Math.abs(a.x - b.x)) * Math.max(0, (a.h + b.h) / 2 + m - Math.abs(a.y - b.y)), head = i => { const f = visage((i.A + i.B) / 2); return f && { x: (f[0] + f[2]) / 2 * W, y: (f[1] + f[3]) / 2 * H, w: (f[2] - f[0]) * W, h: (f[3] - f[1]) * H }; };
function free(it, home = [it.x ?? .5, it.y ?? .16]) {
  const L = R.items.filter(i => i !== it && !ONVIDEO.has(i.k) && i.A < it.B - .1 && i.B > it.A + .1).map(i => shape(RULE, i)), f = head(it); let best = Infinity, at = home;
  for (const x of [home[0], .5, .3, .7]) for (let y = home[1], n = 0; n < 40; n++, y = home[1] + (n % 2 ? 1 : -1) * Math.ceil(n / 2) * .035) { if (y < .1 || y > .9) continue; it.x = x; it.y = y; const b = shape(RULE, it); let e = 45 * Math.hypot(b.x - home[0] * W, b.y - home[1] * H); if (f) e += 3 * over(b, f); for (const o of L) e += over(b, o, 24); if (e < best - 1) { best = e; at = [b.x / W + (x - b.x / W), y]; } }
  [it.x, it.y] = at; settle(it);
}
/* приём стоит на своём обычном месте, а там лицо: двигаем. Место, которое выбрал человек или назвал чат, не трогаем */
function dodge() { if (!R.face) return; for (const i of R.items) { const b = KIT(i), f = head(i); if (i.k !== 'fx' || !i.ref || rear(i) || b.man || b.around || b['вокруг_лица'] || i.w * i.s > .95 * W || Math.abs(i.x - (b.x ?? .5)) > .005 || Math.abs(i.y - (b.y ?? .5)) > .005 || over(shape(RULE, i), f) < .03 * f.w * f.h) continue; free(i); odd(`приём «${b.name || i.ref}» на обычном месте закрывал лицо, страница сдвинула его на ${Math.round(i.y * 100)} % высоты`); } }

/* ---------- чат мог ошибиться в файле. Мелочи страница поправляет сама, без главного говорит по-русски, чего не хватает. Всё, что было не так, уходит чату вместе с правками ---------- */
let ODD = []; /* [что было не так, пропало ли что-то из ролика] */
const odd = (x, lost = 0) => ODD.some(o => o[0] === x) || ODD.push([x, lost]);
const num = (v, d) => { if (typeof v === 'string') { const m = v.trim().match(/^(\d+):(\d+(?:[.,]\d+)?)$/); v = m ? m[1] * 60 + parseFloat(m[2].replace(',', '.')) : parseFloat(v.replace(',', '.')); } return Number.isFinite(v) ? v : d; };
const row = x => typeof x === 'string' ? x.split('\n') : Array.isArray(x) ? x.map(String) : undefined, obj = x => x && typeof x === 'object' && !Array.isArray(x) ? x : undefined;
function read(s) {
  s = String(s).replace(/^\ufeff/, ''); const cut = x => x.slice(x.indexOf('{'), x.lastIndexOf('}') + 1);
  for (const f of [x => x, cut, x => cut(x).replace(/^\s*\/\/.*$/gm, '').replace(/,(\s*[}\]])/g, '$1')]) try { const T = JSON.parse(f(s)); if (obj(T)) return T; } catch (e) {}
  throw new Error(/(rolik|priem)\/1/.test(s) ? 'файл оборван или в нём опечатка. Попросите чат проверить его и прислать ещё раз' : 'это не шаблон');
}
/* звук приёма: имя из files, snap и pop, вид словом («клик», «Переход») или несколько звуков со своими секундами: [[0, "клик"], [0.8, "удар", -4]].
   Последнее число и поле vol – насколько громче или тише обычного, дБ */
function tuned(x, files, who) {
  if (x.vol !== undefined) x.vol = clamp(num(x.vol, 0), -40, 12); if (x.snd === undefined || x.snd === null) return x; const q = s => s.toLowerCase().replace(/ё/g, 'е');
  const one = n => typeof n !== 'string' || /^(нет|net|no|none|)$/i.test(n) ? null : files[n] !== undefined || n === 'snap' || n === 'pop' ? n : Object.keys(SFX).find(k => q(n).startsWith(q(k).slice(0, 4)) || q(n) === SFX[k][0]) || (odd(`звука «${n}» нет ни в files, ни в наборе, его просит ${who}`), null);
  if (!Array.isArray(x.snd)) x.snd = one(x.snd); else { x.snd = x.snd.map(h => Array.isArray(h) ? [Math.max(0, num(h[0], 0)), one(h[1]), clamp(num(h[2], 0), -40, 12)] : [0, one(h), 0]).filter(h => h[1]); if (!x.snd.length) x.snd = null; } return x;
}
/* приём из kit: чего не указали, берём обычное */
function whole(x) { x.k = x.k || 'fx'; x.dur = clamp(num(x.dur, x.k === 'join' ? .5 : 2.5), .1, 10); if (x.k === 'fx') { x.w = num(x.w, 800); x.h = num(x.h, 500); } for (const n of ['txt', 'img']) if (x[n] !== undefined) { x[n] = row(x[n]); if (!x[n]) delete x[n]; } if (x.col !== undefined && !obj(x.col)) delete x.col; return x; }
const NAMES = { text: 'cap', title: 'ttl', caption: 'sub', subtitle: 'sub', image: 'pic', photo: 'pic', zoom: 'cam', transition: 'join', effect: 'fx' }, KINDS = new Set(['sub', 'ttl', 'cap', 'pic', 'cam', 'shot', 'join', 'fx', 'screen']);
function tidy(T) {
  const v = T.video = obj(T.video) || {}, end = x => Math.max(0, ...x.map(k => k[1])); let L = (Array.isArray(T.keep) ? T.keep : []).map(k => Array.isArray(k) ? [num(k[0]), num(k[1])] : obj(k) ? [num(k.a ?? k.from ?? k.start), num(k.b ?? k.to ?? k.end)] : []).filter(([a, b]) => b > a);
  if (!L.length) throw new Error('в файле не сказано, какие куски видео оставить (поле keep). Попросите чат прислать файл ещё раз');
  if (L.some((k, i) => i && k[0] < L[i - 1][0])) odd('куски в keep стояли не по порядку, страница показывает их по времени исходника'); L.sort((a, b) => a[0] - b[0]); const K1 = []; for (const [a, b] of L) { const p = K1[K1.length - 1], x = p ? Math.max(a, p[1]) : Math.max(0, a); if (x > a + .02) odd('куски в keep накладывались друг на друга'); if (b - x > .06) K1.push([x, b]); } T.keep = K1;
  v.len = num(v.len ?? v.dur ?? v.duration); if (!v.len) { v.len = 0; odd('не указана длина исходника, video.len'); }
  /* приёмы */
  const kit = T.kit = obj(T.kit) || (Array.isArray(T.kit) ? T.kit : undefined), refs = new Set((Array.isArray(T.items) ? T.items : []).map(i => i && i.ref)); if (kit) { const M = {}; for (const [r, x] of Object.entries(kit)) { if (!obj(x)) continue; const { ref, ...b } = body1(x), n = refs.has(r) ? r : ref || r; if (!b.js && !b.L && !b.sheet && b.k !== 'cam') { odd(`приём ${n} без кода`, refs.has(n)); continue; } M[n] = whole(b); if (b.hold && M[n].k !== 'shot') odd(`приём ${n}: hold, стоп-кадр, бывает только у k shot, здесь он ничего не делает`); } T.kit = M; }
  /* вид титров */
  const base = { font: 'Onest', w: 600, size: 58, line: 1.28, fill: '#fff', max: .8 }, l = T.look = obj(T.look) || {}; if (!obj(l.sub)) odd('нет вида титров look.sub, взял обычный'); const pc = (x, d, px) => { x = num(x, d); return x > 3 ? x / (x > 100 ? px : 100) : x; };
  l.sub = { ...base, ...obj(l.sub) }; l.ttl = { ...base, font: l.sub.font, size: 88, max: .86, ...obj(l.ttl) }; l.hot = { r: .14, px: .17, ...obj(l.hot) }; l.sub.x = pc(l.sub.x, .5, W); l.sub.y = pc(l.sub.y, .68, H);
  /* цвет строкой, проценты вместо долей, точки вместо долей размера: приводим к одному виду */
  const neat = (q, size) => {
    if (q.w === 'bold') q.w = 700; if (q.w === 'normal') q.w = 400; for (const n of ['w', 'size', 'line', 'track', 'sy', 'k', 'px', 'py', 'pt', 'pb', 'o', 'r', 'rot', 'later']) if (q[n] !== undefined && (q[n] = num(q[n])) === undefined) delete q[n]; for (const [n, z] of [['x', W], ['max', W], ['y', H]]) if (q[n] !== undefined && (q[n] = pc(q[n], undefined, z)) === undefined) delete q[n];
    const s = q.size || size || 58; for (const n of ['px', 'py', 'pt', 'pb', 'r']) if (q[n] > 2) q[n] /= s; if (Math.abs(q.track) > 1) q.track /= 100; for (const n of ['o', 'later']) if (q[n] > 1) q[n] = Math.min(1, q[n] / 100); if (q.size !== undefined && !(q.size > 4)) delete q.size;
    if (typeof q.sh === 'string') q.sh = [q.sh, .2]; if (q.sh !== undefined && !(Array.isArray(q.sh) && typeof q.sh[0] === 'string')) delete q.sh; else if (q.sh) q.sh = [q.sh[0], num(q.sh[1], .2), num(q.sh[2], 0)].map(v => v > 2 ? v / s : v); if (q.ol !== undefined && !(Array.isArray(q.ol) && num(q.ol[1]) > 0)) delete q.ol; else if (q.ol) q.ol = [q.ol[0], q.ol[1] > 1 ? q.ol[1] / s : num(q.ol[1])];
    if (typeof q.bg === 'string') { if (!size) q.bg = { fill: q.bg }; } if (obj(q.bg)) { neat(q.bg, s); q.bg.px ??= .25; if (!q.bg.fill) delete q.bg; } if (q.dim > 0) q.dim = { o: q.dim }; if (q.dim !== undefined) { const v = obj(q.dim) ? num(q.dim.o) : 0; if (v > 0) q.dim = { o: Math.min(1, v > 1 ? v / 100 : v) }; else delete q.dim; } if (q.type !== undefined && !obj(q.type)) q.type = q.type ? { cps: q.type > 1 ? num(q.type) : 30 } : undefined; if (q.fit && !['size', 'stretch', 'words'].includes(q.fit)) delete q.fit; if (q.in && !['soft', 'letters', 'jump'].includes(q.in)) delete q.in;
    if (q.rows !== undefined) { q.rows = (Array.isArray(q.rows) ? q.rows : [q.rows]).filter(obj); q.rows.forEach(r => neat(r, 0)); if (!q.rows.length) delete q.rows; } if (obj(q.hot)) neat(q.hot, s); else if (q.hot !== undefined && !Array.isArray(q.hot)) delete q.hot; return q;
  };
  neat(l.sub, 0); neat(l.ttl, 0); neat(l.hot, l.sub.size); for (const q of [l.sub, l.ttl]) { q.size ??= 58; q.line ??= 1.28; q.max ??= .8; if (obj(q.hot)) q.hot = { r: .14, px: .17, ...q.hot }; else delete q.hot; }
  /* экран, затемнение, вид картинок */
  const scene = q => { const s = {}, k = String(q.kind ?? ''), w = String(q.when ?? ''); s.kind = !k ? undefined : /человек|person/i.test(k) ? 'person' : /лист|пол|half/i.test(k) ? 'half' : /карточ|card/i.test(k) ? 'card' : /круг|circle/i.test(k) ? 'circle' : odd(`непонятный экран «${k}»`); if (w) s.all = /вес|all/i.test(w); for (const n of ['fill', 'text']) if (typeof q[n] === 'string') s[n] = q[n]; if (q.head !== undefined) s.head = !!q.head; if (q.man === 'top' || q.man === 'bottom') s.man = q.man; for (const [n, z] of [['x', W], ['y', H], ['w', W], ['h', H]]) if (num(q[n]) !== undefined) s[n] = pc(q[n], undefined, z); if (num(q.r) !== undefined) s.r = num(q.r); if (!s.kind) delete s.kind; return s; };
  const album = q => { for (const n of ['round', 'rot', 'ol']) if (q[n] !== undefined && !((q[n] = num(q[n])) > 0)) delete q[n]; if (q.in !== 'soft' && q.in !== 'jump') delete q.in; };
  if (obj(l.screen)) { l.screen = { fill: '#f4f1ec', text: '#14161c', ...scene(l.screen) }; if (!l.screen.kind) delete l.screen; } else delete l.screen;
  if (l.shade > 0) l.shade = { o: num(l.shade) }; if (obj(l.shade) && num(l.shade.o) > 0) { const o = num(l.shade.o); l.shade = { o: Math.min(.95, o > 1 ? o / 100 : o), where: ['top', 'bottom'].includes(l.shade.where) ? l.shade.where : 'all' }; } else delete l.shade;
  if (obj(l.pic)) album(l.pic); else delete l.pic;
  /* толщина букв и тень, которые приём берёт у стиля */
  if (obj(l.wt)) { const o = {}; for (const n of ['main', 'title', 'accent']) { const x = l.wt[n], y = obj(x) ? x : x === undefined ? null : { w: x }, r = {}; if (!y) continue; for (const f of ['w', 'b']) { const v = y[f] === 'bold' ? 700 : y[f] === 'normal' ? 400 : num(y[f]); if (v >= 1) r[f] = clamp(Math.round(v), 100, 900); } if (y.it !== undefined) r.it = !!y.it; o[n] = r; } if (l.wt.sh === false || num(l.wt.sh) === 0) o.sh = 0; l.wt = o; } else delete l.wt;
  let f = Array.isArray(T.face) ? T.face.map(x => num(x)) : obj(T.face) ? ['x', 'y', 'w', 'h'].map(k => num(T.face[k])) : []; if (f.length === 4 && f.every(x => x >= 0)) { if (f.some(x => x > 1.5)) f = v.w > 0 && v.h > 0 ? f.map((x, i) => x / (i % 2 ? v.h : v.w)) : []; if (f.length && (f[2] <= f[0] || f[3] <= f[1] || obj(T.face))) f = [f[0], f[1], f[0] + f[2], f[1] + f[3]]; T.face = f.length && f.every(x => x <= 1.2) ? f : undefined; } else T.face = undefined;
  const lv = T.loud; T.loud = lv === 0 || lv === false || lv === '0' ? 0 : clamp(-Math.abs(num(lv, LOUD)), -30, -9);
  if (T.fonts !== undefined) T.fonts = (Array.isArray(T.fonts) ? T.fonts : [T.fonts]).map(x => obj(x) ? `${x.family || x.name}:${[].concat(x.weights || x.w || 400).join()}` : String(x));
  const tn = String(T.tone ?? '').trim(); T.tone = /^(net|нет|no|none|off|false|0)$/i.test(tn) ? 'net' : ''; if (tn && !T.tone && !/^(rovnye|ровные|on|true|1)/i.test(tn)) odd(`непонятный tone «${tn}», ставлю «Ровные цвета». Без фильтра – net`);
  if (T.hush !== undefined && !/^m1\./.test(T.hush)) { odd('поле hush не читается, звук остаётся как снят'); T.hush = ''; } T.hush ||= '';
  T.files = obj(T.files) || {}; for (const [r, x] of Object.entries(kit || {})) tuned(T.kit[r] || {}, T.files, `приём ${r}`);
  /* элементы ленты */
  if (!Array.isArray(T.items)) { odd('нет списка items, в ролике одна нарезка', 1); T.items = []; } const seen = new Set(), gone = (x, n) => { odd(x, 1); return false; };
  T.items = T.items.filter((i, n) => {
    if (!obj(i)) return false; let id = i.id === undefined ? '' : String(i.id); if (!id || seen.has(id)) { odd('у части элементов нет своего id или он повторяется'); id = 'n' + n; while (seen.has(id)) id += '_'; } i.id = id; seen.add(id);
    i.k = NAMES[i.k] || i.k; if (i.ref !== undefined) { const b = T.kit && T.kit[i.ref]; if (!b) return gone(`в kit нет приёма ${i.ref}, на который ссылается ${id}`); if (i.k !== b.k) i.k = b.k; } else if ('join shot fx'.includes(i.k) && !i.L) return gone(`у ${id} не указан приём, ref`);
    if (!KINDS.has(i.k)) { const k = typeof i.text === 'string' ? 'cap' : i.src ? 'pic' : ''; if (!k) return gone(`непонятный вид «${i.k}» у ${id}`); odd(`вид «${i.k}» не из формата`); i.k = k; }
    let a = num(i.a ?? i.start), b = num(i.b ?? i.end); if (i.k === 'join') { i.at = num(i.at, a === undefined ? undefined : b === undefined ? a : (a + b) / 2); if (i.at === undefined) return gone(`у перехода ${id} нет времени at`); delete i.a; delete i.b; }
    else { if (a === undefined) return gone(`у ${id} нет времени a, b`); if (b === undefined) b = a + (num(i.dur) || (i.ref && T.kit[i.ref].dur) || 2); if (b < a) { [a, b] = [b, a]; odd(`у ${id} начало позже конца`); } i.a = a; i.b = b; }
    tuned(i, T.files, id); if (i.dur !== undefined) i.dur = num(i.dur, .5); if (i.behind !== undefined) i.behind = !!i.behind && i.behind !== 'false'; for (const k of ['txt', 'img']) if (i[k] !== undefined) { i[k] = row(i[k]); if (!i[k]) delete i[k]; } if (i.col !== undefined && !obj(i.col)) delete i.col;
    if (i.k === 'screen') { i.st = scene({ ...i, ...obj(i.st) }); for (const n of ['x', 'y', 'w', 'h', 'r', 'fill', 'text', 'kind', 'man', 'head']) delete i[n]; if (!l.screen && !i.st.kind) i.st.kind = 'card'; if (!l.screen) i.st = { fill: '#f4f1ec', text: '#14161c', ...i.st }; } else if (i.k === 'pic') { i.st = { ...obj(i.st) }; for (const n of ['round', 'ol', 'in']) if (i[n] !== undefined) i.st[n] = i[n]; album(i.st); if (i.rot !== undefined && (i.rot = num(i.rot)) === undefined) delete i.rot; if (!Object.keys(i.st).length) delete i.st; } else if (i.st !== undefined) { if (obj(i.st)) neat(i.st, 0); else delete i.st; } if ('sub ttl cap'.includes(i.k)) { i.text = String(i.text ?? (i.txt || []).join('\n')).trim(); if (!i.text) return gone(`титр ${id} без слов`); delete i.txt; i.hot = row(typeof i.hot === 'string' ? i.hot.replace(/\s+/g, '\n') : i.hot) || []; }
    if ('ttl cap pic'.includes(i.k) || i.k === 'fx') { if (i.x !== undefined || i.k !== 'fx') i.x = pc(i.x, .5, W); if (i.y !== undefined || i.k !== 'fx') i.y = pc(i.y, i.k === 'pic' ? .72 : .5, H); if (i.k !== 'pic') i.s = clamp(num(i.s, 1), .2, 4); }
    if (i.k === 'pic') { if (typeof i.src !== 'string') return gone(`у картинки ${id} нет файла, src`); i.w = clamp(pc(i.w, .5, W), .05, 2); if (i.r !== undefined) i.r = num(i.r); }
    if (i.k === 'cam') { const f = T.face || [.3, .15, .7, .45], b = i.ref ? T.kit[i.ref] : {}; i.z = clamp(num(i.z, num(b.z, 1.2)), 1, 4); i.x = pc(i.x, (f[0] + f[2]) / 2, W); i.y = pc(i.y, (f[1] + f[3]) / 2, H); i.in = num(i.in, num(b.in, .16)); if (!i.ease && b.ease) i.ease = b.ease; }
    return true;
  }); return T;
}
/* последняя проверка: рисуем каждый элемент по одному на крошечном холсте. Что не рисуется, в ролик не попадёт и просмотр не уронит */
function sift() {
  const c = leaf(54, 96).getContext('2d'), all = R.items; cutlist();
  const good = all.filter(i => { if (i.k === 'pic') { const im = IMG[i.src]; if (!im) { odd(`картинка «${i.src}» не приложена`, 1); return false; } if (!(i.r > 0)) i.r = im.width / im.height; } if (i.k === 'join' || i.k === 'shot') return true; R.items = [i]; try { c.setTransform(.05, 0, 0, .05, 0, 0); if (i.k !== 'cam' && i.k !== 'screen') box(c, i); frame(c, (i.A + i.B) / 2, null); if ('ttl cap'.includes(i.k) && layout(c, i).moved) odd(`титр ${i.id} выходил за рамку Reels, страница его подвинула`); if (i.k === 'sub' && layout(c, i).moved) odd('титры речи выходили за рамку Reels, страница их подвинула или перенесла строки'); return true; } catch (e) { odd(`${i.id} не рисуется: ${e.message}`, 1); return false; } });
  R.items = good; cutlist();
}
/* «Prata:400» – обычный, «Playfair Display:400i,700i» – курсив */
const google = L => (L || []).flatMap(f => { const [n, w = '400'] = String(f).split(':'); if (!/^[\w ]{2,40}$/.test(n) || !/^\d+i?(,\d+i?)*$/.test(w)) return []; const all = w.split(',').map(x => [/i/.test(x) ? 1 : 0, parseInt(x)]).sort((a, b) => a[0] - b[0] || a[1] - b[1]), it = all.some(x => x[0]); return [{ n, all, url: `https://fonts.googleapis.com/css2?family=${n.replace(/ /g, '+')}:${it ? 'ital,wght@' + all.map(x => x.join()).join(';') : 'wght@' + all.map(x => x[1]).join(';')}&display=swap` }]; });
/* начертания, которые нужны виду, но в списке fonts их нет. Каждое просим отдельно: нет одного – остальные всё равно придут */
function lacks(T) {
  const l = T.look, have = new Set(google(T.fonts).flatMap(f => f.all.map(([i, w]) => `${f.n}:${w}${i ? 'i' : ''}`))), need = new Set(), add = q => q.font && !(T.files || {})[q.font] && need.add(`${q.font}:${Math.round(q.w || 400)}${q.it ? 'i' : ''}`), heads = [[l.sub, {}], [l.ttl, {}], ...T.items.filter(i => i.st && 'sub ttl cap'.includes(i.k)).map(i => [i.k === 'ttl' ? l.ttl : l.sub, i.st])];
  for (const [b, st] of heads) { const q = { ...b, ...st }, m = chief(l, b, st); for (const r of q.rows || [{}]) { const a = { ...q, ...r, ...st }; add(a); if (m.font || m.w || m.it !== undefined) add(m.font ? m : { ...a, ...(m.w && { w: m.w }), ...(m.it !== undefined && { it: m.it }) }); } }
  for (const n of Object.values(obj(l.font) || {})) if (typeof n === 'string' && ![...have, ...need].some(x => x.startsWith(n + ':'))) add({ font: n }); return [...need].filter(x => !have.has(x) && /^[\w ]{2,40}:/.test(x));
}
/* приём можно открыть и прямо из папки человека: в паспорте код лежит внутри «тело» */
const body1 = x => x['тело'] ? { ref: `${x.id}@${x['версия'] || 1}`, name: x.name, ...x['тело'] } : x;
const unpack = T => T.kit ? { ...T, kit: Object.fromEntries(Object.entries(T.kit).map(([r, x]) => { const { ref, ...b } = body1(x); return [ref || r, b]; })) } : { format: T.format, files: T.files, fonts: T.fonts, ...body1(T) };

/* проверка приёма до показа: на стыке не должно быть скачка, в кадре дыр, а повтор обязан совпасть */
const WARN = {}, SEEN = new Set(), placed = kit => Object.fromEntries(Object.entries(kit || {}).filter(([r]) => R.items.some(i => i.ref === r)));
async function exam(kit) {
  for (const r in kit) { delete WARN[r]; SEEN.add(r); } const w = 216, h = 384, s = leaf(54, 96).getContext('2d', { willReadFrequently: true }), see = im => { s.clearRect(0, 0, 54, 96); s.drawImage(im, 0, 0, 54, 96); return s.getImageData(0, 0, 54, 96).data; };
  const pic = (u, v) => { const o = leaf(w, h), c = o.getContext('2d'), g = c.createLinearGradient(0, 0, w, h); g.addColorStop(0, u); g.addColorStop(1, v); c.fillStyle = g; c.fillRect(0, 0, w, h); c.fillStyle = '#fff'; c.fillRect(w * .3, h * .2, w * .4, h * .3); return o; }, A = pic('#24507a', '#0c1a2e'), B = pic('#b0563a', '#3a1420'), da = see(A), db = see(B);
  const man = (w, h) => { const o = leaf(w, h), c = o.getContext('2d'); c.fillStyle = '#c99a7c'; c.beginPath(); c.ellipse(w / 2, h * .42, w * .2, h * .13, 0, 0, 7); c.ellipse(w / 2, h, w * .42, h * .42, 0, 0, 7); c.fill(); return o; };
  const far = (x, y) => { let e = 0; for (let i = 0; i < x.length; i++) e += Math.abs(x[i] - y[i]); return e / x.length; }, solid = d => { let n = 0; for (let i = 3; i < d.length; i += 4) n += d[i]; return n / (d.length / 4) / 255; };
  for (const [ref, x] of Object.entries(kit || {})) {
    if (!x.js || Box.bad[ref]) continue; const full = x.k !== 'fx', on = R.items.find(i => i.ref === ref) || {}, own = Object.fromEntries(['txt', 'img', 'col'].filter(n => on[n]).map(n => [n, on[n]])), q = p => give({ ...x, ...own, A: 0, B: x.dur || .5 }, p * (x.dur || .5)), draw = async p => { const pics = x.k === 'join' ? { prev: await createImageBitmap(A), next: await createImageBitmap(B) } : x.k === 'shot' ? { now: await createImageBitmap(A) } : {}; if (x.man) pics.man = await createImageBitmap(full ? man(w, h) : man(216, Math.max(2, 216 * x.h / x.w))); const b = await Box.draw(ref, q(p), full ? w : 216, full ? h : Math.max(2, 216 * x.h / x.w), pics); if (!b) throw 0; const d = new Uint8ClampedArray(see(b)); b.close(); return d; };
    try {
      const a = await draw(0), m = await draw(.5), z = await draw(1), again = await draw(.5), L = [];
      if (x.k === 'join') { if (far(a, da) > 7) L.push('при p = 0 кадр не равен q.prev, будет скачок'); if (far(z, db) > 7) L.push('при p = 1 кадр не равен q.next, будет скачок'); }
      if (full && solid(m) < .985) L.push('в середине видны пустые места'); if (!full && solid(m) < .003) L.push('в середине ничего не видно'); if (far(m, again) > 1) L.push('один и тот же момент рисуется по-разному');
      if (L.length) WARN[ref] = L.join('; ');
    } catch (e) {}
  }
  await HOST.more(R.items.map(i => i.ref));
}

/* ---------- как назвать элемент: коротко на ленте и целой фразой в правках ---------- */
const PANES = { person: 'человек на фоне', half: 'пол-экрана', circle: 'видео в круге', card: 'видео в карточке' }, title = i => i.k === 'cam' ? 'наезд' : i.k === 'screen' ? PANES[{ ...R.look.screen, ...i.st }.kind] : ONVIDEO.has(i.k) || i.k === 'fx' ? (i.txt || []).join(' ') || i.name || KIT(i).name || 'приём' : i.text.replace(/\n/g, ' ');
const about = i => i.k === 'join' ? `переход «${KIT(i).name || i.ref}» на ${f1(i.at)} с` : i.ref || i.k === 'shot' || i.k === 'fx' ? `приём «${i.name || KIT(i).name || i.ref || i.id}»${(i.txt || []).length ? ` со словами «${i.txt.join(' / ')}»` : ''} на ${f1(i.a)} с` : i.k === 'pic' ? `картинка на ${f1(i.a)} с` : i.k === 'cam' ? `наезд на ${f1(i.a)} с` : `титр «${title(i)}»`;
/* всё, что надо поправить чату: приёмы, которые не запустились, ошибки в файле, то, что целиком спряталось за человеком */
function faults() {
  const of = r => `приём ${r} «${(R.kit && R.kit[r] || {}).name || ''}»`, why = Object.entries(Box.bad).reduce((m, [r, e]) => ((m[e] ||= []).push(r), m), {});
  return [...Object.entries(why).flatMap(([e, L]) => L.length > 3 ? `не сработали приёмы, их ${L.length} (${L.slice(0, 3).join(', ')} и другие): ${e}` : L.map(r => `${of(r)} не сработал: ${e}`)), ...Object.entries(WARN).map(([r, e]) => `${of(r)} надо поправить: ${e}`), ...ODD.map(([x]) => 'в файле: ' + x), ...R.items.filter(i => rear(i) && HID[i.id] && HID[i.id][0] > 9 && HID[i.id][1] > (i.k === 'pic' ? .75 : .5)).map(i => `${about(i)} стоит за человеком и закрыт на ${Math.round(HID[i.id][1] * 100) + ' %'}: поднимите его или уберите behind`)];
}

/* ---------- звук: голос из тех же кусков, что и картинка, и звуки приёмов ---------- */
/* на краях куска звук гаснет за 6 мс, чтобы склейка не щёлкала */
function splice(from, to, sr) { const f = Math.round(.006 * sr); for (const k of K) { const q = from.subarray(Math.round(k.a * sr), Math.round((k.a + k.n / FPS) * sr)), i0 = Math.round(k.at * sr), n = Math.min(q.length, to.length - i0); to.set(q.subarray(0, n), i0); for (let i = 0; i < Math.min(f, n >> 1); i++) { to[i0 + i] *= i / f; to[i0 + n - 1 - i] *= i / f; } } }
/* набор звуков по видам: файл в папке snd, громкость рядом с голосом и где у звука громкое место, с. Громкость посчитана на записях речи: щелчок на 6 дБ тише обычного слога,
   протяжный звук на 12, иначе свист перекрикивает слова. Звук с тем же именем, вложенный в files, главнее набора */
const SFX = { 'клик': ['click', .4, 0], 'поп': ['pop', .53, 0], 'переход': ['whoosh', .13, .17], 'нарастание': ['riser', .12, .59], 'удар': ['hit', .5, .05], 'печать': ['typing', .35, 0], 'счётчик': ['counter', .23, 0], 'искры': ['sparkle', .24, 0], 'звоночек': ['bell', .25, 0], 'бумага': ['paper', .12, .23], 'помехи': ['glitch', .26, 0] };
const sfxOf = n => !(R.own || []).includes(n) && SFX[n], loud = peak => Math.min(4, .42 / (peak || .42)); /* loud – громкость вложенного звука, чтобы все звучали одинаково */
/* все звуки ролика: какой, с какой секунды, во сколько раз громче обычного. Переход звучит громче всего ровно на стыке */
const hits = () => R.items.filter(i => i.snd && i.B > i.A + .05).flatMap(i => { const L = Array.isArray(i.snd), at = !L && i.k === 'join' && sfxOf(i.snd); return (L ? i.snd : [[0, i.snd]]).filter(([s]) => s < i.B - i.A).map(([s, n, v = 0]) => ({ n, A: at ? Math.max(0, (i.A + i.B) / 2 - at[2]) : i.A + s, v: 10 ** ((v + (i.vol || 0)) / 20) })); });
/* Громкость готового ролика в LUFS, так её измеряют площадки. −14 с пиком не выше −1 дБ обычно советуют для Reels. Свою можно написать в файле, поле loud; 0 – оставить как в исходнике */
const LOUD = -14;
/* сила звука за каждую десятую секунды с поправкой на слух, по стандарту BS.1770. Считаем один раз, вырезы её не меняют */
function weigh(L, sr) {
  const h = Math.round(sr / 10), E = new Float64Array(Math.ceil(L[0].length / h)), a = Math.tan(Math.PI * 1681.974450955533 / sr), b = Math.tan(Math.PI * 38.13547087602444 / sr), v = 10 ** (3.999843853973347 / 20), u = v ** .4996667741545416, q = a / .7071752369554196, r = b / .5003270373238773, A = 1 + q + a * a, B = 1 + r + b * b;
  const b0 = (v + u * q + a * a) / A, b1 = 2 * (a * a - v) / A, b2 = (v - u * q + a * a) / A, a1 = 2 * (a * a - 1) / A, a2 = (1 - q + a * a) / A, c1 = 2 * (b * b - 1) / B, c2 = (1 - r + b * b) / B;
  for (const d of L) for (let j = 0, i = 0, x1 = 0, x2 = 0, y1 = 0, y2 = 0, z1 = 0, z2 = 0; j < E.length; j++) {
    let s = 0; for (const e = Math.min(d.length, i + h); i < e; i++) { const x = d[i], y = b0 * x + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2, z = y - 2 * y1 + y2 - c1 * z1 - c2 * z2; x2 = x1; x1 = x; y2 = y1; y1 = y; z2 = z1; z1 = z; s += z * z; }
    E[j] += s / h * 2 / L.length; if (Math.abs(z1) < 1e-20) z1 = z2 = 0; if (Math.abs(y1) < 1e-20) y1 = y2 = 0;
  }
  return E;
}
/* во сколько раз сделать голос громче. Паузы и тишину не считаем, поэтому ролик с паузами не выйдет громче обычного */
function gain(E, L = K.flatMap(k => Array.from(E.subarray(Math.round(k.a * 10), Math.round((k.a + k.n / FPS) * 10))))) {
  const mid = q => q.reduce((a, b) => a + b, 0) / q.length; let Q = L.map((_, i) => i > 2 ? (L[i] + L[i - 1] + L[i - 2] + L[i - 3]) / 4 : 0).filter(x => x > 1.17e-7);
  if (!R.loud || !Q.length) return 1; const quiet = mid(Q) / 10; Q = Q.filter(x => x > quiet); return clamp(10 ** ((R.loud + .691) / 20) / Math.sqrt(mid(Q)), .1, 12);
}
/* ограничитель: громкий всплеск приглушаем чуть заранее и плавно отпускаем, чтобы звук не хрипел. Вернёт 1, если было что приглушать */
function tamp(L, sr, top = .8) {
  const h = 32, n = L[0].length, G = new Float32Array(Math.ceil(n / h) + 1).fill(1), down = h / (.004 * sr), up = h / (.12 * sr); let hot = 0;
  for (const d of L) for (let j = 0, i = 0; i < n; j++) { let p = 0; for (const e = Math.min(n, i + h); i < e; i++) { const v = Math.abs(d[i]); if (v > p) p = v; } if (p > top) { G[j] = Math.min(G[j], top / p); hot = 1; } }
  if (!hot) return 0; for (let j = G.length - 2; j >= 0; j--) G[j] = Math.min(G[j], G[j + 1] + down); for (let j = 1; j < G.length; j++) G[j] = Math.min(G[j], G[j - 1] + up);
  for (const d of L) for (let j = 0, i = 0; i < n; j++) { const a = Math.min(G[j], j ? G[j - 1] : 1), b = Math.min(G[j], G[j + 1]), i0 = i; if (a === 1 && b === 1) { i += h; continue; } for (const e = Math.min(n, i + h); i < e; i++) d[i] *= a + (b - a) * (i - i0) / h; }
  return 1;
}
/* голос ролика: куски подряд, ровная громкость, без перегруза. Звук приёма громче и тише вместе с роликом */
function speech(from, to, sr, E) {
  from.forEach((d, c) => splice(d, to[c], sr)); let g = gain(E);
  /* ограничитель забирает немного громкости, поэтому второй раз добавляем то, что он забрал */
  for (let n = 0; n < 2 && Math.abs(g - 1) > .02; n++) { for (const d of to) for (let i = 0; i < d.length; i++) d[i] *= g; if (!tamp(to, sr)) break; const q = weigh(to, sr); g = clamp(gain(q, Array.from(q)), 1, 1.5); }
}
const noise = g => g * (R.loud ? 10 ** ((R.loud + 19) / 20) : 1), level = L => tamp(L, 48000, R.loud ? .8 : .99); /* level – когда всё уже сложено */

/* ---------- файл проверен, картинки, шрифты и приёмы загружены: собираем ролик и расставляем всё по местам ---------- */
async function ready(T, dur, mine = []) {
  R = { id: T.id || 'ролик', video: T.video, rev: T.rev, name: T.name, dur, kit: T.kit, fonts: T.fonts, mine, loud: T.loud ?? LOUD, tone: T.tone, hush: T.hush, own: Object.keys(T.files || {}), keep: T.keep.map(x => [...x]).sort((a, b) => a[0] - b[0]), sub: { x: T.look.sub.x, y: T.look.sub.y, s: 1 }, look: T.look, face: T.face, items: T.items };
  for (const k in INK) { delete INK[k]; delete TB[k]; delete ROWS[k]; } sift(); for (const r in WARN) delete WARN[r]; SEEN.clear(); R.items.forEach(dress); cutlist(); await feel(R.items); dodge();
  R.items.forEach(i => i.k === 'fx' && !reads(i) && odd(`слова приёма ${i.id} (${i.ref || 'свой'}) выходят за рамку Reels, а сдвинуть его целиком нельзя: поправьте место слов в самом приёме`));
}

/* страница монтажа: кнопки, палец, лента, просмотр и сборка на телефоне. Само рисование и проверка файла – в draw.js */
const $ = i => document.getElementById(i), PPS = 64, LINE = '#2456c7';
const cv = $('cv'), cx = cv.getContext('2d'), SC = cv.width / W, CDN = ['https://cdn.jsdelivr.net/npm/', 'https://unpkg.com/'];
const URLS = {}, SND = {};
const SNAP = 'клик', IOS = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

/* ---------- ролик-пример: в нём нарочно две ошибки. Вид титров описан полями, у каждого шаблона они свои ---------- */
let ids = 0;
const I = (k, a, b, o) => ({ id: 'u' + ++ids, k, a, b, ...o });
const SHADE = ['rgba(10,16,34,.6)', .2], BASE = { font: 'Onest', w: 600, line: 1.28, track: -.02, fill: '#fff', al: 'center', sh: SHADE };
const LOOK = { sub: { ...BASE, size: 58, max: .8 }, ttl: { ...BASE, size: 88, max: .86 }, hot: { bg: '#2f62e0', r: .14, px: .17 } };
R = {
  keep: [[0, 14]], sub: { x: .5, y: .6, s: 1 }, look: LOOK, face: [.3, .24, .76, .54],
  items: [
    I('ttl', 0, 2.8, { x: .5, y: .67, s: 1, text: 'три привычки\nдля спокойного\nутра', hot: ['спокойного'], snd: SNAP }),
    I('sub', 3, 3.9, { text: 'первая' }), I('sub', 3.9, 5.8, { text: 'стакан воды\nсразу', hot: ['воды'] }),
    I('pic', 3.9, 5.8, { src: 'water', x: .5, y: .74, w: .5, r: 1.5, snd: SNAP }),
    I('sub', 6, 6.9, { text: 'вторая' }), I('sub', 6.9, 8.8, { text: 'окно вместо\nтелефона', hot: ['окно'] }),
    I('pic', 6.9, 8.8, { src: 'window', x: .34, y: .745, w: .28, r: .8, snd: SNAP }), I('pic', 7.6, 8.8, { src: 'plant', x: .66, y: .745, w: .28, r: .8, snd: SNAP }),
    I('sub', 9, 9.8, { text: 'третья' }), I('sub', 9.8, 11.8, { text: 'чай\nв тишене', hot: ['тишене'] }),
    I('pic', 9.8, 11.8, { src: 'cup', x: .52, y: .4, w: .4, r: .95, snd: SNAP }),
    I('ttl', 12, 14, { x: .5, y: .67, s: 1, text: 'попробуйте\nзавтра утром', hot: ['завтра'], snd: 'поп' })
  ]
};
const cup = R.items[10].id, tea = R.items[9].id;
let orig = '', menu = null, sel = null, playing = false, V = null, hist = [], fut = [], zone = null, joint = null, fresh = null; t = 10.6;
/* чего рисование само не знает */
HOST.cut = () => { if (V) { V.cut = null; V.lj = 0; } t = clamp(t, 0, len - .001); }; HOST.view = () => view(); HOST.saved = () => remember();
HOST.empty = (c, time) => { if (!R.id && !V && IMG.bg) fit(c, IMG.bg, IMG.bg.width, IMG.bg.height, 0, 0, W, H, (seg(time) % 2 ? 1.5 : 1) + .05 * time / len, .5, .4); };


let U = 4; const pad = it => it.k === 'pic' ? 0 : 20;
const knob = it => { const b = box(cx, it), m = pad(it) + (it.k === 'pic' ? 0 : 7 * U), e = 13 * U; return { x: clamp(b.x + b.w / 2 + m, e, W - e), y: clamp(b.y + b.h / 2 + m, e, H - e) }; };
const solid = it => it && !ONVIDEO.has(it.k) && !it.lock && vis(it);
let busy = false, more = false;
function paint() { /* приём из коробки приходит чуть позже: пока он рисуется, новых просьб не копим */
  if (busy) { more = true; return; } const drag = !!(g && g.n); if (HOLD && !drag) { HOLD.man.close(); HOLD = null; } const at = t, bg = V ? grab() : null; if (!coded(at).length && !manned(at)) return show(at, bg);
  busy = true; const fin = m => { busy = false; show(at, V ? V.hold : null, m); if (m) free1(m); if (more) { more = false; paint(); } }; cook(at, bg, cv.width, mate, drag).then(fin, () => fin());
}
function show(at, bg, made) {
  cx.setTransform(SC, 0, 0, SC, 0, 0); frame(cx, at, bg, { ...made, calm: !playing });
  if (!playing && solid(sel)) {
    const b = box(cx, sel), m = pad(sel), k = knob(sel);
    if (g && g.n && (g.m === 'move' || sel.k !== 'pic')) {
      cx.strokeStyle = cx.fillStyle = 'rgba(255,255,255,.85)'; cx.lineWidth = 4; cx.setLineDash([18, 16]); fence(cx); cx.stroke(); cx.setLineDash([]);
      cx.font = '500 38px Onest, system-ui, sans-serif'; cx.textAlign = 'left'; cx.shadowColor = 'rgba(0,0,0,.6)'; cx.shadowBlur = 10; cx.fillText('ниже кнопки и подпись Reels', SAFE.l * W, H * SAFE.b + 52); cx.shadowBlur = 0;
      if (g.m === 'move' && Math.abs(b.x - W / 2) < 1) { cx.strokeStyle = LINE; cx.lineWidth = 6; cx.beginPath(); cx.moveTo(W / 2, 0); cx.lineTo(W / 2, H); cx.stroke(); }
    }
    cx.lineWidth = 4 * U; cx.strokeStyle = 'rgba(36,86,199,.95)'; rr(cx, b.x - b.w / 2 - m, b.y - b.h / 2 - m, b.w + 2 * m, b.h + 2 * m, 16); cx.stroke(); cx.lineWidth = 1.6 * U; cx.strokeStyle = '#fff'; cx.stroke();
    cx.beginPath(); cx.arc(k.x, k.y, 12 * U, 0, 7); cx.fillStyle = '#fff'; cx.fill(); cx.lineWidth = 2.4 * U; cx.strokeStyle = LINE; cx.stroke();
    cx.lineWidth = 2 * U; cx.lineCap = 'round'; const q = 4.6 * U, w = 3.4 * U; cx.beginPath(); cx.moveTo(k.x - q, k.y - q); cx.lineTo(k.x + q, k.y + q); cx.moveTo(k.x - q, k.y - q + w); cx.lineTo(k.x - q, k.y - q); cx.lineTo(k.x - q + w, k.y - q); cx.moveTo(k.x + q, k.y + q - w); cx.lineTo(k.x + q, k.y + q); cx.lineTo(k.x + q - w, k.y + q); cx.stroke(); cx.lineCap = 'butt';
  }
  $('tm').textContent = f1(t); $('kd').textContent = 'из ' + f1(len);
}

/* ---------- палец на кадре ---------- */
const P = new Map(); let g = null;
const at = e => { const r = cv.getBoundingClientRect(); return { x: (e.clientX - r.left) / r.width * W, y: (e.clientY - r.top) / r.height * H }; };
const size = it => it.k === 'pic' ? it.w : place(it).s;
const resize = (it, v) => { if (it.k === 'pic') it.w = clamp(v, .12, 1); else place(it).s = clamp(v, .4, 3); };
const near = (it, p, m, min = 0) => ('pic fx'.includes(it.k) ? [box(cx, it)] : layout(cx, it).parts).some(b => Math.abs(p.x - b.x) < Math.max(b.w / 2 + m, min) && Math.abs(p.y - b.y) < Math.max(b.h / 2 + m, min));
function under(p) { const L = R.items.filter(solid).reverse(), T = L.filter(i => i.k !== 'pic'), C = L.filter(i => i.k === 'pic'); const a = [...T.filter(i => near(i, p, 14)), ...C.filter(i => near(i, p, 0))]; return a.length ? a : [T.find(i => near(i, p, 80)) || C.find(i => near(i, p, 40))].filter(Boolean); }
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
cv.addEventListener('pointerdown', e => {
  e.preventDefault(); try { cv.setPointerCapture(e.pointerId); } catch (x) {} if (playing) stop(); const p = at(e); P.set(e.pointerId, p);
  if (P.size === 2 && solid(sel)) { const [a, b] = [...P.values()]; if (!(g && g.n)) keep(); g = { m: 'pinch', d: dist(a, b), s: size(sel), n: 1 }; return; }
  if (solid(sel) && dist(p, knob(sel)) < 24 * U) { const b = box(cx, sel); g = { m: 'size', d: dist(p, b), s: size(sel), n: 0, c: { x: b.x, y: b.y } }; return; }
  /* выделенное двигается первым, даже если сверху лежит другое. Нажали ещё раз на том же месте – берём следующее под пальцем */
  const had = solid(sel) && near(sel, p, 9 * U, 24 * U), it = had ? sel : under(p)[0] || null; if (it !== sel || zone || joint !== null) { sel = it; zone = joint = null; view(); }
  g = it ? { m: 'move', p, o: { ...place(it) }, c: box(cx, it).x / W, n: 0, had } : null; paint();
});
cv.addEventListener('pointermove', e => {
  if (!P.has(e.pointerId) || !g || !sel) return; const p = at(e); P.set(e.pointerId, p);
  if (!g.n) { if (g.m === 'move' && dist(p, g.p) < 16) return; keep(); g.n = 1; }
  if (g.m === 'move') { let d = (p.x - g.p.x) / W; if (Math.abs(g.c + d - .5) < .014) d = .5 - g.c; Object.assign(place(sel), { x: clamp(g.o.x + d, .02, .98), y: clamp(g.o.y + (p.y - g.p.y) / H, .02, .98) }, sel.k === 'pic' ? {} : { s: g.o.s }); }
  else if (g.m === 'size') resize(sel, g.s * dist(p, g.c) / g.d);
  else if (P.size === 2) { const [a, b] = [...P.values()]; resize(sel, g.s * dist(a, b) / g.d); }
  settle(sel); paint();
});
for (const n of ['pointerup', 'pointercancel']) cv.addEventListener(n, e => {
  P.delete(e.pointerId); if (P.size) return; const was = g; g = null; if (was && was.n) return changed();
  if (was && was.had && n === 'pointerup') { const L = under(was.p), i = L.indexOf(sel); if (L.length > 1) { sel = L[(i + 1) % L.length]; view(); } } paint();
});

/* ---------- лента: полоса видео с местами склеек, титры, картинки и приёмы ---------- */
let lock = 0; const TL = $('tl'), BOW = '<svg viewBox="0 0 24 24"><path d="M4 6l8 6-8 6zM20 6l-8 6 8 6z" fill="currentColor"/></svg>', SCI = '<svg viewBox="0 0 24 24"><circle cx="6" cy="6" r="3"/><circle cx="6" cy="18" r="3"/><path d="M20 4L8.100 15.900M14.500 14.500L20 20M8.100 8.100L12 12"/></svg>';
const joined = j => R.items.find(i => i.k === 'join' && i.j === j && i.B > i.A);
const gaps = () => { const L = R.keep.slice(1).map((k, i) => [i + 1, R.keep[i][1], k[0]]).filter(([j, a, b]) => b - a > .02 || joined(j) || moves().length), d = V ? V.dur : R.dur || 0; if (d && R.keep[0][0] > .3) L.unshift([0, 0, R.keep[0][0]]); if (d && d - R.keep[R.keep.length - 1][1] > .3) L.push([R.keep.length, R.keep[R.keep.length - 1][1], d]); return L; };
const name = title;
/* из чего можно выбрать: всё, что чат положил в kit, даже если в этом ролике оно нигде не стоит. Свои приёмы человека (p01, p02…) идут первыми */
const kinds = f => Object.entries(R.kit || {}).filter(([r, x]) => f(x.k) && !(x.js && Box.bad[r])).sort((a, b) => /^p\d/.test(b[0]) - /^p\d/.test(a[0]));
const moves = () => kinds(k => k === 'join'), tricks = () => kinds(k => k !== 'join');
function tape() {
  const grip = b => { for (const k of 'ab') { const u = document.createElement('u'); u.dataset.e = k; b.append(u); } }, l0 = $('l0'); l0.style.width = len * PPS + 'px'; l0.textContent = '';
  K.forEach(k => { const b = document.createElement('b'); b.style.left = k.at * PPS + 'px'; b.style.width = k.n / FPS * PPS - 2 + 'px'; l0.append(b); });
  gaps().forEach(([j, a, b]) => { const u = document.createElement('button'); u.dataset.j = j; u.style.left = (j < K.length ? K[j].at : len) * PPS + 'px'; const has = joined(j); u.innerHTML = has ? BOW : SCI; u.ariaLabel = has ? `Переход «${name(has)}»` : `Здесь вырезано ${f1(b - a)} с`; u.className = (joint === j ? 'on ' : '') + (has ? 'mv' : ''); l0.append(u); });
  if (zone) { const z = document.createElement('b'); z.className = 'zone'; z.style.left = zone.a * PPS + 'px'; z.style.width = (zone.b - zone.a) * PPS + 'px'; grip(z); l0.append(z); }
  for (const [id, fn] of [['l1', i => 'sub ttl'.includes(i.k)], ['l2', i => 'pic fx cam cap shot screen'.includes(i.k)]]) {
    const l = $(id); l.style.width = len * PPS + 'px'; l.textContent = '';
    R.items.filter(i => fn(i) && i.B - i.A > .05).forEach(i => { const b = document.createElement('b'), s = document.createElement('span'); b.dataset.i = i.id; b.style.left = i.A * PPS + 'px'; b.style.width = (i.B - i.A) * PPS - 2 + 'px';
      if (i.k === 'pic') { b.className = 'pic'; b.style.backgroundImage = `url("${URLS[i.src]}")`; } else s.textContent = name(i); if (i.k === 'cam' || i.k === 'screen') b.className = 'cam';
      if (i === sel) { b.classList.add('on'); grip(b); } b.append(s); l.append(b); });
  }
}
function seek(v, scrolled) { t = clamp(v, 0, len - .001); if (V) { V.i = seg(t); V.nx = -1; V.el[0].currentTime = src(t); aim(); } if (!scrolled) { lock = performance.now() + 300; TL.scrollLeft = t * PPS; } paint(); }
let calm = 0;
TL.addEventListener('scroll', () => { if (playing || performance.now() <= lock) return; seek(TL.scrollLeft / PPS, true); clearTimeout(calm); calm = setTimeout(() => { if (sel && !vis(sel) && !playing) { sel = null; view(); } }, 250); }, { passive: true });
TL.addEventListener('pointerdown', () => { if (playing) stop(); lock = 0; });
TL.addEventListener('wheel', e => { if (playing) stop(); lock = 0; if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) { e.preventDefault(); TL.scrollLeft += e.deltaY; } }, { passive: false });
$('in').addEventListener('click', e => {
  const j = e.target.closest('[data-j]'); if (j) { sel = zone = null; joint = +j.dataset.j; seek(joint < K.length ? K[joint].at : len); return view(); }
  const b = e.target.closest('b[data-i]'); if (!b || e.target.closest('u')) return; zone = joint = null; sel = R.items.find(i => i.id === b.dataset.i); if (!vis(sel)) seek(sel.A + Math.min(.4, (sel.B - sel.A) / 2)); view();
});
$('in').addEventListener('pointerdown', e => {
  const u = e.target.closest('u'); if (!u) return; e.preventDefault(); if (playing) stop(); const b = u.parentNode, z = b.classList.contains('zone') && zone, it = sel, k = u.dataset.e, x0 = e.clientX; let A = z ? z.a : it.A, B = z ? z.b : it.B; const v = k === 'a' ? A : B; if (!z) keep();
  const mv = m => { const n = Math.round((v + (m.clientX - x0) / PPS) * FPS) / FPS; if (k === 'a') A = clamp(n, 0, B - .2); else B = clamp(n, A + .2, len);
    if (z) { z.a = A; z.b = B; } else { it.A = A; it.B = B; it[k] = k === 'a' ? src(A) : B >= len - .001 ? K[K.length - 1].b : src(B); }
    b.style.left = A * PPS + 'px'; b.style.width = (B - A) * PPS - 2 + 'px'; t = k === 'a' ? A : B - .04; if (V) V.el[0].currentTime = src(t); paint(); };
  const up = () => { removeEventListener('pointermove', mv); removeEventListener('pointerup', up); removeEventListener('pointercancel', up); seek(t); z ? view() : changed(); };
  addEventListener('pointermove', mv); addEventListener('pointerup', up); addEventListener('pointercancel', up);
});

/* ---------- вырезать и вернуть ---------- */
function calmest(s) { /* край выреза сам встаёт на ближайшую тишину, чтобы не отрезать слог */
  if (!V || !V.pcm) return s; const d = V.pcm.getChannelData(0), sr = V.pcm.sampleRate, h = Math.round(sr * .012); let best = 1e9, at = s;
  for (let q = -.12; q <= .121; q += .01) { const i = Math.round((s + q) * sr); if (i < h || i + h > d.length) continue; let e = 0; for (let j = i - h; j < i + h; j += 2) e += d[j] * d[j]; e = (Math.sqrt(e / h) + .001) * (1 + Math.abs(q) * 5); if (e < best) { best = e; at = s + q; } } return at;
}
function cutOut() {
  const { a, b } = zone, rm = K.map(k => { const x = k.a + a - k.at, y = k.a + b - k.at; return [x <= k.a + .01 ? k.a - .02 : x, y >= k.b - .01 ? k.b + .02 : y, k]; }).filter(([x, y, k]) => x < k.b && y > k.a).map(([x, y, k]) => [x > k.a ? Math.max(k.a, calmest(x)) : x, y < k.b ? Math.min(k.b, calmest(y)) : y]);
  const left = minus(R.keep, rm); if (left.reduce((s, [x, y]) => s + y - x, 0) < .5) return $('hint').textContent = 'Так от ролика ничего не останется'; keep(); R.keep = left; zone = null; t = a; changed(); seek(a);
}
function giveBack() { const q = gaps().find(x => x[0] === joint); if (!q) return; keep(); const L = R.keep.map(x => [...x]), j = joint; if (!j) L[0][0] = q[1]; else if (j === L.length) L[j - 1][1] = q[2]; else L.splice(j - 1, 2, [L[j - 1][0], L[j][1]]); R.keep = L; joint = null; changed(); seek(out(q[1] + .001)); }
/* поставить на стык переход, заменить или убрать, и сразу показать, как вышло */
let until = 0;
async function change(ref) {
  if (ref) { await fetchLater(uses(R.kit[ref])); if ((R.kit[ref].img || []).length) await Box.images(Object.fromEntries(R.kit[ref].img.filter(n => IMG[n]).map(n => [n, IMG[n]]))); }
  const cur = joined(joint), at = K[joint].at; keep(); R.items = R.items.filter(i => i !== cur); if (ref) R.items.push(dress({ id: cur ? cur.id : 'u' + ++ids, k: 'join', at: cur ? cur.at : K[joint].a, ref, ...(cur && cur.from !== undefined ? { from: cur.from } : {}) }));
  changed(); seek(Math.max(0, at - .8)); until = Math.min(len, at + .9); play();
}
/* то же с остальными приёмами. Новый встаёт туда, где стоит синяя линия, замена остаётся на своём месте */
const digits = s => /^[\d\s.,|%+-]+$/.test(s);
async function put(ref) {
  const cur = sel, b = R.kit[ref]; if (cur && cur.ref === ref) return run(cur);
  if (!ref) { keep(); R.items = R.items.filter(i => i !== cur); sel = menu = null; return changed(); }
  await fetchLater(uses(b));
  /* картинки для приёма берём из ролика: сначала те, что стоят рядом по времени. Нет ни одной – просим выбрать */
  const need = (b.img || []).length; let have = []; if (need) {
    have = [...new Set([...(cur && cur.img || []), ...R.items.filter(i => i.k === 'pic').sort((x, y) => Math.abs(x.A - t) - Math.abs(y.A - t)).map(i => i.src), ...b.img])].filter(n => IMG[n]);
    if (!have.length) return pick('image/*', async f => { const [id] = await mineImg(f); b.img = b.img.map(() => id); await put(ref); });
    await Box.images(Object.fromEntries(have.slice(0, need).map(n => [n, IMG[n]])));
  }
  keep(); const d = b.dur || 2, A = cur ? cur.A : Math.min(t, Math.max(0, len - d)), B = Math.min(len, A + d), it = { id: cur ? cur.id : 'u' + ++ids, k: b.k, a: cur ? cur.a : src(A), b: B >= len - .001 ? K[K.length - 1].b : src(B), ref, ...(cur && cur.from !== undefined ? { from: cur.from } : {}) };
  if (need) it.img = b.img.map((n, i) => have[i % have.length]);
  if (b.k === 'fx') Object.assign(it, cur && cur.k === 'fx' ? { x: cur.x, y: cur.y, s: cur.s } : { x: b.x ?? .5, y: b.y ?? .74, s: 1 });
  if (b.k === 'cam') { const f = R.face || [.3, .15, .7, .45]; Object.assign(it, { z: b.z || 1.2, in: b.in || .16, x: +((f[0] + f[2]) / 2).toFixed(3), y: +((f[1] + f[3]) / 2).toFixed(3) }, b.ease ? { ease: b.ease } : {}); }
  /* свои слова переходят в новый приём, если они ему подходят: число к числу, фраза к фразе */
  if (cur && cur.txt && b.txt && !same(cur.txt, KIT(cur).txt) && cur.txt.length === b.txt.length && b.txt.every((x, i) => digits(x) === digits(cur.txt[i]))) it.txt = [...cur.txt];
  dress(it); if (cur) R.items[R.items.indexOf(cur)] = it; else R.items.push(it); sel = it; menu = it.id; cutlist(); await feel([it]); if (it.k === 'fx' && !(cur && cur.k === 'fx')) free(it); changed(); run(it); check(ref);
}
function run(it) { seek(Math.max(0, it.A - .6)); until = Math.min(len, it.B + .4); play(); }

/* ---------- звук и просмотр: голос склеен заранее, картинку ведут два видео по очереди ---------- */
let AC = null, live = [], c0 = 0, c1 = 0, w0 = 0, t0 = 0, arm = null, lead = .06, moving = false; /* moving – ролик идёт: просмотр или запись */
function ac() { if (!AC) { AC = new (self.AudioContext || self.webkitAudioContext)(); try { navigator.audioSession.type = 'playback'; } catch (e) {} } if (AC.state !== 'running') AC.resume(); return AC; }
const tracks = b => Array.from({ length: b.numberOfChannels }, (_, c) => b.getChannelData(c));
function glue() {
  if (!V || !V.pcm || V.cut) return; const p = V.pcm, sr = p.sampleRate, o = new AudioBuffer({ length: Math.ceil(len * sr) + 1, sampleRate: sr, numberOfChannels: p.numberOfChannels }); speech(tracks(p), tracks(o), sr, V.E); V.cut = o;
}
function sounds(c, dest, when, from, t0 = from) {
  const L = hits().filter(h => SND[h.n] && h.A >= t0 - .03).map(h => { const s = c.createBufferSource(), v = c.createGain(); s.buffer = SND[h.n].b; v.gain.value = noise(SND[h.n].g) * h.v; s.connect(v).connect(dest); s.start(when + Math.max(0, h.A - from)); return s; });
  if (V && V.cut) { const s = c.createBufferSource(); s.buffer = V.cut; s.connect(dest); s.start(when, from); L.push(s); } return L;
}
function hold(w, h) { for (const [n, m] of [['hold', 'hc'], ['last', 'lc'], ['side', 'sc']]) { V[n] = document.createElement('canvas'); V[n].width = w; V[n].height = h; V[m] = V[n].getContext('2d', { alpha: false }); } V.lj = 0; }
/* «Ровные цвета» прямо на том же холсте. Считает видеокарта; её нет или она отказала – считаем сами, медленнее, но цвет тот же */
let GLASS = null; const INKED = { n: 0, ms: 0, by: '' };
function glass() {
  const cv = document.createElement('canvas'), gl = cv.getContext('webgl', { alpha: false, antialias: false, depth: false, stencil: false }); if (!gl) return {};
  const sh = (k, s) => { const o = gl.createShader(k); gl.shaderSource(o, s); gl.compileShader(o); return o; }, p = gl.createProgram(); gl.attachShader(p, sh(gl.VERTEX_SHADER, 'attribute vec2 p;varying vec2 u;void main(){u=p*.5+.5;gl_Position=vec4(p,0.,1.);}'));
  gl.attachShader(p, sh(gl.FRAGMENT_SHADER, 'precision highp float;varying vec2 u;uniform sampler2D s;' + EVEN + 'void main(){gl_FragColor=vec4(even(texture2D(s,u).rgb),1.);}')); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) return {}; gl.useProgram(p);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); const a = gl.getAttribLocation(p, 'p'); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture()); for (const [k, v] of [['MIN_FILTER', 'NEAREST'], ['MAG_FILTER', 'NEAREST'], ['WRAP_S', 'CLAMP_TO_EDGE'], ['WRAP_T', 'CLAMP_TO_EDGE']]) gl.texParameteri(gl.TEXTURE_2D, gl['TEXTURE_' + k], gl[v]); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true); return { cv, gl };
}
function tint(o) {
  if (R.tone === 'net') return o; const w = o.width, h = o.height, c = o.getContext('2d'), was = performance.now(); if (!GLASS || GLASS.gl && GLASS.gl.isContextLost()) try { GLASS = glass(); } catch (e) { GLASS = {}; } const { gl, cv } = GLASS; let ok = false;
  if (gl) try { if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; gl.viewport(0, 0, w, h); } gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, o); gl.drawArrays(gl.TRIANGLES, 0, 3); if (ok = !gl.isContextLost()) { c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1; c.globalCompositeOperation = 'copy'; c.drawImage(cv, 0, 0); c.restore(); } } catch (e) {}
  if (!ok) { const q = c.getImageData(0, 0, w, h), d = q.data; for (let i = 0; i < d.length; i += 4) { const s = (.2126 * d[i] + .7152 * d[i + 1] + .0722 * d[i + 2]) / 127.5, t = s > 1 ? 1 : s, k = (d[i] - d[i + 2]) / 127.5, x = 12.75 * t * (2 - t) * (1 - .5 * (k < 0 ? 0 : k > 1 ? 1 : k)); for (let j = i; j < i + 3; j++) d[j] -= x < d[j] * .5 ? x : d[j] * .5; } c.putImageData(q, 0, 0); }
  INKED.n++; INKED.ms += performance.now() - was; INKED.by = ok ? 'видеокарта' : 'процессор'; return o;
}
function grab() { const p = V.el[0]; if (p.readyState > 1 && !p.seeking) { fit(V.hc, p, V.w, V.h, 0, 0, V.hold.width, V.hold.height); tint(V.hold); } return V.hold; }
/* переходу нужны два кадра. До стыка второй – начало следующего куска, после – последний кадр прошлого */
function mate(j, after, frozen) {
  if (!V) return null; const e = V.el[1], side = () => e.readyState > 1 && !e.seeking ? (fit(V.sc, e, V.w, V.h, 0, 0, V.side.width, V.side.height), tint(V.side)) : null;
  /* стоп-кадр. Стоим на середине приёма – второе видео съездит за нужным кадром. Ролик идёт – ехать некогда, берём тот, что на экране (guess), а после остановки меняем на правильный. Видео ещё едет – на экране старое место, такой кадр не годится */
  if (frozen) { if (moving) { if (V.el[0].seeking) return null; V.guess = true; return V.hold; } if (V.want || joinAt(t)) return null; const s = src(freezeStart(frozen)) + .001; if (V.froze === s) return side(); V.froze = s; V.nx = -1; e.currentTime = s; return null; }
  return after ? V.lj === j ? V.last : null : V.nx === j ? side() : null;
}
function aim() { const i = V && !playing && joinAt(t); if (!V) return; V.want = 0; if (!i) return; V.froze = -1; const j = i.j; if (t < K[j].at - 1e-6) { V.nx = j; V.el[1].currentTime = K[j].a + .001; } else if (V.lj !== j) { V.want = j; V.nx = -1; V.el[1].currentTime = Math.max(0, K[j - 1].b - 1 / FPS); } }
const spare = i => { V.froze = -1; V.nx = i < K.length ? i : -1; if (V.nx > 0) V.el[1].currentTime = K[i].a; };
function follow() {
  const i = seg(t), s = src(t), n = V.i + 1, near = K[n] && V.nx === n && t > K[n].at - lead;
  if (i === V.i && near && V.el[1].paused) V.el[1].play().catch(() => {}); /* второе видео трогается чуть раньше склейки: на разгон уходит время */
  if (i !== V.i) { if (i && joined(i)) { V.lc.drawImage(V.hold, 0, 0); V.lj = i; } if (V.nx === i) V.el.reverse(); V.el[1].pause(); V.i = i; if (Math.abs(V.el[0].currentTime - s) > .12) V.el[0].currentTime = s; if (V.el[0].paused) V.el[0].play().catch(() => {}); spare(i + 1); V.chk = t + .2; }
  else if (!V.el[0].seeking && Math.abs(V.el[0].currentTime - s) > .3) V.el[0].currentTime = s;
  if (V.chk && t > V.chk) { V.chk = 0; lead = clamp(lead + s - V.el[0].currentTime, 0, .3); }
}
function go(dest) { /* старт и для просмотра, и для записи. Звук ждёт, пока видео реально тронется, иначе губы отстанут */
  const a = ac(); glue(); moving = true; t0 = t; c1 = a.currentTime; w0 = performance.now(); arm = null;
  if (!V) { c0 = c1 + .06; live = sounds(a, dest, c0, t); return; }
  V.el.forEach(e => e.play().catch(() => {})); V.i = seg(t); V.chk = 0; if (Math.abs(V.el[0].currentTime - src(t)) > .03) V.el[0].currentTime = src(t); V.el[1].pause(); spare(V.i + 1); arm = { dest, s: V.el[0].currentTime };
}
function clock() {
  if (arm) {
    const e = V.el[0], d = e.seeking ? 0 : e.currentTime - arm.s, now = performance.now(); if (d < .02 && now - w0 < 700) return 0;
    const q = clamp(d, 0, .4); c1 = AC.currentTime; w0 = now - q * 1000; c0 = c1 - q; live = sounds(AC, arm.dest, c1 + .03, t0 + q + .03, t0); arm = null;
  }
  return AC.currentTime > c1 ? Math.max(0, AC.currentTime - c0) : Math.max(0, (performance.now() - w0) / 1000 - .8);
}
function halt() { arm = null; moving = false; if (V && V.guess) { V.guess = false; thaw(); } if (V) V.el.forEach(e => e.pause()); live.forEach(s => { try { s.stop(); } catch (e) {} }); live = []; }
const PLAY = '<svg viewBox="0 0 24 24"><path d="M7 4.500v15l12.500-7.500z"/></svg>', STOP = '<svg viewBox="0 0 24 24"><path d="M6.500 5h4v14h-4zM13.500 5h4v14h-4z"/></svg>';
function play() { if (t > len - .15) t = 0; playing = true; $('pl').innerHTML = STOP; $('pl').ariaLabel = 'Пауза'; go(ac().destination); requestAnimationFrame(tick); }
function tick() { if (!playing) return; t = t0 + clock(); if (until && t >= until - .02) { const a = until; stop(); return seek(joint !== null && K[joint] ? K[joint].at : sel && sel.B > sel.A ? sel.A + (sel.B - sel.A) * .6 : a); } if (t >= len - .02) { stop(); return seek(0); } if (V) follow(); TL.scrollLeft = t * PPS; paint(); requestAnimationFrame(tick); }
function stop() { playing = false; until = 0; lock = performance.now() + 300; halt(); $('pl').innerHTML = PLAY; $('pl').ariaLabel = 'Играть'; paint(); }
$('pl').onclick = () => playing ? stop() : play();

/* ---------- правки, отмена ---------- */
const snap = () => JSON.stringify({ items: R.items, sub: R.sub, keep: R.keep, ...(R.tone ? { tone: R.tone } : {}) }), wear = s => Object.assign(R, { tone: '' }, JSON.parse(s));
let note = '';
function keep() { note = ''; hist.push(snap()); if (hist.length > 80) hist.shift(); fut = []; }
function back(a, b) { if (!a.length) return; if (playing) stop(); b.push(snap()); wear(a.pop()); sel = sel && R.items.find(i => i.id === sel.id) || null; zone = joint = null; changed(); if (V) seek(t); }
$('un').onclick = () => back(hist, fut); $('re').onclick = () => back(fut, hist);
function view() { $('un').disabled = !hist.length; $('re').disabled = !fut.length; acts(); tape(); hints(); paint(); }
function changed() { cutlist(); view(); remember(); }
const HOT = () => { const c = R.items.find(i => i.id === cup), s = R.items.find(i => i.id === tea); return !!c && c.y * H - c.w * W / c.r / 2 < .5 * H && c.x > .2 && c.x < .95 ? 0 : s && /тишене/i.test(s.text) ? 1 : 2; };
const sick = L => R.items.find(i => i.ref && L[i.ref]);
function hints() {
  const q = joint !== null && gaps().find(x => x[0] === joint), said = q && R.items.filter(i => i.k === 'sub' && i.a + i.b > 2 * q[1] && i.a + i.b < 2 * q[2]).map(name).join(' ');
  const tr = q && joined(joint); $('hint').textContent = zone ? 'Потяните края полосы. Всё внутри исчезнет вместе со звуком' : tr ? `Переход «${name(tr)}», ${f1(tr.B - tr.A)} с. Его можно заменить или убрать` : q && q[2] - q[1] <= .02 ? 'Здесь стык двух кусков. Можно поставить переход' : q ? `Здесь вырезано ${f1(q[2] - q[1])} с` + (said ? `: «${said.length > 60 ? said.slice(0, 58).trim() + '…' : said}»` : '')
    : sel && Box.bad[sel.ref] ? `Приём «${KIT(sel).name || ''}» не запустился. Скопируйте правки внизу страницы и отправьте чату`
    : menu === 'add' && !sel ? 'Выберите приём. Он встанет туда, где сейчас синяя линия' : sel && menu === sel.id ? `Приём «${KIT(sel).name || ''}». Нажмите другой, чтобы сравнить`
    : sel && rear(sel) ? MAN === 1 ? 'Учусь вырезать человека из фона, это пара секунд' : MAN < 0 ? 'Вырезать человека не вышло, пока стоит перед ним. Проверьте интернет и нажмите ещё раз' : 'Стоит за головой. Тяните пальцем, чтобы было видно' 
    : sel && sel.id === fresh ? 'Новый титр в рамке. Тяните рамку пальцем, кружок в углу меняет размер' : (V || R.id) && sel ? (sel.k === 'sub' ? 'Тяните рамку: двигаются все титры сразу. Размер – кружок в углу' : sel.k === 'cam' ? 'Здесь камера наезжает на лицо' : sel.k === 'screen' ? 'Здесь видео стоит не на весь кадр. Края полосы на ленте меняют время' : sel.k === 'shot' ? `Приём «${name(sel)}» на самом видео` : sel.lock ? 'Это приём на весь кадр' : 'Тяните рамку пальцем, кружок в углу меняет размер')
    : sick(Box.bad) ? `Приём «${KIT(sick(Box.bad)).name || ''}» не запустился. Скопируйте правки внизу страницы и отправьте чату`
    : sick(WARN) ? `В приёме «${KIT(sick(WARN)).name || ''}» есть ошибка. Скопируйте правки внизу страницы и отправьте чату`
    : note ? note : TRY && !R.id ? V ? 'Приёмы стоят на ленте. Нажмите на любой: его можно заменить' : 'Приёмы стоят на ленте. Посмотрите их на своём видео: «Открыть»'
    : V ? (V.long ? 'Взял первые 3 минуты. ' : '') + 'Нажмите на титр и двигайте. Ножницы на ленте возвращают вырезанное' : R.id ? 'Шаблон открыт. Осталось выбрать видео: «Открыть»'
    : ['Здесь две ошибки. Первая: чашка залезла на лицо. Потяните её пальцем вниз', 'Вторая: в титре «тишене». Нажмите на него, потом на «Текст»', 'Обе исправлены. Включите ролик или сохраните: соберёт его сам телефон'][HOT()];
}
const SPK = on => `<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9.500v5h3.500L12 18.500v-13L7.500 9.500z"/>${on ? '<path d="M15.500 9a4.200 4.200 0 010 6M18 6.500a8 8 0 010 11"/>' : '<path d="M16 9.500l5 5M21 9.500l-5 5"/>'}</svg>`;
const esc = s => String(s).replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`);
function acts() {
  const B = (k, n, l) => `<button class="t" data-k="${k}"${l ? ` aria-label="${l}"` : ''}>${n}</button>`, q = joint !== null && gaps().find(x => x[0] === joint), sized = sel && !ONVIDEO.has(sel.k) && !sel.lock, mv = q && joint && joint < K.length ? moves() : [], cur = q && joined(joint), T = (r, n, on, k = 'tr') => `<button class="t" data-k="${k}" data-r="${r}" aria-pressed="${on}">${esc(n)}</button>`;
  const fxs = tricks(), list = fxs.length && !zone && !q && (sel ? menu === sel.id : menu === 'add'); $('act').classList.toggle('five', !zone && !q && !list && (sel ? !!sized && sel.k !== 'sub' : !!fxs.length));
  $('act').innerHTML = zone ? B('no', '✕', 'Не вырезать') + B('zok', `Вырезать ${f1(zone.b - zone.a)} с`) : q ? B('no', '✕', 'Закрыть') + (q[2] - q[1] > .02 ? B('jok', `Вернуть ${f1(q[2] - q[1])} с`) : '') + (mv.length ? T('', 'Без перехода', !cur) + mv.map(([r, x]) => T(esc(r), x.name || r, !!cur && cur.ref === r)).join('') : '') + (cur ? B('sh', '−', 'Короче') + B('lo', '+', 'Длиннее') : '')
    : list ? B('no', '✕', 'Закрыть список') + (sel && (sel.txt || []).length ? B('text', 'Текст') : '') + (sel ? T('', 'Без приёма', false, 'ef') : '') + fxs.map(([r, x]) => T(esc(r), x.name || r, !!sel && sel.ref === r, 'ef')).join('')
    : !sel ? B('open', 'Открыть') + B('ttl', '+ Титр') + B('pic', '+ Фото') + (fxs.length ? B('fx', '+ Приём') : '') + B('cut', 'Вырезать')
    : B('no', '✕', 'Снять выделение') + (sel.k === 'pic' || (sel.img || []).length ? B('swap', 'Фото') : '') + (sel.k !== 'pic' && sel.k !== 'cam' && (sel.text !== undefined || (sel.txt || []).length) ? B('text', 'Текст') : '') + (sel.col ? B('col', 'Цвет') : '') + (sized ? sel.k === 'pic' ? B('less', '−', 'Меньше') + B('more', '+', 'Больше') : B('less', 'А−', 'Меньше') + B('more', 'А+', 'Больше') : '') + (sel.k === 'pic' || sel.snd || HUSHED[sel.id] || KIT(sel).snd ? B('snd', SPK(sel.snd), sel.snd ? 'Убрать звук' : 'Вернуть звук') : '') + (sized && sel.k !== 'sub' ? T('', 'За головой', rear(sel), 'bh') : '') + (sel.ref && fxs.length > 1 ? B('fxs', 'Заменить') : '') + B('del', 'Убрать'); const on = $('act').querySelector('[aria-pressed=true]:not([data-k=bh])'); $('act').scrollLeft = on && !zone ? Math.max(0, on.offsetLeft + on.offsetWidth + 40 - $('act').clientWidth) : 0;
}
const span = o => { const a = Math.min(t, Math.max(0, len - 1)), b = Math.min(len, a + 2.5); return I(o.k, src(a), b >= len - .001 ? K[K.length - 1].b : src(b), o); };
$('act').onclick = e => {
  const b = e.target.closest('[data-k]'); if (!b) return; if (playing) stop(); const k = b.dataset.k;
  if (k === 'open') { $('oe').textContent = ''; $('cl').hidden = !V; $('cf').checked = !R.tone; $('op').showModal(); }
  if (k === 'no') { if (menu && sel && menu === sel.id) { menu = null; return view(); } sel = zone = joint = menu = null; changed(); }
  if (k === 'fx') { menu = 'add'; view(); }
  if (k === 'fxs') { menu = sel.id; view(); }
  if (k === 'ef') put(b.dataset.r);
  if (k === 'cut') { const s = R.items.find(i => i.k === 'sub' && vis(i)); zone = s ? { a: s.A, b: s.B } : { a: Math.max(0, Math.min(t, len - 1.2)), b: Math.min(len, t + 1.2) }; view(); }
  if (k === 'zok') cutOut();
  if (k === 'jok') giveBack();
  if (k === 'tr') { change(b.dataset.r); if (b.dataset.r) check(b.dataset.r); }
  if (k === 'sh' || k === 'lo') { const c = joined(joint), at = K[joint].at; keep(); c.dur = clamp(Math.round(((c.dur || .4) + (k === 'lo' ? .1 : -.1)) * 10) / 10, .2, 1.5); changed(); seek(Math.max(0, at - .8)); until = Math.min(len, at + .9); play(); }
  if (k === 'col') { const i = document.createElement('input'), n = 'accent' in sel.col ? 'accent' : Object.keys(sel.col)[0], it = sel; i.type = 'color'; i.value = it.col[n]; i.style.cssText = 'position:absolute;opacity:0;width:1px;height:1px'; document.body.append(i); let on = false; i.oninput = () => { if (!on) { keep(); on = true; } it.col[n] = i.value; paint(); }; i.onchange = () => { i.remove(); if (on) changed(); }; i.click(); }
  if (k === 'less' || k === 'more') { keep(); resize(sel, size(sel) * (k === 'more' ? 1.08 : 1 / 1.08)); settle(sel); changed(); }
  if (k === 'del') { keep(); R.items = R.items.filter(i => i !== sel); sel = null; changed(); }
  if (k === 'snd') { keep(); if (sel.snd) { HUSHED[sel.id] = sel.snd; sel.snd = null; } else { sel.snd = HUSHED[sel.id] || KIT(sel).snd || SNAP; tune(uses(sel)).then(() => note && view()); } changed(); }
  if (k === 'bh') { keep(); const on = !rear(sel); delete sel.behind; if (rear(sel) !== on) sel.behind = on; if (MAN < 0) MAN = 0; if (on) lift = sel.id; delete HID[sel.id]; changed(); }
  if (k === 'text') sheet();
  if (k === 'ttl') { keep(); sel = span({ k: 'cap', x: .5, y: .16, s: 1, text: 'новый титр', hot: ['титр'], st: { al: 'center', va: 'mid', max: .8 } }); fresh = sel.id; R.items.push(sel); cutlist(); free(sel); changed(); sheet(); }
  if (k === 'pic' || k === 'swap') pick('image/*', async file => { const [id, im] = await mineImg(file); keep(); const r = clamp(im.width / im.height, .6, 1.8);
    if (k === 'swap' && sel && sel.k !== 'pic') { sel.img[0] = id; await Box.images({ [id]: im }); } else if (k === 'swap' && sel) sel.src = id; else { sel = span({ k: 'pic', src: id, x: .5, y: .72, w: r > 1 ? .66 : .44, r, snd: SNAP }); R.items.push(sel); } changed(); });
};
function pick(accept, fn, fail) { const i = document.createElement('input'); i.type = 'file'; if (accept) i.accept = accept; (document.querySelector('dialog[open]') || document.body).append(i); i.onchange = async () => { const f = i.files[0]; i.remove(); if (f) try { await fn(f); } catch (e) { const s = 'Не открылось: ' + (e.message || e); $('hint').textContent = s; if (fail) fail(s); } }; i.click(); }
async function photo(file, most = 1400) { const url = URL.createObjectURL(file), im = new Image(); im.src = url; await im.decode(); const k = Math.min(1, most / Math.max(im.naturalWidth, im.naturalHeight)), c = document.createElement('canvas'); c.width = im.naturalWidth * k; c.height = im.naturalHeight * k; const x = c.getContext('2d'); x.drawImage(im, 0, 0, c.width, c.height); /* картинка без фона: ей не нужны ни углы, ни рамка */ c.clear = [[1, 1], [c.width - 2, 1], [1, c.height - 2], [c.width - 2, c.height - 2]].some(([a, b]) => x.getImageData(Math.max(0, a), Math.max(0, b), 1, 1).data[3] < 128); return [c, url]; }

/* ---------- память: страницу обновили или закрыли – шаблон и правки вернутся сами, выбрать заново надо только видео. Всё лежит на этом телефоне ---------- */
const DB = new Promise(y => { try { const q = indexedDB.open('pravka', 1); q.onupgradeneeded = () => q.result.createObjectStore('k'); q.onsuccess = () => y(q.result); q.onerror = q.onblocked = () => y(null); setTimeout(() => y(null), 3000); } catch (e) { y(null); } });
const db = async (m, ...a) => { const d = await DB; return d && new Promise(y => { try { const w = d.transaction('k', /^get/.test(m) ? 'readonly' : 'readwrite'), r = w.objectStore('k')[m](...a); w.oncomplete = () => y(r.result); w.onerror = w.onabort = () => y(null); } catch (e) { y(null); } }); };
let SV = null, late = 0; /* SV – что открыто сейчас: { key, text, packs, video } */
const stamp = s => { let h = 7; for (let i = 0; i < s.length; i++) h = Math.imul(h, 31) + s.charCodeAt(i) | 0; return (h >>> 0).toString(36) + '-' + s.length.toString(36); };
function remember() { if (!SV) return; clearTimeout(late); late = setTimeout(flush, 400); }
async function flush() { clearTimeout(late); late = 0; if (SV) await db('put', { snap: snap(), ids, at: Date.now(), video: SV.video }, SV.key + '/e'); }
document.addEventListener('visibilitychange', () => document.hidden && late && flush()); addEventListener('pagehide', () => late && flush());
/* тот же файл от чата открыли снова: кладём поверх него то, что человек успел поправить. Помним пять последних роликов */
async function recall(text) {
  const key = 'r' + stamp(text), old = await db('get', key), e = old && await db('get', key + '/e'), all = await db('getAllKeys') || [], L = [key, ...(await db('get', 'all') || []).filter(k => k !== key)];
  for (const k of L.splice(5)) for (const x of all) if (x === k || String(x).startsWith(k + '/')) await db('delete', x);
  const me = old || { key, text, packs: [] }; if (!old) await db('put', me, key); await db('put', L, 'all');
  if (e) try {
    for (const x of all) if (String(x).startsWith(key + '/p/')) { const p = await db('get', x); if (p) { const n = x.slice(key.length + 3); [IMG[n], URLS[n]] = await photo(new Blob([p.buf], { type: p.type })); } }
    for (const p of me.packs) await template(p); note = ''; ids = Math.max(ids, e.ids || 0); me.video = e.video;
    if (e.snap !== orig) { hist = [orig]; fut = []; wear(e.snap); await fetchLater(R.items.flatMap(uses)); const pics = R.items.flatMap(i => i.ref && i.img || []).filter(n => IMG[n]); if (pics.length) await Box.images(Object.fromEntries(pics.map(n => [n, IMG[n]]))); changed(); seek(0); note = 'Вернул ваши правки. «Отменить» вернёт, как было в файле от чата'; }
  } catch (x) { hist = []; wear(orig); changed(); note = 'Прошлые правки не открылись. Показываю, как было в файле от чата'; }
  SV = me; view();
}
/* картинка, которую человек добавил сам, тоже должна пережить обновление */
async function mineImg(file) { const id = 'u' + ++ids, [im, url] = await photo(file); IMG[id] = im; URLS[id] = url; if (SV) await db('put', { buf: await file.arrayBuffer(), type: file.type }, `${SV.key}/p/${id}`); return [id, im]; }
async function fromMemory() { const [key] = await db('get', 'all') || [], r = key && await db('get', key); if (!r) return; await template(r.text); done(); $('op').open || $('op').showModal(); }

/* ---------- то ли это видео. Слепок звука: громкость каждых полсекунды одной буквой, шаг 2 дБ. Сжатие его почти не меняет, а другой дубль видно сразу ---------- */
function ear(p) { const n = Math.round(p.sampleRate / 2), C = p.numberOfChannels, D = Array.from({ length: C }, (_, i) => p.getChannelData(i)); let s = ''; for (let i = 0; i + n <= p.length; i += n) { let e = 0, k = 0; for (let j = i; j < i + n; j += 3) { let v = 0; for (const d of D) v += d[j]; v /= C; e += v * v; k++; } s += Math.round(clamp((10 * Math.log10(e / k + 1e-7) + 70) / 2, 0, 35)).toString(36); } return s; }
function alike(a, b) { /* 1 – тот же звук, около 0 – другой. Сдвиг до секунды прощаем */
  let best = -1; for (let d = -2; d <= 2; d++) { const L = []; for (let i = 0; i < a.length; i++) if (b[i + d] !== undefined) L.push([parseInt(a[i], 36), parseInt(b[i + d], 36)]); if (L.length < 8) continue; const m = k => L.reduce((s, x) => s + x[k], 0) / L.length, u = m(0), v = m(1); let q = 0, x2 = 0, y2 = 0; for (const [x, y] of L) { q += (x - u) * (y - v); x2 += (x - u) ** 2; y2 += (y - v) ** 2; } if (x2 / L.length < 1 || y2 / L.length < 1) return 1; best = Math.max(best, q / Math.sqrt(x2 * y2)); } return best < -.99 ? 1 : best; }
let sure = '';
/* с чем сравнивать: что записал чат в шаблон, а чего там нет – что страница запомнила сама, когда это видео выбрали первый раз. Чат мог записать размер лёжа, это не ошибка */
const sample = () => ({ ...(SV && SV.video), ...Object.fromEntries(Object.entries(R.video || {}).filter(([k, x]) => k === 'ear' && typeof x === 'string' && x.length > 7)) });
function alien(my) { const q = sample(), T = R.video || {}; if (T.len && Math.abs(my.len - T.len) > 1) return `в шаблоне ${f1(T.len)} с, а здесь ${f1(my.len)} с`; const off = (w, h) => w && h && Math.abs(my.w / my.h / (w / h) - 1) > .03; return off(q.w, q.h) || (off(+T.w, +T.h) && off(+T.h, +T.w)) ? 'кадр другой формы' : q.ear && my.ear && alike(q.ear, my.ear) < .8 ? 'звук не совпадает' : ''; }

/* ---------- открыть: шаблон из чата и видео с телефона ---------- */
async function fonts(L) {
  const got = {}; await Promise.all(google(L).map(async ({ n, all, url }) => { const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = url; document.head.append(l); await new Promise(y => { l.onload = l.onerror = y; setTimeout(y, 5000); });
    const F = await Promise.race([Promise.all(all.flatMap(([i, w]) => ['абвАБ', '1A'].map(x => document.fonts.load(`${i ? 'italic ' : ''}${w} 80px "${n}"`, x).catch(() => [0])))), new Promise(y => setTimeout(y, 5000))]);
    got[n] = Math.max(got[n] || 0, !F || F.filter((x, i) => i % 2 === 0).flat().length ? 3 : F.flat().length ? 2 : 1); }));
  for (const [n, v] of Object.entries(got)) if (v === 1) odd(`шрифт «${n}» не загрузился из Google Fonts, показываю обычным`, 1); else if (v === 2) odd(`в шрифте «${n}» нет русских букв`, 1);
}
/* коробка в интернет не ходит, поэтому шрифты для приёмов она получает готовыми файлами */
const cssOf = async url => { try { const r = await fetch(url); return r.ok ? await r.text() : ''; } catch (e) { return ''; } };
const faces = async (n, css) => { try {
  return await Promise.all([...css.matchAll(/@font-face\s*{([^}]+)}/g)].map(m => q => (m[1].match(q) || [])[1]).filter(g => /U\+0000|U\+0301/i.test(g(/unicode-range:\s*([^;]+)/) || 'U+0000')).map(async g => ({ name: n, buf: await (await fetch(g(/url\(([^)]+)\)/))).arrayBuffer(), opt: { weight: g(/font-weight:\s*([^;]+)/) || '400', style: g(/font-style:\s*([^;]+)/) || 'normal', unicodeRange: g(/unicode-range:\s*([^;]+)/) || 'U+0-10FFFF' } })));
} catch (e) { return []; } };
const fontFiles = async L => (await Promise.all(google(L).map(async ({ n, url }) => faces(n, await cssOf(url))))).flat();
/* толщины, которые попросил код приёма, а в списке fonts их не было. Нет у шрифта такой – берём ближайшую, нет курсива – прямой. Спрашиваем про все варианты сразу, чтобы не ждать по очереди */
let HAVE = new Set();
HOST.more = async refs => {
  const L = [...new Set(refs.flatMap(r => Box.asks.get(r) || []))].filter(x => !HAVE.has(x) && !(R && (R.mine || []).some(f => x.startsWith(f.name + ':'))) && google([x]).length && !/^(sans-serif|serif|monospace|cursive|system-ui|Arial|Helvetica|Georgia|Times New Roman):/i.test(x)); if (!L.length) return 0; L.forEach(x => HAVE.add(x));
  const got = (await Promise.all(L.map(async x => {
    const [n, w] = x.split(':'), v = parseInt(w), near = /i/.test(w) ? [x, `${n}:${v}`] : [v, v - 100, v + 100, v - 200, v - 300].filter(y => y > 99 && y < 901).map(y => `${n}:${y}`), ask = near.map(y => y !== x && HAVE.has(y) ? null : cssOf(google([y])[0].url));
    for (let i = 0; i < near.length; i++) { const css = await ask[i]; if (css === null) return []; if (css) { HAVE.add(near[i]); return faces(n, css); } } return [];
  }))).flat(); if (got.length) await Box.fonts(got); return got.length;
};
/* всё, что написано кодом, отдаём коробке заранее */
async function boxed(kit, items, L, mine) {
  const js = {}, pics = {}; for (const [r, x] of Object.entries(kit || {})) if (x.js) js[r] = x.js; HAVE = new Set(google(L).flatMap(f => f.all.map(([i, w]) => `${f.n}:${w}${i ? 'i' : ''}`))); Box.asks.clear(); if (!Object.keys(js).length) return Box.close();
  for (const n of [...items, ...Object.values(kit)].flatMap(i => i.img || [])) if (IMG[n]) pics[n] = IMG[n]; await Box.load({ kit: js, imgs: pics, fonts: [...mine, ...await fontFiles(L)], man: Object.keys(kit).filter(r => kit[r].man) });
}
const LATER = {}, HUSHED = {}, uses = x => [x.src, ...(Array.isArray(x.snd) ? x.snd.map(h => h[1]) : [x.snd]), x.sheet && x.sheet.src, ...(x.img || []), ...(x.L || []).map(l => l.src)].filter(n => typeof n === 'string');
/* звуки по видам лежат рядом со страницей, берём только те, что понадобились */
const tune = (L, quiet) => Promise.all([...new Set(L)].filter(n => sfxOf(n) && !SND[n]).map(async n => { const [f, g] = sfxOf(n); try { const r = await fetch(`snd/${f}.wav`); if (!r.ok) throw 0; SND[n] = { ...await sound(await r.arrayBuffer()), g }; } catch (e) { if (!quiet) note = `Звук «${n}» не загрузился, проверьте интернет`; } }));
async function fetchLater(L) { await Promise.all([tune(L), ...L.filter(n => LATER[n]).map(async n => { const [u, big] = LATER[n]; delete LATER[n]; const b = await (await fetch(u)).blob(); if (/^image/.test(b.type)) { [IMG[n], URLS[n]] = await photo(b, big ? 4096 : 1600); } else SND[n] = await sound(await b.arrayBuffer()); })]); }
async function sound(buf) { const b = await dec.decodeAudioData(buf); let p = 0; for (const v of b.getChannelData(0)) p = Math.max(p, Math.abs(v)); return { b, g: loud(p) }; }
async function template(s) {
  const was = [R, TRY, SV, orig, hist, fut], im = { ...IMG }, ur = { ...URLS }, so = { ...SND };
  try { return await unfold(s); } catch (e) { const other = R !== was[0]; [R, TRY, SV] = was; Object.assign(IMG, im); Object.assign(URLS, ur); Object.assign(SND, so); if (other) begin(); [, , , orig, hist, fut] = was; await boxed(R.kit, R.items, R.fonts, R.mine).catch(() => {}); view(); throw e; }
}
async function unfold(s) {
  let T = read(s); const one = /^priem\/1/.test(T.format); if (!one && !/^rolik\/1/.test(T.format) && !(Array.isArray(T.keep) && Array.isArray(T.items))) throw new Error('это не шаблон ролика'); if (!one) { ODD = []; note = ''; T = tidy(T); for (const n in IMG) if (!DEMO.has(n)) { delete IMG[n]; delete URLS[n]; } for (const n in HID) delete HID[n]; for (const n in SND) if (n !== 'snap' && n !== 'pop') delete SND[n]; for (const n in HUSHED) delete HUSHED[n]; } if (one) for (const x of T.kit ? Object.values(T.kit) : [T]) { const b = x && x['тело'] || x; if (!b || (!b.js && !b.L && !b.sheet && b.k !== 'cam')) throw new Error('в файле приём без кода'); }
  if (one) T = unpack(T); const mine = [], lists = new Set([T, ...Object.values(T.kit || {})].map(x => x.sheet && x.sheet.src));
  for (const n in LATER) delete LATER[n]; const now = new Set((one ? [T, ...Object.values(T.kit || {})] : [...T.items, ...T.items.map(i => (T.kit || {})[i.ref] || {})]).flatMap(uses));
  for (const [n, u] of Object.entries(T.files || {})) try { if (/^data:(image|audio)/.test(u) && !now.has(n)) { LATER[n] = [u, lists.has(n)]; continue; } const b = await (await fetch(u)).blob(); if (/^image/.test(b.type)) [IMG[n], URLS[n]] = await photo(b, lists.has(n) ? 4096 : 1600); else if (/^audio/.test(b.type)) SND[n] = await sound(await b.arrayBuffer()); else { const buf = await b.arrayBuffer(); for (const style of ['normal', 'italic']) { const f = new FontFace(n, buf.slice(0), { weight: '1 1000', style }); await f.load(); document.fonts.add(f); } mine.push({ name: n, buf, opt: { weight: '1 1000' } }); } } catch (e) { odd(`файл «${n}» не открылся`, 1); }
  if (!one) T.fonts = [...T.fonts || [], ...lacks(T)]; await fonts(T.fonts); fontsAt++; if (playing) stop(); if (one) { TRY = { T, mine, s }; return tryOut(); }
  TRY = null; SV = null; clearTimeout(late); late = 0; await boxed(T.kit, T.items, T.fonts, mine); const dur = T.video.len || (V ? V.dur : T.keep[T.keep.length - 1][1]); if (V && T.video.len && Math.abs(V.dur - dur) > 1) shut();
  sure = ''; await ready(T, dur, mine); await tune([SNAP, ...R.items.flatMap(uses)]); begin(); await recall(s); if (V && alien(V.my)) shut(); await revoice(); if (V && SV && !SV.video) { SV.video = V.my; remember(); } await exam(placed(R.kit)); if (!note && ODD.some(o => o[1])) note = 'В файле от чата есть ошибки, открыл без сломанного. Скопируйте правки внизу страницы и отправьте чату'; view();
}
const many = (n, a, b, c) => `${n} ${n % 10 === 1 && n % 100 !== 11 ? a : n % 10 > 1 && n % 10 < 5 && (n % 100 < 10 || n % 100 > 20) ? b : c}`;
/* пришёл файл с приёмами, без ролика. Если открыт ролик человека или он уже что-то правил, приёмы только пополняют список.
   Если открыто голое видео, ставим их на него и сразу показываем */
let TRY = null, laid = '';
async function tryOut() {
  const { T, mine } = TRY, { format, files, fonts: L, ref, kit: pack, ...body } = T, add = copy(pack || { [ref || 'проба@1']: body }), only = R.id || ![orig, laid].includes(snap()); if (!Object.keys(add).length) throw new Error('в файле нет приёмов');
  /* у приёма из файла может оказаться номер, который в этом ролике занят другим: ролик не трогаем, новому даём свой номер */
  if (only) for (const r of Object.keys(add)) { const was = R.kit && R.kit[r], code = x => [x.js, x.L, x.sheet, x.k, x.z]; if (!was || same(code(was), code(add[r])) || !R.items.some(i => i.ref === r)) continue; let n = 2; while (R.kit[`${r}-${n}`]) n++; add[`${r}-${n}`] = add[r]; delete add[r]; }
  const all = { ...R.kit, ...add };
  Object.entries(add).forEach(([r, x]) => tuned(whole(x), files || {}, `приём ${r}`));
  if (!only) R.items = R.items.filter(i => !i.ref); R.fonts = R.fonts || ['Onest:500,600'];
  await boxed(all, R.items, [...R.fonts, ...(L || [])], [...(R.mine || []), ...mine]); if (!only) keep(); Object.assign(R, { kit: all, fonts: [...R.fonts, ...(L || [])], mine: [...(R.mine || []), ...mine] }); sel = zone = joint = menu = null;
  if (only) { for (const r in add) { SEEN.delete(r); delete WARN[r]; } if (Object.keys(add).length < 13) await exam(add); const ok = Object.keys(add).filter(r => !Box.bad[r]), broke = Object.keys(add).filter(r => Box.bad[r]), n = ok.filter(r => add[r].k === 'join').length, m = ok.length - n; note = !ok.length ? '' : `Добавил ${[n && many(n, 'переход', 'перехода', 'переходов'), m && many(m, 'приём', 'приёма', 'приёмов')].filter(Boolean).join(' и ')}. ${[n && 'Переходы – на стыках', m && 'приёмы – кнопка «+ Приём»'].filter(Boolean).join(', ').replace(/^э/, 'Э')}`; if (broke.length) note = `${ok.length ? `Добавил ${ok.length} из ${ok.length + broke.length}. ` : ''}Не запустился: «${add[broke[0]].name || broke[0]}». Скопируйте правки внизу страницы и отправьте чату`; if (SV && !SV.packs.includes(TRY.s)) { SV.packs.push(TRY.s); await db('put', SV, SV.key); } changed(); return view(); }
  const J = Object.keys(add).filter(x => add[x].k === 'join'), O = Object.keys(add).filter(x => add[x].k !== 'join'), id = () => 'u' + ++ids;
  if (K.length < 2 && (J.length || O.length > 1)) { const n = clamp(J.length + 1, Math.min(3, O.length + 1), 6), w = Math.min(V ? 3.2 : 9, (V ? V.dur : len) / n), g = V ? .4 : .05; R.keep = Array.from({ length: n }, (_, i) => [i * w, (i + 1) * w - (i < n - 1 ? g : 0)]); cutlist(); }
  if (J.length) { R.items = R.items.filter(i => i.k !== 'join'); for (let j = 1; j < K.length; j++) R.items.push(dress({ id: id(), k: 'join', at: K[j].a, ref: J[(j - 1) % J.length] })); }
  O.forEach((x, n) => { const p = K[Math.min(n, K.length - 1)], at = p.a + Math.min(.45, p.n / FPS * .15), it = dress({ id: id(), k: add[x].k, a: at, b: Math.min(at + add[x].dur, p.b - .3), ref: x }); if (it.k === 'fx' && add[x].y === undefined) it.y = .74; R.items.push(it); });
  changed(); laid = snap(); seek(0); await exam(add); view();
}
const check = ref => SEEN.has(ref) || exam({ [ref]: R.kit[ref] }).then(() => WARN[ref] && view());
function begin() { hist = []; fut = []; sel = zone = joint = null; cutlist(); orig = snap(); t = 0; changed(); seek(0); }
function shut() { if (!V) return; V.el.forEach(e => { e.removeAttribute('src'); e.load(); e.remove(); }); URL.revokeObjectURL(V.url); V = null; }
/* Звук исходника. Телефон пишет 44,1 кГц, ролику нужно 48: браузер переводит грубо, шипящие начинают хрипеть, поэтому переводим сами.
   Потом убираем шум. Что в звуке голос, посчитал чат и записал в файл, в поле hush: здесь его ответ ложится на звук исходника. Файл от другого видео – звук остаётся как снят */
async function voiced(p) {
  if (!p) return null; const n = p.numberOfChannels, sr = p.sampleRate, o = sr === 48000 ? p : new AudioBuffer({ length: NoiseMask.lengthAt48k(p.length, sr), sampleRate: 48000, numberOfChannels: n }); let ok = false;
  if (o !== p) for (let c = 0; c < n; c++) await NoiseMask.resample(p.getChannelData(c), sr, o.getChannelData(c));
  if (R.hush) try { ok = (await NoiseMask.apply(tracks(o), await NoiseMask.decode(R.hush), { speech: R.items.filter(i => i.k === 'sub').map(i => [i.a, i.b]), progress: k => mark('o2', `Убираю шум, ${Math.round(k * 100)} %`) })).applied; if (!ok) odd('hush посчитан по другому видео, звук оставил как снят', 1); } catch (e) { odd('hush не читается, звук оставил как снят', 1); }
  return Object.assign(o, { hush: R.hush || '', ok });
}
const heardAll = p => ({ pcm: p, E: p && weigh(tracks(p), p.sampleRate), cut: null });
/* файл от чата открыли после видео, и шум в нём посчитан иначе: берём звук из видео заново */
async function revoice() { if (!V || !V.pcm || (V.pcm.hush || '') === (R.hush || '')) return; const v = V, M = await lib(), pcm = await voiced(await voice(M, new M.Input({ source: new M.BlobSource(v.file), formats: M.ALL_FORMATS }))); if (V === v) Object.assign(V, heardAll(pcm)); }
/* сколько кадров в секунду снято */
const beat = async inp => { try { const tr = await inp.getPrimaryVideoTrack(); return [(await tr.computePacketStats(300)).averagePacketRate || 0, await tr.hasHighDynamicRange()]; } catch (e) { return [0, false]; } }; /* кадров в секунду и снято ли в HDR */
async function own(file) {
  const url = URL.createObjectURL(file), el = [];
  for (let i = 0; i < 2; i++) { const v = document.createElement('video'); v.playsInline = true; v.muted = true; v.preload = 'auto'; v.style.cssText = `position:fixed;left:${i * 3}px;top:0;width:2px;height:2px;opacity:.01;pointer-events:none`; v.src = url; document.body.append(v); el.push(v); v.play().catch(() => {}); }
  try {
    await Promise.all(el.map(v => new Promise((y, n) => { v.onloadeddata = y; v.onerror = () => n(new Error('формат не поддерживается')); setTimeout(() => v.videoWidth ? y() : n(new Error('слишком долго')), 15000); }))); el.forEach(v => v.pause());
    const dur = el[0].duration; if (R.id && dur < R.keep[0][1] - .5) throw new Error(`ролик собран из более длинного видео, а в этом всего ${f1(dur)} с. Нужен тот же, что был в чате`);
    const M = await lib(), inp = new M.Input({ source: new M.BlobSource(file), formats: M.ALL_FORMATS }), pcm = await voice(M, inp), [fps, hdr] = await beat(inp), v0 = el[0], my = { name: file.name, len: dur, w: v0.videoWidth, h: v0.videoHeight, ear: pcm ? ear(pcm) : '' };
    if (R.id) { const no = alien(my), tag = my.ear + my.w, q = sample(); if (no && ![sure, q.ok].includes(tag)) { sure = tag; throw new Error(`похоже, это другой ролик: ${no}. Нужен тот же, что был в чате. Если это точно он, выберите его ещё раз`); }
      if (SV) { SV.video = no ? { ...q, name: my.name, len: my.len, ok: tag } : { ...my, ok: q.ok }; remember(); } }
    const talk = heardAll(await voiced(pcm)); shut(); if (R.id) { R.dur = dur; if (R.keep[R.keep.length - 1][1] > dur + .1) { odd(`куски в keep выходят за конец видео, в нём ${f1(dur)} с`, 1); R.keep = R.keep.map(([a, b]) => [a, Math.min(b, dur)]).filter(([a, b]) => b - a > .06); } }
    V = { el, url, file, my, dur, fps, hdr, w: el[0].videoWidth, h: el[0].videoHeight, ...talk, i: 0, nx: -1, long: !R.id && dur > 180 }; hold(cv.width, cv.height);
  } catch (e) { el.forEach(v => v.remove()); URL.revokeObjectURL(url); throw e; }
  el.forEach(v => v.addEventListener('seeked', () => { if (playing) return; if (!moving && V && v === V.el[0]) thaw(); /* пока видео ехало к новому месту, на экране был старый кадр: замереть на нём нельзя */ if (V && V.want && v === V.el[1]) { fit(V.lc, v, V.w, V.h, 0, 0, V.last.width, V.last.height); tint(V.last); V.lj = V.want; V.want = 0; } paint(); v.requestVideoFrameCallback && v.requestVideoFrameCallback(() => playing || paint()); }));
  if (R.id) { cutlist(); view(); return seek(t); }
  const L = Math.min(180, V.dur); R = { keep: [[0, L]], sub: { x: .5, y: .6, s: 1 }, look: LOOK, items: [I('ttl', 0, Math.min(3, L), { x: .5, y: .67, s: 1, text: 'двигайте\nэтот титр', hot: ['титр'], snd: SNAP })] }; if (L > 5 && !TRY) R.items.push(I('pic', 3.4, Math.min(6, L), { src: 'cup', x: .5, y: .72, w: .4, r: .95, snd: SNAP })); begin(); if (TRY) await tryOut();
}
const mark = (i, s, ok) => { const b = $(i); b.classList.toggle('ok', !!ok); b.lastElementChild.textContent = s; }, bad = s => $('oe').textContent = s;
$('o1').onclick = () => pick('.json,application/json,text/plain', async f => { bad(''); mark('o1', 'Открываю'); await started; try { await template(await f.text()); } catch (e) { mark('o1', 'файл, который прислал чат'); throw e; } if (R.id && location.hash) try { history.replaceState(null, '', location.pathname + location.search); } catch (e) {} done(); if (V) $('op').close(); }, bad);
$('o2').onclick = () => pick('video/*', async f => { bad(''); mark('o2', 'Открываю, это несколько секунд'); await started; try { await own(f); } catch (e) { done(); throw e; } done(); $('op').close(); }, bad);
$('ox').onclick = () => $('op').close(); $('cf').onchange = () => { keep(); R.tone = $('cf').checked ? '' : 'net'; if (V) V.lj = 0; changed(); };
function done() { $('cl').hidden = !V; $('cf').checked = !R.tone; if (R.id) mark('o1', `«${R.name}», ${f1(len)} с${hist.length ? '. Ваши правки на месте' : ''}`, 1); else if (TRY) mark('o1', TRY.T.kit ? `приёмы: ${Object.values(TRY.T.kit).map(x => x.name || 'без имени').join(', ')}` : `приём «${TRY.T.name || 'без имени'}»`, 1); const was = !V && R.id && SV && SV.video; mark('o2', V ? `${V.file.name}, ${f1(V.dur)} с` : was ? `выберите снова то же видео: ${was.name}, ${f1(was.len)} с` : 'тот же ролик, что вы отправляли в чат', V); }
/* шаблон может приехать прямо в ссылке, после решётки: на сервер эта часть адреса не уходит. Адрес не чистим, чтобы обновление страницы и «Открыть в Safari» его не теряли */
async function fromLink() { const f = location.hash.match(/^#f=([\w-]+)$/); if (f) { const r = await fetch(f[1] + '.json'); if (!r.ok) throw new Error('такого файла на странице нет'); await template(await r.text()); done(); return $('op').open || $('op').showModal(); }
  const m = location.hash.match(/^#t=([\w-]+)$/); if (!m) return; const b = Uint8Array.from(atob(m[1].replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0)); await template(await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).text()); done(); $('op').open || $('op').showModal(); }

/* ---------- текст титра ---------- */
let hot = new Set();
const uniq = () => sel && sel.txt ? [] : [...new Map($('ta').value.split(/\s+/).filter(Boolean).map(w => [clean(w), w])).entries()].filter(x => x[0]);
function chips() { $('ch').textContent = ''; const L = uniq(); $('tip').hidden = !L.length; if (!marks(sel)) { $('tip').hidden = true; return; } /* в этом стиле главное слово ничем не отличается, выбирать нечего */ L.forEach(([k, w]) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = w; b.setAttribute('aria-pressed', hot.has(k)); b.onclick = () => { hot.has(k) ? hot.delete(k) : hot.add(k); chips(); }; $('ch').append(b); }); }
function sheet() { hot = new Set((sel.hot || []).map(clean)); $('ta').value = sel.txt ? sel.txt.join('\n') : sel.text; was = words(); gap = -1; chips(); $('tx').showModal(); }
let was = [], gap = -1; const words = () => $('ta').value.split(/\s+/).filter(Boolean).map(clean);
$('ta').addEventListener('input', () => { const now = words(); let p = 0, q = 0; while (p < was.length && p < now.length && was[p] === now[p]) p++; while (q < was.length - p && q < now.length - p && was[was.length - 1 - q] === now[now.length - 1 - q]) q++;
  const old = was.slice(p, was.length - q), fresh = now.slice(p, now.length - q), h = old.some(w => hot.has(w)) && !(old.length > 1 && old.length === was.length); old.forEach(w => { if (!now.includes(w)) hot.delete(w); });
  if (fresh.length && (h || (!old.length && gap === p))) { fresh.forEach(w => hot.add(w)); gap = -1; } else if (h) gap = p; was = now; chips(); });
$('tx').addEventListener('close', () => {
  if (!sel) return; const s = $('ta').value.replace(/[ \t]+/g, ' ').replace(/\n{2,}/g, '\n').trim().replace(/([^.])\.$/, '$1');
  if (sel.txt) { const L = s.split('\n'); if (s === sel.txt.join('\n')) return; keep(); sel.txt = sel.txt.map((x, i) => (L[i] || '').trim()); const it = sel; feel([it]).then(() => { settle(it); changed(); }); return changed(); }
  const h = uniq().map(x => x[0]).filter(k => hot.has(k)); if (s === sel.text && h.join() === (sel.hot || []).map(clean).join()) return; keep(); if (s) { sel.text = s; sel.hot = h; if (sel.id === fresh) free(sel); } else { R.items = R.items.filter(i => i !== sel); sel = null; } changed();
});

/* ---------- сборка на телефоне ---------- */
let job = { off: true }, blob = null, ext = 'mp4', titled = 'rolik';
const script = src => new Promise((y, n) => { const s = document.createElement('script'); s.src = src; s.onload = y; s.onerror = () => n(new Error('не загрузилась библиотека')); document.head.append(s); });
async function lib() { if (self.Mediabunny) return self.Mediabunny; let bad; for (const u of CDN) try { return self.Mediabunny = await import(u + 'mediabunny@1.66.5/dist/bundles/mediabunny.min.mjs'); } catch (e) { bad = e; } throw new Error('не загрузилась библиотека сборки' + (bad && bad.name ? ' (' + bad.name + ')' : '')); }
async function aac() { for (const u of CDN) try { return await script(u + '@mediabunny/aac-encoder@1.66.5/dist/bundles/mediabunny-aac-encoder.min.js'); } catch (e) {} throw new Error('не загрузилась библиотека звука'); }
async function voice(M, input) {
  if (self.AudioDecoder) { const tr = await input.getPrimaryAudioTrack(); if (!tr) return null; if (await tr.canDecode()) { const parts = []; let end = 0, sr = 48000, ch = 1; for await (const w of new M.AudioBufferSink(tr).buffers(0, 600)) { parts.push(w); sr = w.buffer.sampleRate; ch = w.buffer.numberOfChannels; end = Math.max(end, w.timestamp + w.buffer.duration); }
    const o = new AudioBuffer({ length: Math.ceil(end * sr) + 1, sampleRate: sr, numberOfChannels: Math.min(2, ch) }); parts.forEach(w => { const s = Math.round(w.timestamp * sr); for (let c = 0; c < o.numberOfChannels; c++) { const d = w.buffer.getChannelData(c); o.copyToChannel(s < 0 ? d.subarray(-s) : d, c, Math.max(0, s)); } }); return o; } }
  const o = new M.Output({ format: new M.Mp4OutputFormat(), target: new M.BufferTarget() }), cn = await M.Conversion.init({ input, output: o, video: { discard: true } });
  if (cn.isValid) { await cn.execute(); return new OfflineAudioContext(2, 1, 48000).decodeAudioData(o.target.buffer); }
  if (!cn.utilizedTracks.length && !(await input.getPrimaryAudioTrack())) return null; throw new Error('браузер не разбирает звук этого видео');
}
/* чем сжимать видео. H.264 и HEVC берёт Instagram; остальные – чтобы ролик собрался ровно и в браузере без них: запись на ходу теряет кадры */
const CODECS = { avc: 'H.264', hevc: 'HEVC', vp9: 'VP9', av1: 'AV1', vp8: 'VP8' };
/* файл пришёл кусками, поздние ложатся поверх ранних, пустое место – нули */
function layers(bits) {
  let P = [], at = 0; for (const [a, b] of bits) { const z = a + b.size, Q = [[a, b]]; for (const [p, x] of P) { const e = p + x.size; if (e <= a || p >= z) { Q.push([p, x]); continue; } if (p < a) Q.push([p, x.slice(0, a - p)]); if (e > z) Q.push([z, x.slice(z - p)]); } P = Q; }
  return P.sort((a, b) => a[0] - b[0]).flatMap(([p, x]) => { const hole = p - at; at = p + x.size; return hole > 0 ? [new Uint8Array(hole), x] : [x]; });
}
/* кадр исходника на холст. Видеокарта рисует чуть позже, чем её просят, а память закрытого кадра браузер сразу отдаёт следующим: в ролик попадал кадр на четверть секунды из будущего (HEVC, 60 кадров в секунду). Чтение одной точки ждёт, пока кадр правда нарисован, и только потом его закрываем */
const lay = (cv, s) => { const c = cv.getContext('2d', { alpha: false, willReadFrequently: false }); c.imageSmoothingQuality = 'high'; try { s.drawWithFit(c, { fit: 'cover' }); c.getImageData(0, 0, 1, 1); } finally { s.close(); } return cv; };
async function* reel(sink, times, OW, OH) { const ring = [leaf(OW, OH), leaf(OW, OH), leaf(OW, OH)]; let n = 0; for await (const s of sink.samplesAtTimestamps(times)) yield s && lay(ring[n++ % 3], s); }
/* OW – ширина ролика, X – во сколько раз чаще 30 кадров в секунду */
async function fast(on, me, OW = W, X = 1) {
  if (!self.VideoEncoder) throw new Error('нет быстрой сборки в этом браузере');
  const OH = OW * H / W, M = await lib(), F = FPS * X, more = OW > W || X > 1, RATE = (OW > W ? 2.2e7 : 1e7) * (X > 1 ? 1.5 : 1), grade = k => X > 1 && k === 'avc' ? { fullCodecString: OW > W ? 'avc1.640033' : 'avc1.64002a' } : {};
  let by = ''; for (const k in CODECS) if ((!more || /avc|hevc/.test(k)) && await M.canEncodeVideo(k, { width: OW, height: OH, bitrate: RATE, ...(X > 1 ? { frameRate: F } : {}), ...grade(k) })) { by = k; break; } if (!by) throw new Error(more ? 'браузер не сжимает такое видео' : 'браузер не сжимает видео');
  const loudly = { numberOfChannels: 2, sampleRate: 48000, bitrate: 192e3 }; let own = 'звук кодирует браузер', snd = 'aac';
  if (!await M.canEncodeAudio('aac', loudly)) { if (!/avc|hevc/.test(by) && await M.canEncodeAudio('opus', loudly)) snd = 'opus'; else { await aac(); self.MediabunnyAacEncoder.registerAacEncoder(); own = 'звук кодирует библиотека'; } }
  await crew(); const N = Math.round(len * FPS) * X, c0 = document.createElement('canvas'); c0.width = OW; c0.height = OH; const c = c0.getContext('2d', { alpha: false }); c.setTransform(OW / W, 0, 0, OW / W, 0, 0);
  let frames = null, made = null, still = null, nx = null, nj = 0, last = null, lj = 0;
  try {
  if (V) { const tr = await new M.Input({ source: new M.BlobSource(V.file), formats: M.ALL_FORMATS }).getPrimaryVideoTrack(); if (!tr || !await tr.canDecode()) throw new Error('браузер не разбирает это видео'); if (R.items.some(i => i.k === 'join' && i.B > i.A)) { still = new M.VideoSampleSink(tr); last = document.createElement('canvas'); last.width = OW; last.height = OH; }
    frames = reel(new M.VideoSampleSink(tr), (function* () { for (const k of K) for (let i = 0; i < k.n * X; i++) yield k.a + i / F + .001; })(), OW, OH); }
  glue(); const mixer = new OfflineAudioContext(2, Math.ceil(len * 48000), 48000); sounds(mixer, mixer.destination, 0, 0);
  const mix = await mixer.startRendering(); level(tracks(mix));
  /* длинный или крупный ролик отдаём браузеру кусками по 8 МБ: если копить его в памяти, в конце нужно в четыре раза больше, чем весит файл, и телефон закрывает страницу */
  const big = RATE * len / 8 > 1.2e8, bits = [];
  made = new M.Output(big ? { format: new M.Mp4OutputFormat({ fastStart: 'reserve' }), target: new M.StreamTarget(new WritableStream({ write: x => { bits.push([x.position, new Blob([x.data])]); } }), { chunked: true, chunkSize: 2 ** 23 }) } : { format: new M.Mp4OutputFormat({ fastStart: 'in-memory' }), target: new M.BufferTarget() });
  const vs = new M.CanvasSource(c0, { codec: by, bitrate: RATE, keyFrameInterval: 2, ...grade(by) }), as = new M.AudioBufferSource({ codec: snd, bitrate: 192e3 });
  made.addVideoTrack(vs, { frameRate: F, ...(big ? { maximumPacketCount: N + 9 } : {}) }); made.addAudioTrack(as, big ? { maximumPacketCount: Math.ceil(len * 51) + 99 } : {}); await made.start(); let bg = null; const across = (n, after) => after ? lj === n ? last : null : nj === n ? nx : null; across.frozen = new Map();
  for (let i = 0; i < N; i++) {
    if (me.off) throw new Error('отменено');
    if (frames) { const w = (await frames.next()).value; if (w) bg = tint(w); }
    const at = i / F, j = seg(at), tr = still && joinAt(at); if (tr && at < K[tr.j].at - 1e-6 && nj !== tr.j) { const w = await still.getSample(K[tr.j].a + .001); nx = w && tint(lay(leaf(OW, OH), w)); nj = tr.j; }
    const got = await cook(at, bg, OW, across); frame(c, at, bg, got); free1(got); await vs.add(at, 1 / F);
    if (still && bg && i + 1 === (Math.round(K[j].at * FPS) + K[j].n) * X && joined(j + 1)) { last.getContext('2d').drawImage(bg, 0, 0); lj = j + 1; }
    if (i % F === 0) { const a = i / F * 48000, n = Math.min(48000, mix.length - a); if (n > 0) { const p = new AudioBuffer({ length: n, sampleRate: 48000, numberOfChannels: 2 }); for (let k = 0; k < 2; k++) p.copyToChannel(mix.getChannelData(k).subarray(a, a + n), k); await as.add(p); } }
    if (i % 6 === 0) { on(i / N); await new Promise(y => setTimeout(y)); }
  }
  await made.finalize(); ext = 'mp4'; return [new Blob(big ? layers(bits) : [made.target.buffer], { type: 'video/mp4' }), 'быстрый способ, ' + own, 0, by];
  } catch (e) { try { frames && await frames.return(); } catch (x) {} try { made && await made.cancel(); } catch (x) {} throw e; }
}
async function slow(on, me) {
  if (!self.MediaRecorder || !HTMLCanvasElement.prototype.captureStream) throw new Error('браузер не умеет записывать видео');
  const c0 = document.createElement('canvas'); c0.width = W; c0.height = H; const c = c0.getContext('2d', { alpha: false }), a = ac(), dest = a.createMediaStreamDestination(), st = c0.captureStream(FPS); st.addTrack(dest.stream.getAudioTracks()[0]);
  const type = ['video/mp4;codecs=avc1.64002a,mp4a.40.2', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm'].find(x => MediaRecorder.isTypeSupported(x)); if (!type) throw new Error('нет подходящего формата');
  const was = t, shot = () => V ? grab() : null; t = 0; if (V) { hold(W, H); await new Promise(y => { V.el[0].addEventListener('seeked', y, { once: true }); setTimeout(y, 1500); V.el[0].currentTime = src(0) + .001; }); }
  const r = new MediaRecorder(st, { mimeType: type, videoBitsPerSecond: 1e7, audioBitsPerSecond: 192e3 }), parts = [], end = new Promise((y, n) => { r.onstop = y; r.onerror = e => n(e.error || new Error('запись прервалась')); }); r.ondataavailable = e => parts.push(e.data);
  const seen = new Set(), gone = () => V ? V.el.reduce((s, e) => s + (e.getVideoPlaybackQuality ? e.getVideoPlaybackQuality().droppedVideoFrames : 0), 0) : 0, was0 = gone();
  await crew(); { const b = shot(), got = await cook(0, b, W, mate); frame(c, 0, b, got); free1(got); } r.start(1000); go(dest); const next = f => { let once = 0; const go = () => once++ || f(); requestAnimationFrame(go); setTimeout(go, 45); };
  await new Promise(y => { const f = async () => { t = clock(); if (me.off || t >= len - .02) return y(); if (V) follow(); const at = t, b = shot(), got = await cook(at, b, W, mate); frame(c, at, b, got); free1(got); seen.add(Math.floor(at * FPS)); on(t / len); next(f); }; next(f); });
  const miss = gone() - was0; halt(); r.stop(); await end; t = was; if (V) { hold(cv.width, cv.height); seek(t); } if (me.off) throw new Error('отменено');
  ext = /mp4/.test(type) ? 'mp4' : 'webm'; const file = new Blob(parts, { type: type.split(';')[0] }), N = Math.round(len * FPS);
  let n = N; try { const M = await lib(); n = (await (await new M.Input({ source: new M.BlobSource(file), formats: M.ALL_FORMATS }).getPrimaryVideoTrack()).computePacketStats()).packetCount; } catch (e) {} /* сколько кадров на самом деле попало в файл */
  return [file, 'запасной способ, запись в реальном времени', Math.max(N - seen.size, miss, N - n)];
}
/* ---------- итог на экране: его хватает одного снимка ---------- */
const mb = v => (v >= 1e8 ? Math.round(v / 1e6) : f1(v / 1e6)) + ' МБ', part = (w, h, sec, bytes) => `${w}\u00a0×\u00a0${h}, ${f1(sec)}\u00a0с, ${mb(bytes).replace(' ', '\u00a0')}`;
const who = () => { const u = navigator.userAgent, d = (u.match(/iPhone|iPad|Android|Windows|Macintosh|Linux/) || ['неизвестно'])[0], b = u.match(/(CriOS|FxiOS|EdgiOS|YaBrowser|Firefox|Chrome|Version)\/(\d+(?:\.\d+)?)/); return d + (b ? ', ' + ({ CriOS: 'Chrome', EdgiOS: 'Edge', FxiOS: 'Firefox', Version: 'Safari' }[b[1]] || b[1]) + ' ' + b[2] : ''); };
const from = () => V ? part(V.w, V.h, V.dur, V.file.size) + (/\.(\w{2,4})$/.test(V.file.name) ? ', ' + RegExp.$1.toUpperCase() : '') + (V.hdr ? ', HDR' : '') : 'пример';
function report(head, note, rows, ok) {
  $('sv').classList.toggle('ok', !!ok); $('sh').textContent = head; $('ss').textContent = note; $('sb').parentNode.hidden = true; const d = $('rp'); d.textContent = ''; d.hidden = false;
  rows.forEach(([k, v]) => { if (!v) return; const a = document.createElement('dt'), b = document.createElement('dd'); a.textContent = k; b.textContent = v; d.append(a, b); });
}
/* если браузер закрыл страницу посреди сборки, при следующем открытии скажем об этом */
const memo = o => { try { o ? localStorage.setItem('build', JSON.stringify(o)) : localStorage.removeItem('build'); } catch (e) {} };
const kind = (w, x) => (w > W ? '2К' : '1080') + (x > 1 ? ', 60 кадров' : '');
/* 2К предлагаем, когда исходник крупнее 1080, 60 кадров – когда он снят чаще 30: из ничего чёткость и плавность не взять */
$('save').onclick = () => {
  if (R.id && !V) { $('oe').textContent = 'Сначала выберите видео'; return $('op').showModal(); } const big = V && V.w >= 1400 && V.h >= 2500, quick = V && V.fps > 45; if (!big && !quick) return build();
  $('zi').textContent = `Ваше видео: ${V.w} × ${V.h}${quick ? `, ${Math.round(V.fps)} кадров в секунду` : ''}`; $('z2').hidden = !big; $('zl').hidden = !quick; try { $('zf').checked = localStorage.getItem('fps') === '60'; } catch (e) {} $('sz').showModal();
};
const pick2 = OW => { const X = !$('zl').hidden && $('zf').checked ? 2 : 1; if (!$('zl').hidden) try { localStorage.setItem('fps', X * FPS); } catch (e) {} $('sz').close(); build(OW, X); };
$('z2').onclick = () => pick2(1440); $('z1').onclick = () => pick2(W); $('zx').onclick = () => $('sz').close();
async function build(OW = W, X = 1) {
  if (playing) stop(); ac(); if (V) V.el.forEach(e => e.play().then(() => e.pause()).catch(() => {}));
  if ($('sv').open) return; const me = job = { off: false }; blob = null; sel = zone = joint = null; changed();
  const src = from(); let mark = -1; const ui = p => { const n = Math.round(p * 100); $('sb').style.width = n + '%'; $('ss').textContent = `${n} %. Не закрывайте страницу`; if (n - mark >= 5) { mark = n; memo({ src, p: n, how: kind(OW, X) }); } };
  $('sv').classList.remove('ok'); $('sh').textContent = 'Собираю на этом устройстве'; $('sb').parentNode.hidden = false; $('sp').hidden = $('sg').hidden = $('rp').hidden = true; if ($('sp').src) URL.revokeObjectURL($('sp').src); $('sp').removeAttribute('src'); $('sx').textContent = 'Отменить'; ui(0); $('sv').showModal(); /* окно сразу, обложку потом: за это время нельзя успеть нажать «Сохранить» второй раз */
  const c1 = document.createElement('canvas'); c1.width = 432; c1.height = 768; const p1 = c1.getContext('2d'); p1.setTransform(.4, 0, 0, .4, 0, 0); { const b = V ? grab() : null, got = await cook(t, b, 432, mate).catch(() => ({})); frame(p1, t, b, got); free1(got); } $('sp').poster = c1.toDataURL('image/jpeg', .8);
  let wake = null; try { wake = await navigator.wakeLock.request('screen'); } catch (e) {}
  await Promise.race([Promise.all([heard, tune(R.items.flatMap(uses)), HOST.more(R.items.map(i => i.ref)).catch(() => 0)]), new Promise(y => setTimeout(y, 4000))]);
  CUT = [0, 0]; Object.assign(INKED, { n: 0, ms: 0 }); const s = performance.now(), cuts = R.id ? `${R.name}, склеек ${K.length - 1}` : ''; let why = '';
  try {
    let r; const all = [[OW, X], [OW, 1], [W, 1]].filter(([w, x], i, L) => i === L.findIndex(q => q[0] === w && q[1] === x));
    for (let i = 0; i < all.length && !r; i++) { if (i) { mark = -1; $('sh').textContent = `${kind(...all[i - 1])}: не вышло. Собираю ${kind(...all[i])}`; } try { [OW, X] = all[i]; r = await fast(ui, me, OW, X); } catch (e) { if (me.off) throw e; why += (why ? '; ' : '') + (all.length > 1 ? kind(...all[i]) + ': ' : '') + (e.message || e); } }
    if (!r) { $('sh').textContent = 'Собираю запасным способом'; r = await slow(ui, me); }
    blob = r[0]; titled = named(); const sec = (performance.now() - s) / 1000;
    const all1 = Math.round(len * FPS), jerky = r[2] > all1 * .02, odd1 = r[3] && !/avc|hevc/.test(r[3]);
    report('Ролик готов', jerky ? `Браузер не успевал, пропало ${r[2]} из ${all1} кадров: движение может дёргаться. ${IOS ? 'Ровно соберёт айфон с iOS 16.4 или новее' : 'Ровно соберёт Chrome или Edge'}` : odd1 ? `Этот браузер умеет только формат ${CODECS[r[3]]}, Instagram может его не взять. Обычный MP4 соберут Safari, Chrome и Edge` : IOS ? 'Нажмите кнопку и выберите «Сохранить видео»' : 'Осталось сохранить', [['Готовый', part(OW, OW * H / W, len, blob.size) + (X > 1 ? ', 60\u00a0кадров в\u00a0секунду' : '')], ['Исходник', src], ['Шаблон', cuts], ['Собрал за', `${f1(sec)}\u00a0с, ${r[1]}`], ['Человек вырезан', CUT[0] ? `${many(CUT[0], 'кадр', 'кадра', 'кадров')}, по ${Math.round(CUT[1] / CUT[0])}\u00a0мс` : MAN < 0 ? 'нет, модель не загрузилась' : ''], ['Шум', V && V.pcm && V.pcm.ok ? 'убран' : ''], ['Ровные цвета', !V ? '' : R.tone ? 'выключены' : `${INKED.by}, по ${f1(INKED.ms / Math.max(1, INKED.n))}\u00a0мс на кадр`], ['Причина', why], ['Устройство', who()]], true);
    $('sp').src = URL.createObjectURL(blob); $('sp').hidden = $('sg').hidden = false; $('sx').textContent = 'Вернуться к правке';
  } catch (e) { if (!me.off) { report('Ролик не собрался', 'Сделайте снимок этого экрана. Правки можно скопировать строкой внизу страницы', [['Ошибка', e.message || String(e)], ['До неё', why], ['Исходник', src], ['Шаблон', cuts], ['Устройство', who()]]); $('sx').textContent = 'Закрыть'; } }
  memo(null); try { wake && wake.release(); } catch (e) {}
}

/* у каждой сборки своё имя. Одинаковые браузер сохраняет как «rolik (1)», рядом лежит старый «rolik», и открывают его.
   На айфоне имя латиницей: в «Фото» его не видно, а меню «Поделиться» так надёжнее */
function named() {
  const d = new Date(), two = n => String(n).padStart(2, '0'), day = `${two(d.getDate())}.${two(d.getMonth() + 1)}`, time = [d.getHours(), d.getMinutes(), d.getSeconds()].map(two).join('-'), n = String(R.id && R.name || '').replace(/[^\p{L}\p{N} ,!()+-]+/gu, ' ').replace(/ +/g, ' ').trim().slice(0, 40).trim();
  return IOS ? `rolik-${day.replace('.', '-')}-${time}` : `${n || 'Ролик'} ${day} ${time}`;
}
/* ---------- сохранение: на айфоне меню «Поделиться», на остальных обычное скачивание ---------- */
function down(f) { const a = document.createElement('a'); a.href = URL.createObjectURL(f); a.download = f.name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 6e4); }
$('sg').onclick = async () => {
  const f = new File([blob], titled + '.' + ext, { type: blob.type }), say = x => $('ss').textContent = x; let menu = false; try { menu = IOS && navigator.canShare({ files: [f] }); } catch (e) {}
  if (menu) try { await navigator.share({ files: [f] }); return say('Готово. Если выбрали «Сохранить видео», ролик уже в «Фото»'); }
    catch (e) { if (e.name === 'AbortError') return say('Меню закрыто. Если ролика нет в «Фото», нажмите ещё раз'); down(f); return say(`Меню не открылось (${e.name}). Скачиваю файлом: он будет в «Файлах», папка «Загрузки»`); }
  down(f); say(IOS ? 'Скачиваю файлом: он будет в «Файлах», папка «Загрузки». Не вышло – откройте страницу в Safari' : `Скачиваю в «Загрузки», имя файла: ${f.name}`);
};
$('sx').onclick = () => { job.off = true; $('sv').close(); }; $('sv').addEventListener('close', () => { if ($('sv').open) return; job.off = true; $('sp').pause(); }); /* событие приходит с опозданием, окно уже может быть открыто под новую сборку */

/* ---------- правки строкой: по ней их повторит чат. Сначала понятно человеку, последней строкой точные числа по номерам ---------- */
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b), short = x => typeof x === 'number' ? Math.round(x * 1e4) / 1e4 : Array.isArray(x) ? x.map(short) : x && typeof x === 'object' ? Object.fromEntries(Object.entries(x).filter(([k]) => !['A', 'B', 'j'].includes(k)).map(([k, v]) => [k, short(v)])) : x;
function patch() {
  const o = short(JSON.parse(orig)), P = { id: R.id, rev: R.rev, set: {}, del: [], add: [] }; if (!same(o.sub, short(R.sub))) P.set.sub = short(R.sub);
  o.items.forEach(a => { const b = R.items.find(i => i.id === a.id); if (!b) return P.del.push(a.id); const n = short(b), d = {}; for (const k of new Set([...Object.keys(a), ...Object.keys(n)])) if (!same(a[k], n[k])) d[k] = n[k] ?? null; if (Object.keys(d).length) P.set[a.id] = d; });
  P.add = R.items.filter(i => !o.items.some(a => a.id === i.id)).map(short); if (!same(o.keep, short(R.keep))) P.keep = short(R.keep); if ((o.tone || '') !== (R.tone || '')) P.tone = R.tone || 'rovnye'; return P;
}
function line() {
  const o = JSON.parse(orig), L = [], pc = v => Math.round(v * 100) + ' %', nm = about, iv = a => a.map(([x, y]) => `${f1(x)}–${f1(y)}`).join(', ');
  if ((o.tone || '') !== (R.tone || '')) L.push(R.tone ? 'убрать фильтр «Ровные цвета»' : 'вернуть фильтр «Ровные цвета»');
  const cut = minus(o.keep, R.keep), ret = minus(R.keep, o.keep); if (cut.length) L.push(`вырезать из исходника: ${iv(cut)} с`); if (ret.length) L.push(`вернуть из исходника: ${iv(ret)} с`);
  o.items.forEach(a => { const b = R.items.find(i => i.id === a.id); if (!b) return L.push('убрать: ' + nm(a)); const d = []; if (a.text !== b.text) d.push(`текст «${b.text.replace(/\n/g, ' ')}»`); if ((a.txt || []).join() !== (b.txt || []).join()) d.push(`текст «${b.txt.join(' / ')}»`); if ((a.hot || []).join() !== (b.hot || []).join()) d.push('на плашке ' + ((b.hot || []).join(', ') || 'ничего'));
    if (a.x !== b.x || a.y !== b.y) d.push(`место ${pc(b.x)} по ширине, ${pc(b.y)} по высоте`); if (a.w !== b.w) d.push('ширина ' + pc(b.w)); if (a.s !== b.s) d.push('размер ' + pc(b.s)); if (a.ref !== b.ref) d.push(`заменить на «${KIT(b).name || b.ref}»`); if (a.dur !== b.dur) d.push(`длина ${f1(b.dur)} с`); if (!same(a.col, b.col)) d.push('цвет ' + Object.values(b.col).join(', ')); if (!same(a.img, b.img)) d.push('другая картинка, пришлю файлом'); if (a.a !== b.a || a.b !== b.b) d.push(`время исходника ${f1(b.a)}–${f1(b.b)} с`); if (a.src !== b.src) d.push('другая картинка, пришлю файлом'); if (!a.snd !== !b.snd) d.push(b.snd ? 'со звуком' : 'без звука'); if (!a.behind !== !b.behind) d.push(b.behind ? 'поставить за человека' : 'поставить перед человеком'); if (d.length) L.push(nm(a) + ': ' + d.join(', ')); });
  if (JSON.stringify(o.sub) !== JSON.stringify(R.sub)) L.push(`все титры: место ${pc(R.sub.x)} по ширине, ${pc(R.sub.y)} по высоте, размер ${pc(R.sub.s)}`);
  R.items.filter(i => !o.items.some(a => a.id === i.id)).forEach(i => L.push(i.k === 'join' ? 'добавить ' + nm(i) : `добавить ${nm(i)}: ${f1(i.a)}–${f1(i.b)} с исходника` + (i.x === undefined ? '' : `, место ${pc(i.x)} и ${pc(i.y)}`)));
  const fail = faults();
  return L.length || fail.length ? `Правки к ролику${R.name ? ` «${R.name}»` : ''}:\n` + [...L, ...fail].map((x, i) => `${i + 1}. ${x}`).join('\n') + (L.length ? '\n' + JSON.stringify(patch()) : '') : 'Правок нет';
}
$('line').onclick = async () => { const s = line(); try { await navigator.clipboard.writeText(s); $('line').textContent = 'Скопировано'; } catch (e) { const a = document.createElement('textarea'); a.value = s; a.rows = 6; $('line').after(a); a.select(); } setTimeout(() => $('line').textContent = 'Скопировать правки строкой', 2200); };

Box.fail = () => view();

/* ---------- запуск ---------- */
const dec = new OfflineAudioContext(1, 1, 48000);
const heard = Promise.all([tune([SNAP, 'поп'], true), ...['snap', 'pop'].map(n => fetch(`snd/${n}.wav`).then(r => r.arrayBuffer()).then(sound).then(s => { SND[n] = s; }).catch(() => {}))]);
const DEMO = new Set(['bg', 'water', 'window', 'plant', 'cup']), started = (async () => {
  const wide = () => { U = W / (cv.clientWidth || 270); }; wide();
  $('pl').innerHTML = PLAY; const get = async u => { const r = await fetch(u); if (!r.ok) throw new Error(u); return r; };
  await Promise.allSettled([...DEMO].map(async n => { const [c, u] = await photo(new Blob([await (await get(`img/${n}.svg`)).text()], { type: 'image/svg+xml' }), 1920); IMG[n] = c; URLS[n] = u; })); /* картинки примера не дошли – страница всё равно работает */
  cutlist(); orig = snap(); changed(); seek(t);
  /* кадр виден сразу, а сохранять можно, когда загрузился шрифт титров */
  try { await Promise.race([document.fonts.load('600 88px Onest', 'абвАБ1'), new Promise(y => setTimeout(y, 4000))]); } catch (e) {}
  paint(); $('save').disabled = false; document.fonts.addEventListener && document.fonts.addEventListener('loadingdone', () => { fontsAt++; paint(); }); addEventListener('resize', () => { wide(); seek(t); });
  let old = null; try { old = JSON.parse(localStorage.getItem('build')); } catch (e) {} memo(null);
  if (old) { report('Прошлая сборка прервалась', `Страница закрылась на ${+old.p || 0} %. ${old.how && old.how !== '1080' ? 'Скорее всего, телефону не хватило памяти. Возьмите 1080 × 1920 без 60 кадров' : 'Сделайте снимок этого экрана и попробуйте ещё раз'}`, [['Исходник', String(old.src || '')], ['Собирали', String(old.how || '')], ['Устройство', who()]]); $('sx').textContent = 'Закрыть'; $('sv').showModal(); }
  /* если страница два раза подряд упала, пока вспоминала ролик, третий раз сама не вспоминает */
  let fell = 0; const lost = 'Прошлый ролик не открылся сам. Нажмите «Открыть» и выберите файл от чата, правки вернутся'; try { fell = +localStorage.getItem('opening') || 0; localStorage.setItem('opening', fell + 1); } catch (e) {}
  try { if (/^#[tf]=/.test(location.hash)) await fromLink(); else if (fell < 2) await fromMemory(); else { note = lost; view(); } } catch (e) { $('hint').textContent = location.hash ? 'Ссылка с шаблоном повреждена, откройте файл: «Открыть»' : lost; }
  try { localStorage.removeItem('opening'); } catch (e) {}
  lib().catch(() => {});
})().catch(e => console.error(e));
}
