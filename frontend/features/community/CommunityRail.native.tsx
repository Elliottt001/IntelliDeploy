import type {ReactNode} from 'react';
import {StyleSheet, View, type NativeScrollEvent, type NativeSyntheticEvent} from 'react-native';
import Animated, {
  scrollTo,
  useAnimatedReaction,
  useAnimatedRef,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useSharedValue,
} from 'react-native-reanimated';

import {motionRecipe} from '../../design/runtime/motionRecipes';
import {getSourceMotion} from '../../design/sourceMotionEvidence';
import {usePlatformMotion} from '../../components/mobile/usePlatformMotion.native';
import {communityEvidence as source} from './communityEvidence';
import type {CommunityCardCopy} from './communityViewModel';

type RailCard = {
  id: string;
  copy: CommunityCardCopy;
  kind?: 'tall' | 'standard' | 'square';
};

export type CommunityRailProps = {
  cards: readonly RailCard[];
  featured?: ReactNode;
  onAvatarNavigateHome?: () => void;
  renderCard: (card: RailCard, fallbackKind: NonNullable<RailCard['kind']>) => ReactNode;
};

const forwardMotion = getSourceMotion('825:5887', 'DRAG', '825:6452')!;
const reverseMotion = getSourceMotion('825:6488', 'DRAG', '168:6358')!;
const forwardRecipe = motionRecipe(forwardMotion);
const reverseRecipe = motionRecipe(reverseMotion);
const travel = source.rail.transform.m02 - source.railTarget.transform.m02;

if (
  forwardRecipe.durationMs !== reverseRecipe.durationMs ||
  forwardRecipe.curve.type !== reverseRecipe.curve.type ||
  JSON.stringify(forwardRecipe.curve.values) !== JSON.stringify(reverseRecipe.curve.values)
) {
  throw new Error('Community rail source directions require distinct platform motion handles');
}

export function CommunityRail({cards, featured, renderCard}: CommunityRailProps) {
  const motion = usePlatformMotion(forwardRecipe);
  const scrollRef = useAnimatedRef<Animated.ScrollView>();
  const dragging = useSharedValue(false);
  const scrollHandler = useAnimatedScrollHandler({
    onBeginDrag: () => {
      dragging.value = true;
    },
    onScroll: (event) => {
      motion.progress.value = Math.max(0, Math.min(1, event.contentOffset.x / travel));
    },
    onEndDrag: () => {
      dragging.value = false;
    },
  });
  useAnimatedReaction(
    () => motion.progress.value,
    (value) => {
      if (!dragging.value) scrollTo(scrollRef, value * travel, 0, false);
    },
    [travel],
  );
  const indicator = useAnimatedStyle(() => ({
    transform: [{translateX: motion.progress.value * (
      source.indicatorTarget.transform.m02 - source.indicatorHandle.transform.m02
    )}],
  }));
  const release = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    const x = event.nativeEvent.contentOffset.x;
    const velocity = event.nativeEvent.velocity?.x ?? 0;
    motion.to(velocity > 0.05 ? 1 : velocity < -0.05 ? 0 : x >= travel / 2 ? 1 : 0);
  };

  return <View style={styles.root}>
    <Animated.ScrollView
      bounces={false}
      contentContainerStyle={{paddingRight: travel}}
      decelerationRate={0}
      directionalLockEnabled
      disableIntervalMomentum
      horizontal
      nestedScrollEnabled
      onMomentumScrollEnd={release}
      onScroll={scrollHandler}
      onScrollBeginDrag={motion.cancel}
      onScrollEndDrag={release}
      overScrollMode="never"
      ref={scrollRef}
      scrollEventThrottle={16}
      showsHorizontalScrollIndicator={false}
      style={styles.viewport}
      testID="community-source-drag-responder"
    >
      <View style={styles.rail} testID="community-source-rail">
        <View style={styles.primary}>{renderCard(cards[0] ?? {id: 'primary', copy: {author: null, time: null, body: null}}, cards[0]?.kind ?? 'tall')}</View>
        <View style={[styles.standard, {left: source.standardNode.transform.m02}]}>{renderCard(cards[1] ?? {id: 'standard', copy: {author: null, time: null, body: null}}, cards[1]?.kind ?? 'standard')}</View>
        <View style={[styles.square, {left: source.squareNode.transform.m02, top: source.standard.size.height + (source.squareNode.transform.m12 - source.standard.size.height)}]}>{renderCard(cards[2] ?? {id: 'square', copy: {author: null, time: null, body: null}}, cards[2]?.kind ?? 'square')}</View>
        <View style={{position: 'absolute', left: source.featuredNode.transform.m02, top: source.featuredNode.transform.m12, width: source.featured.size.width}}>{featured}</View>
      </View>
    </Animated.ScrollView>
    <View accessibilityLabel="发现流滚动位置" style={styles.indicator} testID="community-indicator">
      <Animated.View style={[styles.indicatorHandle, indicator]} testID="community-indicator-handle" />
    </View>
  </View>;
}

const styles = StyleSheet.create({
  root: {height: source.rail.size.y},
  viewport: {height: source.rail.size.y, overflow: 'hidden'},
  rail: {height: source.rail.size.y, width: '100%'},
  primary: {position: 'absolute', left: 0, top: 0},
  standard: {position: 'absolute', top: 0},
  square: {position: 'absolute'},
  indicator: {
    position: 'absolute',
    left: source.indicator.transform.m02 - source.rail.transform.m02,
    top: source.indicator.transform.m12 - source.rail.transform.m12,
    width: source.indicator.size.x,
    height: source.indicator.size.y,
    borderRadius: source.indicator.cornerRadius,
    backgroundColor: source.indicator.textColor ?? '#E1E2E7',
  },
  indicatorHandle: {
    width: source.indicatorHandle.size.x,
    height: source.indicatorHandle.size.y,
    borderRadius: source.indicatorHandle.cornerRadius,
    backgroundColor: source.indicatorHandle.textColor ?? '#7F80A1',
  },
});
