import type { Decision, Mode } from '../engine';
import { authHeader } from './progress';

export interface LeaderRow {
  rank: number;
  nickname: string;
  outcome: string;
  payout: number;
  month: number;
  peakMrr: number;
  you?: boolean;
}

export interface LeaderboardResponse {
  date: string;
  mode?: Mode;
  total: number;
  top: LeaderRow[];
  you?: { rank: number; percentile: number } | null;
}

export interface SubmitResponse {
  ok: boolean;
  rank: number;
  total: number;
  percentile: number;
  alreadySubmitted?: boolean;
  error?: string;
}

export async function submitRun(body: { seed: string; mode: Mode; decisions: Decision[]; nickname: string; deviceId: string }): Promise<SubmitResponse> {
  const res = await fetch('/api/submit', { method: 'POST', headers: { 'content-type': 'application/json', ...authHeader() }, body: JSON.stringify(body) });
  const data = (await res.json().catch(() => ({}))) as Partial<SubmitResponse>;
  if (!res.ok) return { ok: false, rank: 0, total: 0, percentile: 0, error: data.error ?? `Submit failed (${res.status})` };
  return data as SubmitResponse;
}

export async function fetchLeaderboard(date: string, device: string, mode: Mode = 'medium'): Promise<LeaderboardResponse> {
  const res = await fetch(`/api/leaderboard?date=${encodeURIComponent(date)}&device=${encodeURIComponent(device)}&mode=${mode}`, { headers: authHeader() });
  if (!res.ok) {
    const data = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(data.error ?? `Leaderboard unavailable (${res.status})`);
  }
  return (await res.json()) as LeaderboardResponse;
}
