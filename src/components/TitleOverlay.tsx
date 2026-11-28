import React from 'react';
import { Volume2, VolumeX, Users, PackageOpen, Play, Settings } from 'lucide-react';
import {
  DIFFICULTY_REWARDS,
  FORMATIONS,
  OPPONENT_CLUBS,
  computeTeamOvr,
  getOpponentRewardMultiplier,
} from '../game/squadData';
import type {
  DifficultyLevel,
  FormationId,
  MatchMode,
  OpponentClub,
  PlayerCard,
} from '../game/types';
import { PWAInstallButton } from './PWAInstallButton';

interface TitleOverlayProps {
  mode: MatchMode;
  onModeChange: (m: MatchMode) => void;
  difficulty: DifficultyLevel;
  onDifficultyChange: (d: DifficultyLevel) => void;
  formation: FormationId;
  onFormationChange: (f: FormationId) => void;
  opponent: OpponentClub;
  onOpponentChange: (o: OpponentClub) => void;
  squad: PlayerCard[];
  coins: number;
  wins: number;
  muted: boolean;
  onToggleMute: () => void;
  onStartMatch: () => void;
  onOpenSquad: () => void;
  onOpenPacks: () => void;
  onOpenSettings: () => void;
}

export const TitleOverlay: React.FC<TitleOverlayProps> = ({
  mode,
  onModeChange,
  difficulty,
  onDifficultyChange,
  formation,
  onFormationChange,
  opponent,
  onOpponentChange,
  squad,
  coins,
  wins,
  muted,
  onToggleMute,
  onStartMatch,
  onOpenSquad,
  onOpenPacks,
  onOpenSettings,
}) => {
  const teamOvr = computeTeamOvr(squad);

  return (
    <div className="fixed inset-0 z-20 pointer-events-none flex flex-col justify-between p-5 md:p-8 bg-gradient-to-r from-slate-950/85 via-slate-950/45 to-transparent">
      {/* Top Bar: Club Summary, Settings & Audio Toggle */}
      <div className="flex items-center justify-between gap-4">
        <div className="pointer-events-auto flex items-center gap-3 text-xs md:text-sm font-medium text-slate-200 tracking-wide tabular-nums">
          <span className="font-display text-base md:text-lg font-bold text-amber-400">
            {teamOvr} OVR
          </span>
          <span aria-hidden="true" className="text-slate-500">·</span>
          <span>{FORMATIONS[formation].label}</span>
          <span aria-hidden="true" className="text-slate-500">·</span>
          <span className="font-mono-num text-emerald-400">{coins.toLocaleString()} Coins</span>
          <span aria-hidden="true" className="text-slate-500 hidden sm:inline">·</span>
          <span className="hidden sm:inline text-slate-300">{wins} Wins</span>
        </div>

        <div className="flex items-center gap-2">
          <PWAInstallButton />
          <button
            type="button"
            onClick={onOpenSettings}
            aria-label="Open match settings"
            className="pointer-events-auto flex items-center gap-2 px-3 py-2 rounded-lg bg-slate-900/90 border border-slate-700/80 text-slate-200 hover:bg-slate-800 hover:text-white transition-colors text-xs font-medium cursor-pointer"
          >
            <Settings className="w-4 h-4 text-sky-400" />
            <span className="whitespace-nowrap">Settings</span>
          </button>
          <button
            type="button"
            onClick={onToggleMute}
            aria-label={muted ? 'Unmute audio' : 'Mute audio'}
            className="pointer-events-auto flex items-center gap-2 px-3 py-2 rounded-lg bg-slate-900/90 border border-slate-700/80 text-slate-200 hover:bg-slate-800 hover:text-white transition-colors text-xs font-medium cursor-pointer"
          >
            {muted ? <VolumeX className="w-4 h-4 text-rose-400" /> : <Volume2 className="w-4 h-4 text-emerald-400" />}
            <span className="whitespace-nowrap hidden sm:inline">{muted ? 'Sound Off' : 'Sound On'}</span>
          </button>
        </div>
      </div>

      {/* Main Left Hero Lockup over Calm Negative Space */}
      <div className="pointer-events-auto max-w-lg my-auto space-y-6">
        <div className="flex items-center gap-4">
          {/* Bespoke Inline SVG Club Crest */}
          <svg
            viewBox="0 0 64 72"
            className="w-14 h-16 md:w-16 md:h-20 shrink-0 drop-shadow-lg"
            aria-hidden="true"
          >
            <defs>
              <linearGradient id="crestGrad" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#1e3a8a" />
                <stop offset="100%" stopColor="#091124" />
              </linearGradient>
              <linearGradient id="goldTrim" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#fde047" />
                <stop offset="100%" stopColor="#d97706" />
              </linearGradient>
            </defs>
            <path
              d="M8 8 L32 3 L56 8 L54 42 C52 56 32 68 32 68 C32 68 12 56 10 42 Z"
              fill="url(#crestGrad)"
              stroke="url(#goldTrim)"
              strokeWidth="3.5"
            />
            <path d="M14 26 L50 18 L50 25 L14 33 Z" fill="#10b981" opacity="0.9" />
            <polygon points="32,14 35,23 44,23 37,28 39,37 32,32 25,37 27,28 20,23 29,23" fill="#facc15" />
            <text
              x="32"
              y="55"
              textAnchor="middle"
              fill="#f8fafc"
              fontFamily="Barlow Condensed, sans-serif"
              fontWeight="800"
              fontSize="14"
              letterSpacing="1"
            >
              XI
            </text>
          </svg>

          <div>
            <div className="text-xs font-semibold uppercase tracking-[0.2em] text-emerald-400">
              Champions Stadium · Floodlit Edition
            </div>
            <h1 className="font-display text-5xl md:text-6xl font-extrabold italic tracking-tight text-white leading-[0.95] text-balance">
              STRIKER XI FC
            </h1>
          </div>
        </div>

        {/* Mode Selector */}
        <div className="space-y-2">
          <div className="text-xs font-semibold text-slate-400">Match Mode</div>
          <div className="grid grid-cols-2 gap-2 p-1 bg-slate-900/90 border border-slate-800 rounded-lg">
            <button
              type="button"
              onClick={() => onModeChange('h2h')}
              className={`px-3 py-2.5 rounded-md text-left transition-colors cursor-pointer ${
                mode === 'h2h'
                  ? 'bg-emerald-500 text-slate-950 font-semibold'
                  : 'text-slate-300 hover:bg-slate-800'
              }`}
            >
              <div className="text-sm font-bold leading-tight whitespace-nowrap">Head to Head</div>
              <div className={`text-xs ${mode === 'h2h' ? 'text-slate-900' : 'text-slate-400'}`}>
                Full 6v6 · 2 Halves
              </div>
            </button>
            <button
              type="button"
              onClick={() => onModeChange('vs_attack')}
              className={`px-3 py-2.5 rounded-md text-left transition-colors cursor-pointer ${
                mode === 'vs_attack'
                  ? 'bg-amber-400 text-slate-950 font-semibold'
                  : 'text-slate-300 hover:bg-slate-800'
              }`}
            >
              <div className="text-sm font-bold leading-tight whitespace-nowrap">VS Attack</div>
              <div className={`text-xs ${mode === 'vs_attack' ? 'text-slate-900' : 'text-slate-400'}`}>
                60s Rapid Blitz
              </div>
            </button>
          </div>
        </div>

        {/* Opponent & Formation Row */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <label htmlFor="opponent-select" className="block text-xs font-semibold text-slate-400">
              Opponent Club
            </label>
            <select
              id="opponent-select"
              value={opponent.id}
              onChange={(e) => {
                const found = OPPONENT_CLUBS.find((c) => c.id === e.target.value);
                if (found) onOpponentChange(found);
              }}
              className="w-full px-3 py-2.5 rounded-lg bg-slate-900/95 border border-slate-700 text-sm text-slate-100 font-medium focus:outline-none focus:border-emerald-400 cursor-pointer"
            >
              {OPPONENT_CLUBS.map((club) => {
                const mult = getOpponentRewardMultiplier(club.shortCode);
                return (
                  <option key={club.id} value={club.id}>
                    {club.name} ({club.ovr} OVR · {mult}×)
                  </option>
                );
              })}
            </select>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="formation-select" className="block text-xs font-semibold text-slate-400">
              Tactics & Formation
            </label>
            <select
              id="formation-select"
              value={formation}
              onChange={(e) => onFormationChange(e.target.value as FormationId)}
              className="w-full px-3 py-2.5 rounded-lg bg-slate-900/95 border border-slate-700 text-sm text-slate-100 font-medium focus:outline-none focus:border-emerald-400 cursor-pointer"
            >
              {(Object.keys(FORMATIONS) as FormationId[]).map((fid) => (
                <option key={fid} value={fid}>
                  {FORMATIONS[fid].label}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* AI Difficulty Selector */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-xs font-semibold">
            <span className="text-slate-400">AI Difficulty</span>
            <span className="font-mono-num text-amber-300">
              {(
                DIFFICULTY_REWARDS[difficulty].multiplier *
                getOpponentRewardMultiplier(opponent.shortCode)
              ).toFixed(2).replace(/\.00$/, '')}
              × Match Coins
            </span>
          </div>
          <div className="grid grid-cols-3 gap-1.5 p-1 bg-slate-900/90 border border-slate-800 rounded-lg">
            {(
              [
                ['normal', 'Normal', '1×', 'bg-emerald-500 text-slate-950'],
                ['hard', 'Hard', '1.5×', 'bg-amber-400 text-slate-950'],
                ['super_hard', 'Super Hard', '2.25×', 'bg-rose-500 text-white'],
              ] as const
            ).map(([id, label, multLabel, activeCls]) => (
              <button
                key={id}
                type="button"
                onClick={() => onDifficultyChange(id)}
                className={`py-2 px-2 rounded-md text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                  difficulty === id ? activeCls : 'text-slate-300 hover:bg-slate-800'
                }`}
              >
                {label} · {multLabel}
              </button>
            ))}
          </div>
        </div>

        {/* Primary Kick Off CTA + Squad / Pack Hub Buttons */}
        <div className="flex flex-wrap items-center gap-3 pt-1">
          <button
            type="button"
            onClick={onStartMatch}
            className="flex items-center justify-center gap-2.5 px-7 py-3.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 active:scale-[0.99] text-slate-950 font-display text-xl font-extrabold uppercase tracking-wide shadow-lg shadow-emerald-950/50 transition-all cursor-pointer whitespace-nowrap"
          >
            <Play className="w-5 h-5 fill-current" />
            <span>Kick Off Match</span>
          </button>

          <button
            type="button"
            onClick={onOpenSquad}
            className="flex items-center gap-2 px-4 py-3.5 rounded-lg bg-slate-900/95 hover:bg-slate-800 border border-slate-700 text-slate-100 text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap"
          >
            <Users className="w-4 h-4 text-sky-400" />
            <span>My Squad</span>
          </button>

          <button
            type="button"
            onClick={onOpenPacks}
            className="flex items-center gap-2 px-4 py-3.5 rounded-lg bg-slate-900/95 hover:bg-slate-800 border border-amber-500/40 text-amber-300 text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap"
          >
            <PackageOpen className="w-4 h-4 text-amber-400" />
            <span>Store Packs</span>
          </button>
        </div>
      </div>

      {/* Single Flat Control-Hint Line */}
      <div className="text-xs text-slate-300/90 font-medium tracking-wide">
        WASD / Arrows Move · J Pass / Switch · K Through · Space / L Shoot · E Skill / Tackle · Shift Sprint · Esc Pause
      </div>
    </div>
  );
};
