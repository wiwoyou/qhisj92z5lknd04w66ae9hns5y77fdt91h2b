/* Находит на кадре человека и вырезает его, чтобы слова и картинки вставали за головой.
   Модель MediaPipe Selfie Segmentation, Copyright The MediaPipe Authors, лицензия Apache-2.0, https://www.apache.org/licenses/LICENSE-2.0
   Считает сам телефон, кадры никуда не уходят */
self.Man = (() => {
  /* один и тот же файл на двух адресах */
  const N = 256, SRC = ['https://cdn.jsdelivr.net/npm/@mediapipe/selfie_segmentation@0.1.1675465747/selfie_segmentation.tflite', 'https://storage.googleapis.com/mediapipe-models/image_segmenter/selfie_segmenter/float16/1/selfie_segmenter.tflite'];
  /* ядра на WebAssembly SIMD, без общей памяти: с ней на айфоне бывают сбои */
  const KERN = 'AGFzbQEAAAABJwRgB39/f39/f38AYAx/f39/f39/f39/f38AYAN/f38AYAR/f39/AAIIAQFlAW0CAAEDBgUAAQICAwcVBQFwAAABZAABAXIAAgFoAAMBYQAECrEFBagCAgl/CHsgBUECdCEOIAZBAnQhDwNAIAIhByADIQggASEJIAYhCgNAIAj9AAIAIhAhEiAI/QACECIRIRMgACELIAAgDmohDCAFIQ0DQCAL/QkCACEUIAz9CQIAIRUgB/0AAgAhFiAH/QACECEXIBAgFCAW/eYB/eQBIRAgESAUIBf95gH95AEhESASIBUgFv3mAf3kASESIBMgFSAX/eYB/eQBIRMgB0EgaiEHIAtBBGohCyAMQQRqIQwgDUEBayINDQALIAkgEP0LAgAgCSAR/QsCECAJIA9qIBL9CwIAIAkgD2ogE/0LAhAgCUEgaiEJIAhBIGohCCAKQQhrIgoNAAsgACAOaiEAIAAgDmohACABIA9qIQEgASAPaiEBIARBAmsiBA0ACwu+AQIIfwF7A0AgACEMIAghDQNAQQAhDgNAIAMgDmr9AAIAIRQgDCAOaiEPIAIgDmohECAFIREDQCAPIRIgBiETA0AgFCAS/QACACAQ/QACAP3mAf3kASEUIBIgBGohEiAQIARqIRAgE0EBayITDQALIA8gB2ohDyARQQFrIhENAAsgASAU/QsCACABQRBqIQEgDkEQaiIOIARJDQALIAwgCmohDCANQQFrIg0NAAsgACALaiEAIAlBAWsiCQ0ACwsyAANAIAEgAP0AAgBDAAAAAP0T/ekB/QsCACAAQRBqIQAgAUEQaiEBIAJBBGsiAg0ACwtZAQF7A0AgASAA/QACACIDIANDAABAQP0T/eQBQwAAAAD9E/3pAUMAAMBA/RP96AH95gFDq6oqPv0T/eYB/QsCACAAQRBqIQAgAUEQaiEBIAJBBGsiAg0ACws4AANAIAIgAP0AAgAgAf0AAgD95AH9CwIAIABBEGohACABQRBqIQEgAkEQaiECIANBBGsiAw0ACws=';
  let net = null, wait = null, fast = true;

  /* файл модели (TFLite) – таблицы со ссылками, читаем только нужное */
  function read(buf) {
    const b = new Uint8Array(buf), d = new DataView(buf), i32 = p => d.getInt32(p, true), F = (t, n) => { const v = t - i32(t); return 4 + 2 * n < d.getUint16(v, true) && d.getUint16(v + 4 + 2 * n, true) ? t + d.getUint16(v + 4 + 2 * n, true) : 0; }, ref = p => p + i32(p), vec = p => { const q = ref(p); return [q + 4, i32(q)]; };
    const each = (t, n, f) => { const p = F(t, n); if (!p) return []; const [a, l] = vec(p); return Array.from({ length: l }, (_, i) => f(a + 4 * i)); }, i8 = (t, n) => t && F(t, n) ? d.getInt8(F(t, n)) : 0, n32 = (t, n) => t && F(t, n) ? i32(F(t, n)) : 0;
    const M = ref(0), codes = each(M, 1, ref).map(c => Math.max(i8(c, 0), n32(c, 3))), G = each(M, 2, ref)[0], B = each(M, 4, ref).map(q => { const p = F(q, 0); return p ? vec(p) : null; });
    const half = h => { const s = h >> 15 ? -1 : 1, e = h >> 10 & 31, f = h & 1023; return s * (e ? e === 31 ? 65504 : 2 ** (e - 15) * (1 + f / 1024) : 2 ** -14 * f / 1024); };
    const T = each(G, 0, ref).map(t => { const q = B[n32(t, 2)], type = i8(t, 1); let v = null; if (q && q[1]) { if (type === 1) { v = new Float32Array(q[1] / 2); for (let i = 0; i < v.length; i++) v[i] = half(d.getUint16(q[0] + 2 * i, true)); } else if (type === 0) v = new Float32Array(b.slice(q[0], q[0] + q[1]).buffer); } return { s: each(t, 0, i32), v }; });
    const ops = []; for (const o of each(G, 3, ref)) { const op = codes[n32(o, 0)], I = each(o, 1, i32), O = each(o, 2, i32)[0], q = F(o, 4) ? ref(F(o, 4)) : 0; if (op === 6) { T[O].v = T[I[0]].v; continue; } ops.push({ op, I, O, pad: i8(q, 0), sx: n32(q, 1), sy: n32(q, 2) }); }
    return { T, ops, in: each(G, 1, i32)[0], out: each(G, 2, i32)[0] };
  }

  /* раскладываем модель по памяти и собираем список шагов */
  async function build(buf) {
    const { T, ops, in: IN, out: OUT } = read(buf), size = i => T[i].s.reduce((a, b) => a * b, 1), last = new Map(); ops.forEach((o, n) => o.I.forEach(i => last.set(i, n))); last.set(OUT, 1e9);
    let top = 64, free = []; const at = new Map(), up8 = n => (n + 15 >> 4) << 4, take = n => { n = up8(n); let j = -1; free.forEach((f, i) => { if (f[1] >= n && (j < 0 || f[1] < free[j][1])) j = i; }); if (j >= 0) { const f = free[j], a = f[0]; if (f[1] - n > 64) free[j] = [f[0] + n, f[1] - n]; else free.splice(j, 1); return a; } const a = top; top += n; return a; };
    const later = [], hold = v => { const a = top; top += up8(v.length); later.push([a, v]); return a; }, steps = [], tmp = [];
    /* веса и рабочие куски не переиспользуем, а промежуточные слои – как только они больше не нужны */
    const plan = ops.map((o, n) => ({ ...o, n })), W8 = (v, K, co) => { const c8 = co + 7 & -8, r = new Float32Array(c8 * K); for (let o = 0; o < co; o++) for (let k = 0; k < K; k++) r[(o >> 3) * K * 8 + k * 8 + (o & 7)] = v[o * K + k]; return r; }, B8 = (v, co) => { const r = new Float32Array(co + 7 & -8); r.set(v.subarray(0, co)); return r; };
    at.set(IN, take(size(IN))); let k = null;
    for (const o of plan) {
      const [a, w, b] = o.I, [, h, wd, c] = T[a].s, S = T[o.O].s, [, H2, W2, C2] = S, n = H2 * W2, sz = size(o.O);
      if (o.op === 32) { at.set(o.O, take(sz * 2)); } else at.set(o.O, take(o.op === 3 ? n * (C2 + 7 & -8) : sz));
      const A = at.get(a), Q = at.get(o.O);
      if (o.op === 3) {
        const [co, kh, kw, ci] = T[w].s, K = kh * kw * ci, ww = hold(W8(T[w].v, K, co)), bb = hold(B8(T[b].v, co));
        if (kh === 1 && kw === 1) steps.push(() => k.p(A, Q, ww, bb, n, K, co));
        else { const py = Math.max((H2 - 1) * o.sy + kh - h, 0) >> 1, px = Math.max((W2 - 1) * o.sx + kw - wd, 0) >> 1, col = hold(new Float32Array(n * K)); steps.push(m => { let j = col; for (let y = 0; y < H2; y++) for (let x = 0; x < W2; x++) for (let r = 0; r < kh; r++) { const yy = y * o.sy - py + r; for (let q = 0; q < kw; q++) { const xx = x * o.sx - px + q, ok = yy >= 0 && yy < h && xx >= 0 && xx < wd, e = A + (yy * wd + xx) * ci; for (let z = 0; z < ci; z++) m[j++] = ok ? m[e + z] : 0; } } k.p(col, Q, ww, bb, n, K, co); }); }
      } else if (o.op === 4) {
        const [, kh, kw] = T[w].s, py = Math.max((H2 - 1) * o.sy + kh - h, 0) >> 1, px = Math.max((W2 - 1) * o.sx + kw - wd, 0) >> 1, PW = wd + kw, PH = h + kh, box = hold(new Float32Array(PW * PH * c)), ww = hold(T[w].v), bb = hold(T[b].v);
        steps.push(m => { for (let y = 0; y < h; y++) m.copyWithin(box + ((y + py) * PW + px) * c, A + y * wd * c, A + (y + 1) * wd * c); k.d(box, Q, ww, bb, c, kh, kw, PW * c, W2, H2, o.sx * c, o.sy * PW * c); });
      } else if (o.op === 19) steps.push(() => k.r(A, Q, sz)); else if (o.op === 117) steps.push(() => k.h(A, Q, sz));
      else if (o.op === 0) { const Z = at.get(w); steps.push(() => k.a(A, Z, Q, sz)); }
      else if (o.op === 1) steps.push(m => { const s = new Float64Array(c), f = h * wd; for (let i = 0, j = A; i < f; i++) for (let z = 0; z < c; z++) s[z] += m[j++]; for (let z = 0; z < c; z++) m[Q + z] = s[z] / f; });
      else if (o.op === 14) steps.push(m => { for (let i = 0; i < sz; i++) m[Q + i] = 1 / (1 + Math.exp(-m[A + i])); });
      else if (o.op === 18) { const Z = at.get(w), big = size(a) >= size(w) ? A : Z, one = big === A ? Z : A; steps.push(m => { for (let i = 0, j = 0; i < n; i++) for (let z = 0; z < C2; z++, j++) m[Q + j] = m[big + j] * m[one + z]; }); }
      else if (o.op === 23) steps.push(m => { for (let y = 0; y < H2; y++) { const fy = Math.max(0, Math.min(h - 1, (y + .5) * h / H2 - .5)), y0 = fy | 0, y1 = Math.min(h - 1, y0 + 1), wy = fy - y0; for (let x = 0; x < W2; x++) { const fx = Math.max(0, Math.min(wd - 1, (x + .5) * wd / W2 - .5)), x0 = fx | 0, x1 = Math.min(wd - 1, x0 + 1), wx = fx - x0, p = A + (y0 * wd + x0) * c, q = A + (y0 * wd + x1) * c, r = A + (y1 * wd + x0) * c, t = A + (y1 * wd + x1) * c, e = Q + (y * W2 + x) * c, a0 = (1 - wx) * (1 - wy), a1 = wx * (1 - wy), a2 = (1 - wx) * wy, a3 = wx * wy; for (let z = 0; z < c; z++) m[e + z] = m[p + z] * a0 + m[q + z] * a1 + m[r + z] * a2 + m[t + z] * a3; } } });
      else if (o.op === 32) { /* последний слой: из каждой точки четыре */ const ww = hold(W8(T[w].v, c, 4)), bb = hold(new Float32Array(8).fill(T[b].v[0])), big = hold(new Float32Array(h * wd * 8)); steps.push(m => { k.p(A, big, ww, bb, h * wd, c, 4); for (let y = 0; y < h; y++) for (let x = 0; x < wd; x++) { const e = big + (y * wd + x) * 8, q = Q + y * 2 * W2 + x * 2; m[q] = m[e]; m[q + 1] = m[e + 1]; m[q + W2] = m[e + 2]; m[q + W2 + 1] = m[e + 3]; } }); }
      else throw new Error('незнакомый слой ' + o.op);
      for (const i of new Set(o.I)) if (at.has(i) && last.get(i) === o.n) free.push([at.get(i), up8(size(i))]);
    }
    let m;
    try { if (!fast) throw 0; const mem = new WebAssembly.Memory({ initial: Math.ceil(top * 4 / 65536) + 1 }), x = (await WebAssembly.instantiate(Uint8Array.from(atob(KERN), c => c.charCodeAt(0)), { e: { m: mem } })).instance.exports; m = new Float32Array(mem.buffer);
      k = { p: (a, q, w, b, n, K, co) => n & 1 || co & 7 && co !== 4 ? slow.p(a, q, w, b, n, K, co) : x.p(a * 4, q * 4, w * 4, b * 4, n, K, co + 7 & -8), d: (a, q, w, b, c, kh, kw, row, nx, ny, sx, sy) => x.d(a * 4, q * 4, w * 4, b * 4, c * 4, kh, kw, row * 4, nx, ny, sx * 4, sy * 4), r: (a, q, n) => n & 3 ? slow.r(a, q, n) : x.r(a * 4, q * 4, n), h: (a, q, n) => n & 3 ? slow.h(a, q, n) : x.h(a * 4, q * 4, n), a: (a, b, q, n) => n & 3 ? slow.a(a, b, q, n) : x.a(a * 4, b * 4, q * 4, n) }; }
    catch (e) { fast = false; m = new Float32Array(top + 64); }
    const slow = { p(a, q, w, b, n, K, co) { const c8 = co + 7 & -8, t = new Float64Array(8); for (let i = 0; i < n; i++) for (let o = 0; o < c8; o += 8) { for (let z = 0; z < 8; z++) t[z] = m[b + o + z]; let e = w + o * K; for (let j = 0; j < K; j++) { const v = m[a + i * K + j]; for (let z = 0; z < 8; z++) t[z] += v * m[e++]; } for (let z = 0; z < 8; z++) if (o + z < co || co === 4) m[q + i * (co === 4 ? 8 : co) + o + z] = t[z]; } },
      d(a, q, w, b, c, kh, kw, row, nx, ny, sx, sy) { for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) for (let z = 0; z < c; z++) { let s = m[b + z]; for (let r = 0; r < kh; r++) for (let j = 0; j < kw; j++) s += m[a + y * sy + x * sx + r * row + j * c + z] * m[w + (r * kw + j) * c + z]; m[q++] = s; } },
      r(a, q, n) { for (let i = 0; i < n; i++) m[q + i] = Math.max(0, m[a + i]); }, h(a, q, n) { for (let i = 0; i < n; i++) { const v = m[a + i]; m[q + i] = v * Math.min(6, Math.max(0, v + 3)) / 6; } }, a(a, b, q, n) { for (let i = 0; i < n; i++) m[q + i] = m[a + i] + m[b + i]; } };
    if (!fast) k = slow; for (const [a, v] of later) m.set(v, a);
    return { run(rgb) { m.set(rgb, at.get(IN)); for (const f of steps) f(m); return m.slice(at.get(OUT), at.get(OUT) + N * N); }, floats: top };
  }
  const mk = (w, h) => { if (self.OffscreenCanvas) return new OffscreenCanvas(w, h); const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
  /* модель, 250 КБ, берём один раз, когда она впервые понадобилась */
  const ready = () => wait ||= (async () => { let bad; for (const u of SRC) try { const r = await fetch(u); if (!r.ok) throw new Error('ответ ' + r.status); net = await build(await r.arrayBuffer()); return net; } catch (e) { bad = e; } throw bad; })().catch(e => { wait = null; throw e; });

  /* край маски уточняем по самому кадру: маска грубая, а волосы видно на снимке. Считаем на четверти кадра, применяем на половине */
  const gw = 270, gh = 480, G = gw * gh, ow = 540, oh = 960, SLOT = new Map(); let buf, L, rgb, line, X2, Y4, gc = null, ac = null, ad = null, pc = null, last = null;
  function blur(a, o, t, r) { const k = 1 / (2 * r + 1); for (let y = 0; y < gh; y++) { const e = y * gw; let s = a[e] * (r + 1); for (let x = 1; x <= r; x++) s += a[e + x]; for (let x = 0; x < gw; x++) { t[e + x] = s * k; s += a[e + (x + r + 1 < gw ? x + r + 1 : gw - 1)] - a[e + (x > r ? x - r : 0)]; } }
    const S = line; for (let x = 0; x < gw; x++) S[x] = t[x] * (r + 1); for (let y = 1; y <= r; y++) for (let x = 0; x < gw; x++) S[x] += t[y * gw + x]; for (let y = 0; y < gh; y++) { const p = Math.min(gh - 1, y + r + 1) * gw, q = Math.max(0, y - r) * gw, e = y * gw; for (let x = 0; x < gw; x++) { o[e + x] = S[x] * k; S[x] += t[p + x] - t[q + x]; } } }
  function alpha(fr, time, slot, shot) {
    if (!buf) { buf = Array.from({ length: 9 }, () => new Float32Array(G)); L = new Float32Array(ow * oh); rgb = new Float32Array(N * N * 3); line = new Float32Array(gw); X2 = Array.from({ length: N }, (_, x) => Math.min(ow - 2, Math.max(0, Math.round((x + .5) * ow / N - 1)))); Y4 = Array.from({ length: N }, (_, y) => Math.min(oh - 4, Math.max(0, Math.round((y + .5) * oh / N - 2)))); }
    gc ||= mk(ow, oh).getContext('2d', { alpha: false }); gc.imageSmoothingQuality = 'high'; gc.drawImage(fr, 0, 0, ow, oh); const d = gc.getImageData(0, 0, ow, oh).data, [I, p, mI, mp, Ip, II, a, b, t] = buf;
    for (let y = 0, j = 0; y < N; y++) for (let x = 0; x < N; x++) { let r = 0, g = 0, l = 0; for (let v = 0, e = (Y4[y] * ow + X2[x]) * 4; v < 4; v++, e += ow * 4) { r += d[e] + d[e + 4]; g += d[e + 1] + d[e + 5]; l += d[e + 2] + d[e + 6]; } rgb[j++] = r / 2040; rgb[j++] = g / 2040; rgb[j++] = l / 2040; }
    /* на соседних кадрах маску сглаживаем с прошлой, чтобы край не дрожал. Через склейку не сглаживаем: там другой кадр */
    const m = net.run(rgb), was = SLOT.get(slot), near = was && was.shot === shot ? Math.abs(time - was.time) : 9; if (near > 1e-4 && near < .09) for (let i = 0; i < m.length; i++) m[i] = .65 * m[i] + .35 * was.m[i]; if (SLOT.size > 6) SLOT.clear(); SLOT.set(slot, { m, time, shot }); last = m;
    for (let i = 0, j = 0; j < L.length; i += 4, j++) L[j] = (.299 * d[i] + .587 * d[i + 1] + .114 * d[i + 2]) / 255;
    for (let y = 0, j = 0; y < gh; y++) { const e = y * 2 * ow, fy = Math.max(0, Math.min(N - 1.001, (y + .5) / gh * N - .5)), y0 = fy | 0, wy = fy - y0; for (let x = 0; x < gw; x++, j++) { const q = e + x * 2; I[j] = (L[q] + L[q + 1] + L[q + ow] + L[q + ow + 1]) / 4; const fx = Math.max(0, Math.min(N - 1.001, (x + .5) / gw * N - .5)), x0 = fx | 0, wx = fx - x0, z = y0 * N + x0; p[j] = (m[z] * (1 - wx) + m[z + 1] * wx) * (1 - wy) + (m[z + N] * (1 - wx) + m[z + N + 1] * wx) * wy; } }
    for (let j = 0; j < G; j++) { a[j] = I[j] * p[j]; b[j] = I[j] * I[j]; } const r = 3; blur(I, mI, t, r); blur(p, mp, t, r); blur(a, Ip, t, r); blur(b, II, t, r);
    for (let j = 0; j < G; j++) { const k = (Ip[j] - mI[j] * mp[j]) / (II[j] - mI[j] * mI[j] + 1.5e-3); a[j] = k; b[j] = mp[j] - k * mI[j]; } blur(a, Ip, t, r); blur(b, II, t, r);
    ac ||= mk(ow, oh).getContext('2d'); ad ||= ac.createImageData(ow, oh); const A = new Uint32Array(ad.data.buffer);
    /* там, где человека точно нет или он точно есть, считать нечего: трудимся только у края */
    for (let y = 0; y < gh; y++) for (let x = 0; x < gw; x++) { const z = y * gw + x, k = Ip[z], v = II[z], q = (y * ow + x) * 2; if (k > -.004 && k < .004 && (v < .02 || v > .98)) { A[q] = A[q + 1] = A[q + ow] = A[q + ow + 1] = v < .5 ? 0 : 0xff000000; continue; }
      for (let n = 0; n < 4; n++) { const X = x * 2 + (n & 1), Y = y * 2 + (n >> 1), fx = Math.max(0, Math.min(gw - 1.001, (X - .5) / 2)), fy = Math.max(0, Math.min(gh - 1.001, (Y - .5) / 2)), x0 = fx | 0, y0 = fy | 0, wx = fx - x0, wy = fy - y0, e = y0 * gw + x0, k0 = (1 - wx) * (1 - wy), k1 = wx * (1 - wy), k2 = (1 - wx) * wy, k3 = wx * wy, u = (Ip[e] * k0 + Ip[e + 1] * k1 + Ip[e + gw] * k2 + Ip[e + gw + 1] * k3) * L[Y * ow + X] + II[e] * k0 + II[e + 1] * k1 + II[e + gw] * k2 + II[e + gw + 1] * k3, s = u <= .32 ? 0 : u >= .72 ? 1 : (u - .32) / .4; A[Y * ow + X] = (s * s * (3 - 2 * s) * 255 + .5 | 0) << 24; } }
    ac.putImageData(ad, 0, 0); return ac.canvas;
  }
  /* человек на прозрачном фоне, картинка px в ширину. time и shot – какой это момент и какой кусок ролика, slot – для чего вырезаем: у каждого дела своя память о прошлом кадре */
  function cut(fr, time, px, slot = '', shot = 0) { const py = fr && fr.width > fr.height ? Math.round(px * 9 / 16) : Math.round(px * 16 / 9), a = alpha(fr, time, slot, shot); if (!pc || pc.canvas.width !== px) pc = mk(px, py).getContext('2d'); pc.globalCompositeOperation = 'copy'; pc.imageSmoothingQuality = 'high'; pc.drawImage(a, 0, 0, px, py); pc.globalCompositeOperation = 'source-in'; pc.drawImage(fr, 0, 0, px, py); return pc.canvas.transferToImageBitmap ? pc.canvas.transferToImageBitmap() : pc.canvas; }
  /* какую часть прямоугольника закрывает человек на последнем кадре, края в долях кадра */
  function cover(x0, y0, x1, y1) { if (!last) return 0; const q = v => Math.max(0, Math.min(N, Math.round(v * N))); x0 = q(x0); x1 = q(x1); y0 = q(y0); y1 = q(y1); let s = 0, n = 0; for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) { s += last[y * N + x] > .5; n++; } return n ? s / n : 0; }
  return { ready, cut, cover, get on() { return !!net; }, get fast() { return fast; }, set fast(v) { fast = v; net = wait = null; }, get net() { return net; } };
})();
