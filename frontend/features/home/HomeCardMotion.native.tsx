import {
  createContext,
  useContext,
  useEffect,
  useRef,
  type PropsWithChildren,
} from "react";
import {
  Pressable,
  StyleSheet,
  View,
  type ImageSourcePropType,
} from "react-native";
import type { ComponentProps } from "react";
import AnimatedUI, {
  useAnimatedStyle,
  type SharedValue,
} from "react-native-reanimated";
import Svg, { ClipPath, Defs, G, Image, Path, Rect } from "react-native-svg";
import { usePlatformMotion } from "../../components/mobile/usePlatformMotion.native";
import { useBackdropInvalidation } from "../../components/mobile/glass/useBackdropInvalidation.native";
import { FigmaGeometry } from "../../components/mobile/FigmaGeometry";
import { homeRenderEvidence as source } from "../../design/homeRenderEvidence";
import { mobileAssets } from "../../design/generated/mobileAssetManifest";
import type { FigmaVectorLayer } from "../../design/figmaComponentEvidence";
import type { MotionRecipe } from "../../design/runtime/motionRecipes";
import type { HomeCardKey } from "./homeContent";

export type HomeCardMotionSlot = {
  key: HomeCardKey;
  width: number;
  closedHeight: number;
  expandedHeight: number;
  translateY: number;
};
const Progress = createContext<SharedValue<number> | null>(null);
const Slot = createContext<HomeCardMotionSlot | null>(null);
const AnimatedPressable = AnimatedUI.createAnimatedComponent(Pressable);
export function HomeCardMotionPressable({
  style,
  ...props
}: ComponentProps<typeof Pressable>) {
  const progress = useContext(Progress),
    slot = useContext(Slot);
  if (!progress || !slot)
    throw Error("HomeCardMotion hit region requires its motion host");
  const closed = slot.closedHeight,
    delta = slot.expandedHeight - closed;
  const region = useAnimatedStyle(() => ({
    height: closed + delta * progress.value,
    bottom: undefined,
  }));
  return <AnimatedPressable {...props} style={[style, region]} />;
}
const matrix = (m: {
  m00: number;
  m10: number;
  m01: number;
  m11: number;
  m02: number;
  m12: number;
}) => `matrix(${m.m00} ${m.m10} ${m.m01} ${m.m11} ${m.m02} ${m.m12})`;
export function HomeCardMotionArtwork({ slot }: { slot: HomeCardMotionSlot }) {
  const progress = useContext(Progress);
  if (!progress) throw Error("HomeCardMotion artwork requires its motion host");
  const expanded = useAnimatedStyle(() => ({
    opacity: Math.max(0, Math.min(1, progress.value)),
  }));
  const closed = useAnimatedStyle(() => ({
    opacity: 1 - Math.max(0, Math.min(1, progress.value)),
  }));
  const definition = source.cards[slot.key];
  const closedRoot =
    slot.key === "products"
      ? "270:26431"
      : slot.key === "profile"
        ? "270:26504"
        : null;
  const expandedRoot = source.homeStates.find(
    (state) => state.card === slot.key,
  )!.expandedNodeId;
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <FigmaGeometry
        geometry={definition.geometry as readonly FigmaVectorLayer[]}
        width={321}
        height={195}
        prefix={`home-${slot.key}`}
        transform={matrix(definition.nodeTransform)}
      />
      <AnimatedUI.View
        testID={`home-${slot.key}-ui-closed-art`}
        style={[StyleSheet.absoluteFill, closed]}
      >
        <FixedImages
          images={source.images.filter((image) => image.rootId === closedRoot)}
          prefix={`home-${slot.key}-closed`}
        />
      </AnimatedUI.View>
      <AnimatedUI.View
        testID={`home-${slot.key}-ui-expanded-art`}
        style={[StyleSheet.absoluteFill, expanded]}
      >
        {slot.key === "store" && (
          <FigmaGeometry
            geometry={source.storeFold.geometry as readonly FigmaVectorLayer[]}
            width={321}
            height={195}
            prefix="home-store-fold"
            transform={matrix(source.storeFold.nodeTransform)}
          />
        )}
        {slot.key === "community" &&
          source.decorations.community.map((decoration, index) => (
            <View
              key={decoration.surfaceNodeId}
              style={{
                position: "absolute",
                left: (decoration.nodeTransform.m02 / 321) * slot.width,
                top: decoration.nodeTransform.m12,
                width: decoration.size.width,
                height: decoration.size.height,
              }}
            >
              <FigmaGeometry
                geometry={decoration.geometry as readonly FigmaVectorLayer[]}
                width={decoration.size.width}
                height={decoration.size.height}
                prefix={`home-community-decoration-${index}`}
              />
            </View>
          ))}
        <FixedImages
          images={source.images.filter(
            (image) => image.rootId === expandedRoot,
          )}
          prefix={`home-${slot.key}-expanded`}
        />
      </AnimatedUI.View>
    </View>
  );
}

