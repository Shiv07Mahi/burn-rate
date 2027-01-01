import { useState } from 'react';
import { ERAS, ERA_IDS, MODES, MODE_IDS, SECTORS, SECTOR_IDS, dailyEra, dailySector, isoWeek, weeklyChallenge, type Era, type GameConfig, type Mode, type Sector } from '../../engine';
import { modeLocked, unlockText, useProgress } from '../progress';
import { dailyDone, todayUtc } from '../storage';
import { Button } from './ui';

export type StartKind = 'daily' | 'practice' | 'weekly';

export function ModePicker({ onStart }: { onStart: (kind: StartKind, config: GameConfig) => void }) {
  const progress = useProgress();
  const today = todayUtc();
  const era = dailyEra(today);
  const sector = dailySector(today);
  const challenge = weeklyChallenge(isoWeek(today));
  const [pSector, setPSector] = useState<Sector>('saas');
  const [mode, setMode] = useState<Mode>('medium');
  const [practice, setPractice] = useState(false);
  const [pEra, setPEra] = useState<Era>('normal');
  const [rival, setRival] = useState(true);
  const locked = (m: Mode) => modeLocked(m, progress);
  const done = dailyDone(today, mode);

  return (
    <div className="mode-picker" data-testid="mode-picker">
      <div role="radiogroup" aria-label="Difficulty" className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {MODE_IDS.map((m) => (
          <button key={m} role="radio" aria-checked={mode === m} disabled={locked(m)} onClick={() => setMode(m)} data-testid={`mode-${m}`}
            className={`frame p-2 text-left text-sm ${mode === m ? 'frame-hot bg-panel2' : 'hover:bg-panel2'} ${locked(m) ? 'opacity-60' : ''}`}>
            <div className="pix flex items-center justify-between text-[10px] uppercase text-dim">
              <span className={m === 'brutal' ? 'text-danger' : m === 'hard' ? 'text-fire' : ''}>{MODES[m].name}</span>
              <span aria-hidden="true" className="tracking-[-0.1em]">{'▮'.repeat(MODE_IDS.indexOf(m) + 1)}</span>
            </div>
            <div className="display text-base leading-tight">{locked(m) ? '🔒 ' : ''}{MODES[m].title}</div>
          </button>
        ))}
      </div>
      <p className="mt-2 min-h-[2.5rem] text-sm text-fg/90">
        {locked(mode) ? unlockText(mode) : MODES[mode].blurb}
      </p>
      <p className="pix mt-1 text-[10px] uppercase text-dim">
        Today: <span className="text-fg">{SECTORS[sector].name}</span> · <span className={era === 'normal' ? 'text-fg' : era === 'boom' ? 'text-accent' : 'text-fire'}>{ERAS[era].name}</span>
      </p>

      <div className="mt-4 flex flex-wrap gap-3">
        <Button onClick={() => onStart('daily', { mode, era, rival: false, sector })} disabled={locked(mode)} testId="play-daily">
          {done ? `Replay today's ${MODES[mode].name}` : `Play today's ${MODES[mode].name}`}
        </Button>
        <Button kind="ghost" onClick={() => setPractice((x) => !x)} testId="practice-options" aria-expanded={practice}>Practice ▾</Button>
      </div>
      <button onClick={() => onStart('weekly', { mode: 'medium', era: 'normal', rival: false })} data-testid="play-weekly"
        className="frame frame-fire mt-4 block w-full p-3 text-left hover:bg-panel2">
        <span className="pix text-[10px] uppercase text-fire">This week's crisis ▸</span>
        <span className="display block text-lg leading-tight">{challenge.name}</span>
        <span className="block text-xs text-dim">{challenge.brief}</span>
      </button>
      {done && <p className="pix mt-2 text-[10px] uppercase text-dim">You finished today's {MODES[mode].name}. Replays are practice.</p>}

      {practice && (
        <div className="frame mt-4 grid gap-3 p-3 text-sm">
          <label className="grid gap-1">
            <span className="pix text-[10px] uppercase text-dim">Market era (made-up scenarios inspired by real periods)</span>
            <select value={pEra} onChange={(e) => setPEra(e.target.value as Era)} className="bg-panel2 p-2" data-testid="era-select">
              {ERA_IDS.map((e) => <option key={e} value={e}>{ERAS[e].name}</option>)}
            </select>
            <span className="text-xs text-dim">{ERAS[pEra].blurb}</span>
          </label>
          <label className="grid gap-1">
            <span className="pix text-[10px] uppercase text-dim">Sector</span>
            <select value={pSector} onChange={(e) => setPSector(e.target.value as Sector)} className="bg-panel2 p-2" data-testid="sector-select">
              {SECTOR_IDS.map((x) => <option key={x} value={x}>{SECTORS[x].name}</option>)}
            </select>
            <span className="text-xs text-dim">{SECTORS[pSector].blurb}</span>
          </label>
          <label className="flex items-center gap-2">
            <input type="checkbox" checked={rival} onChange={(e) => setRival(e.target.checked)} data-testid="rival-toggle" />
            <span>Race a computer rival for the same customers</span>
          </label>
          <Button onClick={() => onStart('practice', { mode, era: pEra, rival, sector: pSector })} disabled={locked(mode)} testId="play-practice">Start practice run</Button>
        </div>
      )}
    </div>
  );
}
