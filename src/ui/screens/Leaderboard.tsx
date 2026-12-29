import { useEffect, useState } from 'react';
import { fetchLeaderboard, type LeaderboardResponse } from '../api';
import { Button, Panel } from '../components/Panel';
import { usd } from '../format';
import { deviceId, todayUtc, yesterdayUtc } from '../storage';

const OUTCOME_LABEL: Record<string, string> = { dead: 'Dead', acquired: 'Acquired', zombie: 'Zombie', survivor: 'Survived' };

export function LeaderboardScreen({ onHome }: { onHome: () => void }) {
  const [day, setDay] = useState<'today' | 'yesterday'>('today');
  const [data, setData] = useState<LeaderboardResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const date = day === 'today' ? todayUtc() : yesterdayUtc();

  useEffect(() => {
    let live = true;
    setData(null);
    setError(null);
    fetchLeaderboard(date, deviceId())
      .then((d) => live && setData(d))
      .catch((e: Error) => live && setError(e.message));
    return () => {
      live = false;
    };
  }, [date]);

  return (
    <Panel title={`Leaderboard · ${date}`} right={
      <div className="flex gap-1 text-sm" role="group" aria-label="Day">
        {(['today', 'yesterday'] as const).map((d) => (
          <button key={d} onClick={() => setDay(d)} aria-pressed={day === d} className={`rounded px-2 py-1 ${day === d ? 'bg-panel2 text-accent' : 'text-dim'}`}>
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
  );
}
