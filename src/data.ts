import type {
  AgeBand,
  AgeBandDef,
  ApparatusDef,
  ApparatusId,
  GestureDef,
  GestureKind,
  LandingKind,
  MoveDef,
  MoveVariant,
  Point,
  QuestionMode,
  QuestionModeDef,
} from './types.ts';

export const APPARATUS_ORDER: ApparatusId[] = ['floor', 'beam', 'vault', 'high-bar', 'trampoline'];

export const APPARATUS: ApparatusDef[] = [
  {
    id: 'floor',
    name: 'Floor',
    shortName: 'FX',
    subtitle: 'Tumbling pass',
    accent: '#ffcf5a',
    easyMoveId: 'floor-standing-bhs',
    hardMoveId: 'floor-roundoff-bhs',
  },
  {
    id: 'beam',
    name: 'Beam',
    shortName: 'BB',
    subtitle: 'Balance beam',
    accent: '#8fe3c1',
    easyMoveId: 'beam-side-aerial',
    hardMoveId: 'beam-front-aerial',
  },
  {
    id: 'vault',
    name: 'Vault',
    shortName: 'VT',
    subtitle: 'Power vault',
    accent: '#ff9f6e',
    easyMoveId: 'vault-tuck',
    hardMoveId: 'vault-layout',
  },
  {
    id: 'high-bar',
    name: 'High bar',
    shortName: 'HB',
    subtitle: 'Release and catch',
    accent: '#9fb8ff',
    easyMoveId: 'high-bar-flyaway',
    hardMoveId: 'high-bar-kovacs',
  },
  {
    id: 'trampoline',
    name: 'Trampoline',
    shortName: 'TR',
    subtitle: 'Big air',
    accent: '#f5a6ff',
    easyMoveId: 'trampoline-backflip',
    hardMoveId: 'trampoline-frontflip',
  },
];

export const APPARATUS_BY_ID = new Map(APPARATUS.map((entry) => [entry.id, entry]));

function circle(cx: number, cy: number, radius: number, clockwise: boolean, steps = 14): Point[] {
  const points: Point[] = [];
  for (let i = 0; i <= steps; i += 1) {
    const angle = (i / steps) * Math.PI * 2 * (clockwise ? 1 : -1) - Math.PI / 2;
    points.push({
      x: cx + Math.cos(angle) * radius,
      y: cy + Math.sin(angle) * radius,
    });
  }
  return points;
}

function gesture(
  kind: GestureKind,
  label: string,
  hint: string,
  strokes: Point[][],
  targetDurationMs: number,
  secondary: GestureDef['secondary'] = 'none',
  secondaryTargetMs = 0,
): GestureDef {
  return { kind, label, hint, strokes, targetDurationMs, secondary, secondaryTargetMs };
}

