import type { LeaderboardEntry, LeaderboardResponse, MeetResult, PendingScore } from './types.ts';
import { apparatusScores } from './scoring.ts';

const PENDING_KEY = 'gymnastic-tastic-pending';
const CLIENT_KEY = 'gymnastic-tastic-client';
const NAME_KEY = 'gymnastic-tastic-name';

export function getClientId(): string {
  let id = '';
  try {
    id = localStorage.getItem(CLIENT_KEY) ?? '';
  } catch {
    id = '';
  }
  if (!id) {
    id = `c${Math.random().toString(36).slice(2)}${Date.now().toString(36)}`;
    try {
      localStorage.setItem(CLIENT_KEY, id);
    } catch {
      // ignore
    }
  }
  return id;
}

export function getSavedName(): string {
  try {
    return localStorage.getItem(NAME_KEY) ?? '';
  } catch {
    return '';
  }
}

export function saveName(name: string): void {
  try {
    localStorage.setItem(NAME_KEY, name);
  } catch {
    // ignore
  }
}

export function scorePayloadFor(result: MeetResult, name: string): PendingScore {
  return {
    name,
    ageBand: result.ageBand,
    questionMode: result.questionMode,
    apparatusScores: apparatusScores(result),
    points: Math.round(result.points),
    durationMs: Math.max(45_000, Math.round(result.durationMs)),
    clientId: getClientId(),
  };
}

export async function fetchLeaderboard(period: 'all' | 'weekly' = 'all'): Promise<LeaderboardResponse> {
  const response = await fetch(`/api/leaderboard?limit=50&period=${period}`, {
    headers: { Accept: 'application/json' },
  });
  if (!response.ok) throw new Error('leaderboard unavailable');
  return (await response.json()) as LeaderboardResponse;
}

export async function submitScore(payload: PendingScore): Promise<{ rank: number; entry: LeaderboardEntry }> {
  const response = await fetch('/api/leaderboard', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const body = (await response.json().catch(() => ({}))) as {
    error?: string;
    rank?: number;
    entry?: LeaderboardEntry;
  };
  if (!response.ok) {
    const error = new Error(body.error ?? 'Could not save score') as Error & { status?: number };
    error.status = response.status;
    throw error;
  }
  return { rank: body.rank ?? 0, entry: body.entry as LeaderboardEntry };
}

export function queueScore(payload: PendingScore): void {
  let queue: PendingScore[] = [];
  try {
    queue = JSON.parse(localStorage.getItem(PENDING_KEY) ?? '[]') as PendingScore[];
    if (!Array.isArray(queue)) queue = [];
  } catch {
    queue = [];
  }
  queue.push(payload);
  try {
    localStorage.setItem(PENDING_KEY, JSON.stringify(queue.slice(-5)));
  } catch {
    // ignore
  }
}

export async function flushQueuedScores(): Promise<void> {
  let queue: PendingScore[] = [];
  try {
    queue = JSON.parse(localStorage.getItem(PENDING_KEY) ?? '[]') as PendingScore[];
    if (!Array.isArray(queue) || queue.length === 0) return;
  } catch {
    return;
  }
  const remaining: PendingScore[] = [];
  for (const payload of queue) {
    try {
      await submitScore(payload);
    } catch (error) {
      const status = (error as Error & { status?: number }).status;
      if (status !== 400) remaining.push(payload);
    }
  }
  try {
    localStorage.setItem(PENDING_KEY, JSON.stringify(remaining));
  } catch {
    // ignore
  }
}

export function formatBoardDate(iso: string): string {
  try {
    return new Intl.DateTimeFormat('en-AU', {
      day: 'numeric',
      month: 'short',
      hour: 'numeric',
      minute: '2-digit',
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}
