import React, { useState } from 'react';
import { X, PackageOpen, Check, Coins } from 'lucide-react';
import { PACK_POOL } from '../game/squadData';
import { soundEngine } from '../game/audio';
import type { PlayerCard } from '../game/types';

interface PackModalProps {
  coins: number;
  ownedIds: Set<string>;
  onSpendCoins: (amount: number) => void;
  onAddCoins: (amount: number) => void;
  onAddPlayer: (card: PlayerCard) => void;
  onClose: () => void;
}

const PACK_TIERS = [
  {
    id: 'standard',
    title: 'Pro Matchday Pack',
    cost: 450,
    odds: '80–91 OVR · Gold & Elite Guarantee',
    minOvr: 80,
    accent: 'border-sky-500/60 bg-slate-950',
    btnClass: 'bg-sky-400 hover:bg-sky-300 text-slate-950',
  },
  {
    id: 'founders',
    title: 'Iconic Founders Pack',
    cost: 1100,
    odds: '87–93 OVR · Elite & Icon Walkout',
    minOvr: 87,
    accent: 'border-amber-400/70 bg-slate-950',
    btnClass: 'bg-amber-400 hover:bg-amber-300 text-slate-950',
  },
];

export const PackModal: React.FC<PackModalProps> = ({
  coins,
  ownedIds,
  onSpendCoins,
  onAddCoins,
  onAddPlayer,
  onClose,
}) => {
  const [revealedCard, setRevealedCard] = useState<PlayerCard | null>(null);
  const [isDuplicate, setIsDuplicate] = useState(false);

  const openPack = (cost: number, minOvr: number) => {
    if (coins < cost) return;
    onSpendCoins(cost);

    const eligible = PACK_POOL.filter((p) => p.ovr >= minOvr);
    const chosen = eligible[Math.floor(Math.random() * eligible.length)] || PACK_POOL[0];
    const card: PlayerCard = { ...chosen, level: 1 };

    setIsDuplicate(ownedIds.has(card.id));
    setRevealedCard(card);
    soundEngine.playPackWalkout(card.ovr >= 88);
  };

  const quickSellValue = revealedCard ? Math.round(revealedCard.ovr * 4.5) : 0;

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center p-4 bg-slate-950/90">
      <div className="w-full max-w-3xl bg-slate-900 border border-slate-700 rounded-xl overflow-hidden shadow-2xl">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-800">
          <div className="flex items-center gap-4">
            <h2 className="font-display text-2xl sm:text-3xl font-extrabold uppercase tracking-wide text-white">
              Club Pack Store
            </h2>
            <span className="font-mono-num text-sm font-bold text-emerald-400">
              {coins.toLocaleString()} Coins
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close pack store"
            className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6">
          {revealedCard ? (
            <div className="flex flex-col items-center text-center space-y-5 py-2">
              <div className="text-xs font-bold uppercase tracking-[0.2em] text-amber-400">
                {revealedCard.rarity === 'icon' ? 'Icon Walkout' : 'New Signing'}
              </div>

              <div
                className={`w-64 p-5 rounded-xl border-2 shadow-2xl ${
                  revealedCard.rarity === 'icon'
                    ? 'border-yellow-300 bg-slate-950'
                    : revealedCard.rarity === 'elite'
                      ? 'border-sky-400 bg-slate-950'
                      : 'border-amber-400 bg-slate-950'
                }`}
              >
                <div className="flex items-baseline justify-between">
                  <span className="font-display text-5xl font-extrabold text-amber-300 tabular-nums leading-none">
                    {revealedCard.ovr}
                  </span>
                  <div className="text-right">
                    <div className="font-display text-xl font-bold text-white leading-none">
                      {revealedCard.position}
                    </div>
                    <div className="text-xs text-slate-400 mt-0.5">{revealedCard.nation}</div>
                  </div>
                </div>

                <div className="my-4 py-3 border-y border-slate-800">
                  <div className="font-display text-2xl font-extrabold text-white tracking-wide">
                    {revealedCard.name}
                  </div>
                  <div className="text-xs text-slate-400 mt-0.5">
                    Squad #{revealedCard.number} · {revealedCard.rarity.toUpperCase()}
                  </div>
                </div>

                <div className="grid grid-cols-5 gap-1 text-center">
                  {[
                    ['PAC', revealedCard.pace],
                    ['SHO', revealedCard.shooting],
                    ['PAS', revealedCard.passing],
                    ['DRI', revealedCard.dribbling],
                    ['DEF', revealedCard.defending],
                  ].map(([lbl, val]) => (
                    <div key={String(lbl)}>
                      <div className="text-[10px] text-slate-400">{lbl}</div>
                      <div className="font-display text-base font-bold text-white tabular-nums">{val}</div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-center gap-3">
                {!isDuplicate && (
                  <button
                    type="button"
                    onClick={() => {
                      onAddPlayer(revealedCard);
                      setRevealedCard(null);
                    }}
                    className="flex items-center gap-2 px-5 py-2.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-sm cursor-pointer"
                  >
                    <Check className="w-4 h-4" />
                    <span>Add to Club Reserves</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => {
                    onAddCoins(quickSellValue);
                    setRevealedCard(null);
                  }}
                  className="flex items-center gap-2 px-5 py-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-amber-300 font-bold text-sm cursor-pointer"
                >
                  <Coins className="w-4 h-4" />
                  <span>
                    {isDuplicate ? 'Duplicate — ' : ''}Quick Sell (+{quickSellValue} Coins)
                  </span>
                </button>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {PACK_TIERS.map((pack) => {
                const canAfford = coins >= pack.cost;
                return (
                  <div
                    key={pack.id}
                    className={`p-5 rounded-xl border ${pack.accent} flex flex-col justify-between space-y-5`}
                  >
                    <div className="space-y-2">
                      <div className="w-11 h-11 rounded-lg bg-slate-900 border border-slate-700 flex items-center justify-center">
                        <PackageOpen className="w-5 h-5 text-amber-400" />
                      </div>
                      <h3 className="font-display text-2xl font-extrabold text-white">
                        {pack.title}
                      </h3>
                      <p className="text-xs text-slate-400">{pack.odds}</p>
                    </div>

                    <button
                      type="button"
                      disabled={!canAfford}
                      onClick={() => openPack(pack.cost, pack.minOvr)}
                      className={`w-full py-2.5 px-4 rounded-lg text-sm font-bold transition-colors ${
                        canAfford
                          ? `${pack.btnClass} cursor-pointer`
                          : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                      }`}
                    >
                      Open Pack · {pack.cost.toLocaleString()} Coins
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