export const MOVES: MoveDef[] = [
  {
    id: 'floor-standing-bhs',
    apparatus: 'floor',
    variant: 'easy',
    name: 'Standing back handspring',
    shortName: 'Back handspring',
    difficulty: 2.0,
    skill: 'rhythm',
    animation: 'floor-standing',
    description: 'Throw backwards, rebound forward and stick the landing.',
    gesture: gesture(
      'back-forward',
      'Back, then forward',
      'Swipe backward, then rebound forward in one smooth rhythm.',
      [
        [
          { x: 0.78, y: 0.5 },
          { x: 0.24, y: 0.5 },
          { x: 0.78, y: 0.5 },
        ],
      ],
      900,
    ),
  },
  {
    id: 'floor-roundoff-bhs',
    apparatus: 'floor',
    variant: 'hard',
    name: 'Round-off back handspring',
    shortName: 'Round-off pass',
    difficulty: 2.4,
    skill: 'rhythm',
    animation: 'floor-roundoff',
    description: 'Round-off into a back handspring. Fast feet, big rebound.',
    gesture: gesture(
      'diagonal-forward-back',
      'Round-off V',
      'Swipe up-forward, then snap back through the V.',
      [
        [
          { x: 0.2, y: 0.7 },
          { x: 0.8, y: 0.3 },
          { x: 0.2, y: 0.62 },
        ],
      ],
      1000,
    ),
  },
  {
    id: 'beam-side-aerial',
    apparatus: 'beam',
    variant: 'easy',
    name: 'Side aerial',
    shortName: 'Side aerial',
    difficulty: 2.8,
    skill: 'line',
    animation: 'beam-side',
    description: 'A no-hands cartwheel along the beam. Keep the line long.',
    gesture: gesture(
      'diagonal-up',
      'Beam diagonal',
      'Swipe diagonally along the beam in one straight line.',
      [
        [
          { x: 0.24, y: 0.74 },
          { x: 0.76, y: 0.26 },
        ],
      ],
      520,
      'tap',
      650,
    ),
  },
  {
    id: 'beam-front-aerial',
    apparatus: 'beam',
    variant: 'hard',
    name: 'Front aerial',
    shortName: 'Front aerial',
    difficulty: 3.1,
    skill: 'line',
    animation: 'beam-front',
    description: 'A forward aerial with a tight finish on the beam.',
    gesture: gesture(
      'v-forward',
      'Forward V',
      'Swipe up, then forward and down in a clean V.',
      [
        [
          { x: 0.5, y: 0.76 },
          { x: 0.68, y: 0.28 },
          { x: 0.86, y: 0.56 },
        ],
      ],
      580,
      'tap',
      650,
    ),
  },
  {
    id: 'vault-tuck',
    apparatus: 'vault',
    variant: 'easy',
    name: 'Tuck vault',
    shortName: 'Tuck',
    difficulty: 2.6,
    skill: 'hold',
    animation: 'vault-tuck',
    description: 'Pop off the vault, tuck tight and land clean.',
    gesture: gesture(
      'short-up-tap',
      'Short pop + tuck',
      'Short swipe up, then tap to tuck.',
      [
        [
          { x: 0.5, y: 0.72 },
          { x: 0.5, y: 0.48 },
        ],
      ],
      500,
      'tap',
      750,
    ),
  },
  {
    id: 'vault-layout',
    apparatus: 'vault',
    variant: 'hard',
    name: 'Layout vault',
    shortName: 'Layout',
    difficulty: 3.2,
    skill: 'hold',
    animation: 'vault-layout',
    description: 'Long up-swing, hold the layout tight and float the landing.',
    gesture: gesture(
      'long-up-hold',
      'Long up + hold',
      'Long swipe up, then hold still to keep the layout.',
      [
        [
          { x: 0.5, y: 0.8 },
          { x: 0.5, y: 0.2 },
        ],
      ],
      620,
      'hold',
      700,
    ),
  },
  {
    id: 'high-bar-flyaway',
    apparatus: 'high-bar',
    variant: 'easy',
    name: 'Flyaway',
    shortName: 'Flyaway',
    difficulty: 3.0,
    skill: 'release',
    animation: 'bar-flyaway',
    description: 'Release at the top of the swing and flip to the mat.',
    gesture: gesture(
      'release-up',
      'Release up',
      'Swipe up inside the release window.',
      [
        [
          { x: 0.5, y: 0.76 },
          { x: 0.5, y: 0.18 },
        ],
      ],
      420,
    ),
  },
  {
    id: 'high-bar-kovacs',
    apparatus: 'high-bar',
    variant: 'hard',
    name: 'Kovacs-style release',
    shortName: 'Kovacs',
    difficulty: 3.8,
    skill: 'release',
    animation: 'bar-kovacs',
    description: 'Loop over the bar, release and re-catch. The big one.',
    gesture: gesture(
      'back-loop',
      'Back loop',
      'Trace the backward loop, then finish the catch.',
      [
        [
          { x: 0.5, y: 0.56 },
          { x: 0.33, y: 0.38 },
          { x: 0.5, y: 0.2 },
          { x: 0.68, y: 0.38 },
          { x: 0.5, y: 0.56 },
        ],
      ],
      760,
    ),
  },
  {
    id: 'trampoline-backflip',
    apparatus: 'trampoline',
    variant: 'easy',
    name: 'Backflip',
    shortName: 'Backflip',
    difficulty: 2.8,
    skill: 'apex',
    animation: 'tramp-back',
    description: 'Bounce, rotate backwards at the apex and stick it.',
    gesture: gesture(
      'back-circle',
      'Back circle',
      'Draw a backward circle at the apex.',
      [circle(0.5, 0.42, 0.24, false)],
      760,
    ),
  },
  {
    id: 'trampoline-frontflip',
    apparatus: 'trampoline',
    variant: 'hard',
    name: 'Frontflip',
    shortName: 'Frontflip',
    difficulty: 3.0,
    skill: 'apex',
    animation: 'tramp-front',
    description: 'Forward rotation at the apex. Add another loop for a bonus.',
    gesture: gesture(
      'front-circle',
      'Front circle',
      'Draw a forward circle at the apex.',
      [circle(0.5, 0.42, 0.24, true)],
      760,
    ),
  },
];

