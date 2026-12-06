import {
  ANIMATIONS,
  DEFAULT_LOOK,
  Renderer,
  type GestureView,
  type GymnastLook,
  type PerformState,
  type RenderState,
} from './art.ts';
import { SoundEngine } from './audio.ts';
import {
  AGE_BANDS,
  AGE_BAND_BY_ID,
  APPARATUS,
  APPARATUS_BY_ID,
  APPARATUS_ORDER,
  MOVES_BY_ID,
  QUESTION_MODES,
  QUESTION_MODE_BY_ID,
  SCORING,
  TIER_ORDER,
  ageBandLabel,
  apparatusName,
  clamp,
  moveFor,
  questionModeLabel,
  round,
  starsFor,
} from './data.ts';
import { evaluateGesture } from './gesture.ts';
import {
  fetchLeaderboard,
  flushQueuedScores,
  formatBoardDate,
  getSavedName,
  queueScore,
  saveName,
  scorePayloadFor,
  submitScore,
} from './leaderboard.ts';
import { buildMeetQuestions, type MeetQuestion } from './questions.ts';
import {
  apparatusScores,
  attemptGrade,
  bestAttempt,
  buildApparatusResult,
  buildMeetResult,
  evaluateAttempt,
  formatDuration,
  formatPoints,
  formatScore,
  landingLabel,
} from './scoring.ts';
import { buildShareCard, shareCard } from './share.ts';
import type {
  AgeBand,
  ApparatusId,
  ApparatusResult,
  AttemptResult,
  GestureCapture,
  GestureStroke,
  LeaderboardEntry,
  MeetResult,
  MoveDef,
  Point,
  QuestionMode,
  Screen,
} from './types.ts';

const SETTINGS_KEY = 'gymnastic-tastic-settings-v1';
const QUESTION_SECONDS = 10;

interface StoredSettings {
  ageBand: AgeBand;
  questionMode: QuestionMode;
  name: string;
  muted: boolean;
  volume: number;
}

interface GestureSession {
  move: MoveDef;
  phase: 'trace' | 'tap' | 'hold';
  cueStart: number;
  traceStartAt: number | null;
  traceEndAt: number | null;
  traceDelayMs: number;
  strokes: GestureStroke[];
  currentStroke: Point[];
  pointerDown: boolean;
  pointerId: number | null;
  tapCount: number;
  tapAt: number | null;
  holdStart: number | null;
  holdMs: number;
  finished: boolean;
  timeoutId: number | null;
  tapTimeoutId: number | null;
  holdTimeoutId: number | null;
}

interface ScorecardState {
  result: AttemptResult;
  move: MoveDef;
  correct: boolean;
  auto: boolean;
  tryout?: boolean;
}

interface AppState {
  screen: Screen;
  ageBand: AgeBand;
  questionMode: QuestionMode;
  name: string;
  look: GymnastLook;
  meetQuestions: MeetQuestion[];
  questionIndex: number;
  apparatusIndex: number;
  attemptIndex: number;
  apparatusResults: ApparatusResult[];
  currentAttempts: AttemptResult[];
  currentQuestion: MeetQuestion | null;
  currentMove: MoveDef | null;
  feedback: { choice: string; correct: boolean; answer: string } | null;
  meetStartMs: number;
  questionStartMs: number;
  questionTimerId: number | null;
  performing: PerformState | null;
  gesture: GestureView | null;
  gestureSession: GestureSession | null;
  scorecard: ScorecardState | null;
  results: MeetResult | null;
  shareUrl: string;
  saving: boolean;
  savedRank: number | null;
  saveError: string;
  leaderboardPeriod: 'all' | 'weekly';
  leaderboardEntries: LeaderboardEntry[] | null;
  leaderboardLoading: boolean;
  leaderboardError: string;
  leaderboardReturn: Screen;
  muted: boolean;
  volume: number;
  reducedMotion: boolean;
  lastFrame: number;
  booted: boolean;
  mode: 'meet' | 'tryout';
  tryoutApparatus: ApparatusId | null;
  tryoutRoutine: boolean;
  tryoutStep: number;
  tryoutAttempts: AttemptResult[];
}

function loadSettings(): StoredSettings {
  const fallback: StoredSettings = {
    ageBand: '11-13',
    questionMode: 'both',
    name: getSavedName(),
    muted: false,
    volume: 80,
  };
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<StoredSettings>;
    return {
      ageBand: parsed.ageBand && AGE_BAND_BY_ID.has(parsed.ageBand) ? parsed.ageBand : fallback.ageBand,
      questionMode:
        parsed.questionMode && QUESTION_MODE_BY_ID.has(parsed.questionMode)
          ? parsed.questionMode
          : fallback.questionMode,
      name: parsed.name ?? fallback.name,
      muted: Boolean(parsed.muted),
      volume: Number.isFinite(parsed.volume) ? Number(parsed.volume) : fallback.volume,
    };
  } catch {
    return fallback;
  }
}

