import { useEffect, useMemo, useState } from 'react';
import { BADGES, MODES, costliestDecision, earnedBadges, finalize, mrrOf, rivalName, seedDate, shareText, type CostliestDecision, type PlayedGame } from '../../engine';
import { HARD_UNLOCK_PAYOUT, recordFinish, useAccount } from '../progress';
import { submitRun } from '../api';
import { CashChart } from '../components/Charts';
import { Button, Eyebrow, Frame, Num } from '../components/ui';
import { WaterfallBar } from '../components/WaterfallBar';
import { usd } from '../format';
import { SpriteIcon } from '../pixel/scenes';
import { HANDSHAKE, TOMBSTONE, TROPHY, ZOMBIE, type Sprite } from '../pixel/sprites';
import { deviceId, loadNickname, loadSubmitted, markDailyDone, saveNickname, saveSubmitted, type SavedRun, type SubmittedInfo } from '../storage';

const OUTCOME: Record<string, { title: string; tone: string; sprite: Sprite; line: string }> = {
  dead: { title: 'Out of cash', tone: 'text-danger', sprite: TOMBSTONE, line: 'The fuse burned out.' },
  acquired: { title: 'Acquired', tone: 'text-accent', sprite: HANDSHAKE, line: 'You sold the company.' },
  zombie: { title: 'Zombie', tone: 'text-warn', sprite: ZOMBIE, line: 'Alive, but barely grew.' },
  survivor: { title: 'You made it', tone: 'text-accent', sprite: TROPHY, line: '36 months. Still standing.' },
  fired: { title: 'Fired', tone: 'text-danger', sprite: TOMBSTONE, line: 'Your board fired you as CEO.' },
};

