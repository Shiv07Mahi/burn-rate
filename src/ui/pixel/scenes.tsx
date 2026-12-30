import { useProgress } from '../progress';
import { dress, outfitById, skinById } from './cosmetics';
import type { GameState } from '../../engine';
import { headcount } from '../../engine';
import { drawSprite, hash, rect, usePixelCanvas } from './draw';
import { BARREL, BILL, COIN, DESK, ENGINEER, ENGINEER_2, FLAME, FOUNDER, FOUNDER_2, HEART, MARKETER, PLANT, REP, SERVER, SWEAT, ZZZ, type Sprite } from './sprites';

const SKY = ['#0b0d1a', '#11142b', '#181b3c', '#241e48', '#3a2048', '#5a2546'];

function sky(ctx: CanvasRenderingContext2D, w: number, h: number) {
  const band = Math.ceil(h / SKY.length);
  for (let i = 0; i < SKY.length; i++) {
    rect(ctx, 0, i * band, w, band, SKY[i]);
    // Dither the seam between bands.
    if (i < SKY.length - 1) {
      ctx.fillStyle = SKY[i + 1];
      for (let x = (i % 2); x < w; x += 2) ctx.fillRect(x, (i + 1) * band - 1, 1, 1);
    }
  }
}

function stars(ctx: CanvasRenderingContext2D, w: number, h: number, frame: number, count: number) {
  for (let i = 0; i < count; i++) {
    const x = Math.floor(hash(i * 7 + 1) * w);
    const y = Math.floor(hash(i * 13 + 2) * h);
    const tw = (frame + i * 3) % 23 === 0;
    ctx.fillStyle = tw ? '#ffffff' : hash(i) > 0.7 ? '#a3a8d6' : '#5d6394';
    ctx.fillRect(x, y, 1, 1);
    if (tw) {
      ctx.fillRect(x - 1, y, 1, 1);
      ctx.fillRect(x + 1, y, 1, 1);
      ctx.fillRect(x, y - 1, 1, 1);
      ctx.fillRect(x, y + 1, 1, 1);
    }
  }
}

function skyline(ctx: CanvasRenderingContext2D, w: number, ground: number, seed: number, color: string, minH: number, maxH: number, windows: boolean, frame: number) {
  let x = -4;
  let i = 0;
  while (x < w) {
    const bw = 12 + Math.floor(hash(seed + i * 31) * 18);
    const bh = minH + Math.floor(hash(seed + i * 17) * (maxH - minH));
    rect(ctx, x, ground - bh, bw, bh, color);
    if (hash(seed + i * 5) > 0.7) rect(ctx, x + Math.floor(bw / 2), ground - bh - 4, 1, 4, color);
    if (windows) {
      for (let wy = ground - bh + 3; wy < ground - 3; wy += 4) {
        for (let wx = x + 2; wx < x + bw - 2; wx += 3) {
          const k = seed + wx * 101 + wy * 7;
          const lit = hash(k) > 0.55;
          const flicker = hash(k + Math.floor(frame / 40)) > 0.97;
          if (lit !== flicker) rect(ctx, wx, wy, 1, 2, hash(k + 3) > 0.85 ? '#7df9ff' : '#ffd23f');
          else rect(ctx, wx, wy, 1, 2, '#1d2142');
        }
      }
    }
    x += bw + 1;
    i++;
  }
}

