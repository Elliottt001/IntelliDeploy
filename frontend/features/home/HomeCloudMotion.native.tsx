import { useEffect } from "react";
import AnimatedUI, {
  useAnimatedStyle,
  type SharedValue,
} from "react-native-reanimated";
import {
  FigmaTree,
  type FigmaTreeNode,
} from "../../components/mobile/FigmaTree";
import { SourceRouteNode } from "../../components/mobile/sourceRouteShared";
import { usePlatformMotion } from "../../components/mobile/usePlatformMotion.native";
import { sourceControlStates } from "../../design/sourceControlMotionEvidence";
import { getSourceMotion } from "../../design/sourceMotionEvidence";
import { motionRecipe } from "../../design/runtime/motionRecipes";

const cloudRecipe = motionRecipe(getSourceMotion("266:21221", "ON_PRESS")!);
const avatarRecipe = motionRecipe(getSourceMotion("266:21194", "ON_HOVER")!);
function VisibleLayer({
  rest,
  target,
  progress,
  testID,
}: {
  rest: FigmaTreeNode;
  target: FigmaTreeNode;
  progress: SharedValue<number>;
  testID: string;
}) {
  const a = rest.transform,
    b = target.transform;
  const transform = useAnimatedStyle(() => {
    const p = progress.value;
    return {
      transform: [
        {
          matrix: [
            a.m00 + (b.m00 - a.m00) * p,
            a.m10 + (b.m10 - a.m10) * p,
            0,
            0,
            a.m01 + (b.m01 - a.m01) * p,
            a.m11 + (b.m11 - a.m11) * p,
            0,
            0,
            0,
            0,
            1,
            0,
            a.m02 + (b.m02 - a.m02) * p,
            a.m12 + (b.m12 - a.m12) * p,
            0,
            1,
          ],
        },
      ],
    };
  });
  const restSize = rest.size,
    targetSize = target.size;
  const from = useAnimatedStyle(() => ({
    opacity: 1 - Math.max(0, Math.min(1, progress.value)),
    transform: [
      { scaleX: 1 + (targetSize.x / restSize.x - 1) * progress.value },
      { scaleY: 1 + (targetSize.y / restSize.y - 1) * progress.value },
    ],
  }));
  const to = useAnimatedStyle(() => ({
    opacity: Math.max(0, Math.min(1, progress.value)),
    transform: [
      {
        scaleX:
          restSize.x / targetSize.x +
          (1 - restSize.x / targetSize.x) * progress.value,
      },
      {
        scaleY:
          restSize.y / targetSize.y +
          (1 - restSize.y / targetSize.y) * progress.value,
      },
    ],
  }));
  // Fixed source paths/effects are optical endpoint layers, not business views.
  // Crossfade is diagnostic only until native middle-shape/contour review passes.
  const absolute = {
    position: "absolute" as const,
    top: 0,
    left: 0,
    transformOrigin: "top left",
  };
  return (
    <AnimatedUI.View testID={testID} style={[absolute, transform]}>
      <AnimatedUI.View testID={`${testID}-rest`} style={[absolute, from]}>
        <FigmaTree node={rest} prefix={`${testID}-rest`} />
      </AnimatedUI.View>
      <AnimatedUI.View testID={`${testID}-active`} style={[absolute, to]}>
        <FigmaTree node={target} prefix={`${testID}-active`} />
      </AnimatedUI.View>
    </AnimatedUI.View>
  );
}
function VisibleSourceMotion({
  rest,
  target,
  recipe,
  active,
  testID,
}: {
  rest: FigmaTreeNode;
  target: FigmaTreeNode;
  recipe: ReturnType<typeof motionRecipe>;
  active: boolean;
  testID: string;
}) {
  const { progress, to, cancel } = usePlatformMotion(recipe);
  useEffect(() => {
    to(active ? 1 : 0);
  }, [active]);
  useEffect(() => cancel, []);
  const a = rest.size,
    b = target.size,
    dx = target.transform.m02 - rest.transform.m02,
    dy = target.transform.m12 - rest.transform.m12;
  const bounds = useAnimatedStyle(() => ({
    width: a.x + (b.x - a.x) * progress.value,
    height: a.y + (b.y - a.y) * progress.value,
    transform: [
      { translateX: dx * progress.value },
      { translateY: dy * progress.value },
    ],
  }));
  return (
    <AnimatedUI.View
      pointerEvents="none"
      accessibilityElementsHidden
      testID={testID}
      style={bounds}
    >
      {rest.children.map((layer, i) => (
        <VisibleLayer
          key={layer.sourceNodeId}
          rest={layer}
          target={target.children[i]}
          progress={progress}
          testID={`${testID}-layer-${i}`}
        />
      ))}
    </AnimatedUI.View>
  );
}
export function HomeCloudMotion({
  active,
  testID = "home-cloud-ui",
}: {
  active: boolean;
  testID?: string;
}) {
  return (
    <VisibleSourceMotion
      rest={sourceControlStates["270:26318"]}
      target={sourceControlStates["188:16981"]}
      recipe={cloudRecipe}
      active={active}
      testID={testID}
    />
  );
}
export function HomeAvatarMotion({
  active,
  testID = "home-avatar-ui",
  presentationRef,
}: {
  active: boolean;
  testID?: string;
  presentationRef?: { current: { sourceNodeId: string } | null };
}) {
  if (presentationRef)
    presentationRef.current =
      sourceControlStates[active ? "188:16338" : "270:26291"];
  return (
    <SourceRouteNode sourceNodeId="270:26291">
      <VisibleSourceMotion
        rest={sourceControlStates["270:26291"]}
        target={sourceControlStates["188:16338"]}
        recipe={avatarRecipe}
        active={active}
        testID={testID}
      />
    </SourceRouteNode>
  );
}
