/**
 * Noise mask.
 *
 * The denoiser is too heavy for a phone, so it runs in the chat, on the compressed copy of the video that the chat has.
 * The chat does not send the cleaned sound: it sends a mask that says how much of every frequency to keep at every moment.
 * The page and the chat-side builder put the same mask on the original sound, so the voice keeps its original quality.
 *
 * Field in the project file: "hush": "m1.<base64>". Works in browsers and in Node 18+, no dependencies.
 *
 *   NoiseMask.encode(gains, sound)             → Promise<{ text, cleaned }>   chat side
 *   NoiseMask.decode(text)                     → Promise<Mask>
 *   NoiseMask.apply(channels, mask, options)   → Promise<Report>      changes the samples in place, 48 kHz only
 *   NoiseMask.resample(samples, rate, output)  → Promise<Float32Array> any sound to 48 kHz
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.NoiseMask = api;
})(typeof self === 'object' ? self : globalThis, function () {
  'use strict';

  const SAMPLE_RATE = 48000;
  const WINDOW = 1920; // 40 ms, the same window the denoiser uses
  const HOP = 384; // 8 ms, frames of the denoiser
  const PACE = 640; // the mask is put on every 13 ms: three windows overlap, a shorter step sounds the same and takes longer
  const BINS = WINDOW / 2 + 1; // 961 frequencies, 25 Hz apart
  const FRAMES_PER_STEP = 2; // one step of the mask covers two frames, 16 ms
  const STEP = HOP * FRAMES_PER_STEP;

  const GAIN_STEP_DB = 3;
  const GAIN_FLOOR_DB = -48; // anything quieter is silence
  const GAIN_CEILING_DB = 6;
  const GAIN_CODES = (GAIN_CEILING_DB - GAIN_FLOOR_DB) / GAIN_STEP_DB; // codes 0…18

  const LEVEL_BASE_DB = -100; // levels are stored in half decibels above this
  const MAX_SHIFT_STEPS = 94; // look for a shift of up to 1.5 s between the chat's copy and the original
  const MIN_MATCH = 0.8; // below this the mask was made from another recording

  const PREFIX = 'm1.';

  /** Up to 4 kHz every frequency has its own gain, above it 32 bands that get wider and wider. */
  const EDGES = (() => {
    const firstWide = 161;
    const edges = Array.from({ length: firstWide }, (_, bin) => bin);
    for (let i = 0; i <= 32; i++) {
      const edge = Math.round(firstWide * (BINS / firstWide) ** (i / 32));
      if (edge > edges[edges.length - 1]) edges.push(edge);
    }
    return edges;
  })();
  const BANDS = EDGES.length - 1;

  const HAMMING = Float64Array.from({ length: WINDOW }, (_, i) => 0.54 - 0.46 * Math.cos((2 * Math.PI * i) / (WINDOW - 1)));

  const clamp = (value, low, high) => Math.min(high, Math.max(low, value));

  /** Long loops let the page draw and answer to touches: await breathe() pauses once in 40 ms. */
  function breather() {
    let rested = Date.now();
    return async () => {
      if (Date.now() - rested < 40) return;
      await new Promise((resolve) => setTimeout(resolve));
      rested = Date.now();
    };
  }

  // ---------------------------------------------------------------- resampling

  const commonDivisor = (a, b) => (b ? commonDivisor(b, a % b) : a);

  const lengthAt48k = (length, rate) => Math.ceil((length * SAMPLE_RATE) / rate - 1e-6);

  /**
   * Any sound to 48 kHz. Phones record 44.1 kHz, and browsers convert it by drawing straight lines between samples:
   * at 8 kHz the distortion is only 25 dB below the tone, "s" and "sh" get harsh. Here every sample is a weighted sum of its neighbours.
   * @param {Float32Array} [output] where to write, lengthAt48k(samples.length, rate) long
   */
  async function resample(samples, rate, output = new Float32Array(lengthAt48k(samples.length, rate))) {
    if (rate === SAMPLE_RATE) {
      output.set(samples);
      return output;
    }
    const divisor = commonDivisor(rate, SAMPLE_RATE);
    const phases = SAMPLE_RATE / divisor; // 160 for 44.1 kHz
    const step = rate / divisor; // 147
    const scale = Math.min(1, SAMPLE_RATE / rate);
    const reach = Math.ceil(32 / scale);
    const taps = reach * 2;
    const cutoff = 0.91 * scale;

    const bessel = (x) => {
      let sum = 1;
      let term = 1;
      for (let k = 1; term > sum * 1e-9; k++) {
        term *= (x / (2 * k)) ** 2;
        sum += term;
      }
      return sum;
    };
    const beta = 8.96; // 90 dB
    const table = new Float32Array(phases * taps);
    for (let phase = 0; phase < phases; phase++) {
      let sum = 0;
      for (let tap = 0; tap < taps; tap++) {
        const x = tap - reach + 1 - phase / phases;
        const edge = Math.abs(x) < reach ? bessel(beta * Math.sqrt(1 - (x / reach) ** 2)) : 0;
        const value = (x ? Math.sin(Math.PI * cutoff * x) / (Math.PI * x) : cutoff) * edge;
        table[phase * taps + tap] = value;
        sum += value;
      }
      for (let tap = 0; tap < taps; tap++) table[phase * taps + tap] /= sum;
    }

    const breathe = breather();
    let whole = 0;
    let phase = 0;
    for (let n = 0; n < output.length; n++) {
      const first = whole - reach + 1;
      const row = phase * taps;
      const from = Math.max(0, -first);
      const to = Math.min(taps, samples.length - first);
      let sum = 0;
      for (let tap = from; tap < to; tap++) sum += samples[first + tap] * table[row + tap];
      output[n] = sum;
      phase += step;
      while (phase >= phases) {
        phase -= phases;
        whole++;
      }
      if (n % 65536 === 0) await breathe();
    }
    return output;
  }

  // ---------------------------------------------------------------- fourier

  const plans = new Map();

  /** Factors and twiddles for lengths made of 2, 3 and 5. */
  function planFor(length) {
    let plan = plans.get(length);
    if (plan) return plan;
    const cos = new Float64Array(length);
    const sin = new Float64Array(length);
    for (let i = 0; i < length; i++) {
      cos[i] = Math.cos((2 * Math.PI * i) / length);
      sin[i] = -Math.sin((2 * Math.PI * i) / length);
    }
    const factors = [];
    let rest = length;
    for (const radix of [4, 2, 3, 5]) {
      while (rest % radix === 0) {
        factors.push(radix);
        rest /= radix;
      }
    }
    if (rest !== 1) throw new Error(`unsupported transform length ${length}`);
    plan = { cos, sin, factors, re: new Float64Array(length), im: new Float64Array(length) };
    plans.set(length, plan);
    return plan;
  }

  /** Forward complex transform, in place (Stockham, mixed radix). */
  function fft(re, im, length) {
    const { cos, sin, factors, re: spareRe, im: spareIm } = planFor(length);
    let inRe = re;
    let inIm = im;
    let outRe = spareRe;
    let outIm = spareIm;
    let size = length;
    let stride = 1;

    for (const radix of factors) {
      const m = size / radix;
      const jump = stride * m;
      if (radix === 4) {
        for (let p = 0; p < m; p++) {
          const t1 = p * stride;
          const c1 = cos[t1];
          const s1 = sin[t1];
          const c2 = cos[2 * t1];
          const s2 = sin[2 * t1];
          const c3 = cos[3 * t1];
          const s3 = sin[3 * t1];
          for (let q = 0; q < stride; q++) {
            const i0 = q + stride * p;
            const i1 = i0 + jump;
            const i2 = i1 + jump;
            const i3 = i2 + jump;
            const ar = inRe[i0] + inRe[i2];
            const ai = inIm[i0] + inIm[i2];
            const br = inRe[i0] - inRe[i2];
            const bi = inIm[i0] - inIm[i2];
            const cr = inRe[i1] + inRe[i3];
            const ci = inIm[i1] + inIm[i3];
            const dr = inRe[i1] - inRe[i3];
            const di = inIm[i1] - inIm[i3];
            const o0 = q + stride * 4 * p;
            const o1 = o0 + stride;
            const o2 = o1 + stride;
            const o3 = o2 + stride;
            outRe[o0] = ar + cr;
            outIm[o0] = ai + ci;
            const xr = br + di;
            const xi = bi - dr;
            outRe[o1] = xr * c1 - xi * s1;
            outIm[o1] = xr * s1 + xi * c1;
            const yr = ar - cr;
            const yi = ai - ci;
            outRe[o2] = yr * c2 - yi * s2;
            outIm[o2] = yr * s2 + yi * c2;
            const zr = br - di;
            const zi = bi + dr;
            outRe[o3] = zr * c3 - zi * s3;
            outIm[o3] = zr * s3 + zi * c3;
          }
        }
      } else {
        const turn = length / radix;
        for (let p = 0; p < m; p++) {
          for (let q = 0; q < stride; q++) {
            const from = q + stride * p;
            for (let j = 0; j < radix; j++) {
              let sumRe = 0;
              let sumIm = 0;
              for (let k = 0; k < radix; k++) {
                const i = from + jump * k;
                const t = ((j * k) % radix) * turn;
                sumRe += inRe[i] * cos[t] - inIm[i] * sin[t];
                sumIm += inRe[i] * sin[t] + inIm[i] * cos[t];
              }
              const t = j * p * stride;
              const o = q + stride * (radix * p + j);
              outRe[o] = sumRe * cos[t] - sumIm * sin[t];
              outIm[o] = sumRe * sin[t] + sumIm * cos[t];
            }
          }
        }
      }
      [inRe, outRe] = [outRe, inRe];
      [inIm, outIm] = [outIm, inIm];
      size = m;
      stride *= radix;
    }

    if (inRe !== re) {
      re.set(inRe.length === length ? inRe : inRe.subarray(0, length));
      im.set(inIm.length === length ? inIm : inIm.subarray(0, length));
    }
  }

  // ---------------------------------------------------------------- levels

  const toDb = (power) => 10 * Math.log10(power + 1e-12);

  /** Loudness of the sound around every step of the mask, one byte per step. All channels together. */
  function levelsOf(channels, steps) {
    const length = channels[0].length;
    const levels = new Uint8Array(steps);
    for (let step = 0; step < steps; step++) {
      const from = Math.max(0, step * STEP - HOP / 2);
      const to = Math.min(length, step * STEP - HOP / 2 + STEP);
      let sum = 0;
      for (let i = from; i < to; i++) {
        let value = 0;
        for (const channel of channels) value += channel[i];
        value /= channels.length;
        sum += value * value;
      }
      levels[step] = clamp(Math.round((toDb(to > from ? sum / (to - from) : 0) - LEVEL_BASE_DB) * 2), 0, 255);
    }
    return levels;
  }

  const levelToDb = (code) => code / 2 + LEVEL_BASE_DB;

  /** How far the chat's copy is shifted against this sound, in steps, and how well the two match (1 is the same recording). */
  function align(own, theirs) {
    const quietest = 60; // −70 dB: below it the copies differ in codec noise only
    const score = (shift) => {
      const from = Math.max(0, -shift);
      const to = Math.min(own.length, theirs.length - shift);
      const count = to - from;
      if (count < 60) return -1;
      let sumA = 0;
      let sumB = 0;
      for (let i = from; i < to; i++) {
        sumA += Math.max(quietest, own[i]);
        sumB += Math.max(quietest, theirs[i + shift]);
      }
      const meanA = sumA / count;
      const meanB = sumB / count;
      let ab = 0;
      let aa = 0;
      let bb = 0;
      for (let i = from; i < to; i++) {
        const a = Math.max(quietest, own[i]) - meanA;
        const b = Math.max(quietest, theirs[i + shift]) - meanB;
        ab += a * b;
        aa += a * a;
        bb += b * b;
      }
      return aa && bb ? ab / Math.sqrt(aa * bb) : aa === bb ? 1 : 0;
    };
    let best = 0;
    let match = -2;
    for (let shift = -MAX_SHIFT_STEPS; shift <= MAX_SHIFT_STEPS; shift++) {
      const value = score(shift);
      // equal scores happen on an even sound: prefer the smaller shift
      if (value > match + 1e-6 || (Math.abs(value - match) <= 1e-6 && Math.abs(shift) < Math.abs(best))) {
        match = value;
        best = shift;
      }
    }
    const left = score(best - 1);
    const right = score(best + 1);
    const bend = left - 2 * match + right;
    const fraction = bend < -1e-9 ? clamp((left - right) / (2 * bend), -0.5, 0.5) : 0;
    return { shift: best + fraction, match };
  }

  // ---------------------------------------------------------------- packing

  async function pump(bytes, transform) {
    const stream = new Blob([bytes]).stream().pipeThrough(transform);
    return new Uint8Array(await new Response(stream).arrayBuffer());
  }

  function toBase64(bytes) {
    let text = '';
    for (let i = 0; i < bytes.length; i += 0x8000) text += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
    return btoa(text);
  }

  const fromBase64 = (text) => Uint8Array.from(atob(text), (char) => char.charCodeAt(0));

  const GAIN_OF = Float32Array.from({ length: 64 }, (_, code) => (code ? 10 ** ((code * GAIN_STEP_DB + GAIN_FLOOR_DB) / 20) : 0));

  /**
   * @param {Float32Array} gains frames × 961, frame j is centred at sample j × 384
   * @param {Float32Array} sound what the denoiser listened to, 48 kHz mono
   * @returns {Promise<{ text: string, cleaned: Float32Array }>} the field for the project file and the sound after the mask
   */
  async function encode(gains, sound) {
    const steps = Math.floor(gains.length / BINS / FRAMES_PER_STEP);
    const codes = new Uint8Array(steps * BANDS);
    for (let step = 0; step < steps; step++) {
      for (let band = 0; band < BANDS; band++) {
        let sum = 0;
        for (let frame = 0; frame < FRAMES_PER_STEP; frame++) {
          const row = (step * FRAMES_PER_STEP + frame) * BINS;
          for (let bin = EDGES[band]; bin < EDGES[band + 1]; bin++) sum += gains[row + bin] ** 2;
        }
        const power = sum / FRAMES_PER_STEP / (EDGES[band + 1] - EDGES[band]);
        const db = 10 * Math.log10(Math.max(power, 1e-12));
        codes[step * BANDS + band] = clamp(Math.round((db - GAIN_FLOOR_DB) / GAIN_STEP_DB), 0, GAIN_CODES);
      }
    }

    const cleaned = sound.slice();
    const before = levelsOf([sound], steps);
    await apply([cleaned], { steps, gains: Float32Array.from(codes, (code) => GAIN_OF[code]), before, after: before });

    // neighbours in time are alike: store differences, band after band
    const payload = new Uint8Array(4 + steps * 2 + steps * BANDS);
    new DataView(payload.buffer).setUint32(0, steps, true);
    payload.set(before, 4);
    payload.set(levelsOf([cleaned], steps), 4 + steps);
    let at = 4 + steps * 2;
    for (let band = 0; band < BANDS; band++) {
      let previous = 0;
      for (let step = 0; step < steps; step++) {
        const code = codes[step * BANDS + band];
        payload[at++] = (code - previous) & 63;
        previous = code;
      }
    }
    return { text: PREFIX + toBase64(await pump(payload, new CompressionStream('deflate-raw'))), cleaned };
  }

  async function decode(text) {
    if (typeof text !== 'string' || !text.startsWith(PREFIX)) throw new Error('unknown noise mask version');
    const payload = await pump(fromBase64(text.slice(PREFIX.length)), new DecompressionStream('deflate-raw'));
    const steps = payload.length > 4 ? new DataView(payload.buffer).getUint32(0, true) : 0;
    if (!steps || payload.length !== 4 + steps * 2 + steps * BANDS) throw new Error('the noise mask is damaged');

    const gains = new Float32Array(steps * BANDS);
    let at = 4 + steps * 2;
    for (let band = 0; band < BANDS; band++) {
      let code = 0;
      for (let step = 0; step < steps; step++) {
        code = (code + payload[at++]) & 63;
        gains[step * BANDS + band] = GAIN_OF[code];
      }
    }
    return { steps, gains, before: payload.slice(4, 4 + steps), after: payload.slice(4 + steps, 4 + steps * 2) };
  }

  // ---------------------------------------------------------------- applying

  const LOUD_DB = 10; // so much louder than the pauses is not noise any more
  const LOST_DB = 10; // so much quieter than it was is not heard any more
  const SHORTEST_LOSS = 6; // steps, 0.1 s: shorter ones are clicks
  const LONGEST_GAP = 6; // steps between two parts of one word
  const REACH = 20; // steps, the quiet beginning and end of a lost word are looked for no farther
  const FADE = 3; // steps
  const NEAR = 0.15; // s, the times of captions are not exact
  const RUMBLE_BINS = 4; // below 100 Hz there is no voice

  /**
   * Speech the denoiser took for noise. Captions tell where words are. A part of a caption that is much louder than the pauses
   * and has almost disappeared is a lost word: there the sound stays as it was recorded.
   * @returns {{ floor: Float32Array, saved: [number, number][] }} the lowest gain for every step of the mask; the lost parts, in seconds
   */
  function protectSpeech(mask, speech, shift) {
    const { steps, before, after } = mask;
    const floor = new Float32Array(steps);
    const saved = [];

    const hasWords = new Uint8Array(steps);
    const stepAt = (seconds) => clamp(Math.round((seconds * SAMPLE_RATE) / STEP + shift), 0, steps);
    for (const [from, to] of speech) hasWords.fill(1, stepAt(from - NEAR), stepAt(to + NEAR));

    const pauses = levelToDb(before.slice().sort()[Math.floor(steps / 10)]);
    const isBelow = (step, share) =>
      levelToDb(before[step]) > pauses + LOUD_DB * share && (before[step] - after[step]) / 2 > LOST_DB * share;
    let part = null;
    for (let step = 0; step <= steps; step++) {
      if (part && (step === steps || step - part.last > LONGEST_GAP)) {
        if (part.count >= SHORTEST_LOSS) {
          for (let i = 0; i < REACH && part.first > 0 && isBelow(part.first - 1, 0.5); i++) part.first--;
          for (let i = 0; i < REACH && part.last < steps - 1 && isBelow(part.last + 1, 0.5); i++) part.last++;
          for (let i = Math.max(0, part.first - FADE); i <= Math.min(steps - 1, part.last + FADE); i++) {
            const distance = Math.max(0, part.first - i, i - part.last);
            floor[i] = Math.max(floor[i], 1 - distance / (FADE + 1));
          }
          saved.push([part.first, part.last + 1].map((i) => ((i - shift) * STEP) / SAMPLE_RATE));
          step = Math.max(step, part.last + 1);
        }
        part = null;
      }
      if (step >= steps || !hasWords[step] || !isBelow(step, 1)) continue;
      part ??= { first: step, last: step, count: 0 };
      part.last = step;
      part.count++;
    }
    return { floor, saved };
  }

  /**
   * Cleans the sound in place.
   * @param {Float32Array[]} channels one or two channels, 48 kHz
   * @param {{ speech?: [number, number][], progress?: (part: number) => void }} options speech: seconds where words are known to be
   * @returns {{ applied: boolean, shift: number, match: number, saved: [number, number][] }} shift in seconds
   */
  async function apply(channels, mask, { speech = [], progress } = {}) {
    const length = channels[0].length;
    const own = levelsOf(channels, Math.ceil(length / STEP));
    const { shift, match } = align(own, mask.before);
    if (match < MIN_MATCH) return { applied: false, shift: (shift * STEP) / SAMPLE_RATE, match, saved: [] };
    const { floor, saved } = protectSpeech(mask, speech, shift);

    const [left, right = left] = channels;
    const stereo = channels.length > 1;
    const re = new Float64Array(WINDOW);
    const im = new Float64Array(WINDOW);
    const sumLeft = new Float64Array(WINDOW);
    const sumRight = new Float64Array(WINDOW);
    const weight = new Float64Array(WINDOW);
    const band = new Float64Array(BANDS);
    const frames = Math.floor(length / PACE) + 4;
    const breathe = breather();

    for (let frame = 0; frame < frames; frame++) {
      const start = frame * PACE - WINDOW / 2;
      let loud = false;
      for (let i = 0; i < WINDOW; i++) {
        const at = start + i;
        const inside = at >= 0 && at < length;
        re[i] = inside ? left[at] * HAMMING[i] : 0;
        im[i] = inside && stereo ? right[at] * HAMMING[i] : 0;
        if (re[i] || im[i]) loud = true;
      }

      if (loud) {
        // a step of the mask is centred between its two frames of the denoiser
        const place = (frame * PACE - (HOP * (FRAMES_PER_STEP - 1)) / 2) / STEP + shift;
        const step = clamp(Math.floor(place), 0, mask.steps - 1);
        const next = Math.min(mask.steps - 1, step + 1);
        const part = clamp(place - step, 0, 1);
        for (let b = 0; b < BANDS; b++) {
          const gain = mask.gains[step * BANDS + b];
          const nextGain = mask.gains[next * BANDS + b];
          const kept = EDGES[b] < RUMBLE_BINS ? 0 : 1;
          band[b] = Math.max(gain, floor[step] * kept) * (1 - part) + Math.max(nextGain, floor[next] * kept) * part;
        }

        // the gains are real and symmetric, so both channels go through one transform: left as real, right as imaginary
        fft(re, im, WINDOW);
        re[0] *= band[0];
        im[0] *= band[0];
        for (let b = 0; b < BANDS; b++) {
          const gain = band[b];
          for (let bin = Math.max(1, EDGES[b]); bin < EDGES[b + 1]; bin++) {
            const mirror = WINDOW - bin;
            re[bin] *= gain;
            im[bin] *= gain;
            if (mirror !== bin) {
              re[mirror] *= gain;
              im[mirror] *= gain;
            }
          }
        }
        // inverse transform: swap real and imaginary parts on the way in and out
        fft(im, re, WINDOW);
      }

      for (let i = 0; i < WINDOW; i++) {
        const w = HAMMING[i];
        sumLeft[i] += (re[i] / WINDOW) * w;
        if (stereo) sumRight[i] += (im[i] / WINDOW) * w;
        weight[i] += w * w;
      }

      // the beginning gets nothing from later frames: it is ready
      for (let i = 0; i < PACE; i++) {
        const at = start + i;
        if (at < 0 || at >= length) continue;
        left[at] = sumLeft[i] / weight[i];
        if (stereo) right[at] = sumRight[i] / weight[i];
      }
      for (const buffer of [sumLeft, sumRight, weight]) {
        buffer.copyWithin(0, PACE);
        buffer.fill(0, WINDOW - PACE);
      }

      if (frame % 64 === 0) {
        if (progress) progress(frame / frames);
        await breathe();
      }
    }
    if (progress) progress(1);
    return { applied: true, shift: (shift * STEP) / SAMPLE_RATE, match, saved };
  }

  return { SAMPLE_RATE, WINDOW, HOP, BINS, BANDS, encode, decode, apply, resample, lengthAt48k, align, levelsOf, fft };
});
