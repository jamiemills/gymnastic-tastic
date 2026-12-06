export type ApparatusId = 'floor' | 'beam' | 'vault' | 'high-bar' | 'trampoline';
export type MoveVariant = 'easy' | 'hard';
export type QuestionMode = 'both' | 'math' | 'spelling';
export type AgeBand = '8-10' | '11-13' | '13+';
export type QuestionTier = 'easy' | 'medium' | 'hard';
export type QuestionType = 'math' | 'spelling';
export type SkillKind = 'release' | 'line' | 'hold' | 'rhythm' | 'apex';
export type LandingKind = 'stuck' | 'step' | 'hand-touch' | 'style-only';
export type MoveAnimation =
  | 'floor-standing'
  | 'floor-roundoff'
  | 'beam-side'
  | 'beam-front'
  | 'vault-tuck'
  | 'vault-layout'
  | 'bar-flyaway'
  | 'bar-kovacs'
  | 'tramp-back'
  | 'tramp-front';

export type GestureKind =
  | 'back-forward'
  | 'diagonal-forward-back'
  | 'diagonal-up'
  | 'v-forward'
  | 'short-up-tap'
  | 'long-up-hold'
  | 'release-up'
  | 'back-loop'
  | 'back-circle'
  | 'front-circle';

export interface Point {
  x: number;
  y: number;
}

export interface GestureStroke {
  points: Point[];
  durationMs: number;
}

export interface GestureCapture {
  strokes: GestureStroke[];
  startDelayMs: number;
  holdMs: number;
  tapCount: number;
}

export interface GestureDef {
  kind: GestureKind;
  label: string;
  hint: string;
  strokes: Point[][];
  targetDurationMs: number;
  secondary: 'none' | 'tap' | 'hold';
  secondaryTargetMs: number;
}

export interface MoveDef {
  id: string;
  apparatus: ApparatusId;
  variant: MoveVariant;
  name: string;
  shortName: string;
  difficulty: number;
  skill: SkillKind;
  gesture: GestureDef;
  animation: MoveAnimation;
  description: string;
}

export interface ApparatusDef {
  id: ApparatusId;
  name: string;
  shortName: string;
  subtitle: string;
  accent: string;
  easyMoveId: string;
  hardMoveId: string;
}

export interface AgeBandDef {
  id: AgeBand;
  label: string;
  shortLabel: string;
  description: string;
  mathBase: number;
  spellingBase: number;
}

export interface QuestionModeDef {
  id: QuestionMode;
  label: string;
  description: string;
  spellingCount: number;
  mathCount: number;
}

export interface Question {
  id: string;
  type: QuestionType;
  tier: QuestionTier;
  prompt: string;
  speech: string;
  choices: string[];
  answer: string;
  difficulty: number;
  hint: string;
}

export interface AttemptResult {
  correct: boolean;
  moveId: string;
  execution: number;
  difficulty: number;
  judgesScore: number;
  landing: LandingKind;
  points: number;
  pathQuality: number;
  timingQuality: number;
  note: string;
}

export interface ApparatusResult {
  apparatus: ApparatusId;
  attempts: AttemptResult[];
  best: AttemptResult | null;
}

export interface MeetResult {
  ageBand: AgeBand;
  questionMode: QuestionMode;
  apparatus: ApparatusResult[];
  totalScore: number;
  stars: number;
  points: number;
  durationMs: number;
}

export interface LeaderboardEntry {
  rank: number;
  name: string;
  ageBand: AgeBand;
  questionMode: QuestionMode;
  apparatusScores: Record<ApparatusId, number>;
  totalScore: number;
  stars: number;
  points: number;
  durationMs: number;
  createdAt: string;
}

export interface LeaderboardResponse {
  period: 'all' | 'weekly';
  updatedAt: string;
  entries: LeaderboardEntry[];
}

export interface PendingScore {
  name: string;
  ageBand: AgeBand;
  questionMode: QuestionMode;
  apparatusScores: Record<ApparatusId, number>;
  points: number;
  durationMs: number;
  clientId: string;
}

export type Screen =
  | 'boot'
  | 'title'
  | 'meetIntro'
  | 'apparatusIntro'
  | 'question'
  | 'aim'
  | 'performing'
  | 'scorecard'
  | 'apparatusSummary'
  | 'results'
  | 'leaderboard'
  | 'tryoutMenu'
  | 'tryoutMoves'
  | 'tryoutSummary';
