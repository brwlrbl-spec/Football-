/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { MatchHud } from './components/MatchHud';
import { MatchModal } from './components/MatchModal';
import { PackModal } from './components/PackModal';
import { OfflineIndicator } from './components/PWAInstallButton';
import { SettingsModal } from './components/SettingsModal';
import { SquadModal } from './components/SquadModal';
import { TitleOverlay } from './components/TitleOverlay';
import { soundEngine } from './game/audio';
import { FootballEngine } from './game/engine';
import { INITIAL_ROSTER, OPPONENT_CLUBS } from './game/squadData';
import type {
  DifficultyLevel,
  FormationId,
  HudSnapshot,
  MatchMode,
  OpponentClub,
  PlayerCard,
  VirtualInputState,
} from './game/types';

const STORAGE_KEY = 'striker_xi_fc_club_v1';

interface ClubSave {
  squad: PlayerCard[];
  reserves: PlayerCard[];
  coins: number;
  wins: number;
  formation: FormationId;
  difficulty: DifficultyLevel;
  autoSwitch: boolean;
}

function loadClubSave(): ClubSave {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<ClubSave>;
      if (Array.isArray(parsed.squad) && parsed.squad.length === 6) {
        const diff =
          parsed.difficulty === 'normal' ||
          parsed.difficulty === 'hard' ||
          parsed.difficulty === 'super_hard'
            ? parsed.difficulty
            : 'normal';
        return {
          squad: parsed.squad,
          reserves: Array.isArray(parsed.reserves) ? parsed.reserves : [],
          coins: typeof parsed.coins === 'number' ? parsed.coins : 1200,
          wins: typeof parsed.wins === 'number' ? parsed.wins : 0,
          formation: parsed.formation || '2-2-1',
          difficulty: diff,
          autoSwitch: typeof parsed.autoSwitch === 'boolean' ? parsed.autoSwitch : true,
        };
      }
    }
  } catch {
    // fallback to starter club
  }
  return {
    squad: INITIAL_ROSTER,
    reserves: [],
    coins: 1200,
    wins: 0,
    formation: '2-2-1',
    difficulty: 'normal',
    autoSwitch: true,
  };
}

const INITIAL_HUD: HudSnapshot = {
  phase: 'title',
  mode: 'h2h',
  half: 1,
  clockMinutes: 0,
  vsTimeLeft: 60,
  homeScore: 0,
  awayScore: 0,
  homeShort: 'STR',
  awayShort: 'BYN',
  activePlayerName: 'Vance',
  activePlayerOvr: 88,
  activePlayerPos: 'FWD',
  activePlayerStamina: 1,
  hasBall: false,
  shotCharge: 0,
  skillCooldown: 0,
  lastGoalScorer: null,
  lastGoalTeam: null,
  lastGoalMinute: 0,
  chanceLabel: null,
  stats: {
    homeScore: 0,
    awayScore: 0,
    homeShots: 0,
    awayShots: 0,
    homeShotsOnTarget: 0,
    awayShotsOnTarget: 0,
    homePossessionTicks: 1,
    awayPossessionTicks: 1,
    homeTackles: 0,
    awayTackles: 0,
  },
  cameraPreset: 'broadcast',
  difficulty: 'normal',
  autoSwitch: true,
};

