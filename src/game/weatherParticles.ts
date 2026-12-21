import * as THREE from 'three';
import type { AtmosphereState } from './atmosphere';

export interface WeatherParticlesSystem {
  group: THREE.Group;
  update: (
    dt: number,
    playerX: number,
    playerY: number,
    playerZ: number,
    atmo: AtmosphereState,
    brightnessScale: number
  ) => void;
  dispose: () => void;
}

const PARTICLE_COUNT = 260;

/**
 * Lightweight zero-allocation regional weather particle field anchored around the pilgrim
 * (plum petals, spirit rain, abyssal ash/embers, cosmic star dust).
 */
export function createWeatherParticles(): WeatherParticlesSystem {
  const group = new THREE.Group();
  const positions = new Float32Array(PARTICLE_COUNT * 3);
  const speeds = new Float32Array(PARTICLE_COUNT);
  for (let i = 0; i < PARTICLE_COUNT; i++) {
    positions[i * 3] = (Math.random() - 0.5) * 64;
    positions[i * 3 + 1] = Math.random() * 28;
    positions[i * 3 + 2] = (Math.random() - 0.5) * 64;
    speeds[i] = 0.75 + Math.random() * 0.75;
  }
  const geo = new THREE.BufferGeometry();
  const posAttr = new THREE.BufferAttribute(positions, 3);
  geo.setAttribute('position', posAttr);

  // Procedural soft circular glow sprite so particles never render as hard squares
  let spriteTex: THREE.CanvasTexture | null = null;
  if (typeof document !== 'undefined') {
    const c = document.createElement('canvas');
    c.width = 64;
    c.height = 64;
    const ctx = c.getContext('2d');
    if (ctx) {
      const grad = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
      grad.addColorStop(0.0, 'rgba(255,255,255,1.0)');
      grad.addColorStop(0.32, 'rgba(255,255,255,0.72)');
      grad.addColorStop(0.7, 'rgba(255,255,255,0.18)');
      grad.addColorStop(1.0, 'rgba(255,255,255,0.0)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 64, 64);
      spriteTex = new THREE.CanvasTexture(c);
    }
  }

  const mat = new THREE.PointsMaterial({
    color: 0xffd5e1,
    size: 0.56,
    map: spriteTex ?? undefined,
    alphaTest: 0.01,
    transparent: true,
    opacity: 0.5,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const pts = new THREE.Points(geo, mat);
  pts.frustumCulled = false;
  group.add(pts);

  function update(
    dt: number,
    playerX: number,
    playerY: number,
    playerZ: number,
    atmo: AtmosphereState,
    brightnessScale: number
  ) {
    pts.position.set(playerX, playerY - 2, playerZ);
    const isRain = atmo.weather === 'spirit_rain';
    const isEmber = atmo.weather === 'ember_drift';
    const isStar = atmo.weather === 'star_dust';
    const isPetal = atmo.weather === 'petal_drift';
    const isAurora = atmo.weather === 'void_aurora';
    const isThunder = atmo.weather === 'thunder_arc';
    const isLotus = atmo.weather === 'lotus_drift';

    if (isRain) {
      mat.color.setHex(0xbdeef5);
      mat.size = 0.28;
    } else if (isEmber) {
      mat.color.setHex(0xff8c66);
      mat.size = 0.36;
    } else if (isStar) {
      mat.color.setHex(0xbfefff);
      mat.size = 0.44;
    } else if (isAurora) {
      mat.color.setHex(0x67e8f9);
      mat.size = 0.56;
    } else if (isThunder) {
      mat.color.setHex(0xc4b5fd);
      mat.size = 0.38;
    } else if (isLotus) {
      mat.color.setHex(0xa8ffea);
      mat.size = 0.52;
    } else if (isPetal) {
      mat.color.setHex(0xffcddb);
      mat.size = 0.48;
    } else {
      mat.color.setHex(0xe8f5f0);
      mat.size = 0.35;
    }

    mat.opacity = Math.min(0.78, atmo.weatherIntensity * 0.65 * brightnessScale);

    const fallVel = isRain ? -14.5 : isEmber ? 2.1 : isThunder ? -3.8 : isLotus ? 0.65 : isAurora ? 0.45 : isStar ? -0.45 : -2.2;
    const windScale = isRain ? 4.8 : isThunder ? 5.2 : 3.2;

    for (let i = 0; i < PARTICLE_COUNT; i++) {
      const idx = i * 3;
      const sp = speeds[i];
      let x = positions[idx] + atmo.windX * windScale * dt * sp;
      let y = positions[idx + 1] + fallVel * dt * sp;
      let z = positions[idx + 2] + atmo.windZ * windScale * dt * sp;

      if (x > 32) x -= 64;
      if (x < -32) x += 64;
      if (z > 32) z -= 64;
      if (z < -32) z += 64;
      if (y < 0) y += 28;
      if (y > 28) y -= 28;

      positions[idx] = x;
      positions[idx + 1] = y;
      positions[idx + 2] = z;
    }
    posAttr.needsUpdate = true;
  }

  return {
    group,
    update,
    dispose: () => {
      geo.dispose();
      mat.dispose();
      spriteTex?.dispose();
    },
  };
}
