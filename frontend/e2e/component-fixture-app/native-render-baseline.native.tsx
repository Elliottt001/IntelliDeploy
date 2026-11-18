import { digest, CryptoDigestAlgorithm } from 'expo-crypto';
import { useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Animated, PixelRatio, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { AlphaType, ColorType, type SkImage } from '@shopify/react-native-skia';

import { AppBackground, BrandHeader } from '../../components/mobile';
import type { FigmaTreeNode } from '../../components/mobile/FigmaTree';
import { NativeFigmaScene } from '../../components/mobile/NativeFigmaScene.native';
import { LiveGlassBackdrop, useLiveGlassBackdrop } from '../../components/mobile/glass/LiveGlassBackdrop.native';
import { BackdropCaptureProvider, useBackdropCaptureContext } from '../../components/mobile/glass/BackdropCaptureProvider.native';
import { sourceRouteOffsets } from '../../components/mobile/sourceRouteMotion';
import { getSourceMotion } from '../../design/sourceMotionEvidence';
import { glassEvidence } from '../../design/glassEvidence';
import { HomeCardArtwork } from '../../features/home/HomeArtwork';

type BaselineScenario =
  | 'glass-nested'
  | 'glass-multiple-prefixes'
  | 'home-closed'
  | 'home-card-expanded'
  | 'route-slide'
  | 'route-smart';

type BaselineQuery = {
  scenario?: BaselineScenario;
  progress?: '0' | '0.25' | '0.5' | '0.75' | '1';
};

const progressSamples = [0, 0.25, 0.5, 0.75, 1] as const;
const scenarios: readonly BaselineScenario[] = [
  'glass-nested',
  'glass-multiple-prefixes',
  'home-closed',
  'home-card-expanded',
  'route-slide',
  'route-smart',
];
const batchFrames = scenarios.flatMap(scenario => progressSamples.map(progress => ({ scenario, progress })));

const width = 321;
const height = 195;

function baseNode(sourceNodeId: string): FigmaTreeNode {
  return {
    sourceNodeId,
    size: { x: width, y: height },
    transform: { m00: 1, m01: 0, m02: 0, m10: 0, m11: 1, m12: 0 },
    opacity: 1,
    visible: true,
    clipsContent: false,
    mask: false,
    booleanOperation: false,
    maskPaths: [],
    effects: [],
    geometry: [],
    children: [],
  };
}

function glassTree(): FigmaTreeNode {
  const root = baseNode('0:0');
  const prior = baseNode('0:1');
  prior.geometry = [{
    sourceNodeId: '0:1',
    path: 'M16 16 H305 V179 H16 Z',
    fill: '#4A90D9',
    opacity: 1,
    sourceEffects: [],
  }];
  const glass = baseNode('270:26624');
  glass.geometry = (glassEvidence['270:26624'].paths ?? []).map(path => ({
    ...path,
    sourceNodeId: '270:26624',
    fill: 'transparent',
    opacity: 1,
    sourceEffects: [],
  }));
  glass.effects = glassEvidence['270:26624'].effects;
  root.children = [prior, glass];
  return root;
}

async function imageHash(image: SkImage) {
  const bytes = image.readPixels(0, 0, {
    width: image.width(),
    height: image.height(),
    colorType: ColorType.RGBA_8888,
    alphaType: AlphaType.Unpremul,
  });
  if (!bytes) throw new Error('Native baseline readPixels returned null');
  const value = new Uint8Array(await digest(CryptoDigestAlgorithm.SHA256, Uint8Array.from(bytes)));
  return Array.from(value, byte => byte.toString(16).padStart(2, '0')).join('');
}

function Reporter({ scenario, progress, rgbaSha256, compositions, onReady }: {
  scenario: BaselineScenario;
  progress: number;
  rgbaSha256: string | null;
  compositions: React.RefObject<number>;
  onReady(payload: Record<string, unknown>): void;
}) {
  const live = useLiveGlassBackdrop();
  const { coordinator } = useBackdropCaptureContext();
  const viewport = useWindowDimensions();
  const firstCapture = useRef(live.captureRevision);
  const captureEvents = useRef<import('../../components/mobile/glass/backdropCaptureCoordinator').CaptureMetricEvent[]>([]);
  const rafRequested = useRef(0);
  useEffect(() => coordinator.subscribe(event => { captureEvents.current.push(event); if(event.type === 'raf-requested') rafRequested.current += 1; }), [coordinator]);
  const latest = useRef({ captureRevision: live.captureRevision, compositions: compositions.current });
  latest.current = { captureRevision: live.captureRevision, compositions: compositions.current };
  const [report, setReport] = useState('waiting');
  const reported = useRef(false);

  useEffect(() => {
    if (!rgbaSha256 || live.status !== 'live' || reported.current) return;
    reported.current = true;
    const payload = {
      scenario,
      progress,
      rgbaSha256,
      dpr: PixelRatio.get(),
      viewport: { width: viewport.width, height: viewport.height },
      captures: live.captureRevision - firstCapture.current,
      compositions: compositions.current,
      rafCallbacks: rafRequested.current,
    };
    setReport(JSON.stringify(payload));
    console.log('NATIVE_RENDER_BASELINE', JSON.stringify(payload));
    onReady(payload);
  }, [compositions, live.captureRevision, live.status, onReady, progress, rgbaSha256, scenario, viewport.height, viewport.width]);

  useEffect(() => {
    if (!rgbaSha256) return undefined;
    let cancelled = false;
    let settleTimer: ReturnType<typeof setTimeout> | null = null;
    let profileTimer: ReturnType<typeof setTimeout> | null = null;
    void coordinator.whenIdle().then(() => {
      if (cancelled) return;
      settleTimer = setTimeout(() => {
        const startedCaptures = latest.current.captureRevision;
        const startedRAF = rafRequested.current;
        const startedEvent = captureEvents.current.length;
        const startedCompositions = latest.current.compositions;
        profileTimer = setTimeout(() => {
          const captures = latest.current.captureRevision - startedCaptures;
          const payload = {
            scenario,
            idleSeconds: 10,
            captures,
            compositions: latest.current.compositions - startedCompositions,
            rafCallbacks: rafRequested.current - startedRAF,
            events: captureEvents.current.slice(startedEvent),
          };
          console.log('NATIVE_RENDER_PROFILE', JSON.stringify(payload));
        }, 10_000);
      }, 500);
    });
    return () => {
      cancelled = true;
      if (settleTimer) clearTimeout(settleTimer);
      if (profileTimer) clearTimeout(profileTimer);
    };
  }, [coordinator, rgbaSha256, scenario]);

  return <Text selectable testID="native-render-baseline-report" style={styles.report}>{report}</Text>;
}

function ActiveCadenceProfiler({ enabled }: { enabled: boolean }) {
  const { coordinator, appState } = useBackdropCaptureContext();
  useEffect(() => {
    if (!enabled || appState !== 'active') return undefined;
    const timestamps: number[] = [];
    let release = () => {};
    const unsubscribe = coordinator.subscribe(event => {
      if (event.type !== 'capture-published' || event.id !== 'baseline-glass-root') return;
      timestamps.push(performance.now());
      if (timestamps.length !== 31) return;
      release();
      unsubscribe();
      const durationMs = timestamps.at(-1)! - timestamps[0];
      const capturesPerSecond = ((timestamps.length - 1) * 1000) / durationMs;
      const payload = { fps: capturesPerSecond, capturesPerSecond, metric: 'capture-throughput-only', samples: timestamps.length, durationMs };
      console.log('NATIVE_RENDER_ACTIVE_PROFILE', JSON.stringify(payload));
    });
    release = coordinator.acquireContinuous('baseline-glass-root', 'motion');
    return () => {
      release();
      unsubscribe();
    };
  }, [appState, coordinator, enabled]);
  return null;
}

function GlassBaseline({ scenario, progress, onReady }: { scenario: BaselineScenario; progress: number; onReady(payload: Record<string, unknown>): void }) {
  const [hash, setHash] = useState<string | null>(null);
  const compositions = useRef(0);
  const onImage = useCallback((image: SkImage) => {
    void imageHash(image).then(setHash);
  }, []);
  const visibleScene = <NativeFigmaScene node={glassTree()} width={width} height={height} />;
  const diagnosticScene = <NativeFigmaScene
    node={glassTree()}
    width={width}
    height={height}
    onImage={onImage}
    onMetrics={() => { compositions.current += 1; }}
  />;
  const underlayScene = <NativeFigmaScene node={glassTree()} width={width} height={height} />;
  const underlay = <View style={[StyleSheet.absoluteFill, { backgroundColor: progress >= 0.5 ? '#FFE8D6' : '#DCEAFF' }]} />;
  return <>
    <LiveGlassBackdrop captureId="baseline-glass-root" underlay={underlay}>
      {scenario === 'glass-multiple-prefixes'
        ? <LiveGlassBackdrop captureId="baseline-glass-nested" underlay={underlayScene}>{visibleScene}</LiveGlassBackdrop>
        : visibleScene}
      <Reporter scenario={scenario} progress={progress} rgbaSha256={hash} compositions={compositions} onReady={onReady} />
      <ActiveCadenceProfiler enabled={scenario === 'glass-nested' && progress === 0} />
    </LiveGlassBackdrop>
    <View style={styles.diagnostic}>{diagnosticScene}</View>
  </>;
}

function FrameAnnouncer({ scenario, progress, onReady }: { scenario: BaselineScenario; progress: number; onReady(payload: Record<string, unknown>): void }) {
  const viewport = useWindowDimensions();
  useEffect(() => {
    const timer = setTimeout(() => {
      const payload = {
        scenario,
        progress,
        rgbaSha256: null,
        dpr: PixelRatio.get(),
        viewport: { width: viewport.width, height: viewport.height },
        captures: 0,
        compositions: 0,
        rafCallbacks: 0,
      };
      console.log('NATIVE_RENDER_BASELINE', JSON.stringify(payload));
      onReady(payload);
    }, 800);
    return () => clearTimeout(timer);
  }, [onReady, progress, scenario, viewport.height, viewport.width]);
  return null;
}

function HomeBaseline({ scenario, progress, onReady }: { scenario: BaselineScenario; progress: number; onReady(payload: Record<string, unknown>): void }) {
  const value = useRef(new Animated.Value(scenario === 'home-card-expanded' ? progress : 0)).current;
  useEffect(() => value.setValue(scenario === 'home-card-expanded' ? progress : 0), [progress, scenario, value]);
  return <AppBackground insets={{ left: 0, right: 0 }} width={402}>
    <View style={styles.home}>
      <BrandHeader />
      <View style={styles.card}>
        <HomeCardArtwork cardWidth={321} kind="store" progress={value} />
      </View>
      <Text selectable style={styles.label}>{scenario}:{progress}</Text>
      <FrameAnnouncer scenario={scenario} progress={progress} onReady={onReady} />
    </View>
  </AppBackground>;
}

function RouteBaseline({ scenario, progress, onReady }: { scenario: BaselineScenario; progress: number; onReady(payload: Record<string, unknown>): void }) {
  const viewport = useWindowDimensions();
  const motion = getSourceMotion(scenario === 'route-smart' ? '188:16337' : '825:6984', 'ON_CLICK');
  if (!motion) return <Text>Missing source motion</Text>;
  const offsets = sourceRouteOffsets(motion, progress, viewport);
  return <View style={styles.route}>
    <View style={[styles.routePage, styles.routeIncoming, { transform: [{ translateX: offsets.incoming.x }, { translateY: offsets.incoming.y }] }]}>
      <Text style={styles.routeTitle}>CURRENT SOURCE HEADER</Text>
    </View>
    <View style={[styles.routePage, styles.routeOutgoing, { transform: [{ translateX: offsets.outgoing.x }, { translateY: offsets.outgoing.y }] }]}>
      <Text style={styles.routeTitle}>PREVIOUS SOURCE HEADER</Text>
    </View>
    <Text selectable style={styles.report}>{scenario}:{progress}</Text>
    <FrameAnnouncer scenario={scenario} progress={progress} onReady={onReady} />
  </View>;
}

function NativeRenderBaselineFrame({ scenario, progress, onReady }: { scenario: BaselineScenario; progress: number; onReady(payload: Record<string, unknown>): void }) {
  if (scenario.startsWith('glass-')) return <View style={styles.root}><GlassBaseline scenario={scenario} progress={progress} onReady={onReady} /></View>;
  if (scenario.startsWith('home-')) return <HomeBaseline scenario={scenario} progress={progress} onReady={onReady} />;
  return <RouteBaseline scenario={scenario} progress={progress} onReady={onReady} />;
}

function BatchNativeRenderBaseline() {
  const { coordinator } = useBackdropCaptureContext();
  const [index, setIndex] = useState(0);
  const frame = batchFrames[index];
  const ready = useCallback(async () => {
    if (index >= batchFrames.length - 1) return;
    await coordinator.whenIdle();
    setTimeout(() => setIndex(value => value + 1), index === 0 ? 13_000 : 1_500);
  }, [coordinator, index]);
  return <NativeRenderBaselineFrame key={`${frame.scenario}:${frame.progress}`} {...frame} onReady={ready} />;
}

export default function NativeRenderBaseline() {
  const params = useLocalSearchParams<BaselineQuery>();
  return <BackdropCaptureProvider>{!params.scenario
    ? <BatchNativeRenderBaseline />
    : <NativeRenderBaselineFrame scenario={params.scenario} progress={Number(params.progress ?? '0')} onReady={() => undefined} />}
  </BackdropCaptureProvider>;
}

const styles = StyleSheet.create({
  root: { flex: 1, paddingTop: 120, alignItems: 'center', backgroundColor: '#EFF3FF' },
  diagnostic: { position: 'absolute', width, height, opacity: 0 },
  report: { position: 'absolute', left: 8, right: 8, bottom: 24, fontSize: 9, color: '#19203A' },
  home: { flex: 1, paddingTop: 72, paddingHorizontal: 20 },
  card: { width: 321, height: 195, marginTop: 56, overflow: 'hidden' },
  label: { marginTop: 24, color: '#19203A' },
  route: { flex: 1, overflow: 'hidden', backgroundColor: '#EFF3FF' },
  routePage: { ...StyleSheet.absoluteFillObject, alignItems: 'center', justifyContent: 'center' },
  routeIncoming: { backgroundColor: '#FFF0F0' },
  routeOutgoing: { backgroundColor: '#E6EEFF' },
  routeTitle: { fontSize: 24, fontWeight: '600', color: '#19203A' },
});
