import type {
  DifficultyLevel,
  FormationId,
  HudSnapshot,
  OpponentClub,
  PlayerCard,
} from './types';

export const FORMATIONS: Record<
  FormationId,
  {
    label: string;
    description: string;
    slots: Array<{
      role: 'GK' | 'DEF' | 'MID' | 'FWD';
      label: string;
      // Normalized pitch coords for home team attacking +X (-1..1 across half/full pitch)
      homeX: number;
      homeZ: number;
    }>;
  }
> = {
  '2-2-1': {
    label: '2-2-1 Balanced',
    description: 'Two center backs, twin midfield pivots, lone striker',
    slots: [
      { role: 'GK', label: 'GK', homeX: -30, homeZ: 0 },
      { role: 'DEF', label: 'LCB', homeX: -19, homeZ: -7.5 },
      { role: 'DEF', label: 'RCB', homeX: -19, homeZ: 7.5 },
      { role: 'MID', label: 'LCM', homeX: -6, homeZ: -9 },
      { role: 'MID', label: 'RCM', homeX: -6, homeZ: 9 },
      { role: 'FWD', label: 'ST', homeX: 5, homeZ: 0 },
    ],
  },
  '1-3-1': {
    label: '1-3-1 Attack',
    description: 'Sweeper defender, wide wingers, high striker',
    slots: [
      { role: 'GK', label: 'GK', homeX: -30, homeZ: 0 },
      { role: 'DEF', label: 'CB', homeX: -20, homeZ: 0 },
      { role: 'MID', label: 'LW', homeX: -4, homeZ: -13 },
      { role: 'MID', label: 'CAM', homeX: -8, homeZ: 0 },
      { role: 'MID', label: 'RW', homeX: -4, homeZ: 13 },
      { role: 'FWD', label: 'ST', homeX: 8, homeZ: 0 },
    ],
  },
  '3-1-1': {
    label: '3-1-1 Fortress',
    description: 'Compact back three, holding anchor, counter striker',
    slots: [
      { role: 'GK', label: 'GK', homeX: -30, homeZ: 0 },
      { role: 'DEF', label: 'LB', homeX: -19, homeZ: -11 },
      { role: 'DEF', label: 'CB', homeX: -21, homeZ: 0 },
      { role: 'DEF', label: 'RB', homeX: -19, homeZ: 11 },
      { role: 'MID', label: 'CDM', homeX: -8, homeZ: 0 },
      { role: 'FWD', label: 'ST', homeX: 6, homeZ: 0 },
    ],
  },
};

export const INITIAL_ROSTER: PlayerCard[] = [
  {
    id: 'gk-navarro',
    name: 'Mateo Navarro',
    shortName: 'Navarro',
    number: 1,
    nation: 'ESP',
    position: 'GK',
    ovr: 84,
    rarity: 'gold',
    pace: 62,
    shooting: 48,
    passing: 79,
    dribbling: 64,
    defending: 86,
    skinColor: '#d99e78',
    hairColor: '#231c18',
    level: 1,
  },
  {
    id: 'def-silva',
    name: 'Rafael Costa',
    shortName: 'Costa',
    number: 4,
    nation: 'BRA',
    position: 'DEF',
    ovr: 85,
    rarity: 'elite',
    pace: 82,
    shooting: 61,
    passing: 78,
    dribbling: 76,
    defending: 88,
    skinColor: '#b97c56',
    hairColor: '#1a1512',
    level: 1,
  },
  {
    id: 'def-berg',
    name: 'Lukas Lindqvist',
    shortName: 'Lindqvist',
    number: 5,
    nation: 'SWE',
    position: 'DEF',
    ovr: 82,
    rarity: 'gold',
    pace: 78,
    shooting: 55,
    passing: 74,
    dribbling: 71,
    defending: 85,
    skinColor: '#f0c7a8',
    hairColor: '#c9a66b',
    level: 1,
  },
  {
    id: 'mid-valverde',
    name: 'Julian Meyer',
    shortName: 'Meyer',
    number: 8,
    nation: 'GER',
    position: 'MID',
    ovr: 86,
    rarity: 'elite',
    pace: 85,
    shooting: 82,
    passing: 89,
    dribbling: 87,
    defending: 75,
    skinColor: '#ecc0a1',
    hairColor: '#4c3624',
    level: 1,
  },
  {
    id: 'mid-kante',
    name: 'Tariq Diallo',
    shortName: 'Diallo',
    number: 7,
    nation: 'FRA',
    position: 'MID',
    ovr: 85,
    rarity: 'elite',
    pace: 89,
    shooting: 79,
    passing: 84,
    dribbling: 88,
    defending: 78,
    skinColor: '#6d452e',
    hairColor: '#120f0d',
    level: 1,
  },
  {
    id: 'fwd-vance',
    name: 'Kieran Vance',
    shortName: 'Vance',
    number: 9,
    nation: 'ENG',
    position: 'FWD',
    ovr: 88,
    rarity: 'elite',
    pace: 92,
    shooting: 91,
    passing: 81,
    dribbling: 89,
    defending: 44,
    skinColor: '#e8b999',
    hairColor: '#36261a',
    level: 1,
  },
];

