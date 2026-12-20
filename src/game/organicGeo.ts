import * as THREE from 'three';

/**
 * Deterministic 3D trigonometric pseudo-noise for organic sculpting (zero external deps).
 */
export function organicNoise3(x: number, y: number, z: number, seed = 1.0): number {
  const a = Math.sin(x * 1.9 + seed * 3.1) * Math.cos(y * 1.7 - seed * 1.3) * Math.sin(z * 2.1 + seed * 0.7);
  const b = Math.sin(x * 3.8 - z * 3.3 + seed * 5.7) * Math.cos(y * 4.1 + x * 2.2) * 0.5;
  const c = Math.cos(y * 7.3 + z * 6.9 - x * 5.1 + seed * 2.3) * 0.25;
  return (a + b + c) / 1.75;
}

/**
 * Accumulates organic procedural geometry (tubes, sculpted boulders, curved blades)
 * with per-vertex colors into a single clean BufferGeometry — inspired by Slopwater's craft.
 */
export class OrganicMeshBuilder {
  private positions: number[] = [];
  private colors: number[] = [];
  private indices: number[] = [];
  private vertexCount = 0;

  private _cA = new THREE.Color();
  private _cB = new THREE.Color();
  private _cMix = new THREE.Color();
  private _tangent = new THREE.Vector3();
  private _normal = new THREE.Vector3();
  private _binormal = new THREE.Vector3();
  private _upRef = new THREE.Vector3(0, 1, 0);
  private _altRef = new THREE.Vector3(1, 0, 0);
  private _p = new THREE.Vector3();

  public addTube(
    points: THREE.Vector3[],
    radiusFn: (t: number, angle: number) => number,
    colorFn: (t: number, angle: number, out: THREE.Color) => void,
    radialSegs = 8,
    capEnds = true
  ): void {
    if (points.length < 2) return;
    const rings = points.length;
    const baseIdx = this.vertexCount;

    // Parallel-transport frame along spline points so tubes never twist/pinch
    const prevNormal = new THREE.Vector3();
    for (let i = 0; i < rings; i++) {
      const t = i / (rings - 1);
      if (i === 0) {
        this._tangent.subVectors(points[1], points[0]).normalize();
      } else if (i === rings - 1) {
        this._tangent.subVectors(points[i], points[i - 1]).normalize();
      } else {
        this._tangent.subVectors(points[i + 1], points[i - 1]).normalize();
      }
      if (this._tangent.lengthSq() < 1e-6) this._tangent.set(0, 1, 0);

      if (i === 0) {
        const ref = Math.abs(this._tangent.dot(this._upRef)) > 0.92 ? this._altRef : this._upRef;
        this._binormal.crossVectors(this._tangent, ref).normalize();
        this._normal.crossVectors(this._binormal, this._tangent).normalize();
        prevNormal.copy(this._normal);
      } else {
        // Project previous normal orthogonal to new tangent
        this._normal.copy(prevNormal).addScaledVector(this._tangent, -prevNormal.dot(this._tangent));
        if (this._normal.lengthSq() < 1e-6) {
          const ref = Math.abs(this._tangent.dot(this._upRef)) > 0.92 ? this._altRef : this._upRef;
          this._normal.crossVectors(this._tangent, ref);
        }
        this._normal.normalize();
        this._binormal.crossVectors(this._tangent, this._normal).normalize();
        prevNormal.copy(this._normal);
      }

      const pt = points[i];
      for (let s = 0; s <= radialSegs; s++) {
        const angle = (s / radialSegs) * Math.PI * 2;
        const r = Math.max(0.002, radiusFn(t, angle));
        const ca = Math.cos(angle);
        const sa = Math.sin(angle);
        this._p
          .copy(pt)
          .addScaledVector(this._normal, ca * r)
          .addScaledVector(this._binormal, sa * r);
        this.positions.push(this._p.x, this._p.y, this._p.z);

        colorFn(t, angle, this._cMix);
        this.colors.push(this._cMix.r, this._cMix.g, this._cMix.b);
        this.vertexCount++;
      }
    }

    const stride = radialSegs + 1;
    for (let i = 0; i < rings - 1; i++) {
      for (let s = 0; s < radialSegs; s++) {
        const a = baseIdx + i * stride + s;
        const b = baseIdx + (i + 1) * stride + s;
        const c = baseIdx + (i + 1) * stride + (s + 1);
        const d = baseIdx + i * stride + (s + 1);
        this.indices.push(a, d, b, d, c, b);
      }
    }

    if (capEnds) {
      // Start cap
      const startCenterIdx = this.vertexCount;
      const p0 = points[0];
      colorFn(0, 0, this._cMix);
      this.positions.push(p0.x, p0.y, p0.z);
      this.colors.push(this._cMix.r, this._cMix.g, this._cMix.b);
      this.vertexCount++;
      for (let s = 0; s < radialSegs; s++) {
        this.indices.push(startCenterIdx, baseIdx + s + 1, baseIdx + s);
      }

      // End cap
      const endCenterIdx = this.vertexCount;
      const pLast = points[rings - 1];
      colorFn(1, 0, this._cMix);
      this.positions.push(pLast.x, pLast.y, pLast.z);
      this.colors.push(this._cMix.r, this._cMix.g, this._cMix.b);
      this.vertexCount++;
      const lastRingBase = baseIdx + (rings - 1) * stride;
      for (let s = 0; s < radialSegs; s++) {
        this.indices.push(endCenterIdx, lastRingBase + s, lastRingBase + s + 1);
      }
    }
  }

