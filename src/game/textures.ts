import * as THREE from 'three';

export const PITCH_LENGTH = 68; // X: -34 to +34
export const PITCH_WIDTH = 44;  // Z: -22 to +22
export const GOAL_WIDTH = 7.4;  // Z: -3.7 to +3.7
export const GOAL_HEIGHT = 2.65;
export const GOAL_DEPTH = 2.3;

export function createPitchTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 2048;
  canvas.height = 1024;
  const ctx = canvas.getContext('2d')!;

  const W = canvas.width;
  const H = canvas.height;

  // Mowed grass stripes (16 bands along X)
  const stripes = 16;
  const stripeW = W / stripes;
  for (let i = 0; i < stripes; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#1d6932' : '#24793c';
    ctx.fillRect(i * stripeW, 0, stripeW + 1, H);
  }

  // Subtle turf grain texture
  ctx.fillStyle = 'rgba(255, 255, 255, 0.025)';
  for (let i = 0; i < 18000; i++) {
    const x = Math.random() * W;
    const y = Math.random() * H;
    ctx.fillRect(x, y, 2, 1);
  }
  ctx.fillStyle = 'rgba(0, 20, 5, 0.04)';
  for (let i = 0; i < 14000; i++) {
    const x = Math.random() * W;
    const y = Math.random() * H;
    ctx.fillRect(x, y, 2, 2);
  }

  // Subtle radial vignette wear in penalty boxes & center
  const wear = (cx: number, cy: number, r: number) => {
    const g = ctx.createRadialGradient(cx, cy, 4, cx, cy, r);
    g.addColorStop(0, 'rgba(105, 95, 50, 0.14)');
    g.addColorStop(1, 'rgba(105, 95, 50, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
  };
  wear(W * 0.5, H * 0.5, 90);
  wear(120, H * 0.5, 110);
  wear(W - 120, H * 0.5, 110);

  // Pitch markings (mapped cleanly inside outer margin)
  const mx = 68; // margin px in X (corresponds to apron edge)
  const my = 48; // margin px in Z
  const pw = W - mx * 2;
  const ph = H - my * 2;

  const toX = (normX: number) => mx + ((normX + 1) * 0.5) * pw;
  const toY = (normZ: number) => my + ((normZ + 1) * 0.5) * ph;

  ctx.strokeStyle = 'rgba(248, 252, 249, 0.92)';
  ctx.lineWidth = 6;
  ctx.lineJoin = 'miter';

  // Touchlines & goal lines
  ctx.strokeRect(mx, my, pw, ph);

  // Halfway line
  ctx.beginPath();
  ctx.moveTo(W / 2, my);
  ctx.lineTo(W / 2, my + ph);
  ctx.stroke();

  // Center circle
  const circleR = (6.5 / (PITCH_WIDTH * 0.5)) * (ph * 0.5);
  ctx.beginPath();
  ctx.arc(W / 2, H / 2, circleR, 0, Math.PI * 2);
  ctx.stroke();

  // Center spot
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(W / 2, H / 2, 7, 0, Math.PI * 2);
  ctx.fill();

  // Penalty boxes (11.5m deep, 22m wide in our 68x44 pitch)
  const penDepth = (11.2 / PITCH_LENGTH) * pw;
  const penHalfH = (11.2 / PITCH_WIDTH) * ph;
  const sixDepth = (4.2 / PITCH_LENGTH) * pw;
  const sixHalfH = (5.4 / PITCH_WIDTH) * ph;
  const penSpotDist = (7.8 / PITCH_LENGTH) * pw;
  const arcR = (6.2 / PITCH_WIDTH) * ph;

  // Left penalty box
  ctx.strokeRect(mx, H / 2 - penHalfH, penDepth, penHalfH * 2);
  ctx.strokeRect(mx, H / 2 - sixHalfH, sixDepth, sixHalfH * 2);
  ctx.beginPath();
  ctx.arc(mx + penSpotDist, H / 2, 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(mx + penSpotDist, H / 2, arcR, -0.68, 0.68);
  ctx.stroke();

  // Right penalty box
  ctx.strokeRect(mx + pw - penDepth, H / 2 - penHalfH, penDepth, penHalfH * 2);
  ctx.strokeRect(mx + pw - sixDepth, H / 2 - sixHalfH, sixDepth, sixHalfH * 2);
  ctx.beginPath();
  ctx.arc(mx + pw - penSpotDist, H / 2, 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(mx + pw - penSpotDist, H / 2, arcR, Math.PI - 0.68, Math.PI + 0.68);
  ctx.stroke();

  // Corner arcs
  const cR = 26;
  const corners: [number, number, number, number][] = [
    [toX(-1), toY(-1), 0, Math.PI / 2],
    [toX(1), toY(-1), Math.PI / 2, Math.PI],
    [toX(1), toY(1), Math.PI, Math.PI * 1.5],
    [toX(-1), toY(1), Math.PI * 1.5, Math.PI * 2],
  ];
  corners.forEach(([cx, cy, a0, a1]) => {
    ctx.beginPath();
    ctx.arc(cx, cy, cR, a0, a1);
    ctx.stroke();
  });

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

export function createBallTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 0, 512, 256);

  // Subtle panel seam grid + dark pentagon motifs
  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 3;
  for (let x = 0; x <= 512; x += 64) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 256);
    ctx.stroke();
  }
  for (let y = 0; y <= 256; y += 64) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(512, y);
    ctx.stroke();
  }

  const spots = [
    [64, 64], [192, 64], [320, 64], [448, 64],
    [128, 128], [256, 128], [384, 128],
    [64, 192], [192, 192], [320, 192], [448, 192],
  ];
  spots.forEach(([cx, cy], idx) => {
    ctx.fillStyle = idx % 2 === 0 ? '#0f172a' : '#1e293b';
    ctx.beginPath();
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2 - Math.PI / 2;
      const px = cx + Math.cos(a) * 20;
      const py = cy + Math.sin(a) * 20;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = '#eab308';
    ctx.lineWidth = 2;
    ctx.stroke();
  });

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

