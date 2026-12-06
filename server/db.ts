import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import type { AgeBand, ApparatusId, LeaderboardEntry, QuestionMode } from '../src/types.ts';

export interface ScoreInput {
  name: string;
  ageBand: AgeBand;
  questionMode: QuestionMode;
  apparatusScores: Record<ApparatusId, number>;
  totalScore: number;
  stars: number;
  points: number;
  durationMs: number;
}

export interface StoredScore extends LeaderboardEntry {
  id: number;
  ipHash: string;
}

interface ScoreRow {
  id: number;
  name: string;
  age_band: string;
  question_mode: string;
  floor_score: number;
  beam_score: number;
  vault_score: number;
  high_bar_score: number;
  trampoline_score: number;
  total_score: number;
  stars: number;
  points: number;
  duration_ms: number;
  created_at: string;
  ip_hash: string;
}

const SCHEMA = `
  CREATE TABLE IF NOT EXISTS scores (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    age_band TEXT NOT NULL,
    question_mode TEXT NOT NULL,
    floor_score REAL NOT NULL DEFAULT 0,
    beam_score REAL NOT NULL DEFAULT 0,
    vault_score REAL NOT NULL DEFAULT 0,
    high_bar_score REAL NOT NULL DEFAULT 0,
    trampoline_score REAL NOT NULL DEFAULT 0,
    total_score REAL NOT NULL,
    stars INTEGER NOT NULL DEFAULT 0,
    points INTEGER NOT NULL DEFAULT 0,
    duration_ms INTEGER NOT NULL,
    created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
    ip_hash TEXT NOT NULL DEFAULT ''
  );
  CREATE INDEX IF NOT EXISTS idx_scores_top
    ON scores(total_score DESC, points DESC, duration_ms ASC, created_at ASC);
  CREATE INDEX IF NOT EXISTS idx_scores_recent
    ON scores(created_at DESC, total_score DESC, points DESC, duration_ms ASC);
`;

export function createStore(dbPath: string) {
  if (dbPath !== ':memory:') {
    fs.mkdirSync(path.dirname(dbPath), { recursive: true });
  }
  const db = new DatabaseSync(dbPath);
  db.exec('PRAGMA journal_mode = WAL');
  db.exec('PRAGMA busy_timeout = 5000');
  db.exec(SCHEMA);

  const insertStatement = db.prepare(`
    INSERT INTO scores (
      name, age_band, question_mode, floor_score, beam_score, vault_score,
      high_bar_score, trampoline_score, total_score, stars, points, duration_ms, ip_hash
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const topStatement = db.prepare(`
    SELECT * FROM scores
    ORDER BY total_score DESC, points DESC, duration_ms ASC, created_at ASC
    LIMIT ?
  `);
  const topSinceStatement = db.prepare(`
    SELECT * FROM scores
    WHERE created_at >= ?
    ORDER BY total_score DESC, points DESC, duration_ms ASC, created_at ASC
    LIMIT ?
  `);
  const byIdStatement = db.prepare('SELECT * FROM scores WHERE id = ?');
  const rankStatement = db.prepare(`
    SELECT COUNT(*) AS rank
    FROM scores
    WHERE total_score > ?
      OR (total_score = ? AND points > ?)
      OR (total_score = ? AND points = ? AND duration_ms < ?)
      OR (total_score = ? AND points = ? AND duration_ms = ? AND created_at < ?)
  `);
  const recentStatement = db.prepare(`
    SELECT * FROM scores
    WHERE name = ?
      AND age_band = ?
      AND question_mode = ?
      AND floor_score = ?
      AND beam_score = ?
      AND vault_score = ?
      AND high_bar_score = ?
      AND trampoline_score = ?
      AND points = ?
      AND created_at >= strftime('%Y-%m-%dT%H:%M:%fZ','now','-60 seconds')
    ORDER BY created_at DESC
    LIMIT 1
  `);

  function mapRow(row: ScoreRow): LeaderboardEntry & { id: number } {
    return {
      id: row.id,
      rank: 0,
      name: row.name,
      ageBand: row.age_band as AgeBand,
      questionMode: row.question_mode as QuestionMode,
      apparatusScores: {
        floor: row.floor_score,
        beam: row.beam_score,
        vault: row.vault_score,
        'high-bar': row.high_bar_score,
        trampoline: row.trampoline_score,
      },
      totalScore: row.total_score,
      stars: row.stars,
      points: row.points,
      durationMs: row.duration_ms,
      createdAt: row.created_at,
    };
  }

  function top(limit: number, since: string | null): LeaderboardEntry[] {
    const rows = since ? topSinceStatement.all(since, limit) : topStatement.all(limit);
    return (rows as unknown as ScoreRow[]).map((row, index) => ({
      ...mapRow(row),
      rank: index + 1,
    }));
  }

  function rankFor(id: number): { rank: number; entry: LeaderboardEntry } | null {
    const row = byIdStatement.get(id) as unknown as ScoreRow | undefined;
    if (!row) return null;
    const result = rankStatement.get(
      row.total_score,
      row.total_score,
      row.points,
      row.total_score,
      row.points,
      row.duration_ms,
      row.total_score,
      row.points,
      row.duration_ms,
      row.created_at,
    ) as unknown as { rank: number };
    const rank = Number(result.rank) + 1;
    return { rank, entry: { ...mapRow(row), rank } };
  }

  function insert(entry: ScoreInput, ipHash: string): { duplicate: boolean; entry: LeaderboardEntry } {
    const recent = recentStatement.get(
      entry.name,
      entry.ageBand,
      entry.questionMode,
      entry.apparatusScores.floor,
      entry.apparatusScores.beam,
      entry.apparatusScores.vault,
      entry.apparatusScores['high-bar'],
      entry.apparatusScores.trampoline,
      entry.points,
    ) as unknown as ScoreRow | undefined;
    if (recent) {
      return { duplicate: true, entry: mapRow(recent) };
    }
    const result = insertStatement.run(
      entry.name,
      entry.ageBand,
      entry.questionMode,
      entry.apparatusScores.floor,
      entry.apparatusScores.beam,
      entry.apparatusScores.vault,
      entry.apparatusScores['high-bar'],
      entry.apparatusScores.trampoline,
      entry.totalScore,
      entry.stars,
      entry.points,
      entry.durationMs,
      ipHash,
    );
    const stored = byIdStatement.get(Number(result.lastInsertRowid)) as unknown as ScoreRow | undefined;
    if (!stored) throw new Error('Stored score could not be read back');
    return { duplicate: false, entry: mapRow(stored) };
  }

  function close(): void {
    try {
      db.exec('PRAGMA wal_checkpoint(TRUNCATE)');
    } catch {
      // Best effort during shutdown.
    }
    db.close();
  }

  return { top, insert, rankFor, close, db };
}

export type ScoreStore = ReturnType<typeof createStore>;
