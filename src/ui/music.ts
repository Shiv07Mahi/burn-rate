// Plays the game's own chiptune with Web Audio. Nothing is downloaded: every
// note is synthesised in the browser. Music only starts after you turn it on
// with a click, so it respects browser autoplay rules.
import { hz, loopHits, loopSteps, stepSeconds, type Hit } from '../music/score';
import type { Theme } from './progress';

let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let timer: number | undefined;
let nextStep = 0;
let nextTime = 0;
let loops = 0;
let theme: Theme = 'pixel';
let byStep: Map<number, Hit[]> | null = null;
let introByStep: Map<number, Hit[]> | null = null;

const index = (hits: Hit[]) => {
  const m = new Map<number, Hit[]>();
  for (const h of hits) m.set(h.step, [...(m.get(h.step) ?? []), h]);
  return m;
};

let noise: AudioBuffer | null = null;
function noiseBuffer(c: AudioContext) {
  if (noise) return noise;
  noise = c.createBuffer(1, c.sampleRate * 0.5, c.sampleRate);
  const d = noise.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  return noise;
}

function play(c: AudioContext, out: AudioNode, h: Hit, t: number) {
  const dur = h.len * stepSeconds();
  const g = c.createGain();
  g.connect(out);
  const env = (peak: number, release: number) => {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + 0.005);
    g.gain.exponentialRampToValueAtTime(0.0001, t + release);
  };
  if (h.voice === 'kick') {
    const o = c.createOscillator();
    o.frequency.setValueAtTime(150, t);
    o.frequency.exponentialRampToValueAtTime(40, t + 0.12);
    env(0.9, 0.16);
    o.connect(g);
    o.start(t);
    o.stop(t + 0.18);
    return;
  }
  if (h.voice === 'snare' || h.voice === 'hat') {
    const src = c.createBufferSource();
    src.buffer = noiseBuffer(c);
    const f = c.createBiquadFilter();
    f.type = 'highpass';
    f.frequency.value = h.voice === 'hat' ? 7000 : 1500;
    src.connect(f);
    f.connect(g);
    env(h.voice === 'hat' ? 0.12 : 0.4, h.voice === 'hat' ? 0.04 : 0.12);
    src.start(t);
    src.stop(t + 0.15);
    return;
  }
  const o = c.createOscillator();
  const future = theme === 'future';
  // Each theme plays the same notes on its own instruments.
  const VOICES: Record<Theme, { lead: OscillatorType; arp: OscillatorType; bass: OscillatorType }> = {
    pixel: { lead: 'square', arp: 'square', bass: 'triangle' },
    future: { lead: 'sawtooth', arp: 'sawtooth', bass: 'sine' },
    terminal: { lead: 'square', arp: 'triangle', bass: 'square' },
    ledger: { lead: 'triangle', arp: 'sine', bass: 'sine' },
    blueprint: { lead: 'triangle', arp: 'square', bass: 'triangle' },
  };
  const v = VOICES[theme] ?? VOICES.pixel;
  o.type = h.voice === 'bass' ? v.bass : h.voice === 'arp' ? v.arp : v.lead;
  o.frequency.setValueAtTime(hz(h.midi), t);
  let node: AudioNode = o;
  if (future && h.voice !== 'bass') {
    const f = c.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.setValueAtTime(h.voice === 'lead' ? 2600 : 1400, t);
    f.Q.value = 6;
    o.connect(f);
    node = f;
    o.detune.value = h.voice === 'lead' ? 7 : 0;
  }
  node.connect(g);
  const level = h.voice === 'lead' ? 0.16 : h.voice === 'arp' ? 0.05 : 0.22;
  env(level, Math.max(0.05, dur * (h.voice === 'arp' ? 0.6 : 0.95)));
  o.start(t);
  o.stop(t + dur + 0.05);
}

function tick() {
  if (!ctx || !master) return;
  const steps = loopSteps();
  while (nextTime < ctx.currentTime + 0.12) {
    const map = loops === 0 ? introByStep! : byStep!;
    for (const h of map.get(nextStep) ?? []) play(ctx, master, h, nextTime);
    nextTime += stepSeconds();
    nextStep += 1;
    if (nextStep >= steps) {
      nextStep = 0;
      loops += 1;
    }
  }
}

export function setMusicTheme(t: Theme) {
  theme = t;
}

export function startMusic(t: Theme) {
  theme = t;
  if (timer !== undefined) return;
  const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AC) return;
  ctx ??= new AC();
  void ctx.resume();
  byStep ??= index(loopHits(false));
  introByStep ??= index(loopHits(true));
  master = ctx.createGain();
  master.gain.value = 0.35;
  if (theme === 'future') {
    // A short echo for the synth look.
    const delay = ctx.createDelay();
    delay.delayTime.value = stepSeconds() * 3;
    const fb = ctx.createGain();
    fb.gain.value = 0.25;
    master.connect(delay);
    delay.connect(fb);
    fb.connect(delay);
    delay.connect(ctx.destination);
  }
  master.connect(ctx.destination);
  nextStep = 0;
  loops = 0;
  nextTime = ctx.currentTime + 0.05;
  timer = window.setInterval(tick, 25);
}

export function stopMusic() {
  if (timer !== undefined) window.clearInterval(timer);
  timer = undefined;
  if (master && ctx) {
    master.gain.setTargetAtTime(0, ctx.currentTime, 0.05);
    const m = master;
    window.setTimeout(() => m.disconnect(), 300);
  }
  master = null;
}