export const MOVES_BY_ID = new Map(MOVES.map((move) => [move.id, move]));

export function moveFor(apparatus: ApparatusId, variant: MoveVariant): MoveDef {
  const def = APPARATUS_BY_ID.get(apparatus);
  if (!def) throw new Error(`Unknown apparatus ${apparatus}`);
  const id = variant === 'easy' ? def.easyMoveId : def.hardMoveId;
  const move = MOVES_BY_ID.get(id);
  if (!move) throw new Error(`Missing move ${id}`);
  return move;
}

export const AGE_BANDS: AgeBandDef[] = [
  {
    id: '8-10',
    label: 'Juniors',
    shortLabel: '8-10',
    description: 'Friendly questions, big moves, plenty of runway.',
    mathBase: 1,
    spellingBase: 1,
  },
  {
    id: '11-13',
    label: 'Seniors',
    shortLabel: '11-13',
    description: 'A proper meet with a little more thinking.',
    mathBase: 2,
    spellingBase: 2,
  },
  {
    id: '13+',
    label: 'Elite',
    shortLabel: '13+',
    description: 'Trickier questions and the full difficulty range.',
    mathBase: 3,
    spellingBase: 3,
  },
];

export const AGE_BAND_BY_ID = new Map(AGE_BANDS.map((band) => [band.id, band]));

export const QUESTION_MODES: QuestionModeDef[] = [
  {
    id: 'both',
    label: 'Both',
    description: '9 spelling + 6 maths',
    spellingCount: 9,
    mathCount: 6,
  },
  {
    id: 'math',
    label: 'Maths',
    description: '15 maths questions',
    spellingCount: 0,
    mathCount: 15,
  },
  {
    id: 'spelling',
    label: 'Spelling',
    description: '15 spelling questions',
    spellingCount: 15,
    mathCount: 0,
  },
];

export const QUESTION_MODE_BY_ID = new Map(QUESTION_MODES.map((mode) => [mode.id, mode]));

export const TIER_ORDER: Array<'easy' | 'medium' | 'hard'> = ['easy', 'medium', 'hard'];

export const SCORING = {
  minExecution: 5,
  maxExecution: 10,
  starTwo: 50,
  starThree: 60,
  maxApparatusScore: 13.8,
  maxPointsPerMeet: 30000,
  minMeetDurationMs: 45_000,
  maxMeetDurationMs: 1_800_000,
  landingBonus: {
    stuck: 50,
    step: 20,
    'hand-touch': 0,
    'style-only': 0,
  } satisfies Record<LandingKind, number>,
  landingDeduction: {
    stuck: 0,
    step: 0.45,
    'hand-touch': 1.6,
    'style-only': 0,
  } satisfies Record<LandingKind, number>,
};

export function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

export function round(value: number, places = 1): number {
  const factor = 10 ** places;
  return Math.round(value * factor) / factor;
}

export function starsFor(total: number): number {
  if (total >= SCORING.starThree) return 3;
  if (total >= SCORING.starTwo) return 2;
  return 1;
}

export function apparatusName(id: ApparatusId): string {
  return APPARATUS_BY_ID.get(id)?.name ?? id;
}

export function questionTierForAttempt(attemptIndex: number): 'easy' | 'medium' | 'hard' {
  return TIER_ORDER[Math.max(0, Math.min(2, attemptIndex))];
}

export function variantForTier(tier: 'easy' | 'medium' | 'hard'): MoveVariant {
  return tier === 'hard' ? 'hard' : 'easy';
}

export function ageBandLabel(id: AgeBand): string {
  return AGE_BAND_BY_ID.get(id)?.label ?? id;
}

export function questionModeLabel(id: QuestionMode): string {
  return QUESTION_MODE_BY_ID.get(id)?.label ?? id;
}