export const PACK_POOL: Omit<PlayerCard, 'level'>[] = [
  {
    id: 'fwd-santos',
    name: 'Thiago Santos',
    shortName: 'Santos',
    number: 10,
    nation: 'ARG',
    position: 'FWD',
    ovr: 93,
    rarity: 'icon',
    pace: 94,
    shooting: 95,
    passing: 91,
    dribbling: 96,
    defending: 42,
    skinColor: '#dfb08c',
    hairColor: '#1f1814',
  },
  {
    id: 'fwd-mbala',
    name: 'Kylian Mbala',
    shortName: 'Mbala',
    number: 11,
    nation: 'FRA',
    position: 'FWD',
    ovr: 92,
    rarity: 'icon',
    pace: 97,
    shooting: 91,
    passing: 84,
    dribbling: 94,
    defending: 39,
    skinColor: '#764a30',
    hairColor: '#110e0d',
  },
  {
    id: 'mid-belli',
    name: 'Jude Sterling',
    shortName: 'Sterling',
    number: 22,
    nation: 'ENG',
    position: 'MID',
    ovr: 90,
    rarity: 'elite',
    pace: 86,
    shooting: 88,
    passing: 90,
    dribbling: 91,
    defending: 80,
    skinColor: '#a66f4d',
    hairColor: '#181412',
  },
  {
    id: 'mid-sato',
    name: 'Haruto Sato',
    shortName: 'Sato',
    number: 14,
    nation: 'JPN',
    position: 'MID',
    ovr: 87,
    rarity: 'elite',
    pace: 88,
    shooting: 80,
    passing: 89,
    dribbling: 90,
    defending: 70,
    skinColor: '#ecc5a4',
    hairColor: '#151518',
  },
  {
    id: 'def-dijk',
    name: 'Bram Van Der Berg',
    shortName: 'Van Der Berg',
    number: 6,
    nation: 'NED',
    position: 'DEF',
    ovr: 91,
    rarity: 'icon',
    pace: 84,
    shooting: 65,
    passing: 82,
    dribbling: 77,
    defending: 94,
    skinColor: '#b77d58',
    hairColor: '#1b1512',
  },
  {
    id: 'def-hakim',
    name: 'Achraf Mansour',
    shortName: 'Mansour',
    number: 2,
    nation: 'MAR',
    position: 'DEF',
    ovr: 88,
    rarity: 'elite',
    pace: 93,
    shooting: 75,
    passing: 83,
    dribbling: 85,
    defending: 84,
    skinColor: '#cfa07d',
    hairColor: '#1c1816',
  },
  {
    id: 'gk-kovac',
    name: 'Janek Kovac',
    shortName: 'Kovac',
    number: 99,
    nation: 'SVN',
    position: 'GK',
    ovr: 90,
    rarity: 'elite',
    pace: 66,
    shooting: 50,
    passing: 82,
    dribbling: 68,
    defending: 92,
    skinColor: '#eed0b6',
    hairColor: '#4e3928',
  },
  {
    id: 'fwd-nord',
    name: 'Soren Solberg',
    shortName: 'Solberg',
    number: 19,
    nation: 'NOR',
    position: 'FWD',
    ovr: 91,
    rarity: 'icon',
    pace: 91,
    shooting: 95,
    passing: 76,
    dribbling: 84,
    defending: 46,
    skinColor: '#f3d2b6',
    hairColor: '#dec27a',
  },
  {
    id: 'mid-pedro',
    name: 'Gavi Alcantara',
    shortName: 'Alcantara',
    number: 6,
    nation: 'ESP',
    position: 'MID',
    ovr: 83,
    rarity: 'gold',
    pace: 81,
    shooting: 75,
    passing: 87,
    dribbling: 88,
    defending: 74,
    skinColor: '#e2b594',
    hairColor: '#2c221b',
  },
  {
    id: 'def-rossi',
    name: 'Marco Rossi',
    shortName: 'Rossi',
    number: 3,
    nation: 'ITA',
    position: 'DEF',
    ovr: 80,
    rarity: 'silver',
    pace: 76,
    shooting: 54,
    passing: 75,
    dribbling: 72,
    defending: 83,
    skinColor: '#e6b898',
    hairColor: '#231b16',
  },
];

