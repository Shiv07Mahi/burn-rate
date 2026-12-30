// Optional chiptune sound effects with WebAudio. Off by default.
import { useSyncExternalStore } from 'react';

type Sfx = 'select' | 'end' | 'alert' | 'coin' | 'die' | 'win' | 'tick';
let enabled = (() => {
  try {
    return localStorage.getItem('burnrate:sound') === '1';
  } catch {
    return false;
  }
})();
const listeners = new Set<() => void>();
let ctx: AudioContext | null = null;

export function setSound(on: boolean) {
  enabled = on;
  try {
    localStorage.setItem('burnrate:sound', on ? '1' : '0');
  } catch {
    /* ignore */
  }
  listeners.forEach((l) => l());
  if (on) sfx('select');
}

export function useSound(): boolean {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => enabled,
    () => false,
  );
}

const NOTES: Record<Sfx, Array<[number, number]>> = {
  select: [[880, 0.04]],
  tick: [[660, 0.03]],
  end: [[392, 0.06], [523, 0.08]],
  alert: [[880, 0.08], [660, 0.08], [880, 0.08]],
  coin: [[988, 0.06], [1319, 0.12]],
  die: [[392, 0.15], [330, 0.15], [262, 0.3]],
  win: [[523, 0.1], [659, 0.1], [784, 0.1], [1047, 0.25]],
};

export function sfx(kind: Sfx) {
  if (!enabled) return;
  try {
    ctx ??= new AudioContext();
    let t = ctx.currentTime;
    for (const [freq, dur] of NOTES[kind]) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'square';
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.05, t);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      osc.connect(gain).connect(ctx.destination);
      osc.start(t);
      osc.stop(t + dur);
      t += dur;
    }
  } catch {
    /* audio not available */
  }
}
