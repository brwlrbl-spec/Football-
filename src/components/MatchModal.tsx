import React from 'react';
import { Play, RotateCcw, Home, Camera, Trophy, Coins, Settings } from 'lucide-react';
import { DIFFICULTY_REWARDS, calculateMatchReward } from '../game/squadData';
import type { HudSnapshot } from '../game/types';

interface MatchModalProps {
  hud: HudSnapshot;
  coinsAwarded: number;
  onResume: () => void;
  onRestart: () => void;
  onToggleCamera: () => void;
  onOpenSettings: () => void;
  onQuitToTitle: () => void;
}

export const MatchModal: React.FC<MatchModalProps> = ({
  hud,
  coinsAwarded,
  onResume,
  onRestart,
  onToggleCamera,
  onOpenSettings,
  onQuitToTitle,
}) => {
  const isPaused = hud.phase === 'paused';
  const isFulltime = hud.phase === 'fulltime';
  if (!isPaused && !isFulltime) return null;

  const totalPoss = Math.max(1, hud.stats.homePossessionTicks + hud.stats.awayPossessionTicks);
  const homePossPct = Math.round((hud.stats.homePossessionTicks / totalPoss) * 100);
  const awayPossPct = 100 - homePossPct;

  const resultLabel =
    hud.homeScore > hud.awayScore
      ? 'VICTORY'
      : hud.homeScore === hud.awayScore
        ? 'DRAW'
        : 'FULL TIME';

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center p-4 bg-slate-950/88">
      <div className="w-full max-w-md bg-slate-900 border border-slate-700 rounded-xl overflow-hidden shadow-2xl">
        {/* Header */}
        <div className="px-6 py-5 border-b border-slate-800 text-center">
          {isFulltime ? (
            <>
              <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-amber-400">
                <Trophy className="w-4 h-4" />
                <span>{hud.mode === 'vs_attack' ? 'VS Attack Complete' : 'Match Complete'}</span>
              </div>
              <h2 className="font-display text-4xl font-extrabold italic text-white mt-1">
                {resultLabel}
              </h2>
              <div className="mt-3 flex items-center justify-center gap-5 font-display text-4xl font-extrabold tabular-nums">
                <span className="text-sky-400">{hud.homeShort}</span>
                <span className="text-white">
                  {hud.homeScore} - {hud.awayScore}
                </span>
                <span className="text-rose-400">{hud.awayShort}</span>
              </div>
            </>
          ) : (
            <>
              <div className="text-xs font-bold uppercase tracking-widest text-slate-400">
                Match Paused
              </div>
              <h2 className="font-display text-3xl font-extrabold text-white mt-1 tabular-nums">
                {hud.homeShort} {hud.homeScore} - {hud.awayScore} {hud.awayShort}
              </h2>
            </>
          )}
        </div>

        {/* Match Stats Breakdown */}
        <div className="px-6 py-4 space-y-2.5 border-b border-slate-800 text-xs">
          {[
            ['Possession', `${homePossPct}%`, `${awayPossPct}%`],
            ['Shots (On Target)', `${hud.stats.homeShots} (${hud.stats.homeShotsOnTarget})`, `${hud.stats.awayShots} (${hud.stats.awayShotsOnTarget})`],
            ['Tackles Won', String(hud.stats.homeTackles), String(hud.stats.awayTackles)],
          ].map(([label, homeVal, awayVal]) => (
            <div key={label} className="grid grid-cols-3 items-center text-slate-300 tabular-nums">
              <span className="font-bold text-white text-left">{homeVal}</span>
              <span className="text-slate-400 text-center">{label}</span>
              <span className="font-bold text-white text-right">{awayVal}</span>
            </div>
          ))}

          {isFulltime && coinsAwarded > 0 && (() => {
            const reward = calculateMatchReward(hud);
            const diffLabel = DIFFICULTY_REWARDS[hud.difficulty].label;
            return (
              <div className="pt-2.5 mt-2 border-t border-slate-800 space-y-1.5">
                <div className="flex items-center justify-between text-xs text-slate-400">
                  <span>Result Bonus</span>
                  <span className="font-mono-num text-slate-200">
                    +{reward.baseReward} Coins
                  </span>
                </div>
                <div className="flex items-center justify-between text-xs text-slate-400">
                  <span>Goals Scored ({hud.homeScore} × 50)</span>
                  <span className="font-mono-num text-emerald-400">
                    +{reward.goalBonus} Coins
                  </span>
                </div>
                {reward.difficultyBonusCoins > 0 && (
                  <div className="flex items-center justify-between text-xs text-slate-400">
                    <span>
                      {diffLabel} ({reward.difficultyMultiplier}×) · {hud.awayShort} ({reward.opponentMultiplier}×)
                    </span>
                    <span className="font-mono-num text-sky-400">
                      +{reward.difficultyBonusCoins} Coins
                    </span>
                  </div>
                )}
                <div className="pt-1 flex items-center justify-between text-sm font-bold text-amber-300">
                  <span className="flex items-center gap-1.5">
                    <Coins className="w-4 h-4" />
                    <span>Total Match Reward</span>
                  </span>
                  <span className="font-mono-num">+{coinsAwarded} Coins</span>
                </div>
              </div>
            );
          })()}
        </div>

        {/* Actions */}
        <div className="p-6 space-y-2.5">
          {isPaused && (
            <button
              type="button"
              onClick={onResume}
              className="w-full flex items-center justify-center gap-2 py-3 px-4 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-sm cursor-pointer"
            >
              <Play className="w-4 h-4 fill-current" />
              <span>Resume Match</span>
            </button>
          )}

          {isPaused && (
            <button
              type="button"
              onClick={onOpenSettings}
              className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-100 font-semibold text-sm cursor-pointer"
            >
              <Settings className="w-4 h-4 text-emerald-400" />
              <span>
                Settings (Auto-Switch: {hud.autoSwitch ? 'ON' : 'OFF'})
              </span>
            </button>
          )}

          {isPaused && (
            <button
              type="button"
              onClick={onToggleCamera}
              className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-100 font-semibold text-sm cursor-pointer"
            >
              <Camera className="w-4 h-4 text-sky-400" />
              <span>
                Camera: {hud.cameraPreset === 'broadcast' ? 'Tele Broadcast' : 'Pro Dynamic'}
              </span>
            </button>
          )}

          <button
            type="button"
            onClick={onRestart}
            className={`w-full flex items-center justify-center gap-2 py-3 px-4 rounded-lg font-bold text-sm cursor-pointer ${
              isFulltime
                ? 'bg-emerald-500 hover:bg-emerald-400 text-slate-950'
                : 'bg-slate-800 hover:bg-slate-700 text-slate-100'
            }`}
          >
            <RotateCcw className="w-4 h-4" />
            <span>{isFulltime ? 'Play Rematch' : 'Restart Match'}</span>
          </button>

          <button
            type="button"
            onClick={onQuitToTitle}
            className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg bg-slate-950 hover:bg-slate-800 border border-slate-700 text-slate-300 font-semibold text-sm cursor-pointer"
          >
            <Home className="w-4 h-4" />
            <span>Back to Club Hub</span>
          </button>
        </div>
      </div>
    </div>
  );
};
