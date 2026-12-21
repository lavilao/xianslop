import * as THREE from 'three';

export interface ProceduralTextureSet {
  stoneMap: THREE.CanvasTexture;
  stoneBump: THREE.CanvasTexture;
  woodMap: THREE.CanvasTexture;
  plasterMap: THREE.CanvasTexture;
  barkMap: THREE.CanvasTexture;
  barkBump: THREE.CanvasTexture;
  roofTileMap: THREE.CanvasTexture;
  roofTileBump: THREE.CanvasTexture;
  scaleBump: THREE.CanvasTexture;
  silkBrocadeMap: THREE.CanvasTexture;
  jadeRuneMap: THREE.CanvasTexture;
  contactShadowMap: THREE.CanvasTexture;
  dispose: () => void;
}

function makeCanvas(size = 256): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

function configureRepeatTexture(
  canvas: HTMLCanvasElement,
  repeatX: number,
  repeatY: number,
  anisotropy: number,
  isColor: boolean
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = anisotropy;
  if (isColor) {
    tex.colorSpace = THREE.SRGBColorSpace;
  }
  tex.needsUpdate = true;
  return tex;
}

export function createProceduralTextures(maxAnisotropy: number): ProceduralTextureSet {
  const aniso = Math.max(1, Math.min(8, maxAnisotropy));

  // 1. Stone / Ashlar Masonry Albedo & Chiseled Bump
  const [stoneCanvas, sCtx] = makeCanvas(256);
  const [bumpCanvas, bCtx] = makeCanvas(256);
  sCtx.fillStyle = '#9a9488';
  sCtx.fillRect(0, 0, 256, 256);
  bCtx.fillStyle = '#484848';
  bCtx.fillRect(0, 0, 256, 256);

  const rows = 4;
  const rowH = 256 / rows;
  for (let r = 0; r < rows; r++) {
    const offset = (r % 2) * 32;
    for (let c = -1; c < 5; c++) {
      const bx = c * 64 + offset;
      const by = r * rowH;
      const shade = 186 + ((r * 17 + c * 31) % 30);
      const grad = sCtx.createLinearGradient(bx, by, bx, by + rowH);
      grad.addColorStop(0, `rgb(${shade + 10}, ${shade + 6}, ${shade})`);
      grad.addColorStop(1, `rgb(${shade - 14}, ${shade - 18}, ${shade - 22})`);
      sCtx.fillStyle = grad;
      sCtx.fillRect(bx + 2, by + 2, 60, rowH - 4);
      sCtx.strokeStyle = 'rgba(255,250,240,0.22)';
      sCtx.lineWidth = 1;
      sCtx.strokeRect(bx + 3, by + 3, 58, rowH - 6);

      const bShade = 148 + ((r * 23 + c * 19) % 44);
      bCtx.fillStyle = `rgb(${bShade}, ${bShade}, ${bShade})`;
      bCtx.fillRect(bx + 2, by + 2, 60, rowH - 4);
    }
  }
  for (let i = 0; i < 2000; i++) {
    const x = (i * 73) % 256;
    const y = (i * 137) % 256;
    const v = 128 + (i % 96);
    sCtx.fillStyle = `rgba(${v},${v - 5},${v - 10},0.16)`;
    sCtx.fillRect(x, y, 2, 2);
    bCtx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.14)' : 'rgba(0,0,0,0.18)';
    bCtx.fillRect(x, y, 2, 2);
  }
  const stoneMap = configureRepeatTexture(stoneCanvas, 2, 2, aniso, true);
  const stoneBump = configureRepeatTexture(bumpCanvas, 2, 2, aniso, false);

  // 2. Weathered Lacquered Timber Planks
  const [woodCanvas, wCtx] = makeCanvas(256);
  wCtx.fillStyle = '#5c3420';
  wCtx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 3) {
    const v = 86 + Math.floor(Math.sin(y * 0.25) * 18 + ((y * 13) % 20));
    wCtx.fillStyle = `rgb(${v + 28}, ${v - 6}, ${v - 26})`;
    wCtx.fillRect(0, y, 256, 2);
  }
  for (let p = 0; p < 256; p += 32) {
    wCtx.fillStyle = 'rgba(24, 12, 6, 0.55)';
    wCtx.fillRect(0, p, 256, 2);
    wCtx.fillStyle = 'rgba(255, 210, 165, 0.08)';
    wCtx.fillRect(0, p + 2, 256, 1);
  }
  const woodMap = configureRepeatTexture(woodCanvas, 1, 2, aniso, true);

  // 3. Weathered Lime Plaster Wall
  const [plasterCanvas, pCtx] = makeCanvas(256);
  const plGrad = pCtx.createLinearGradient(0, 0, 0, 256);
  plGrad.addColorStop(0, '#eee4d2');
  plGrad.addColorStop(0.75, '#e2d4bc');
  plGrad.addColorStop(1, '#c3b297');
  pCtx.fillStyle = plGrad;
  pCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 900; i++) {
    const x = (i * 89) % 256;
    const y = (i * 47) % 256;
    const a = 0.04 + (i % 5) * 0.015;
    pCtx.fillStyle = i % 3 === 0 ? `rgba(92,76,58,${a})` : `rgba(255,248,234,${a})`;
    pCtx.fillRect(x, y, 6 + (i % 8), 2);
  }
  const plasterMap = configureRepeatTexture(plasterCanvas, 1, 1, aniso, true);

  // 4. Gnarled Pine / Plum Bark Albedo & Bump
  const [barkCanvas, bkCtx] = makeCanvas(256);
  const [barkBumpCanvas, bkbCtx] = makeCanvas(256);
  bkCtx.fillStyle = '#3d2a1f';
  bkCtx.fillRect(0, 0, 256, 256);
  bkbCtx.fillStyle = '#606060';
  bkbCtx.fillRect(0, 0, 256, 256);
  for (let x = 0; x < 256; x += 6) {
    const wobble = Math.sin(x * 0.14) * 4;
    const shade = 52 + ((x * 23) % 38);
    bkCtx.fillStyle = `rgb(${shade + 14}, ${shade - 4}, ${shade - 16})`;
    bkCtx.fillRect(x + wobble * 0.3, 0, 4, 256);
    bkbCtx.fillStyle = x % 12 === 0 ? '#d8d8d8' : '#3a3a3a';
    bkbCtx.fillRect(x, 0, 4, 256);
  }
  for (let y = 0; y < 256; y += 14) {
    bkCtx.fillStyle = 'rgba(20, 12, 8, 0.42)';
    bkCtx.fillRect((y * 19) % 210, y, 36 + (y % 24), 2);
    bkbCtx.fillStyle = '#181818';
    bkbCtx.fillRect((y * 19) % 210, y, 36 + (y % 24), 2);
  }
  const barkMap = configureRepeatTexture(barkCanvas, 1, 3, aniso, true);
  const barkBump = configureRepeatTexture(barkBumpCanvas, 1, 3, aniso, false);

  // 5. Overlapping Semi-Cylindrical Chinese Glazed Roof Tiles (Liuli Tongwa)
  const [tileCanvas, tCtx] = makeCanvas(256);
  const [tileBumpCanvas, tbCtx] = makeCanvas(256);
  tCtx.fillStyle = '#d4d8de';
  tCtx.fillRect(0, 0, 256, 256);
  tbCtx.fillStyle = '#505050';
  tbCtx.fillRect(0, 0, 256, 256);

  const cols = 12;
  const colW = 256 / cols;
  for (let c = 0; c < cols; c++) {
    const x = c * colW;
    // Cylindrical ridge highlight -> trough shadow
    const tg = tCtx.createLinearGradient(x, 0, x + colW, 0);
    tg.addColorStop(0, '#9aa3b0');
    tg.addColorStop(0.28, '#e6ecf2');
    tg.addColorStop(0.55, '#c4ccd6');
    tg.addColorStop(0.85, '#7e8896');
    tg.addColorStop(1, '#9aa3b0');
    tCtx.fillStyle = tg;
    tCtx.fillRect(x, 0, colW, 256);

    const bg = tbCtx.createLinearGradient(x, 0, x + colW, 0);
    bg.addColorStop(0, '#2a2a2a');
    bg.addColorStop(0.38, '#f0f0f0');
    bg.addColorStop(0.7, '#b0b0b0');
    bg.addColorStop(1, '#222222');
    tbCtx.fillStyle = bg;
    tbCtx.fillRect(x, 0, colW, 256);
  }
  // Horizontal overlapping tile lip shadows
  for (let y = 0; y < 256; y += 22) {
    tCtx.fillStyle = 'rgba(20, 28, 38, 0.34)';
    tCtx.fillRect(0, y, 256, 3);
    tCtx.fillStyle = 'rgba(255, 255, 255, 0.16)';
    tCtx.fillRect(0, y + 3, 256, 2);
    tbCtx.fillStyle = 'rgba(0, 0, 0, 0.55)';
    tbCtx.fillRect(0, y, 256, 3);
    tbCtx.fillStyle = 'rgba(255, 255, 255, 0.3)';
    tbCtx.fillRect(0, y + 3, 256, 2);
  }
  const roofTileMap = configureRepeatTexture(tileCanvas, 2, 1.5, aniso, true);
  const roofTileBump = configureRepeatTexture(tileBumpCanvas, 2, 1.5, aniso, false);

  // 6. Overlapping Dragon / Carp / Qilin Scales Bump Map
  const [scaleCanvas, scCtx] = makeCanvas(256);
  scCtx.fillStyle = '#383838';
  scCtx.fillRect(0, 0, 256, 256);
  const sStep = 24;
  for (let row = -1; row < 13; row++) {
    const off = (row % 2) * (sStep * 0.5);
    for (let col = -1; col < 13; col++) {
      const cx = col * sStep + off;
      const cy = row * (sStep * 0.72);
      const sg = scCtx.createRadialGradient(cx, cy - 4, 2, cx, cy, sStep * 0.62);
      sg.addColorStop(0, '#f5f5f5');
      sg.addColorStop(0.65, '#9e9e9e');
      sg.addColorStop(1, '#202020');
      scCtx.fillStyle = sg;
      scCtx.beginPath();
      scCtx.arc(cx, cy, sStep * 0.56, 0, Math.PI * 2);
      scCtx.fill();
    }
  }
  const scaleBump = configureRepeatTexture(scaleCanvas, 3, 2, aniso, false);

  // 7. Silk Cloud-Scroll Brocade (for robes, awnings & banners)
  const [silkCanvas, skCtx] = makeCanvas(256);
  skCtx.fillStyle = '#c9c2b8';
  skCtx.fillRect(0, 0, 256, 256);
  skCtx.strokeStyle = 'rgba(246, 214, 134, 0.55)';
  skCtx.lineWidth = 2.5;
  for (let row = 0; row < 4; row++) {
    for (let col = 0; col < 4; col++) {
      const cx = col * 64 + 32 + (row % 2) * 16;
      const cy = row * 64 + 32;
      skCtx.beginPath();
      skCtx.arc(cx, cy, 14, 0.2, Math.PI * 1.45);
      skCtx.stroke();
      skCtx.beginPath();
      skCtx.arc(cx + 12, cy - 6, 8, Math.PI * 0.8, Math.PI * 2.1);
      skCtx.stroke();
    }
  }
  const silkBrocadeMap = configureRepeatTexture(silkCanvas, 2, 2, aniso, true);

  // 8. Carved Nine-Ring Jiuhuan Chao Jade Rune Map
  const [jadeCanvas, jCtx] = makeCanvas(256);
  jCtx.fillStyle = '#1f5e56';
  jCtx.fillRect(0, 0, 256, 256);
  jCtx.strokeStyle = '#a2fce5';
  jCtx.lineWidth = 3.5;
  jCtx.strokeRect(14, 14, 228, 228);
  jCtx.strokeRect(28, 28, 200, 200);
  // Concentric nine-ring motif
  for (let r = 18; r <= 78; r += 15) {
    jCtx.strokeStyle = r % 30 === 0 ? '#ffe194' : '#9efbe6';
    jCtx.lineWidth = r === 78 ? 3.5 : 2;
    jCtx.beginPath();
    jCtx.arc(128, 128, r, 0, Math.PI * 2);
    jCtx.stroke();
  }
  // Cardinal & ordinal celestial ticks
  jCtx.strokeStyle = '#ffe5a3';
  jCtx.lineWidth = 2.5;
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4;
    jCtx.beginPath();
    jCtx.moveTo(128 + Math.cos(a) * 34, 128 + Math.sin(a) * 34);
    jCtx.lineTo(128 + Math.cos(a) * 92, 128 + Math.sin(a) * 92);
    jCtx.stroke();
  }
  const jadeRuneMap = configureRepeatTexture(jadeCanvas, 1, 1, aniso, true);

  // 9. Soft Radial Contact Shadow
  const [shadowCanvas, shCtx] = makeCanvas(128);
  const grad = shCtx.createRadialGradient(64, 64, 4, 64, 64, 62);
  grad.addColorStop(0, 'rgba(10, 8, 16, 0.76)');
  grad.addColorStop(0.55, 'rgba(10, 8, 16, 0.34)');
  grad.addColorStop(1, 'rgba(10, 8, 16, 0.0)');
  shCtx.fillStyle = grad;
  shCtx.fillRect(0, 0, 128, 128);
  const contactShadowMap = new THREE.CanvasTexture(shadowCanvas);
  contactShadowMap.colorSpace = THREE.SRGBColorSpace;
  contactShadowMap.needsUpdate = true;

  return {
    stoneMap,
    stoneBump,
    woodMap,
    plasterMap,
    barkMap,
    barkBump,
    roofTileMap,
    roofTileBump,
    scaleBump,
    silkBrocadeMap,
    jadeRuneMap,
    contactShadowMap,
    dispose: () => {
      stoneMap.dispose();
      stoneBump.dispose();
      woodMap.dispose();
      plasterMap.dispose();
      barkMap.dispose();
      barkBump.dispose();
      roofTileMap.dispose();
      roofTileBump.dispose();
      scaleBump.dispose();
      silkBrocadeMap.dispose();
      jadeRuneMap.dispose();
      contactShadowMap.dispose();
    },
  };
}
