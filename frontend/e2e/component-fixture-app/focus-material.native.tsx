import { useEffect, useLayoutEffect, useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';

import { FocusMaterial, type FocusMaterialDiagnostic } from '../../components/mobile/materials/FocusMaterial.native';
import { BackdropCaptureProvider } from '../../components/mobile/glass/BackdropCaptureProvider.native';
import {
  LiveGlassBackdrop,
  useLiveGlassBackdrop,
} from '../../components/mobile/glass/LiveGlassBackdrop.native';
import { useBackdropInvalidation } from '../../components/mobile/glass/useBackdropInvalidation.native';
import { dynamicFocusMaterialRecipe } from '../../design/runtime/materialRecipes';

const WIDTH = 240;
const HEIGHT = 96;

function FocusProbe({ revision }: { revision: number }) {
  const live = useLiveGlassBackdrop();
  const [diagnostic, setDiagnostic] = useState<FocusMaterialDiagnostic | null>(null);
  const report = {
    appState: live.appState,
    captureRevision: live.captureRevision,
    captureStatus: live.status,
    diagnostic,
    inputRevision: revision,
    platform: Platform.OS,
  };

  useEffect(() => {
    if (diagnostic) console.info(`FOCUS_MATERIAL_DIAGNOSTIC ${JSON.stringify(report)}`);
  }, [diagnostic, live.appState, live.captureRevision, live.status, revision]);

  return (
    <View style={styles.probe}>
      <FocusMaterial
        height={HEIGHT}
        onDiagnostic={setDiagnostic}
        ownerId="focus-material-fixture"
        recipe={dynamicFocusMaterialRecipe}
        targetId="focus-material-local-input"
        width={WIDTH}
      />
      <Text pointerEvents="none" style={styles.label}>BOUNDED FOCUS {revision}</Text>
      <Text selectable testID="focus-material-report">{JSON.stringify(report)}</Text>
    </View>
  );
}

function FocusMaterialScenario() {
  const [revision, setRevision] = useState(0);
  const [moving, setMoving] = useState(true);
  const invalidation = useBackdropInvalidation('focus-material-local-input');

  useLayoutEffect(() => {
    invalidation.contentCommitted();
  }, [invalidation, revision]);

  useEffect(() => {
    if (!moving) return;
    return invalidation.begin('motion');
  }, [invalidation, moving]);

  useEffect(() => {
    if (!moving) return;
    const timer = setInterval(() => setRevision((value) => value + 1), 900);
    return () => clearInterval(timer);
  }, [moving]);

  return (
    <View style={styles.screen} testID="focus-material-fixture">
      <LiveGlassBackdrop
        captureStyle={{ height: HEIGHT, width: WIDTH }}
        captureId="focus-material-local-input"
        mode="flow"
        underlay={(
          <View style={[styles.underlay, { backgroundColor: revision % 2 ? '#176B87' : '#C05CF6' }]}>
            <Text style={[styles.movingText, { left: 12 + (revision % 5) * 28 }]}>MOVING TEXT {revision}</Text>
          </View>
        )}
      >
        <FocusProbe revision={revision} />
      </LiveGlassBackdrop>
      <Pressable
        onPress={() => setRevision((value) => value + 1)}
        style={styles.control}
        testID="focus-material-step"
      >
        <Text>Step local input</Text>
      </Pressable>
      <Pressable
        onPress={() => setMoving((value) => !value)}
        style={styles.control}
        testID="focus-material-motion"
      >
        <Text>{moving ? 'Freeze local input' : 'Resume local input'}</Text>
      </Pressable>
    </View>
  );
}

export default function FocusMaterialFixture() {
  return (
    <BackdropCaptureProvider>
      <FocusMaterialScenario />
    </BackdropCaptureProvider>
  );
}

const styles = StyleSheet.create({
  control: {
    justifyContent: 'center',
    minHeight: 48,
  },
  label: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '600',
    left: 40,
    position: 'absolute',
    top: 38,
  },
  movingText: {
    color: '#FFFFFF',
    fontSize: 18,
    position: 'absolute',
    top: 34,
  },
  probe: {
    height: HEIGHT,
    width: WIDTH,
  },
  screen: {
    backgroundColor: '#EFF3FF',
    flex: 1,
    gap: 12,
    paddingHorizontal: 24,
    paddingTop: 96,
  },
  underlay: {
    height: HEIGHT,
    overflow: 'hidden',
    width: WIDTH,
  },
});