  public addSculptedBoulder(
    center: THREE.Vector3,
    rx: number,
    ry: number,
    rz: number,
    deformAmp: number,
    colorBottomHex: number,
    colorTopHex: number,
    detail = 2,
    seed = 1.0,
    flattenBottom = false
  ): void {
    const segW = detail <= 1 ? 10 : 16;
    const segH = detail <= 1 ? 8 : 12;
    const ico = new THREE.SphereGeometry(1, segW, segH);
    const pos = ico.attributes.position as THREE.BufferAttribute;
    const baseIdx = this.vertexCount;

    this._cA.setHex(colorBottomHex);
    this._cB.setHex(colorTopHex);

    for (let i = 0; i < pos.count; i++) {
      let x = pos.getX(i);
      let y = pos.getY(i);
      let z = pos.getZ(i);

      const n = organicNoise3(x * 1.4, y * 1.4, z * 1.4, seed);
      const disp = 1 + n * deformAmp;
      x *= rx * disp;
      y *= ry * disp;
      z *= rz * disp;

      if (flattenBottom && y < -ry * 0.35) {
        y = -ry * 0.35 + (y + ry * 0.35) * 0.2;
      }

      this.positions.push(center.x + x, center.y + y, center.z + z);

      const heightFrac = Math.max(0, Math.min(1, y / Math.max(0.01, ry * 2) + 0.5));
      const ao = 0.78 + 0.22 * Math.max(0, n * 0.5 + 0.5);
      this._cMix.copy(this._cA).lerp(this._cB, heightFrac).multiplyScalar(ao);
      this.colors.push(this._cMix.r, this._cMix.g, this._cMix.b);
      this.vertexCount++;
    }

    if (ico.index) {
      const idx = ico.index;
      for (let i = 0; i < idx.count; i++) {
        this.indices.push(baseIdx + idx.getX(i));
      }
    } else {
      for (let i = 0; i < pos.count; i++) {
        this.indices.push(baseIdx + i);
      }
    }
    ico.dispose();
  }

  public addCurvedRibOrBlade(
    points: THREE.Vector3[],
    widthFn: (t: number) => number,
    thicknessFn: (t: number) => number,
    upHint: THREE.Vector3,
    colorFn: (t: number, out: THREE.Color) => void
  ): void {
    if (points.length < 2) return;
    const rings = points.length;
    const baseIdx = this.vertexCount;
    const side = new THREE.Vector3();
    const norm = new THREE.Vector3();

    // 4-point diamond/cambered cross-section per ring for sleek curved blades/wings/eaves
    for (let i = 0; i < rings; i++) {
      const t = i / (rings - 1);
      if (i === 0) this._tangent.subVectors(points[1], points[0]).normalize();
      else if (i === rings - 1) this._tangent.subVectors(points[i], points[i - 1]).normalize();
      else this._tangent.subVectors(points[i + 1], points[i - 1]).normalize();

      side.crossVectors(this._tangent, upHint);
      if (side.lengthSq() < 1e-6) side.set(1, 0, 0);
      side.normalize();
      norm.crossVectors(side, this._tangent).normalize();

      const w = widthFn(t);
      const th = thicknessFn(t);
      const pt = points[i];
      colorFn(t, this._cMix);

      const offsets = [
        [side.x * w, side.y * w, side.z * w],
        [norm.x * th, norm.y * th, norm.z * th],
        [-side.x * w, -side.y * w, -side.z * w],
        [-norm.x * th * 0.7, -norm.y * th * 0.7, -norm.z * th * 0.7],
      ];
      for (let k = 0; k < 4; k++) {
        this.positions.push(pt.x + offsets[k][0], pt.y + offsets[k][1], pt.z + offsets[k][2]);
        const shade = k === 1 ? 1.06 : k === 3 ? 0.82 : 0.96;
        this.colors.push(this._cMix.r * shade, this._cMix.g * shade, this._cMix.b * shade);
        this.vertexCount++;
      }
    }

    for (let i = 0; i < rings - 1; i++) {
      for (let s = 0; s < 4; s++) {
        const sNext = (s + 1) % 4;
        const a = baseIdx + i * 4 + s;
        const b = baseIdx + (i + 1) * 4 + s;
        const c = baseIdx + (i + 1) * 4 + sNext;
        const d = baseIdx + i * 4 + sNext;
        this.indices.push(a, b, d, b, c, d);
      }
    }
  }

