import * as THREE from 'three';

/**
 * Procedural canvas textures shared across the world.
 * All textures are deterministic so the world looks identical every run.
 */

export interface TextureBundle {
  softSprite: THREE.Texture;
  hardSprite: THREE.Texture;
  noiseDetail: THREE.Texture;
  strawWeave: THREE.Texture;
  tilePattern: THREE.Texture;
  woodMap: THREE.Texture;
  contactShadowMap: THREE.Texture;
  dispose(): void;
}

function makeCanvas(size: number): { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D } {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('2D canvas unavailable');
  return { canvas, ctx };
}

function finalize(canvas: HTMLCanvasElement): THREE.Texture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 4;
  return tex;
}

/** Soft radial glow sprite for particles / soul fires / bokeh. */
function buildSoftSprite(): THREE.Texture {
  const { canvas, ctx } = makeCanvas(128);
  const g = ctx.createRadialGradient(64, 64, 2, 64, 64, 62);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.25, 'rgba(255,255,255,0.85)');
  g.addColorStop(0.55, 'rgba(255,255,255,0.28)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  return finalize(canvas);
}

/** Small hot core with tight falloff - lantern flames, clash sparks. */
function buildHardSprite(): THREE.Texture {
  const { canvas, ctx } = makeCanvas(64);
  const g = ctx.createRadialGradient(32, 32, 1, 32, 32, 30);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.4, 'rgba(255,255,255,0.9)');
  g.addColorStop(0.75, 'rgba(255,255,255,0.22)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  return finalize(canvas);
}

/** Fine grayscale noise for terrain micro detail (albedo + roughness). */
function buildNoiseDetail(): THREE.Texture {
  const { canvas, ctx } = makeCanvas(256);
  const img = ctx.createImageData(256, 256);
  let seed = 1337;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  for (let i = 0; i < 256 * 256; i++) {
    const n = 226 + rand() * 29;
    img.data[i * 4] = n;
    img.data[i * 4 + 1] = n;
    img.data[i * 4 + 2] = n;
    img.data[i * 4 + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 8;
  return tex;
}

/** Woven straw texture used on village roofs and hats. */
function buildStrawWeave(): THREE.Texture {
  const { canvas, ctx } = makeCanvas(128);
  ctx.fillStyle = '#a8895a';
  ctx.fillRect(0, 0, 128, 128);
  let seed = 9021;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  for (let y = 0; y < 128; y += 4) {
    for (let x = 0; x < 128; x += 8) {
      const l = 0.82 + rand() * 0.3;
      ctx.fillStyle = `rgb(${Math.min(255, 168 * l + 20)},${Math.min(255, 137 * l + 18)},${Math.min(255, 90 * l + 14)})`;
      ctx.fillRect(x + ((y / 4) % 2) * 4, y, 7, 3);
    }
  }
  return finalize(canvas);
}

/** Roof tile stripes for pagodas and village houses. */
function buildTilePattern(): THREE.Texture {
  const { canvas, ctx } = makeCanvas(128);
  ctx.fillStyle = '#39322c';
  ctx.fillRect(0, 0, 128, 128);
  let seed = 5150;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  for (let y = 0; y < 128; y += 10) {
    for (let x = 0; x < 128; x += 10) {
      const l = 0.85 + rand() * 0.28;
      ctx.fillStyle = `rgb(${Math.min(255, 62 * l + 12)},${Math.min(255, 55 * l + 12)},${Math.min(255, 48 * l + 12)})`;
      ctx.beginPath();
      ctx.arc(x + 5, y + 5, 5, Math.PI, 0);
      ctx.fill();
    }
  }
  return finalize(canvas);
}

/** Wood grain for the pilgrim's staff and beams. */
function buildWoodMap(): THREE.Texture {
  const { canvas, ctx } = makeCanvas(128);
  ctx.fillStyle = '#6e4f33';
  ctx.fillRect(0, 0, 128, 128);
  let seed = 7712;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  for (let y = 0; y < 128; y++) {
    const wobble = Math.sin(y * 0.22) * 3 + Math.sin(y * 0.071) * 2;
    const l = 0.85 + rand() * 0.3;
    ctx.strokeStyle = `rgba(${Math.min(255, 110 * l)},${Math.min(255, 79 * l)},${Math.min(255, 51 * l)},0.55)`;
    ctx.lineWidth = 0.8 + rand() * 1.4;
    ctx.beginPath();
    ctx.moveTo(0, y);
    for (let x = 0; x <= 128; x += 16) {
      ctx.lineTo(x, y + Math.sin(x * 0.15 + y) * 1.5 + wobble * 0.2);
    }
    ctx.stroke();
  }
  return finalize(canvas);
}

/** Soft dark blob (alpha falloff) used as the player's contact shadow. */
function buildContactShadowMap(): THREE.Texture {
  const { canvas, ctx } = makeCanvas(128);
  const g = ctx.createRadialGradient(64, 64, 4, 64, 64, 62);
  g.addColorStop(0, 'rgba(0,0,0,0.62)');
  g.addColorStop(0.5, 'rgba(0,0,0,0.28)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.NoColorSpace;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  return tex;
}

export function createProceduralTextures(): TextureBundle {
  const bundle: TextureBundle = {
    softSprite: buildSoftSprite(),
    hardSprite: buildHardSprite(),
    noiseDetail: buildNoiseDetail(),
    strawWeave: buildStrawWeave(),
    tilePattern: buildTilePattern(),
    woodMap: buildWoodMap(),
    contactShadowMap: buildContactShadowMap(),
    dispose(): void {
      bundle.softSprite.dispose();
      bundle.hardSprite.dispose();
      bundle.noiseDetail.dispose();
      bundle.strawWeave.dispose();
      bundle.tilePattern.dispose();
      bundle.woodMap.dispose();
      bundle.contactShadowMap.dispose();
    },
  };
  return bundle;
}