export function EndScreen({ run, played, onLeaderboard, onPractice, onHome }: {
  run: SavedRun; played: PlayedGame; onLeaderboard: () => void; onPractice: () => void; onHome: () => void;
}) {
  const s = played.final;
  const r = useMemo(() => finalize(s), [s]);
  const badges = useMemo(() => earnedBadges(s, r), [s, r]);
  const date = seedDate(run.seed);
  const mode = s.config.mode;
  const ranked = run.mode === 'daily' && !!date;
  const account = useAccount();
  const [unlocked, setUnlocked] = useState(false);
  const [costly, setCostly] = useState<CostliestDecision | null | 'loading'>('loading');
  const [submitted, setSubmitted] = useState<SubmittedInfo | null>(() => (ranked && date ? loadSubmitted(date, mode) : null));
  const [nick, setNick] = useState(loadNickname());
  const [status, setStatus] = useState<string>('');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (ranked && date) markDailyDone(date, mode);
  }, [ranked, date, mode]);

  // Count each finished game once, even if this screen renders again.
  useEffect(() => {
    const key = `burnrate:recorded:${run.seed}:${mode}:${run.decisions.length}`;
    try {
      if (localStorage.getItem(key)) return;
      localStorage.setItem(key, '1');
    } catch {
      /* ignore */
    }
    setUnlocked(recordFinish(mode, r.founderPayout, badges.map((b) => b.id)));
  }, [run.seed, run.decisions.length, mode, r.founderPayout, badges]);

  useEffect(() => {
    const id = window.setTimeout(() => setCostly(costliestDecision(played, run.decisions)), 30);
    return () => window.clearTimeout(id);
  }, [played, run.decisions]);

  const share = shareText(s, r, { url: window.location.origin, percentile: submitted?.percentile });
  const o = OUTCOME[r.outcome];

  const submit = async () => {
    if (!account && !/^[A-Za-z0-9_]{3,16}$/.test(nick)) {
      setStatus('Nicknames are 3 to 16 letters, numbers or underscores.');
      return;
    }
    if (account) {
      /* the server uses your account name */
    } else saveNickname(nick);
    setStatus('Submitting. The server replays your whole game to check the score.');
    try {
      const res = await submitRun({ seed: run.seed, mode, decisions: run.decisions, nickname: account?.username ?? nick, deviceId: deviceId() });
      if (!res.ok) {
        setStatus(res.error ?? 'Submit failed.');
        return;
      }
      const info = { rank: res.rank, total: res.total, percentile: res.percentile };
      setSubmitted(info);
      if (date) saveSubmitted(date, info, mode);
      setStatus(res.alreadySubmitted ? `${account ? 'Your account' : 'This device'} already has a run on today's ${MODES[mode].name} board. That first run counts.` : '');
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
    <div className="grid gap-5" data-testid="end-screen">
      <Frame hot={r.outcome === 'dead' ? 'fire' : 'accent'}>
        <div className="grid items-center gap-6 md:grid-cols-[auto_1fr_auto]">
          <div className="justify-self-center bg-panel2 p-4"><SpriteIcon sprite={o.sprite} scale={8} label={o.title} /></div>
          <div>
            <Eyebrow>{s.company.name} · {MODES[mode].name} · {ranked ? `Daily run ${date}` : 'Practice'}</Eyebrow>
            <h1 className={`display mt-1 text-5xl ${o.tone}`} data-testid="outcome">{o.title}</h1>
            <p className="mt-2 text-dim">
              {o.line}{' '}
              {r.outcome === 'dead' && `You ran out of cash in month ${r.deathMonth}. Peak MRR was ${usd(r.peakMrr)}.`}
              {r.outcome === 'acquired' && `The deal closed in month ${r.monthsSurvived + 1} at ${usd(r.exitValue)}.`}
              {r.outcome === 'fired' && `You missed two board targets. The company was sold off at 3x ARR, ${usd(r.exitValue)}, and you keep your shares.`}
              {r.outcome === 'zombie' && 'ARR grew less than 2x, so the company is valued at 3x ARR.'}
              {r.outcome === 'survivor' && 'Valued as if you raised a Series A on your last 3 months.'}
            </p>
          </div>
          <div className="grid grid-cols-3 gap-5 md:grid-cols-1">
            <Num label="Your payout" value={usd(r.founderPayout)} big className={r.founderPayout > 0 ? 'text-accent' : 'text-danger'} tip="What you personally walk away with after debt and every investor's preference." />
            <Num label="Exit value" value={usd(r.exitValue)} />
            <Num label="Final MRR" value={usd(r.finalMrr)} />
          </div>
        </div>
      </Frame>

      {unlocked && (
        <Frame hot="accent">
          <p className="display text-2xl text-accent">Hard mode unlocked</p>
          <p className="mt-1 text-sm text-dim">You took home {usd(r.founderPayout)} on Medium, past the {usd(HARD_UNLOCK_PAYOUT)} bar. Funding winter is open.</p>
        </Frame>
      )}

      {s.rival && <RivalResult played={played} />}

      <div className="grid gap-5 lg:grid-cols-2">
        <Frame title="The costliest decision" hot={costly && costly !== 'loading' ? 'fire' : undefined}>
          {costly === 'loading' && <p className="text-sm text-dim">Replaying your game with every other pair of moves you were offered…</p>}
          {costly === null && <p>No single different pair of moves would have done better. Clean game.</p>}
          {costly && costly !== 'loading' && (
            <div data-testid="costliest">
              <p className="display text-xl leading-snug">{costly.text}</p>
              {r.outcome === 'dead' && costly.lastSavableMonth && (
                <p className="mt-3 text-sm text-dim">The last month one different decision could still have saved the company was month {costly.lastSavableMonth}. After that it was already dead, even though the cash lasted until month {r.deathMonth}.</p>
              )}
            </div>
          )}
        </Frame>
        <Frame title="Exit waterfall · who gets paid first">
          {r.exitValue > 0 ? <WaterfallBar w={r.waterfall} /> : <p className="text-sm text-dim">No exit, so nobody gets anything.</p>}
        </Frame>
      </div>

      <Frame title={`Badges · ${badges.length} of ${BADGES.length}`}>
        <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
          {BADGES.map((b) => {
            const got = badges.some((x) => x.id === b.id);
            return (
              <li key={b.id} className={`p-2 ${got ? 'bg-panel2' : 'opacity-40'}`}>
                <div className={`pix text-[11px] uppercase ${got ? 'text-accent' : 'text-dim'}`}>{got ? '★ ' : '☆ '}{b.name}</div>
                <div className="text-xs text-dim">{b.text}</div>
              </li>
            );
          })}
        </ul>
      </Frame>

      <Frame title="Cash and MRR, month by month"><CashChart history={s.history} height={240} /></Frame>

      <div className="grid gap-5 lg:grid-cols-2">
        <Frame title="Share it">
          <pre className="num whitespace-pre-wrap bg-ink p-3 text-sm" data-testid="share-text">{share}</pre>
          <Button onClick={copy} className="mt-4" kind="ghost">{copied ? 'Copied' : 'Copy result'}</Button>
        </Frame>
        <Frame title="Leaderboard">
          {!ranked && <p className="text-sm text-dim">Practice runs are never ranked. Today's company goes on the board the first time you finish it.</p>}
          {ranked && submitted && (
            <p className="display text-2xl">Rank <span className="text-accent">{submitted.rank}</span> of {submitted.total}. Top {Math.max(1, Math.round(100 - submitted.percentile))}%.</p>
          )}
          {ranked && !submitted && (
            <form className="flex flex-wrap gap-3" onSubmit={(e) => { e.preventDefault(); void submit(); }}>
              {account ? (
                <span className="self-center text-sm">Submitting as <b>{account.username}</b></span>
              ) : (
                <>
                  <label className="sr-only" htmlFor="nick">Nickname</label>
                  <input id="nick" value={nick} onChange={(e) => setNick(e.target.value)} placeholder="nickname" maxLength={16}
                    className="num w-48 border-2 border-line bg-ink px-3 py-2 text-base" />
                </>
              )}
              <Button type="submit" testId="submit-score">Submit score</Button>
            </form>
          )}
          {status && <p className="mt-3 text-sm text-dim">{status}</p>}
          <div className="mt-5 flex flex-wrap gap-3">
            <Button kind="ghost" onClick={onLeaderboard}>Leaderboard</Button>
            <Button kind="ghost" onClick={onPractice}>Practice run</Button>
            <Button kind="ghost" onClick={onHome}>Home</Button>
          </div>
        </Frame>
      </div>
    </div>
  );
}

function RivalResult({ played }: { played: PlayedGame }) {
  const s = played.final;
  const r = s.rival!;
  const name = rivalName(s.seed);
  const yours = finalize(s);
  const theirs = finalize(r);
  const won = yours.founderPayout > theirs.founderPayout || (yours.outcome !== 'dead' && theirs.outcome === 'dead');
  return (
    <Frame title={`You vs ${name}`} hot={won ? 'accent' : 'fire'}>
      <p className={`display text-2xl ${won ? 'text-accent' : 'text-fire'}`}>{won ? `You beat ${name}.` : `${name} beat you.`}</p>
      <table className="num mt-3 w-full text-sm">
        <thead><tr className="text-dim"><th className="text-left font-normal" /><th className="text-right font-normal">You</th><th className="text-right font-normal">{name}</th></tr></thead>
        <tbody>
          <tr><td className="text-dim">Outcome</td><td className="text-right">{OUTCOME[yours.outcome].title}</td><td className="text-right">{OUTCOME[theirs.outcome].title}</td></tr>
          <tr><td className="text-dim">Final MRR</td><td className="text-right">{usd(mrrOf(s))}</td><td className="text-right">{usd(mrrOf(r))}</td></tr>
          <tr><td className="text-dim">Quality</td><td className="text-right">{Math.round(s.quality)}</td><td className="text-right">{Math.round(r.quality)}</td></tr>
          <tr><td className="text-dim">Founder payout</td><td className="text-right">{usd(yours.founderPayout)}</td><td className="text-right">{usd(theirs.founderPayout)}</td></tr>
        </tbody>
      </table>
    </Frame>
  );
}
