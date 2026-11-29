import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { soundEngine } from './audio';
import {
  type GoalRig,
  type PlayerRig,
  type StadiumRig,
  createPlayerRig,
  createStadium,
} from './models';
import { FORMATIONS, OPPONENT_CLUBS } from './squadData';
import {
  GOAL_HEIGHT,
  GOAL_WIDTH,
  PITCH_LENGTH,
  PITCH_WIDTH,
  createBallTexture,
} from './textures';
import type {
  CameraPreset,
  DifficultyLevel,
  FormationId,
  GamePhase,
  HudSnapshot,
  MatchMode,
  MatchStats,
  OpponentClub,
  PlayerCard,
  Position,
  VirtualInputState,
} from './types';

const BALL_RADIUS = 0.23;
const GRAVITY = -23;
const HALF_LEN = PITCH_LENGTH / 2; // 34
const HALF_WID = PITCH_WIDTH / 2;  // 22
const MAX_PARTICLES = 140;

interface SimPlayer {
  id: string;
  team: 'home' | 'away';
  role: Position;
  name: string;
  ovr: number;
  pace: number;
  shooting: number;
  passing: number;
  dribbling: number;
  defending: number;
  homePos: THREE.Vector3;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  facing: number; // radians
  stamina: number; // 0..1
  stridePhase: number;
  tackleTimer: number;
  tackleCooldown: number;
  stunTimer: number;
  skillTimer: number;
  skillCooldown: number;
  diveTimer: number;
  diveDirZ: number;
  rig: PlayerRig;
}

interface Particle {
  active: boolean;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  rot: THREE.Vector3;
  life: number;
  maxLife: number;
  scale: number;
  color: THREE.Color;
}

// Pre-allocated scratch math helpers (Zero GC in render loop)
const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _v3 = new THREE.Vector3();
const _camGoalPos = new THREE.Vector3();
const _camGoalLook = new THREE.Vector3();
const _dummy = new THREE.Object3D();

const DIFFICULTY_TUNING: Record<
  DifficultyLevel,
  {
    aiSpeedScale: number;
    aiTackleRate: number;
    aiShotPowerScale: number;
    aiPassRate: number;
    gkScale: number;
    vsRivalProbBonus: number;
    vsRivalIntervalMin: number;
    vsRivalIntervalSpread: number;
    doublePress: boolean;
    aimSharpness: number;
  }
> = {
  normal: {
    aiSpeedScale: 1.0,
    aiTackleRate: 1.0,
    aiShotPowerScale: 1.0,
    aiPassRate: 1.0,
    gkScale: 1.0,
    vsRivalProbBonus: 0,
    vsRivalIntervalMin: 6.2,
    vsRivalIntervalSpread: 4.2,
    doublePress: false,
    aimSharpness: 0.55,
  },
  hard: {
    aiSpeedScale: 1.15,
    aiTackleRate: 1.55,
    aiShotPowerScale: 1.14,
    aiPassRate: 1.45,
    gkScale: 1.24,
    vsRivalProbBonus: 0.14,
    vsRivalIntervalMin: 4.8,
    vsRivalIntervalSpread: 3.0,
    doublePress: false,
    aimSharpness: 0.78,
  },
  super_hard: {
    aiSpeedScale: 1.28,
    aiTackleRate: 2.25,
    aiShotPowerScale: 1.26,
    aiPassRate: 2.0,
    gkScale: 1.46,
    vsRivalProbBonus: 0.26,
    vsRivalIntervalMin: 3.5,
    vsRivalIntervalSpread: 2.2,
    doublePress: true,
    aimSharpness: 0.94,
  },
};

export interface EngineStartConfig {
  mode: MatchMode;
  formation: FormationId;
  squad: PlayerCard[];
  opponent: OpponentClub;
  difficulty?: DifficultyLevel;
  autoSwitch?: boolean;
}

export class FootballEngine {
  private container: HTMLElement;
  private onHudUpdate: (snapshot: HudSnapshot) => void;
  private onMatchEnd: (snapshot: HudSnapshot) => void;

  private renderer!: THREE.WebGLRenderer;
  private scene!: THREE.Scene;
  private camera!: THREE.PerspectiveCamera;
  private stadium!: StadiumRig;
  private ballMesh!: THREE.Mesh;
  private ballShadow!: THREE.Mesh;
  private particleMesh!: THREE.InstancedMesh;
  private particles: Particle[] = [];

  private isSoftwareGl = false;
  private frameId = 0;
  private disposed = false;
  private lastTime = performance.now();
  private elapsed = 0;
  private hudEmitTimer = 0;

  // Match State
  private phase: GamePhase = 'title';
  private mode: MatchMode = 'h2h';
  private formation: FormationId = '2-2-1';
  private opponent: OpponentClub = OPPONENT_CLUBS[1];
  private squadCards: PlayerCard[] = [];
  private cameraPreset: CameraPreset = 'broadcast';
  private difficulty: DifficultyLevel = 'normal';
  private autoSwitch = true;
  private autoSwitchCooldown = 0;

  private half: 1 | 2 = 1;
  private matchClockSeconds = 0; // counts 0..90 real seconds (representing 90 match minutes)
  private vsTimeLeft = 60;
  private vsAiTimer = 0;
  private vsPossessionLostTimer = 0;
  private chanceLabel: string | null = null;
  private goalCelebrationTimer = 0;
  private hitstopTimer = 0;
  private shakeIntensity = 0;

  private stats: MatchStats = this.emptyStats();
  private lastGoalScorer: string | null = null;
  private lastGoalTeam: 'home' | 'away' | null = null;
  private lastGoalMinute = 0;

  // Entities
  private players: SimPlayer[] = [];
  private controlledIdx = 5; // striker by default
  private ballPos = new THREE.Vector3(0, BALL_RADIUS, 0);
  private ballVel = new THREE.Vector3(0, 0, 0);
  private ballSpinY = 0;
  private ballOwner: SimPlayer | null = null;
  private lastTouchPlayer: SimPlayer | null = null;
  private pickupLockTimer = 0;
  private postStealGraceTimer = 0;
  private kickoffGraceTimer = 0;

  // Input state
  private keys = new Set<string>();
  private virtualInput: VirtualInputState = {
    moveX: 0,
    moveY: 0,
    sprint: false,
    shootHeld: false,
    passPressed: false,
    throughPressed: false,
    skillPressed: false,
  };
  private passEdge = false;
  private throughEdge = false;
  private skillEdge = false;
  private prevShootHeld = false;
  private shotCharge = 0;
  private isChargingShot = false;
  private containPressing = false;

  // Camera smoothing
  private camPos = new THREE.Vector3(0, 22, 34);
  private camLook = new THREE.Vector3(0, 0.5, 0);

  constructor(
    container: HTMLElement,
    onHudUpdate: (snapshot: HudSnapshot) => void,
    onMatchEnd: (snapshot: HudSnapshot) => void
  ) {
    this.container = container;
    this.onHudUpdate = onHudUpdate;
    this.onMatchEnd = onMatchEnd;

    this.initScene();
    this.bindEvents();
    this.startLoop();
  }

  private emptyStats(): MatchStats {
    return {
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
    };
  }

  private detectSoftwareWebGL(): boolean {
    try {
      const probe = document.createElement('canvas');
      const gl = probe.getContext('webgl2');
      if (!gl) return true;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const gpu = String(gl.getParameter(param));
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    } catch {
      return true;
    }
  }

