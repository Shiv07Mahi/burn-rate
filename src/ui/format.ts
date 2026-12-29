export { usd, pct } from '../engine';

export const months = (x: number) => (Number.isFinite(x) ? (x >= 99 ? '99+' : x.toFixed(1)) : '∞');

export type RunwayLevel = 'ok' | 'warn' | 'danger';
export const runwayLevel = (r: number): RunwayLevel => (r >= 12 ? 'ok' : r >= 6 ? 'warn' : 'danger');
export const levelText: Record<RunwayLevel, string> = { ok: 'text-accent', warn: 'text-warn', danger: 'text-danger' };
export const levelIcon: Record<RunwayLevel, string> = { ok: '●', warn: '▲', danger: '✖' };
export const levelLabel: Record<RunwayLevel, string> = { ok: 'Healthy', warn: 'Under 12 months', danger: 'Under 6 months' };