export const OPPONENT_CLUBS: OpponentClub[] = [
  {
    id: 'atletico-sol',
    name: 'Atletico Sol',
    shortCode: 'SOL',
    ovr: 81,
    primaryColor: '#d92b3a',
    secondaryColor: '#ffffff',
    difficulty: 0.9,
  },
  {
    id: 'bayern-nord',
    name: 'FC Bayern Nord',
    shortCode: 'BYN',
    ovr: 85,
    primaryColor: '#dc2626',
    secondaryColor: '#0f172a',
    difficulty: 1.0,
  },
  {
    id: 'real-metro',
    name: 'Real Metro CF',
    shortCode: 'RMC',
    ovr: 89,
    primaryColor: '#f8fafc',
    secondaryColor: '#d4af37',
    difficulty: 1.12,
  },
  {
    id: 'albion-united',
    name: 'Albion Legends',
    shortCode: 'ALB',
    ovr: 92,
    primaryColor: '#7c3aed',
    secondaryColor: '#fbbf24',
    difficulty: 1.22,
  },
];

export function computeTeamOvr(starters: PlayerCard[]): number {
  if (!starters.length) return 80;
  const total = starters.reduce((acc, p) => acc + p.ovr, 0);
  return Math.round(total / starters.length);
}

function upgradeCard(base: Omit<PlayerCard, 'level'>, bonus: number): PlayerCard {
  return {
    ...base,
    ovr: Math.min(99, base.ovr + bonus),
    pace: Math.min(99, base.pace + bonus),
    shooting: Math.min(99, base.shooting + bonus),
    passing: Math.min(99, base.passing + bonus),
    dribbling: Math.min(99, base.dribbling + bonus),
    defending: Math.min(99, base.defending + bonus),
    level: 1 + bonus,
  };
}

export function buildRecovered90Club(): {
  squad: PlayerCard[];
  reserves: PlayerCard[];
  formation: FormationId;
} {
  const byId = (id: string) => {
    const found =
      PACK_POOL.find((p) => p.id === id) ||
      INITIAL_ROSTER.find((p) => p.id === id);
    return found || INITIAL_ROSTER[0];
  };

  // Exact 2-2-1 lineup: GK 90 Kovac, LCB 87 Sato, RCB 89 Mansour, LCM 93 Santos, RCM 91 Sterling, ST 91 Vance
  const squad: PlayerCard[] = [
    upgradeCard(byId('gk-kovac'), 0),    // 90 GK
    upgradeCard(byId('mid-sato'), 0),    // 87 LCB
    upgradeCard(byId('def-hakim'), 1),   // 89 RCB
    upgradeCard(byId('fwd-santos'), 0),  // 93 LCM
    upgradeCard(byId('mid-belli'), 1),   // 91 RCM
    upgradeCard(byId('fwd-vance'), 3),   // 91 ST
  ];

  const reserves: PlayerCard[] = [
    upgradeCard(byId('fwd-mbala'), 0),   // 92 Mbala
  ];

  return { squad, reserves, formation: '2-2-1' };
}

export const DIFFICULTY_REWARDS: Record<
  DifficultyLevel,
  { label: string; multiplier: number }
> = {
  normal: { label: 'Normal', multiplier: 1.0 },
  hard: { label: 'Hard', multiplier: 1.5 },
  super_hard: { label: 'Super Hard', multiplier: 2.25 },
};

export function getOpponentRewardMultiplier(shortCode: string): number {
  const club = OPPONENT_CLUBS.find((c) => c.shortCode === shortCode);
  if (!club) return 1.0;
  if (club.ovr >= 92) return 1.45;
  if (club.ovr >= 89) return 1.25;
  if (club.ovr >= 85) return 1.1;
  return 1.0;
}

export interface MatchRewardBreakdown {
  baseReward: number;
  goalBonus: number;
  difficultyMultiplier: number;
  opponentMultiplier: number;
  totalMultiplier: number;
  difficultyBonusCoins: number;
  totalCoins: number;
}

export function calculateMatchReward(
  snap: Pick<HudSnapshot, 'homeScore' | 'awayScore' | 'difficulty' | 'awayShort'>
): MatchRewardBreakdown {
  const won = snap.homeScore > snap.awayScore;
  const drew = snap.homeScore === snap.awayScore;
  const baseReward = won ? 450 : drew ? 240 : 140;
  const goalBonus = Math.max(0, snap.homeScore) * 50;
  const difficultyMultiplier = DIFFICULTY_REWARDS[snap.difficulty].multiplier;
  const opponentMultiplier = getOpponentRewardMultiplier(snap.awayShort);
  const totalMultiplier = difficultyMultiplier * opponentMultiplier;
  const rawTotal = baseReward + goalBonus;
  const totalCoins = Math.round(rawTotal * totalMultiplier);
  const difficultyBonusCoins = Math.max(0, totalCoins - rawTotal);

  return {
    baseReward,
    goalBonus,
    difficultyMultiplier,
    opponentMultiplier,
    totalMultiplier,
    difficultyBonusCoins,
    totalCoins,
  };
}


