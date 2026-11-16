const sha40 = /^[a-f0-9]{40}$/;
const sha64 = /^[a-f0-9]{64}$/;

export const nativeRenderScenarios = [
  'glass-nested',
  'glass-multiple-prefixes',
  'home-closed',
  'home-card-expanded',
  'route-slide',
  'route-smart',
];

export const nativeRenderProgressSamples = [0, 0.25, 0.5, 0.75, 1];

export function validateNativeRenderBaselineManifest(value) {
  if (value?.schema !== 1 || !['before', 'after'].includes(value.phase)) {
    throw new Error('invalid schema or phase');
  }
  if (!value.simulator?.udid || !value.simulator?.runtime || !value.simulator?.model) {
    throw new Error('simulator identity is required');
  }
  if (!sha40.test(value.gitCommit ?? '')) throw new Error('gitCommit is required');
  if (!(value.simulator.viewport?.width > 0)
    || !(value.simulator.viewport?.height > 0)
    || !(value.simulator.dpr > 0)) {
    throw new Error('simulator viewport and DPR are required');
  }
  if (!sha64.test(value.sourceHashes?.figma ?? '')
    || !sha64.test(value.sourceHashes?.evidence ?? '')) {
    throw new Error('source hashes are required');
  }
  if (!value.frames?.length || value.frames.some((frame) =>
    !nativeRenderScenarios.includes(frame.scenario)
    || !nativeRenderProgressSamples.includes(frame.progress)
    || !sha64.test(frame.pngSha256 ?? '')
    || !sha64.test(frame.rgbaSha256 ?? ''))) {
    throw new Error('frame hashes are required');
  }
  if (!(value.metrics?.idleSeconds >= 10)
    || !Number.isFinite(value.metrics?.captures)
    || !Number.isFinite(value.metrics?.compositions)
    || !Number.isFinite(value.metrics?.rafCallbacks)) {
    throw new Error('ten-second idle metrics are required');
  }
  if (value.phase === 'after' && (!(value.activeCadence?.fps > 0)
    || !(value.activeCadence?.samples >= 2)
    || !(value.activeCadence?.durationMs > 0))) {
    throw new Error('active cadence evidence is required');
  }
  return value;
}