  private initScene() {
    this.isSoftwareGl = this.detectSoftwareWebGL();

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2)
    );
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.setSize(
      this.container.clientWidth || window.innerWidth,
      this.container.clientHeight || window.innerHeight
    );

    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x0a1324);
    this.scene.fog = new THREE.FogExp2(0x0a1324, 0.0068);

    const aspect =
      (this.container.clientWidth || window.innerWidth) /
      Math.max(1, this.container.clientHeight || window.innerHeight);
    this.camera = new THREE.PerspectiveCamera(46, aspect, 0.5, 280);
    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.camLook);

    // Procedural Studio Environment Reflection (RoomEnvironment)
    const pmremGenerator = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmremGenerator.fromScene(
      new RoomEnvironment(),
      0.04
    ).texture;
    pmremGenerator.dispose();

    // Stadium Floodlight Rig (Warm Key + Cool Sky Hemisphere + Rim)
    const hemi = new THREE.HemisphereLight(0x8ec5fc, 0x164a28, 0.85);
    this.scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xfff4e0, 2.2);
    keyLight.position.set(28, 46, 30);
    keyLight.castShadow = !this.isSoftwareGl;
    keyLight.shadow.mapSize.width = 2048;
    keyLight.shadow.mapSize.height = 2048;
    keyLight.shadow.camera.near = 10;
    keyLight.shadow.camera.far = 120;
    keyLight.shadow.camera.left = -42;
    keyLight.shadow.camera.right = 42;
    keyLight.shadow.camera.top = 34;
    keyLight.shadow.camera.bottom = -34;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    this.scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x7dd3fc, 0.9);
    rimLight.position.set(-34, 28, -32);
    this.scene.add(rimLight);

    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    this.stadium = createStadium(maxAniso);
    this.scene.add(this.stadium.group);

    // Football + ground contact shadow
    const ballTex = createBallTexture(maxAniso);
    const ballGeo = new THREE.SphereGeometry(BALL_RADIUS, 20, 16);
    const ballMat = new THREE.MeshStandardMaterial({
      map: ballTex,
      roughness: 0.36,
      metalness: 0.08,
    });
    this.ballMesh = new THREE.Mesh(ballGeo, ballMat);
    this.ballMesh.castShadow = !this.isSoftwareGl;
    this.scene.add(this.ballMesh);

    const bShadowGeo = new THREE.PlaneGeometry(0.75, 0.75);
    const bShadowMat = new THREE.MeshBasicMaterial({
      map: this.stadium.shadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.65,
    });
    this.ballShadow = new THREE.Mesh(bShadowGeo, bShadowMat);
    this.ballShadow.rotation.x = -Math.PI / 2;
    this.ballShadow.position.y = 0.02;
    this.scene.add(this.ballShadow);

    // Pooled InstancedMesh particles (turf sprays + goal confetti)
    const pGeo = new THREE.BoxGeometry(0.14, 0.14, 0.14);
    const pMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    this.particleMesh = new THREE.InstancedMesh(pGeo, pMat, MAX_PARTICLES);
    this.particleMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.particleMesh.frustumCulled = false;
    for (let i = 0; i < MAX_PARTICLES; i++) {
      this.particles.push({
        active: false,
        pos: new THREE.Vector3(),
        vel: new THREE.Vector3(),
        rot: new THREE.Vector3(),
        life: 0,
        maxLife: 1,
        scale: 1,
        color: new THREE.Color(0xffffff),
      });
      _dummy.position.set(0, -50, 0);
      _dummy.scale.set(0.001, 0.001, 0.001);
      _dummy.updateMatrix();
      this.particleMesh.setMatrixAt(i, _dummy.matrix);
      this.particleMesh.setColorAt(i, new THREE.Color(0xffffff));
    }
    this.scene.add(this.particleMesh);

    // Spawn preview title match actors so the stadium looks alive immediately
    this.buildPreviewTeams();

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }
  }

  private buildPreviewTeams() {
    const defaultFormation = FORMATIONS['2-2-1'].slots;
    const dummyCards: PlayerCard[] = defaultFormation.map((s, idx) => ({
      id: `prev-${idx}`,
      name: s.label,
      shortName: s.label,
      number: idx + 1,
      nation: 'FC',
      position: s.role,
      ovr: 85,
      rarity: 'elite',
      pace: 84,
      shooting: 84,
      passing: 84,
      dribbling: 84,
      defending: 84,
      skinColor: idx % 2 === 0 ? '#dca882' : '#8d5b3e',
      hairColor: '#1b1614',
      level: 1,
    }));
    this.spawnTeams(dummyCards, '2-2-1', OPPONENT_CLUBS[1]);
  }

  private clearPlayers() {
    for (const p of this.players) {
      this.scene.remove(p.rig.root);
      p.rig.disposables.forEach((d) => d.dispose());
    }
    this.players = [];
    this.ballOwner = null;
    this.lastTouchPlayer = null;
  }

  private spawnTeams(
    squad: PlayerCard[],
    formation: FormationId,
    opponent: OpponentClub
  ) {
    this.clearPlayers();
    const slots = FORMATIONS[formation].slots;
    const castShadow = !this.isSoftwareGl;

    // Home team (Midnight Navy & Electric Gold, GK in Neon Lime)
    slots.forEach((slot, idx) => {
      const card = squad[idx] || squad[0];
      const isGk = slot.role === 'GK';
      const rig = createPlayerRig({
        primaryColor: isGk ? '#10b981' : '#0f2966',
        secondaryColor: isGk ? '#fef08a' : '#f59e0b',
        shortsColor: isGk ? '#064e3b' : '#0b1736',
        skinColor: card.skinColor,
        hairColor: card.hairColor,
        number: card.number,
        shadowTex: this.stadium.shadowTex,
        castShadow,
      });
      const homePos = new THREE.Vector3(slot.homeX, 0, slot.homeZ);
      rig.root.position.copy(homePos);
      this.scene.add(rig.root);

      this.players.push({
        id: `home-${idx}`,
        team: 'home',
        role: slot.role,
        name: card.shortName,
        ovr: card.ovr,
        pace: card.pace,
        shooting: card.shooting,
        passing: card.passing,
        dribbling: card.dribbling,
        defending: card.defending,
        homePos,
        pos: homePos.clone(),
        vel: new THREE.Vector3(),
        facing: Math.PI / 2, // facing +X
        stamina: 1,
        stridePhase: idx * 0.7,
        tackleTimer: 0,
        tackleCooldown: 0,
        stunTimer: 0,
        skillTimer: 0,
        skillCooldown: 0,
        diveTimer: 0,
        diveDirZ: 0,
        rig,
      });
    });

    // Away team (mirrored slots)
    const awaySkins = ['#e4b795', '#8c5a3c', '#f0c8a8', '#b87a56', '#d4a07a', '#6b442d'];
    const awayNames = ['Silva', 'Weber', 'Moretti', 'Kone', 'Bauer', 'Lopez'];
    slots.forEach((slot, idx) => {
      const isGk = slot.role === 'GK';
      const rig = createPlayerRig({
        primaryColor: isGk ? '#f59e0b' : opponent.primaryColor,
        secondaryColor: isGk ? '#111827' : opponent.secondaryColor,
        shortsColor: isGk ? '#78350f' : '#111827',
        skinColor: awaySkins[idx % awaySkins.length],
        hairColor: idx % 3 === 0 ? '#b78d4f' : '#1b1614',
        number: idx === 0 ? 1 : idx + 3,
        shadowTex: this.stadium.shadowTex,
        castShadow,
      });
      const homePos = new THREE.Vector3(-slot.homeX, 0, -slot.homeZ);
      rig.root.position.copy(homePos);
      this.scene.add(rig.root);

      const baseStat = opponent.ovr;
      this.players.push({
        id: `away-${idx}`,
        team: 'away',
        role: slot.role,
        name: awayNames[idx % awayNames.length],
        ovr: baseStat,
        pace: baseStat - 2 + (slot.role === 'FWD' ? 5 : 0),
        shooting: baseStat - 3 + (slot.role === 'FWD' ? 6 : 0),
        passing: baseStat - 2,
        dribbling: baseStat - 2,
        defending: baseStat + (slot.role === 'DEF' || slot.role === 'GK' ? 4 : -6),
        homePos,
        pos: homePos.clone(),
        vel: new THREE.Vector3(),
        facing: -Math.PI / 2, // facing -X
        stamina: 1,
        stridePhase: idx * 0.9,
        tackleTimer: 0,
        tackleCooldown: 0,
        stunTimer: 0,
        skillTimer: 0,
        skillCooldown: 0,
        diveTimer: 0,
        diveDirZ: 0,
        rig,
      });
    });

    this.controlledIdx = 5; // Forward
    this.updateSelectionRings();
  }

  public startMatch(config: EngineStartConfig) {
    this.mode = config.mode;
    this.formation = config.formation;
    this.squadCards = config.squad;
    this.opponent = config.opponent;
    if (config.difficulty) this.difficulty = config.difficulty;
    if (typeof config.autoSwitch === 'boolean') this.autoSwitch = config.autoSwitch;

    this.stats = this.emptyStats();
    this.half = 1;
    this.matchClockSeconds = 0;
    this.vsTimeLeft = 60;
    this.vsAiTimer = 3.5;
    this.vsPossessionLostTimer = 0;
    this.lastGoalScorer = null;
    this.lastGoalTeam = null;
    this.chanceLabel = null;
    this.shotCharge = 0;
    this.isChargingShot = false;
    this.autoSwitchCooldown = 0;
    this.postStealGraceTimer = 0;
    this.kickoffGraceTimer = 0;

    this.spawnTeams(config.squad, config.formation, config.opponent);

    if (this.mode === 'vs_attack') {
      this.setupVsChance();
    } else {
      this.resetKickoff('home');
    }

    this.phase = 'playing';
    soundEngine.playWhistle('kickoff');
    this.emitHud(true);
  }

  public setPhase(phase: GamePhase) {
    this.phase = phase;
    if (phase === 'title') {
      this.shotCharge = 0;
      this.isChargingShot = false;
    }
    this.emitHud(true);
  }

  public setDifficulty(level: DifficultyLevel) {
    this.difficulty = level;
    this.emitHud(true);
  }

  public setAutoSwitch(enabled: boolean) {
    this.autoSwitch = enabled;
    this.emitHud(true);
  }

  public toggleCameraPreset(): CameraPreset {
    this.cameraPreset = this.cameraPreset === 'broadcast' ? 'dynamic' : 'broadcast';
    this.emitHud(true);
    return this.cameraPreset;
  }

  public setVirtualInput(patch: Partial<VirtualInputState>) {
    if (patch.passPressed) this.passEdge = true;
    if (patch.throughPressed) this.throughEdge = true;
    if (patch.skillPressed) this.skillEdge = true;
    Object.assign(this.virtualInput, patch);
  }

  private resetKickoff(kickoffTeam: 'home' | 'away') {
    this.ballPos.set(0, BALL_RADIUS, 0);
    this.ballVel.set(0, 0, 0);
    this.ballSpinY = 0;
    this.ballOwner = null;
    this.pickupLockTimer = 0.2;
    this.postStealGraceTimer = 0;
    this.kickoffGraceTimer = 0.85;
    this.shotCharge = 0;
    this.isChargingShot = false;

    for (const p of this.players) {
      p.pos.copy(p.homePos);
      // Push kickoff team striker to center circle; keep midfield support slightly back from center
      if (p.team === kickoffTeam && p.role === 'FWD') {
        p.pos.set(kickoffTeam === 'home' ? -0.9 : 0.9, 0, 0);
      } else if (p.team !== kickoffTeam && p.role === 'FWD') {
        p.pos.set(p.team === 'home' ? -8 : 8, 0, 0);
      } else if (p.role === 'MID') {
        p.pos.x = p.team === 'home' ? Math.min(p.homePos.x, -8.5) : Math.max(p.homePos.x, 8.5);
      }
      p.vel.set(0, 0, 0);
      p.facing = p.team === 'home' ? Math.PI / 2 : -Math.PI / 2;
      p.tackleTimer = 0;
      p.tackleCooldown = 0;
      p.stunTimer = 0;
      p.skillTimer = 0;
      p.diveTimer = 0;
      p.rig.root.position.copy(p.pos);
    }
    this.controlledIdx = 5;
    this.updateSelectionRings();
  }

  private setupVsChance() {
    const scenarios = [
      { label: 'GREAT CHANCE', bx: 18, bz: (Math.random() - 0.5) * 8 },
      { label: 'WING BREAKAWAY', bx: 14, bz: Math.random() > 0.5 ? -13 : 13 },
      { label: 'COUNTER ATTACK', bx: 9, bz: (Math.random() - 0.5) * 10 },
    ];
    const pick = scenarios[Math.floor(Math.random() * scenarios.length)];
    this.chanceLabel = pick.label;
    this.vsPossessionLostTimer = 0;

    this.ballPos.set(pick.bx + 0.65, BALL_RADIUS, pick.bz);
    this.ballVel.set(0, 0, 0);
    this.ballSpinY = 0;
    this.pickupLockTimer = 0;
    this.shotCharge = 0;
    this.isChargingShot = false;

    const homePlayers = this.players.filter((p) => p.team === 'home');
    const awayPlayers = this.players.filter((p) => p.team === 'away');

    // Place Home Attackers in attacking third
    homePlayers.forEach((p, i) => {
      p.vel.set(0, 0, 0);
      p.tackleTimer = 0;
      p.stunTimer = 0;
      p.skillTimer = 0;
      if (i === 5) {
        // Striker on the ball
        p.pos.set(pick.bx, 0, pick.bz);
        this.ballOwner = p;
        this.lastTouchPlayer = p;
      } else if (i === 3 || i === 4) {
        const zOff = i === 3 ? -9 : 9;
        p.pos.set(pick.bx - 3.5, 0, THREE.MathUtils.clamp(pick.bz + zOff, -18, 18));
      } else {
        p.pos.copy(p.homePos);
      }
      p.facing = Math.PI / 2;
    });

    // Place 2 Away Defenders + Away GK guarding box
    awayPlayers.forEach((p, i) => {
      p.vel.set(0, 0, 0);
      p.tackleTimer = 0;
      p.stunTimer = 0;
      p.diveTimer = 0;
      if (i === 0) {
        p.pos.set(HALF_LEN - 1.4, 0, 0); // GK
      } else if (i === 1) {
        p.pos.set(Math.min(HALF_LEN - 5.5, pick.bx + 6.5), 0, pick.bz * 0.4 - 2.6);
      } else if (i === 2) {
        p.pos.set(Math.min(HALF_LEN - 4.5, pick.bx + 8.5), 0, pick.bz * 0.4 + 2.8);
      } else {
        p.pos.set(-18, 0, (i - 3) * 8); // keep other away players far back out of play
      }
      p.facing = -Math.PI / 2;
    });

    this.controlledIdx = 5;
    this.updateSelectionRings();
  }

  private updateSelectionRings() {
    this.players.forEach((p, idx) => {
      const isCtrl = idx === this.controlledIdx && this.phase === 'playing';
      p.rig.selectionRing.visible = isCtrl;
      p.rig.powerRing.visible = isCtrl && this.shotCharge > 0.04;
      if (p.rig.powerRing.visible) {
        const s = 0.9 + this.shotCharge * 0.55;
        p.rig.powerRing.scale.set(s, s, 1);
        const mat = p.rig.powerRing.material as THREE.MeshBasicMaterial;
        if (this.shotCharge >= 0.65 && this.shotCharge <= 0.9) {
          mat.color.setHex(0x22c55e); // Timed finishing green zone
        } else if (this.shotCharge > 0.9) {
          mat.color.setHex(0xef4444);
        } else {
          mat.color.setHex(0xfacc15);
        }
      }
    });
  }

  private bindEvents() {
    window.addEventListener('resize', this.handleResize);
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('blur', this.handleBlur);
  }

  private handleResize = () => {
    if (this.disposed) return;
    const w = this.container.clientWidth || window.innerWidth;
    const h = Math.max(1, this.container.clientHeight || window.innerHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  };

  private handleKeyDown = (e: KeyboardEvent) => {
    const code = e.code;
    if (
      ['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(code) &&
      this.phase === 'playing'
    ) {
      e.preventDefault();
    }

    if (!this.keys.has(code)) {
      if (code === 'KeyJ') this.passEdge = true;
      if (code === 'KeyK') this.throughEdge = true;
      if (code === 'KeyE') this.skillEdge = true;
      if (code === 'Escape') {
        if (this.phase === 'playing') {
          this.setPhase('paused');
        } else if (this.phase === 'paused') {
          this.setPhase('playing');
        }
      }
    }
    this.keys.add(code);
  };

  private handleKeyUp = (e: KeyboardEvent) => {
    this.keys.delete(e.code);
  };

  private handleBlur = () => {
    this.keys.clear();
    this.virtualInput.moveX = 0;
    this.virtualInput.moveY = 0;
    this.virtualInput.sprint = false;
    this.virtualInput.shootHeld = false;
  };

  private startLoop() {
    const tick = () => {
      if (this.disposed) return;
      const now = performance.now();
      const rawDt = (now - this.lastTime) / 1000;
      this.lastTime = now;
      const dt = Math.min(Math.max(rawDt, 0.001), 0.05);

      this.update(dt);
      this.renderer.render(this.scene, this.camera);

      if (this.isSoftwareGl) {
        this.afterDraw(tick);
      } else {
        this.frameId = requestAnimationFrame(tick);
      }
    };

    if (this.isSoftwareGl) {
      this.frameId = window.setTimeout(tick, 16);
    } else {
      this.frameId = requestAnimationFrame(tick);
    }
  }

  private afterDraw(cb: () => void) {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) return;
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private update(dt: number) {
    this.elapsed += dt;

    // Animate corner flags & goal net ripples regardless of phase
    this.animateEnvironment(dt);
    this.updateParticles(dt);

    if (this.phase === 'title') {
      // Sweeping floodlit stadium camera pan on title screen
      const angle = this.elapsed * 0.14;
      _camGoalPos.set(Math.sin(angle) * 38, 18 + Math.sin(angle * 0.7) * 3, Math.cos(angle) * 34);
      _camGoalLook.set(0, 1.2, 0);
      this.camPos.x = THREE.MathUtils.damp(this.camPos.x, _camGoalPos.x, 3, dt);
      this.camPos.y = THREE.MathUtils.damp(this.camPos.y, _camGoalPos.y, 3, dt);
      this.camPos.z = THREE.MathUtils.damp(this.camPos.z, _camGoalPos.z, 3, dt);
      this.camLook.lerp(_camGoalLook, 1 - Math.exp(-4 * dt));
      this.camera.position.copy(this.camPos);
      this.camera.lookAt(this.camLook);

      // Idle breathing on preview players
      for (const p of this.players) {
        p.rig.bodyGroup.position.y = Math.sin(this.elapsed * 2.5 + p.stridePhase) * 0.025;
      }
      return;
    }

    if (this.phase === 'paused' || this.phase === 'fulltime') {
      return;
    }

    if (this.hitstopTimer > 0) {
      this.hitstopTimer -= dt;
      this.updateCamera(dt);
      return;
    }

    if (this.phase === 'goal') {
      this.goalCelebrationTimer -= dt;
      this.updateBallPhysics(dt * 0.45); // Slight dramatic slow-mo ball roll in net
      this.animateGoalCelebration(dt);
      this.updateCamera(dt);
      if (this.goalCelebrationTimer <= 0) {
        this.phase = 'playing';
        if (this.mode === 'vs_attack') {
          this.setupVsChance();
        } else {
          const concedingTeam = this.lastGoalTeam === 'home' ? 'away' : 'home';
          this.resetKickoff(concedingTeam);
        }
        soundEngine.playWhistle('kickoff');
        this.emitHud(true);
      }
      return;
    }

    // Active Playing Simulation
    this.updateMatchClock(dt);
    if (this.phase !== 'playing') return;

    this.pickupLockTimer = Math.max(0, this.pickupLockTimer - dt);
    this.postStealGraceTimer = Math.max(0, this.postStealGraceTimer - dt);
    this.kickoffGraceTimer = Math.max(0, this.kickoffGraceTimer - dt);
    this.autoSwitchCooldown = Math.max(0, this.autoSwitchCooldown - dt);
    this.updateAutoSwitch();
    this.handlePlayerInput(dt);
    this.updateAI(dt);
    this.updatePlayersPhysics(dt);
    this.updateBallPhysics(dt);
    this.updateSelectionRings();
    this.updateCamera(dt);

    // Possession tally
    if (this.ballOwner) {
      if (this.ballOwner.team === 'home') this.stats.homePossessionTicks++;
      else this.stats.awayPossessionTicks++;
    }

    this.hudEmitTimer += dt;
    if (this.hudEmitTimer >= 0.08) {
      this.hudEmitTimer = 0;
      this.emitHud(false);
    }
  }

  private updateMatchClock(dt: number) {
    if (this.mode === 'h2h') {
      // 90 seconds total match time = 90 match minutes (45s per half)
      this.matchClockSeconds += dt;
      if (this.half === 1 && this.matchClockSeconds >= 45) {
        this.half = 2;
        this.resetKickoff('away');
        soundEngine.playWhistle('kickoff');
        this.emitHud(true);
      } else if (this.half === 2 && this.matchClockSeconds >= 90) {
        this.matchClockSeconds = 90;
        this.finishMatch();
      }
    } else {
      // VS Attack 60s countdown
      this.vsTimeLeft -= dt;
      this.vsAiTimer -= dt;
      if (this.vsAiTimer <= 0) {
        // Opponent AI simulates rival chances scaled by opponent OVR vs player OVR + difficulty
        const tune = DIFFICULTY_TUNING[this.difficulty];
        const homeAvg =
          this.squadCards.reduce((a, b) => a + b.ovr, 0) /
          Math.max(1, this.squadCards.length);
        const diffEdge = (this.opponent.ovr - homeAvg) * 0.015;
        const scoreProb = THREE.MathUtils.clamp(
          0.32 + diffEdge + tune.vsRivalProbBonus,
          0.14,
          0.82
        );
        if (Math.random() < scoreProb) {
          this.stats.awayScore += 1;
          this.emitHud(true);
        }
        this.vsAiTimer =
          tune.vsRivalIntervalMin + Math.random() * tune.vsRivalIntervalSpread;
      }

      // If away team holds or clears the ball away from the attacking third in VS Attack, advance to next chance
      const awayHasBall = Boolean(this.ballOwner && this.ballOwner.team === 'away');
      const clearedAway =
        this.ballPos.x < 4 ||
        (!this.ballOwner && this.ballPos.x < 10 && this.ballVel.x < -6);

      if (awayHasBall || clearedAway) {
        this.vsPossessionLostTimer += dt;
        const resetDelay = this.ballOwner?.role === 'GK' ? 0.35 : 0.8;
        if (this.vsPossessionLostTimer > resetDelay) {
          this.setupVsChance();
        }
      } else {
        this.vsPossessionLostTimer = 0;
      }

      if (this.vsTimeLeft <= 0) {
        this.vsTimeLeft = 0;
        this.finishMatch();
      }
    }
  }

  private finishMatch() {
    this.phase = 'fulltime';
    soundEngine.playWhistle('fulltime');
    const snap = this.buildHudSnapshot();
    this.onHudUpdate(snap);
    this.onMatchEnd(snap);
  }

  private getInputVector(): { x: number; z: number; sprint: boolean; shootHeld: boolean } {
    let x = this.virtualInput.moveX;
    let z = this.virtualInput.moveY;

    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) x += 1;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) x -= 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) z += 1;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) z -= 1;

    const len = Math.hypot(x, z);
    if (len > 1) {
      x /= len;
      z /= len;
    }

    const sprint =
      this.virtualInput.sprint ||
      this.keys.has('ShiftLeft') ||
      this.keys.has('ShiftRight');

    const shootHeld =
      this.virtualInput.shootHeld ||
      this.keys.has('Space') ||
      this.keys.has('KeyL');

    return { x, z, sprint, shootHeld };
  }

  private handlePlayerInput(dt: number) {
    const active = this.players[this.controlledIdx];
    if (!active) return;

    const { x: ix, z: iz, sprint, shootHeld } = this.getInputVector();
    const hasInput = Math.hypot(ix, iz) > 0.08;
    const teamHasBall = this.ballOwner?.team === 'home';

    // Movement
    if (active.stunTimer <= 0 && active.tackleTimer <= 0) {
      const paceFactor = 0.85 + (active.pace / 100) * 0.34;
      const baseSpeed = 8.4 * paceFactor;
      const canSprint = sprint && active.stamina > 0.06;
      const dribblePenalty = this.ballOwner === active ? 0.93 : 1.0;
      const skillBoost = active.skillTimer > 0 ? 1.48 : 1.0;
      const speed = baseSpeed * (canSprint ? 1.38 : 1.0) * dribblePenalty * skillBoost;

      if (hasInput) {
        const targetVx = ix * speed;
        const targetVz = iz * speed;
        active.vel.x = THREE.MathUtils.damp(active.vel.x, targetVx, 14, dt);
        active.vel.z = THREE.MathUtils.damp(active.vel.z, targetVz, 14, dt);
        active.facing = Math.atan2(active.vel.x, active.vel.z);

        if (canSprint) {
          active.stamina = Math.max(0, active.stamina - dt * 0.16);
          if (Math.random() < dt * 8) {
            this.spawnParticles(active.pos, 2, 'turf');
          }
        }
      } else {
        active.vel.x = THREE.MathUtils.damp(active.vel.x, 0, 12, dt);
        active.vel.z = THREE.MathUtils.damp(active.vel.z, 0, 12, dt);
      }
    }

    if (!sprint || !hasInput) {
      active.stamina = Math.min(1, active.stamina + dt * 0.11);
    }

    // Skill / Tackle Edge
    if (this.skillEdge) {
      this.skillEdge = false;
      if (this.ballOwner === active && active.skillCooldown <= 0) {
        // Signature FC Mobile Stepover / Roulette surge
        active.skillTimer = 0.34;
        active.skillCooldown = 1.25;
        const dirX = hasInput ? ix : Math.sin(active.facing);
        const dirZ = hasInput ? iz : Math.cos(active.facing);
        active.vel.set(dirX * 14.5, 0, dirZ * 14.5);
        soundEngine.playSkillWhoosh();
        this.spawnParticles(active.pos, 8, 'turf');
      } else if (this.ballOwner !== active && active.tackleTimer <= 0 && active.stunTimer <= 0) {
        this.triggerTackle(active, hasInput ? ix : Math.sin(active.facing), hasInput ? iz : Math.cos(active.facing));
      }
    }

    // Pass / Switch Edge
    if (this.passEdge) {
      this.passEdge = false;
      if (this.ballOwner === active) {
        this.performPass(active, ix, iz, false);
      } else if (!teamHasBall) {
        this.switchToNearestHomePlayer();
      }
    }

    // Through Ball / Contain Edge
    if (this.throughEdge) {
      this.throughEdge = false;
      if (this.ballOwner === active) {
        this.performPass(active, ix, iz, true);
      } else {
        this.containPressing = !this.containPressing;
      }
    }

    // Shoot Charge & Release (or Tackle when defending)
    if (this.ballOwner === active) {
      if (shootHeld) {
        this.isChargingShot = true;
        this.shotCharge = Math.min(1, this.shotCharge + dt * 1.45);
        if (this.shotCharge >= 1) {
          this.fireShot(active, this.shotCharge, iz);
          this.shotCharge = 0;
          this.isChargingShot = false;
        }
      } else if (this.isChargingShot && !shootHeld) {
        this.fireShot(active, Math.max(0.28, this.shotCharge), iz);
        this.shotCharge = 0;
        this.isChargingShot = false;
      }
    } else {
      this.shotCharge = 0;
      this.isChargingShot = false;
      // Pressing Shoot while defending triggers a lunge tackle!
      if (shootHeld && !this.prevShootHeld && active.tackleTimer <= 0 && active.stunTimer <= 0) {
        _v1.copy(this.ballPos).sub(active.pos);
        _v1.y = 0;
        if (_v1.lengthSq() > 0.01) _v1.normalize();
        else _v1.set(Math.sin(active.facing), 0, Math.cos(active.facing));
        this.triggerTackle(active, _v1.x, _v1.z);
      }
    }
    this.prevShootHeld = shootHeld;
  }

  private updateAutoSwitch() {
    if (!this.autoSwitch || this.autoSwitchCooldown > 0) return;
    if (this.ballOwner && this.ballOwner.team === 'home') return;

    const current = this.players[this.controlledIdx];
    let bestIdx = this.controlledIdx;
    let bestDistSq = Infinity;

    for (let i = 0; i < this.players.length; i++) {
      const p = this.players[i];
      if (p.team !== 'home' || p.role === 'GK') continue;
      const dSq = p.pos.distanceToSquared(this.ballPos);
      if (dSq < bestDistSq) {
        bestDistSq = dSq;
        bestIdx = i;
      }
    }

    if (bestIdx === this.controlledIdx) return;

    if (!current || current.team !== 'home' || current.role === 'GK') {
      this.controlledIdx = bestIdx;
      this.autoSwitchCooldown = 0.28;
      return;
    }

    const currDist = current.pos.distanceTo(this.ballPos);
    const bestDist = Math.sqrt(bestDistSq);
    if (bestDist + 1.15 < currDist) {
      this.controlledIdx = bestIdx;
      this.autoSwitchCooldown = 0.28;
    }
  }

  private switchToNearestHomePlayer() {
    let bestIdx = this.controlledIdx;
    let bestDist = Infinity;
    this.players.forEach((p, idx) => {
      if (p.team !== 'home' || p.role === 'GK') return;
      const d = p.pos.distanceToSquared(this.ballPos);
      if (d < bestDist) {
        bestDist = d;
        bestIdx = idx;
      }
    });
    this.controlledIdx = bestIdx;
  }

  private performPass(
    passer: SimPlayer,
    aimX: number,
    aimZ: number,
    isThrough: boolean
  ) {
    const teammates = this.players.filter(
      (p) => p.team === passer.team && p !== passer && p.role !== 'GK'
    );
    const hasAim = Math.hypot(aimX, aimZ) > 0.15;
    const dirX = hasAim ? aimX : Math.sin(passer.facing);
    const dirZ = hasAim ? aimZ : Math.cos(passer.facing);

    let bestTarget: SimPlayer | null = null;
    let bestScore = -Infinity;

    for (const mate of teammates) {
      _v1.copy(mate.pos).sub(passer.pos);
      const dist = _v1.length();
      if (dist < 1 || dist > 78) continue;
      _v1.divideScalar(dist);
      const dot = _v1.x * dirX + _v1.z * dirZ;
      const forwardBonus = passer.team === 'home' && mate.pos.x > passer.pos.x ? 0.22 : 0;
      const distPenalty = hasAim ? dist * 0.004 : dist * 0.008;
      const score = dot * 2.8 - distPenalty + forwardBonus;
      if (score > bestScore) {
        bestScore = score;
        bestTarget = mate;
      }
    }

    this.ballOwner = null;
    this.pickupLockTimer = 0.16;
    this.postStealGraceTimer = 0;
    this.lastTouchPlayer = passer;

    if (bestTarget) {
      const distToMate = passer.pos.distanceTo(bestTarget.pos);
      const attackDir = passer.team === 'home' ? 1 : -1;
      const lead = isThrough
        ? THREE.MathUtils.clamp(distToMate * 0.24, 3.2, 8.5)
        : THREE.MathUtils.clamp(distToMate * 0.06, 0.7, 2.2);

      const targetX = THREE.MathUtils.clamp(
        bestTarget.pos.x + attackDir * lead + bestTarget.vel.x * (isThrough ? 0.42 : 0.25),
        -HALF_LEN + 1.8,
        HALF_LEN - 1.8
      );
      const targetZ = THREE.MathUtils.clamp(
        bestTarget.pos.z + bestTarget.vel.z * (isThrough ? 0.42 : 0.25),
        -HALF_WID + 1.4,
        HALF_WID - 1.4
      );

      _v1.set(targetX - this.ballPos.x, 0, targetZ - this.ballPos.z);
      const dist = Math.max(1, _v1.length());
      _v1.divideScalar(dist);

      if (dist <= 11 && !isThrough) {
        // Crisp short ground pass scaled to overcome grass friction
        const skillBoost = (passer.passing - 75) * 0.08;
        const passSpeed = THREE.MathUtils.clamp(dist * 1.55 + 7.2 + skillBoost, 12.5, 25);
        this.ballVel.set(_v1.x * passSpeed, 1.05, _v1.z * passSpeed);
      } else {
        // Driven / lofted ballistic pass so medium & long passes reach far teammates cleanly
        const passSkillTrim = (passer.passing - 75) * 0.004;
        const baseT = isThrough ? 0.38 + dist * 0.022 : 0.30 + dist * 0.019;
        const flightTime = THREE.MathUtils.clamp(baseT - passSkillTrim, 0.42, 1.35);
        const airComp = (0.22 * flightTime) / Math.max(0.01, 1 - Math.exp(-0.22 * flightTime));
        const passSpeed = THREE.MathUtils.clamp((dist / flightTime) * airComp, 14, 44);
        const vy = THREE.MathUtils.clamp(
          (0.45 - this.ballPos.y) / flightTime - 0.5 * GRAVITY * flightTime,
          2.4,
          15.5
        );
        this.ballVel.set(_v1.x * passSpeed, vy, _v1.z * passSpeed);
      }
      this.ballSpinY = 0;

      if (passer.team === 'home') {
        const idx = this.players.indexOf(bestTarget);
        if (idx !== -1) this.controlledIdx = idx;
      }
    } else {
      const speed = isThrough ? 27 : 22;
      this.ballVel.set(dirX * speed, isThrough ? 5.6 : 2.8, dirZ * speed);
    }

    passer.facing = Math.atan2(this.ballVel.x, this.ballVel.z);
    soundEngine.playKick(isThrough ? 0.65 : 0.45);
  }

  private fireShot(shooter: SimPlayer, power: number, aimZBias: number) {
    const isHome = shooter.team === 'home';
    const targetGoalX = isHome ? HALF_LEN : -HALF_LEN;
    const timedBonus = power >= 0.65 && power <= 0.9 ? 1.18 : 1.0;

    // Aim inside goal mouth using directional input bias
    const targetZ = THREE.MathUtils.clamp(aimZBias * (GOAL_WIDTH * 0.44), -GOAL_WIDTH * 0.44, GOAL_WIDTH * 0.44);
    const targetY = 0.55 + power * 1.45;

    _v1.set(targetGoalX - this.ballPos.x, 0, targetZ - this.ballPos.z);
    const dist = Math.max(1, _v1.length());
    _v1.normalize();

    const tune = DIFFICULTY_TUNING[this.difficulty];
    const shootStatFactor = 0.88 + (shooter.shooting / 100) * 0.25;
    const aiPowerBoost = isHome ? 1.0 : tune.aiShotPowerScale;
    const speed = (22 + power * 17) * shootStatFactor * timedBonus * aiPowerBoost;

    // Slight vertical loft to reach targetY across distance
    const flightTime = dist / speed;
    const vy = (targetY - this.ballPos.y) / Math.max(0.15, flightTime) - 0.5 * GRAVITY * flightTime * 0.32;

    this.ballVel.set(
      _v1.x * speed,
      THREE.MathUtils.clamp(vy, 2.2, 11.5),
      _v1.z * speed
    );
    // Finesse spin curve when aiming toward corners
    this.ballSpinY = -aimZBias * 1.45 * (isHome ? 1 : -1);

    this.ballOwner = null;
    this.lastTouchPlayer = shooter;
    this.pickupLockTimer = 0.22;
    this.postStealGraceTimer = 0;
    shooter.facing = Math.atan2(this.ballVel.x, this.ballVel.z);

    if (isHome) this.stats.homeShots++;
    else this.stats.awayShots++;

    if (Math.abs(targetZ) < GOAL_WIDTH * 0.5) {
      if (isHome) this.stats.homeShotsOnTarget++;
      else this.stats.awayShotsOnTarget++;
    }

    soundEngine.playKick(0.7 + power * 0.3);
    this.spawnParticles(this.ballPos, 10, 'turf');
    if (power > 0.72) {
      this.hitstopTimer = 0.035;
      this.shakeIntensity = 0.32 * power;
    }
  }

  private triggerTackle(player: SimPlayer, dirX: number, dirZ: number) {
    player.tackleTimer = 0.34;
    player.tackleCooldown = player.team === 'away' ? 1.45 : 0.45;
    player.vel.set(dirX * 13.8, 0, dirZ * 13.8);
    player.facing = Math.atan2(dirX, dirZ);
    soundEngine.playTackle();
    this.spawnParticles(player.pos, 7, 'turf');
  }

  private updateAI(dt: number) {
    const ballOwnerTeam = this.ballOwner?.team || null;
    const tune = DIFFICULTY_TUNING[this.difficulty];

    // Find closest & second-closest away outfielders to ball for pressing
    let awayPresser: SimPlayer | null = null;
    let awaySecondPresser: SimPlayer | null = null;
    let minAwayDist = Infinity;
    let secondAwayDist = Infinity;
    for (const p of this.players) {
      if (p.team === 'away' && p.role !== 'GK') {
        if (this.mode === 'vs_attack' && p.pos.x < -5) continue; // bench inactive away players in VS Attack
        const d = p.pos.distanceToSquared(this.ballPos);
        if (d < minAwayDist) {
          secondAwayDist = minAwayDist;
          awaySecondPresser = awayPresser;
          minAwayDist = d;
          awayPresser = p;
        } else if (d < secondAwayDist) {
          secondAwayDist = d;
          awaySecondPresser = p;
        }
      }
    }

    // Find closest home AI helper for contain when user activates contain
    let homeHelper: SimPlayer | null = null;
    if (ballOwnerTeam === 'away' && this.containPressing) {
      let minHomeD = Infinity;
      this.players.forEach((p, idx) => {
        if (p.team !== 'home' || p.role === 'GK' || idx === this.controlledIdx) return;
        const d = p.pos.distanceToSquared(this.ballPos);
        if (d < minHomeD) {
          minHomeD = d;
          homeHelper = p;
        }
      });
    }

    for (let idx = 0; idx < this.players.length; idx++) {
      const p = this.players[idx];
      if (p.team === 'home' && idx === this.controlledIdx) continue;
      if (p.stunTimer > 0 || p.tackleTimer > 0) continue;

      // Goalkeeper AI
      if (p.role === 'GK') {
        this.updateGoalkeeperAI(p, dt);
        continue;
      }

      // Skip inactive away midfield/strikers in VS Attack mode
      if (this.mode === 'vs_attack' && p.team === 'away' && p.pos.x < -5) {
        p.vel.set(0, 0, 0);
        continue;
      }

      const isHome = p.team === 'home';
      const attackDir = isHome ? 1 : -1;

      if (this.ballOwner === p) {
        // AI Ball Carrier: Dribble toward goal, pass if pressured, shoot in range!
        const goalX = isHome ? HALF_LEN : -HALF_LEN;
        const distToGoal = Math.hypot(goalX - p.pos.x, p.pos.z);

        // Check nearby opponent pressure
        let pressured = false;
        for (const opp of this.players) {
          if (opp.team !== p.team && opp.pos.distanceToSquared(p.pos) < (isHome ? 11 : 15)) {
            pressured = true;
            break;
          }
        }

        const shootRange = isHome ? 19.5 : this.difficulty === 'super_hard' ? 23.5 : this.difficulty === 'hard' ? 21.5 : 19.5;
        const shootChance = isHome ? 2.8 : 2.8 * tune.aiShotPowerScale;
        if (distToGoal < shootRange && Math.random() < dt * shootChance) {
          const cornerSign = Math.random() > 0.5 ? 1 : -1;
          const aimZ = isHome
            ? (Math.random() - 0.5) * 1.4
            : cornerSign * (0.32 + Math.random() * tune.aimSharpness * 0.65);
          const shotPower = isHome
            ? 0.58 + Math.random() * 0.3
            : THREE.MathUtils.clamp(0.58 + (tune.aiShotPowerScale - 1) * 0.9 + Math.random() * 0.25, 0.55, 0.94);
          this.fireShot(p, shotPower, aimZ);
          continue;
        }

        const passChance = isHome ? 2.2 : 2.2 * tune.aiPassRate;
        if (pressured && Math.random() < dt * passChance) {
          this.performPass(p, attackDir, (Math.random() - 0.5) * 0.8, !isHome && this.difficulty === 'super_hard' && Math.random() < 0.4);
          continue;
        }

        // Advance toward goal
        _v1.set(goalX - p.pos.x, 0, -p.pos.z * 0.5).normalize();
        const speedMult = isHome ? 1.0 : this.opponent.difficulty * tune.aiSpeedScale;
        const speed = 7.4 * (0.85 + (p.pace / 100) * 0.25) * speedMult;
        p.vel.x = THREE.MathUtils.damp(p.vel.x, _v1.x * speed, 8, dt);
        p.vel.z = THREE.MathUtils.damp(p.vel.z, _v1.z * speed, 8, dt);
        p.facing = Math.atan2(p.vel.x, p.vel.z);
        continue;
      }

      // Outfield AI without ball: away only double-presses when defending its own half and spaced apart
      const allowSecondPress =
        tune.doublePress &&
        this.kickoffGraceTimer <= 0 &&
        p === awaySecondPresser &&
        awayPresser !== null &&
        p.pos.distanceToSquared(awayPresser.pos) > 10 &&
        this.ballPos.x > 6;
      const shouldPress =
        p === awayPresser ||
        allowSecondPress ||
        p === homeHelper ||
        (!this.ballOwner && isHome && p.pos.distanceToSquared(this.ballPos) < 42);

      if (shouldPress) {
        // Intercept ball or ball carrier
        _v1.copy(this.ballPos).sub(p.pos);
        _v1.y = 0;
        const dist = _v1.length();
        if (dist > 0.1) _v1.divideScalar(dist);

        const diffScale = isHome ? 1.0 : this.opponent.difficulty * tune.aiSpeedScale;
        const speed = 7.8 * (0.85 + (p.pace / 100) * 0.24) * diffScale;
        p.vel.x = THREE.MathUtils.damp(p.vel.x, _v1.x * speed, 9, dt);
        p.vel.z = THREE.MathUtils.damp(p.vel.z, _v1.z * speed, 9, dt);
        p.facing = Math.atan2(p.vel.x, p.vel.z);

        // AI Tackle check against human ball carrier (respecting tackle cooldown & post-steal grace)
        if (
          !isHome &&
          p.tackleCooldown <= 0 &&
          this.postStealGraceTimer <= 0 &&
          this.kickoffGraceTimer <= 0 &&
          this.ballOwner &&
          this.ballOwner.team === 'home' &&
          this.ballOwner.skillTimer <= 0 &&
          dist < (this.difficulty === 'super_hard' ? 2.15 : 1.9) &&
          Math.random() < dt * 1.9 * this.opponent.difficulty * tune.aiTackleRate
        ) {
          this.triggerTackle(p, _v1.x, _v1.z);
        }
      } else {
        // Formation tactical positioning shifted dynamically by ball X/Z
        const ballShiftX = this.ballPos.x * 0.42;
        const ballShiftZ = this.ballPos.z * 0.28;
        const attackPush = ballOwnerTeam === p.team ? attackDir * 7.5 : -attackDir * 4.5;

        const targetX = THREE.MathUtils.clamp(
          p.homePos.x + ballShiftX + attackPush,
          -HALF_LEN + 4,
          HALF_LEN - 4
        );
        const targetZ = THREE.MathUtils.clamp(
          p.homePos.z + ballShiftZ,
          -HALF_WID + 2.2,
          HALF_WID - 2.2
        );

        _v1.set(targetX - p.pos.x, 0, targetZ - p.pos.z);
        const dist = _v1.length();
        if (dist > 0.6) {
          _v1.divideScalar(dist);
          const speed = Math.min(8.2, dist * 2.4);
          p.vel.x = THREE.MathUtils.damp(p.vel.x, _v1.x * speed, 7, dt);
          p.vel.z = THREE.MathUtils.damp(p.vel.z, _v1.z * speed, 7, dt);
          p.facing = Math.atan2(p.vel.x, p.vel.z);
        } else {
          p.vel.x = THREE.MathUtils.damp(p.vel.x, 0, 8, dt);
          p.vel.z = THREE.MathUtils.damp(p.vel.z, 0, 8, dt);
          p.facing = Math.atan2(this.ballPos.x - p.pos.x, this.ballPos.z - p.pos.z);
        }
      }
    }
  }

  private updateGoalkeeperAI(gk: SimPlayer, dt: number) {
    const isHome = gk.team === 'home';
    const goalX = isHome ? -HALF_LEN + 1.35 : HALF_LEN - 1.35;
    const gkScale = isHome ? 1.0 : DIFFICULTY_TUNING[this.difficulty].gkScale;

    if (this.ballOwner === gk) {
      // GK quickly distributes pass to an open teammate
      gk.diveTimer = 0;
      const forwardDir = isHome ? 1 : -1;
      this.performPass(gk, forwardDir, (Math.random() - 0.5) * 0.9, false);
      return;
    }

    if (gk.diveTimer > 0) {
      gk.diveTimer -= dt;
      gk.vel.set(0, 0, gk.diveDirZ * 9.5 * gkScale);
      return;
    }

    // Track ball angle across goal mouth
    const targetZ = THREE.MathUtils.clamp(
      this.ballPos.z * 0.42,
      -(GOAL_WIDTH * 0.43),
      GOAL_WIDTH * 0.43
    );

    // Step slightly off line if ball approaches box
    const distFromGoal = Math.abs(this.ballPos.x - goalX);
    const rushOut = !this.ballOwner && distFromGoal < 10.5 ? (isHome ? 2.5 : -2.5) : 0;
    const targetX = goalX + rushOut;

    _v1.set(targetX - gk.pos.x, 0, targetZ - gk.pos.z);
    const dist = _v1.length();
    if (dist > 0.15) {
      _v1.divideScalar(dist);
      const speed = Math.min(8.5 * gkScale, dist * 5.2 * gkScale);
      gk.vel.x = THREE.MathUtils.damp(gk.vel.x, _v1.x * speed, 12, dt);
      gk.vel.z = THREE.MathUtils.damp(gk.vel.z, _v1.z * speed, 12, dt);
    } else {
      gk.vel.set(0, 0, 0);
    }
    gk.facing = isHome ? Math.PI / 2 : -Math.PI / 2;

    // Trigger diving save if fast shot approaches GK goal
    const shotHeadingTowardGoal = isHome ? this.ballVel.x < -9 : this.ballVel.x > 9;
    const diveRange = 11 * (0.9 + 0.12 * gkScale);
    const diveThresh = !isHome && this.difficulty === 'super_hard' ? 0.35 : 0.55;
    if (
      !this.ballOwner &&
      shotHeadingTowardGoal &&
      distFromGoal < diveRange &&
      Math.abs(this.ballPos.z) < GOAL_WIDTH * 0.65
    ) {
      const zDiff = this.ballPos.z + this.ballVel.z * 0.22 - gk.pos.z;
      if (Math.abs(zDiff) > diveThresh) {
        gk.diveTimer = 0.42;
        gk.diveDirZ = Math.sign(zDiff);
      }
    }
  }

  private updatePlayersPhysics(dt: number) {
    for (let i = 0; i < this.players.length; i++) {
      const p = this.players[i];
      p.skillTimer = Math.max(0, p.skillTimer - dt);
      p.skillCooldown = Math.max(0, p.skillCooldown - dt);
      p.tackleCooldown = Math.max(0, p.tackleCooldown - dt);
      p.stunTimer = Math.max(0, p.stunTimer - dt);

      if (p.tackleTimer > 0) {
        p.tackleTimer -= dt;
        p.vel.multiplyScalar(Math.exp(-3.2 * dt));
        if (p.tackleTimer <= 0) {
          p.stunTimer = 0.22;
        }
      }

      p.pos.x += p.vel.x * dt;
      p.pos.z += p.vel.z * dt;

      // Keep players within stadium apron
      p.pos.x = THREE.MathUtils.clamp(p.pos.x, -HALF_LEN - 2.2, HALF_LEN + 2.2);
      p.pos.z = THREE.MathUtils.clamp(p.pos.z, -HALF_WID - 2.2, HALF_WID + 2.2);

      // Soft player-player separation
      for (let j = i + 1; j < this.players.length; j++) {
        const q = this.players[j];
        const dx = q.pos.x - p.pos.x;
        const dz = q.pos.z - p.pos.z;
        const distSq = dx * dx + dz * dz;
        const minDist = 0.92;
        if (distSq > 0.0001 && distSq < minDist * minDist) {
          const dist = Math.sqrt(distSq);
          const overlap = (minDist - dist) * 0.5;
          const nx = dx / dist;
          const nz = dz / dist;
          p.pos.x -= nx * overlap;
          p.pos.z -= nz * overlap;
          q.pos.x += nx * overlap;
          q.pos.z += nz * overlap;
        }
      }

      // Tackle steal check against ball owner
      if (
        p.tackleTimer > 0.08 &&
        this.ballOwner &&
        this.ballOwner.team !== p.team &&
        this.ballOwner.skillTimer <= 0 &&
        (p.team === 'home' || this.postStealGraceTimer <= 0)
      ) {
        const d = p.pos.distanceTo(this.ballPos);
        if (d < 1.18) {
          this.ballOwner.stunTimer = 0.58;
          this.ballOwner = p;
          this.lastTouchPlayer = p;
          this.pickupLockTimer = 0.2;
          this.postStealGraceTimer = 0.7;
          // Clean tackle winner immediately recovers without whiff-stun
          p.tackleTimer = 0;
          p.stunTimer = 0;
          if (p.team === 'home') {
            this.stats.homeTackles++;
            const idx = this.players.indexOf(p);
            if (idx !== -1 && p.role !== 'GK') this.controlledIdx = idx;
          } else {
            this.stats.awayTackles++;
          }
          this.hitstopTimer = 0.04;
          this.shakeIntensity = 0.25;
          soundEngine.playKick(0.5);
          this.spawnParticles(this.ballPos, 10, 'turf');
        }
      }

      // Sync 3D rig + procedural running / tackling / diving animation
      p.rig.root.position.copy(p.pos);
      p.rig.root.rotation.y = p.facing;

      const speed = Math.hypot(p.vel.x, p.vel.z);
      if (p.diveTimer > 0) {
        p.rig.bodyGroup.rotation.z = -p.diveDirZ * 1.15;
        p.rig.bodyGroup.position.y = 0.35;
      } else if (p.tackleTimer > 0) {
        p.rig.bodyGroup.rotation.x = -0.65;
        p.rig.bodyGroup.rotation.z = 0;
        p.rig.bodyGroup.position.y = -0.18;
      } else {
        p.rig.bodyGroup.rotation.x = THREE.MathUtils.clamp(speed * 0.018, 0, 0.22);
        p.rig.bodyGroup.rotation.z = p.skillTimer > 0 ? Math.sin(p.skillTimer * 24) * 0.28 : 0;

        if (speed > 0.4) {
          p.stridePhase += speed * dt * 1.55;
          const swing = Math.sin(p.stridePhase) * THREE.MathUtils.clamp(speed / 9, 0.25, 0.95);
          p.rig.leftLeg.rotation.x = swing;
          p.rig.rightLeg.rotation.x = -swing;
          p.rig.leftArm.rotation.x = -swing * 0.75;
          p.rig.rightArm.rotation.x = swing * 0.75;
          p.rig.bodyGroup.position.y = Math.abs(Math.cos(p.stridePhase)) * 0.07;
        } else {
          p.rig.leftLeg.rotation.x = THREE.MathUtils.damp(p.rig.leftLeg.rotation.x, 0, 12, dt);
          p.rig.rightLeg.rotation.x = THREE.MathUtils.damp(p.rig.rightLeg.rotation.x, 0, 12, dt);
          p.rig.leftArm.rotation.x = THREE.MathUtils.damp(p.rig.leftArm.rotation.x, 0, 12, dt);
          p.rig.rightArm.rotation.x = THREE.MathUtils.damp(p.rig.rightArm.rotation.x, 0, 12, dt);
          p.rig.bodyGroup.position.y = Math.sin(this.elapsed * 2.5 + p.stridePhase) * 0.02;
        }
      }
    }
  }

  private updateBallPhysics(dt: number) {
    if (this.ballOwner) {
      // Dribble attachment slightly ahead of runner's feet
      const p = this.ballOwner;
      const forwardX = Math.sin(p.facing);
      const forwardZ = Math.cos(p.facing);
      const dribbleOffset = 0.62 + Math.min(0.26, Math.hypot(p.vel.x, p.vel.z) * 0.02);
      const targetX = p.pos.x + forwardX * dribbleOffset;
      const targetZ = p.pos.z + forwardZ * dribbleOffset;

      this.ballPos.x = THREE.MathUtils.damp(this.ballPos.x, targetX, 24, dt);
      this.ballPos.z = THREE.MathUtils.damp(this.ballPos.z, targetZ, 24, dt);
      this.ballPos.y = BALL_RADIUS;
      this.ballVel.copy(p.vel);
      this.ballSpinY = 0;

      // Rotate ball realistically while dribbling
      const spd = Math.hypot(p.vel.x, p.vel.z);
      this.ballMesh.rotation.z -= (p.vel.x / BALL_RADIUS) * dt;
      this.ballMesh.rotation.x += (p.vel.z / BALL_RADIUS) * dt;
      if (spd > 1) {
        this.ballMesh.rotation.y += dt * 0.4;
      }

      // Check if carrier carried ball across goal line!
      if (this.phase === 'playing') {
        this.checkGoalAndBoundaries();
      }
    } else {
      // Free-flight physics with gravity, Magnus curl, bounce, & grass drag
      this.ballVel.y += GRAVITY * dt;

      // Magnus lateral curve
      if (Math.abs(this.ballSpinY) > 0.01 && this.ballPos.y > BALL_RADIUS + 0.05) {
        const vx = this.ballVel.x;
        const vz = this.ballVel.z;
        this.ballVel.z += vx * this.ballSpinY * dt * 0.35;
        this.ballVel.x -= vz * this.ballSpinY * dt * 0.35;
      }

      this.ballPos.x += this.ballVel.x * dt;
      this.ballPos.y += this.ballVel.y * dt;
      this.ballPos.z += this.ballVel.z * dt;

      // Grass bounce & rolling friction
      if (this.ballPos.y <= BALL_RADIUS) {
        this.ballPos.y = BALL_RADIUS;
        if (this.ballVel.y < -2.2) {
          this.ballVel.y = -this.ballVel.y * 0.56;
        } else {
          this.ballVel.y = 0;
        }
        const grassDrag = Math.exp(-1.55 * dt);
        this.ballVel.x *= grassDrag;
        this.ballVel.z *= grassDrag;
        this.ballSpinY *= Math.exp(-3.0 * dt);
      } else {
        // Air drag
        const airDrag = Math.exp(-0.22 * dt);
        this.ballVel.x *= airDrag;
        this.ballVel.z *= airDrag;
      }

      this.ballMesh.rotation.z -= (this.ballVel.x / BALL_RADIUS) * dt;
      this.ballMesh.rotation.x += (this.ballVel.z / BALL_RADIUS) * dt;

      if (this.phase === 'playing') {
        this.checkGoalpostCollisions();
        if (this.checkGoalAndBoundaries()) {
          this.syncBallMesh();
          return;
        }
        this.checkBallPickup();
      }
    }

    this.syncBallMesh();
  }

  private syncBallMesh() {
    this.ballMesh.position.copy(this.ballPos);
    this.ballShadow.position.set(this.ballPos.x, 0.022, this.ballPos.z);
    const heightScale = THREE.MathUtils.clamp(1 - (this.ballPos.y - BALL_RADIUS) * 0.14, 0.35, 1);
    this.ballShadow.scale.set(heightScale, heightScale, 1);
  }

  private checkGoalpostCollisions() {
    const halfGoalW = GOAL_WIDTH / 2;
    const posts: [number, number][] = [
      [-HALF_LEN, -halfGoalW],
      [-HALF_LEN, halfGoalW],
      [HALF_LEN, -halfGoalW],
      [HALF_LEN, halfGoalW],
    ];

    for (const [px, pz] of posts) {
      if (this.ballPos.y < GOAL_HEIGHT + BALL_RADIUS) {
        const dx = this.ballPos.x - px;
        const dz = this.ballPos.z - pz;
        const dist = Math.hypot(dx, dz);
        const minR = BALL_RADIUS + 0.09;
        if (dist < minR && dist > 0.0001) {
          const nx = dx / dist;
          const nz = dz / dist;
          this.ballPos.x = px + nx * minR;
          this.ballPos.z = pz + nz * minR;
          const dot = this.ballVel.x * nx + this.ballVel.z * nz;
          if (dot < 0) {
            this.ballVel.x -= 1.75 * dot * nx;
            this.ballVel.z -= 1.75 * dot * nz;
            this.hitstopTimer = 0.045;
            this.shakeIntensity = 0.4;
            soundEngine.playPostClang();
          }
        }
      }
    }

    // Crossbar collision
    if (Math.abs(this.ballPos.z) < halfGoalW) {
      for (const gx of [-HALF_LEN, HALF_LEN]) {
        const dx = this.ballPos.x - gx;
        const dy = this.ballPos.y - GOAL_HEIGHT;
        const dist = Math.hypot(dx, dy);
        const minR = BALL_RADIUS + 0.09;
        if (dist < minR && dist > 0.0001) {
          const nx = dx / dist;
          const ny = dy / dist;
          this.ballPos.x = gx + nx * minR;
          this.ballPos.y = GOAL_HEIGHT + ny * minR;
          const dot = this.ballVel.x * nx + this.ballVel.y * ny;
          if (dot < 0) {
            this.ballVel.x -= 1.75 * dot * nx;
            this.ballVel.y -= 1.75 * dot * ny;
            this.hitstopTimer = 0.045;
            this.shakeIntensity = 0.4;
            soundEngine.playPostClang();
          }
        }
      }
    }
  }

  private checkGoalAndBoundaries(): boolean {
    const halfGoalW = GOAL_WIDTH / 2 - 0.1;

    // Goal scored!
    if (
      Math.abs(this.ballPos.x) > HALF_LEN + BALL_RADIUS * 0.45 &&
      Math.abs(this.ballPos.z) < halfGoalW &&
      this.ballPos.y < GOAL_HEIGHT
    ) {
      const scoringTeam: 'home' | 'away' = this.ballPos.x > 0 ? 'home' : 'away';
      // In VS Attack, clearances into the unguarded home goal end the chance instead of awarding a goal
      if (this.mode === 'vs_attack' && scoringTeam === 'away') {
        this.setupVsChance();
        return true;
      }

      const goalRig: GoalRig =
        this.ballPos.x > 0 ? this.stadium.goalRight : this.stadium.goalLeft;
      goalRig.rippleIntensity = 1.0;

      if (scoringTeam === 'home') this.stats.homeScore++;
      else this.stats.awayScore++;

      const scorerName =
        this.lastTouchPlayer && this.lastTouchPlayer.team === scoringTeam
          ? this.lastTouchPlayer.name
          : scoringTeam === 'home'
            ? this.players[5]?.name || 'Striker'
            : 'Rival';

      this.lastGoalScorer = scorerName;
      this.lastGoalTeam = scoringTeam;
      this.lastGoalMinute = Math.max(1, Math.min(90, Math.round(this.matchClockSeconds)));
      this.ballOwner = null;
      this.phase = 'goal';
      this.goalCelebrationTimer = 2.45;
      this.hitstopTimer = 0.065;
      this.shakeIntensity = 0.65;

      this.spawnParticles(this.ballPos, 48, 'confetti');
      soundEngine.playGoalCheer(scoringTeam === 'home');
      this.emitHud(true);
      return true;
    }

    // Touchlines (out for throw-in, or next chance in VS Attack)
    if (Math.abs(this.ballPos.z) > HALF_WID + 0.45) {
      if (this.mode === 'vs_attack') {
        this.setupVsChance();
        return true;
      }
      const restartZ = Math.sign(this.ballPos.z) * (HALF_WID - 0.8);
      const restartX = THREE.MathUtils.clamp(this.ballPos.x, -HALF_LEN + 3, HALF_LEN - 3);
      const restartTeam: 'home' | 'away' =
        this.lastTouchPlayer?.team === 'home' ? 'away' : 'home';

      this.ballOwner = null;
      this.ballPos.set(restartX, BALL_RADIUS, restartZ);
      this.ballVel.set(0, 0, 0);
      this.pickupLockTimer = 0.15;

      // Move nearest player of restartTeam to take throw-in
      const taker = this.findNearestOutfielder(restartTeam, this.ballPos);
      if (taker) {
        taker.pos.set(restartX, 0, restartZ + (restartZ > 0 ? 0.6 : -0.6));
        this.ballOwner = taker;
        if (restartTeam === 'home') {
          const idx = this.players.indexOf(taker);
          if (idx !== -1) this.controlledIdx = idx;
        }
      }
      soundEngine.playWhistle('kickoff');
      return true;
    }

    // Endlines outside goal (Goal Kick or Corner)
    if (Math.abs(this.ballPos.x) > HALF_LEN + 0.45) {
      if (this.mode === 'vs_attack') {
        this.setupVsChance();
        return true;
      }
      const wentOutRight = this.ballPos.x > 0;
      const defendingTeam: 'home' | 'away' = wentOutRight ? 'away' : 'home';
      const gk = this.players.find((p) => p.team === defendingTeam && p.role === 'GK');
      if (gk) {
        this.ballOwner = gk;
        this.ballPos.set(gk.pos.x, BALL_RADIUS, 0);
        this.ballVel.set(0, 0, 0);
        this.pickupLockTimer = 0.25;
      } else {
        this.resetKickoff(defendingTeam);
      }
      return true;
    }

    return false;
  }

  private findNearestOutfielder(team: 'home' | 'away', point: THREE.Vector3): SimPlayer | null {
    let best: SimPlayer | null = null;
    let bestD = Infinity;
    for (const p of this.players) {
      if (p.team !== team || p.role === 'GK') continue;
      const d = p.pos.distanceToSquared(point);
      if (d < bestD) {
        bestD = d;
        best = p;
      }
    }
    return best;
  }

  private checkBallPickup() {
    if (this.pickupLockTimer > 0) return;

    for (let i = 0; i < this.players.length; i++) {
      const p = this.players[i];
      if (p.stunTimer > 0) continue;

      const reach = p.role === 'GK' ? (p.diveTimer > 0 ? 1.55 : 1.1) : 0.96;
      const maxH = p.role === 'GK' ? 2.2 : 1.68;
      if (this.ballPos.y > maxH) continue;

      const dx = this.ballPos.x - p.pos.x;
      const dz = this.ballPos.z - p.pos.z;
      const dist = Math.hypot(dx, dz);

      if (dist < reach) {
        // Goalkeeper parry/catch on blazing shots
        const ballSpeed = this.ballVel.length();
        if (p.role === 'GK' && ballSpeed > 21 && Math.random() < 0.45) {
          // Dramatic parry rebound!
          const parryDirX = p.team === 'home' ? 1 : -1;
          this.ballVel.set(parryDirX * 8.5, 3.2, (Math.random() - 0.5) * 11);
          this.pickupLockTimer = 0.25;
          this.lastTouchPlayer = p;
          soundEngine.playKick(0.6);
          return;
        }

        this.ballOwner = p;
        this.lastTouchPlayer = p;
        this.ballVel.set(0, 0, 0);
        this.ballSpinY = 0;

        if (p.team === 'home' && p.role !== 'GK') {
          this.controlledIdx = i;
        }
        return;
      }
    }
  }

  private animateGoalCelebration(dt: number) {
    const scoringTeam = this.lastGoalTeam;
    for (const p of this.players) {
      if (p.team === scoringTeam && p.role !== 'GK') {
        p.rig.leftArm.rotation.x = -2.4;
        p.rig.rightArm.rotation.x = -2.4;
        p.rig.bodyGroup.position.y = Math.abs(Math.sin(this.elapsed * 9 + p.stridePhase)) * 0.28;
      } else {
        p.rig.leftArm.rotation.x = THREE.MathUtils.damp(p.rig.leftArm.rotation.x, 0, 8, dt);
        p.rig.rightArm.rotation.x = THREE.MathUtils.damp(p.rig.rightArm.rotation.x, 0, 8, dt);
      }
    }
  }

  private updateCamera(dt: number) {
    if (this.phase === 'goal') {
      _camGoalPos.set(
        THREE.MathUtils.clamp(this.ballPos.x * 0.65, -24, 24),
        10.5,
        19
      );
      _camGoalLook.set(this.ballPos.x, 1.2, this.ballPos.z);
    } else if (this.cameraPreset === 'dynamic') {
      const active = this.players[this.controlledIdx] || this.players[5];
      const focusX = active ? active.pos.x * 0.55 + this.ballPos.x * 0.45 : this.ballPos.x;
      const focusZ = active ? active.pos.z * 0.55 + this.ballPos.z * 0.45 : this.ballPos.z;
      _camGoalPos.set(focusX - 15.5, 11.5, focusZ * 0.72 + 12.5);
      _camGoalLook.set(focusX + 5.5, 0.8, focusZ * 0.85);
    } else {
      // Classic FC Mobile Broadcast Tele Cam
      const inBoxZoom = Math.abs(this.ballPos.x) > 20 ? 2.4 : 0;
      const bx = THREE.MathUtils.clamp(this.ballPos.x * 0.78, -22, 22);
      const bz = THREE.MathUtils.clamp(this.ballPos.z * 0.52, -11, 11);
      _camGoalPos.set(bx, 20.5 - inBoxZoom * 0.6, 29.5 + bz * 0.55 - inBoxZoom);
      _camGoalLook.set(bx * 0.96, 0.6, bz * 0.85);
    }

    this.camPos.x = THREE.MathUtils.damp(this.camPos.x, _camGoalPos.x, 5.5, dt);
    this.camPos.y = THREE.MathUtils.damp(this.camPos.y, _camGoalPos.y, 5.5, dt);
    this.camPos.z = THREE.MathUtils.damp(this.camPos.z, _camGoalPos.z, 5.5, dt);
    this.camLook.lerp(_camGoalLook, 1 - Math.exp(-7 * dt));

    // Apply decaying camera shake
    if (this.shakeIntensity > 0.005) {
      const sx = (Math.random() - 0.5) * this.shakeIntensity;
      const sy = (Math.random() - 0.5) * this.shakeIntensity;
      this.camera.position.set(this.camPos.x + sx, this.camPos.y + sy, this.camPos.z);
      this.shakeIntensity *= Math.exp(-8.5 * dt);
    } else {
      this.shakeIntensity = 0;
      this.camera.position.copy(this.camPos);
    }
    this.camera.lookAt(this.camLook);
  }

  private animateEnvironment(dt: number) {
    // Corner flag flutter
    this.stadium.cornerFlags.forEach((flag, idx) => {
      flag.rotation.y = Math.sin(this.elapsed * 5 + idx) * 0.25;
    });

    // Goal net ripple decay
    const goals = [this.stadium.goalLeft, this.stadium.goalRight];
    for (const g of goals) {
      if (g.rippleIntensity > 0.005) {
        const posAttr = g.netMesh.geometry.attributes.position as THREE.BufferAttribute;
        const arr = posAttr.array as Float32Array;
        const orig = g.netOriginalPositions;
        for (let i = 0; i < arr.length; i += 3) {
          const wave = Math.sin(orig[i] * 1.4 + this.elapsed * 18) * 0.35 * g.rippleIntensity;
          arr[i + 2] = orig[i + 2] + wave;
        }
        posAttr.needsUpdate = true;
        g.rippleIntensity *= Math.exp(-2.8 * dt);
      }
    }
  }

  private spawnParticles(origin: THREE.Vector3, count: number, kind: 'turf' | 'confetti') {
    let spawned = 0;
    for (let i = 0; i < MAX_PARTICLES && spawned < count; i++) {
      const pt = this.particles[i];
      if (!pt.active) {
        pt.active = true;
        pt.pos.copy(origin);
        pt.pos.y = Math.max(0.15, origin.y);
        if (kind === 'turf') {
          pt.vel.set(
            (Math.random() - 0.5) * 4.5,
            1.8 + Math.random() * 2.5,
            (Math.random() - 0.5) * 4.5
          );
          pt.maxLife = 0.38 + Math.random() * 0.22;
          pt.scale = 0.65 + Math.random() * 0.5;
          pt.color.setHex(Math.random() > 0.3 ? 0x22c55e : 0x5c4033);
        } else {
          pt.vel.set(
            (Math.random() - 0.5) * 14,
            5 + Math.random() * 9,
            (Math.random() - 0.5) * 14
          );
          pt.maxLife = 1.4 + Math.random() * 0.8;
          pt.scale = 1.1 + Math.random() * 0.8;
          const palette = [0xfacc15, 0x38bdf8, 0x10b981, 0xf8fafc];
          pt.color.setHex(palette[Math.floor(Math.random() * palette.length)]);
        }
        pt.life = pt.maxLife;
        pt.rot.set(Math.random() * 3, Math.random() * 3, Math.random() * 3);
        spawned++;
      }
    }
  }

  private updateParticles(dt: number) {
    let anyDirty = false;
    for (let i = 0; i < MAX_PARTICLES; i++) {
      const pt = this.particles[i];
      if (!pt.active) continue;
      anyDirty = true;
      pt.life -= dt;
      if (pt.life <= 0) {
        pt.active = false;
        _dummy.position.set(0, -50, 0);
        _dummy.scale.set(0.001, 0.001, 0.001);
        _dummy.updateMatrix();
        this.particleMesh.setMatrixAt(i, _dummy.matrix);
        continue;
      }

      pt.vel.y += -14 * dt;
      pt.pos.addScaledVector(pt.vel, dt);
      if (pt.pos.y < 0.06) {
        pt.pos.y = 0.06;
        pt.vel.y *= -0.4;
      }
      const s = pt.scale * (pt.life / pt.maxLife);
      _dummy.position.copy(pt.pos);
      _dummy.rotation.set(pt.rot.x + this.elapsed * 4, pt.rot.y + this.elapsed * 3, 0);
      _dummy.scale.set(s, s, s);
      _dummy.updateMatrix();
      this.particleMesh.setMatrixAt(i, _dummy.matrix);
      this.particleMesh.setColorAt(i, pt.color);
    }

    if (anyDirty) {
      this.particleMesh.instanceMatrix.needsUpdate = true;
      if (this.particleMesh.instanceColor) {
        this.particleMesh.instanceColor.needsUpdate = true;
      }
    }
  }

  private buildHudSnapshot(): HudSnapshot {
    const active = this.players[this.controlledIdx] || this.players[5];
    return {
      phase: this.phase,
      mode: this.mode,
      half: this.half,
      clockMinutes: Math.min(90, Math.floor(this.matchClockSeconds)),
      vsTimeLeft: Math.max(0, Math.ceil(this.vsTimeLeft)),
      homeScore: this.stats.homeScore,
      awayScore: this.stats.awayScore,
      homeShort: 'STR',
      awayShort: this.opponent.shortCode,
      activePlayerName: active ? active.name : 'Vance',
      activePlayerOvr: active ? active.ovr : 88,
      activePlayerPos: active ? active.role : 'FWD',
      activePlayerStamina: active ? active.stamina : 1,
      hasBall: Boolean(active && this.ballOwner === active),
      shotCharge: this.shotCharge,
      skillCooldown: active ? Math.min(1, active.skillCooldown / 1.25) : 0,
      lastGoalScorer: this.lastGoalScorer,
      lastGoalTeam: this.lastGoalTeam,
      lastGoalMinute: this.lastGoalMinute,
      chanceLabel: this.chanceLabel,
      stats: { ...this.stats },
      cameraPreset: this.cameraPreset,
      difficulty: this.difficulty,
      autoSwitch: this.autoSwitch,
    };
  }

  private emitHud(_immediate: boolean) {
    this.onHudUpdate(this.buildHudSnapshot());
  }

  public dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('blur', this.handleBlur);
    this.clearPlayers();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
