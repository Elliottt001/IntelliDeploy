export type FocusMaterialPolicy = {
  mode: 'dynamic' | 'fallback';
  platform: string;
  reason: string;
  dispersion: number;
  refraction: number;
};

export function resolveFocusMaterialPolicy(input: {
  inputAvailable: boolean;
  leaseAvailable: boolean;
  platform: string;
  reduceTransparency: boolean;
  skiaAvailable: boolean;
}): FocusMaterialPolicy {
  const fallback = (reason: string): FocusMaterialPolicy => ({
    mode: 'fallback',
    platform: input.platform,
    reason,
    dispersion: 0,
    refraction: 0,
  });
  if (!input.inputAvailable) return fallback('input-unavailable');
  if (!input.leaseAvailable) return fallback('safe-input-lease-unavailable');
  if (input.reduceTransparency) return fallback('reduced-transparency');
  if (!input.skiaAvailable) return fallback('skia-unavailable');
  if (input.platform === 'ios') {
    return {
      mode: 'dynamic',
      platform: input.platform,
      reason: 'dynamic-ios',
      dispersion: 0.31,
      refraction: 0.74,
    };
  }
  if (input.platform === 'android') {
    return {
      mode: 'dynamic',
      platform: input.platform,
      reason: 'dynamic-android',
      dispersion: 0.18,
      refraction: 0.62,
    };
  }
  return fallback('platform-unsupported');
}
