import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Canvas,
  ImageShader,
  RoundedRect,
  Shader,
  Skia,
  type SkImage,
} from '@shopify/react-native-skia';
import {
  AccessibilityInfo,
  AppState,
  Platform,
  StyleSheet,
  View,
  type AppStateStatus,
} from 'react-native';

import type { MaterialRecipe } from '../../../design/runtime/materialRecipes';
import { useLiveGlassBackdrop } from '../glass/LiveGlassBackdrop.native';
import { resolveFocusMaterialPolicy } from './platformMaterialPolicy.native';

const focusShader = `
uniform shader image;
uniform float2 size;
uniform float refraction;
uniform float dispersion;
uniform float revision;

half4 main(float2 point) {
  float2 centered = (point - size * 0.5) / max(size, float2(1.0));
  float wave = sin((point.y + revision) * 0.09) * refraction * 2.0;
  float2 offset = float2(wave, centered.y * refraction * 2.0);
  half4 base = image.eval(point + offset);
  half red = image.eval(point + offset + float2(dispersion * 2.0, 0.0)).r;
  half blue = image.eval(point + offset - float2(dispersion * 2.0, 0.0)).b;
  float edge = smoothstep(0.28, 0.5, max(abs(centered.x), abs(centered.y)));
  return half4(red, base.g, blue, base.a) + half4(edge * 0.08);
}
`;

export type FocusMaterialDiagnostic = {
  mode: 'dynamic' | 'fallback';
  platform: string;
  reason: string;
  targetAvailable: boolean;
};

type FocusMaterialProps = {
  height: number;
  onDiagnostic?: (diagnostic: FocusMaterialDiagnostic) => void;
  ownerId: string;
  recipe: MaterialRecipe;
  targetId: string;
  width: number;
};

type FocusCaptureLayer = {
  id: string;
  image: SkImage;
  borrow?: () => { release(): void };
};

function findTarget(layers: readonly FocusCaptureLayer[], targetId: string, ownerId: string) {
  for (let index = layers.length - 1; index >= 0; index -= 1) {
    const layer = layers[index];
    if (layer.id === targetId && layer.id !== ownerId) return layer;
  }
  return undefined;
}

function rgba(color: string, opacity: number) {
  const value = color.replace('#', '');
  if (value.length !== 6) return color;
  return `rgba(${Number.parseInt(value.slice(0, 2), 16)}, ${Number.parseInt(value.slice(2, 4), 16)}, ${Number.parseInt(value.slice(4, 6), 16)}, ${opacity.toFixed(2)})`;
}

export function FocusMaterial({
  height,
  onDiagnostic,
  ownerId,
  recipe,
  targetId,
  width,
}: FocusMaterialProps) {
  const live = useLiveGlassBackdrop();
  const target = findTarget(live.layers, targetId, ownerId);
  const [active, setActive] = useState(AppState.currentState === 'active');
  const [accessibilityReady, setAccessibilityReady] = useState(Platform.OS !== 'ios');
  const [reduceTransparency, setReduceTransparency] = useState(false);
  const diagnosticSent = useRef(false);
  const leaseAvailable = typeof target?.borrow === 'function';
  const dynamicPrerequisitesReady = accessibilityReady
    && active
    && Boolean(target)
    && leaseAvailable
    && !reduceTransparency;
  const effect = useMemo(
    () => dynamicPrerequisitesReady ? Skia.RuntimeEffect.Make(focusShader) : null,
    [dynamicPrerequisitesReady],
  );

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state: AppStateStatus) => {
      setActive(state === 'active');
    });
    return () => subscription.remove();
  }, []);

  useEffect(() => {
    if (Platform.OS !== 'ios') return;
    let mounted = true;
    void AccessibilityInfo.isReduceTransparencyEnabled().then((enabled) => {
      if (mounted) {
        setReduceTransparency(enabled);
        setAccessibilityReady(true);
      }
    });
    const subscription = AccessibilityInfo.addEventListener('reduceTransparencyChanged', (enabled) => {
      setReduceTransparency(enabled);
      setAccessibilityReady(true);
    });
    return () => {
      mounted = false;
      subscription.remove();
    };
  }, []);

  const policy = resolveFocusMaterialPolicy({
    inputAvailable: accessibilityReady && active && Boolean(target),
    leaseAvailable,
    platform: Platform.OS,
    reduceTransparency,
    skiaAvailable: Boolean(effect),
  });

  useEffect(() => {
    if (policy.mode !== 'dynamic' || !target) return;
    const loan = target.borrow?.();
    return () => loan?.release();
  }, [policy.mode, target]);

  useEffect(() => {
    if (!accessibilityReady || diagnosticSent.current || !onDiagnostic) return;
    const emit = () => {
      if (diagnosticSent.current) return;
      diagnosticSent.current = true;
      onDiagnostic({
        mode: policy.mode,
        platform: policy.platform,
        reason: policy.reason,
        targetAvailable: Boolean(target),
      });
    };
    if (policy.reason !== 'input-unavailable') {
      emit();
      return;
    }
    const timer = setTimeout(emit, 1000);
    return () => clearTimeout(timer);
  }, [accessibilityReady, onDiagnostic, policy.mode, policy.platform, policy.reason, target]);

  if (policy.mode !== 'dynamic' || !target || !effect) {
    return (
      <View
        pointerEvents="none"
        style={[
          styles.fallback,
          {
            backgroundColor: rgba(recipe.tint, recipe.opacity),
            borderColor: recipe.border.color,
            borderRadius: recipe.radius,
            borderWidth: recipe.border.width,
            height,
            width,
          },
        ]}
        testID="focus-material-fallback"
      />
    );
  }

  return (
    <View pointerEvents="none" style={{ height, overflow: 'hidden', width }}>
      <Canvas style={StyleSheet.absoluteFill}>
        <RoundedRect height={height} r={recipe.radius} width={width} x={0} y={0}>
          <Shader
            source={effect}
            uniforms={{
              dispersion: policy.dispersion,
              refraction: policy.refraction,
              revision: live.captureRevision,
              size: [width, height],
            }}
          >
            <ImageShader image={target.image} fit="fill" height={height} width={width} x={0} y={0} />
          </Shader>
        </RoundedRect>
      </Canvas>
    </View>
  );
}

const styles = StyleSheet.create({
  fallback: {
    overflow: 'hidden',
  },
});
