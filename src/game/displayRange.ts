export type DisplayModePreference = 'auto' | 'sdr' | 'hdr';
export type ResolvedDynamicRange = 'sdr' | 'hdr';

export interface DynamicRangeProfile {
  resolved: ResolvedDynamicRange;
  toneMappingExposure: number;
  envIntensity: number;
  sunMultiplier: number;
  hemiMultiplier: number;
  bloomStrength: number;
  bloomThreshold: number;
  bloomRadius: number;
  shaderBrightness: number;
}

export function detectHdrDisplay(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  try {
    return window.matchMedia('(dynamic-range: high)').matches;
  } catch {
    return false;
  }
}

export function resolveDynamicRange(
  pref: DisplayModePreference,
  hardwareSupportsHdr: boolean
): ResolvedDynamicRange {
  if (pref === 'hdr') return 'hdr';
  if (pref === 'sdr') return 'sdr';
  return hardwareSupportsHdr ? 'hdr' : 'sdr';
}

export function getDynamicRangeProfile(resolved: ResolvedDynamicRange): DynamicRangeProfile {
  if (resolved === 'hdr') {
    return {
      resolved: 'hdr',
      toneMappingExposure: 1.04,
      envIntensity: 0.38,
      sunMultiplier: 0.92,
      hemiMultiplier: 0.95,
      bloomStrength: 0.28,
      bloomThreshold: 0.88,
      bloomRadius: 0.48,
      shaderBrightness: 1.08,
    };
  }
  return {
    resolved: 'sdr',
    toneMappingExposure: 0.86,
    envIntensity: 0.22,
    sunMultiplier: 0.72,
    hemiMultiplier: 0.85,
    bloomStrength: 0.14,
    bloomThreshold: 0.96,
    bloomRadius: 0.32,
    shaderBrightness: 0.76,
  };
}

export function nextDisplayMode(current: DisplayModePreference): DisplayModePreference {
  if (current === 'auto') return 'sdr';
  if (current === 'sdr') return 'hdr';
  return 'auto';
}
