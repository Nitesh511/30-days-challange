// Makes every sound of the app in code: a red felt marker on paper, and one page of a wall calendar.
// Nothing is recorded or downloaded.   node assets/sounds/make-sounds.mjs   (add --check to print what is in the files)
// The strokes follow the same hand as src/motion/MarkerCross.tsx (penMove) and the times in src/motion/timing.ts.
import { writeFileSync, readFileSync } from 'node:fs';
const RATE = 44100, dir = new URL('.', import.meta.url).pathname;
const CROSS = { first: 270, lift: 95, second: 250 }, STRIKE = 240, PAGE = 540;

const random = seed => () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const move = t => { const u = Math.pow(Math.min(1, Math.max(0, t)), 0.86); return u * u * u * (10 - 15 * u + 6 * u * u); };
/** Speed of the hand, 0..1. */
const speed = t => (t <= 0 || t >= 1 ? 0 : (move(t + 0.002) - move(t - 0.002)) / 0.004 / 1.95);
const smooth = (a, b, x) => { const k = Math.min(1, Math.max(0, (x - a) / (b - a))); return k * k * (3 - 2 * k); };

/** A filter whose place can move while it runs (state variable, two poles). */
const band = () => { let l = 0, b = 0; return (x, hz, q) => { const g = Math.tan((Math.PI * Math.min(hz, 18000)) / RATE), k = 1 / q, a = 1 / (1 + g * (g + k)), v1 = a * (b + g * (x - l)), v2 = l + g * v1; b = 2 * v1 - b; l = 2 * v2 - l; return { low: v2, band: v1 * k, high: x - k * v1 - v2 }; }; };
/** Slow random movement, -1..1, about `hz` turns a second. */
const drift = (rnd, hz) => { let a = 0, b = rnd() * 2 - 1, p = 0; return () => { p += hz / RATE; if (p >= 1) { p -= 1; a = b; b = rnd() * 2 - 1; } const k = p * p * (3 - 2 * p); return a + (b - a) * k; }; };

/** One marker stroke, added into `out` from `at` ms. */
function stroke(out, at, ms, rnd, { loud = 1, up = 0 } = {}) {
  const from = Math.round((at * RATE) / 1000), n = Math.round((ms * RATE) / 1000), tail = Math.round(0.03 * RATE);
  const swish = band(), rub = band(), body = band(), soft = band(), tooth = drift(rnd, 210), slow = drift(rnd, 17), pitch = drift(rnd, 26), shake = drift(rnd, 340);
  let phase = rnd() * 6, pink = 0;
  const squeakAt = 0.30 + rnd() * 0.12, squeakTo = squeakAt + 0.30 + rnd() * 0.12, base = 760 + rnd() * 160 + up;
  for (let i = 0; i < n + tail; i++) {
    const t = i / n, v = speed(Math.min(t, 0.9999)), w = rnd() * 2 - 1;
    pink = pink * 0.86 + w * 0.14;
    // Felt over the tooth of the paper: noise, brighter when the pen is faster, with a grain in it.
    const grain = 0.72 + 0.28 * tooth() + 0.16 * slow();
    const s = swish(w, 1150 + 1250 * v, 0.8).band * 0.62 + rub(w, 620 + 500 * v, 0.9).band * 0.60;
    let y = s * Math.pow(v, 1.15) * grain;
    // The table under the paper answers, low and soft.
    y += body(pink, 210, 1.4).band * v * 0.9;
    // A small squeak in the quick part. It is never a clean note.
    const f = base * (1 + 0.34 * smooth(squeakAt, squeakTo, t) + 0.035 * pitch() + 0.02 * shake());
    phase += (2 * Math.PI * f) / RATE;
    const sq = smooth(squeakAt, squeakAt + 0.10, t) * (1 - smooth(squeakTo - 0.14, squeakTo, t)) * v;
    y += (Math.sin(phase) + 0.42 * Math.sin(2 * phase + 0.6) + 0.20 * Math.sin(3 * phase + 1.1)) * sq * 0.050 * (0.75 + 0.25 * tooth());
    // The felt lands: a small dull tap. When it stops there is almost nothing.
    const s1 = i / RATE;
    y += Math.exp(-s1 / 0.010) * Math.sin(2 * Math.PI * 165 * s1) * 0.20 + Math.exp(-s1 / 0.0035) * w * 0.055;
    // Nothing above the felt: it is a soft tip.
    y = soft(y, 3900, 0.6).low;
    if (from + i < out.length) out[from + i] += y * loud;
  }
}

