import { Suspense, lazy, useCallback, useEffect, useState, type ReactNode } from 'react';
import { DEFAULT_CONFIG, dailySeed, type Decision, type GameConfig } from '../engine';
import { AccountModal } from './components/Account';
import type { StartKind } from './components/ModePicker';
import { startMusic, stopMusic, setMusicTheme } from './music';
import { syncOnLoad, updateProgress, useAccount, useProgress } from './progress';
import { HomeScreen } from './screens/Home';
import { LeaderboardScreen } from './screens/Leaderboard';
import { FLAME } from './pixel/sprites';
import { SpriteIcon } from './pixel/scenes';
import { setSound, useSound } from './sound';
import { dailyDone, loadRun, randomPracticeSeed, saveRun, todayUtc, type SavedRun } from './storage';

const PlayScreen = lazy(() => import('./screens/Play').then((m) => ({ default: m.PlayScreen })));
const EngineScreen = lazy(() => import('./screens/How').then((m) => ({ default: m.HowScreen })));
const AboutScreen = lazy(() => import('./screens/About').then((m) => ({ default: m.AboutScreen })));

export type Route = 'home' | 'play' | 'leaderboard' | 'engine' | 'about';

const routeFromHash = (): Route => {
  const h = window.location.hash.replace(/^#\/?/, '');
  if (h === 'how') return 'engine';
  return (['play', 'leaderboard', 'engine', 'about'] as const).find((r) => r === h) ?? 'home';
};

export function App() {
  const [route, setRoute] = useState<Route>(routeFromHash);
  const [run, setRun] = useState<SavedRun | null>(() => loadRun());
  const sound = useSound();
  const progress = useProgress();
  const account = useAccount();
  const [accountOpen, setAccountOpen] = useState(false);

  useEffect(() => {
    void syncOnLoad();
  }, []);

  useEffect(() => {
    document.documentElement.dataset.theme = progress.theme;
    setMusicTheme(progress.theme);
  }, [progress.theme]);

  // Browsers only allow sound after a click, so a saved "music on" waits for the first one.
  useEffect(() => {
    if (!progress.music) return;
    const go = () => startMusic(progress.theme);
    window.addEventListener('pointerdown', go, { once: true });
    return () => window.removeEventListener('pointerdown', go);
  }, [progress.music, progress.theme]);

  const toggleMusic = () => {
    if (progress.music) stopMusic();
    else startMusic(progress.theme);
    updateProgress({ music: !progress.music });
  };
  const toggleTheme = () => {
    const next = progress.theme === 'pixel' ? 'future' : 'pixel';
    updateProgress({ theme: next });
    if (progress.music) {
      stopMusic();
      startMusic(next);
    }
  };

  useEffect(() => {
    const on = () => setRoute(routeFromHash());
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, []);

  useEffect(() => {
    const titles: Record<Route, string> = { home: 'Burn Rate', play: 'Burn Rate · Play', leaderboard: 'Burn Rate · Leaderboard', engine: 'Burn Rate · The engine', about: 'Burn Rate · About' };
    document.title = titles[route];
  }, [route]);

  const go = useCallback((r: Route) => {
    window.location.hash = r === 'home' ? '/' : `/${r}`;
    setRoute(r);
    window.scrollTo(0, 0);
  }, []);

  const start = (kind: StartKind, config: GameConfig = DEFAULT_CONFIG) => {
    const today = todayUtc();
    const seed = kind === 'daily' ? dailySeed(today) : randomPracticeSeed();
    const next: SavedRun = { seed, mode: kind === 'daily' && dailyDone(today, config.mode) ? 'practice' : kind, config, decisions: [] };
    saveRun(next);
    setRun(next);
    go('play');
  };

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

  const home = <HomeScreen onStart={start} run={run} onResume={() => go('play')} onGo={go} />;

  return (
    <div className="min-h-screen bg-ink text-fg">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50 focus:bg-accent focus:px-3 focus:py-2 focus:text-ink">Skip to content</a>
      <header className="sticky top-0 z-40 border-b-4 border-line bg-ink/95 backdrop-blur">
        <nav className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3" aria-label="Main">
          <button onClick={() => go('home')} className="flex items-center gap-2" aria-label="Burn Rate home">
            <SpriteIcon sprite={FLAME[0]} scale={3} />
            <span className="display text-xl tracking-wide">BURN<span className="text-fire">RATE</span></span>
          </button>
          <div className="flex items-center gap-1 sm:gap-2">
            <NavLink onClick={() => (run ? go('play') : go('home'))} active={route === 'play'}>{run ? 'Resume' : 'Play'}</NavLink>
            <NavLink onClick={() => go('leaderboard')} active={route === 'leaderboard'}>Board</NavLink>
            <NavLink onClick={() => go('engine')} active={route === 'engine'} className="hidden sm:inline-block">Engine</NavLink>
            <NavLink onClick={() => go('about')} active={route === 'about'}>About</NavLink>
            <button onClick={toggleTheme} aria-label={`Theme: ${progress.theme === 'pixel' ? 'Pixel' : 'Futuristic'}. Switch theme`} title="Switch theme" data-testid="theme-toggle"
              className="pix ml-1 bg-panel2 px-2 py-1 text-[10px] uppercase text-dim hover:text-fg">
              {progress.theme === 'pixel' ? '▦ Pixel' : '◇ Future'}
            </button>
            <button onClick={toggleMusic} aria-pressed={progress.music} aria-label={progress.music ? 'Music on' : 'Music off'} title="Music" data-testid="music-toggle"
              className={`pix bg-panel2 px-2 py-1 text-[10px] uppercase hover:text-fg ${progress.music ? 'text-accent' : 'text-dim'}`}>
              ♫
            </button>
            <button onClick={() => setSound(!sound)} aria-pressed={sound} aria-label={sound ? 'Sound effects on' : 'Sound effects off'} title="Sound effects"
              className={`pix bg-panel2 px-2 py-1 text-[10px] uppercase hover:text-fg ${sound ? 'text-accent' : 'text-dim'}`}>
              ♪
            </button>
            <button onClick={() => setAccountOpen(true)} data-testid="account-open" title={account ? `Signed in as ${account.username}` : 'Sign in'}
              className="pix bg-panel2 px-2 py-1 text-[10px] uppercase text-dim hover:text-fg">
              {account ? account.username : 'Sign in'}
            </button>
          </div>
        </nav>
      </header>
      <main id="main" className="mx-auto max-w-6xl px-4 py-6">
        <Suspense fallback={<p className="pix text-sm text-dim">Loading…</p>}>
          {route === 'home' && home}
          {route === 'play' && (run ? <PlayScreen run={run} onDecide={decide} onQuit={quit} onLeaderboard={() => go('leaderboard')} onPractice={() => start('practice', { ...(run.config ?? DEFAULT_CONFIG) })} /> : home)}
          {route === 'leaderboard' && <LeaderboardScreen onHome={() => go('home')} />}
          {route === 'engine' && <EngineScreen />}
          {route === 'about' && <AboutScreen onPlay={() => go('home')} />}
        </Suspense>
      </main>
      {accountOpen && <AccountModal onClose={() => setAccountOpen(false)} />}
      <Footer go={go} />
    </div>
  );
}

function NavLink({ children, onClick, active, className = '' }: { children: ReactNode; onClick: () => void; active?: boolean; className?: string }) {
  return (
    <button onClick={onClick} aria-current={active ? 'page' : undefined}
      className={`pix px-2 py-1 text-[11px] uppercase sm:text-xs ${active ? 'bg-panel2 text-accent' : 'text-dim hover:text-fg'} ${className}`}>
      {children}
    </button>
  );
}

function Footer({ go }: { go: (r: Route) => void }) {
  return (
    <footer className="mt-12 border-t-4 border-line">
      <div className="mx-auto grid max-w-6xl gap-8 px-4 py-10 sm:grid-cols-[2fr_1fr_1fr]">
        <div>
          <div className="display text-lg">BURN<span className="text-fire">RATE</span></div>
          <p className="mt-2 max-w-sm text-sm text-dim">A startup survival game on a real cash flow, cap table and exit waterfall engine. The companies are made up. The math is not.</p>
        </div>
        <div>
          <div className="pix text-[11px] uppercase text-dim">Game</div>
          <ul className="mt-2 grid gap-1 text-sm">
            <li><button className="hover:text-accent" onClick={() => go('play')}>Play</button></li>
            <li><button className="hover:text-accent" onClick={() => go('leaderboard')}>Leaderboard</button></li>
            <li><button className="hover:text-accent" onClick={() => go('engine')}>How the engine works</button></li>
          </ul>
        </div>
        <div>
          <div className="pix text-[11px] uppercase text-dim">Built by</div>
          <ul className="mt-2 grid gap-1 text-sm">
            <li><button className="hover:text-accent" onClick={() => go('about')}>Shiv Mehendiratta</button></li>
            <li><a className="hover:text-accent" href="https://www.linkedin.com/in/shiv-mehendiratta" target="_blank" rel="noreferrer">↗ LinkedIn</a></li>
            <li><a className="hover:text-accent" href="https://github.com/Shiv07Mahi/burn-rate" target="_blank" rel="noreferrer">↗ Source on GitHub</a></li>
          </ul>
        </div>
      </div>
      <div className="mx-auto max-w-6xl px-4 pb-8 text-xs text-dim">A game, not financial advice.</div>
    </footer>
  );
}
