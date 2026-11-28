import * as THREE from 'three';
import {
  GOAL_DEPTH,
  GOAL_HEIGHT,
  GOAL_WIDTH,
  PITCH_LENGTH,
  PITCH_WIDTH,
  createContactShadowTexture,
  createCrowdTexture,
  createJerseyTexture,
  createLedBoardTexture,
  createPitchTexture,
} from './textures';

export interface PlayerRig {
  root: THREE.Group;
  bodyGroup: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  headGroup: THREE.Group;
  selectionRing: THREE.Mesh;
  powerRing: THREE.Mesh;
  disposables: Array<{ dispose: () => void }>;
}

export function createPlayerRig(opts: {
  primaryColor: string;
  secondaryColor: string;
  shortsColor: string;
  skinColor: string;
  hairColor: string;
  number: number;
  shadowTex: THREE.Texture;
  castShadow: boolean;
}): PlayerRig {
  const disposables: Array<{ dispose: () => void }> = [];
  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  const jerseyTex = createJerseyTexture(opts.primaryColor, opts.secondaryColor, opts.number);
  disposables.push(jerseyTex);

  const jerseyMat = new THREE.MeshStandardMaterial({
    map: jerseyTex,
    roughness: 0.84,
    metalness: 0.04,
  });
  const shortsMat = new THREE.MeshStandardMaterial({
    color: opts.shortsColor,
    roughness: 0.88,
    metalness: 0.02,
  });
  const skinMat = new THREE.MeshStandardMaterial({
    color: opts.skinColor,
    roughness: 0.68,
    metalness: 0.02,
  });
  const hairMat = new THREE.MeshStandardMaterial({
    color: opts.hairColor,
    roughness: 0.78,
    metalness: 0.05,
  });
  const sockMat = new THREE.MeshStandardMaterial({
    color: opts.primaryColor,
    roughness: 0.85,
    metalness: 0.05,
  });
  const bootMat = new THREE.MeshStandardMaterial({
    color: 0x111827,
    roughness: 0.34,
    metalness: 0.18,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: opts.secondaryColor,
    roughness: 0.45,
    metalness: 0.25,
  });
  disposables.push(jerseyMat, shortsMat, skinMat, hairMat, sockMat, bootMat, trimMat);

  // Contact shadow disc grounded just above pitch
  const shadowGeo = new THREE.PlaneGeometry(1.15, 1.15);
  const shadowMat = new THREE.MeshBasicMaterial({
    map: opts.shadowTex,
    transparent: true,
    depthWrite: false,
    opacity: 0.65,
  });
  const shadowDisc = new THREE.Mesh(shadowGeo, shadowMat);
  shadowDisc.rotation.x = -Math.PI / 2;
  shadowDisc.position.y = 0.025;
  root.add(shadowDisc);
  disposables.push(shadowGeo, shadowMat);

  // Active player selection ring
  const ringGeo = new THREE.RingGeometry(0.55, 0.7, 32);
  const ringMat = new THREE.MeshBasicMaterial({
    color: 0xfacc15,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.9,
    depthWrite: false,
  });
  const selectionRing = new THREE.Mesh(ringGeo, ringMat);
  selectionRing.rotation.x = -Math.PI / 2;
  selectionRing.position.y = 0.032;
  selectionRing.visible = false;
  root.add(selectionRing);
  disposables.push(ringGeo, ringMat);

  // Shot power / tackle indicator ring
  const powerGeo = new THREE.RingGeometry(0.73, 0.88, 32);
  const powerMat = new THREE.MeshBasicMaterial({
    color: 0xef4444,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.85,
    depthWrite: false,
  });
  const powerRing = new THREE.Mesh(powerGeo, powerMat);
  powerRing.rotation.x = -Math.PI / 2;
  powerRing.position.y = 0.035;
  powerRing.visible = false;
  root.add(powerRing);
  disposables.push(powerGeo, powerMat);

  // 1. Hips / Shorts pelvis
  const pelvisGeo = new THREE.BoxGeometry(0.46, 0.24, 0.28);
  const pelvis = new THREE.Mesh(pelvisGeo, shortsMat);
  pelvis.position.y = 0.84;
  pelvis.castShadow = opts.castShadow;
  bodyGroup.add(pelvis);
  disposables.push(pelvisGeo);

  // 2. Torso Jersey (slightly tapered athletic chest)
  const torsoGeo = new THREE.CylinderGeometry(0.26, 0.22, 0.56, 12);
  const torso = new THREE.Mesh(torsoGeo, jerseyMat);
  torso.scale.set(1, 1, 0.68);
  torso.position.y = 1.21;
  torso.castShadow = opts.castShadow;
  bodyGroup.add(torso);
  disposables.push(torsoGeo);

  // 3. Collar & Shoulder Trim Accent
  const collarGeo = new THREE.TorusGeometry(0.11, 0.025, 8, 16);
  const collar = new THREE.Mesh(collarGeo, trimMat);
  collar.rotation.x = Math.PI / 2;
  collar.position.y = 1.49;
  bodyGroup.add(collar);
  disposables.push(collarGeo);

  // 4. Head & Hair Group
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 1.54, 0);
  bodyGroup.add(headGroup);

  const neckGeo = new THREE.CylinderGeometry(0.065, 0.075, 0.1, 8);
  const neck = new THREE.Mesh(neckGeo, skinMat);
  neck.position.y = 0.03;
  headGroup.add(neck);

  const headGeo = new THREE.SphereGeometry(0.155, 14, 12);
  const head = new THREE.Mesh(headGeo, skinMat);
  head.position.y = 0.18;
  head.castShadow = opts.castShadow;
  headGroup.add(head);

  const hairGeo = new THREE.SphereGeometry(0.163, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.58);
  const hair = new THREE.Mesh(hairGeo, hairMat);
  hair.position.set(0, 0.2, -0.015);
  hair.rotation.x = -0.18;
  headGroup.add(hair);
  disposables.push(neckGeo, headGeo, hairGeo);

  // 5 & 6. Articulated Legs (hip pivot at y=0.78)
  const buildLeg = (xOffset: number) => {
    const legPivot = new THREE.Group();
    legPivot.position.set(xOffset, 0.78, 0);

    const thighGeo = new THREE.CylinderGeometry(0.095, 0.078, 0.34, 10);
    const thigh = new THREE.Mesh(thighGeo, shortsMat);
    thigh.position.y = -0.16;
    thigh.castShadow = opts.castShadow;
    legPivot.add(thigh);

    const shinGeo = new THREE.CylinderGeometry(0.068, 0.056, 0.34, 10);
    const shin = new THREE.Mesh(shinGeo, sockMat);
    shin.position.y = -0.49;
    shin.castShadow = opts.castShadow;
    legPivot.add(shin);

    const bootGeo = new THREE.BoxGeometry(0.12, 0.09, 0.24);
    const boot = new THREE.Mesh(bootGeo, bootMat);
    boot.position.set(0, -0.71, 0.045);
    boot.castShadow = opts.castShadow;
    legPivot.add(boot);

    const soleGeo = new THREE.BoxGeometry(0.125, 0.025, 0.25);
    const sole = new THREE.Mesh(soleGeo, trimMat);
    sole.position.set(0, -0.765, 0.045);
    legPivot.add(sole);

    disposables.push(thighGeo, shinGeo, bootGeo, soleGeo);
    return legPivot;
  };

  const leftLeg = buildLeg(-0.13);
  const rightLeg = buildLeg(0.13);
  bodyGroup.add(leftLeg, rightLeg);

  // 7 & 8. Articulated Arms (shoulder pivot at y=1.42)
  const buildArm = (xOffset: number) => {
    const armPivot = new THREE.Group();
    armPivot.position.set(xOffset, 1.42, 0);

    const sleeveGeo = new THREE.CylinderGeometry(0.072, 0.064, 0.22, 8);
    const sleeve = new THREE.Mesh(sleeveGeo, jerseyMat);
    sleeve.position.y = -0.11;
    sleeve.castShadow = opts.castShadow;
    armPivot.add(sleeve);

    const forearmGeo = new THREE.CylinderGeometry(0.055, 0.045, 0.28, 8);
    const forearm = new THREE.Mesh(forearmGeo, skinMat);
    forearm.position.y = -0.34;
    armPivot.add(forearm);

    disposables.push(sleeveGeo, forearmGeo);
    return armPivot;
  };

  const leftArm = buildArm(-0.29);
  const rightArm = buildArm(0.29);
  bodyGroup.add(leftArm, rightArm);

  return {
    root,
    bodyGroup,
    leftLeg,
    rightLeg,
    leftArm,
    rightArm,
    headGroup,
    selectionRing,
    powerRing,
    disposables,
  };
}