function page(out, rnd) {
  const n = out.length, air = band(), sheet = band(), low = band(), crisp = band(), flutter = drift(rnd, 46), slow = drift(rnd, 12), soft = band();
  const cracks = Array.from({ length: 15 }, () => ({ at: 0.012 + Math.pow(rnd(), 1.25) * 0.30, hz: 1500 + rnd() * 1900, loud: 0.05 + 0.13 * rnd(), k: band() }));
  let pink = 0;
  for (let i = 0; i < n; i++) {
    const s = i / RATE, t = s / (PAGE / 1000), w = rnd() * 2 - 1;
    pink = pink * 0.9 + w * 0.1;
    // The sheet lifts and pushes air: grows, then goes away over the wire.
    const lift = smooth(0.0, 0.34, t) * (1 - smooth(0.36, 0.86, t));
    let y = air(w, 700 + 1500 * lift, 0.7).band * lift * 0.40 * (0.75 + 0.35 * flutter());
    y += sheet(pink, 330 + 160 * slow(), 1.1).band * lift * 1.3 * (0.7 + 0.4 * flutter());
    // Small creases in stiff paper.
    for (const c of cracks) { const d = s - c.at; if (d >= 0 && d < 0.03) y += c.k((d < 1 / RATE ? 1 : 0) * 8 + w * 0.25, c.hz, 3).band * Math.exp(-d / 0.0045) * c.loud; }
    // It falls behind the calendar: a soft pat of paper on paper.
    const d = s - 0.385;
    if (d > 0) y += Math.min(1, d / 0.003) * (low(pink, 190, 1.2).band * Math.exp(-d / 0.030) * 2.2 + crisp(w, 1250, 0.8).band * Math.exp(-d / 0.017) * 0.30);
    out[i] = soft(y, 5600, 0.6).low;
  }
}

/** Highest point at `peak`, very short soft ends, 16 bit. */
function save(name, out, peak) {
  let top = 0;
  for (const v of out) top = Math.max(top, Math.abs(v));
  const n = out.length, fade = Math.round(0.012 * RATE), data = Buffer.alloc(44 + n * 2), rnd = random(5);
  data.write('RIFF', 0); data.writeUInt32LE(36 + n * 2, 4); data.write('WAVEfmt ', 8); data.writeUInt32LE(16, 16); data.writeUInt16LE(1, 20); data.writeUInt16LE(1, 22);
  data.writeUInt32LE(RATE, 24); data.writeUInt32LE(RATE * 2, 28); data.writeUInt16LE(2, 32); data.writeUInt16LE(16, 34); data.write('data', 36); data.writeUInt32LE(n * 2, 40);
  for (let i = 0; i < n; i++) {
    const v = (out[i] / top) * peak * Math.min(1, i / 40) * Math.min(1, (n - i) / fade);
    data.writeInt16LE(Math.max(-32768, Math.min(32767, Math.round(v * 32767 + (rnd() - rnd()) * 0.5))), 44 + i * 2);
  }
  writeFileSync(dir + name, data);
}
const room = ms => new Float64Array(Math.round((ms * RATE) / 1000));

for (const k of [1, 2, 3]) { const o = room(STRIKE + 40); stroke(o, 0, STRIKE, random(k * 71), { up: (k - 2) * 45, loud: 1 }); save(`stroke-${k}.wav`, o, 0.26); }
for (const k of [1, 2]) {
  const o = room(CROSS.first + CROSS.lift + CROSS.second + 45), r = random(k * 907);
  stroke(o, 0, CROSS.first, r, { up: -70 }); stroke(o, CROSS.first + CROSS.lift, CROSS.second, r, { up: 20, loud: 1.12 });
  save(`cross-${k}.wav`, o, 0.34);
}
{ const o = room(PAGE + 20); page(o, random(4242)); save('page.wav', o, 0.24); }

if (process.argv.includes('--check')) for (const f of ['stroke-1', 'stroke-2', 'stroke-3', 'cross-1', 'cross-2', 'page']) {
  const b = readFileSync(`${dir}${f}.wav`), n = (b.length - 44) / 2, x = Array.from({ length: n }, (_, i) => b.readInt16LE(44 + i * 2) / 32768);
  const step = Math.round(RATE * 0.03), env = [];
  for (let i = 0; i < n; i += step) { let s = 0, c = 0; for (let j = i; j < Math.min(n, i + step); j++, c++) s += x[j] * x[j]; env.push(Math.round(20 * Math.log10(Math.sqrt(s / c) + 1e-6))); }
  const N = 4096, edges = [60, 150, 300, 600, 1200, 2400, 4800, 9600, 20000], power = new Float64Array(N / 2);
  for (let at = 0; at + N <= n; at += N / 2) for (let k = 1; k < N / 2; k += 3) { let re = 0, im = 0; for (let j = 0; j < N; j += 1) { const w = 0.5 - 0.5 * Math.cos((2 * Math.PI * j) / N), a = (2 * Math.PI * k * j) / N; re += x[at + j] * w * Math.cos(a); im -= x[at + j] * w * Math.sin(a); } power[k] += re * re + im * im; }
  let all = 0, mid = 0, best = 0, bestAt = 0;
  power.forEach((p, k) => { all += p; mid += p * k; if (p > best) { best = p; bestAt = k; } });
  const bands = edges.slice(1).map((e, i) => { let p = 0; power.forEach((v, k) => { const hz = (k * RATE) / N; if (hz >= edges[i] && hz < e) p += v; }); return `${edges[i]}-${e}: ${Math.round((p / all) * 100)}%`; });
  console.log(`\n${f}.wav  ${(n / RATE * 1000).toFixed(0)} ms  ${(b.length / 1024).toFixed(0)} KB  peak ${Math.max(...x.map(Math.abs)).toFixed(2)}\n  loudness every 30 ms (dB): ${env.join(' ')}\n  centre ${Math.round((mid / all) * RATE / N)} Hz, strongest line ${Math.round((bestAt * RATE) / N)} Hz holds ${(best / all * 100).toFixed(1)}%\n  ${bands.join('  ')}`);
}
