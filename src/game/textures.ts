import * as THREE from 'three';

export interface ProceduralTextureSet {
  stoneMap: THREE.CanvasTexture;
  stoneBump: THREE.CanvasTexture;
  woodMap: THREE.CanvasTexture;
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

  // 1. Stone / Masonry Albedo & Bump
  const [stoneCanvas, sCtx] = makeCanvas(256);
  const [bumpCanvas, bCtx] = makeCanvas(256);
  sCtx.fillStyle = '#c8c3b8';
  sCtx.fillRect(0, 0, 256, 256);
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, 256, 256);

  // Draw staggered ashlar stone blocks + mineral speckles
  const rows = 4;
  const rowH = 256 / rows;
  for (let r = 0; r < rows; r++) {
    const offset = (r % 2) * 32;
    for (let c = -1; c < 4; c++) {
      const bx = c * 64 + offset;
      const by = r * rowH;
      const shade = 185 + ((r * 17 + c * 31) % 32);
      sCtx.fillStyle = `rgb(${shade}, ${shade - 4}, ${shade - 10})`;
      sCtx.fillRect(bx + 2, by + 2, 60, rowH - 4);

      const bShade = 128 + ((r * 23 + c * 19) % 45);
      bCtx.fillStyle = `rgb(${bShade}, ${bShade}, ${bShade})`;
      bCtx.fillRect(bx + 2, by + 2, 60, rowH - 4);
    }
  }
  // Fine grain speckles
  for (let i = 0; i < 1600; i++) {
    const x = (i * 73) % 256;
    const y = (i * 137) % 256;
    const v = 130 + (i % 90);
    sCtx.fillStyle = `rgba(${v},${v - 5},${v - 10},0.16)`;
    sCtx.fillRect(x, y, 2, 2);
    bCtx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.12)' : 'rgba(0,0,0,0.15)';
    bCtx.fillRect(x, y, 2, 2);
  }

  const stoneMap = configureRepeatTexture(stoneCanvas, 2, 2, aniso, true);
  const stoneBump = configureRepeatTexture(bumpCanvas, 2, 2, aniso, false);

  // 2. Weathered Timber / Lacquered Wood
  const [woodCanvas, wCtx] = makeCanvas(256);
  wCtx.fillStyle = '#6c422c';
  wCtx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 3) {
    const v = 85 + Math.floor(Math.sin(y * 0.25) * 16 + ((y * 13) % 18));
    wCtx.fillStyle = `rgb(${v + 24}, ${v - 8}, ${v - 26})`;
    wCtx.fillRect(0, y, 256, 2);
  }
  const woodMap = configureRepeatTexture(woodCanvas, 1, 2, aniso, true);

  // 3. Carved Jade Rune Texture
  const [jadeCanvas, jCtx] = makeCanvas(256);
  jCtx.fillStyle = '#256c62';
  jCtx.fillRect(0, 0, 256, 256);
  jCtx.strokeStyle = '#9bf6df';
  jCtx.lineWidth = 4;
  jCtx.strokeRect(18, 18, 220, 220);
  jCtx.strokeRect(38, 38, 180, 180);
  jCtx.beginPath();
  jCtx.arc(128, 128, 52, 0, Math.PI * 2);
  jCtx.moveTo(128, 52);
  jCtx.lineTo(128, 204);
  jCtx.moveTo(52, 128);
  jCtx.lineTo(204, 128);
  jCtx.stroke();
  const jadeRuneMap = configureRepeatTexture(jadeCanvas, 1, 1, aniso, true);

  // 4. Radial Contact Shadow
  const [shadowCanvas, shCtx] = makeCanvas(128);
  const grad = shCtx.createRadialGradient(64, 64, 4, 64, 64, 62);
  grad.addColorStop(0, 'rgba(10, 8, 16, 0.72)');
  grad.addColorStop(0.55, 'rgba(10, 8, 16, 0.32)');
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
    jadeRuneMap,
    contactShadowMap,
    dispose: () => {
      stoneMap.dispose();
      stoneBump.dispose();
      woodMap.dispose();
      jadeRuneMap.dispose();
      contactShadowMap.dispose();
    },
  };
}
