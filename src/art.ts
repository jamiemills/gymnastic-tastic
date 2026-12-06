import {
  APPARATUS_BY_ID,
  APPARATUS_ORDER,
  clamp,
  round,
} from './data.ts';
import type { ApparatusId, GestureStroke, MoveAnimation, MoveDef, Point } from './types.ts';

const TAU = Math.PI * 2;
const WORLD_WIDTH = 1000;
const WORLD_HEIGHT = 620;
const FLOOR_Y = 520;

export interface GymnastLook {
  skin: string;
  skinShade: string;
  leotard: string;
  leotardShade: string;
  trim: string;
  hair: string;
  hairShade: string;
}

export const DEFAULT_LOOK: GymnastLook = {
  skin: '#c98a5b',
  skinShade: '#a66f46',
  leotard: '#f25f8d',
  leotardShade: '#c73f6d',
  trim: '#ffd36a',
  hair: '#2a1712',
  hairShade: '#160c0a',
};

export interface PerformState {
  move: MoveDef;
  startMs: number;
  durationMs: number;
  quality: number;
  extraRotations: number;
}

export interface GestureView {
  active: boolean;
  move: MoveDef | null;
  phase: 'wait' | 'trace' | 'tap' | 'hold';
  userStrokes: Point[][];
  currentStroke: Point[];
  cueProgress: number;
  cueInWindow: boolean;
  accent: string;
  reducedMotion: boolean;
}

export interface RenderState {
  apparatus: ApparatusId;
  time: number;
  performing: PerformState | null;
  gesture: GestureView | null;
  look: GymnastLook;
  reducedMotion: boolean;
}

interface Pose {
  torsoLean: number;
  headTilt: number;
  armFrontShoulder: number;
  armFrontElbow: number;
  armBackShoulder: number;
  armBackElbow: number;
  legFrontHip: number;
  legFrontKnee: number;
  legBackHip: number;
  legBackKnee: number;
  crouch: number;
}

type PoseName =
  | 'stand'
  | 'ready'
  | 'run'
  | 'tuck'
  | 'layout'
  | 'arch'
  | 'hollow'
  | 'lunge'
  | 'needle'
  | 'straddleSplit'
  | 'frontSplit'
  | 'tableSupport'
  | 'release'
  | 'catch'
  | 'set'
  | 'spotLand'
  | 'stick'
  | 'twoFoot'
  | 'barStick'
  | 'hang'
  | 'swing'
  | 'land'
  | 'celebrate'
  | 'bail'
  | 'pike'
  | 'straddle';

const POSES: Record<PoseName, Pose> = {
  stand: {
    torsoLean: 0.02, headTilt: 0,
    armFrontShoulder: 0.16, armFrontElbow: 0.1,
    armBackShoulder: -0.16, armBackElbow: -0.1,
    legFrontHip: 0.05, legFrontKnee: 0.02,
    legBackHip: -0.05, legBackKnee: -0.02,
    crouch: 0,
  },
  ready: {
    torsoLean: 0.06, headTilt: 0.02,
    armFrontShoulder: 1.3, armFrontElbow: 0.3,
    armBackShoulder: -1.3, armBackElbow: -0.3,
    legFrontHip: 0.22, legFrontKnee: 0.18,
    legBackHip: -0.22, legBackKnee: -0.18,
    crouch: 7,
  },
  run: {
    torsoLean: 0.18, headTilt: -0.02,
    armFrontShoulder: 1.1, armFrontElbow: 0.5,
    armBackShoulder: -1.4, armBackElbow: -0.2,
    legFrontHip: 0.75, legFrontKnee: -0.2,
    legBackHip: -0.7, legBackKnee: 0.4,
    crouch: 2,
  },
  tuck: {
    torsoLean: -0.12, headTilt: 0.2,
    armFrontShoulder: 1.25, armFrontElbow: 1.5,
    armBackShoulder: 1.05, armBackElbow: 1.5,
    legFrontHip: 1.8, legFrontKnee: 2.15,
    legBackHip: 1.65, legBackKnee: 2.1,
    crouch: 18,
  },
  layout: {
    torsoLean: -0.02, headTilt: 0,
    armFrontShoulder: 2.95, armFrontElbow: 0.08,
    armBackShoulder: -2.95, armBackElbow: -0.08,
    legFrontHip: 0.18, legFrontKnee: 0.02,
    legBackHip: -0.15, legBackKnee: -0.02,
    crouch: 0,
  },
  arch: {
    torsoLean: -0.16, headTilt: -0.12,
    armFrontShoulder: 3.02, armFrontElbow: 0.05,
    armBackShoulder: -3.02, armBackElbow: -0.05,
    legFrontHip: 0.18, legFrontKnee: 0.02,
    legBackHip: -0.18, legBackKnee: -0.02,
    crouch: 0,
  },
  hollow: {
    torsoLean: 0.08, headTilt: -0.04,
    armFrontShoulder: 3.05, armFrontElbow: 0.06,
    armBackShoulder: -3.05, armBackElbow: -0.06,
    legFrontHip: 0.08, legFrontKnee: 0.02,
    legBackHip: -0.08, legBackKnee: -0.02,
    crouch: 0,
  },
  lunge: {
    torsoLean: 0.18, headTilt: -0.05,
    armFrontShoulder: 3.0, armFrontElbow: 0.08,
    armBackShoulder: -3.0, armBackElbow: -0.08,
    legFrontHip: 0.78, legFrontKnee: 0.35,
    legBackHip: -0.58, legBackKnee: -0.04,
    crouch: 14,
  },
  needle: {
    torsoLean: 0.5, headTilt: -0.08,
    armFrontShoulder: 1.0, armFrontElbow: 0.12,
    armBackShoulder: -1.0, armBackElbow: -0.12,
    legFrontHip: 0.08, legFrontKnee: 0.01,
    legBackHip: -2.05, legBackKnee: -0.03,
    crouch: 7,
  },
  straddleSplit: {
    torsoLean: 0.02, headTilt: 0,
    armFrontShoulder: 3.04, armFrontElbow: 0.03,
    armBackShoulder: -3.04, armBackElbow: -0.03,
    legFrontHip: 1.46, legFrontKnee: 0.02,
    legBackHip: -1.46, legBackKnee: -0.02,
    crouch: 0,
  },
  frontSplit: {
    torsoLean: 0.24, headTilt: -0.04,
    armFrontShoulder: 2.75, armFrontElbow: 0.08,
    armBackShoulder: -2.75, armBackElbow: -0.08,
    legFrontHip: 1.28, legFrontKnee: 0.03,
    legBackHip: -1.22, legBackKnee: -0.03,
    crouch: 0,
  },
  tableSupport: {
    torsoLean: -0.08, headTilt: 0.08,
    armFrontShoulder: 3.02, armFrontElbow: 0.02,
    armBackShoulder: -3.02, armBackElbow: -0.02,
    legFrontHip: 0.1, legFrontKnee: 0.02,
    legBackHip: -0.1, legBackKnee: -0.02,
    crouch: 0,
  },
  release: {
    torsoLean: 0.04, headTilt: -0.04,
    armFrontShoulder: 3.08, armFrontElbow: 0.04,
    armBackShoulder: -3.08, armBackElbow: -0.04,
    legFrontHip: 0.14, legFrontKnee: 0.06,
    legBackHip: -0.14, legBackKnee: -0.06,
    crouch: 0,
  },
  catch: {
    torsoLean: 0.12, headTilt: -0.05,
    armFrontShoulder: 3.1, armFrontElbow: 0.18,
    armBackShoulder: -3.1, armBackElbow: -0.18,
    legFrontHip: 0.18, legFrontKnee: 0.2,
    legBackHip: -0.18, legBackKnee: -0.2,
    crouch: 5,
  },
  set: {
    torsoLean: -0.03, headTilt: -0.03,
    armFrontShoulder: 3.12, armFrontElbow: 0.03,
    armBackShoulder: -3.12, armBackElbow: -0.03,
    legFrontHip: 0.04, legFrontKnee: 0.01,
    legBackHip: -0.04, legBackKnee: -0.01,
    crouch: 0,
  },
  spotLand: {
    torsoLean: 0.14, headTilt: -0.05,
    armFrontShoulder: 1.35, armFrontElbow: 0.12,
    armBackShoulder: -1.35, armBackElbow: -0.12,
    legFrontHip: 0.3, legFrontKnee: 0.38,
    legBackHip: -0.3, legBackKnee: -0.38,
    crouch: 15,
  },
  stick: {
    torsoLean: -0.04, headTilt: -0.04,
    armFrontShoulder: 2.88, armFrontElbow: 0.12,
    armBackShoulder: -2.88, armBackElbow: -0.12,
    legFrontHip: 0.06, legFrontKnee: 0.06,
    legBackHip: -0.06, legBackKnee: -0.06,
    crouch: 4,
  },
  twoFoot: {
    torsoLean: 0.12, headTilt: -0.04,
    armFrontShoulder: 1.5, armFrontElbow: 0.16,
    armBackShoulder: -1.5, armBackElbow: -0.16,
    legFrontHip: 0.28, legFrontKnee: 0.36,
    legBackHip: -0.28, legBackKnee: -0.36,
    crouch: 14,
  },
  barStick: {
    torsoLean: 0.06, headTilt: -0.03,
    armFrontShoulder: 1.2, armFrontElbow: 0.2,
    armBackShoulder: -1.2, armBackElbow: -0.2,
    legFrontHip: 0.08, legFrontKnee: 0.1,
    legBackHip: -0.08, legBackKnee: -0.1,
    crouch: 6,
  },
  hang: {
    torsoLean: 0, headTilt: 0,
    armFrontShoulder: 3.14, armFrontElbow: 0.02,
    armBackShoulder: -3.14, armBackElbow: -0.02,
    legFrontHip: 0.12, legFrontKnee: 0.18,
    legBackHip: -0.12, legBackKnee: -0.18,
    crouch: 0,
  },
  swing: {
    torsoLean: 0.3, headTilt: 0.1,
    armFrontShoulder: 3.0, armFrontElbow: 0.1,
    armBackShoulder: -3.0, armBackElbow: -0.1,
    legFrontHip: 0.7, legFrontKnee: 0.15,
    legBackHip: 0.2, legBackKnee: 0.1,
    crouch: 0,
  },
  land: {
    torsoLean: 0.24, headTilt: -0.1,
    armFrontShoulder: 1.5, armFrontElbow: 0.1,
    armBackShoulder: -1.5, armBackElbow: -0.1,
    legFrontHip: 0.32, legFrontKnee: 0.35,
    legBackHip: -0.32, legBackKnee: -0.35,
    crouch: 16,
  },
  celebrate: {
    torsoLean: -0.08, headTilt: -0.12,
    armFrontShoulder: 2.85, armFrontElbow: 0.15,
    armBackShoulder: -2.85, armBackElbow: -0.15,
    legFrontHip: 0.16, legFrontKnee: 0.02,
    legBackHip: -0.16, legBackKnee: -0.02,
    crouch: 0,
  },
  bail: {
    torsoLean: 0.35, headTilt: 0.25,
    armFrontShoulder: 1.0, armFrontElbow: 0.6,
    armBackShoulder: -1.0, armBackElbow: -0.6,
    legFrontHip: 0.5, legFrontKnee: 0.9,
    legBackHip: -0.5, legBackKnee: -0.9,
    crouch: 26,
  },
  pike: {
    torsoLean: 0.2, headTilt: 0.1,
    armFrontShoulder: 1.2, armFrontElbow: 0.2,
    armBackShoulder: -1.2, armBackElbow: -0.2,
    legFrontHip: 1.5, legFrontKnee: 0.1,
    legBackHip: 1.4, legBackKnee: 0.1,
    crouch: 8,
  },
  straddle: {
    torsoLean: 0.1, headTilt: 0,
    armFrontShoulder: 1.5, armFrontElbow: 0.1,
    armBackShoulder: -1.5, armBackElbow: -0.1,
    legFrontHip: 1.1, legFrontKnee: 0.1,
    legBackHip: -1.1, legBackKnee: -0.1,
    crouch: 0,
  },
};