export function createLedBoardTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 2048;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;

  const segments = [
    { bg: '#0b1326', accent: '#f59e0b', text: 'STRIKER XI FC' },
    { bg: '#064e3b', accent: '#34d399', text: 'CHAMPIONS STADIUM' },
    { bg: '#1e1b4b', accent: '#38bdf8', text: 'APEX MATCHDAY' },
    { bg: '#7f1d1d', accent: '#fbbf24', text: 'VS ATTACK LIVE' },
  ];

  const segW = canvas.width / segments.length;
  segments.forEach((seg, i) => {
    const x = i * segW;
    ctx.fillStyle = seg.bg;
    ctx.fillRect(x, 0, segW, 128);

    ctx.fillStyle = seg.accent;
    ctx.fillRect(x, 0, segW, 10);
    ctx.fillRect(x, 118, segW, 10);

    ctx.fillStyle = '#f8fafc';
    ctx.font = '800 54px "Barlow Condensed", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(seg.text, x + segW / 2, 66);
  });

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.repeat.set(3, 1);
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

export function createCrowdTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 0, 512, 256);

  const colors = ['#1e3a8a', '#f59e0b', '#e2e8f0', '#dc2626', '#10b981', '#334155', '#38bdf8'];
  // Concrete step rows + crowd dots
  for (let row = 0; row < 22; row++) {
    const y = row * 11.6;
    ctx.fillStyle = row % 2 === 0 ? '#162033' : '#1d293f';
    ctx.fillRect(0, y, 512, 11);

    for (let col = 0; col < 64; col++) {
      if (Math.random() < 0.14) continue; // occasional empty seat
      const x = col * 8 + (row % 2) * 3;
      ctx.fillStyle = colors[Math.floor(Math.random() * colors.length)];
      ctx.fillRect(x, y + 2, 5, 7);
      // tiny head
      ctx.fillStyle = '#d6a584';
      ctx.fillRect(x + 1, y, 3, 2.5);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(8, 2);
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

export function createJerseyTexture(
  primaryColor: string,
  secondaryColor: string,
  number: number
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = primaryColor;
  ctx.fillRect(0, 0, 256, 256);

  // Diagonal sash / vertical accent stripe
  ctx.fillStyle = secondaryColor;
  ctx.globalAlpha = 0.9;
  ctx.fillRect(0, 18, 256, 20);
  ctx.globalAlpha = 1;

  // Back & front squad number
  ctx.fillStyle = secondaryColor === '#ffffff' || secondaryColor === '#f8fafc' ? '#ffffff' : secondaryColor;
  ctx.strokeStyle = 'rgba(0,0,0,0.45)';
  ctx.lineWidth = 4;
  ctx.font = '800 92px "Barlow Condensed", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.strokeText(String(number), 128, 148);
  ctx.fillText(String(number), 128, 148);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createContactShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(64, 64, 6, 64, 64, 60);
  grad.addColorStop(0, 'rgba(0, 0, 0, 0.55)');
  grad.addColorStop(0.55, 'rgba(0, 0, 0, 0.25)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);

  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}
