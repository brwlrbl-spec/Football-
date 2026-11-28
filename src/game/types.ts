export type Position = 'GK' | 'DEF' | 'MID' | 'FWD';

export type FormationId = '2-2-1' | '1-3-1' | '3-1-1';

export type MatchMode = 'h2h' | 'vs_attack';

export type DifficultyLevel = 'normal' | 'hard' | 'super_hard';

export type GamePhase =
  | 'title'
  | 'playing'
  | 'goal'
  | 'paused'
  | 'fulltime';

export type CameraPreset = 'broadcast' | 'dynamic';

export type CardRarity = 'silver' | 'gold' | 'elite' | 'icon';

export interface PlayerCard {
  id: string;
  name: string;
  shortName: string;
  number: number;
  nation: string;
  position: Position;
  ovr: number;
  rarity: CardRarity;
  pace: number;
  shooting: number;
  passing: number;
  dribbling: number;
  defending: number;
  skinColor: string;
  hairColor: string;
  level: number;
}

export interface OpponentClub {
  id: string;
  name: string;
  shortCode: string;
  ovr: number;
  primaryColor: string;
  secondaryColor: string;
  difficulty: number; // 0.85 to 1.25
}

export interface MatchStats {
  homeScore: number;
  awayScore: number;
  homeShots: number;
  awayShots: number;
  homeShotsOnTarget: number;
  awayShotsOnTarget: number;
  homePossessionTicks: number;
  awayPossessionTicks: number;
  homeTackles: number;
  awayTackles: number;
}

export interface HudSnapshot {
  phase: GamePhase;
  mode: MatchMode;
  difficulty: DifficultyLevel;
  autoSwitch: boolean;
  half: 1 | 2;
  clockMinutes: number; // 0 to 90 for H2H, or seconds remaining for VS Attack
  vsTimeLeft: number;
  homeScore: number;
  awayScore: number;
  homeShort: string;
  awayShort: string;
  activePlayerName: string;
  activePlayerOvr: number;
  activePlayerPos: Position;
  activePlayerStamina: number; // 0..1
  hasBall: boolean;
  shotCharge: number; // 0..1
  skillCooldown: number; // 0..1
  lastGoalScorer: string | null;
  lastGoalTeam: 'home' | 'away' | null;
  lastGoalMinute: number;
  chanceLabel: string | null; // For VS Attack: "GREAT CHANCE", "COUNTER", etc.
  stats: MatchStats;
  cameraPreset: CameraPreset;
}

export interface VirtualInputState {
  moveX: number; // -1..1
  moveY: number; // -1..1
  sprint: boolean;
  shootHeld: boolean;
  passPressed: boolean;
  throughPressed: boolean;
  skillPressed: boolean;
}
