import { Suspense, lazy, useCallback, useEffect, useState } from 'react';
import { dailySeed, type Decision } from '../engine';
import { HomeScreen } from './screens/Home';
import { LeaderboardScreen } from './screens/Leaderboard';

const PlayScreen = lazy(() => import('./screens/Play').then((m) => ({ default: m.PlayScreen })));
const HowScreen = lazy(() => import('./screens/How').then((m) => ({ default: m.HowScreen })));
import { dailyDone, loadRun, randomPracticeSeed, saveRun, todayUtc, type SavedRun } from './storage';

type Route = 'home' | 'play' | 'leaderboard' | 'how';

const routeFromHash = (): Route => {
  const h = window.location.hash.replace(/^#\/?/, '');
  return (['play', 'leaderboard', 'how'] as const).find((r) => r === h) ?? 'home';
};

export function App() {
  const [route, setRoute] = useState<Route>(routeFromHash);
  const [run, setRun] = useState<SavedRun | null>(() => loadRun());

  useEffect(() => {
    const on = () => setRoute(routeFromHash());
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, []);

  const go = useCallback((r: Route) => {
    window.location.hash = r === 'home' ? '/' : `/${r}`;
    setRoute(r);
    window.scrollTo(0, 0);
  }, []);

  const start = (mode: 'daily' | 'practice') => {
    const today = todayUtc();
    const seed = mode === 'daily' ? dailySeed(today) : randomPracticeSeed();
    // A replay of today's company after the first finished run is practice.
    const next: SavedRun = { seed, mode: mode === 'daily' && dailyDone(today) ? 'practice' : mode, decisions: [] };
    saveRun(next);
    setRun(next);
    go('play');
  };

  const resume = () => go('play');

  const decide = (d: Decision) => {
    setRun((r) => {
      if (!r) return r;
      const next = { ...r, decisions: [...r.decisions, d] };
      saveRun(next);
      return next;
    });
  };

  const quit = () => {
    saveRun(null);
    setRun(null);
    go('home');
  };

  return (
    <div className="min-h-screen bg-ink text-fg">
      <header className="sticky top-0 z-30 border-b border-line bg-ink/95 backdrop-blur">
        <nav className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3" aria-label="Main">
          <button onClick={() => go('home')} className="flex items-center gap-2 font-semibold tracking-tight">
            <span className="num text-accent" aria-hidden="true">▁▃▅▂</span> Burn Rate
          </button>
          <div className="flex gap-1 text-sm">
            {run && route !== 'play' && <NavLink onClick={resume}>Resume</NavLink>}
            <NavLink onClick={() => go('leaderboard')} active={route === 'leaderboard'}>Leaderboard</NavLink>
            <NavLink onClick={() => go('how')} active={route === 'how'}>How it works</NavLink>
          </div>
        </nav>
      </header>
      <main className="mx-auto max-w-6xl px-4 py-6">
        <Suspense fallback={<p className="text-sm text-dim">Loading…</p>}>
        {route === 'home' && <HomeScreen onStart={start} run={run} onResume={resume} onLeaderboard={() => go('leaderboard')} onHow={() => go('how')} />}
        {route === 'play' && run && <PlayScreen run={run} onDecide={decide} onQuit={quit} onLeaderboard={() => go('leaderboard')} onPractice={() => start('practice')} />}
        {route === 'play' && !run && <HomeScreen onStart={start} run={run} onResume={resume} onLeaderboard={() => go('leaderboard')} onHow={() => go('how')} />}
        {route === 'leaderboard' && <LeaderboardScreen onHome={() => go('home')} />}
        {route === 'how' && <HowScreen />}
        </Suspense>
      </main>
      <footer className="mx-auto max-w-6xl px-4 pb-10 pt-4 text-xs text-dim">
        Burn Rate is a game. The companies, investors and numbers are made up. The model behind them is real.
      </footer>
    </div>
  );
}

function NavLink({ children, onClick, active }: { children: React.ReactNode; onClick: () => void; active?: boolean }) {
  return (
    <button onClick={onClick} className={`rounded px-2 py-1 hover:bg-panel2 ${active ? 'text-accent' : 'text-dim'}`}>
      {children}
    </button>
  );
}
