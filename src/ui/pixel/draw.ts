import { useEffect, useRef } from 'react';
import { PAL, type Sprite } from './sprites';

export function drawSprite(ctx: CanvasRenderingContext2D, sp: Sprite, x: number, y: number, scale = 1, flip = false) {
  for (let r = 0; r < sp.length; r++) {
    const row = sp[r];
    for (let c = 0; c < row.length; c++) {
      const ch = row[c];
      if (ch === '.' || ch === ' ') continue;
      const color = PAL[ch];
      if (!color) continue;
      ctx.fillStyle = color;
      const cx = flip ? row.length - 1 - c : c;
      ctx.fillRect(Math.round(x + cx * scale), Math.round(y + r * scale), scale, scale);
    }
  }
}

export function rect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, color: string) {
  ctx.fillStyle = color;
  ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
}

/** Small deterministic hash so scenes look the same on every render. */
export function hash(n: number): number {
  let x = Math.imul(n ^ 0x9e3779b9, 0x85ebca6b);
  x ^= x >>> 13;
  x = Math.imul(x, 0xc2b2ae35);
  x ^= x >>> 16;
  return (x >>> 0) / 4294967296;
}

export const reducedMotion = () => typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/** Runs a draw function on a low-resolution canvas at a fixed frame rate. */
export function usePixelCanvas(width: number, height: number, draw: (ctx: CanvasRenderingContext2D, frame: number) => void, fps = 8) {
  const ref = useRef<HTMLCanvasElement | null>(null);
  const drawRef = useRef(draw);
  drawRef.current = draw;
  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.imageSmoothingEnabled = false;
    let frame = 0;
    let raf = 0;
    let last = 0;
    const still = reducedMotion();
    const tick = (now: number) => {
      if (now - last >= 1000 / fps) {
        last = now;
        drawRef.current(ctx, frame);
        frame += 1;
      }
      raf = requestAnimationFrame(tick);
    };
    drawRef.current(ctx, 0);
    if (!still && fps > 0) raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [fps]);
  return { ref, width, height };
}