// Source UV matrices and clip paths are prepared only at a React boundary.
// Motion worklets never parse paths, clone trees, or compose a scene bitmap.
function FixedImages({
  images,
  prefix,
}: {
  images: ReadonlyArray<(typeof source.images)[number]>;
  prefix: string;
}) {
  if (!images.length) return null;
  return (
    <Svg
      accessibilityElementsHidden
      style={StyleSheet.absoluteFill}
      width="100%"
      height={195}
      viewBox="0 0 321 195"
      preserveAspectRatio="none"
    >
      {images.map((image, index) => {
        const {
            m00: a,
            m10: b,
            m01: c,
            m11: d,
            m02: e,
            m12: f,
          } = image.paintTransform,
          det = a * d - b * c;
        const inverse = `matrix(${d / det} ${((-b / det) * image.size.y) / image.size.x} ${((-c / det) * image.size.x) / image.size.y} ${a / det} ${((c * f - d * e) / det) * image.size.x} ${((b * e - a * f) / det) * image.size.y})`;
        const asset = Object.values(mobileAssets).find(
          (asset) => asset.nodeId === image.assetNodeId,
        )!.source as ImageSourcePropType;
        const clip = `${prefix}-${index}`;
        return (
          <G
            key={image.sourceNodeId}
            transform={matrix(image.transform)}
            opacity={image.opacity}
          >
            <Defs>
              <ClipPath id={clip}>
                {image.clipPaths.length ? (
                  image.clipPaths.map((path, index) => (
                    <Path key={index} d={path.path} fillRule={path.fillRule} />
                  ))
                ) : (
                  <Rect
                    width={image.size.x}
                    height={image.size.y}
                    rx={image.cornerRadius}
                  />
                )}
              </ClipPath>
            </Defs>
            <G clipPath={`url(#${clip})`}>
              <Image
                href={asset}
                width={image.size.x}
                height={image.size.y}
                preserveAspectRatio="none"
                transform={inverse}
              />
            </G>
          </G>
        );
      })}
    </Svg>
  );
}
export function HomeCardMotion({
  recipe,
  slot,
  expanded,
  children,
}: PropsWithChildren<{
  recipe: MotionRecipe;
  slot: HomeCardMotionSlot;
  expanded: boolean;
}>) {
  const invalidation = useBackdropInvalidation(`home-control:${slot.key}`),
    release = useRef<(() => void) | null>(null);
  const { progress, to } = usePlatformMotion(recipe, {
    onEvent(event) {
      if (event.type === "start") {
        if (!release.current) release.current = invalidation.begin("motion");
      } else {
        release.current?.();
        release.current = null;
      }
    },
  });
  useEffect(
    () => () => {
      release.current?.();
      release.current = null;
    },
    [],
  );
  useEffect(() => {
    to(expanded ? 1 : 0);
  }, [expanded, recipe.key]);
  const closed = slot.closedHeight,
    delta = slot.expandedHeight - closed,
    translate = slot.translateY;
  const geometry = useAnimatedStyle(() => ({
    height: closed + delta * progress.value,
    transform: [{ translateY: translate * progress.value }],
  }));
  return (
    <Progress.Provider value={progress}>
      <Slot.Provider value={slot}>
        <AnimatedUI.View
          testID={`home-${slot.key}-ui-geometry`}
          style={[
            { width: "100%", position: "relative", overflow: "visible" },
            geometry,
          ]}
        >
          {children}
        </AnimatedUI.View>
      </Slot.Provider>
    </Progress.Provider>
  );
}
