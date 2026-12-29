/* Коробка для приёмов, которые чат придумал сам. Их код выполняется отдельно: без сети, без доступа к странице, к видео и к файлам.
   Туда уходят только кадр, слова, цвета и картинки приёма, обратно приходит нарисованный кадр. Сломался или завис – страница работает дальше без него. */
{
/* эта функция целиком уезжает внутрь коробки, снаружи она не выполняется */
const INSIDE = port => {
  const W = 1080, H = 1920, F = {}, IM = {}, FS = self.fonts || document.fonts, P = OffscreenCanvasRenderingContext2D.prototype, prop = (o, n) => Object.getOwnPropertyDescriptor(o, n);
  const size = OffscreenCanvas.prototype, setW = prop(size, 'width').set, setH = prop(size, 'height').set, native = { drawImage: P.drawImage, setTransform: P.setTransform, getTransform: P.getTransform, createPattern: P.createPattern };
  /* кадр может прийти любой величины, а код видит его ровно 1080 × 1920: k – во сколько раз настоящий больше */
  const named = (im, w, h) => { im._k = im.width / w; Object.defineProperty(im, 'width', { value: w, configurable: true }); Object.defineProperty(im, 'height', { value: h, configurable: true }); return im; };
  P.drawImage = function (im, ...a) { if (im && im._k) { if (a.length === 2) a.push(im.width, im.height); else if (a.length === 8) for (let i = 0; i < 4; i++) a[i] *= im._k; } return native.drawImage.call(this, im, ...a); };
  P.createPattern = function (im, r) { const p = native.createPattern.call(this, im, r); if (im && im._k) p.setTransform(new DOMMatrix([1 / im._k, 0, 0, 1 / im._k, 0, 0])); return p; };
  /* запоминаем, какие толщины шрифтов просит код: страница догрузит те, которых нет. Иначе браузер жирнит буквы сам, и они слипаются. Chrome в отдельном потоке помнит, чем рисовал эту толщину, и новый файл сам не замечает: после каждой догрузки добавляем к списку шрифтов новое пустое имя, тогда он выбирает заново */
  const fd = prop(P, 'font'), told = new Set(); let asks = [], who = '', tail = '', loads = 0; const plain = c => { const s = fd.get.call(c); return tail && s.endsWith(tail) ? s.slice(0, -tail.length) : s; };
  if (fd && fd.set) Object.defineProperty(P, 'font', { configurable: true, get() { return plain(this); }, set(v) { fd.set.call(this, v); const f = plain(this), m = f.match(/^(.*?)[\d.]+px\S*\s+(?:"([^"]+)"|([^,]+))/); if (tail) fd.set.call(this, f + tail); if (!m) return; const s = `${m[2] || m[3]}:${/bold/.test(m[1]) ? 700 : (m[1].match(/\d+/) || [400])[0]}${/italic|oblique/.test(m[1]) ? 'i' : ''}`; if (!told.has(who + s)) { told.add(who + s); asks.push(s); } } });
  /* и холст для кода всегда в тех же единицах, на каком бы размере мы ни собирали */
  let cv = null, c = null, k = 1, LW = 1, LH = 1, tb = null; /* tb – сюда записываем, где на холсте легли слова */
  function canvas(w, h, lw, lh) {
    if (!cv) {
      cv = new OffscreenCanvas(w, h); c = cv.getContext('2d'); const st = (...a) => native.setTransform.call(c, ...a);
      c.setTransform = (a = 1, b = 0, q = 0, d = 1, e = 0, f = 0) => { if (typeof a === 'object') ({ a, b, c: q, d, e, f } = a); st(a * k, b * k, q * k, d * k, e * k, f * k); }; c.resetTransform = () => st(k, 0, 0, k, 0, 0);
      /* тень на холсте не слушает масштаб, поэтому код сам умножает её на матрицу. Матрицу отдаём тоже без k, иначе k попадёт в тень дважды и она улетит за край */
      c.getTransform = () => new DOMMatrix([1 / k, 0, 0, 1 / k, 0, 0]).multiply(native.getTransform.call(c));
      for (const n of ['fillText', 'strokeText']) { const f = P[n]; c[n] = (s, x, y, ...a) => {
        f.call(c, s, x, y, ...a); if (!tb || c.globalAlpha < .06 || !String(s).trim()) return; const m = c.measureText(s), t = c.getTransform(), Q = []; for (const X of [x - m.actualBoundingBoxLeft, x + m.actualBoundingBoxRight]) for (const Y of [y - m.actualBoundingBoxAscent, y + m.actualBoundingBoxDescent]) Q.push([t.a * X + t.c * Y + t.e, t.b * X + t.d * Y + t.f]);
        /* сами слова за краем холста, а видна только их тень: место считаем по тени */
        const gone = [0, 1].some(i => Q.every(q => q[i] < 0) || Q.every(q => q[i] > (i ? LH : LW))), dx = gone ? c.shadowOffsetX : 0, dy = gone ? c.shadowOffsetY : 0; for (const q of Q) tb.push([q[0] + dx, q[1] + dy]); }; }
      for (const n of ['shadowBlur', 'shadowOffsetX', 'shadowOffsetY']) { const d = prop(P, n); Object.defineProperty(c, n, { get: () => d.get.call(c) / k, set: v => d.set.call(c, v * k) }); }
    }
    setW.call(cv, w); setH.call(cv, h); /* заодно сбрасывает всё, что код мог оставить включённым */
    Object.defineProperty(cv, 'width', { value: lw, configurable: true }); Object.defineProperty(cv, 'height', { value: lh, configurable: true }); k = w / lw; LW = lw; LH = lh; c.resetTransform();
  }
  /* случайность, которая не меняется от запуска к запуску: просмотр и готовый файл должны совпасть */
  const hash = x => { x = Math.imul(x ^ x >>> 15, 0x85EBCA6B); x = Math.imul(x ^ x >>> 13, 0xC2B2AE35); return ((x ^ x >>> 16) >>> 0) / 4294967296; };
  /* из чего собран кадр, который чат рисовал сам: код кадра складывает сюда список */
  let parts = null; self.PARTS = L => { parts = JSON.parse(JSON.stringify(L)); };
  let seed = 1, turn = 0, now = 0; const rnd = i => hash(Math.floor((+i || 0) * 1009) + 1 + Math.imul(seed, 40503)); Math.random = () => hash(Math.imul(seed, 7919) + Math.round(now * 30) * 1000 + ++turn); Date.now = () => now * 1000; try { performance.now = () => now * 1000; } catch (e) {}
  /* размытие уменьшением и плавным увеличением: ctx.filter на айфоне не работает */
  function blur(im, r) {
    const w = im.width, h = im.height, d = Math.max(1, r / 1.6); if (!(r >= .8)) return im;
    const step = (a, z) => { const o = new OffscreenCanvas(Math.max(2, Math.round(w / z)), Math.max(2, Math.round(h / z))), x = o.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(a, 0, 0, a.width, a.height, 0, 0, o.width, o.height); return named(o, w, h); };
    let a = im, z = 1; while (z * 2 < d) a = step(a, z *= 2); a = step(a, z = d); while (z > 2.5) a = step(a, z /= 2); return a;
  }
  const compile = s => { const f = new Function(String(s).replace(/^\s*```\w*\s*|\s*```\s*$/g, '').replace(/^\s*export\s+(default\s+)?/gm, '') + '\n;return typeof draw === "function" ? draw : null;')(); if (!f) throw new Error('в коде нет функции draw(c, q)'); return f; };
  port.onmessage = async ({ data: m }) => {
    try {
      if (m.do === 'load') {
        const bad = {}; for (const f of m.fonts || []) try { const x = new FontFace(f.name, f.buf, f.opt); await x.load(); FS.add(x); tail = `, f${++loads}`; } catch (e) {}
        for (const [n, b] of Object.entries(m.imgs || {})) IM[n] = b; for (const [r, s] of Object.entries(m.kit || {})) try { F[r] = compile(s); } catch (e) { bad[r] = e.message; } return port.postMessage({ n: m.n, bad });
      }
      const q = m.q, tr = []; who = m.ref + '|'; canvas(m.px, m.py, q.w, q.h); seed = [...m.ref].reduce((s, x) => Math.imul(s, 31) + x.charCodeAt(0) | 0, 7); turn = 0; now = q.t; q.rnd = rnd; q.blur = blur; q.img = (q.img || []).map(n => IM[n]).filter(Boolean);
      for (const n of ['prev', 'next', 'now', 'man']) if (m[n]) { q[n] = n === 'man' ? named(m[n], q.w, q.h) : named(m[n], q.full ? q.full[0] : W, q.full ? q.full[1] : H); tr.push(m[n]); }
      tb = m.words ? [] : null; F[m.ref](c, q); const b = tb, t4 = b && b.length ? [0, 1].flatMap(i => [Math.min(...b.map(x => x[i]))]).concat([0, 1].map(i => Math.max(...b.map(x => x[i])))) : null; tb = null; const rows = []; for (let i = 0; b && i < b.length && rows.length < 400; i += 4) { const p = b.slice(i, i + 4); rows.push([0, 1].map(n => Math.min(...p.map(x => x[n]))).concat([0, 1].map(n => Math.max(...p.map(x => x[n]))))); } const bmp = cv.transferToImageBitmap(); tr.forEach(b => b.close()); port.postMessage({ n: m.n, bmp, tb: t4, rows, asks, parts }, [bmp]); asks = []; parts = null;
    } catch (e) { port.postMessage({ n: m.n, err: String(e && e.message || e).slice(0, 200) }); }
  };
  port.postMessage({ ready: 1 });
};
/* страничка внутри коробки: из интернета ей ничего нельзя. Код живёт в отдельном потоке, чтобы бесконечный цикл не остановил экран */
const PAGE = `<!DOCTYPE html><meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline' 'unsafe-eval' blob:; worker-src blob:; child-src blob:"><script>
onmessage = e => {
  const p = e.ports[0], s = 'const start = ' + e.data + ';'; let done = 0; const here = () => { if (!done++) new Function('p', s + 'start(p)')(p); };
  try { const w = new Worker(URL.createObjectURL(new Blob([s + 'onmessage = e => start(e.ports[0]); postMessage(1);'], { type: 'text/javascript' }))); w.onmessage = () => { if (!done++) w.postMessage(0, [p]); }; w.onerror = here; setTimeout(here, 2500); } catch (x) { here(); }
};
parent.postMessage('box-open', '*');<\/script>`;

const NOT = /\b(fetch|XMLHttpRequest|WebSocket|importScripts|document|window|localStorage|indexedDB|getImageData|putImageData|setTimeout|setInterval|requestAnimationFrame)\b|\.filter\s*=/, bad = {};
let fr = null, port = null, id = 0, stock = null, up = null; const wait = new Map();
const ask = (m, tr, ms) => new Promise((y, n) => { const i = ++id, late = setTimeout(() => { wait.delete(i); n(new Error('завис')); }, ms); wait.set(i, r => { clearTimeout(late); r.err ? n(new Error(r.err)) : y(r); }); port.postMessage({ ...m, n: i }, tr); });
function shut() { if (fr) fr.remove(); fr = port = null; wait.forEach(f => f({ err: 'коробка закрыта' })); wait.clear(); }
async function open() {
  shut(); if (!self.OffscreenCanvas || !OffscreenCanvas.prototype.transferToImageBitmap) throw new Error('браузер старый, нужен айфон с iOS 16.4 или новее');
  fr = document.createElement('iframe'); fr.setAttribute('sandbox', 'allow-scripts'); fr.style.cssText = 'position:absolute;width:0;height:0;border:0;left:0;top:0'; fr.ariaHidden = 'true'; fr.tabIndex = -1; const me = fr;
  await new Promise((y, n) => {
    const late = setTimeout(() => n(new Error('коробка не открылась')), 6000), on = e => { if (e.source !== me.contentWindow || e.data !== 'box-open') return;
      const ch = new MessageChannel(); port = ch.port1; port.onmessage = ({ data: r }) => { if (r.ready) { clearTimeout(late); removeEventListener('message', on); return y(); } const f = wait.get(r.n); wait.delete(r.n); if (f) f(r); else if (r.bmp) r.bmp.close(); }; me.contentWindow.postMessage(`(${INSIDE})`, '*', [ch.port2]); };
    addEventListener('message', on); me.srcdoc = PAGE; document.body.append(me);
  });
  const kit = {}; for (const [r, s] of Object.entries(stock.kit)) if (!bad[r]) kit[r] = s; const imgs = {}; for (const [n, c] of Object.entries(stock.imgs)) imgs[n] = await createImageBitmap(c);
  const r = await ask({ do: 'load', kit, imgs, fonts: stock.fonts }, Object.values(imgs), 15000); Object.assign(bad, r.bad);
}
self.Box = {
  bad, slow: {}, asks: new Map(), inside: INSIDE, not: NOT, /* asks – какие толщины шрифтов попросил каждый приём. Начинка и список запретов нужны и программе, которая собирает ролик в чате */
  /* kit: { номер: код }, imgs: { имя: холст }, fonts: [{ name, buf, opt }], man: номера приёмов, которым нужен вырезанный человек.
     Пока человека нет, ошибка в таком приёме – не поломка: кадр идёт без приёма */
  async load(s) { for (const r in bad) delete bad[r]; stock = s; for (const [r, x] of Object.entries(s.kit)) { const m = String(x).replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, '').match(NOT); if (m) bad[r] = `в коде нельзя «${m[0].replace(/\s*=$/, '')}»`; } up = open(); try { await up; } catch (e) { for (const r in s.kit) bad[r] = bad[r] || e.message; shut(); } return bad; },
  async fonts(L) { if (!stock) return; stock.fonts = [...stock.fonts || [], ...L]; if (port) await ask({ do: 'load', fonts: L }, [], 8000).catch(() => {}); },
  async images(L) { if (!stock) return; Object.assign(stock.imgs, L); if (!port) return; const imgs = {}; for (const [n, c] of Object.entries(L)) imgs[n] = await createImageBitmap(c); await ask({ do: 'load', imgs }, Object.values(imgs), 8000).catch(() => {}); },
  /* px × py – настоящая величина картинки, q.w × q.h – единицы, в которых рисует код */
  async draw(ref, q, px, py, pics = {}, words = null) {
    if (bad[ref] || !stock || !(ref in stock.kit)) return null; try { await up; } catch (e) { return null; } if (bad[ref]) return null; const t = performance.now();
    try { const r = await ask({ ref, q, words: !!words, px: Math.max(1, Math.round(px)), py: Math.max(1, Math.round(py)), ...pics }, Object.values(pics), 4000); const d = performance.now() - t; this.slow[ref] = this.slow[ref] ? this.slow[ref] * .9 + d * .1 : d; if (words) { words.tb = r.tb; words.rows = r.rows; words.parts = r.parts; } if (r.asks && r.asks.length) this.asks.set(ref, [...this.asks.get(ref) || [], ...r.asks]); return r.bmp; }
    catch (e) { if (e.message === 'коробка закрыта' || !pics.man && e.message !== 'завис' && stock && (stock.man || []).includes(ref)) return null; bad[ref] = e.message; if (e.message === 'завис') { up = open(); up.catch(() => shut()); } if (self.Box.fail) self.Box.fail(ref); return null; }
  },
  close() { stock = null; shut(); }
};
}