function persistSettings(state: AppState): void {
  const payload: StoredSettings = {
    ageBand: state.ageBand,
    questionMode: state.questionMode,
    name: state.name,
    muted: state.muted,
    volume: state.volume,
  };
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(payload));
  } catch {
    // ignore
  }
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function gestureSvg(points: Point[], color: string): string {
  if (points.length < 2) return '';
  const width = 120;
  const height = 68;
  const pad = 10;
  const boxX = Math.min(...points.map((point) => point.x));
  const boxY = Math.min(...points.map((point) => point.y));
  const boxW = Math.max(0.001, Math.max(...points.map((point) => point.x)) - boxX);
  const boxH = Math.max(0.001, Math.max(...points.map((point) => point.y)) - boxY);
  const polyline = points
    .map((point) => {
      const x = pad + ((point.x - boxX) / boxW) * (width - pad * 2);
      const y = pad + ((point.y - boxY) / boxH) * (height - pad * 2);
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');
  return `<svg class="gesture-svg" viewBox="0 0 ${width} ${height}" aria-hidden="true">
    <polyline points="${polyline}" fill="none" stroke="${color}" stroke-width="6" stroke-linecap="round" stroke-linejoin="round" opacity="0.28"/>
    <polyline points="${polyline}" fill="none" stroke="${color}" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" stroke-dasharray="5 6"/>
  </svg>`;
}

function soundIcon(muted: boolean): string {
  return `<svg viewBox="0 0 24 24" aria-hidden="true">
    <path d="M4 9.5v5h3.6L13 19V5L7.6 9.5H4z" fill="currentColor"/>
    ${
      muted
        ? '<path d="M16 9.5l4.5 5M20.5 9.5l-4.5 5" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/>'
        : '<path d="M16 8.6c1.2 1 1.8 2.1 1.8 3.4S17.2 14.4 16 15.4M18.8 5.8c1.8 1.7 2.7 3.8 2.7 6.2s-.9 4.5-2.7 6.2" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>'
    }
  </svg>`;
}

function starMarkup(count: number): string {
  return [0, 1, 2]
    .map((index) => `<span class="star ${index < count ? 'is-on' : ''}" aria-hidden="true">★</span>`)
    .join('');
}

function attemptLabel(index: number): string {
  return ['Easy', 'Medium', 'Hard'][index] ?? 'Attempt';
}

export class App {
  private readonly canvas: HTMLCanvasElement;
  private readonly overlay: HTMLElement;
  private readonly hud: HTMLElement;
  private readonly live: HTMLElement;
  private readonly renderer: Renderer;
  private readonly sound = new SoundEngine();
  private state: AppState;
  private raf = 0;
  private questionTicker = 0;
  private pointerDown = false;
  private pointerId: number | null = null;
  private lastQuestionTick = 0;
  private titleStartedMusic = false;
  private runToken = 0;
  private leaderboardToken = 0;

  constructor() {
    const canvas = document.getElementById('scene');
    const overlay = document.getElementById('overlay');
    const hud = document.getElementById('hud');
    const live = document.getElementById('live');
    if (!(canvas instanceof HTMLCanvasElement) || !overlay || !hud || !live) {
      throw new Error('Missing game shell');
    }
    this.canvas = canvas;
    this.overlay = overlay;
    this.hud = hud;
    this.live = live;
    this.renderer = new Renderer(canvas);
    const stored = loadSettings();
    this.state = {
      screen: 'title',
      ageBand: stored.ageBand,
      questionMode: stored.questionMode,
      name: stored.name,
      look: DEFAULT_LOOK,
      meetQuestions: [],
      questionIndex: 0,
      apparatusIndex: 0,
      attemptIndex: 0,
      apparatusResults: [],
      currentAttempts: [],
      currentQuestion: null,
      currentMove: null,
      feedback: null,
      meetStartMs: 0,
      questionStartMs: 0,
      questionTimerId: null,
      performing: null,
      gesture: null,
      gestureSession: null,
      scorecard: null,
      results: null,
      shareUrl: '',
      saving: false,
      savedRank: null,
      saveError: '',
      leaderboardPeriod: 'all',
      leaderboardEntries: null,
      leaderboardLoading: false,
      leaderboardError: '',
      leaderboardReturn: 'title',
      muted: stored.muted || this.sound.isMuted,
      volume: stored.volume,
      reducedMotion: window.matchMedia('(prefers-reduced-motion: reduce)').matches,
      lastFrame: performance.now(),
      booted: false,
      mode: 'meet',
      tryoutApparatus: null,
      tryoutRoutine: false,
      tryoutStep: 0,
      tryoutAttempts: [],
    };
    this.sound.setMuted(this.state.muted);
    this.sound.setVolume(this.state.volume);
    this.bindEvents();
    this.showTitle();
    this.startLoop();
    void flushQueuedScores();
  }

  private bindEvents(): void {
    this.overlay.addEventListener('click', (event) => this.handleClick(event));
    this.overlay.addEventListener('keydown', (event) => this.handleOverlayKeydown(event));
    this.overlay.addEventListener('input', (event) => this.handleOverlayInput(event));
    this.hud.addEventListener('click', (event) => this.handleClick(event));
    document.addEventListener('keydown', (event) => this.handleGlobalKeydown(event));
    window.addEventListener('resize', () => this.renderer.resize());
    window.addEventListener('orientationchange', () => window.setTimeout(() => this.renderer.resize(), 120));
    window.visualViewport?.addEventListener('resize', () => this.renderer.resize());
    window.addEventListener('pointerdown', () => this.unlockAudio(), { passive: true });
    window.addEventListener('pointerdown', (event) => this.handlePointerDown(event), { passive: false });
    window.addEventListener('pointermove', (event) => this.handlePointerMove(event), { passive: false });
    window.addEventListener('pointerup', (event) => this.handlePointerUp(event), { passive: false });
    window.addEventListener('pointercancel', (event) => this.handlePointerUp(event), { passive: false });
    document.addEventListener('visibilitychange', () => {
      if (document.hidden && this.state.screen === 'question') {
        this.lastQuestionTick = performance.now();
      }
    });
  }

  private unlockAudio(): void {
    this.sound.unlock();
    if (!this.titleStartedMusic && this.state.screen === 'title') {
      this.titleStartedMusic = true;
      this.sound.startMusic();
      this.sound.setIntensity(0.35);
    }
  }

  private announce(message: string): void {
    this.live.textContent = message;
  }

  private startLoop(): void {
    const frame = (now: number) => {
      this.raf = requestAnimationFrame(frame);
      const dt = Math.min(0.05, Math.max(0, (now - this.state.lastFrame) / 1000));
      this.state.lastFrame = now;
      this.tickGesture(now);
      const renderState: RenderState = {
        apparatus:
          this.state.mode === 'tryout' && this.state.tryoutApparatus
            ? this.state.tryoutApparatus
            : APPARATUS_ORDER[this.state.apparatusIndex] ?? 'floor',
        time: now / 1000,
        performing: this.state.performing,
        gesture: this.state.gesture,
        look: this.state.look,
        reducedMotion: this.state.reducedMotion,
      };
      this.renderer.render(renderState);
      if (dt > 0) {
        // Keep animation timing anchored to real time; nothing else to update.
      }
    };
    this.raf = requestAnimationFrame(frame);
  }

  private showTitle(): void {
    this.clearQuestionTimer();
    this.runToken += 1;
    this.state.mode = 'meet';
    this.state.tryoutApparatus = null;
    this.state.tryoutRoutine = false;
    this.state.tryoutStep = 0;
    this.state.tryoutAttempts = [];
    this.cancelGestureSession();
    this.state.screen = 'title';
    this.state.performing = null;
    this.state.gesture = null;
    this.state.gestureSession = null;
    this.state.scorecard = null;
    this.state.results = null;
    this.state.shareUrl = '';
    this.state.feedback = null;
    this.state.currentQuestion = null;
    this.state.currentMove = null;
    this.state.meetQuestions = [];
    this.state.questionIndex = 0;
    this.state.apparatusIndex = 0;
    this.state.attemptIndex = 0;
    this.state.apparatusResults = [];
    this.state.currentAttempts = [];
    this.state.savedRank = null;
    this.state.saveError = '';
    this.sound.setIntensity(0.35);
    this.render();
    this.announce('Gymnastic-tastic title screen.');
  }

  private startMeet(): void {
    this.runToken += 1;
    this.state.mode = 'meet';
    this.state.tryoutApparatus = null;
    this.state.tryoutAttempts = [];
    this.cancelGestureSession();
    const nameInput = this.overlay.querySelector<HTMLInputElement>('#setup-name');
    const name = (nameInput?.value ?? this.state.name).trim();
    if (name.length < 2 || name.length > 24) {
      this.state.saveError = 'Please use a name between 2 and 24 characters.';
      this.render();
      this.announce(this.state.saveError);
      return;
    }
    this.state.name = name;
    saveName(name);
    persistSettings(this.state);
    this.unlockAudio();
    const seedParam = new URLSearchParams(window.location.search).get('seed');
    const seed = seedParam && Number.isFinite(Number(seedParam)) ? Number(seedParam) : Date.now();
    this.state.meetQuestions = buildMeetQuestions(this.state.ageBand, this.state.questionMode, seed);
    this.state.meetStartMs = performance.now();
    this.state.apparatusResults = [];
    this.state.apparatusIndex = 0;
    this.state.attemptIndex = 0;
    this.state.currentAttempts = [];
    this.state.questionIndex = 0;
    this.state.savedRank = null;
    this.state.saveError = '';
    this.state.shareUrl = '';
    this.sound.play('click');
    this.sound.startMusic();
    this.sound.setIntensity(0.6);
    this.showApparatusIntro();
  }

  private showApparatusIntro(): void {
    this.clearQuestionTimer();
    this.state.screen = 'apparatusIntro';
    this.state.currentAttempts = [];
    this.state.attemptIndex = 0;
    this.state.currentMove = null;
    this.state.currentQuestion = null;
    this.state.feedback = null;
    this.render();
    const id = APPARATUS_ORDER[this.state.apparatusIndex];
    this.announce(`${apparatusName(id)}. Three attempts: easy, medium, hard.`);
  }

  private beginApparatus(): void {
    if (this.state.mode !== 'meet' || this.state.screen !== 'apparatusIntro') return;
    this.sound.play('click');
    this.state.attemptIndex = 0;
    this.state.currentAttempts = [];
    this.state.questionIndex = this.state.apparatusIndex * 3;
    this.showQuestion();
  }

  private showQuestion(): void {
    this.clearQuestionTimer();
    const entry = this.state.meetQuestions[this.state.questionIndex];
    if (!entry) {
      this.finishMeet();
      return;
    }
    this.state.screen = 'question';
    this.state.currentQuestion = entry;
    this.state.currentMove = moveFor(entry.apparatus, entry.variant);
    this.state.feedback = null;
    this.state.questionStartMs = performance.now();
    this.lastQuestionTick = performance.now();
    this.render();
    this.startQuestionTimer();
    this.announce(`${entry.apparatus}. ${attemptLabel(this.state.attemptIndex)} question. ${entry.question.prompt}`);
  }

  private startQuestionTimer(): void {
    this.questionTicker = window.setInterval(() => {
      const now = performance.now();
      if (!this.state.currentQuestion || this.state.screen !== 'question') return;
      if (document.hidden) {
        this.state.questionStartMs += now - this.lastQuestionTick;
      }
      this.lastQuestionTick = now;
      const remaining = Math.max(0, QUESTION_SECONDS - (now - this.state.questionStartMs) / 1000);
      const fill = document.getElementById('question-fill');
      const clock = document.getElementById('question-clock');
      if (fill) fill.style.transform = `scaleX(${remaining / QUESTION_SECONDS})`;
      if (clock) clock.textContent = remaining.toFixed(1);
      if (remaining <= 0) {
        this.clearQuestionTimer();
        this.handleTimeout();
      }
    }, 100);
  }

  private clearQuestionTimer(): void {
    if (this.questionTicker) {
      window.clearInterval(this.questionTicker);
      this.questionTicker = 0;
    }
  }

  private handleTimeout(): void {
    if (this.state.mode !== 'meet' || this.state.screen !== 'question' || !this.state.currentQuestion) return;
    this.state.feedback = {
      choice: '',
      correct: false,
      answer: this.state.currentQuestion.question.answer,
    };
    this.render();
    this.sound.play('wrong');
    this.announce('Time up. The coach steps in for a style-only version.');
    const token = this.runToken;
    window.setTimeout(() => {
      if (token === this.runToken) this.performWrongAnswer();
    }, 900);
  }

  private answer(index: number): void {
    if (this.state.mode !== 'meet' || this.state.screen !== 'question' || !this.state.currentQuestion) return;
    const question = this.state.currentQuestion.question;
    const choice = question.choices[index];
    if (choice === undefined) return;
    this.clearQuestionTimer();
    const correct = choice === question.answer;
    this.state.feedback = { choice, correct, answer: question.answer };
    this.render();
    const token = this.runToken;
    if (correct) {
      this.sound.play('correct');
      this.announce('Correct. Get ready to trace the move.');
      window.setTimeout(() => {
        if (token === this.runToken) this.startGesture();
      }, 520);
    } else {
      this.sound.play('wrong');
      this.announce(`Not quite. The answer is ${question.answer}. Style-only version.`);
      window.setTimeout(() => {
        if (token === this.runToken) this.performWrongAnswer();
      }, 950);
    }
  }

  private performWrongAnswer(): void {
    if (this.state.screen !== 'question' && this.state.screen !== 'aim') return;
    const entry = this.state.currentQuestion;
    if (!entry) return;
    const move = moveFor(entry.apparatus, 'easy');
    const result = evaluateAttempt(move, false, 0, 0);
    this.startAnimation(move, result, true);
  }

  private startGesture(): void {
    if (this.state.mode !== 'meet') return;
    const entry = this.state.currentQuestion;
    if (!entry || this.state.screen !== 'question') return;
    const move = moveFor(entry.apparatus, entry.variant);
    this.beginGesture(move);
  }

  private cancelGestureSession(): void {
    const session = this.state.gestureSession;
    if (session) {
      if (session.timeoutId) window.clearTimeout(session.timeoutId);
      if (session.tapTimeoutId) window.clearTimeout(session.tapTimeoutId);
      if (session.holdTimeoutId) window.clearTimeout(session.holdTimeoutId);
    }
    this.state.gestureSession = null;
    this.state.gesture = null;
  }

  private beginGesture(move: MoveDef): void {
    this.cancelGestureSession();
    this.runToken += 1;
    this.state.screen = 'aim';
    this.state.currentMove = move;
    this.state.feedback = null;
    const now = performance.now();
    const session: GestureSession = {
      move,
      phase: 'trace',
      cueStart: now,
      traceStartAt: null,
      traceEndAt: null,
      traceDelayMs: 0,
      strokes: [],
      currentStroke: [],
      pointerDown: false,
      pointerId: null,
      tapCount: 0,
      tapAt: null,
      holdStart: null,
      holdMs: 0,
      finished: false,
      timeoutId: null,
      tapTimeoutId: null,
      holdTimeoutId: null,
    };
    session.timeoutId = window.setTimeout(() => this.finishGesture(true), 9000);
    this.state.gestureSession = session;
    this.state.gesture = {
      active: true,
      move,
      phase: 'trace',
      userStrokes: [],
      currentStroke: [],
      cueProgress: 0,
      cueInWindow: false,
      accent: APPARATUS_BY_ID.get(move.apparatus)?.accent ?? '#ffd36a',
      reducedMotion: this.state.reducedMotion,
    };
    this.sound.play('whoosh');
    this.render();
    this.announce(`${move.name}. ${move.gesture.hint}`);
  }

  private showTryoutMenu(): void {
    this.clearQuestionTimer();
    this.runToken += 1;
    this.cancelGestureSession();
    this.state.mode = 'tryout';
    this.state.screen = 'tryoutMenu';
    this.state.performing = null;
    this.state.gesture = null;
    this.state.gestureSession = null;
    this.state.scorecard = null;
    this.state.currentQuestion = null;
    this.state.currentMove = null;
    this.state.tryoutApparatus = null;
    this.state.tryoutRoutine = false;
    this.state.tryoutStep = 0;
    this.state.tryoutAttempts = [];
    this.state.saveError = '';
    this.sound.setIntensity(0.4);
    this.render();
    this.announce('Try-out gym. Choose an apparatus.');
  }

  private showTryoutMoves(apparatus: ApparatusId): void {
    this.runToken += 1;
    this.cancelGestureSession();
    this.state.mode = 'tryout';
    this.state.screen = 'tryoutMoves';
    this.state.tryoutApparatus = apparatus;
    this.state.tryoutRoutine = false;
    this.state.tryoutStep = 0;
    this.state.tryoutAttempts = [];
    this.state.scorecard = null;
    this.state.currentMove = null;
    this.render();
    this.announce(`${apparatusName(apparatus)} try-out. Choose a move.`);
  }

  private startTryoutRoutine(apparatus: ApparatusId): void {
    this.runToken += 1;
    this.cancelGestureSession();
    this.state.mode = 'tryout';
    this.state.tryoutApparatus = apparatus;
    this.state.tryoutRoutine = true;
    this.state.tryoutStep = 0;
    this.state.tryoutAttempts = [];
    this.state.scorecard = null;
    this.startTryoutStep();
  }

  private startTryoutSingle(move: MoveDef): void {
    this.runToken += 1;
    this.cancelGestureSession();
    this.state.mode = 'tryout';
    this.state.tryoutApparatus = move.apparatus;
    this.state.tryoutRoutine = false;
    this.state.tryoutStep = 0;
    this.state.tryoutAttempts = [];
    this.state.scorecard = null;
    this.beginGesture(move);
  }

  private startTryoutStep(): void {
    const apparatus = this.state.tryoutApparatus;
    if (!apparatus) {
      this.showTryoutMenu();
      return;
    }
    const step = this.state.tryoutStep;
    const variant = step >= 2 ? 'hard' : 'easy';
    const move = moveFor(apparatus, variant);
    this.state.scorecard = null;
    this.beginGesture(move);
  }

  private retryTryout(): void {
    const scorecard = this.state.scorecard;
    if (!scorecard) return;
    this.runToken += 1;
    this.cancelGestureSession();
    const move = scorecard.move;
    if (this.state.tryoutRoutine) this.state.tryoutAttempts.pop();
    else this.state.tryoutAttempts = [];
    this.state.scorecard = null;
    this.beginGesture(move);
  }

  private nextTryoutStep(): void {
    if (this.state.tryoutRoutine && this.state.tryoutStep < 2) {
      this.state.tryoutStep += 1;
      this.state.scorecard = null;
      this.startTryoutStep();
      return;
    }
    if (this.state.tryoutRoutine) {
      this.state.scorecard = null;
      this.state.screen = 'tryoutSummary';
      this.render();
      this.announce('Try-out routine complete.');
      return;
    }
    const apparatus = this.state.tryoutApparatus;
    if (apparatus) this.showTryoutMoves(apparatus);
    else this.showTryoutMenu();
  }

  private tryoutBack(): void {
    const apparatus = this.state.tryoutApparatus;
    if (this.state.tryoutRoutine) {
      this.showTryoutMenu();
      return;
    }
    if (apparatus) this.showTryoutMoves(apparatus);
    else this.showTryoutMenu();
  }

  private tickGesture(now: number): void {
    const session = this.state.gestureSession;
    const view = this.state.gesture;
    if (!session || !view?.active) return;
    if (session.move.skill === 'release' || session.move.skill === 'apex') {
      const duration = 1200;
      const progress = clamp((now - session.cueStart) / duration, 0, 1);
      view.cueProgress = progress;
      view.cueInWindow = progress >= 0.36 && progress <= 0.66;
    } else {
      view.cueProgress = 0.5;
      view.cueInWindow = true;
    }
  }

  private handlePointerDown(event: PointerEvent): void {
    if (event.target instanceof HTMLElement && event.target.closest('button, input, a')) return;
    if (this.state.screen !== 'aim') return;
    const session = this.state.gestureSession;
    if (!session || session.finished) return;
    event.preventDefault();
    this.unlockAudio();
    const point = this.pointFor(event);
    if (session.phase === 'trace') {
      session.traceStartAt = performance.now();
      session.traceDelayMs = session.traceStartAt - session.cueStart;
      session.currentStroke = [point];
      session.pointerDown = true;
      session.pointerId = event.pointerId;
      this.state.gesture = this.state.gesture
        ? { ...this.state.gesture, phase: 'trace', currentStroke: [point] }
        : null;
    } else if (session.phase === 'tap') {
      session.tapCount += 1;
      session.tapAt = performance.now();
      this.finishGesture(false);
    } else if (session.phase === 'hold') {
      session.holdStart = performance.now();
      session.pointerDown = true;
      session.pointerId = event.pointerId;
    }
  }

  private handlePointerMove(event: PointerEvent): void {
    const session = this.state.gestureSession;
    if (!session || !session.pointerDown || session.pointerId !== event.pointerId) return;
    if (this.state.screen !== 'aim' || session.phase !== 'trace') return;
    event.preventDefault();
    const point = this.pointFor(event);
    const last = session.currentStroke[session.currentStroke.length - 1];
    if (!last || Math.hypot(point.x - last.x, point.y - last.y) > 0.004) {
      session.currentStroke.push(point);
    }
    if (this.state.gesture) {
      this.state.gesture = { ...this.state.gesture, currentStroke: session.currentStroke.slice() };
    }
  }

  private handlePointerUp(event: PointerEvent): void {
    const session = this.state.gestureSession;
    if (!session || session.pointerId !== event.pointerId) return;
    if (this.state.screen !== 'aim') return;
    if (session.phase === 'trace' && session.pointerDown) {
      event.preventDefault();
      session.pointerDown = false;
      session.pointerId = null;
      session.traceEndAt = performance.now();
      if (session.currentStroke.length > 1) {
        session.strokes.push({
          points: session.currentStroke.slice(),
          durationMs: Math.max(1, session.traceEndAt - (session.traceStartAt ?? session.traceEndAt)),
        });
      }
      session.currentStroke = [];
      this.afterTrace();
    } else if (session.phase === 'hold' && session.pointerDown) {
      event.preventDefault();
      session.holdMs = performance.now() - (session.holdStart ?? performance.now());
      session.pointerDown = false;
      session.pointerId = null;
      this.finishGesture(false);
    }
  }

  private pointFor(event: PointerEvent): Point {
    const rect = this.canvas.getBoundingClientRect();
    return {
      x: clamp((event.clientX - rect.left) / Math.max(1, rect.width), 0, 1),
      y: clamp((event.clientY - rect.top) / Math.max(1, rect.height), 0, 1),
    };
  }

  private afterTrace(): void {
    const session = this.state.gestureSession;
    const view = this.state.gesture;
    if (!session || !view) return;
    if (session.move.gesture.secondary === 'tap') {
      session.phase = 'tap';
      this.state.gesture = { ...view, phase: 'tap', currentStroke: [] };
      session.tapTimeoutId = window.setTimeout(() => this.finishGesture(false), 1600);
      this.sound.play('tick');
      this.render();
      this.announce('Tap to finish the shape.');
      return;
    }
    if (session.move.gesture.secondary === 'hold') {
      session.phase = 'hold';
      this.state.gesture = { ...view, phase: 'hold', currentStroke: [] };
      session.holdTimeoutId = window.setTimeout(() => this.finishGesture(false), 1800);
      this.sound.play('tick');
      this.render();
      this.announce('Hold to keep the shape tight.');
      return;
    }
    this.finishGesture(false);
  }

  private finishGesture(auto: boolean): void {
    const session = this.state.gestureSession;
    if (!session || session.finished) return;
    session.finished = true;
    if (session.timeoutId) window.clearTimeout(session.timeoutId);
    if (session.tapTimeoutId) window.clearTimeout(session.tapTimeoutId);
    if (session.holdTimeoutId) window.clearTimeout(session.holdTimeoutId);
    const strokes = session.strokes.slice();
    if (session.currentStroke.length > 1) {
      strokes.push({
        points: session.currentStroke.slice(),
        durationMs: Math.max(1, (session.traceEndAt ?? performance.now()) - (session.traceStartAt ?? performance.now())),
      });
    }
    const capture: GestureCapture = {
      strokes,
      startDelayMs: session.traceDelayMs,
      holdMs: session.holdMs,
      tapCount: session.tapCount,
    };
    const evaluation = evaluateGesture(session.move, capture);
    let result = evaluateAttempt(
      session.move,
      true,
      auto ? Math.min(evaluation.pathQuality, 0.4) : evaluation.pathQuality,
      auto ? Math.min(evaluation.timingQuality, 0.4) : evaluation.timingQuality,
      auto ? 'Coach-assisted attempt.' : evaluation.note,
    );
    if (
      !auto &&
      session.move.apparatus === 'trampoline' &&
      evaluation.pathQuality > 0.86 &&
      result.correct
    ) {
      result = {
        ...result,
        difficulty: round(result.difficulty + 0.8, 1),
        judgesScore: round(result.judgesScore + 0.8, 1),
        points: result.points + 40,
        note: `Extra rotation! ${result.note}`,
      };
    }
    this.state.gestureSession = null;
    this.state.gesture = null;
    this.startAnimation(session.move, result, false, this.state.mode === 'tryout');
  }

  private startAnimation(
    move: MoveDef,
    result: AttemptResult,
    wrongAnswer: boolean,
    tryout = false,
  ): void {
    this.clearQuestionTimer();
    const duration = ANIMATIONS[move.animation]?.duration ?? 2100;
    this.state.screen = 'performing';
    this.state.performing = {
      move,
      startMs: performance.now(),
      durationMs: duration,
      quality: result.pathQuality,
      extraRotations: move.apparatus === 'trampoline' && result.pathQuality > 0.86 ? 1 : 0,
    };
    this.state.currentMove = move;
    this.state.feedback = null;
    this.render();
    this.announce(`${move.name}. ${wrongAnswer ? 'Style-only attempt.' : 'In the air.'}`);
    const token = this.runToken;
    const playAt = (fraction: number, play: () => void) => {
      window.setTimeout(() => {
        if (token === this.runToken) play();
      }, duration * fraction);
    };
    if (move.animation === 'floor-standing' || move.animation === 'floor-roundoff') {
      this.sound.play('whoosh');
    } else if (move.animation === 'beam-side' || move.animation === 'beam-front') {
      playAt(0.82, () => this.sound.play('beam'));
    } else if (move.animation === 'vault-tuck' || move.animation === 'vault-layout') {
      playAt(0.38, () => this.sound.play('vault'));
      playAt(0.92, () => this.sound.play('beam'));
    } else if (move.animation === 'bar-flyaway') {
      playAt(0.42, () => this.sound.play('whoosh'));
    } else if (move.animation === 'bar-kovacs') {
      playAt(0.36, () => this.sound.play('whoosh'));
      playAt(0.92, () => this.sound.play('bar'));
    } else if (move.animation === 'tramp-back' || move.animation === 'tramp-front') {
      playAt(0.12, () => this.sound.play('trampoline'));
      playAt(0.9, () => this.sound.play('trampoline'));
    } else {
      this.sound.play('whoosh');
    }
    window.setTimeout(() => {
      if (token !== this.runToken) return;
      if (wrongAnswer) this.sound.play('style');
      else if (result.landing === 'stuck') {
        this.sound.play('cheer');
        this.sound.play('judge');
      } else {
        this.sound.play('sigh');
      }
    }, Math.max(500, duration - 380));
    window.setTimeout(() => {
      if (token !== this.runToken) return;
      if (tryout) this.showTryoutScorecard(result, move);
      else this.showScorecard(result, move, wrongAnswer);
    }, duration + 260);
  }

  private showTryoutScorecard(result: AttemptResult, move: MoveDef): void {
    if (this.state.screen !== 'performing') return;
    this.state.performing = null;
    this.state.tryoutAttempts.push(result);
    this.state.scorecard = {
      result,
      move,
      correct: true,
      auto: false,
      tryout: true,
    };
    this.state.screen = 'scorecard';
    this.sound.play('judge');
    this.render();
    this.announce(`Try-out score ${formatScore(result.judgesScore)}. ${result.points} points.`);
  }

  private showScorecard(result: AttemptResult, move: MoveDef, wrongAnswer: boolean): void {
    if (this.state.screen !== 'performing') return;
    this.state.performing = null;
    this.state.currentAttempts.push(result);
    this.state.scorecard = { result, move, correct: !wrongAnswer, auto: wrongAnswer };
    this.state.screen = 'scorecard';
    this.sound.play('judge');
    this.render();
    this.announce(
      wrongAnswer
        ? `Style points: ${result.points}. No judges score.`
        : `Judges score ${formatScore(result.judgesScore)}. ${result.points} points.`,
    );
  }

  private nextFromScorecard(): void {
    if (this.state.mode !== 'meet' || this.state.screen !== 'scorecard') return;
    if (this.state.currentAttempts.length < 3) {
      this.state.attemptIndex += 1;
      this.state.questionIndex += 1;
      this.state.scorecard = null;
      this.showQuestion();
      return;
    }
    const apparatus = APPARATUS_ORDER[this.state.apparatusIndex];
    const best = bestAttempt(this.state.currentAttempts);
    const result = buildApparatusResult(apparatus, this.state.currentAttempts);
    this.state.apparatusResults.push(result);
    this.state.scorecard = null;
    this.state.screen = 'apparatusSummary';
    this.sound.play('judge');
    this.render();
    this.announce(`${apparatusName(apparatus)} complete. Best ${formatScore(best?.judgesScore ?? 0)}.`);
  }

  private nextApparatus(): void {
    if (this.state.mode !== 'meet' || this.state.screen !== 'apparatusSummary') return;
    if (this.state.apparatusIndex < APPARATUS_ORDER.length - 1) {
      this.state.apparatusIndex += 1;
      this.showApparatusIntro();
      return;
    }
    this.finishMeet();
  }

  private finishMeet(): void {
    if (this.state.mode !== 'meet') return;
    const result = buildMeetResult(
      this.state.ageBand,
      this.state.questionMode,
      this.state.apparatusResults,
      Math.max(SCORING.minMeetDurationMs, performance.now() - this.state.meetStartMs),
    );
    this.state.results = result;
    this.state.screen = 'results';
    this.state.shareUrl = '';
    this.state.savedRank = null;
    this.state.saveError = '';
    this.sound.setIntensity(0.9);
    this.sound.play('fanfare');
    this.render();
    this.announce(`Meet complete. ${formatScore(result.totalScore)} points. ${result.stars} stars.`);
    void this.prepareShareCard();
  }

  private async prepareShareCard(): Promise<void> {
    if (!this.state.results) return;
    const result = this.state.results;
    const token = this.runToken;
    try {
      const url = await buildShareCard(result, this.state.name || 'Gymnast', this.state.look);
      if (token === this.runToken && this.state.results === result && url) this.state.shareUrl = url;
    } catch {
      if (token === this.runToken) this.state.shareUrl = '';
    }
  }

  private async saveResultScore(): Promise<void> {
    if (!this.state.results || this.state.saving) return;
    const input = this.overlay.querySelector<HTMLInputElement>('#result-name');
    const name = (input?.value ?? this.state.name).trim();
    if (name.length < 2 || name.length > 24) {
      this.state.saveError = 'Please use a name between 2 and 24 characters.';
      this.render();
      return;
    }
    this.state.name = name;
    saveName(name);
    persistSettings(this.state);
    this.state.saving = true;
    this.state.saveError = '';
    this.render();
    const payload = scorePayloadFor(this.state.results, name);
    const token = this.runToken;
    try {
      const response = await submitScore(payload);
      if (token !== this.runToken) return;
      this.state.savedRank = response.rank;
      this.state.saving = false;
      this.render();
      this.announce(`Score saved at rank ${response.rank}.`);
    } catch (error) {
      const status = (error as Error & { status?: number }).status;
      this.state.saving = false;
      if (status === 400) {
        this.state.saveError = (error as Error).message;
      } else {
        queueScore(payload);
        this.state.saveError = 'Could not save right now. Your score is queued and will retry later.';
      }
      this.render();
    }
  }

  private async shareResultScore(): Promise<void> {
    if (!this.state.results) return;
    if (!this.state.shareUrl) await this.prepareShareCard();
    if (!this.state.shareUrl) {
      this.state.saveError = 'Could not create a share card on this device.';
      this.render();
      return;
    }
    await shareCard(
      this.state.shareUrl,
      `${this.state.name || 'A gymnast'} scored ${formatScore(this.state.results.totalScore)} in Gymnastic-tastic!`,
    );
  }

  private async showLeaderboard(returnScreen: Screen): Promise<void> {
    this.state.screen = 'leaderboard';
    this.state.leaderboardReturn = returnScreen;
    this.state.leaderboardEntries = null;
    this.state.leaderboardLoading = true;
    this.state.leaderboardError = '';
    this.render();
    await this.loadLeaderboard(this.state.leaderboardPeriod);
  }

  private async loadLeaderboard(period: 'all' | 'weekly'): Promise<void> {
    const token = ++this.leaderboardToken;
    this.state.leaderboardPeriod = period;
    this.state.leaderboardLoading = true;
    this.state.leaderboardError = '';
    this.state.leaderboardEntries = null;
    this.render();
    try {
      const response = await fetchLeaderboard(period);
      if (token !== this.leaderboardToken || this.state.screen !== 'leaderboard') return;
      this.state.leaderboardEntries = response.entries;
      this.state.leaderboardLoading = false;
      this.render();
    } catch {
      if (token !== this.leaderboardToken || this.state.screen !== 'leaderboard') return;
      this.state.leaderboardLoading = false;
      this.state.leaderboardError = 'The leaderboard is unavailable right now. Try again soon.';
      this.render();
    }
  }

  private handleClick(event: MouseEvent): void {
    const target = event.target instanceof Element ? event.target.closest<HTMLElement>('[data-action]') : null;
    if (!target) return;
    const action = target.dataset.action;
    if (!action) return;
    this.unlockAudio();
    if (action !== 'toggle-sound') this.sound.play('click');
    switch (action) {
      case 'age':
        this.state.ageBand = (target.dataset.value as AgeBand) ?? this.state.ageBand;
        this.state.saveError = '';
        persistSettings(this.state);
        this.render();
        break;
      case 'mode':
        this.state.questionMode = (target.dataset.value as QuestionMode) ?? this.state.questionMode;
        this.state.saveError = '';
        persistSettings(this.state);
        this.render();
        break;
      case 'start':
        this.startMeet();
        break;
      case 'apparatus-start':
        this.beginApparatus();
        break;
      case 'answer': {
        const index = Number(target.dataset.index);
        if (Number.isInteger(index)) this.answer(index);
        break;
      }
      case 'coach':
        this.sound.play('style');
        this.finishGesture(true);
        break;
      case 'scorecard-next':
        this.nextFromScorecard();
        break;
      case 'apparatus-next':
        this.nextApparatus();
        break;
      case 'save-score':
        void this.saveResultScore();
        break;
      case 'share':
        void this.shareResultScore();
        break;
      case 'play-again':
        this.startMeet();
        break;
      case 'new-setup':
        this.showTitle();
        break;
      case 'toggle-sound':
        this.toggleSound();
        break;
      case 'leaderboard':
        void this.showLeaderboard(this.state.screen === 'results' ? 'results' : 'title');
        break;
      case 'board-period':
        void this.loadLeaderboard(target.dataset.value === 'weekly' ? 'weekly' : 'all');
        break;
      case 'board-back':
        this.state.screen = this.state.leaderboardReturn;
        this.render();
        break;
      case 'home':
        this.showTitle();
        break;
      case 'tryout-open':
        this.showTryoutMenu();
        break;
      case 'tryout-mode':
        this.state.tryoutRoutine = target.dataset.value === 'routine';
        this.render();
        break;
      case 'tryout-apparatus': {
        const apparatus = target.dataset.value as ApparatusId | undefined;
        if (!apparatus || !APPARATUS_BY_ID.has(apparatus)) break;
        if (this.state.screen === 'tryoutMoves' || this.state.tryoutRoutine) {
          this.startTryoutRoutine(apparatus);
        } else {
          this.showTryoutMoves(apparatus);
        }
        break;
      }
      case 'tryout-move': {
        const id = target.dataset.value;
        const move = id ? MOVES_BY_ID.get(id) : null;
        if (move) this.startTryoutSingle(move);
        break;
      }
      case 'tryout-again':
        this.retryTryout();
        break;
      case 'tryout-next':
        this.nextTryoutStep();
        break;
      case 'tryout-back':
        this.tryoutBack();
        break;
      case 'tryout-menu':
        this.showTryoutMenu();
        break;
      case 'tryout-exit':
        this.showTryoutMenu();
        break;
      default:
        break;
    }
  }

  private handleOverlayInput(event: Event): void {
    const target = event.target;
    if (!(target instanceof HTMLInputElement)) return;
    if (target.id === 'setup-name' || target.id === 'result-name') {
      this.state.name = target.value;
      if (target.id === 'result-name') this.state.shareUrl = '';
    }
  }

  private handleOverlayKeydown(event: KeyboardEvent): void {
    if (event.key !== 'Enter') return;
    const target = event.target;
    if (target instanceof HTMLInputElement) {
      if (this.state.screen === 'title') {
        this.startMeet();
      } else if (this.state.screen === 'results') {
        void this.saveResultScore();
      }
    }
  }

  private handleGlobalKeydown(event: KeyboardEvent): void {
    if (event.repeat) return;
    const key = event.key.toLowerCase();
    if (key === 'm') {
      this.toggleSound();
      return;
    }
    if (this.state.screen === 'question') {
      const index = ['1', '2', '3'].indexOf(key) >= 0 ? Number(key) - 1 : ['a', 'b', 'c'].indexOf(key);
      if (index >= 0) {
        event.preventDefault();
        this.answer(index);
      }
      return;
    }
    if (this.state.screen === 'scorecard' && (key === 'enter' || key === ' ')) {
      event.preventDefault();
      if (this.state.mode === 'tryout') this.nextTryoutStep();
      else this.nextFromScorecard();
      return;
    }
    if (this.state.mode === 'meet' && this.state.screen === 'apparatusSummary' && (key === 'enter' || key === ' ')) {
      event.preventDefault();
      this.nextApparatus();
      return;
    }
    if (key === 'escape' && this.state.screen === 'leaderboard') {
      this.state.screen = this.state.leaderboardReturn;
      this.render();
    }
  }

  private toggleSound(): void {
    this.state.muted = this.sound.toggle();
    this.state.volume = this.sound.volumePercent;
    persistSettings(this.state);
    this.render();
    this.announce(this.state.muted ? 'Sound off.' : 'Sound on.');
  }

  private render(): void {
    this.renderHud();
    this.renderOverlay();
    this.overlay.classList.toggle('is-pass-through', this.state.screen === 'aim' || this.state.screen === 'performing');
    const chromeless =
      this.state.screen === 'title' ||
      this.state.screen === 'boot' ||
      this.state.screen === 'leaderboard' ||
      this.state.screen === 'results' ||
      this.state.screen === 'tryoutMenu' ||
      this.state.screen === 'tryoutMoves' ||
      this.state.screen === 'tryoutSummary';
    this.overlay.classList.toggle('has-hud', !chromeless);
    this.hud.classList.toggle('is-hidden', chromeless);
  }

  private renderHud(): void {
    if (this.state.screen === 'title' || this.state.screen === 'boot') {
      this.hud.innerHTML = '';
      return;
    }
    if (this.state.mode === 'tryout') {
      if (
        this.state.screen === 'tryoutMenu' ||
        this.state.screen === 'tryoutMoves' ||
        this.state.screen === 'tryoutSummary'
      ) {
        this.hud.innerHTML = '';
        return;
      }
      const apparatus = this.state.tryoutApparatus
        ? APPARATUS_BY_ID.get(this.state.tryoutApparatus)
        : null;
      this.hud.innerHTML = `
        <div class="hud-inner">
          <div class="hud-left">
            <button class="icon-btn" type="button" data-action="tryout-exit" aria-label="Back to try-out">←</button>
            <div class="hud-apparatus">
              <span class="hud-kicker">TRY-OUT</span>
              <strong>${escapeHtml(apparatus?.name ?? 'Gym')}</strong>
            </div>
          </div>
          <div class="hud-center">
            <span class="hud-kicker">${this.state.tryoutRoutine ? `MOVE ${this.state.tryoutStep + 1}/3` : 'SINGLE MOVE'}</span>
            <span class="hud-live">No questions · no leaderboard</span>
          </div>
          <div class="hud-right">
            <button class="icon-btn" type="button" data-action="toggle-sound" aria-label="${this.state.muted ? 'Unmute' : 'Mute'}">${soundIcon(this.state.muted)}</button>
          </div>
        </div>
      `;
      return;
    }
    const apparatus = APPARATUS_ORDER[this.state.apparatusIndex] ?? 'floor';
    const apparatusDef = APPARATUS_BY_ID.get(apparatus);
    const bestScores = this.state.apparatusResults.map((entry) => entry.best?.judgesScore ?? 0);
    const liveBest = bestAttempt(this.state.currentAttempts)?.judgesScore ?? 0;
    const completedTotal = this.state.apparatusResults.reduce(
      (sum, entry) => sum + (entry.best?.judgesScore ?? 0),
      0,
    );
    const includeLive = ['question', 'aim', 'performing', 'scorecard'].includes(this.state.screen);
    const total = completedTotal + (includeLive ? liveBest : 0);
    const pips = APPARATUS_ORDER.map((id, index) => {
      const done = index < this.state.apparatusIndex;
      const active = index === this.state.apparatusIndex;
      return `<span class="apparatus-pip ${done ? 'is-done' : ''} ${active ? 'is-active' : ''}" title="${escapeHtml(
        apparatusName(id),
      )}">${APPARATUS_BY_ID.get(id)?.shortName ?? id}</span>`;
    }).join('');
    const attemptPips = [0, 1, 2]
      .map(
        (index) =>
          `<span class="attempt-pip ${
            index < this.state.currentAttempts.length ? 'is-done' : index === this.state.attemptIndex && this.state.screen !== 'apparatusSummary' ? 'is-active' : ''
          }"></span>`,
      )
      .join('');
    this.hud.innerHTML = `
      <div class="hud-inner">
        <div class="hud-left">
          <button class="icon-btn" type="button" data-action="home" aria-label="Back to title">←</button>
          <div class="hud-apparatus">
            <span class="hud-kicker">APPARATUS ${this.state.apparatusIndex + 1}/5</span>
            <strong>${escapeHtml(apparatusDef?.name ?? '')}</strong>
            <span class="hud-pips">${pips}</span>
          </div>
        </div>
        <div class="hud-center">
          <span class="hud-kicker">ATTEMPT ${Math.min(3, this.state.currentAttempts.length + (this.state.screen === 'scorecard' ? 0 : 1))}/3</span>
          <div class="attempt-pips">${attemptPips}</div>
          <span class="hud-live">${liveBest > 0 ? `Best ${formatScore(liveBest)}` : 'Ready'}</span>
        </div>
        <div class="hud-right">
          <div class="hud-score"><span>${formatScore(total)}</span><small>meet</small></div>
            <button class="icon-btn" type="button" data-action="toggle-sound" aria-label="${this.state.muted ? 'Unmute' : 'Mute'}">${soundIcon(this.state.muted)}</button>
        </div>
      </div>
      <div class="hud-sub">${apparatusDef ? escapeHtml(apparatusDef.subtitle) : ''} · ${bestScores.length > 0 ? `last best ${formatScore(bestScores[bestScores.length - 1])}` : 'answer · trace · stick it'}</div>
    `;
  }

  private renderOverlay(): void {
    switch (this.state.screen) {
      case 'title':
        this.overlay.innerHTML = this.titleMarkup();
        break;
      case 'apparatusIntro':
        this.overlay.innerHTML = this.apparatusIntroMarkup();
        break;
      case 'question':
        this.overlay.innerHTML = this.questionMarkup();
        break;
      case 'aim':
        this.overlay.innerHTML = this.aimMarkup();
        break;
      case 'performing':
        this.overlay.innerHTML = this.performingMarkup();
        break;
      case 'scorecard':
        this.overlay.innerHTML = this.scorecardMarkup();
        break;
      case 'apparatusSummary':
        this.overlay.innerHTML = this.apparatusSummaryMarkup();
        break;
      case 'results':
        this.overlay.innerHTML = this.resultsMarkup();
        break;
      case 'leaderboard':
        this.overlay.innerHTML = this.leaderboardMarkup();
        break;
      case 'tryoutMenu':
        this.overlay.innerHTML = this.tryoutMenuMarkup();
        break;
      case 'tryoutMoves':
        this.overlay.innerHTML = this.tryoutMovesMarkup();
        break;
      case 'tryoutSummary':
        this.overlay.innerHTML = this.tryoutSummaryMarkup();
        break;
      default:
        this.overlay.innerHTML = '';
    }
  }

  private titleMarkup(): string {
    const ageButtons = AGE_BANDS.map(
      (band) => `
        <button class="chip ${this.state.ageBand === band.id ? 'is-on' : ''}" type="button" data-action="age" data-value="${band.id}">
          <strong>${escapeHtml(band.label)}</strong><span>${escapeHtml(band.shortLabel)}</span>
        </button>`,
    ).join('');
    const modeButtons = QUESTION_MODES.map(
      (mode) => `
        <button class="chip ${this.state.questionMode === mode.id ? 'is-on' : ''}" type="button" data-action="mode" data-value="${mode.id}">
          <strong>${escapeHtml(mode.label)}</strong><span>${escapeHtml(mode.description)}</span>
        </button>`,
    ).join('');
    return `
      <main class="shell title-shell">
        <div class="title-top">
          <div class="brand-mark" aria-hidden="true"><span>G</span></div>
          <div class="title-actions">
            <button class="btn btn-ghost btn-small" type="button" data-action="leaderboard">Leaderboard</button>
          <button class="icon-btn" type="button" data-action="toggle-sound" aria-label="${this.state.muted ? 'Unmute' : 'Mute'}">${soundIcon(this.state.muted)}</button>
          </div>
        </div>
        <div class="title-copy">
          <p class="eyebrow">FIVE APPARATUS · FIFTEEN QUESTIONS · ONE MEET</p>
          <h1>Gymnastic<span>-tastic</span></h1>
          <p class="title-sub">Answer maths or spelling, then trace the move. Stick the landing and put your name on the board.</p>
        </div>
        <section class="panel setup-panel">
          <div class="setup-row">
            <div>
              <p class="panel-label">Age band</p>
              <div class="chip-row">${ageButtons}</div>
            </div>
            <div>
              <p class="panel-label">Questions</p>
              <div class="chip-row">${modeButtons}</div>
            </div>
          </div>
          <label class="name-label" for="setup-name">Gymnast name</label>
          <input id="setup-name" class="name-input" type="text" maxlength="24" autocomplete="off" autocapitalize="words" spellcheck="false" enterkeyhint="done" value="${escapeHtml(this.state.name)}" placeholder="e.g. Ava the Brave" />
          <p class="hint">${this.state.saveError ? escapeHtml(this.state.saveError) : '2-24 characters. No links or emails.'}</p>
          <button class="btn btn-primary btn-big" type="button" data-action="start">Start the meet</button>
          <button class="btn btn-secondary btn-big" type="button" data-action="tryout-open">Try-out gym · no questions</button>
          <div class="title-foot">
            <span>Floor</span><span>Beam</span><span>Vault</span><span>High bar</span><span>Trampoline</span>
          </div>
        </section>
        <p class="title-note">Every question unlocks a move. Easy and medium questions unlock the easy version; hard questions unlock the big one. A wrong answer still gets a style-only version.</p>
      </main>
    `;
  }

  private apparatusIntroMarkup(): string {
    const apparatus = APPARATUS_ORDER[this.state.apparatusIndex];
    const def = APPARATUS_BY_ID.get(apparatus);
    const easy = moveFor(apparatus, 'easy');
    const hard = moveFor(apparatus, 'hard');
    const total = this.state.apparatusResults.reduce((sum, entry) => sum + (entry.best?.judgesScore ?? 0), 0);
    return `
      <main class="shell">
        <section class="panel intro-panel">
          <p class="eyebrow">APPARATUS ${this.state.apparatusIndex + 1} OF 5</p>
          <h2>${escapeHtml(def?.name ?? '')}</h2>
          <p class="panel-sub">${escapeHtml(def?.subtitle ?? '')} · 3 attempts · easy → medium → hard</p>
          <div class="move-grid">
            <article class="move-card is-easy">
              <div class="move-card-top"><span class="tag">EASY / MEDIUM</span><span class="difficulty">D ${easy.difficulty.toFixed(1)}</span></div>
              <h3>${escapeHtml(easy.name)}</h3>
              ${gestureSvg(easy.gesture.strokes[0], def?.accent ?? '#ffd36a')}
              <p>${escapeHtml(easy.gesture.hint)}</p>
            </article>
            <article class="move-card is-hard">
              <div class="move-card-top"><span class="tag">HARD</span><span class="difficulty">D ${hard.difficulty.toFixed(1)}</span></div>
              <h3>${escapeHtml(hard.name)}</h3>
              ${gestureSvg(hard.gesture.strokes[0], def?.accent ?? '#ffd36a')}
              <p>${escapeHtml(hard.gesture.hint)}</p>
            </article>
          </div>
          <div class="intro-foot">
            <span>Meet total <strong>${formatScore(total)}</strong></span>
            <button class="btn btn-primary" type="button" data-action="apparatus-start">Begin ${escapeHtml(def?.name ?? '')}</button>
          </div>
        </section>
      </main>
    `;
  }

  private questionMarkup(): string {
    const entry = this.state.currentQuestion;
    if (!entry) return '';
    const question = entry.question;
    const move = moveFor(entry.apparatus, entry.variant);
    const def = APPARATUS_BY_ID.get(entry.apparatus);
    const feedback = this.state.feedback;
    const choiceButtons = question.choices
      .map((choice, index) => {
        const isChosen = feedback?.choice === choice;
        const isAnswer = feedback?.answer === choice;
        const className = [
          'choice',
          feedback && isAnswer ? 'is-correct' : '',
          feedback && isChosen && !isAnswer ? 'is-wrong' : '',
        ]
          .filter(Boolean)
          .join(' ');
        return `<button class="${className}" type="button" data-action="answer" data-index="${index}">
          <span class="choice-key">${index + 1}</span>
          <span>${escapeHtml(choice)}</span>
        </button>`;
      })
      .join('');
    return `
      <main class="shell question-shell">
        <section class="panel question-panel">
          <div class="question-topline">
            <span class="tag">${escapeHtml(attemptLabel(this.state.attemptIndex))} · ${escapeHtml(question.type === 'math' ? 'MATHS' : 'SPELLING')}</span>
            <span class="timer-clock"><span id="question-clock">${QUESTION_SECONDS.toFixed(1)}</span>s</span>
          </div>
          <div class="question-timer"><div id="question-fill" class="question-fill"></div></div>
          <p class="question-kicker">${escapeHtml(def?.name ?? '')} · ${escapeHtml(question.type === 'math' ? 'Quick maths' : 'Spell it')}</p>
          <h2 class="question-prompt">${escapeHtml(question.prompt)}</h2>
          <div class="choices">${choiceButtons}</div>
          <div class="question-move">
            <div>
              <p class="panel-label">Move at stake</p>
              <strong>${escapeHtml(move.name)}</strong>
              <span>D ${move.difficulty.toFixed(1)} · ${escapeHtml(move.gesture.label)}</span>
            </div>
            ${gestureSvg(move.gesture.strokes[0], def?.accent ?? '#ffd36a')}
          </div>
          ${feedback ? `<p class="feedback ${feedback.correct ? 'is-good' : 'is-bad'}">${feedback.correct ? 'Correct! Get ready to trace.' : `The answer is ${escapeHtml(feedback.answer)}. Coach-assisted version.`}</p>` : ''}
        </section>
      </main>
    `;
  }

  private aimMarkup(): string {
    const move = this.state.currentMove;
    const session = this.state.gestureSession;
    if (!move) return '';
    const phase = session?.phase ?? 'trace';
    const cue =
      phase === 'tap'
        ? 'Tap once to finish the shape.'
        : phase === 'hold'
          ? 'Press and hold to keep the shape tight.'
          : move.skill === 'release'
            ? 'Start the swipe as the marker crosses the bright zone.'
            : move.skill === 'apex'
              ? 'Start the circle at the top of the bounce.'
              : move.gesture.hint;
    const title = phase === 'tap' ? 'Finish the shape' : phase === 'hold' ? 'Hold the shape' : 'Trace the move';
    return `
      <div class="gesture-hint">
        <p class="eyebrow">${escapeHtml(title)}</p>
        <h2>${escapeHtml(move.name)}</h2>
        <p>${escapeHtml(cue)}</p>
        <div class="gesture-meta">
          <span>D ${move.difficulty.toFixed(1)}</span>
          <span>${escapeHtml(move.gesture.label)}</span>
          <span>${escapeHtml(move.skill)}</span>
        </div>
        <div class="gesture-actions">
          ${this.state.mode === 'tryout' ? '<button class="btn btn-ghost btn-small gesture-back" type="button" data-action="tryout-back">Back</button>' : ''}
          <button class="btn btn-ghost btn-small gesture-skip" type="button" data-action="coach">Let the coach spot you</button>
        </div>
      </div>
    `;
  }

  private performingMarkup(): string {
    return `<div class="performing-hint"><span class="dot"></span> In the air — watch the landing.</div>`;
  }

  private scorecardMarkup(): string {
    const scorecard = this.state.scorecard;
    if (!scorecard) return '';
    const result = scorecard.result;
    const tryout = Boolean(scorecard.tryout);
    const tryoutFoot = tryout
      ? `<div class="scorecard-foot">
            <span>${this.state.tryoutRoutine ? `Try-out routine · move ${this.state.tryoutStep + 1}/3` : 'Try-out · single move'}</span>
            <div class="scorecard-actions">
              <button class="btn btn-secondary" type="button" data-action="tryout-again">Try again</button>
              <button class="btn btn-primary" type="button" data-action="tryout-next">${
                this.state.tryoutRoutine
                  ? this.state.tryoutStep < 2
                    ? 'Next move'
                    : 'Routine summary'
                  : 'Back to moves'
              }</button>
            </div>
          </div>`
      : `<div class="scorecard-foot">
            <span>${attemptGrade(result)} · attempt ${this.state.currentAttempts.length}/3</span>
            <button class="btn btn-primary" type="button" data-action="scorecard-next">${this.state.currentAttempts.length >= 3 ? 'Apparatus summary' : 'Next attempt'}</button>
          </div>`;
    return `
      <main class="shell">
        <section class="panel scorecard-panel ${result.correct ? 'is-good' : 'is-style'}">
          <p class="eyebrow">${tryout ? 'TRY-OUT SCORECARD' : result.correct ? 'JUDGES SCORECARD' : 'STYLE-ONLY ATTEMPT'}</p>
          <h2>${escapeHtml(scorecard.move.name)}</h2>
          <p class="panel-sub">${result.correct ? escapeHtml(result.note) : 'The coach stepped in. You still earned style points.'}</p>
          <div class="score-grid">
            <div><span>Execution</span><strong>${result.correct ? formatScore(result.execution) : '—'}</strong></div>
            <div><span>Difficulty</span><strong>${formatScore(result.difficulty)}</strong></div>
            <div class="is-total"><span>Judges</span><strong>${result.correct ? formatScore(result.judgesScore) : '—'}</strong></div>
            <div><span>Landing</span><strong>${escapeHtml(landingLabel(result.landing))}</strong></div>
          </div>
          <div class="points-burst"><span>+${formatPoints(result.points)}</span> points</div>
          ${tryoutFoot}
        </section>
      </main>
    `;
  }

  private apparatusSummaryMarkup(): string {
    const result = this.state.apparatusResults[this.state.apparatusResults.length - 1];
    if (!result) return '';
    const def = APPARATUS_BY_ID.get(result.apparatus);
    const attemptRows = result.attempts
      .map(
        (attempt, index) => `
          <div class="attempt-row">
            <span>${attemptLabel(index)}</span>
            <strong>${attempt.correct ? formatScore(attempt.judgesScore) : 'Style'}</strong>
            <span>${attempt.correct ? '+' + formatPoints(attempt.points) : '+' + formatPoints(attempt.points)}</span>
          </div>`,
      )
      .join('');
    const total = this.state.apparatusResults.reduce((sum, entry) => sum + (entry.best?.judgesScore ?? 0), 0);
    return `
      <main class="shell">
        <section class="panel summary-panel">
          <p class="eyebrow">APPARATUS COMPLETE</p>
          <h2>${escapeHtml(def?.name ?? '')}</h2>
          <p class="panel-sub">Best attempt counts. Points from all three attempts are kept.</p>
          <div class="big-score"><strong>${formatScore(result.best?.judgesScore ?? 0)}</strong><span>best judges score</span></div>
          <div class="attempt-list">${attemptRows}</div>
          <div class="intro-foot">
            <span>Meet total <strong>${formatScore(total)}</strong></span>
            <button class="btn btn-primary" type="button" data-action="apparatus-next">${this.state.apparatusIndex >= 4 ? 'See results' : 'Next apparatus'}</button>
          </div>
        </section>
      </main>
    `;
  }

  private tryoutMenuMarkup(): string {
    const cards = APPARATUS.map((def) => {
      const easy = moveFor(def.id, 'easy');
      const hard = moveFor(def.id, 'hard');
      return `<button class="tryout-card" type="button" data-action="tryout-apparatus" data-value="${def.id}">
        <span class="tryout-card-accent" style="--accent:${def.accent}"></span>
        <span class="tryout-card-top"><strong>${escapeHtml(def.name)}</strong><em>${escapeHtml(def.shortName)}</em></span>
        <span class="tryout-card-sub">${escapeHtml(def.subtitle)}</span>
        <span class="tryout-card-moves">${escapeHtml(easy.shortName)} · ${escapeHtml(hard.shortName)}</span>
        <span class="tryout-card-cta">${this.state.tryoutRoutine ? 'Start routine' : 'Choose move'}</span>
      </button>`;
    }).join('');
    return `
      <main class="shell tryout-shell">
        <section class="panel tryout-panel">
          <div class="board-top">
            <div>
              <p class="eyebrow">TRY-OUT GYM</p>
              <h2>Choose an apparatus</h2>
            </div>
            <button class="icon-btn" type="button" data-action="home" aria-label="Back to title">←</button>
          </div>
          <p class="panel-sub">No maths, no spelling, no leaderboard. Pick a move or run a three-move apparatus routine and work on the shapes.</p>
          <div class="tryout-toggle" role="group" aria-label="Try-out mode">
            <button class="chip ${this.state.tryoutRoutine ? '' : 'is-on'}" type="button" data-action="tryout-mode" data-value="single"><strong>Single move</strong><span>Choose easy or hard</span></button>
            <button class="chip ${this.state.tryoutRoutine ? 'is-on' : ''}" type="button" data-action="tryout-mode" data-value="routine"><strong>Apparatus routine</strong><span>Easy → easy → hard</span></button>
          </div>
          <div class="tryout-grid">${cards}</div>
        </section>
      </main>
    `;
  }

  private tryoutMovesMarkup(): string {
    const apparatus = this.state.tryoutApparatus;
    if (!apparatus) return '';
    const def = APPARATUS_BY_ID.get(apparatus);
    const easy = moveFor(apparatus, 'easy');
    const hard = moveFor(apparatus, 'hard');
    const card = (move: MoveDef, tag: string) => `<button class="move-card tryout-move-card" type="button" data-action="tryout-move" data-value="${move.id}">
      <span class="move-card-top"><span class="tag">${tag}</span><span class="difficulty">D ${move.difficulty.toFixed(1)}</span></span>
      <strong class="tryout-move-name">${escapeHtml(move.name)}</strong>
      ${gestureSvg(move.gesture.strokes[0], def?.accent ?? '#ffd36a')}
      <span class="tryout-move-hint">${escapeHtml(move.gesture.hint)}</span>
      <span class="tryout-card-cta">Try this move</span>
    </button>`;
    return `
      <main class="shell">
        <section class="panel tryout-panel">
          <div class="board-top">
            <div>
              <p class="eyebrow">TRY-OUT · ${escapeHtml(def?.name ?? '')}</p>
              <h2>Choose a move</h2>
            </div>
            <button class="icon-btn" type="button" data-action="tryout-menu" aria-label="Back to apparatus">←</button>
          </div>
          <p class="panel-sub">${escapeHtml(def?.subtitle ?? '')}. Trace the target, watch the shape, then try it again.</p>
          <div class="tryout-move-grid">
            ${card(easy, 'EASY VARIANT')}
            ${card(hard, 'HARD VARIANT')}
          </div>
          <div class="intro-foot">
            <span>Or run all three moves without questions</span>
            <button class="btn btn-secondary" type="button" data-action="tryout-apparatus" data-value="${apparatus}">Start apparatus routine</button>
          </div>
        </section>
      </main>
    `;
  }

  private tryoutSummaryMarkup(): string {
    const apparatus = this.state.tryoutApparatus;
    const attempts = this.state.tryoutAttempts;
    const def = apparatus ? APPARATUS_BY_ID.get(apparatus) : null;
    const rows = attempts
      .map(
        (attempt, index) => `<div class="attempt-row">
          <span>Move ${index + 1}</span>
          <strong>${formatScore(attempt.judgesScore)}</strong>
          <span>+${formatPoints(attempt.points)}</span>
        </div>`,
      )
      .join('');
    const total = attempts.reduce((sum, attempt) => sum + attempt.judgesScore, 0);
    const points = attempts.reduce((sum, attempt) => sum + attempt.points, 0);
    return `
      <main class="shell">
        <section class="panel summary-panel">
          <p class="eyebrow">TRY-OUT ROUTINE COMPLETE</p>
          <h2>${escapeHtml(def?.name ?? '')}</h2>
          <p class="panel-sub">No leaderboard entry. This is just for the shapes and timing.</p>
          <div class="big-score"><strong>${formatScore(total)}</strong><span>judges total</span></div>
          <div class="attempt-list">${rows}</div>
          <div class="results-meta">
            <span><strong>${formatPoints(points)}</strong> points</span>
          </div>
          <div class="results-actions">
            <button class="btn btn-primary" type="button" data-action="tryout-apparatus" data-value="${apparatus ?? 'floor'}">Try routine again</button>
            <button class="btn btn-secondary" type="button" data-action="tryout-menu">Another apparatus</button>
            <button class="btn btn-ghost" type="button" data-action="home">Back to title</button>
          </div>
        </section>
      </main>
    `;
  }

  private resultsMarkup(): string {
    const result = this.state.results;
    if (!result) return '';
    const rows = APPARATUS_ORDER.map((id) => {
      const entry = result.apparatus.find((item) => item.apparatus === id);
      return `<div class="result-row"><span>${escapeHtml(apparatusName(id))}</span><strong>${formatScore(entry?.best?.judgesScore ?? 0)}</strong></div>`;
    }).join('');
    const saveText = this.state.savedRank
      ? `Saved · rank ${this.state.savedRank}`
      : this.state.saving
        ? 'Saving…'
        : 'Save to leaderboard';
    return `
      <main class="shell results-shell">
        <section class="panel results-panel">
          <p class="eyebrow">MEET COMPLETE</p>
          <div class="results-hero">
            <div>
              <h2>${formatScore(result.totalScore)}</h2>
              <p class="panel-sub">${escapeHtml(ageBandLabel(result.ageBand))} · ${escapeHtml(questionModeLabel(result.questionMode))}</p>
            </div>
            <div class="stars">${starMarkup(result.stars)}</div>
          </div>
          <div class="results-meta">
            <span><strong>${formatPoints(result.points)}</strong> points</span>
            <span><strong>${formatDuration(result.durationMs)}</strong> meet time</span>
          </div>
          <div class="result-list">${rows}</div>
          <label class="name-label" for="result-name">Name on the board</label>
          <input id="result-name" class="name-input" type="text" maxlength="24" autocomplete="off" autocapitalize="words" spellcheck="false" enterkeyhint="done" value="${escapeHtml(this.state.name)}" />
          <p class="hint">${this.state.saveError ? escapeHtml(this.state.saveError) : 'Your score goes to the global board.'}</p>
          <div class="results-actions">
            <button class="btn btn-primary" type="button" data-action="save-score" ${this.state.savedRank ? 'disabled' : ''}>${saveText}</button>
            <button class="btn btn-secondary" type="button" data-action="share">Share card</button>
            <button class="btn btn-ghost" type="button" data-action="leaderboard">Leaderboard</button>
          </div>
          <div class="results-foot">
            <button class="btn btn-ghost" type="button" data-action="new-setup">Change setup</button>
            <button class="btn btn-secondary" type="button" data-action="play-again">New meet</button>
          </div>
        </section>
      </main>
    `;
  }

  private leaderboardMarkup(): string {
    const entries = this.state.leaderboardEntries;
    const rows = entries
      ? entries
          .map(
            (entry) => `
              <div class="board-row ${this.state.savedRank && entry.rank === this.state.savedRank ? 'is-you' : ''}">
                <span class="board-rank">${entry.rank}</span>
                <span class="board-name">${escapeHtml(entry.name)}</span>
                <span class="board-detail">${escapeHtml(ageBandLabel(entry.ageBand))} · ${escapeHtml(questionModeLabel(entry.questionMode))}</span>
                <span class="board-score">${formatScore(entry.totalScore)}</span>
                <span class="board-points">${formatPoints(entry.points)}</span>
                <span class="board-date">${escapeHtml(formatBoardDate(entry.createdAt))}</span>
              </div>`,
          )
          .join('')
      : '';
    return `
      <main class="shell board-shell">
        <section class="panel board-panel">
          <div class="board-top">
            <div>
              <p class="eyebrow">TOP RANGERS</p>
              <h2>Leaderboard</h2>
            </div>
            <button class="icon-btn" type="button" data-action="board-back" aria-label="Back">✕</button>
          </div>
          <div class="board-tabs">
            <button class="chip ${this.state.leaderboardPeriod === 'all' ? 'is-on' : ''}" type="button" data-action="board-period" data-value="all">All time</button>
            <button class="chip ${this.state.leaderboardPeriod === 'weekly' ? 'is-on' : ''}" type="button" data-action="board-period" data-value="weekly">This week</button>
          </div>
          <div class="board-head"><span>#</span><span>Name</span><span>Meet</span><span>Score</span><span>Points</span><span>When</span></div>
          <div class="board-list">
            ${
              this.state.leaderboardLoading
                ? '<p class="board-loading">Checking the board…</p>'
                : this.state.leaderboardError
                  ? `<p class="board-loading">${escapeHtml(this.state.leaderboardError)}</p>`
                  : rows || '<p class="board-loading">No scores yet. Be the first gymnast.</p>'
            }
          </div>
          <button class="btn btn-primary" type="button" data-action="board-back">Back</button>
        </section>
      </main>
    `;
  }
}