interface AnimFrame {
  t: number;
  dx: number;
  dy: number;
  rotation: number;
  pose: PoseName;
  facing?: 1 | -1;
}

interface AnimationDef {
  duration: number;
  frames: AnimFrame[];
}

const ANIMATIONS: Record<MoveAnimation, AnimationDef> = {
  'floor-standing': {
    duration: 2100,
    frames: [
      { t: 0, dx: 0, dy: 0, rotation: 0, pose: 'stand' },
      { t: 0.12, dx: -4, dy: 7, rotation: 0.02, pose: 'ready' },
      { t: 0.26, dx: -20, dy: -24, rotation: -0.35, pose: 'arch' },
      { t: 0.4, dx: -44, dy: -56, rotation: -1.2, pose: 'arch' },
      { t: 0.52, dx: -64, dy: -80, rotation: -2.25, pose: 'arch' },
      { t: 0.58, dx: -74, dy: -76, rotation: -3.14, pose: 'arch' },
      { t: 0.64, dx: -84, dy: -68, rotation: -3.6, pose: 'hollow' },
      { t: 0.76, dx: -104, dy: -28, rotation: -5.05, pose: 'hollow' },
      { t: 0.86, dx: -122, dy: 0, rotation: -6.28, pose: 'stick' },
      { t: 0.94, dx: -128, dy: 0, rotation: -6.28, pose: 'celebrate' },
      { t: 1, dx: -128, dy: 0, rotation: -6.28, pose: 'celebrate' },
    ],
  },
  'floor-roundoff': {
    duration: 2600,
    frames: [
      { t: 0, dx: -80, dy: 0, rotation: 0, pose: 'run' },
      { t: 0.12, dx: -20, dy: 0, rotation: 0.1, pose: 'run' },
      { t: 0.24, dx: 30, dy: -6, rotation: 0.25, pose: 'lunge' },
      { t: 0.34, dx: 60, dy: -30, rotation: 0.8, pose: 'needle' },
      { t: 0.46, dx: 90, dy: -64, rotation: 2.35, pose: 'straddleSplit' },
      { t: 0.56, dx: 115, dy: -42, rotation: 4.35, pose: 'straddleSplit' },
      { t: 0.64, dx: 120, dy: 0, rotation: 6.28, pose: 'land' },
      { t: 0.7, dx: 150, dy: -28, rotation: 5.95, pose: 'arch', facing: -1 },
      { t: 0.78, dx: 185, dy: -66, rotation: 5.0, pose: 'arch', facing: -1 },
      { t: 0.86, dx: 220, dy: -40, rotation: 3.9, pose: 'hollow', facing: -1 },
      { t: 0.94, dx: 255, dy: -4, rotation: 2.1, pose: 'hollow', facing: -1 },
      { t: 1, dx: 275, dy: 0, rotation: 0.28, pose: 'stick', facing: -1 },
    ],
  },
  'beam-side': {
    duration: 1800,
    frames: [
      { t: 0, dx: 0, dy: 0, rotation: 0, pose: 'lunge' },
      { t: 0.16, dx: 2, dy: -8, rotation: 0.2, pose: 'needle' },
      { t: 0.34, dx: 20, dy: -52, rotation: 1.6, pose: 'straddleSplit' },
      { t: 0.52, dx: 46, dy: -78, rotation: 3.35, pose: 'straddleSplit' },
      { t: 0.68, dx: 72, dy: -50, rotation: 5.1, pose: 'straddleSplit' },
      { t: 0.82, dx: 92, dy: 0, rotation: 6.28, pose: 'lunge' },
      { t: 0.92, dx: 100, dy: 0, rotation: 6.28, pose: 'lunge' },
      { t: 1, dx: 100, dy: 0, rotation: 6.28, pose: 'stand' },
    ],
  },
  'beam-front': {
    duration: 1800,
    frames: [
      { t: 0, dx: 0, dy: 0, rotation: 0, pose: 'lunge' },
      { t: 0.16, dx: 2, dy: -6, rotation: 0.25, pose: 'lunge' },
      { t: 0.34, dx: 20, dy: -50, rotation: 1.5, pose: 'frontSplit' },
      { t: 0.52, dx: 46, dy: -76, rotation: 3.2, pose: 'frontSplit' },
      { t: 0.68, dx: 72, dy: -48, rotation: 4.95, pose: 'frontSplit' },
      { t: 0.82, dx: 92, dy: 0, rotation: 6.28, pose: 'lunge' },
      { t: 0.92, dx: 100, dy: 0, rotation: 6.28, pose: 'lunge' },
      { t: 1, dx: 100, dy: 0, rotation: 6.28, pose: 'stand' },
    ],
  },
  'vault-tuck': {
    duration: 2200,
    frames: [
      { t: 0, dx: -140, dy: 0, rotation: 0, pose: 'run' },
      { t: 0.16, dx: -30, dy: 0, rotation: 0.06, pose: 'run' },
      { t: 0.28, dx: 80, dy: 0, rotation: 0.12, pose: 'run' },
      { t: 0.38, dx: 150, dy: -12, rotation: 0.3, pose: 'lunge' },
      { t: 0.48, dx: 250, dy: -48, rotation: 1.35, pose: 'tableSupport' },
      { t: 0.54, dx: 315, dy: -74, rotation: 3.05, pose: 'tableSupport' },
      { t: 0.62, dx: 350, dy: -118, rotation: 4.1, pose: 'tuck' },
      { t: 0.72, dx: 400, dy: -104, rotation: 5.2, pose: 'tuck' },
      { t: 0.82, dx: 455, dy: -42, rotation: 6.0, pose: 'tuck' },
      { t: 0.92, dx: 490, dy: 0, rotation: 6.28, pose: 'twoFoot' },
      { t: 1, dx: 500, dy: 0, rotation: 6.28, pose: 'celebrate' },
    ],
  },
  'vault-layout': {
    duration: 2200,
    frames: [
      { t: 0, dx: -140, dy: 0, rotation: 0, pose: 'run' },
      { t: 0.16, dx: -30, dy: 0, rotation: 0.06, pose: 'run' },
      { t: 0.28, dx: 80, dy: 0, rotation: 0.12, pose: 'run' },
      { t: 0.38, dx: 150, dy: -12, rotation: 0.3, pose: 'lunge' },
      { t: 0.48, dx: 250, dy: -48, rotation: 1.35, pose: 'tableSupport' },
      { t: 0.54, dx: 315, dy: -78, rotation: 3.05, pose: 'tableSupport' },
      { t: 0.62, dx: 350, dy: -128, rotation: 4.05, pose: 'layout' },
      { t: 0.72, dx: 400, dy: -118, rotation: 5.1, pose: 'layout' },
      { t: 0.82, dx: 455, dy: -48, rotation: 6.0, pose: 'layout' },
      { t: 0.92, dx: 490, dy: 0, rotation: 6.28, pose: 'twoFoot' },
      { t: 1, dx: 500, dy: 0, rotation: 6.28, pose: 'celebrate' },
    ],
  },
  'bar-flyaway': {
    duration: 2200,
    frames: [
      { t: 0, dx: 0, dy: 0, rotation: 0, pose: 'hang' },
      { t: 0.16, dx: 0, dy: 0, rotation: 0.4, pose: 'swing' },
      { t: 0.3, dx: 0, dy: 0, rotation: -0.2, pose: 'swing' },
      { t: 0.42, dx: 8, dy: -30, rotation: -0.7, pose: 'release' },
      { t: 0.54, dx: 24, dy: -52, rotation: -1.8, pose: 'hollow' },
      { t: 0.66, dx: 42, dy: -36, rotation: -3.6, pose: 'layout' },
      { t: 0.78, dx: 58, dy: 12, rotation: -5.4, pose: 'release' },
      { t: 0.9, dx: 70, dy: 70, rotation: -6.28, pose: 'barStick' },
      { t: 1, dx: 74, dy: 70, rotation: -6.28, pose: 'celebrate' },
    ],
  },
  'bar-kovacs': {
    duration: 2500,
    frames: [
      { t: 0, dx: 0, dy: 0, rotation: 0, pose: 'hang' },
      { t: 0.14, dx: 0, dy: 0, rotation: 0.4, pose: 'swing' },
      { t: 0.26, dx: 4, dy: -6, rotation: -0.2, pose: 'swing' },
      { t: 0.36, dx: 10, dy: -42, rotation: -0.8, pose: 'release' },
      { t: 0.46, dx: 18, dy: -88, rotation: -2.8, pose: 'tuck' },
      { t: 0.56, dx: 22, dy: -108, rotation: -5.0, pose: 'tuck' },
      { t: 0.66, dx: 16, dy: -96, rotation: -7.2, pose: 'tuck' },
      { t: 0.76, dx: 8, dy: -64, rotation: -9.4, pose: 'tuck' },
      { t: 0.84, dx: 2, dy: -28, rotation: -11.5, pose: 'tuck' },
      { t: 0.92, dx: 0, dy: -4, rotation: -12.56, pose: 'catch' },
      { t: 1, dx: 0, dy: 0, rotation: -12.56, pose: 'hang' },
    ],
  },
  'tramp-back': {
    duration: 2000,
    frames: [
      { t: 0, dx: 0, dy: 0, rotation: 0, pose: 'stand' },
      { t: 0.12, dx: 0, dy: 22, rotation: 0.04, pose: 'ready' },
      { t: 0.24, dx: 0, dy: -22, rotation: 0, pose: 'set' },
      { t: 0.36, dx: 0, dy: -104, rotation: 0, pose: 'set' },
      { t: 0.48, dx: 0, dy: -176, rotation: -1.7, pose: 'tuck' },
      { t: 0.6, dx: 0, dy: -200, rotation: -3.7, pose: 'tuck' },
      { t: 0.72, dx: 0, dy: -128, rotation: -5.5, pose: 'tuck' },
      { t: 0.8, dx: 0, dy: -70, rotation: -5.95, pose: 'layout' },
      { t: 0.88, dx: 0, dy: -18, rotation: -6.2, pose: 'spotLand' },
      { t: 0.94, dx: 0, dy: 0, rotation: -6.28, pose: 'twoFoot' },
      { t: 1, dx: 0, dy: 0, rotation: -6.28, pose: 'celebrate' },
    ],
  },
  'tramp-front': {
    duration: 2000,
    frames: [
      { t: 0, dx: 0, dy: 0, rotation: 0, pose: 'stand' },
      { t: 0.12, dx: 0, dy: 22, rotation: -0.04, pose: 'ready' },
      { t: 0.24, dx: 0, dy: -22, rotation: 0, pose: 'set' },
      { t: 0.36, dx: 0, dy: -104, rotation: 0.15, pose: 'set' },
      { t: 0.48, dx: 0, dy: -176, rotation: 1.75, pose: 'pike' },
      { t: 0.6, dx: 0, dy: -200, rotation: 3.75, pose: 'pike' },
      { t: 0.72, dx: 0, dy: -128, rotation: 5.5, pose: 'pike' },
      { t: 0.8, dx: 0, dy: -70, rotation: 5.95, pose: 'layout' },
      { t: 0.88, dx: 0, dy: -18, rotation: 6.2, pose: 'spotLand' },
      { t: 0.94, dx: 0, dy: 0, rotation: 6.28, pose: 'twoFoot' },
      { t: 1, dx: 0, dy: 0, rotation: 6.28, pose: 'celebrate' },
    ],
  },
};

