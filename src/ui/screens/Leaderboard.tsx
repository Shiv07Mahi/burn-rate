import { useEffect, useState } from 'react';
import { MODES, MODE_IDS, type Mode } from '../../engine';
import { fetchLeaderboard, type LeaderboardResponse } from '../api';
import { Button, Eyebrow, Frame as Panel } from '../components/ui';
import { SpriteIcon } from '../pixel/scenes';
import { TROPHY } from '../pixel/sprites';
import { usd } from '../format';
import { deviceId, todayUtc, yesterdayUtc } from '../storage';

const OUTCOME_LABEL: Record<string, string> = { dead: 'Dead', acquired: 'Acquired', zombie: 'Zombie', survivor: 'Survived', fired: 'Fired' };

export function LeaderboardScreen({ onHome }: { onHome: () => void }) {
  const [day, setDay] = useState<'today' | 'yesterday'>('today');
  const [mode, setMode] = useState<Mode>('medium');
  const [data, setData] = useState<LeaderboardResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const date = day === 'today' ? todayUtc() : yesterdayUtc();

  useEffect(() => {
    let live = true;
    setData(null);
    setError(null);
    fetchLeaderboard(date, deviceId(), mode)
      .then((d) => live && setData(d))
      .catch((e: Error) => live && setError(e.message));
    return () => {
      live = false;
    };
  }, [date, mode]);

  return (
    <div className="grid gap-5">
    <div className="flex items-center gap-4">
      <SpriteIcon sprite={TROPHY} scale={5} />
      <div>
        <Eyebrow>Same company, same luck, one run each</Eyebrow>
        <h1 className="display text-4xl">Leaderboard</h1>
      </div>
    </div>
    <div className="flex flex-wrap gap-2" role="group" aria-label="Difficulty">
      {MODE_IDS.map((m) => (
        <button key={m} onClick={() => setMode(m)} aria-pressed={mode === m} data-testid={`board-${m}`}
          className={`frame px-3 py-2 text-left ${mode === m ? 'frame-hot bg-panel2' : 'hover:bg-panel2'}`}>
          <span className="pix text-[10px] uppercase text-dim">{MODES[m].name}</span>{' '}
          <span className="display">{MODES[m].title}</span>
        </button>
      ))}
    </div>
    <Panel title={`${MODES[mode].name} board · ${date}`} right={
      <div className="flex gap-1 text-sm" role="group" aria-label="Day">
        {(['today', 'yesterday'] as const).map((d) => (
          <button key={d} onClick={() => setDay(d)} aria-pressed={day === d} className={`pix px-2 py-1 text-[11px] uppercase ${day === d ? 'bg-panel2 text-accent' : 'text-dim'}`}>
            {d === 'today' ? 'Today' : 'Yesterday'}
          </button>
        ))}
      </div>
    }>
      {error && <p className="text-sm text-danger">{error}</p>}
      {!error && !data && <p className="text-sm text-dim">Loading…</p>}
      {data && (
        <>
          <p className="mb-3 text-sm text-dim">
            {data.total} {data.total === 1 ? 'founder' : 'founders'} on the board.
            {data.you ? ` You are rank ${data.you.rank}, better than ${Math.round(data.you.percentile)}% of them.` : ''}
          </p>
          {data.top.length === 0 ? (
            <p className="text-sm">Nobody has finished this company yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-[11px] uppercase tracking-wider text-dim">
                    <th className="py-1 font-medium">#</th>
                    <th className="py-1 font-medium">Founder</th>
                    <th className="py-1 font-medium">Outcome</th>
                    <th className="py-1 text-right font-medium">Payout</th>
                    <th className="py-1 text-right font-medium">Peak MRR</th>
                  </tr>
                </thead>
                <tbody>
                  {data.top.map((row) => (
                    <tr key={`${row.rank}-${row.nickname}`} className={`border-t border-line ${row.you ? 'text-accent' : ''}`}>
                      <td className="num py-1">{row.rank}</td>
                      <td className="py-1">{row.nickname}</td>
                      <td className="py-1">{OUTCOME_LABEL[row.outcome] ?? row.outcome}{row.outcome === 'dead' ? ` (month ${row.month})` : ''}</td>
                      <td className="num py-1 text-right">{row.outcome === 'dead' ? '-' : usd(row.payout)}</td>
                      <td className="num py-1 text-right">{usd(row.peakMrr)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
      <Button kind="ghost" onClick={onHome} className="mt-4">Back home</Button>
    </Panel>
    <p className="text-sm text-dim">Anyone alive at the end ranks above anyone who died. The living rank by founder payout. The dead rank by how long they lasted, then by peak MRR. Every score is recomputed on the server from the full list of moves.</p>
    </div>
  );
}