/** Landing page scene: a city at night and a pile of cash on fire. */
export function HeroScene({ className = '' }: { className?: string }) {
  const W = 320;
  const H = 180;
  const { ref } = usePixelCanvas(W, H, (ctx, frame) => {
    sky(ctx, W, H);
    stars(ctx, W, 110, frame, 70);
    // Moon
    for (let y = -6; y <= 6; y++) for (let x = -6; x <= 6; x++) if (x * x + y * y <= 36) rect(ctx, 262 + x, 30 + y, 1, 1, (x + 2) * (x + 2) + (y - 1) * (y - 1) <= 20 ? '#f4f1ff' : '#d8d4f0');
    const ground = 150;
    skyline(ctx, W, ground, 11, '#161937', 40, 95, false, frame);
    skyline(ctx, W, ground, 97, '#0f1124', 22, 70, true, frame);
    rect(ctx, 0, ground, W, H - ground, '#0b0d1a');
    for (let x = 0; x < W; x += 4) rect(ctx, x, ground, 2, 1, '#1d2142');
    // The cash pile
    const cx = 160;
    const pile: Array<[number, number]> = [];
    for (let row = 0; row < 5; row++) for (let i = 0; i < 6 - row; i++) pile.push([cx - 30 + row * 5 + i * 10, ground - 5 - row * 5]);
    for (const [x, y] of pile) drawSprite(ctx, BILL, x, y);
    // Glow
    ctx.fillStyle = 'rgba(255,122,41,0.10)';
    for (let r = 46; r > 10; r -= 9) {
      ctx.beginPath();
      ctx.arc(cx, ground - 30, r, 0, Math.PI * 2);
      ctx.fill();
    }
    // Fire, three flames at scale 3
    const f = (n: number) => FLAME[(frame + n) % 3];
    drawSprite(ctx, f(0), cx - 12, ground - 57, 3);
    drawSprite(ctx, f(1), cx - 30, ground - 45, 2);
    drawSprite(ctx, f(2), cx + 12, ground - 45, 2);
    // Embers: bills and coins rising
    for (let i = 0; i < 9; i++) {
      const life = 48;
      const t = (frame + i * 11) % life;
      const x = cx - 20 + hash(i * 3) * 40 + Math.round(Math.sin((t + i) / 5) * 4);
      const y = ground - 50 - t * 2;
      if (y < 10) continue;
      if (i % 3 === 0) drawSprite(ctx, COIN, x, y);
      else rect(ctx, x, y, 1, 1, t % 4 < 2 ? '#ffd23f' : '#ff7a29');
    }
  }, 10);
  return <canvas ref={ref} width={W} height={H} className={`pixelated block h-full w-full ${className}`} aria-hidden="true" />;
}

const CREW: Record<string, Array<[Sprite, Sprite]>> = {
  founder: [FOUNDER, FOUNDER_2],
  engineer: [ENGINEER, ENGINEER_2],
  rep: [REP],
  marketer: [MARKETER],
};

/** The in-game office: the team at their desks, servers, the cash pile and a
 * fire barrel that burns as hot as your net burn. */
const TRAIT_PIP: Record<string, string> = { tenx: '#ffd23f', closer: '#ff7a29', mentor: '#5cf28a', slow_burn: '#7df9ff' };