const HOME: Record<ApparatusId, { x: number; y: number }> = {
  floor: { x: 480, y: FLOOR_Y },
  beam: { x: 500, y: 430 },
  vault: { x: 260, y: FLOOR_Y },
  'high-bar': { x: 500, y: 450 },
  trampoline: { x: 500, y: 470 },
};

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
  gravity: number;
}

interface CrowdDot {
  x: number;
  y: number;
  radius: number;
  phase: number;
  color: string;
  alpha: number;
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function lerpPose(a: Pose, b: Pose, t: number): Pose {
  return {
    torsoLean: lerp(a.torsoLean, b.torsoLean, t),
    headTilt: lerp(a.headTilt, b.headTilt, t),
    armFrontShoulder: lerp(a.armFrontShoulder, b.armFrontShoulder, t),
    armFrontElbow: lerp(a.armFrontElbow, b.armFrontElbow, t),
    armBackShoulder: lerp(a.armBackShoulder, b.armBackShoulder, t),
    armBackElbow: lerp(a.armBackElbow, b.armBackElbow, t),
    legFrontHip: lerp(a.legFrontHip, b.legFrontHip, t),
    legFrontKnee: lerp(a.legFrontKnee, b.legFrontKnee, t),
    legBackHip: lerp(a.legBackHip, b.legBackHip, t),
    legBackKnee: lerp(a.legBackKnee, b.legBackKnee, t),
    crouch: lerp(a.crouch, b.crouch, t),
  };
}

function shade(hex: string, factor: number): string {
  const clean = hex.replace('#', '');
  const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean;
  const r = parseInt(full.slice(0, 2), 16);
  const g = parseInt(full.slice(2, 4), 16);
  const b = parseInt(full.slice(4, 6), 16);
  const apply = (value: number) =>
    Math.max(0, Math.min(255, Math.round(factor <= 1 ? value * factor : value + (255 - value) * (factor - 1))));
  return `rgb(${apply(r)}, ${apply(g)}, ${apply(b)})`;
}

function withAlpha(hex: string, alpha: number): string {
  const clean = hex.replace('#', '');
  const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean;
  const r = parseInt(full.slice(0, 2), 16);
  const g = parseInt(full.slice(2, 4), 16);
  const b = parseInt(full.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function segment(origin: Point, angle: number, length: number): Point {
  return { x: origin.x + Math.sin(angle) * length, y: origin.y + Math.cos(angle) * length };
}

function capsule(
  ctx: CanvasRenderingContext2D,
  a: Point,
  b: Point,
  radius: number,
  fill: string,
  outline: string,
): void {
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(a.x, a.y);
  ctx.lineTo(b.x, b.y);
  ctx.strokeStyle = outline;
  ctx.lineWidth = radius * 2 + 3;
  ctx.stroke();
  ctx.strokeStyle = fill;
  ctx.lineWidth = radius * 2;
  ctx.stroke();
}

function seeded(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

export class Renderer {
  readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;
  private width = 0;
  private height = 0;
  private dpr = 1;
  private scale = 1;
  private originX = 0;
  private originY = 0;
  private crowd: CrowdDot[] = [];
  private particles: Particle[] = [];
  private lastTime = 0;
  private shake = 0;
  private flash = 0;
  private cameraZoom = 1;
  private lastPerfKey = '';
  private lastPerfT = 0;
  private perfContacts = new Set<string>();

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D unavailable');
    this.ctx = ctx;
    this.resize();
  }

  resize(): void {
    const rect = this.canvas.getBoundingClientRect();
    this.width = Math.max(1, Math.round(rect.width || window.innerWidth));
    this.height = Math.max(1, Math.round(rect.height || window.innerHeight));
    this.dpr = Math.min(2, window.devicePixelRatio || 1);
    this.canvas.width = Math.round(this.width * this.dpr);
    this.canvas.height = Math.round(this.height * this.dpr);
    const portrait = this.height > this.width * 1.08;
    this.scale = portrait
      ? Math.min(this.width / 560, this.height / 500)
      : Math.min(this.width / WORLD_WIDTH, this.height / WORLD_HEIGHT);
    this.originX = (this.width - WORLD_WIDTH * this.scale) / 2;
    this.originY = (this.height - WORLD_HEIGHT * this.scale) / 2;
    this.buildCrowd();
  }

  getSceneScale(): number {
    return this.scale;
  }

  burst(x: number, y: number, color = '#ffd36a', count = 18): void {
    const rng = Math.random;
    for (let i = 0; i < count; i += 1) {
      const angle = rng() * TAU;
      const speed = 30 + rng() * 120;
      this.particles.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 30,
        life: 0.5 + rng() * 0.7,
        maxLife: 1.2,
        size: 1.5 + rng() * 3,
        color,
        gravity: 120,
      });
    }
  }

  shakeScreen(amount = 4): void {
    this.shake = Math.max(this.shake, amount);
  }

  flashScreen(amount = 0.2): void {
    this.flash = Math.max(this.flash, amount);
  }

  render(state: RenderState): void {
    const now = performance.now();
    const dt = clamp((now - this.lastTime) / 1000, 0, 0.05);
    this.lastTime = now;
    this.updateParticles(dt);
    this.shake = Math.max(0, this.shake - dt * 18);
    this.flash = Math.max(0, this.flash - dt * 1.8);
    const targetZoom = state.performing ? 1.12 : 1;
    this.cameraZoom += (targetZoom - this.cameraZoom) * Math.min(1, dt * 6);

    const ctx = this.ctx;
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.clearRect(0, 0, this.width, this.height);
    this.drawArena(state);
    ctx.save();
    const shakeX = this.shake > 0 ? (Math.random() - 0.5) * this.shake : 0;
    const shakeY = this.shake > 0 ? (Math.random() - 0.5) * this.shake * 0.6 : 0;
    const focus = {
      floor: { x: 560, y: 430 },
      beam: { x: 500, y: 390 },
      vault: { x: 650, y: 430 },
      'high-bar': { x: 500, y: 390 },
      trampoline: { x: 500, y: 420 },
    }[state.apparatus];
    ctx.translate(this.originX + shakeX, this.originY + shakeY);
    ctx.translate(focus.x * this.scale, focus.y * this.scale);
    ctx.scale(this.scale * this.cameraZoom, this.scale * this.cameraZoom);
    ctx.translate(-focus.x, -focus.y);
    this.drawSceneFloor(state);
    this.drawApparatus(state, false);
    this.drawGymnastForState(state);
    this.drawApparatus(state, true);
    this.drawParticles();
    ctx.restore();
    this.drawForeground(state);
    if (state.gesture?.active) {
      this.drawGestureOverlay(state, state.gesture);
    }
    if (this.flash > 0) {
      ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
      ctx.fillStyle = `rgba(255, 246, 220, ${this.flash * 0.35})`;
      ctx.fillRect(0, 0, this.width, this.height);
    }
  }

  private buildCrowd(): void {
    const rng = seeded(0x1234abcd);
    const count = Math.round(clamp((this.width * this.height) / 9000, 90, 230));
    this.crowd = [];
    for (let i = 0; i < count; i += 1) {
      const row = Math.floor(rng() * 12);
      const y = this.height * 0.09 + row * (this.height * 0.026) + rng() * 6;
      this.crowd.push({
        x: rng() * this.width,
        y,
        radius: 1.2 + rng() * 2.2,
        phase: rng() * TAU,
        color: ['#ffd36a', '#ff8fbd', '#8fe3c1', '#f4f6ff', '#9fb8ff'][Math.floor(rng() * 5)],
        alpha: 0.25 + rng() * 0.55,
      });
    }
  }

  private drawArena(state: RenderState): void {
    const ctx = this.ctx;
    const w = this.width;
    const h = this.height;
    const time = state.time;
    const accent = APPARATUS_BY_ID.get(state.apparatus)?.accent ?? '#ffd36a';

    const sky = ctx.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, '#121a38');
    sky.addColorStop(0.45, '#241a3f');
    sky.addColorStop(0.72, '#3b1e3f');
    sky.addColorStop(1, '#120c18');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, h);