export interface GoalRig {
  group: THREE.Group;
  netMesh: THREE.Mesh;
  netOriginalPositions: Float32Array;
  rippleIntensity: number;
}

export function createGoalModel(facingSign: 1 | -1): GoalRig {
  const group = new THREE.Group();
  const postMat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    roughness: 0.25,
    metalness: 0.65,
  });

  const postR = 0.08;
  const halfW = GOAL_WIDTH / 2;

  const postGeo = new THREE.CylinderGeometry(postR, postR, GOAL_HEIGHT, 12);
  const leftPost = new THREE.Mesh(postGeo, postMat);
  leftPost.position.set(0, GOAL_HEIGHT / 2, -halfW);
  leftPost.castShadow = true;

  const rightPost = new THREE.Mesh(postGeo, postMat);
  rightPost.position.set(0, GOAL_HEIGHT / 2, halfW);
  rightPost.castShadow = true;

  const crossbarGeo = new THREE.CylinderGeometry(postR, postR, GOAL_WIDTH + postR * 2, 12);
  const crossbar = new THREE.Mesh(crossbarGeo, postMat);
  crossbar.rotation.x = Math.PI / 2;
  crossbar.position.set(0, GOAL_HEIGHT, 0);
  crossbar.castShadow = true;

  // Back support stanchions
  const depth = GOAL_DEPTH * facingSign;
  const backPostGeo = new THREE.CylinderGeometry(0.05, 0.05, GOAL_HEIGHT, 8);
  const backL = new THREE.Mesh(backPostGeo, postMat);
  backL.position.set(depth, GOAL_HEIGHT / 2, -halfW);
  const backR = new THREE.Mesh(backPostGeo, postMat);
  backR.position.set(depth, GOAL_HEIGHT / 2, halfW);

  const sideTopGeo = new THREE.CylinderGeometry(0.045, 0.045, GOAL_DEPTH, 8);
  const sideTopL = new THREE.Mesh(sideTopGeo, postMat);
  sideTopL.rotation.z = Math.PI / 2;
  sideTopL.position.set(depth / 2, GOAL_HEIGHT, -halfW);
  const sideTopR = new THREE.Mesh(sideTopGeo, postMat);
  sideTopR.rotation.z = Math.PI / 2;
  sideTopR.position.set(depth / 2, GOAL_HEIGHT, halfW);

  const backCrossGeo = new THREE.CylinderGeometry(0.045, 0.045, GOAL_WIDTH, 8);
  const backCross = new THREE.Mesh(backCrossGeo, postMat);
  backCross.rotation.x = Math.PI / 2;
  backCross.position.set(depth, 0.05, 0);

  // Woven net back plane (subdivided for goal ripple!)
  const netGeo = new THREE.PlaneGeometry(GOAL_WIDTH, GOAL_HEIGHT, 18, 10);
  const netMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    wireframe: true,
    transparent: true,
    opacity: 0.42,
    side: THREE.DoubleSide,
  });
  const netMesh = new THREE.Mesh(netGeo, netMat);
  netMesh.rotation.y = Math.PI / 2;
  netMesh.position.set(depth, GOAL_HEIGHT / 2, 0);

  const netOriginalPositions = new Float32Array(
    (netGeo.attributes.position.array as Float32Array).length
  );
  netOriginalPositions.set(netGeo.attributes.position.array as Float32Array);

  // Side & roof net planes
  const sideNetGeo = new THREE.PlaneGeometry(GOAL_DEPTH, GOAL_HEIGHT, 6, 8);
  const sideNetL = new THREE.Mesh(sideNetGeo, netMat);
  sideNetL.position.set(depth / 2, GOAL_HEIGHT / 2, -halfW);
  const sideNetR = new THREE.Mesh(sideNetGeo, netMat);
  sideNetR.position.set(depth / 2, GOAL_HEIGHT / 2, halfW);

  const roofNetGeo = new THREE.PlaneGeometry(GOAL_DEPTH, GOAL_WIDTH, 6, 14);
  const roofNet = new THREE.Mesh(roofNetGeo, netMat);
  roofNet.rotation.x = Math.PI / 2;
  roofNet.position.set(depth / 2, GOAL_HEIGHT, 0);

  group.add(
    leftPost,
    rightPost,
    crossbar,
    backL,
    backR,
    sideTopL,
    sideTopR,
    backCross,
    netMesh,
    sideNetL,
    sideNetR,
    roofNet
  );

  return {
    group,
    netMesh,
    netOriginalPositions,
    rippleIntensity: 0,
  };
}