export default function App() {
  const canvasMountRef = useRef<HTMLDivElement>(null);
  const engineRef = useRef<FootballEngine | null>(null);

  const initialSave = useMemo(() => loadClubSave(), []);
  const [squad, setSquad] = useState<PlayerCard[]>(initialSave.squad);
  const [reserves, setReserves] = useState<PlayerCard[]>(initialSave.reserves);
  const [coins, setCoins] = useState<number>(initialSave.coins);
  const [wins, setWins] = useState<number>(initialSave.wins);
  const [formation, setFormation] = useState<FormationId>(initialSave.formation);
  const [difficulty, setDifficulty] = useState<DifficultyLevel>(initialSave.difficulty);
  const [autoSwitch, setAutoSwitch] = useState<boolean>(initialSave.autoSwitch);

  const [mode, setMode] = useState<MatchMode>('h2h');
  const [opponent, setOpponent] = useState<OpponentClub>(OPPONENT_CLUBS[1]);
  const [muted, setMuted] = useState(false);
  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [coinsAwarded, setCoinsAwarded] = useState(0);

  const [squadModalOpen, setSquadModalOpen] = useState(false);
  const [packModalOpen, setPackModalOpen] = useState(false);
  const [settingsModalOpen, setSettingsModalOpen] = useState(false);
  const [webglError, setWebglError] = useState(false);

  // Persist club progress & settings
  useEffect(() => {
    try {
      const data: ClubSave = {
        squad,
        reserves,
        coins,
        wins,
        formation,
        difficulty,
        autoSwitch,
      };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    } catch {
      // ignore storage quota errors
    }
  }, [squad, reserves, coins, wins, formation, difficulty, autoSwitch]);

  const handleMatchEnd = useCallback((finalSnap: HudSnapshot) => {
    const won = finalSnap.homeScore > finalSnap.awayScore;
    const drew = finalSnap.homeScore === finalSnap.awayScore;
    const baseReward = won ? 450 : drew ? 240 : 140;
    const goalBonus = Math.max(0, finalSnap.homeScore) * 50;
    const reward = baseReward + goalBonus;
    setCoinsAwarded(reward);
    setCoins((prev) => prev + reward);
    if (won) {
      setWins((prev) => prev + 1);
    }
  }, []);

  // Mount Three.js engine once in isolated container
  useEffect(() => {
    const mount = canvasMountRef.current;
    if (!mount) return;

    let engine: FootballEngine | null = null;
    try {
      engine = new FootballEngine(
        mount,
        (snapshot) => setHud(snapshot),
        (finalSnap) => handleMatchEnd(finalSnap)
      );
      engineRef.current = engine;
    } catch {
      setWebglError(true);
    }

    const canvas = mount.querySelector('canvas');
    const onContextLost = (e: Event) => {
      e.preventDefault();
      setWebglError(true);
    };
    const onContextRestored = () => {
      setWebglError(false);
    };
    canvas?.addEventListener('webglcontextlost', onContextLost);
    canvas?.addEventListener('webglcontextrestored', onContextRestored);

    return () => {
      canvas?.removeEventListener('webglcontextlost', onContextLost);
      canvas?.removeEventListener('webglcontextrestored', onContextRestored);
      engine?.dispose();
      engineRef.current = null;
    };
  }, [handleMatchEnd]);

  const startMatch = useCallback(() => {
    if (!engineRef.current) return;
    setCoinsAwarded(0);
    setSquadModalOpen(false);
    setPackModalOpen(false);
    setSettingsModalOpen(false);
    engineRef.current.startMatch({
      mode,
      formation,
      squad,
      opponent,
      difficulty,
      autoSwitch,
    });
  }, [mode, formation, squad, opponent, difficulty, autoSwitch]);

  // Enter / Space shortcut on Title Screen
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (hud.phase !== 'title' || squadModalOpen || packModalOpen || settingsModalOpen) return;
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'SELECT' || tag === 'INPUT' || tag === 'BUTTON') return;
      if (e.code === 'Enter' || e.code === 'Space') {
        e.preventDefault();
        startMatch();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [hud.phase, squadModalOpen, packModalOpen, settingsModalOpen, startMatch]);

  const handleToggleMute = useCallback(() => {
    setMuted((prev) => {
      const next = !prev;
      soundEngine.setMuted(next);
      return next;
    });
  }, []);

  const handleDifficultyChange = useCallback((level: DifficultyLevel) => {
    setDifficulty(level);
    engineRef.current?.setDifficulty(level);
  }, []);

  const handleAutoSwitchChange = useCallback((enabled: boolean) => {
    setAutoSwitch(enabled);
    engineRef.current?.setAutoSwitch(enabled);
  }, []);

  const handleVirtualInput = useCallback((patch: Partial<VirtualInputState>) => {
    engineRef.current?.setVirtualInput(patch);
  }, []);

  const handleSwapPlayer = useCallback(
    (starterIdx: number, reserveId: string) => {
      const incoming = reserves.find((r) => r.id === reserveId);
      const outgoing = squad[starterIdx];
      if (!incoming || !outgoing) return;

      setSquad((prev) => prev.map((p, idx) => (idx === starterIdx ? incoming : p)));
      setReserves((prev) => [...prev.filter((r) => r.id !== reserveId), outgoing]);
    },
    [reserves, squad]
  );

  const handleTrainPlayer = useCallback(
    (playerId: string) => {
      const target = squad.find((p) => p.id === playerId);
      if (!target || target.ovr >= 99) return;
      const cost = 200 + target.level * 120;
      if (coins < cost) return;

      setCoins((prev) => prev - cost);
      setSquad((prev) =>
        prev.map((p) =>
          p.id === playerId
            ? {
                ...p,
                ovr: Math.min(99, p.ovr + 1),
                level: p.level + 1,
                pace: Math.min(99, p.pace + 1),
                shooting: Math.min(99, p.shooting + 1),
                passing: Math.min(99, p.passing + 1),
                dribbling: Math.min(99, p.dribbling + 1),
                defending: Math.min(99, p.defending + 1),
              }
            : p
        )
      );
    },
    [coins, squad]
  );

  const ownedIds = useMemo(
    () => new Set([...squad.map((p) => p.id), ...reserves.map((p) => p.id)]),
    [squad, reserves]
  );

  return (
    <main className="relative w-screen h-screen overflow-hidden bg-slate-950">
      {/* Isolated 3D WebGL Stadium Canvas Mount */}
      <div ref={canvasMountRef} className="absolute inset-0 w-full h-full" />

      {webglError && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/95 p-6 text-center">
          <div className="max-w-md space-y-3">
            <h2 className="font-display text-3xl font-bold text-white">3D Stadium Unavailable</h2>
            <p className="text-sm text-slate-300">
              WebGL context could not be initialized. Please enable hardware acceleration or reload the page.
            </p>
          </div>
        </div>
      )}

      {/* Title Screen Shell */}
      {hud.phase === 'title' && (
        <TitleOverlay
          mode={mode}
          onModeChange={setMode}
          difficulty={difficulty}
          onDifficultyChange={handleDifficultyChange}
          formation={formation}
          onFormationChange={setFormation}
          opponent={opponent}
          onOpponentChange={setOpponent}
          squad={squad}
          coins={coins}
          wins={wins}
          muted={muted}
          onToggleMute={handleToggleMute}
          onStartMatch={startMatch}
          onOpenSquad={() => setSquadModalOpen(true)}
          onOpenPacks={() => setPackModalOpen(true)}
          onOpenSettings={() => setSettingsModalOpen(true)}
        />
      )}

      {/* Active Gameplay HUD */}
      {(hud.phase === 'playing' || hud.phase === 'goal') && (
        <MatchHud
          hud={hud}
          muted={muted}
          onToggleMute={handleToggleMute}
          onToggleCamera={() => engineRef.current?.toggleCameraPreset()}
          onPause={() => engineRef.current?.setPhase('paused')}
          onVirtualInput={handleVirtualInput}
        />
      )}

      {/* Pause & Fulltime Modals */}
      {(hud.phase === 'paused' || hud.phase === 'fulltime') && (
        <MatchModal
          hud={hud}
          coinsAwarded={coinsAwarded}
          onResume={() => engineRef.current?.setPhase('playing')}
          onRestart={startMatch}
          onToggleCamera={() => engineRef.current?.toggleCameraPreset()}
          onOpenSettings={() => setSettingsModalOpen(true)}
          onQuitToTitle={() => engineRef.current?.setPhase('title')}
        />
      )}

      {/* Squad & Tactics Modal */}
      {squadModalOpen && (
        <SquadModal
          squad={squad}
          reserves={reserves}
          formation={formation}
          coins={coins}
          onFormationChange={setFormation}
          onSwapPlayer={handleSwapPlayer}
          onTrainPlayer={handleTrainPlayer}
          onClose={() => setSquadModalOpen(false)}
        />
      )}

      {/* Store Packs Modal */}
      {packModalOpen && (
        <PackModal
          coins={coins}
          ownedIds={ownedIds}
          onSpendCoins={(amt) => setCoins((prev) => Math.max(0, prev - amt))}
          onAddCoins={(amt) => setCoins((prev) => prev + amt)}
          onAddPlayer={(card) => setReserves((prev) => [...prev, card])}
          onClose={() => setPackModalOpen(false)}
        />
      )}

      {/* Settings Modal */}
      {settingsModalOpen && (
        <SettingsModal
          difficulty={difficulty}
          onDifficultyChange={handleDifficultyChange}
          autoSwitch={autoSwitch}
          onAutoSwitchChange={handleAutoSwitchChange}
          muted={muted}
          onToggleMute={handleToggleMute}
          cameraPreset={hud.cameraPreset}
          onToggleCamera={() => engineRef.current?.toggleCameraPreset()}
          onClose={() => setSettingsModalOpen(false)}
        />
      )}

      <OfflineIndicator />
    </main>
  );
}
