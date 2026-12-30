// "Runway", an original chiptune loop written for Burn Rate. Shared by the
// in-browser synth (src/ui/music.ts) and the offline renderer used for the
// trailer (scripts/render-music.ts), so both play the same notes.

export const BPM = 132;
export const STEPS_PER_BAR = 16;

export interface Note {
  step: number; // 16th note within the bar
  midi: number;
  len: number; // in 16ths
}

interface Bar {
  root: number; // bass root, MIDI
  minor: boolean;
  lead: Note[];
}

const n = (step: number, midi: number, len: number): Note => ({ step, midi, len });

export const BARS: Bar[] = [
  { root: 45, minor: true, lead: [n(0, 76, 2), n(2, 74, 2), n(4, 72, 2), n(6, 74, 2), n(8, 76, 4), n(12, 79, 2), n(14, 76, 2)] },
  { root: 41, minor: false, lead: [n(0, 77, 4), n(4, 76, 2), n(6, 74, 2), n(8, 72, 6), n(14, 74, 2)] },
  { root: 48, minor: false, lead: [n(0, 76, 2), n(2, 79, 2), n(4, 84, 4), n(8, 83, 2), n(10, 79, 2), n(12, 76, 4)] },
  { root: 43, minor: false, lead: [n(0, 74, 2), n(2, 76, 2), n(4, 79, 2), n(6, 83, 2), n(8, 81, 8)] },
  { root: 41, minor: false, lead: [n(0, 81, 2), n(2, 79, 2), n(4, 77, 4), n(8, 76, 2), n(10, 77, 2), n(12, 81, 4)] },
  { root: 43, minor: false, lead: [n(0, 83, 2), n(2, 81, 2), n(4, 79, 4), n(8, 74, 4), n(12, 79, 4)] },
  { root: 45, minor: true, lead: [n(0, 84, 4), n(4, 83, 2), n(6, 81, 2), n(8, 79, 2), n(10, 76, 2), n(12, 72, 4)] },
  { root: 40, minor: false, lead: [n(0, 71, 2), n(2, 74, 2), n(4, 76, 2), n(6, 80, 2), n(8, 83, 8)] },
];

export const stepSeconds = () => 60 / BPM / 4;
export const loopSteps = () => BARS.length * STEPS_PER_BAR;

export type Voice = 'lead' | 'arp' | 'bass' | 'kick' | 'snare' | 'hat';

export interface Hit {
  voice: Voice;
  step: number; // absolute step in the loop
  midi: number;
  len: number;
}

/** Every note in one pass of the loop. `intro` drops the lead and drums for a softer start. */
export function loopHits(intro = false): Hit[] {
  const out: Hit[] = [];
  BARS.forEach((bar, b) => {
    const base = b * STEPS_PER_BAR;
    const third = bar.minor ? 3 : 4;
    const arp = [0, third, 7, 12];
    for (let i = 0; i < STEPS_PER_BAR; i++) {
      out.push({ voice: 'arp', step: base + i, midi: bar.root + 24 + arp[i % 4], len: 1 });
      if (i % 2 === 0) out.push({ voice: 'bass', step: base + i, midi: bar.root + (i % 4 === 2 ? 12 : 0), len: 2 });
      if (!intro) {
        if (i % 2 === 1) out.push({ voice: 'hat', step: base + i, midi: 0, len: 1 });
        if (i === 0 || i === 8 || (b % 2 === 1 && i === 14)) out.push({ voice: 'kick', step: base + i, midi: 0, len: 1 });
        if (i === 4 || i === 12) out.push({ voice: 'snare', step: base + i, midi: 0, len: 1 });
      }
    }
    if (!intro) for (const l of bar.lead) out.push({ voice: 'lead', step: base + l.step, midi: l.midi, len: l.len });
  });
  return out;
}

export const hz = (midi: number) => 440 * 2 ** ((midi - 69) / 12);
