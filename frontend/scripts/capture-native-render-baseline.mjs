#!/usr/bin/env node
import { createHash } from 'node:crypto';
import { existsSync } from 'node:fs';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

import {
  nativeRenderProgressSamples,
  nativeRenderScenarios,
  validateNativeRenderBaselineManifest,
} from './native-render-baseline-contract.mjs';
import { patchIOS27SceneLifecycle } from './ios-scene-lifecycle-patch.mjs';

const scriptDirectory = dirname(fileURLToPath(import.meta.url));
const frontendDirectory = resolve(argument('--frontend-root', resolve(scriptDirectory, '..')));
const repositoryDirectory = resolve(frontendDirectory, '..');
const udid = argument('--udid', process.env.MOBILE_IOS_DEVICE);
if (!udid) throw Error('Explicit --udid is required');
const bundleId = argument('--bundle-id', 'cn.elliotttzhang.intellideploy');
const fixtureScheme = argument('--scheme', 'intellideploy');
const defaultSource = '/Users/bytedance/Downloads/IntelliDeploy-design-2026-11-10-2221';

function argument(name, fallback) {
  const index = process.argv.indexOf(name);
  return index >= 0 ? process.argv[index + 1] : fallback;
}

function run(command, args, options = {}) {
  const result = spawnSync(command, args, {
    cwd: options.cwd ?? repositoryDirectory,
    encoding: 'utf8',
    stdio: options.capture ? 'pipe' : 'inherit',
    env: options.env ?? process.env,
  });
  if (result.status !== 0 && !options.allowFailure) {
    throw new Error(`${command} ${args.join(' ')} failed (${result.status})\n${result.stderr ?? ''}`);
  }
  return result;
}

function sha256(bytes) {
  return createHash('sha256').update(bytes).digest('hex');
}

async function evidenceHash() {
  const files = [
    'frontend/design/glassEvidence.ts',
    'frontend/design/sourceMotionEvidence.ts',
    'frontend/design/homeRenderEvidence.ts',
  ];
  const hash = createHash('sha256');
  for (const file of files) hash.update(await readFile(join(repositoryDirectory, file)));
  return hash.digest('hex');
}

function assertBeforeTreeIsUnmodified(phase) {
  if (phase !== 'before') return;
  const result = run('git', [
    'status', '--porcelain', '--untracked-files=no', '--',
    'frontend/components/mobile',
    'frontend/features/home',
    'frontend/app/_layout.tsx',
  ], { capture: true });
  if (result.stdout.trim()) {
    throw new Error(`Refusing before baseline with production render changes:\n${result.stdout}`);
  }
}

function extractPayload(buffer, marker) {
  for (const line of buffer.split('\n').reverse()) {
    const markerIndex = line.indexOf(marker);
    if (markerIndex < 0) continue;
    const start = line.indexOf('{', markerIndex);
    const end = line.lastIndexOf('}');
    if (start < 0 || end <= start) continue;
    const candidate = line.slice(start, end + 1).replaceAll('\\"', '"');
    try {
      return JSON.parse(candidate);
    } catch {
      // Continue until the complete unified-log line arrives.
    }
  }
  return null;
}

async function waitForPayload(log, marker, timeoutMs) {
  const started = Date.now();
  while (Date.now() - started < timeoutMs) {
    const payload = extractPayload(log.value, marker);
    if (payload) return payload;
    await new Promise(resolve => setTimeout(resolve, 100));
  }
  throw new Error(`Timed out waiting for ${marker}`);
}

async function captureBatch(outputDirectory) {
  run('xcrun', ['simctl', 'terminate', udid, bundleId], { allowFailure: true });
  const log = { value: '' };
  const stream = spawn('xcrun', [
    'simctl', 'spawn', udid, 'log', 'stream',
    '--style', 'compact',
    '--level', 'debug',
    '--predicate', 'eventMessage CONTAINS "NATIVE_RENDER_"',
  ], { cwd: repositoryDirectory, env: process.env });
  stream.stdout.on('data', chunk => { log.value += String(chunk); });
  stream.stderr.on('data', chunk => { log.value += String(chunk); });
  try {
    run('xcrun', ['simctl', 'launch', udid, bundleId]);
    if (!process.argv.includes('--baseline-entry')) run('xcrun', ['simctl', 'openurl', udid, `${fixtureScheme}://native-render-baseline`]);
    const frames = [];
    let profile = null;
    let activeCadence = null;
    for (const scenario of nativeRenderScenarios) {
      for (const progress of nativeRenderProgressSamples) {
        const visual = await waitForPayload(log, 'NATIVE_RENDER_BASELINE', 30_000);
        if (visual.scenario !== scenario || visual.progress !== progress) {
          throw new Error(`Unexpected fixture frame ${visual.scenario}:${visual.progress}; expected ${scenario}:${progress}`);
        }
        const fileName = `${scenario}-${String(progress).replace('.', '_')}.png`;
        const pngPath = join(outputDirectory, fileName);
        run('xcrun', ['simctl', 'io', udid, 'screenshot', pngPath]);
        const pngSha256 = sha256(await readFile(pngPath));
        frames.push({
          scenario,
          progress,
          png: fileName,
          pngSha256,
          rgbaSha256: visual.rgbaSha256 ?? pngSha256,
          viewport: visual.viewport,
          dpr: visual.dpr,
        });
        if (!profile && scenario === 'glass-nested' && progress === 0) {
          activeCadence = await waitForPayload(log, 'NATIVE_RENDER_ACTIVE_PROFILE', 120_000);
          profile = await waitForPayload(log, 'NATIVE_RENDER_PROFILE', 20_000);
        }
        log.value = '';
      }
    }
    return { frames, profile, activeCadence };
  } finally {
    await writeFile(join(outputDirectory, 'fixture-log.txt'), log.value);
    stream.kill('SIGTERM');
    run('xcrun', ['simctl', 'terminate', udid, bundleId], { allowFailure: true });
  }
}

