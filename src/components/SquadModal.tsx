import React, { useState } from 'react';
import { X, ArrowUpCircle, ArrowLeftRight } from 'lucide-react';
import { FORMATIONS, computeTeamOvr } from '../game/squadData';
import type { FormationId, PlayerCard } from '../game/types';

interface SquadModalProps {
  squad: PlayerCard[];
  reserves: PlayerCard[];
  formation: FormationId;
  coins: number;
  onFormationChange: (f: FormationId) => void;
  onSwapPlayer: (starterIdx: number, reserveId: string) => void;
  onTrainPlayer: (playerId: string) => void;
  onClose: () => void;
}

const RARITY_STYLES: Record<PlayerCard['rarity'], string> = {
  silver: 'border-slate-400 bg-slate-800/95',
  gold: 'border-amber-400 bg-slate-900/95',
  elite: 'border-sky-400 bg-slate-900/95',
  icon: 'border-yellow-300 bg-slate-900/95',
};

export const SquadModal: React.FC<SquadModalProps> = ({
  squad,
  reserves,
  formation,
  coins,
  onFormationChange,
  onSwapPlayer,
  onTrainPlayer,
  onClose,
}) => {
  const [selectedStarterIdx, setSelectedStarterIdx] = useState<number>(5);
  const selectedPlayer = squad[selectedStarterIdx] || squad[0];
  const trainCost = 200 + selectedPlayer.level * 120;
  const canTrain = coins >= trainCost && selectedPlayer.ovr < 99;
  const teamOvr = computeTeamOvr(squad);
  const slots = FORMATIONS[formation].slots;

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center p-4 bg-slate-950/90">
      <div className="w-full max-w-5xl max-h-[90vh] flex flex-col bg-slate-900 border border-slate-700 rounded-xl overflow-hidden shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-800">
          <div className="flex items-center gap-4">
            <h2 className="font-display text-2xl sm:text-3xl font-extrabold uppercase tracking-wide text-white">
              My Club Squad
            </h2>
            <span className="text-sm font-semibold text-amber-400 tabular-nums">
              {teamOvr} Team OVR · {coins.toLocaleString()} Coins
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close squad manager"
            className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6 grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left: Tactical Pitch View */}
          <div className="lg:col-span-7 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div className="text-xs font-semibold text-slate-400">Starting Lineup (Click to Inspect / Swap)</div>
              <div className="flex items-center gap-1 p-1 bg-slate-950 rounded-lg border border-slate-800">
                {(Object.keys(FORMATIONS) as FormationId[]).map((fid) => (
                  <button
                    key={fid}
                    type="button"
                    onClick={() => onFormationChange(fid)}
                    className={`px-3 py-1 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                      formation === fid
                        ? 'bg-emerald-500 text-slate-950'
                        : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    {fid}
                  </button>
                ))}
              </div>
            </div>

            <div className="relative h-80 sm:h-96 rounded-xl bg-emerald-950/90 border border-emerald-700/60 overflow-hidden">
              {/* Pitch Lines SVG */}
              <svg viewBox="0 0 400 260" className="absolute inset-0 w-full h-full opacity-35" preserveAspectRatio="none">
                <rect x="14" y="14" width="372" height="232" fill="none" stroke="#a7f3d0" strokeWidth="2" />
                <line x1="200" y1="14" x2="200" y2="246" stroke="#a7f3d0" strokeWidth="2" />
                <circle cx="200" cy="130" r="34" fill="none" stroke="#a7f3d0" strokeWidth="2" />
                <rect x="14" y="65" width="52" height="130" fill="none" stroke="#a7f3d0" strokeWidth="2" />
                <rect x="334" y="65" width="52" height="130" fill="none" stroke="#a7f3d0" strokeWidth="2" />
              </svg>

              {/* Squad Cards Positioned on Pitch */}
              {squad.map((player, idx) => {
                const slot = slots[idx] || slots[0];
                // Map homeX (-30..10) to left % (12..82) and homeZ (-15..15) to top % (18..82)
                const leftPct = ((slot.homeX + 34) / 48) * 76 + 8;
                const topPct = ((slot.homeZ + 18) / 36) * 70 + 15;
                const isSelected = idx === selectedStarterIdx;

                return (
                  <button
                    key={player.id}
                    type="button"
                    onClick={() => setSelectedStarterIdx(idx)}
                    style={{ left: `${leftPct}%`, top: `${topPct}%` }}
                    className={`absolute -translate-x-1/2 -translate-y-1/2 w-20 sm:w-24 p-2 rounded-lg border-2 text-center transition-transform cursor-pointer ${
                      RARITY_STYLES[player.rarity]
                    } ${isSelected ? 'ring-2 ring-emerald-400 scale-105 z-10' : 'hover:scale-105'}`}
                  >
                    <div className="flex items-baseline justify-between px-1">
                      <span className="font-display text-lg font-extrabold text-amber-300 tabular-nums leading-none">
                        {player.ovr}
                      </span>
                      <span className="text-[10px] font-bold text-slate-300">{slot.label}</span>
                    </div>
                    <div className="mt-1 text-xs font-bold text-white truncate">{player.shortName}</div>
                    <div className="text-[10px] text-slate-400">{player.nation} · #{player.number}</div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Right: Selected Player Inspector + Reserves Bench */}
          <div className="lg:col-span-5 space-y-5">
            {/* Selected Player Detail */}
            <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="text-xs font-semibold text-amber-400 uppercase tracking-wider">
                    {selectedPlayer.rarity} · {selectedPlayer.position} · {selectedPlayer.nation}
                  </div>
                  <h3 className="font-display text-2xl font-extrabold text-white mt-0.5">
                    {selectedPlayer.name}
                  </h3>
                </div>
                <div className="text-right">
                  <div className="font-display text-4xl font-extrabold text-amber-300 tabular-nums leading-none">
                    {selectedPlayer.ovr}
                  </div>
                  <div className="text-[11px] text-slate-400">Lvl {selectedPlayer.level}</div>
                </div>
              </div>

              {/* Core 5 Attributes */}
              <div className="grid grid-cols-5 gap-2 text-center pt-1">
                {[
                  ['PAC', selectedPlayer.pace],
                  ['SHO', selectedPlayer.shooting],
                  ['PAS', selectedPlayer.passing],
                  ['DRI', selectedPlayer.dribbling],
                  ['DEF', selectedPlayer.defending],
                ].map(([label, val]) => (
                  <div key={String(label)} className="p-2 rounded-lg bg-slate-900 border border-slate-800">
                    <div className="text-[10px] font-semibold text-slate-400">{label}</div>
                    <div className="font-display text-lg font-bold text-white tabular-nums">{val}</div>
                  </div>
                ))}
              </div>

              <button
                type="button"
                disabled={!canTrain}
                onClick={() => onTrainPlayer(selectedPlayer.id)}
                className={`w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg text-sm font-bold transition-colors ${
                  canTrain
                    ? 'bg-emerald-500 hover:bg-emerald-400 text-slate-950 cursor-pointer'
                    : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                }`}
              >
                <ArrowUpCircle className="w-4 h-4" />
                <span>
                  {selectedPlayer.ovr >= 99
                    ? 'Max Rating Reached'
                    : `Train +1 OVR (${trainCost.toLocaleString()} Coins)`}
                </span>
              </button>
            </div>

            {/* Club Reserves Bench */}
            <div className="space-y-2">
              <div className="text-xs font-semibold text-slate-400">
                Club Reserves ({reserves.length}) — Swap into {selectedPlayer.shortName}&apos;s Slot
              </div>
              {reserves.length === 0 ? (
                <div className="p-4 rounded-lg bg-slate-950 border border-slate-800 text-xs text-slate-400">
                  No reserve players yet. Open Store Packs to sign new stars!
                </div>
              ) : (
                <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                  {reserves.map((res) => (
                    <div
                      key={res.id}
                      className="flex items-center justify-between gap-3 p-2.5 rounded-lg bg-slate-950 border border-slate-800"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span className="font-display text-xl font-extrabold text-amber-300 tabular-nums w-7 text-center">
                          {res.ovr}
                        </span>
                        <div className="min-w-0">
                          <div className="text-sm font-semibold text-white truncate">{res.name}</div>
                          <div className="text-xs text-slate-400">
                            {res.position} · {res.nation} · PAC {res.pace} · SHO {res.shooting}
                          </div>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => onSwapPlayer(selectedStarterIdx, res.id)}
                        className="flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-slate-800 hover:bg-emerald-500 hover:text-slate-950 text-xs font-semibold text-slate-200 transition-colors cursor-pointer shrink-0"
                      >
                        <ArrowLeftRight className="w-3.5 h-3.5" />
                        <span>Swap</span>
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