  public build(): THREE.BufferGeometry {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(this.positions, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(this.colors, 3));
    geo.setIndex(this.indices);
    geo.computeVertexNormals();
    return geo;
  }
}

/**
 * Injects Slopwater-style stratified mineral bands and soft crevice luminescence
 * onto matte rock/terrain MeshStandardMaterial (zero plastic specular).
 */
export function applyStratifiedRockShader(
  mat: THREE.MeshStandardMaterial,
  strataScale = 1.25,
  emissiveTint: THREE.ColorRepresentation = 0x102235,
  emissiveStrength = 0.08
): void {
  const tint = new THREE.Color(emissiveTint);
  mat.customProgramCacheKey = () => `strat2-${strataScale}-${tint.getHexString()}`;
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uStratScale = { value: strataScale };
    shader.uniforms.uStratTint = { value: tint };
    shader.uniforms.uStratGlow = { value: emissiveStrength };

    shader.vertexShader =
      `varying vec3 vStratWorld;\nvarying vec3 vStratWorldN;\n` +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>\nvStratWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;\nvStratWorldN = normalize(mat3(modelMatrix) * normal);`
      );

    shader.fragmentShader =
      `varying vec3 vStratWorld;\nvarying vec3 vStratWorldN;\nuniform float uStratScale;\nuniform vec3 uStratTint;\nuniform float uStratGlow;\n` +
      shader.fragmentShader
        .replace(
          '#include <color_fragment>',
          `#include <color_fragment>
          float strataWave = sin(vStratWorld.y * uStratScale + 1.65 * sin(vStratWorld.x * 0.19) + 1.15 * cos(vStratWorld.z * 0.16));
          float groundMottle = sin(vStratWorld.x * 0.28 + sin(vStratWorld.z * 0.22)) * cos(vStratWorld.z * 0.26 - cos(vStratWorld.x * 0.19));
          float slopeFactor = clamp(vStratWorldN.y * 0.5 + 0.5, 0.0, 1.0);
          float cliffShade = mix(0.74, 1.06, smoothstep(0.35, 0.92, slopeFactor));
          float fineGrain = cos(vStratWorld.y * (uStratScale * 4.8) + vStratWorld.x * 1.1 + strataWave);
          diffuseColor.rgb *= cliffShade * (0.82 + 0.11 * strataWave + 0.09 * groundMottle + 0.04 * fineGrain);`
        )
        .replace(
          '#include <emissivemap_fragment>',
          `#include <emissivemap_fragment>
          totalEmissiveRadiance += diffuseColor.rgb * uStratTint * uStratGlow;`
        );
  };
}

/**
 * Low-lying drifting mist/cloud sheet shader for riverbeds, bamboo valleys, and abyssal chasms.
 */
export function createDriftingMistMaterial(
  colorHex: number,
  opacity = 0.28,
  speed = 0.055
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: {
      uTime: { value: 0 },
      uColor: { value: new THREE.Color(colorHex) },
      uOpacity: { value: opacity },
      uSpeed: { value: speed },
      uBrightnessScale: { value: 0.8 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vWorldPos;
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uColor;
      uniform float uOpacity;
      uniform float uSpeed;
      uniform float uBrightnessScale;
      varying vec2 vUv;
      varying vec3 vWorldPos;

      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
      }
      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
          mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
          u.y
        );
      }
      float fbm(vec2 p) {
        float v = 0.0;
        float a = 0.5;
        for (int i = 0; i < 3; i++) {
          v += a * noise(p);
          p *= 2.05;
          a *= 0.5;
        }
        return v;
      }

      void main() {
        vec2 p = vWorldPos.xz * 0.032 + vec2(uTime * uSpeed, -uTime * uSpeed * 0.65);
        float w = fbm(p);
        float w2 = fbm(p * 1.8 - vec2(uTime * uSpeed * 0.5, uTime * uSpeed * 0.4));
        float mist = smoothstep(0.32, 0.78, w * 0.65 + w2 * 0.35);
        float radial = smoothstep(0.0, 0.25, vUv.x) * smoothstep(1.0, 0.75, vUv.x)
                     * smoothstep(0.0, 0.25, vUv.y) * smoothstep(1.0, 0.75, vUv.y);
        float alpha = mist * radial * uOpacity;
        gl_FragColor = vec4(uColor * (0.95 + 0.15 * uBrightnessScale), alpha);
      }
    `,
  });
}