    const leftGlow = ctx.createRadialGradient(w * 0.12, h * 0.04, 10, w * 0.12, h * 0.04, h * 0.8);
    leftGlow.addColorStop(0, withAlpha(accent, 0.24));
    leftGlow.addColorStop(1, withAlpha(accent, 0));
    ctx.fillStyle = leftGlow;
    ctx.fillRect(0, 0, w, h * 0.8);

    const rightGlow = ctx.createRadialGradient(w * 0.88, h * 0.04, 10, w * 0.88, h * 0.04, h * 0.8);
    rightGlow.addColorStop(0, 'rgba(159,184,255,0.2)');
    rightGlow.addColorStop(1, 'rgba(159,184,255,0)');
    ctx.fillStyle = rightGlow;
    ctx.fillRect(0, 0, w, h * 0.8);

    ctx.save();
    ctx.globalAlpha = 0.16;
    ctx.fillStyle = accent;
    ctx.beginPath();
    ctx.moveTo(w * 0.12, 0);
    ctx.lineTo(w * 0.32, h * 0.72);
    ctx.lineTo(w * 0.42, h * 0.72);
    ctx.lineTo(w * 0.24, 0);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(w * 0.76, 0);
    ctx.lineTo(w * 0.68, h * 0.72);
    ctx.lineTo(w * 0.78, h * 0.72);
    ctx.lineTo(w * 0.88, 0);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    ctx.save();
    for (let i = 0; i < this.crowd.length; i += 1) {
      const dot = this.crowd[i];
      const bob = state.reducedMotion ? 0 : Math.sin(time * 1.8 + dot.phase) * 1.6;
      ctx.globalAlpha = dot.alpha;
      ctx.fillStyle = dot.color;
      ctx.beginPath();
      ctx.arc(dot.x, dot.y + bob, dot.radius, 0, TAU);
      ctx.fill();
      if (Math.sin(time * 3 + dot.phase * 3) > 0.996) {
        ctx.globalAlpha = 0.85;
        ctx.fillStyle = '#fff7d6';
        ctx.fillRect(dot.x - 1, dot.y + bob - 8, 2, 2);
      }
    }
    ctx.restore();

