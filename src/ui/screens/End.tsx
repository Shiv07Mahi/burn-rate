import { useEffect, useMemo, useState } from 'react';
import { costliestDecision, finalize, seedDate, shareText, type CostliestDecision, type PlayedGame } from '../../engine';
import { submitRun } from '../api';
import { CashChart } from '../components/Charts';
import { Num } from '../components/Num';
import { Button, Panel } from '../components/Panel';
import { WaterfallBar } from '../components/WaterfallBar';
import { usd } from '../format';
import { deviceId, loadNickname, loadSubmitted, markDailyDone, saveNickname, saveSubmitted, type SavedRun, type SubmittedInfo } from '../storage';

const OUTCOME: Record<string, { title: string; tone: string }> = {
  dead: { title: 'Out of cash', tone: 'text-danger' },
  acquired: { title: 'Acquired', tone: 'text-accent' },
  zombie: { title: 'Zombie', tone: 'text-warn' },
  survivor: { title: 'Survived 36 months', tone: 'text-accent' },
};

export function EndScreen({ run, played, onLeaderboard, onPractice, onHome }: {
  run: SavedRun; played: PlayedGame; onLeaderboard: () => void; onPractice: () => void; onHome: () => void;
}) {
  const s = played.final;
  const r = useMemo(() => finalize(s), [s]);
  const date = seedDate(run.seed);
  const ranked = run.mode === 'daily' && !!date;
  const [costly, setCostly] = useState<CostliestDecision | null | 'loading'>('loading');
  const [submitted, setSubmitted] = useState<SubmittedInfo | null>(() => (ranked && date ? loadSubmitted(date) : null));
  const [nick, setNick] = useState(loadNickname());
  const [status, setStatus] = useState<string>('');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (ranked && date) markDailyDone(date);
  }, [ranked, date]);

  useEffect(() => {
    const id = window.setTimeout(() => setCostly(costliestDecision(played, run.decisions)), 30);
    return () => window.clearTimeout(id);
  }, [played, run.decisions]);

  const share = shareText(s, r, { url: window.location.origin, percentile: submitted?.percentile });
  const o = OUTCOME[r.outcome];

  const submit = async () => {
    if (!/^[A-Za-z0-9_]{3,16}$/.test(nick)) {
      setStatus('Nicknames are 3 to 16 letters, numbers or underscores.');
      return;
    }
    saveNickname(nick);
    setStatus('Submitting. The server replays your whole game to check the score.');
    try {
      const res = await submitRun({ seed: run.seed, decisions: run.decisions, nickname: nick, deviceId: deviceId() });
      if (!res.ok) {
        setStatus(res.error ?? 'Submit failed.');
        return;
      }
      const info = { rank: res.rank, total: res.total, percentile: res.percentile };
      setSubmitted(info);
      if (date) saveSubmitted(date, info);
      setStatus(res.alreadySubmitted ? 'This device already has a run on today\'s board. That first run counts.' : '');
    } catch {
      setStatus('Could not reach the leaderboard. Your result is saved on this device.');
    }
  };

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(share);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div className="grid gap-4" data-testid="end-screen">
      <Panel>
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <div className="text-sm text-dim">{s.company.name} · {ranked ? `Daily run ${date}` : 'Practice'}</div>
            <h1 className={`text-3xl font-bold ${o.tone}`} data-testid="outcome">{o.title}</h1>
            <p className="mt-1 text-sm text-dim">
              {r.outcome === 'dead' && `Ran out of cash in month ${r.deathMonth}. Peak MRR ${usd(r.peakMrr)}.`}
              {r.outcome === 'acquired' && `Sold in month ${r.monthsSurvived + 1} for ${usd(r.exitValue)}.`}
              {r.outcome === 'zombie' && 'Alive, but ARR grew less than 2x. Valued at 3 x ARR.'}
              {r.outcome === 'survivor' && 'Valued as if raising a Series A on your last 3 months.'}
            </p>
          </div>
          <div className="grid grid-cols-3 gap-6">
            <Num label="Exit value" value={usd(r.exitValue)} />
            <Num label="Final MRR" value={usd(r.finalMrr)} />
            <Num label="Your payout" value={usd(r.founderPayout)} big className={r.founderPayout > 0 ? 'text-accent' : 'text-danger'} />
          </div>
        </div>
      </Panel>

      <div className="grid gap-4 lg:grid-cols-2">
        <Panel title="The costliest decision">
          {costly === 'loading' && <p className="text-sm text-dim">Replaying your game with every other pair of moves you were offered…</p>}
          {costly === null && <p className="text-sm">No single different pair of moves would have done better. Clean game.</p>}
          {costly && costly !== 'loading' && (
            <div data-testid="costliest">
              <p className="text-lg">{costly.text}</p>
              {r.outcome === 'dead' && costly.lastSavableMonth && (
                <p className="mt-2 text-sm text-dim">The last month one different decision could still have saved the company was month {costly.lastSavableMonth}. After that it was already dead, even though the cash lasted until month {r.deathMonth}.</p>
              )}
            </div>
          )}
        </Panel>
        <Panel title="Exit waterfall">
          {r.exitValue > 0 ? <WaterfallBar w={r.waterfall} /> : <p className="text-sm text-dim">No exit. Everyone gets nothing.</p>}
        </Panel>
      </div>

      <Panel title="Cash and MRR"><CashChart history={s.history} height={240} /></Panel>

      <div className="grid gap-4 lg:grid-cols-2">
        <Panel title="Share">
          <pre className="num whitespace-pre-wrap rounded border border-line bg-ink p-3 text-sm" data-testid="share-text">{share}</pre>
          <Button onClick={copy} className="mt-3" kind="ghost">{copied ? 'Copied' : 'Copy result'}</Button>
        </Panel>
        <Panel title="Leaderboard">
          {!ranked && <p className="text-sm text-dim">Practice runs are never ranked. Today's company goes on the board the first time you finish it.</p>}
          {ranked && submitted && (
            <p className="text-lg">Rank <span className="num text-accent">{submitted.rank}</span> of <span className="num">{submitted.total}</span> today. Top <span className="num">{Math.max(1, Math.round(100 - submitted.percentile))}%</span>.</p>
          )}
          {ranked && !submitted && (
            <form className="flex flex-wrap gap-2" onSubmit={(e) => { e.preventDefault(); void submit(); }}>
              <label className="sr-only" htmlFor="nick">Nickname</label>
              <input id="nick" value={nick} onChange={(e) => setNick(e.target.value)} placeholder="nickname" maxLength={16}
                className="num w-48 rounded-md border border-line bg-ink px-3 py-2 text-sm" />
              <Button type="submit" testId="submit-score">Submit to today's board</Button>
            </form>
          )}
          {status && <p className="mt-2 text-sm text-dim">{status}</p>}
          <div className="mt-4 flex flex-wrap gap-2">
            <Button kind="ghost" onClick={onLeaderboard}>View leaderboard</Button>
            <Button kind="ghost" onClick={onPractice}>Play practice</Button>
            <Button kind="ghost" onClick={onHome}>Home</Button>
          </div>
        </Panel>
      </div>
    </div>
  );
}