/**
 * Injects soft atmospheric Fresnel rim luminescence onto matte organic robes,
 * Yao beasts, and Space Demon Gods — crisp readability without shiny surfaces.
 */
export function applyRimLitOrganicShader(
  mat: THREE.MeshStandardMaterial,
  rimColorHex: number,
  rimStrength = 0.38
): void {
  const rimCol = new THREE.Color(rimColorHex);
  mat.customProgramCacheKey = () => `rim-${rimCol.getHexString()}-${rimStrength.toFixed(2)}`;
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uRimColor = { value: rimCol };
    shader.uniforms.uRimStrength = { value: rimStrength };

    shader.fragmentShader =
      `uniform vec3 uRimColor;\nuniform float uRimStrength;\n` +
      shader.fragmentShader.replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
        vec3 rimN = normalize(normal);
        vec3 rimV = normalize(vViewPosition);
        float rimF = pow(1.0 - clamp(abs(dot(rimN, rimV)), 0.0, 1.0), 2.5);
        totalEmissiveRadiance += uRimColor * rimF * uRimStrength;`
      );
  };
}

/**
 * Volumetric God-Ray light shaft ShaderMaterial (soft edges, vertical fade, animated dust).
 */
export function createGodRayMaterial(
  colorHex: number,
  opacity = 0.18
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uColor: { value: new THREE.Color(colorHex) },
      uOpacity: { value: opacity },
      uBrightnessScale: { value: 0.8 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vNormalView;
      varying vec3 vViewPos;
      void main() {
        vUv = uv;
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        vViewPos = -mvPos.xyz;
        vNormalView = normalize(normalMatrix * normal);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uColor;
      uniform float uOpacity;
      uniform float uBrightnessScale;
      varying vec2 vUv;
      varying vec3 vNormalView;
      varying vec3 vViewPos;

      void main() {
        vec3 vDir = normalize(vViewPos);
        float edge = pow(abs(dot(normalize(vNormalView), vDir)), 1.75);
        float vertFade = smoothstep(0.0, 0.24, vUv.y) * smoothstep(1.0, 0.32, vUv.y);
        float shimmer = 0.78 + 0.22 * sin(vUv.x * 18.85 + uTime * 0.55) * cos(vUv.y * 5.0 - uTime * 0.35);
        float alpha = edge * vertFade * shimmer * uOpacity * uBrightnessScale;
        gl_FragColor = vec4(uColor * (1.15 * uBrightnessScale), alpha);
      }
    `,
  });
}

/**
 * Animated GLSL shader for Underworld Yellow Springs River & Abyssal Demon Rift.
 */
export function createFlowingRiverMaterial(
  deepColorHex: number,
  currentColorHex: number,
  glowColorHex: number,
  flowSpeed = 0.45
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: {
      uTime: { value: 0 },
      uDeepColor: { value: new THREE.Color(deepColorHex) },
      uCurrentColor: { value: new THREE.Color(currentColorHex) },
      uGlowColor: { value: new THREE.Color(glowColorHex) },
      uFlowSpeed: { value: flowSpeed },
      uBrightnessScale: { value: 0.8 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vWorldPos;
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uDeepColor;
      uniform vec3 uCurrentColor;
      uniform vec3 uGlowColor;
      uniform float uFlowSpeed;
      uniform float uBrightnessScale;
      varying vec2 vUv;
      varying vec3 vWorldPos;

      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
      }
      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
          mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
          u.y
        );
      }

      void main() {
        vec2 flowUv = vec2(vUv.x * 3.5, vUv.y * 12.0 - uTime * uFlowSpeed);
        float n1 = noise(flowUv);
        float n2 = noise(flowUv * 2.3 + vec2(uTime * 0.14, -uTime * 0.32));
        float filament = smoothstep(0.62, 0.88, n1 * 0.55 + n2 * 0.55);
        float ribbon = smoothstep(0.45, 0.72, sin(vUv.x * 9.0 + n1 * 3.5 + uTime * 0.4) * 0.5 + 0.5);

        vec3 col = mix(uDeepColor, uCurrentColor, n1 * 0.65 + ribbon * 0.35);
        col = mix(col, uGlowColor * (1.2 * uBrightnessScale), filament * 0.82);

        float shoreFade = smoothstep(0.0, 0.16, vUv.x) * smoothstep(1.0, 0.84, vUv.x);
        float endFade = smoothstep(0.0, 0.08, vUv.y) * smoothstep(1.0, 0.92, vUv.y);
        float alpha = (0.78 + filament * 0.2) * shoreFade * endFade;
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });
}
