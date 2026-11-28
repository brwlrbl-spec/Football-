import React from 'react';
import { X, SlidersHorizontal, Volume2, VolumeX, Camera, ShieldAlert, UserCheck } from 'lucide-react';
import type { CameraPreset, DifficultyLevel } from '../game/types';

interface SettingsModalProps {
  difficulty: DifficultyLevel;
  onDifficultyChange: (level: DifficultyLevel) => void;
  autoSwitch: boolean;
  onAutoSwitchChange: (enabled: boolean) => void;
  muted: boolean;
  onToggleMute: () => void;
  cameraPreset: CameraPreset;
  onToggleCamera?: () => void;
  onClose: () => void;
}

const DIFFICULTY_OPTIONS: {
  id: DifficultyLevel;
  label: string;
  desc: string;
  activeClass: string;
}[] = [
  {
    id: 'normal',
    label: 'Normal · 1×',
    desc: 'Balanced pace & standard AI defending (1.0× Coins).',
    activeClass: 'bg-emerald-500 text-slate-950 border-emerald-400',
  },
  {
    id: 'hard',
    label: 'Hard · 1.5×',
    desc: 'Faster pressing, sharper shots & quicker keepers (+50% Coins).',
    activeClass: 'bg-amber-400 text-slate-950 border-amber-300',
  },
  {
    id: 'super_hard',
    label: 'Super Hard · 2.25×',
    desc: 'Relentless double-press, elite GK saves & lethal counters (+125% Coins).',
    activeClass: 'bg-rose-500 text-white border-rose-400',
  },
];

export const SettingsModal: React.FC<SettingsModalProps> = ({
  difficulty,
  onDifficultyChange,
  autoSwitch,
  onAutoSwitchChange,
  muted,
  onToggleMute,
  cameraPreset,
  onToggleCamera,
  onClose,
}) => {
  const activeDiff = DIFFICULTY_OPTIONS.find((d) => d.id === difficulty) ?? DIFFICULTY_OPTIONS[0];

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center p-4 bg-slate-950/90">
      <div className="w-full max-w-md bg-slate-900 border border-slate-700 rounded-xl overflow-hidden shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-800">
          <div className="flex items-center gap-2.5">
            <SlidersHorizontal className="w-5 h-5 text-emerald-400" />
            <h2 className="font-display text-2xl font-extrabold uppercase tracking-wide text-white">
              Match Settings
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close settings"
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 space-y-5">
          {/* AI Difficulty */}
          <div className="space-y-2">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-300">
              <ShieldAlert className="w-4 h-4 text-amber-400" />
              <span>AI Difficulty</span>
            </div>
            <div className="grid grid-cols-3 gap-2">
              {DIFFICULTY_OPTIONS.map((opt) => {
                const selected = difficulty === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => onDifficultyChange(opt.id)}
                    className={`py-2.5 px-2 rounded-lg border text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                      selected
                        ? opt.activeClass
                        : 'bg-slate-950/80 border-slate-700 text-slate-300 hover:bg-slate-800 hover:text-white'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
            <p className="text-xs text-slate-400 leading-relaxed">{activeDiff.desc}</p>
          </div>

          {/* Auto-Switch Closest Player */}
          <div className="flex items-center justify-between gap-4 p-3.5 rounded-lg bg-slate-950/75 border border-slate-800">
            <div className="space-y-0.5">
              <div className="flex items-center gap-2 text-sm font-semibold text-white">
                <UserCheck className="w-4 h-4 text-sky-400" />
                <span>Auto-Switch Closest Player</span>
              </div>
              <p className="text-xs text-slate-400 leading-snug">
                Automatically control the defender closest to the ball when defending or chasing loose balls.
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={autoSwitch}
              onClick={() => onAutoSwitchChange(!autoSwitch)}
              className={`shrink-0 w-14 py-1.5 rounded-lg font-bold text-xs transition-colors cursor-pointer ${
                autoSwitch
                  ? 'bg-emerald-500 text-slate-950'
                  : 'bg-slate-800 text-slate-300 border border-slate-700'
              }`}
            >
              {autoSwitch ? 'ON' : 'OFF'}
            </button>
          </div>

          {/* Audio & Camera */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={onToggleMute}
              className="flex items-center justify-center gap-2 py-2.5 px-3 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-100 text-xs font-semibold transition-colors cursor-pointer"
            >
              {muted ? (
                <VolumeX className="w-4 h-4 text-rose-400" />
              ) : (
                <Volume2 className="w-4 h-4 text-emerald-400" />
              )}
              <span>{muted ? 'Audio: Muted' : 'Audio: On'}</span>
            </button>

            {onToggleCamera && (
              <button
                type="button"
                onClick={onToggleCamera}
                className="flex items-center justify-center gap-2 py-2.5 px-3 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-100 text-xs font-semibold transition-colors cursor-pointer"
              >
                <Camera className="w-4 h-4 text-sky-400" />
                <span>{cameraPreset === 'broadcast' ? 'Cam: Tele' : 'Cam: Dynamic'}</span>
              </button>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="px-5 py-4 border-t border-slate-800 bg-slate-950/60">
          <button
            type="button"
            onClick={onClose}
            className="w-full py-2.5 px-4 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-sm transition-colors cursor-pointer"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};