async function main() {
  const phase = argument('--phase', 'before');
  const outputDirectory = resolve(repositoryDirectory, argument(
    '--output',
    `frontend/artifacts/native-render-performance/${phase}`,
  ));
  if (!['before', 'after'].includes(phase)) throw new Error(`Invalid phase: ${phase}`);
  assertBeforeTreeIsUnmodified(phase);
  await mkdir(outputDirectory, { recursive: true });

  const sourceDirectory = process.env.INTELLIDEPLOY_FIGMA_SOURCE ?? defaultSource;
  const figmaPath = join(sourceDirectory, 'design-data/document.kiwi.json');
  if (!existsSync(figmaPath)) throw new Error(`Missing original Figma source: ${figmaPath}`);

  run('xcrun', ['simctl', 'boot', udid], { allowFailure: true });
  run('xcrun', ['simctl', 'bootstatus', udid, '-b']);
  const derivedData = resolve(argument('--derived-data', 'frontend/.mobile-remaining-fixture-derived'));
const deviceList = JSON.parse(run('xcrun', ['simctl', 'list', 'devices', '-j'], {capture:true}).stdout);
const deviceEntry = Object.entries(deviceList.devices).flatMap(([runtime,devices]) => devices.map(device=>({...device,runtime}))).find(device=>device.udid===udid);
if (!deviceEntry?.isAvailable) throw Error('Selected simulator is unavailable');
  const buildEnvironment = {
    ...process.env,
    INTELLIDEPLOY_METRO_CACHE_ROOT: process.env.INTELLIDEPLOY_METRO_CACHE_ROOT ?? join(outputDirectory, 'metro-cache'),
    INTELLIDEPLOY_COMPONENT_FIXTURE: '1',
    INTELLIDEPLOY_BUILD_PROFILE: 'internal',
    EXPO_PUBLIC_API_BASE_URL: 'http://127.0.0.1:9199',
  };
  run('node', [resolve(frontendDirectory, '../node_modules/expo/bin/cli'), 'prebuild', '--platform', 'ios', '--no-install'], {env:buildEnvironment, cwd:frontendDirectory});
  await patchIOS27SceneLifecycle({
    infoPlistPath: join(frontendDirectory, 'ios/IntelliDeploy/Info.plist'),
    appDelegatePath: join(frontendDirectory, 'ios/IntelliDeploy/AppDelegate.swift'),
  });
  run('xcodebuild', [
    '-workspace', 'frontend/ios/IntelliDeploy.xcworkspace',
    '-scheme', 'IntelliDeploy',
    '-configuration', 'Release',
    '-sdk', 'iphonesimulator',
    '-destination', `platform=iOS Simulator,id=${udid},arch=${process.arch === 'arm64' ? 'arm64' : 'x86_64'}`,
    '-derivedDataPath', derivedData,
    'ONLY_ACTIVE_ARCH=YES',
    `ARCHS=${process.arch === 'arm64' ? 'arm64' : 'x86_64'}`,
    'build',
  ], { env: buildEnvironment });
  const appPath = join(derivedData, 'Build/Products/Release-iphonesimulator/IntelliDeploy.app');
  run('xcrun', ['simctl', 'install', udid, appPath]);

  const { frames, profile: metrics, activeCadence } = await captureBatch(outputDirectory);
  if (!metrics) throw new Error('Native ten-second profile was not collected');
  if (!activeCadence) throw new Error('Native active cadence profile was not collected');

  const commit = run('git', ['rev-parse', 'HEAD'], { capture: true }).stdout.trim();
  const first = frames[0];
  const manifest = validateNativeRenderBaselineManifest({
    schema: 1,
    phase,
    gitCommit: commit,
    simulator: {
      udid,
      runtime: deviceEntry.runtime,
      model: deviceEntry.name,
      viewport: first.viewport,
      dpr: first.dpr,
    },
    sourceHashes: {
      figma: sha256(await readFile(figmaPath)),
      evidence: await evidenceHash(),
    },
    frames,
    metrics: {
      idleSeconds: metrics.idleSeconds,
      captures: metrics.captures,
      compositions: metrics.compositions,
      rafCallbacks: metrics.rafCallbacks,
    },
    activeCadence,
    androidNative: { status: 'NOT_RUN', device: null },
  });
  await writeFile(join(outputDirectory, 'capture-events.json'), JSON.stringify({schema:1,dataMode:'internal-optical-fixture-idle',events:metrics.events??[]},null,2)+'\n');
  await writeFile(join(outputDirectory, 'capture-profile.json'), JSON.stringify({schema:1,dataMode:'internal-optical-fixture', capturesPerSecond:activeCadence.capturesPerSecond,metrics},null,2)+'\n');
  await writeFile(join(outputDirectory, 'manifest.json'), `${JSON.stringify(manifest, null, 2)}\n`);
  console.log(JSON.stringify({ outputDirectory, frames: frames.length, metrics: manifest.metrics }, null, 2));
}

await main();