export function OfficeScene({ s, netBurn, mrr, runway }: { s: GameState; netBurn: number; mrr: number; runway: number }) {
  const W = 240;
  const H = 120;
  const cos = useProgress().cosmetics;
  const skin = skinById(cos.office);
  const outfit = outfitById(cos.outfit);
  const crew: Array<{ kind: string; idx: number; trait?: string }> = [];
  for (let i = 0; i < s.founders; i++) crew.push({ kind: 'founder', idx: i });
  const byRole = (role: string) => s.hires.filter((h) => h.role === role);
  byRole('engineer').forEach((h, i) => crew.push({ kind: 'engineer', idx: i, trait: h.trait }));
  byRole('rep').forEach((h, i) => crew.push({ kind: 'rep', idx: i, trait: h.trait }));
  byRole('marketer').forEach((h, i) => crew.push({ kind: 'marketer', idx: i, trait: h.trait }));
  void headcount;
  const shown = crew.slice(0, 8);
  const extra = crew.length - shown.length;
  const servers = 1 + Math.min(3, Math.floor(s.quality / 30));
  const heat = netBurn <= 0 ? 0 : Math.min(3, 1 + Math.floor(netBurn / Math.max(5_000, mrr)));
  const cash = Math.max(0, Math.min(12, Math.round(Number.isFinite(runway) ? runway / 2 : 12)));
  const alarm = runway < 6 ? '#ff4d5e' : runway < 12 ? '#ffd23f' : '#5cf28a';

  const { ref } = usePixelCanvas(W, H, (ctx, frame) => {
    // Back wall and window
    rect(ctx, 0, 0, W, 70, skin.wall);
    rect(ctx, 0, 66, W, 4, skin.trim);
    rect(ctx, 70, 8, 120, 38, '#0b0d1a');
    ctx.save();
    ctx.beginPath();
    ctx.rect(72, 10, 116, 34);
    ctx.clip();
    sky(ctx, W, 46);
    stars(ctx, W, 30, frame, 25);
    skyline(ctx, W, 44, 41 + s.month, '#0f1124', 8, 26, true, frame);
    ctx.restore();
    for (let x = 72; x < 188; x += 29) rect(ctx, x, 10, 1, 34, '#262a4a');
    rect(ctx, 72, 27, 116, 1, '#262a4a');
    // Alarm light
    const on = runway >= 12 || frame % 6 < 3;
    rect(ctx, 214, 10, 8, 4, '#262a4a');
    rect(ctx, 215, 6, 6, 4, on ? alarm : '#3a3f6b');
    // Sign
    ctx.fillStyle = skin.sign;
    ctx.font = '8px Silkscreen, monospace';
    ctx.textBaseline = 'top';
    ctx.fillText(s.company.name.toUpperCase().slice(0, 12), 8, 10);
    ctx.fillStyle = '#5d6394';
    ctx.fillText(`MONTH ${Math.min(s.month, 36)}`, 8, 22);
    // Floor
    rect(ctx, 0, 70, W, 50, skin.floor);
    for (let y = 70; y < H; y += 6) for (let x = (y / 6) % 2 === 0 ? 0 : 6; x < W; x += 12) rect(ctx, x, y, 6, 6, skin.tile);
    // Servers on the left
    for (let i = 0; i < servers; i++) drawSprite(ctx, SERVER[(frame + i) % 2], 4 + i * 10, 52);
    // Desks and crew, two rows of four
    shown.forEach((c, i) => {
      const col = i % 4;
      const row = Math.floor(i / 4);
      const x = 50 + col * 34;
      const y = 58 + row * 28;
      const frames = CREW[c.kind][c.idx % CREW[c.kind].length];
      const sp0 = frames[(frame + i * 2) % 8 < 4 ? 0 : 1];
      const sp = c.kind === 'founder' ? dress(sp0, outfit) : sp0;
      drawSprite(ctx, sp, x + 4, y - 2);
      if (c.trait && TRAIT_PIP[c.trait]) rect(ctx, x + 2, y - 4, 2, 2, TRAIT_PIP[c.trait]);
      drawSprite(ctx, DESK, x, y + 6);
      // Mood bubble
      if ((frame + i * 5) % 30 < 10) {
        const bubble = s.foundersCut && c.kind === 'founder' ? ZZZ : s.morale >= 80 ? HEART : s.morale < 40 ? SWEAT : null;
        if (bubble) drawSprite(ctx, bubble, x + 10, y - 9);
      }
    });
    if (extra > 0) {
      ctx.fillStyle = '#a3a8d6';
      ctx.fillText(`+${extra}`, 186, 100);
    }
    drawSprite(ctx, PLANT, 190, 60);
    // Cash pile, bottom left
    for (let i = 0; i < cash; i++) drawSprite(ctx, BILL, 4 + (i % 2) * 4, 108 - Math.floor(i / 2) * 3 - (i % 2));
    // Fire barrel, bottom right
    drawSprite(ctx, BARREL, 216, 104);
    if (heat > 0) {
      const sp = FLAME[frame % 3];
      if (heat === 1) drawSprite(ctx, sp, 217, 94);
      else if (heat === 2) drawSprite(ctx, sp, 213, 84, 2);
      else {
        drawSprite(ctx, sp, 209, 74, 3);
        if (frame % 3 === 0) rect(ctx, 218 + (frame % 5), 66 - (frame % 9), 1, 1, '#ffd23f');
      }
    } else {
      // No burn: a little steam
      if (frame % 8 < 4) rect(ctx, 220, 100, 1, 2, '#5d6394');
    }
  }, 8);

  const label = `Office: ${crew.length} people, ${servers} servers, ${heat === 0 ? 'no burn' : `burn level ${heat} of 3`}, about ${Math.round(Number.isFinite(runway) ? runway : 99)} months of cash`;
  return <canvas ref={ref} width={W} height={H} className="pixelated block w-full" role="img" aria-label={label} />;
}

/** A single sprite as a small inline image. */
type SpriteIconProps = { sprite: Sprite; scale?: number; className?: string; label?: string };

// A still sprite draws once, so a new sprite needs a fresh canvas.
export function SpriteIcon(props: SpriteIconProps) {
  return <SpriteCanvas key={props.sprite.join('|')} {...props} />;
}

function SpriteCanvas({ sprite, scale = 3, className = '', label }: SpriteIconProps) {
  const w = Math.max(...sprite.map((r) => r.length));
  const h = sprite.length;
  const { ref } = usePixelCanvas(w, h, (ctx) => {
    ctx.clearRect(0, 0, w, h);
    drawSprite(ctx, sprite, 0, 0);
  }, 0);
  return (
    <canvas ref={ref} width={w} height={h} style={{ width: w * scale, height: h * scale }} className={`pixelated inline-block ${className}`}
      role={label ? 'img' : undefined} aria-label={label} aria-hidden={label ? undefined : true} />
  );
}
