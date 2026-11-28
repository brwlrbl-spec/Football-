import React, { useRef, useState } from 'react';
import { Camera, Pause, Volume2, VolumeX } from 'lucide-react';
import type { HudSnapshot, VirtualInputState } from '../game/types';

interface MatchHudProps {
  hud: HudSnapshot;
  muted: boolean;
  onToggleMute: () => void;
  onToggleCamera: () => void;
  onPause: () => void;
  onVirtualInput: (patch: Partial<VirtualInputState>) => void;
}

export const MatchHud: React.FC<MatchHudProps> = ({
  hud,
  muted,
  onToggleMute,
  onToggleCamera,
  onPause,
  onVirtualInput,
}) => {
  const stickRef = useRef<HTMLDivElement>(null);
  const [knobOffset, setKnobOffset] = useState({ x: 0, y: 0 });
  const activePointerId = useRef<number | null>(null);

  const updateStick = (clientX: number, clientY: number) => {
    const el = stickRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const maxR = rect.width * 0.38;
    let dx = clientX - cx;
    let dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > maxR) {
      dx = (dx / dist) * maxR;
      dy = (dy / dist) * maxR;
    }
    setKnobOffset({ x: dx, y: dy });
    onVirtualInput({
      moveX: dx / maxR,
      moveY: dy / maxR,
    });
  };

  const resetStick = () => {
    activePointerId.current = null;
    setKnobOffset({ x: 0, y: 0 });
    onVirtualInput({ moveX: 0, moveY: 0 });
  };

  return (
    <div className="fixed inset-0 z-20 pointer-events-none flex flex-col justify-between p-3 sm:p-5">
      {/* Top Perimeter Row: Broadcast Scorebug & Compact Utility Icons */}
      <div className="flex items-start justify-between gap-3">
        {/* Top-Left Broadcast Scorebug */}
        <div className="flex items-center bg-slate-950/90 border border-slate-700/80 rounded-lg overflow-hidden shadow-lg">
          {/* Home Team */}
          <div className="flex items-center gap-2 px-3 py-1.5 bg-blue-950/90 border-r border-slate-700/70">
            <span className="w-1.5 h-5 rounded-xs bg-amber-400" />
            <span className="font-display text-base sm:text-lg font-extrabold tracking-wider text-white">
              {hud.homeShort}
            </span>
          </div>

          {/* Score */}
          <div className="px-3.5 py-1.5 bg-slate-900 font-display text-xl sm:text-2xl font-extrabold text-white tabular-nums tracking-wider">
            {hud.homeScore} <span className="text-slate-500">-</span> {hud.awayScore}
          </div>

          {/* Away Team */}
          <div className="flex items-center gap-2 px-3 py-1.5 bg-rose-950/90 border-l border-slate-700/70">
            <span className="font-display text-base sm:text-lg font-extrabold tracking-wider text-white">
              {hud.awayShort}
            </span>
            <span className="w-1.5 h-5 rounded-xs bg-rose-400" />
          </div>

          {/* Match Clock */}
          <div className="px-3 py-1.5 bg-emerald-600 text-slate-950 font-mono-num text-xs sm:text-sm font-bold flex items-center gap-2">
            {hud.mode === 'h2h' ? (
              <>
                <span>{String(hud.clockMinutes).padStart(2, '0')}&apos;</span>
                <span className="text-[11px] font-sans font-extrabold uppercase opacity-80">
                  {hud.half === 1 ? '1H' : '2H'}
                </span>
              </>
            ) : (
              <>
                <span>0:{String(hud.vsTimeLeft).padStart(2, '0')}</span>
                <span className="text-[11px] font-sans font-extrabold uppercase opacity-80">
                  VSA
                </span>
              </>
            )}
          </div>
        </div>

        {/* VS Attack Chance Callout */}
        {hud.mode === 'vs_attack' && hud.chanceLabel && hud.phase === 'playing' && (
          <div className="hidden md:flex items-center px-3.5 py-1.5 rounded-lg bg-amber-400 text-slate-950 font-display text-sm font-extrabold uppercase tracking-wider shadow-md">
            {hud.chanceLabel}
          </div>
        )}

        {/* Top-Right Utility Controls */}
        <div className="pointer-events-auto flex items-center gap-2">
          <button
            type="button"
            onClick={onToggleCamera}
            title="Switch Camera Angle"
            className="flex items-center gap-1.5 px-2.5 py-2 rounded-lg bg-slate-950/85 border border-slate-700/80 text-slate-200 hover:bg-slate-800 text-xs font-semibold cursor-pointer"
          >
            <Camera className="w-4 h-4 text-sky-400" />
            <span className="hidden sm:inline whitespace-nowrap">
              {hud.cameraPreset === 'broadcast' ? 'Tele Cam' : 'Pro Cam'}
            </span>
          </button>

          <button
            type="button"
            onClick={onToggleMute}
            aria-label={muted ? 'Unmute audio' : 'Mute audio'}
            className="p-2 rounded-lg bg-slate-950/85 border border-slate-700/80 text-slate-200 hover:bg-slate-800 cursor-pointer"
          >
            {muted ? <VolumeX className="w-4 h-4 text-rose-400" /> : <Volume2 className="w-4 h-4 text-emerald-400" />}
          </button>

          <button
            type="button"
            onClick={onPause}
            aria-label="Pause match"
            className="flex items-center gap-1.5 px-2.5 py-2 rounded-lg bg-slate-950/85 border border-slate-700/80 text-slate-200 hover:bg-slate-800 text-xs font-semibold cursor-pointer"
          >
            <Pause className="w-4 h-4" />
            <span className="hidden sm:inline">Pause</span>
          </button>
        </div>
      </div>

      {/* Goal Broadcast Celebration Banner */}
      {hud.phase === 'goal' && (
        <div className="mx-auto my-auto flex flex-col items-center">
          <div
            className={`px-8 py-4 rounded-xl border-2 shadow-2xl text-center transform transition-transform duration-200 ${
              hud.lastGoalTeam === 'home'
                ? 'bg-slate-950/95 border-amber-400 text-white'
                : 'bg-slate-950/95 border-rose-500 text-white'
            }`}
          >
            <div className="font-display text-5xl sm:text-6xl font-extrabold italic tracking-wider text-amber-400 leading-none">
              GOAL!
            </div>
            <div className="mt-1.5 text-sm sm:text-base font-semibold text-slate-200 tracking-wide">
              {hud.lastGoalScorer} · {hud.lastGoalMinute}&apos;
            </div>
          </div>
        </div>
      )}

      {/* Bottom Perimeter: Virtual Joystick, Active Player Plate, FC Mobile Action Cluster */}
      <div className="flex items-end justify-between gap-4">
        {/* Bottom-Left Virtual Analog Stick */}
        <div
          ref={stickRef}
          onPointerDown={(e) => {
            e.currentTarget.setPointerCapture(e.pointerId);
            activePointerId.current = e.pointerId;
            updateStick(e.clientX, e.clientY);
          }}
          onPointerMove={(e) => {
            if (activePointerId.current === e.pointerId) {
              updateStick(e.clientX, e.clientY);
            }
          }}
          onPointerUp={resetStick}
          onPointerCancel={resetStick}
          className="pointer-events-auto relative w-24 h-24 sm:w-28 sm:h-28 rounded-full bg-slate-950/55 border-2 border-white/20 flex items-center justify-center touch-none cursor-grab active:cursor-grabbing"
        >
          <div className="w-10 h-10 rounded-full border border-white/15 pointer-events-none" />
          <div
            style={{
              transform: `translate3d(${knobOffset.x}px, ${knobOffset.y}px, 0)`,
            }}
            className="absolute w-11 h-11 rounded-full bg-white/85 border-2 border-amber-400 shadow-md pointer-events-none"
          />
        </div>

        {/* Bottom-Center Active Player Nameplate & Shot Power Bar */}
        <div className="flex flex-col items-center gap-1.5 mb-1">
          {hud.shotCharge > 0.04 && (
            <div className="w-40 sm:w-48 h-2.5 bg-slate-950/90 border border-slate-700 rounded-sm overflow-hidden">
              <div
                style={{ width: `${Math.round(hud.shotCharge * 100)}%` }}
                className={`h-full transition-none ${
                  hud.shotCharge >= 0.65 && hud.shotCharge <= 0.9
                    ? 'bg-emerald-400'
                    : hud.shotCharge > 0.9
                      ? 'bg-rose-500'
                      : 'bg-amber-400'
                }`}
              />
            </div>
          )}

          <div className="px-3.5 py-1.5 rounded-lg bg-slate-950/88 border border-slate-700/80 flex items-center gap-3 text-xs">
            <span className="font-display text-sm font-extrabold text-amber-400 tabular-nums">
              {hud.activePlayerOvr} {hud.activePlayerPos}
            </span>
            <span className="font-semibold text-white whitespace-nowrap">
              {hud.activePlayerName}
            </span>
            <div className="w-16 h-1.5 bg-slate-800 rounded-xs overflow-hidden">
              <div
                style={{ width: `${Math.round(hud.activePlayerStamina * 100)}%` }}
                className={`h-full ${
                  hud.activePlayerStamina > 0.35 ? 'bg-emerald-400' : 'bg-rose-400'
                }`}
              />
            </div>
          </div>
        </div>

        {/* Bottom-Right FC Mobile Action Buttons */}
        <div className="pointer-events-auto grid grid-cols-3 gap-2 items-end">
          {/* Top-left of cluster: Through / Contain */}
          <button
            type="button"
            onPointerDown={() => onVirtualInput({ throughPressed: true })}
            className="w-14 h-14 sm:w-16 sm:h-16 rounded-full bg-slate-950/75 hover:bg-slate-800/90 active:scale-95 border-2 border-sky-400/70 text-sky-200 flex flex-col items-center justify-center transition-transform cursor-pointer"
          >
            <span className="font-display text-xs sm:text-sm font-extrabold uppercase leading-none">
              {hud.hasBall ? 'Through' : 'Contain'}
            </span>
            <span className="text-[10px] text-slate-400 mt-0.5">K</span>
          </button>

          {/* Top-middle: Sprint */}
          <button
            type="button"
            onPointerDown={() => onVirtualInput({ sprint: true })}
            onPointerUp={() => onVirtualInput({ sprint: false })}
            onPointerLeave={() => onVirtualInput({ sprint: false })}
            onPointerCancel={() => onVirtualInput({ sprint: false })}
            className="w-14 h-14 sm:w-16 sm:h-16 rounded-full bg-slate-950/75 hover:bg-slate-800/90 active:scale-95 border-2 border-amber-400/70 text-amber-200 flex flex-col items-center justify-center transition-transform cursor-pointer"
          >
            <span className="font-display text-xs sm:text-sm font-extrabold uppercase leading-none">
              Sprint
            </span>
            <span className="text-[10px] text-slate-400 mt-0.5">Shift</span>
          </button>

          {/* Top-right: Skill / Tackle */}
          <button
            type="button"
            onPointerDown={() => onVirtualInput({ skillPressed: true })}
            className="w-14 h-14 sm:w-16 sm:h-16 rounded-full bg-slate-950/75 hover:bg-slate-800/90 active:scale-95 border-2 border-violet-400/70 text-violet-200 flex flex-col items-center justify-center transition-transform cursor-pointer"
          >
            <span className="font-display text-xs sm:text-sm font-extrabold uppercase leading-none">
              {hud.hasBall ? 'Skill' : 'Tackle'}
            </span>
            <span className="text-[10px] text-slate-400 mt-0.5">E</span>
          </button>

          {/* Bottom-left: Pass / Switch */}
          <button
            type="button"
            onPointerDown={() => onVirtualInput({ passPressed: true })}
            className="col-span-1 w-14 h-14 sm:w-16 sm:h-16 rounded-full bg-emerald-600/85 hover:bg-emerald-500 active:scale-95 border-2 border-emerald-300 text-white flex flex-col items-center justify-center transition-transform cursor-pointer"
          >
            <span className="font-display text-sm sm:text-base font-extrabold uppercase leading-none">
              {hud.hasBall ? 'Pass' : 'Switch'}
            </span>
            <span className="text-[10px] text-emerald-100 mt-0.5">J</span>
          </button>

          {/* Bottom-right spanning 2 cols: Big Shoot / Lunge button */}
          <button
            type="button"
            onPointerDown={() => onVirtualInput({ shootHeld: true })}
            onPointerUp={() => onVirtualInput({ shootHeld: false })}
            onPointerLeave={() => onVirtualInput({ shootHeld: false })}
            onPointerCancel={() => onVirtualInput({ shootHeld: false })}
            className="col-span-2 h-16 sm:h-[70px] rounded-full bg-rose-600/90 hover:bg-rose-500 active:scale-95 border-2 border-rose-300 text-white flex flex-col items-center justify-center shadow-lg transition-transform cursor-pointer"
          >
            <span className="font-display text-lg sm:text-xl font-extrabold uppercase leading-none tracking-wide">
              {hud.hasBall ? 'Shoot' : 'Tackle'}
            </span>
            <span className="text-[10px] text-rose-100 mt-0.5">Hold Space / L</span>
          </button>
        </div>
      </div>
    </div>
  );
};