    const floor = ctx.createLinearGradient(0, h * 0.72, 0, h);
    floor.addColorStop(0, '#1a1428');
    floor.addColorStop(1, '#07060c');
    ctx.fillStyle = floor;
    ctx.fillRect(0, h * 0.72, w, h * 0.28);

    ctx.save();
    ctx.globalAlpha = 0.2;
    ctx.strokeStyle = accent;
    ctx.lineWidth = 1;
    for (let i = 0; i < 5; i += 1) {
      const y = h * 0.74 + i * h * 0.045;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }
    ctx.restore();
  }

  private drawSceneFloor(state: RenderState): void {
    const ctx = this.ctx;
    const floor = ctx.createLinearGradient(0, FLOOR_Y - 30, 0, WORLD_HEIGHT);
    floor.addColorStop(0, '#2a1d38');
    floor.addColorStop(1, '#0c0912');
    ctx.fillStyle = floor;
    ctx.fillRect(-200, FLOOR_Y - 20, WORLD_WIDTH + 400, WORLD_HEIGHT - FLOOR_Y + 40);

    ctx.save();
    ctx.globalAlpha = 0.18;
    ctx.strokeStyle = APPARATUS_BY_ID.get(state.apparatus)?.accent ?? '#ffd36a';
    ctx.lineWidth = 1.2;
    for (let i = 0; i < 7; i += 1) {
      const y = FLOOR_Y + i * 14;
      ctx.beginPath();
      ctx.moveTo(-120, y);
      ctx.lineTo(WORLD_WIDTH + 120, y);
      ctx.stroke();
    }
    ctx.restore();
  }

  private drawApparatus(state: RenderState, front: boolean): void {
    switch (state.apparatus) {
      case 'floor':
        this.drawFloor(state, front);
        break;
      case 'beam':
        this.drawBeam(state, front);
        break;
      case 'vault':
        this.drawVault(state, front);
        break;
      case 'high-bar':
        this.drawHighBar(state, front);
        break;
      case 'trampoline':
        this.drawTrampoline(state, front);
        break;
    }
  }

  private drawFloor(state: RenderState, front: boolean): void {
    const ctx = this.ctx;
    const accent = APPARATUS_BY_ID.get('floor')?.accent ?? '#ffd36a';
    if (!front) {
      ctx.save();
      const mat = ctx.createLinearGradient(0, 486, 0, 566);
      mat.addColorStop(0, '#274e63');
      mat.addColorStop(1, '#152c3b');
      ctx.fillStyle = mat;
      this.roundRect(ctx, 160, 486, 680, 80, 16);
      ctx.fill();
      ctx.strokeStyle = withAlpha(accent, 0.5);
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.globalAlpha = 0.28;
      ctx.strokeStyle = '#f6f2ff';
      ctx.lineWidth = 1;
      for (let i = 0; i < 6; i += 1) {
        ctx.beginPath();
        ctx.moveTo(190 + i * 100, 500);
        ctx.lineTo(170 + i * 100, 552);
        ctx.stroke();
      }
      ctx.restore();
      this.drawJudgeTable(120, 480);
      this.drawJudgeTable(820, 480);
      return;
    }
    ctx.save();
    ctx.globalAlpha = 0.9;
    ctx.fillStyle = withAlpha(accent, 0.16);
    ctx.beginPath();
    ctx.arc(500, 526, 44, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = withAlpha(accent, 0.6);
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#f6f2ff';
    ctx.font = '800 13px "Baloo 2", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('FLOOR', 500, 526);
    ctx.restore();
  }

  private drawJudgeTable(x: number, y: number): void {
    const ctx = this.ctx;
    ctx.save();
    ctx.fillStyle = 'rgba(8,12,22,0.7)';
    this.roundRect(ctx, x - 42, y - 18, 84, 40, 8);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.12)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = '#ffd36a';
    for (let i = 0; i < 3; i += 1) {
      ctx.beginPath();
      ctx.arc(x - 18 + i * 18, y + 2, 4, 0, TAU);
      ctx.fill();
    }
    ctx.restore();
  }

  private drawBeam(state: RenderState, front: boolean): void {
    const ctx = this.ctx;
    const accent = APPARATUS_BY_ID.get('beam')?.accent ?? '#8fe3c1';
    if (!front) {
      ctx.save();
      ctx.fillStyle = '#17101f';
      this.roundRect(ctx, 310, 462, 380, 16, 8);
      ctx.fill();
      ctx.fillStyle = '#3a2945';
      this.roundRect(ctx, 330, 478, 14, 58, 5);
      ctx.fill();
      this.roundRect(ctx, 656, 478, 14, 58, 5);
      ctx.fill();
      ctx.fillStyle = '#4a3558';
      this.roundRect(ctx, 300, 420, 400, 18, 7);
      ctx.fill();
      ctx.fillStyle = '#d8cfe0';
      this.roundRect(ctx, 300, 420, 400, 5, 3);
      ctx.fill();
      ctx.strokeStyle = withAlpha(accent, 0.45);
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(320, 424);
      ctx.lineTo(680, 424);
      ctx.stroke();
      ctx.restore();
      return;
    }
    ctx.save();
    ctx.globalAlpha = 0.2;
    ctx.fillStyle = accent;
    this.roundRect(ctx, 300, 414, 400, 28, 8);
    ctx.fill();
    ctx.restore();
  }

  private drawVault(state: RenderState, front: boolean): void {
    const ctx = this.ctx;
    const accent = APPARATUS_BY_ID.get('vault')?.accent ?? '#ff9f6e';
    if (!front) {
      ctx.save();
      const runway = ctx.createLinearGradient(40, 0, 520, 0);
      runway.addColorStop(0, 'rgba(35,52,68,0.9)');
      runway.addColorStop(1, 'rgba(20,28,40,0.9)');
      ctx.fillStyle = runway;
      this.roundRect(ctx, 40, 498, 480, 44, 10);
      ctx.fill();
      ctx.strokeStyle = withAlpha(accent, 0.4);
      ctx.lineWidth = 2;
      ctx.stroke();
      for (let i = 0; i < 8; i += 1) {
        ctx.fillStyle = withAlpha('#f6f2ff', 0.18);
        ctx.fillRect(70 + i * 54, 516, 24, 3);
      }
      ctx.fillStyle = '#2c1c35';
      this.roundRect(ctx, 536, 486, 64, 34, 8);
      ctx.fill();
      ctx.fillStyle = '#ffb37a';
      this.roundRect(ctx, 560, 446, 112, 50, 10);
      ctx.fill();
      ctx.fillStyle = '#d9804e';
      this.roundRect(ctx, 570, 458, 92, 8, 4);
      ctx.fill();
      ctx.fillStyle = '#22222e';
      this.roundRect(ctx, 586, 496, 10, 24, 3);
      ctx.fill();
      this.roundRect(ctx, 636, 496, 10, 24, 3);
      ctx.fill();
      ctx.fillStyle = '#1a2530';
      this.roundRect(ctx, 700, 486, 220, 64, 14);
      ctx.fill();
      ctx.strokeStyle = withAlpha(accent, 0.55);
      ctx.stroke();
      ctx.restore();
      return;
    }
    ctx.save();
    ctx.globalAlpha = 0.25;
    ctx.fillStyle = accent;
    this.roundRect(ctx, 700, 480, 220, 18, 8);
    ctx.fill();
    ctx.restore();
  }

  private drawHighBar(state: RenderState, front: boolean): void {
    const ctx = this.ctx;
    const accent = APPARATUS_BY_ID.get('high-bar')?.accent ?? '#9fb8ff';
    if (!front) {
      ctx.save();
      ctx.fillStyle = '#14101e';
      this.roundRect(ctx, 372, 296, 14, 208, 5);
      ctx.fill();
      this.roundRect(ctx, 614, 296, 14, 208, 5);
      ctx.fill();
      ctx.fillStyle = '#3a3350';
      this.roundRect(ctx, 360, 500, 280, 12, 5);
      ctx.fill();
      const bar = ctx.createLinearGradient(370, 300, 630, 300);
      bar.addColorStop(0, '#7382a8');
      bar.addColorStop(0.5, '#d7e0ff');
      bar.addColorStop(1, '#7382a8');
      ctx.fillStyle = bar;
      this.roundRect(ctx, 366, 294, 268, 10, 5);
      ctx.fill();
      ctx.strokeStyle = withAlpha(accent, 0.65);
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(378, 299);
      ctx.lineTo(622, 299);
      ctx.stroke();
      ctx.fillStyle = '#1a2530';
      this.roundRect(ctx, 420, 486, 180, 54, 12);
      ctx.fill();
      ctx.strokeStyle = withAlpha(accent, 0.4);
      ctx.stroke();
      ctx.restore();
      return;
    }
    ctx.save();
    ctx.globalAlpha = 0.2;
    ctx.fillStyle = accent;
    ctx.beginPath();
    ctx.arc(500, 300, 60, 0, TAU);
    ctx.fill();
    ctx.restore();
  }

  private drawTrampoline(state: RenderState, front: boolean): void {
    const ctx = this.ctx;
    const accent = APPARATUS_BY_ID.get('trampoline')?.accent ?? '#f5a6ff';
    let bedOffset = 0;
    if (state.performing && state.performing.move.apparatus === 'trampoline') {
      const t = clamp((performance.now() - state.performing.startMs) / state.performing.durationMs, 0, 1);
      if (t < 0.16) bedOffset = 14 * Math.sin((t / 0.16) * Math.PI);
      else if (t > 0.84) bedOffset = 10 * Math.sin(((t - 0.84) / 0.16) * Math.PI);
    }
    if (!front) {
      ctx.save();
      ctx.fillStyle = '#1d1526';
      this.roundRect(ctx, 332, 456 + bedOffset, 336, 32, 12);
      ctx.fill();
      ctx.fillStyle = '#2e2140';
      this.roundRect(ctx, 348, 488 + bedOffset, 12, 56, 5);
      ctx.fill();
      this.roundRect(ctx, 640, 488 + bedOffset, 12, 56, 5);
      ctx.fill();
      const bed = ctx.createLinearGradient(0, 448 + bedOffset, 0, 480 + bedOffset);
      bed.addColorStop(0, '#2b3d5a');
      bed.addColorStop(1, '#162335');
      ctx.fillStyle = bed;
      this.roundRect(ctx, 360, 448 + bedOffset, 280, 28, 12);
      ctx.fill();
      ctx.strokeStyle = withAlpha(accent, 0.5);
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.strokeStyle = withAlpha('#f6f2ff', 0.18);
      ctx.lineWidth = 1;
      for (let i = 0; i < 8; i += 1) {
        ctx.beginPath();
        ctx.moveTo(376 + i * 34, 454);
        ctx.lineTo(390 + i * 34, 470);
        ctx.stroke();
      }
      ctx.fillStyle = accent;
      ctx.globalAlpha = 0.6;
      ctx.beginPath();
      ctx.arc(500, 462, 7, 0, TAU);
      ctx.fill();
      ctx.restore();
      return;
    }
    ctx.save();
    ctx.globalAlpha = 0.24;
    ctx.fillStyle = accent;
    this.roundRect(ctx, 348, 440, 304, 20, 10);
    ctx.fill();
    ctx.restore();
  }

  private drawGymnastForState(state: RenderState): void {
    const home = HOME[state.apparatus];
    if (!state.performing) {
      const pose: PoseName = state.apparatus === 'high-bar' ? 'hang' : 'stand';
      this.drawGymnast(this.ctx, {
        x: home.x,
        y: home.y,
        scale: 1,
        rotation: 0,
        pose: POSES[pose],
        look: state.look,
        time: state.time,
        facing: 1,
      });
      return;
    }

    const anim = ANIMATIONS[state.performing.move.animation];
    const t = clamp((performance.now() - state.performing.startMs) / state.performing.durationMs, 0, 1);
    const frame = this.sampleAnimation(anim, t);
    const pose = this.samplePose(anim, t);
    const perfKey = `${state.performing.move.id}:${state.performing.startMs}`;
    if (this.lastPerfKey !== perfKey) {
      this.lastPerfKey = perfKey;
      this.lastPerfT = 0;
      this.perfContacts.clear();
    }
    const animation = state.performing.move.animation;
    const contact = (key: string, at: number, x: number, y: number, color = '#f6ead2', count = 10) => {
      if (t >= at && !this.perfContacts.has(key)) {
        this.perfContacts.add(key);
        this.burst(x, y, color, count);
      }
    };
    if (animation === 'floor-standing') contact('floor-hand', 0.58, home.x - 74, FLOOR_Y - 4, '#f6ead2', 12);
    if (animation === 'floor-roundoff') {
      contact('roundoff-hand-1', 0.34, home.x + 60, FLOOR_Y - 4, '#f6ead2', 10);
      contact('roundoff-hand-2', 0.46, home.x + 90, FLOOR_Y - 4, '#f6ead2', 10);
      contact('roundoff-bhs-hand', 0.82, home.x + 190, FLOOR_Y - 4, '#f6ead2', 12);
    }
    if (animation === 'vault-tuck' || animation === 'vault-layout') {
      contact('vault-board', 0.38, home.x + 270, 502, '#ffd36a', 8);
      contact('vault-block', 0.54, home.x + 315, 452, '#ffbf7a', 14);
    }
    if (animation === 'bar-kovacs') contact('bar-catch', 0.92, home.x, 300, '#cdd8ff', 14);
    if (animation === 'tramp-back' || animation === 'tramp-front') {
      contact('tramp-bed', 0.12, home.x, 478, '#ffb3f0', 8);
      contact('tramp-land', 0.9, home.x, 478, '#ffd36a', 10);
    }
    if (t > 0.9 && this.lastPerfT <= 0.9) {
      this.shakeScreen(state.performing.quality > 0.8 ? 5 : 3);
      this.burst(home.x + frame.dx, home.y + frame.dy, '#ffd36a', 18);
    }
    this.lastPerfT = t;
    const extraProgress =
      state.performing.extraRotations > 0 ? clamp((t - 0.35) / 0.5, 0, 1) : 0;
    const extraRot =
      state.performing.extraRotations * TAU * extraProgress * Math.sign(frame.rotation || -1);
    this.drawGymnast(this.ctx, {
      x: home.x + frame.dx,
      y: home.y + frame.dy,
      scale: 1,
      rotation: frame.rotation + extraRot,
      pose,
      look: state.look,
      time: state.time,
      facing: frame.facing ?? 1,
      quality: state.performing.quality,
    });

  }

  private samplePose(anim: AnimationDef, t: number): Pose {
    const frames = anim.frames;
    if (t <= frames[0].t) return POSES[frames[0].pose];
    if (t >= frames[frames.length - 1].t) return POSES[frames[frames.length - 1].pose];
    let index = 0;
    while (index < frames.length - 1 && frames[index + 1].t < t) index += 1;
    const a = frames[index];
    const b = frames[index + 1];
    const local = clamp((t - a.t) / Math.max(0.0001, b.t - a.t), 0, 1);
    return lerpPose(POSES[a.pose], POSES[b.pose], local);
  }

  private sampleAnimation(anim: AnimationDef, t: number): AnimFrame {
    const frames = anim.frames;
    if (t <= frames[0].t) return frames[0];
    if (t >= frames[frames.length - 1].t) return frames[frames.length - 1];
    let index = 0;
    while (index < frames.length - 1 && frames[index + 1].t < t) index += 1;
    const a = frames[index];
    const b = frames[index + 1];
    const local = (t - a.t) / Math.max(0.0001, b.t - a.t);
    return {
      t,
      dx: lerp(a.dx, b.dx, local),
      dy: lerp(a.dy, b.dy, local),
      rotation: lerp(a.rotation, b.rotation, local),
      pose: local > 0.5 ? b.pose : a.pose,
      facing: local > 0.5 ? b.facing ?? a.facing ?? 1 : a.facing ?? 1,
    };
  }

  drawGymnast(
    ctx: CanvasRenderingContext2D,
    options: {
      x: number;
      y: number;
      scale: number;
      rotation: number;
      pose: Pose;
      look: GymnastLook;
      time: number;
      facing: 1 | -1;
      quality?: number;
    },
  ): void {
    const { x, y, scale, pose, look, facing } = options;
    const pulse = 1 + Math.sin(options.time * 2.2) * 0.015;
    ctx.save();
    ctx.translate(x, y + 3);
    ctx.scale(scale * pulse, scale * pulse * 0.18);
    ctx.fillStyle = 'rgba(0,0,0,0.32)';
    ctx.beginPath();
    ctx.ellipse(0, 0, 42, 10, 0, 0, TAU);
    ctx.fill();
    ctx.restore();

    ctx.save();
    ctx.translate(x, y);
    ctx.scale(facing * scale, scale);
    const bodyCenterY = -76;
    ctx.translate(0, bodyCenterY);
    ctx.rotate(options.rotation);
    ctx.translate(0, -bodyCenterY);

    const hipY = -54 - pose.crouch;
    const pelvis: Point = { x: 0, y: hipY };
    const torsoAngle = Math.PI + pose.torsoLean;
    const neck = segment(pelvis, torsoAngle, 46);
    const headCenter = segment(neck, torsoAngle + pose.headTilt, 20);
    const shoulderFront = {
      x: neck.x + Math.cos(torsoAngle) * 13,
      y: neck.y - Math.sin(torsoAngle) * 13 - 2,
    };
    const shoulderBack = {
      x: neck.x - Math.cos(torsoAngle) * 13,
      y: neck.y + Math.sin(torsoAngle) * 13 - 2,
    };
    const hipFront = { x: pelvis.x + 8, y: pelvis.y - 2 };
    const hipBack = { x: pelvis.x - 8, y: pelvis.y - 2 };

    const outline = shader('#120c16');
    const skin = look.skin;
    const skinShade = look.skinShade;
    const leotard = look.leotard;
    const leotardShade = look.leotardShade;

    const backLegKnee = segment(hipBack, pose.legBackHip, 34);
    const backFoot = segment(backLegKnee, pose.legBackHip + pose.legBackKnee, 34);
    const frontLegKnee = segment(hipFront, pose.legFrontHip, 34);
    const frontFoot = segment(frontLegKnee, pose.legFrontHip + pose.legFrontKnee, 34);
    const backElbow = segment(shoulderBack, pose.armBackShoulder, 26);
    const backHand = segment(backElbow, pose.armBackShoulder + pose.armBackElbow, 24);
    const frontElbow = segment(shoulderFront, pose.armFrontShoulder, 26);
    const frontHand = segment(frontElbow, pose.armFrontShoulder + pose.armFrontElbow, 24);

    capsule(ctx, hipBack, backLegKnee, 9, skinShade, outline);
    capsule(ctx, backLegKnee, backFoot, 7.5, skinShade, outline);
    capsule(ctx, shoulderBack, backElbow, 6.5, skinShade, outline);
    capsule(ctx, backElbow, backHand, 5.8, skinShade, outline);
    ctx.fillStyle = skinShade;
    ctx.beginPath();
    ctx.ellipse(backFoot.x, backFoot.y + 2, 8, 4, 0, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = outline;
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(backHand.x, backHand.y, 5.4, 0, TAU);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = leotardShade;
    this.roundRect(ctx, pelvis.x - 15, pelvis.y - 10, 30, 20, 9);
    ctx.fill();
    ctx.strokeStyle = outline;
    ctx.lineWidth = 2;
    ctx.stroke();

    capsule(ctx, { x: pelvis.x, y: pelvis.y - 2 }, neck, 16, leotard, outline);
    ctx.save();
    ctx.globalAlpha = 0.28;
    ctx.strokeStyle = look.trim;
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(pelvis.x - 4, pelvis.y - 8);
    ctx.lineTo(neck.x - 4, neck.y + 4);
    ctx.stroke();
    ctx.restore();

    capsule(ctx, hipFront, frontLegKnee, 9.5, skin, outline);
    capsule(ctx, frontLegKnee, frontFoot, 8, skin, outline);
    ctx.fillStyle = skin;
    ctx.beginPath();
    ctx.ellipse(frontFoot.x, frontFoot.y + 2, 8.5, 4.2, 0, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = outline;
    ctx.lineWidth = 1.6;
    ctx.stroke();

    capsule(ctx, shoulderFront, frontElbow, 7, skin, outline);
    capsule(ctx, frontElbow, frontHand, 6, skin, outline);
    ctx.fillStyle = skin;
    ctx.beginPath();
    ctx.arc(frontHand.x, frontHand.y, 5.8, 0, TAU);
    ctx.fill();
    ctx.stroke();

    ctx.save();
    ctx.translate(headCenter.x, headCenter.y);
    ctx.rotate(pose.headTilt * 0.4);

    ctx.fillStyle = look.hair;
    ctx.beginPath();
    ctx.arc(0, -1, 18.4, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = outline;
    ctx.lineWidth = 1.6;
    ctx.stroke();

    ctx.fillStyle = skin;
    ctx.beginPath();
    ctx.arc(1, 1, 17, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = outline;
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = look.hair;
    ctx.beginPath();
    ctx.ellipse(1, -12, 16.2, 7.2, 0, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = outline;
    ctx.lineWidth = 1.2;
    ctx.stroke();

    ctx.fillStyle = look.hairShade;
    ctx.beginPath();
    ctx.arc(-15, 3, 6.6, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = outline;
    ctx.lineWidth = 1.2;
    ctx.stroke();

    ctx.fillStyle = '#24151a';
    ctx.beginPath();
    ctx.arc(6, 2, 2, 0, TAU);
    ctx.arc(11, 2, 2, 0, TAU);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.beginPath();
    ctx.arc(6.6, 1.4, 0.7, 0, TAU);
    ctx.arc(11.6, 1.4, 0.7, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = '#f5c9b3';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(8, 7, 4.5, 0.1, Math.PI - 0.1);
    ctx.stroke();
    ctx.restore();

    ctx.restore();
  }

  private roundRect(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    w: number,
    h: number,
    radius: number,
  ): void {
    const r = Math.min(radius, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  private updateParticles(dt: number): void {
    for (const particle of this.particles) {
      particle.life -= dt;
      particle.x += particle.vx * dt;
      particle.y += particle.vy * dt;
      particle.vy += particle.gravity * dt;
      particle.vx *= 0.98;
    }
    this.particles = this.particles.filter((particle) => particle.life > 0);
  }

  private drawParticles(): void {
    const ctx = this.ctx;
    ctx.save();
    for (const particle of this.particles) {
      const alpha = clamp(particle.life / particle.maxLife, 0, 1);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = particle.color;
      ctx.beginPath();
      ctx.arc(particle.x, particle.y, particle.size, 0, TAU);
      ctx.fill();
    }
    ctx.restore();
  }

  private drawForeground(state: RenderState): void {
    const ctx = this.ctx;
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    const w = this.width;
    const h = this.height;
    ctx.save();
    ctx.globalAlpha = 0.8;
    const glow = ctx.createRadialGradient(w * 0.5, h * 0.35, 10, w * 0.5, h * 0.35, h * 0.7);
    glow.addColorStop(0, 'rgba(255,255,255,0.03)');
    glow.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, w, h);
    ctx.restore();
    ctx.save();
    ctx.globalAlpha = 0.2;
    ctx.fillStyle = '#05040a';
    ctx.beginPath();
    ctx.moveTo(0, h * 0.93);
    ctx.lineTo(w, h * 0.9);
    ctx.lineTo(w, h);
    ctx.lineTo(0, h);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    this.drawGestureCue(state);
  }

  private drawGestureCue(state: RenderState): void {
    const gesture = state.gesture;
    if (!gesture?.active) return;
    const ctx = this.ctx;
    const w = this.width;
    const h = this.height;
    if (gesture.phase === 'tap' || gesture.phase === 'hold') {
      const pulse = 1 + Math.sin(state.time * 8) * 0.08;
      ctx.save();
      ctx.translate(w / 2, h * 0.62);
      ctx.scale(pulse, pulse);
      ctx.strokeStyle = withAlpha(gesture.accent, 0.9);
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, 54, 0, TAU);
      ctx.stroke();
      ctx.fillStyle = withAlpha(gesture.accent, 0.14);
      ctx.beginPath();
      ctx.arc(0, 0, 52, 0, TAU);
      ctx.fill();
      ctx.fillStyle = '#f6f2ff';
      ctx.font = '800 16px "Baloo 2", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(gesture.phase === 'tap' ? 'TAP' : 'HOLD', 0, 1);
      ctx.restore();
    }
  }

  private drawGestureOverlay(state: RenderState, gesture: GestureView): void {
    const ctx = this.ctx;
    const w = this.width;
    const h = this.height;
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.fillStyle = 'rgba(4,8,18,0.46)';
    ctx.fillRect(0, 0, w, h);

    const accent = gesture.accent || '#ffd36a';
    const move = gesture.move;
    if (move) {
      for (const stroke of move.gesture.strokes) {
        this.drawPath(ctx, stroke, w, h, 'target', accent);
      }
    }

    for (const stroke of gesture.userStrokes) {
      this.drawPath(ctx, stroke, w, h, 'user', accent);
    }
    if (gesture.currentStroke.length > 1) {
      this.drawPath(ctx, gesture.currentStroke, w, h, 'user', accent);
    }

    const start = move?.gesture.strokes[0]?.[0];
    if (start) {
      const sx = start.x * w;
      const sy = start.y * h;
      const pulse = 1 + Math.sin(state.time * 5) * 0.12;
      ctx.save();
      ctx.strokeStyle = withAlpha(accent, 0.9);
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(sx, sy, 15 * pulse, 0, TAU);
      ctx.stroke();
      ctx.fillStyle = withAlpha(accent, 0.16);
      ctx.beginPath();
      ctx.arc(sx, sy, 13 * pulse, 0, TAU);
      ctx.fill();
      ctx.restore();
    }

    if (move && (move.skill === 'release' || move.skill === 'apex')) {
      const trackW = Math.min(w * 0.62, 420);
      const x = (w - trackW) / 2;
      const y = h - 78;
      ctx.save();
      ctx.fillStyle = 'rgba(5,10,20,0.72)';
      this.roundRect(ctx, x - 14, y - 26, trackW + 28, 52, 14);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.12)';
      this.roundRect(ctx, x, y - 4, trackW, 8, 4);
      ctx.fill();
      const zoneW = trackW * 0.22;
      const zoneX = x + trackW * 0.39;
      ctx.fillStyle = withAlpha(accent, 0.55);
      this.roundRect(ctx, zoneX, y - 4, zoneW, 8, 4);
      ctx.fill();
      const markerX = x + trackW * clamp(gesture.cueProgress, 0, 1);
      ctx.fillStyle = gesture.cueInWindow ? '#8fe3c1' : '#ffd36a';
      ctx.beginPath();
      ctx.arc(markerX, y, 8, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = '#f6f2ff';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.restore();
    }
  }

  private drawPath(
    ctx: CanvasRenderingContext2D,
    points: Point[],
    w: number,
    h: number,
    kind: 'target' | 'user',
    accent: string,
  ): void {
    if (points.length < 2) return;
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    for (let i = 0; i < points.length; i += 1) {
      const x = points[i].x * w;
      const y = points[i].y * h;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    if (kind === 'target') {
      ctx.strokeStyle = withAlpha(accent, 0.2);
      ctx.lineWidth = 18;
      ctx.stroke();
      ctx.strokeStyle = withAlpha(accent, 0.9);
      ctx.lineWidth = 4;
      ctx.setLineDash([8, 10]);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.strokeStyle = 'rgba(255,255,255,0.7)';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    } else {
      ctx.strokeStyle = withAlpha('#ffffff', 0.16);
      ctx.lineWidth = 12;
      ctx.stroke();
      ctx.strokeStyle = accent;
      ctx.lineWidth = 5;
      ctx.stroke();
    }
    ctx.restore();
  }
}

export function drawShareBackdrop(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  time: number,
): void {
  const sky = ctx.createLinearGradient(0, 0, width, height);
  sky.addColorStop(0, '#101a38');
  sky.addColorStop(0.45, '#2a1a42');
  sky.addColorStop(1, '#120c18');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, width, height);
  const glow = ctx.createRadialGradient(width * 0.5, height * 0.18, 20, width * 0.5, height * 0.18, height * 0.8);
  glow.addColorStop(0, 'rgba(255,211,106,0.2)');
  glow.addColorStop(1, 'rgba(255,211,106,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, width, height);
  for (let i = 0; i < 70; i += 1) {
    const x = ((i * 97.31 + 17) % width + width) % width;
    const y = height * 0.1 + ((i * 53.17) % (height * 0.3));
    ctx.globalAlpha = 0.18 + (i % 5) * 0.04;
    ctx.fillStyle = ['#ffd36a', '#ff8fbd', '#8fe3c1', '#f6f2ff'][i % 4];
    ctx.beginPath();
    ctx.arc(x, y, 2 + (i % 3), 0, TAU);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  const floor = ctx.createLinearGradient(0, height * 0.72, 0, height);
  floor.addColorStop(0, '#25172f');
  floor.addColorStop(1, '#09060f');
  ctx.fillStyle = floor;
  ctx.fillRect(0, height * 0.72, width, height * 0.28);
  ctx.save();
  ctx.globalAlpha = 0.25;
  ctx.strokeStyle = '#ffd36a';
  ctx.lineWidth = 2;
  for (let i = 0; i < 6; i += 1) {
    ctx.beginPath();
    ctx.moveTo(0, height * 0.74 + i * 18);
    ctx.lineTo(width, height * 0.74 + i * 18);
    ctx.stroke();
  }
  ctx.restore();
  void time;
}

export function drawCelebratingGymnast(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale: number,
  look: GymnastLook,
  time: number,
): void {
  const canvas = document.createElement('canvas');
  const renderer = new Renderer(canvas);
  const bob = Math.sin(time * 2.4) * 4;
  renderer.drawGymnast(ctx, {
    x,
    y: y + bob,
    scale,
    rotation: 0,
    pose: POSES.celebrate,
    look,
    time,
    facing: 1,
  });
}

function shader(hex: string): string {
  return shade(hex, 0.98);
}

export { WORLD_WIDTH, WORLD_HEIGHT, FLOOR_Y, POSES, ANIMATIONS, HOME, round };
