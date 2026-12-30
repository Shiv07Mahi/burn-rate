// Renders the game's chiptune ("Runway") to a WAV file, for trailers:
//   npx tsx scripts/render-music.ts out.wav [seconds] [pixel|future]
// Same notes as the in-game synth (src/music/score.ts).
import { writeFileSync } from 'node:fs';
import { hz, loopHits, loopSteps, stepSeconds, type Hit } from '../src/music/score';

const [, , out = 'runway.wav', secArg = '24', theme = 'pixel'] = process.argv;
const SR = 44_100;
const seconds = Number(secArg);
const N = Math.ceil(SR * seconds);
const buf = new Float32Array(N);
const step = stepSeconds();
const future = theme === 'future';

let seed = 1;
const rnd = () => ((seed = (seed * 1_103_515_245 + 12_345) >>> 0) / 4_294_967_296) * 2 - 1;

function env(t: number, peak: number, release: number) {
  if (t < 0.005) return (t / 0.005) * peak;
  return peak * Math.exp((-5 * (t - 0.005)) / release);
}

function osc(type: string, phase: number) {
  const p = phase % 1;
  if (type === 'square') return p < 0.5 ? 1 : -1;
  if (type === 'pulse') return p < 0.25 ? 1 : -1;
  if (type === 'triangle') return 4 * Math.abs(p - 0.5) - 1;
  if (type === 'saw') return 2 * p - 1;
  return Math.sin(2 * Math.PI * p);
}

function render(h: Hit, start: number) {
  const dur = h.len * step;
  const i0 = Math.floor(start * SR);
  if (h.voice === 'kick') {
    for (let i = 0; i < 0.18 * SR && i0 + i < N; i++) {
      const t = i / SR;
      const f = 40 + 110 * Math.exp(-t * 25);
      buf[i0 + i] += Math.sin(2 * Math.PI * f * t) * env(t, 0.9, 0.16);
    }
    return;
  }
  if (h.voice === 'snare' || h.voice === 'hat') {
    const len = h.voice === 'hat' ? 0.05 : 0.14;
    let prev = 0;
    for (let i = 0; i < len * SR && i0 + i < N; i++) {
      const t = i / SR;
      const x = rnd();
      const hp = x - prev; // crude high-pass
      prev = x;
      buf[i0 + i] += hp * env(t, h.voice === 'hat' ? 0.1 : 0.35, h.voice === 'hat' ? 0.04 : 0.12);
    }
    return;
  }
  const type = h.voice === 'bass' ? (future ? 'sine' : 'triangle') : future ? 'saw' : h.voice === 'arp' ? 'pulse' : 'square';
  const level = h.voice === 'lead' ? 0.16 : h.voice === 'arp' ? 0.05 : 0.22;
  const release = Math.max(0.05, dur * (h.voice === 'arp' ? 0.6 : 0.95));
  const f = hz(h.midi);
  let lp = 0;
  const a = future ? 0.25 : 1; // one-pole low-pass for the synth look
  for (let i = 0; i < (dur + 0.05) * SR && i0 + i < N; i++) {
    const t = i / SR;
    let x = osc(type, f * t);
    if (future && h.voice === 'lead') x = 0.5 * (x + osc(type, f * 1.004 * t));
    lp += a * (x - lp);
    buf[i0 + i] += lp * env(t, level, release);
  }
}

const steps = loopSteps();
const full = loopHits(false);
const intro = loopHits(true);
for (let loop = 0; loop * steps * step < seconds; loop++) {
  const hits = loop === 0 && process.env.INTRO === '1' ? intro : full;
  for (const h of hits) render(h, (loop * steps + h.step) * step);
}
// Echo for the future theme.
if (future) {
  const d = Math.floor(step * 3 * SR);
  for (let i = d; i < N; i++) buf[i] += buf[i - d] * 0.25;
}
// Fade out the last second, normalise, write 16-bit PCM.
for (let i = 0; i < SR && i < N; i++) buf[N - 1 - i] *= i / SR;
let peak = 0;
for (const x of buf) peak = Math.max(peak, Math.abs(x));
const gain = peak > 0 ? 0.89 / peak : 1;
const data = Buffer.alloc(44 + N * 2);
data.write('RIFF', 0);
data.writeUInt32LE(36 + N * 2, 4);
data.write('WAVEfmt ', 8);
data.writeUInt32LE(16, 16);
data.writeUInt16LE(1, 20);
data.writeUInt16LE(1, 22);
data.writeUInt32LE(SR, 24);
data.writeUInt32LE(SR * 2, 28);
data.writeUInt16LE(2, 32);
data.writeUInt16LE(16, 34);
data.write('data', 36);
data.writeUInt32LE(N * 2, 40);
for (let i = 0; i < N; i++) data.writeInt16LE(Math.round(Math.max(-1, Math.min(1, buf[i] * gain)) * 32767), 44 + i * 2);
writeFileSync(out, data);
console.log(`Wrote ${out}: ${seconds}s, ${theme}, ${(60 / step / 4).toFixed(0)} BPM`);