export interface StadiumRig {
  group: THREE.Group;
  cornerFlags: THREE.Mesh[];
  goalLeft: GoalRig;
  goalRight: GoalRig;
  shadowTex: THREE.Texture;
}

export function createStadium(maxAnisotropy: number): StadiumRig {
  const group = new THREE.Group();
  const shadowTex = createContactShadowTexture();

  // Outer stadium plaza ground so there is never an empty void
  const outerGeo = new THREE.PlaneGeometry(360, 360);
  const outerMat = new THREE.MeshStandardMaterial({
    color: 0x0b1322,
    roughness: 0.95,
    metalness: 0.05,
  });
  const outerGround = new THREE.Mesh(outerGeo, outerMat);
  outerGround.rotation.x = -Math.PI / 2;
  outerGround.position.y = -0.08;
  outerGround.receiveShadow = true;
  group.add(outerGround);

  // Athletic track apron surrounding pitch
  const apronGeo = new THREE.PlaneGeometry(PITCH_LENGTH + 14, PITCH_WIDTH + 12);
  const apronMat = new THREE.MeshStandardMaterial({
    color: 0x162436,
    roughness: 0.9,
    metalness: 0.05,
  });
  const apron = new THREE.Mesh(apronGeo, apronMat);
  apron.rotation.x = -Math.PI / 2;
  apron.position.y = -0.02;
  apron.receiveShadow = true;
  group.add(apron);

  // Main pitch turf + lines
  const pitchTex = createPitchTexture(maxAnisotropy);
  const pitchGeo = new THREE.PlaneGeometry(PITCH_LENGTH + 4.8, PITCH_WIDTH + 4.4);
  const pitchMat = new THREE.MeshStandardMaterial({
    map: pitchTex,
    roughness: 0.88,
    metalness: 0.02,
  });
  const pitch = new THREE.Mesh(pitchGeo, pitchMat);
  pitch.rotation.x = -Math.PI / 2;
  pitch.position.y = 0;
  pitch.receiveShadow = true;
  group.add(pitch);

  // Perimeter LED ad boards
  const ledTex = createLedBoardTexture(maxAnisotropy);
  const ledMat = new THREE.MeshStandardMaterial({
    map: ledTex,
    emissive: 0xffffff,
    emissiveMap: ledTex,
    emissiveIntensity: 0.35,
    roughness: 0.4,
    metalness: 0.2,
  });

  const longBoardGeo = new THREE.BoxGeometry(PITCH_LENGTH + 6, 1.05, 0.35);
  const northBoard = new THREE.Mesh(longBoardGeo, ledMat);
  northBoard.position.set(0, 0.52, -(PITCH_WIDTH / 2 + 3.2));
  const southBoard = new THREE.Mesh(longBoardGeo, ledMat);
  southBoard.position.set(0, 0.52, PITCH_WIDTH / 2 + 3.2);
  group.add(northBoard, southBoard);

  const shortBoardGeo = new THREE.BoxGeometry(0.35, 1.05, PITCH_WIDTH + 6);
  const westBoard = new THREE.Mesh(shortBoardGeo, ledMat);
  westBoard.position.set(-(PITCH_LENGTH / 2 + 3.4), 0.52, 0);
  const eastBoard = new THREE.Mesh(shortBoardGeo, ledMat);
  eastBoard.position.set(PITCH_LENGTH / 2 + 3.4, 0.52, 0);
  group.add(westBoard, eastBoard);

  // Goals at -PITCH_LENGTH/2 and +PITCH_LENGTH/2
  const goalLeft = createGoalModel(-1);
  goalLeft.group.position.set(-PITCH_LENGTH / 2, 0, 0);
  const goalRight = createGoalModel(1);
  goalRight.group.position.set(PITCH_LENGTH / 2, 0, 0);
  group.add(goalLeft.group, goalRight.group);

  // Corner flags
  const cornerFlags: THREE.Mesh[] = [];
  const poleGeo = new THREE.CylinderGeometry(0.035, 0.035, 1.4, 8);
  const poleMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.4 });
  const flagGeo = new THREE.PlaneGeometry(0.42, 0.28, 4, 2);
  const flagMat = new THREE.MeshStandardMaterial({
    color: 0xef4444,
    side: THREE.DoubleSide,
    roughness: 0.7,
  });

  const cornerCoords: [number, number][] = [
    [-PITCH_LENGTH / 2, -PITCH_WIDTH / 2],
    [PITCH_LENGTH / 2, -PITCH_WIDTH / 2],
    [-PITCH_LENGTH / 2, PITCH_WIDTH / 2],
    [PITCH_LENGTH / 2, PITCH_WIDTH / 2],
  ];
  cornerCoords.forEach(([cx, cz]) => {
    const pole = new THREE.Mesh(poleGeo, poleMat);
    pole.position.set(cx, 0.7, cz);
    const flag = new THREE.Mesh(flagGeo, flagMat);
    flag.position.set(cx + 0.21, 1.25, cz);
    group.add(pole, flag);
    cornerFlags.push(flag);
  });

  // Stadium grandstands & roof canopies (4 sides)
  const crowdTex = createCrowdTexture(maxAnisotropy);
  const crowdMat = new THREE.MeshStandardMaterial({
    map: crowdTex,
    roughness: 0.9,
    metalness: 0.05,
  });
  const concreteMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.85,
    metalness: 0.15,
  });
  const canopyMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    roughness: 0.5,
    metalness: 0.45,
  });

  const buildStand = (
    length: number,
    depth: number,
    height: number,
    px: number,
    pz: number,
    rotY: number
  ) => {
    const stand = new THREE.Group();
    // Sloped crowd tier
    const tierGeo = new THREE.BoxGeometry(length, height, depth);
    const tier = new THREE.Mesh(tierGeo, crowdMat);
    tier.position.set(0, height * 0.45, 0);
    tier.rotation.x = 0.36;
    stand.add(tier);

    // Back facade wall
    const wallGeo = new THREE.BoxGeometry(length + 2, height + 3, 1.6);
    const wall = new THREE.Mesh(wallGeo, concreteMat);
    wall.position.set(0, (height + 3) / 2, -depth * 0.48);
    stand.add(wall);

    // Overhead cantilever roof canopy
    const roofGeo = new THREE.BoxGeometry(length + 3, 0.8, depth * 0.95);
    const roof = new THREE.Mesh(roofGeo, canopyMat);
    roof.position.set(0, height + 4.2, -depth * 0.05);
    roof.rotation.x = 0.08;
    stand.add(roof);

    stand.position.set(px, 0, pz);
    stand.rotation.y = rotY;
    group.add(stand);
  };

  buildStand(PITCH_LENGTH + 18, 16, 10, 0, -(PITCH_WIDTH / 2 + 13), 0);
  buildStand(PITCH_LENGTH + 18, 16, 10, 0, PITCH_WIDTH / 2 + 13, Math.PI);
  buildStand(PITCH_WIDTH + 14, 15, 9.5, -(PITCH_LENGTH / 2 + 13), 0, Math.PI / 2);
  buildStand(PITCH_WIDTH + 14, 15, 9.5, PITCH_LENGTH / 2 + 13, 0, -Math.PI / 2);

  // 4 Floodlight Pylons in stadium corners
  const pylonMat = new THREE.MeshStandardMaterial({
    color: 0x334155,
    roughness: 0.45,
    metalness: 0.7,
  });
  const lampMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0xfff7ed,
    emissiveIntensity: 2.2,
    roughness: 0.2,
  });
  const pylonGeo = new THREE.CylinderGeometry(0.45, 0.75, 28, 10);
  const bankGeo = new THREE.BoxGeometry(5.5, 2.4, 0.7);

  const pylonCoords: [number, number][] = [
    [-42, -31],
    [42, -31],
    [-42, 31],
    [42, 31],
  ];
  pylonCoords.forEach(([px, pz]) => {
    const pylonGroup = new THREE.Group();
    const pole = new THREE.Mesh(pylonGeo, pylonMat);
    pole.position.y = 14;
    const bank = new THREE.Mesh(bankGeo, lampMat);
    bank.position.y = 27.5;
    bank.lookAt(0, 0, 0);
    pylonGroup.add(pole, bank);
    pylonGroup.position.set(px, 0, pz);
    pylonGroup.lookAt(0, 0, 0);
    group.add(pylonGroup);
  });

  return {
    group,
    cornerFlags,
    goalLeft,
    goalRight,
    shadowTex,
  };
}
