import { useState } from 'react';
import { ERAS, LEVELS, MAX_STARS, MODES, SECTORS, levelUnlocked, totalStars, type LevelDef } from '../../engine';
import levelStats from '../../level-stats.json';
import { useProgress } from '../progress';
import { Button, Eyebrow, Frame } from '../components/ui';
import { SpriteIcon } from '../pixel/scenes';
import { FLAME, TROPHY } from '../pixel/sprites';

/** Three stars, filled up to n. */
export function Stars({ n, size = 'text-base', label = true }: { n: number; size?: string; label?: boolean }) {
  return (
    <span className={`stars inline-flex gap-0.5 ${size}`} aria-label={label ? `${n} of 3 stars` : undefined} role={label ? 'img' : undefined}>
      {[0, 1, 2].map((i) => <span key={i} aria-hidden="true" className={i < n ? 'text-warn' : 'text-line'}>★</span>)}
    </span>
  );
}

const MODE_TONE: Record<string, string> = { easy: 'text-accent', medium: 'text-cyan', hard: 'text-fire', brutal: 'text-danger' };
const stats = levelStats as Record<string, number>;

/** The campaign map: ten levels in four chapters, each opened by the one before. */
export function CampaignScreen({ onStart }: { onStart: (id: string) => void }) {
  const progress = useProgress();
  const stars = progress.levels ?? {};
  const next = LEVELS.find((l, i) => levelUnlocked(stars, i + 1) && !(stars[l.id] >= 1)) ?? LEVELS[LEVELS.length - 1];
  const [pick, setPick] = useState<LevelDef>(next);
  const total = totalStars(stars);
  const chapters = [...new Set(LEVELS.map((l) => l.chapter))];

  return (
    <div className="grid gap-6" data-testid="campaign">
      <section className="grid items-end gap-4 md:grid-cols-[1fr_auto]">
        <div>
          <Eyebrow>Campaign · 10 levels</Eyebrow>
          <h1 className="display mt-2 text-4xl leading-none sm:text-5xl">From the garage <span className="text-fire">to the exit.</span></h1>
          <p className="mt-3 max-w-2xl text-dim">Each level teaches one idea, sets one goal and gives you a fresh company every try. Meet the goal for a star, beat the harder targets for three. Clearing a level opens the next.</p>
        </div>
        <Frame className="min-w-[220px]">
          <div className="pix text-[10px] uppercase text-dim">Your stars</div>
          <div className="display text-4xl"><span className="text-warn">★ {total}</span><span className="text-dim text-2xl"> / {MAX_STARS}</span></div>
          <div className="mt-2 h-2 bg-panel2"><div className="h-2 bg-warn" style={{ width: `${(total / MAX_STARS) * 100}%` }} /></div>
        </Frame>
      </section>

      <div className="grid gap-6 lg:grid-cols-[1.5fr_1fr]">
        <div className="grid content-start gap-5">
          {chapters.map((ch) => (
            <section key={ch}>
              <h2 className="pix mb-2 text-[11px] uppercase text-cyan">{ch}</h2>
              <ol className="level-track grid gap-3 sm:grid-cols-2">
                {LEVELS.filter((l) => l.chapter === ch).map((l) => {
                  const open = levelUnlocked(stars, l.n);
                  const got = stars[l.id] ?? 0;
                  const on = pick.id === l.id;
                  return (
                    <li key={l.id}>
                      <button onClick={() => setPick(l)} data-testid={`level-${l.id}`} aria-pressed={on} aria-label={`Level ${l.n}: ${l.name}${open ? `, ${got} of 3 stars` : ', locked'}`}
                        className={`level-node frame flex w-full items-center gap-3 p-3 text-left ${on ? 'frame-hot bg-panel2' : 'hover:bg-panel2'} ${open ? '' : 'opacity-55'}`}>
                        <span className={`display grid h-12 w-12 shrink-0 place-items-center text-2xl ${got ? 'bg-warn text-ink' : open ? 'bg-panel2 text-fg' : 'bg-ink text-dim'}`}>
                          {open ? l.n : '🔒'}
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="display block truncate text-lg leading-tight">{l.name}</span>
                          <span className="pix block text-[10px] uppercase text-dim">
                            <span className={MODE_TONE[l.config.mode]}>{MODES[l.config.mode].name}</span> · {l.months} months
                          </span>
                        </span>
                        <Stars n={got} />
                      </button>
                    </li>
                  );
                })}
              </ol>
            </section>
          ))}
        </div>

        <LevelCard level={pick} stars={stars[pick.id] ?? 0} open={levelUnlocked(stars, pick.n)} onStart={() => onStart(pick.id)} />
      </div>
    </div>
  );
}

function LevelCard({ level, stars, open, onStart }: { level: LevelDef; stars: number; open: boolean; onStart: () => void }) {
  const prev = LEVELS[level.n - 2];
  const rate = stats[level.id];
  return (
    <Frame hot={open ? 'accent' : undefined} className="self-start lg:sticky lg:top-24" >
      <div className="flex items-start justify-between gap-3">
        <div>
          <div className="pix text-[10px] uppercase text-dim">Level {level.n} · {level.chapter.split(' · ')[1]}</div>
          <h2 className="display text-3xl leading-tight" data-testid="level-title">{level.name}</h2>
        </div>
        <SpriteIcon sprite={stars === 3 ? TROPHY : FLAME[level.n % 3]} scale={4} />
      </div>
      <div className="pix mt-2 flex flex-wrap gap-2 text-[10px] uppercase">
        <span className={`bg-panel2 px-2 py-0.5 ${MODE_TONE[level.config.mode]}`}>{MODES[level.config.mode].name} · {MODES[level.config.mode].title}</span>
        <span className="bg-panel2 px-2 py-0.5 text-dim">{ERAS[level.config.era].short}</span>
        <span className="bg-panel2 px-2 py-0.5 text-dim">{SECTORS[level.config.sector ?? 'saas'].name}</span>
        <span className="bg-panel2 px-2 py-0.5 text-dim">{level.months} months</span>
        {level.config.rival && <span className="bg-panel2 px-2 py-0.5 text-fire">Rival</span>}
      </div>
      <p className="mt-4">{level.brief}</p>
      <div className="mt-4 border-l-4 border-cyan bg-panel2/60 p-3 text-sm">
        <div className="pix mb-1 text-[10px] uppercase text-cyan">The idea</div>
        {level.lesson}
      </div>
      <ul className="mt-4 grid gap-2 text-sm" aria-label="Stars">
        {[level.goal, ...level.stars].map((g, i) => (
          <li key={g.text} className="flex items-center gap-3">
            <span className={`text-lg ${i < stars ? 'text-warn' : 'text-line'}`} aria-hidden="true">★</span>
            <span><span className="pix mr-2 text-[10px] uppercase text-dim">{i === 0 ? 'Goal' : `Star ${i + 1}`}</span>{g.text}</span>
          </li>
        ))}
      </ul>
      {typeof rate === 'number' && (
        <p className="pix mt-4 text-[10px] uppercase text-dim">A random founder clears it {rate}% of the time</p>
      )}
      <div className="mt-5">
        {open ? (
          <Button onClick={onStart} testId="start-level" kind="fire">{stars ? `Play again for ${stars < 3 ? 'more stars' : 'fun'} ▸` : `Start level ${level.n} ▸`}</Button>
        ) : (
          <p className="text-sm text-dim">🔒 Clear level {prev?.n}, {prev?.name}, to open this one.</p>
        )}
      </div>
    </Frame>
  );
}
