import { gameMonths } from './level-ids';
import { LEVEL_BY_ID } from './levels';
import { seedDate } from './company';
import type { Result } from './score';
import type { GameState } from './state';

export function runwaySquare(runway: number, dead: boolean): string {
  if (dead) return '⬛';
  if (runway >= 12) return '🟩';
  if (runway >= 6) return '🟨';
  return '🟥';
}

const money = (x: number) => (x >= 1_000_000 ? `$${(x / 1_000_000).toFixed(1)}M` : `$${Math.round(x / 1000)}k`);

export function shareText(s: GameState, r: Result, opts: { url: string; percentile?: number; par?: number; stars?: number } = { url: '' }): string {
  const date = seedDate(s.seed);
  const lvl = s.config.level ? LEVEL_BY_ID[s.config.level] : undefined;
  const title = lvl ? `Burn Rate · Level ${lvl.n}: ${lvl.name}${opts.stars !== undefined ? ` ${'★'.repeat(opts.stars)}${'☆'.repeat(3 - opts.stars)}` : ''}` : date ? `Burn Rate · ${formatDate(date)}` : 'Burn Rate · practice';
  const squares: string[] = [];
  const total = gameMonths(s.config);
  for (let i = 0; i < total; i++) {
    const h = s.history[i];
    if (h) squares.push(runwaySquare(h.runway, false));
    else squares.push(r.outcome === 'dead' ? '⬛' : '▫️');
  }
  if (r.outcome === 'dead' && s.history.length) squares[s.history.length - 1] = '⬛';
  const rows: string[] = [];
  for (let i = 0; i < squares.length; i += 12) rows.push(squares.slice(i, i + 12).join(''));
  const raised = s.stagesRaised.length ? ` · Raised ${s.stagesRaised.join(' + ').replace(/Series /g, '')}` : ' · Bootstrapped';
  const line2 =
    r.outcome === 'dead'
      ? `Died in month ${r.deathMonth}${raised}`
      : r.outcome === 'acquired'
        ? `Acquired in month ${r.monthsSurvived + 1}${raised}`
        : r.outcome === 'fired'
          ? `Fired by the board in month ${r.monthsSurvived + 1}${raised}`
          : r.outcome === 'ipo'
            ? `IPO at month ${total}${raised}`
            : `Survived ${total}/${total}${raised}${r.outcome === 'zombie' ? ' · Zombie' : ''}`;
  const line3 = r.outcome === 'dead' ? `Peak MRR ${money(r.peakMrr)}` : `Founder payout ${money(r.founderPayout)}`;
  const top = opts.par !== undefined ? ` · Expert made ${money(opts.par)}` : opts.percentile !== undefined ? ` · Top ${Math.max(1, Math.round(100 - opts.percentile))}%` : '';
  return [title, line2, line3 + top, ...rows, opts.url].filter(Boolean).join('\n');
}

function formatDate(iso: string): string {
  const [y, m, d] = iso.split('-').map(Number);
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  return `${d} ${months[m - 1]} ${y}`;
}
