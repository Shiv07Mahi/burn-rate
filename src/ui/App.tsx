import { Suspense, lazy, useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { DEFAULT_CONFIG, LEVEL_BY_ID, MAX_STARS, dailySeed, isConfig, isoWeek, levelSeed, playGame, totalStars, weeklyConfig, weeklySeed, type Decision, type GameConfig } from '../engine';
import { FeedbackModal } from './components/Feedback';
import { AccountModal } from './components/Account';
import { Briefing, markBriefed, wasBriefed } from './components/Learn';
import type { StartKind } from './components/ModePicker';
import { HomeScreen } from './screens/Home';
import { FLAME } from './pixel/sprites';
import { SpriteIcon } from './pixel/scenes';
import { setSound, useSound } from './sound';
import { startMusic, stopMusic, setMusicTheme } from './music';
import { THEMES, THEME_INFO, syncOnLoad, updateProgress, useAccount, useProgress, type Theme } from './progress';
import { dailyDone, loadRun, randomPracticeSeed, saveRun, todayUtc, type SavedRun } from './storage';

// After a new deploy, an open page can ask for a screen file that no longer exists.
// Reload once to pick up the new files instead of showing a blank page.
const load = <T,>(f: () => Promise<T>) => () =>
  f().then((m) => {
    sessionStorage.removeItem('burnrate:reloaded');
    return m;
  }, (err) => {
    const key = 'burnrate:reloaded';
    if (!sessionStorage.getItem(key)) {
      sessionStorage.setItem(key, '1');
      window.location.reload();
      return new Promise<T>(() => {});
    }
    throw err;
  });
const PlayScreen = lazy(load(() => import('./screens/Play').then((m) => ({ default: m.PlayScreen }))));
const EngineScreen = lazy(load(() => import('./screens/How').then((m) => ({ default: m.HowScreen }))));
const AboutScreen = lazy(load(() => import('./screens/About').then((m) => ({ default: m.AboutScreen }))));
const HistoryScreen = lazy(load(() => import('./screens/History').then((m) => ({ default: m.HistoryScreen }))));
const MechanicsScreen = lazy(load(() => import('./screens/Mechanics').then((m) => ({ default: m.MechanicsScreen }))));
const GuideScreen = lazy(load(() => import('./screens/Guide').then((m) => ({ default: m.GuideScreen }))));
const InboxScreen = lazy(load(() => import('./screens/Inbox').then((m) => ({ default: m.InboxScreen }))));
const CampaignScreen = lazy(load(() => import('./screens/Campaign').then((m) => ({ default: m.CampaignScreen }))));
const ExpertScreen = lazy(load(() => import('./screens/Expert').then((m) => ({ default: m.ExpertScreen }))));

export type Route = 'home' | 'play' | 'campaign' | 'history' | 'engine' | 'mechanics' | 'guide' | 'about' | 'expert' | 'inbox';
const ROUTES: Route[] = ['play', 'campaign', 'history', 'engine', 'mechanics', 'guide', 'about', 'expert', 'inbox'];

/** A challenge from a friend: the same company, and a score to beat. */
export interface ChallengeLink {
  seed: string;
  config: GameConfig;
  payout: number;
  name: string;
  outcome: string;
}

function parseHash(): { route: Route; challenge: ChallengeLink | null } {
  const raw = window.location.hash.replace(/^#\/?/, '');
  const [path, query = ''] = raw.split('?');
  if (path === 'c') {
    const q = new URLSearchParams(query);
    try {
      const config = JSON.parse(atob(q.get('k') ?? '')) as unknown;
      const seed = q.get('s') ?? '';
      if (isConfig(config) && /^[a-z0-9|_-]{4,64}$/i.test(seed)) {
        return { route: 'home', challenge: { seed, config, payout: Math.max(0, Number(q.get('p')) || 0), name: (q.get('n') ?? 'A friend').slice(0, 16), outcome: (q.get('o') ?? '').slice(0, 12) } };
      }
    } catch {
      /* a broken link just opens the home page */
    }
    return { route: 'home', challenge: null };
  }
  if (path === 'how') return { route: 'engine', challenge: null };
  return { route: ROUTES.find((r) => r === path) ?? 'home', challenge: null };
}

export function App() {
  const [{ route, challenge: initialChallenge }, setNav] = useState(parseHash);
  const [challenge, setChallenge] = useState<ChallengeLink | null>(initialChallenge);
  const [run, setRun] = useState<SavedRun | null>(() => loadRun());
  // A finished run stays saved so its result screen can reopen, but it is not resumable.
  const runOver = useMemo(() => (run ? playGame(run.seed, run.decisions, run.config ?? DEFAULT_CONFIG).final.over : false), [run]);
  const live = run && !runOver;
  const sound = useSound();
  const progress = useProgress();
  const account = useAccount();
  const [accountOpen, setAccountOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [feedbackOpen, setFeedbackOpen] = useState(false);
  // The 5-step tutorial shows once, on the first page load.
  const [tutorial, setTutorial] = useState(() => !wasBriefed());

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

  useEffect(() => {
    const on = () => {
      const next = parseHash();
      setNav(next);
      if (next.challenge) setChallenge(next.challenge);
    };
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, []);

  useEffect(() => {
    const titles: Record<Route, string> = {
      home: 'Burn Rate', play: 'Burn Rate · Play', campaign: 'Burn Rate · Campaign', history: 'Burn Rate · Your history', engine: 'Burn Rate · The engine',
      mechanics: 'Burn Rate · Mechanics', guide: 'Burn Rate · Understand the game', about: 'Burn Rate · About', expert: 'Burn Rate · Watch the expert', inbox: 'Burn Rate · Feedback inbox',
    };
    document.title = titles[route];
  }, [route]);

  const go = useCallback((r: Route) => {
    window.location.hash = r === 'home' ? '/' : `/${r}`;
    setNav({ route: r, challenge: null });
    window.scrollTo(0, 0);
  }, []);

  const toggleMusic = () => {
    if (progress.music) stopMusic();
    else startMusic(progress.theme);
    updateProgress({ music: !progress.music });
  };
  const setTheme = (t: Theme) => {
    updateProgress({ theme: t });
    if (progress.music) {
      stopMusic();
      startMusic(t);
    }
  };

  const begin = (next: SavedRun) => {
    saveRun(next);
    setRun(next);
    go('play');
  };

  const start = (kind: StartKind, config: GameConfig = DEFAULT_CONFIG) => {
    const today = todayUtc();
    if (kind === 'weekly') {
      const week = isoWeek(today);
      begin({ seed: weeklySeed(week), mode: 'weekly', config: weeklyConfig(week), decisions: [] });
      return;
    }
    const seed = kind === 'daily' ? dailySeed(today) : randomPracticeSeed();
    begin({ seed, mode: kind === 'daily' && dailyDone(today, config.mode) ? 'practice' : kind, config, decisions: [] });
  };

  /** A fresh company for one try at a campaign level. */
  const startLevel = (id: string) => {
    const level = LEVEL_BY_ID[id];
    if (!level) return;
    begin({ seed: levelSeed(id, randomPracticeSeed().slice(9)), mode: 'campaign', config: { ...level.config }, decisions: [] });
  };

  const acceptChallenge = (c: ChallengeLink) => {
    begin({ seed: c.seed, mode: 'challenge', config: c.config, decisions: [], target: { payout: c.payout, name: c.name } });
    setChallenge(null);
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

  const stars = totalStars(progress.levels ?? {});
  const home = <HomeScreen onCampaign={() => go('campaign')} onStart={start} run={live ? run : null} onResume={() => go('play')} onGo={go} challenge={challenge} onChallenge={acceptChallenge} onDismissChallenge={() => setChallenge(null)} />;

  return (
    <div className="min-h-screen bg-ink text-fg">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50 focus:bg-accent focus:px-3 focus:py-2 focus:text-ink">Skip to content</a>
      <header className="sticky top-0 z-40 border-b-4 border-line bg-ink/95 backdrop-blur">
        <nav className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-3 gap-y-2 px-4 py-3" aria-label="Main">
          <button onClick={() => go('home')} className="flex items-center gap-2" aria-label="Burn Rate home">
            <SpriteIcon sprite={FLAME[0]} scale={3} />
            <span className="display text-xl tracking-wide">BURN<span className="text-fire">RATE</span></span>
          </button>
          <div className="flex items-center gap-2 md:hidden">
            <button onClick={toggleMusic} aria-pressed={progress.music} aria-label={progress.music ? 'Music on' : 'Music off'} title="Music"
              className={`pix grid h-10 w-10 place-items-center bg-panel2 text-sm ${progress.music ? 'text-accent' : 'text-dim'}`}>
              ♫
            </button>
            <button onClick={() => setMenuOpen((o) => !o)} aria-expanded={menuOpen} aria-controls="phone-menu" data-testid="menu-open"
              className="pix h-10 bg-panel2 px-3 text-[11px] uppercase text-fg">
              {menuOpen ? '✕ Close' : '☰ Menu'}
            </button>
          </div>
          <div className="hidden flex-wrap items-center gap-1 sm:gap-2 md:flex">
            <NavLink onClick={() => (live ? go('play') : go('home'))} active={route === 'play'}>{live ? 'Resume' : 'Play'}</NavLink>
            <NavLink onClick={() => go('campaign')} active={route === 'campaign'} testId="nav-campaign">Campaign <span className="text-warn">★{stars}</span></NavLink>
            <NavLink onClick={() => go('history')} active={route === 'history'}>History</NavLink>
            <NavLink onClick={() => go('engine')} active={route === 'engine'}>Engine</NavLink>
            <NavLink onClick={() => go('mechanics')} active={route === 'mechanics'} testId="nav-mechanics">Mechanics</NavLink>
            <NavLink onClick={() => setFeedbackOpen(true)} testId="nav-feedback">Feedback</NavLink>
            <NavLink onClick={() => go('guide')} active={route === 'guide'} testId="nav-guide">Understand the game</NavLink>
            <NavLink onClick={() => go('about')} active={route === 'about'}>About</NavLink>
            <label className="sr-only" htmlFor="theme">Theme</label>
            <select id="theme" value={progress.theme} onChange={(e) => setTheme(e.target.value as Theme)} data-testid="theme-select" title="Theme"
              className="pix ml-1 bg-panel2 px-2 py-1 text-[10px] uppercase text-dim hover:text-fg">
              {THEMES.map((t) => <option key={t} value={t}>{THEME_INFO[t].name}</option>)}
            </select>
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
        {menuOpen && (
          <div id="phone-menu" className="border-t-2 border-line bg-ink px-4 pb-4 pt-2 md:hidden">
            <div className="grid grid-cols-2 gap-2">
              {([
                [live ? 'Resume' : 'Play', () => (live ? go('play') : go('home')), route === 'play' || route === 'home'],
                [`Campaign ★${stars}/${MAX_STARS}`, () => go('campaign'), route === 'campaign'],
                ['History', () => go('history'), route === 'history'],
                ['Understand the game', () => go('guide'), route === 'guide'],
                ['Mechanics', () => go('mechanics'), route === 'mechanics'],
                ['Feedback', () => setFeedbackOpen(true), false],
                ['Engine', () => go('engine'), route === 'engine'],
                ['About', () => go('about'), route === 'about'],
              ] as Array<[string, () => void, boolean]>).map(([label, f, on]) => (
                <button key={label} onClick={() => { f(); setMenuOpen(false); }} aria-current={on ? 'page' : undefined}
                  className={`pix min-h-11 bg-panel2 px-3 py-2 text-left text-[11px] uppercase ${on ? 'text-accent' : 'text-fg'}`}>
                  {label}
                </button>
              ))}
            </div>
            <div className="mt-3 grid grid-cols-[1fr_auto_auto] gap-2">
              <label className="sr-only" htmlFor="theme-m">Theme</label>
              <select id="theme-m" value={progress.theme} onChange={(e) => setTheme(e.target.value as Theme)} title="Theme"
                className="pix min-h-11 bg-panel2 px-3 text-[11px] uppercase text-fg">
                {THEMES.map((t) => <option key={t} value={t}>Theme: {THEME_INFO[t].name}</option>)}
              </select>
              <button onClick={() => setSound(!sound)} aria-pressed={sound} aria-label={sound ? 'Sound effects on' : 'Sound effects off'}
                className={`pix min-h-11 bg-panel2 px-3 text-[11px] uppercase ${sound ? 'text-accent' : 'text-dim'}`}>
                ♪ {sound ? 'On' : 'Off'}
              </button>
              <button onClick={() => { setAccountOpen(true); setMenuOpen(false); }}
                className="pix min-h-11 bg-panel2 px-3 text-[11px] uppercase text-fg">
                {account ? account.username : 'Sign in'}
              </button>
            </div>
          </div>
        )}
      </header>
      <main id="main" className="mx-auto max-w-6xl px-4 py-6">
        <Suspense fallback={<p className="pix text-sm text-dim">Loading…</p>}>
          {route === 'home' && home}
          {route === 'play' && (run ? (
            <PlayScreen run={run} onDecide={decide} onQuit={quit} onHistory={() => go('history')} onExpert={() => go('expert')}
              onPractice={() => (run.config?.level ? startLevel(run.config.level) : start('practice', { ...(run.config ?? DEFAULT_CONFIG) }))}
              onLevel={startLevel} onCampaign={() => { saveRun(null); setRun(null); go('campaign'); }} />
          ) : home)}
          {route === 'campaign' && <CampaignScreen onStart={startLevel} />}
          {route === 'history' && <HistoryScreen onPlay={() => go('home')} onReplay={(e) => begin({ seed: e.seed, mode: 'practice', config: e.config ?? DEFAULT_CONFIG, decisions: [] })} />}
          {route === 'engine' && <EngineScreen />}
          {route === 'mechanics' && <MechanicsScreen />}
          {route === 'guide' && <GuideScreen onPlay={() => go('home')} />}
          {route === 'about' && <AboutScreen onPlay={() => go('home')} />}
          {route === 'expert' && <ExpertScreen onPlay={() => go('home')} />}
          {route === 'inbox' && <InboxScreen />}
        </Suspense>
      </main>
      {tutorial && <Briefing onDone={() => { markBriefed(); setTutorial(false); }} />}
      {accountOpen && <AccountModal onClose={() => setAccountOpen(false)} />}
      {feedbackOpen && (
        <FeedbackModal onClose={() => setFeedbackOpen(false)}
          ctx={{ page: route, theme: progress.theme, mode: route === 'play' && run ? (run.config ?? DEFAULT_CONFIG).mode : undefined, month: route === 'play' && run ? run.decisions.length + 1 : undefined }} />
      )}
      <Footer go={go} onFeedback={() => setFeedbackOpen(true)} />
    </div>
  );
}

function NavLink({ children, onClick, active, className = '', testId }: { children: ReactNode; onClick: () => void; active?: boolean; className?: string; testId?: string }) {
  return (
    <button onClick={onClick} aria-current={active ? 'page' : undefined} data-testid={testId}
      className={`pix px-2 py-1 text-[11px] uppercase sm:text-xs ${active ? 'bg-panel2 text-accent' : 'text-dim hover:text-fg'} ${className}`}>
      {children}
    </button>
  );
}

function Footer({ go, onFeedback }: { go: (r: Route) => void; onFeedback: () => void }) {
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
            <li><button className="hover:text-accent" onClick={() => go('home')}>Play</button></li>
            <li><button className="hover:text-accent" onClick={() => go('campaign')}>Campaign</button></li>
            <li><button className="hover:text-accent" onClick={() => go('history')}>Your history</button></li>
            <li><button className="hover:text-accent" onClick={() => go('expert')}>Watch the expert</button></li>
            <li><button className="hover:text-accent" onClick={() => go('guide')}>Understand the game</button></li>
            <li><button className="hover:text-accent" onClick={() => go('mechanics')}>Every mechanic</button></li>
            <li><button className="hover:text-accent" onClick={onFeedback}>Report a bug or leave a review</button></li>
            <li><button className="hover:text-accent" onClick={() => go('engine')}>How the engine works</button></li>
          </ul>
        </div>
        <div>
          <div className="pix text-[11px] uppercase text-dim">Built by</div>
          <ul className="mt-2 grid gap-1 text-sm">
            <li><button className="hover:text-accent" onClick={() => go('about')}>Shiv Mehendiratta</button></li>
            <li><a className="hover:text-accent" href="https://www.linkedin.com/in/shiv-m-7025153b5" target="_blank" rel="noreferrer">↗ LinkedIn</a></li>
            <li><a className="hover:text-accent" href="https://github.com/Shiv07Mahi/burn-rate" target="_blank" rel="noreferrer">↗ Source on GitHub</a></li>
          </ul>
        </div>
      </div>
      <div className="mx-auto max-w-6xl px-4 pb-8 text-xs text-dim">A game, not financial advice.</div>
    </footer>
  );
}
