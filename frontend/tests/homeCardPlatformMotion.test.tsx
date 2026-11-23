// @vitest-environment happy-dom
import React, { act, Profiler, useState } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { getSourceMotion } from "../design/sourceMotionEvidence";
import { motionRecipe } from "../design/runtime/motionRecipes";
import { sampleSourceEasing } from "../features/navigation/sourceMotionPolicy";

const ui = vi.hoisted(() => ({
  frames: new Set<(frame: any) => void>(),
  styles: new Map<string, () => any>(),
  queue: [] as Array<() => void>,
  geometryRenders: 0,
  leases: 0,
  oldMotions: 0,
  posts: {
    data: {
      items: [
        {
          title: "first title",
          author: "controlled author",
          body: "first body",
        },
      ],
    },
    loading: false,
    error: null as string | null,
    retry: () => {},
  },
  paths: [] as string[],
}));
vi.mock("react-native", async () => {
  const web = await vi.importActual<any>("react-native-web");
  return {
    ...web,
    Platform: {
      OS: "ios",
      select: (options: any) => options.ios ?? options.default,
    },
    AppState: {
      currentState: "active",
      addEventListener: () => ({ remove() {} }),
    },
    AccessibilityInfo: {
      isReduceMotionEnabled: async () => false,
      addEventListener: () => ({ remove() {} }),
    },
  };
});
// Native schedulers are isolated; production numeric controller and styles run.
// This proves bounded offline behavior, not UI thread/native presentation.
vi.mock("react-native-reanimated", () => ({
  default: {
    View: ({ testID, style, children }: any) => {
      if (testID)
        ui.styles.set(testID, () =>
          Object.assign(
            {},
            ...(Array.isArray(style) ? style : [style]).map((part) =>
              typeof part === "function" ? part() : part,
            ),
          ),
        );
      return <div data-testid={testID}>{children}</div>;
    },
    createAnimatedComponent:
      (Component: any) =>
      ({ testID, style, ...props }: any) => {
        const value = () =>
          Object.assign(
            {},
            ...(Array.isArray(style) ? style : [style]).map((part) =>
              typeof part === "function" ? part() : part,
            ),
          );
        if (testID) ui.styles.set(testID, value);
        return <Component {...props} testID={testID} style={value()} />;
      },
  },
  useSharedValue: (value: any) => React.useRef({ value }).current,
  useAnimatedStyle: (fn: any) => fn,
  useFrameCallback: (fn: any) => {
    const ref = React.useRef(fn);
    ref.current = fn;
    React.useEffect(() => {
      const callback = (frame: any) => ref.current(frame);
      ui.frames.add(callback);
      return () => {
        ui.frames.delete(callback);
      };
    }, []);
  },
}));
vi.mock("react-native-worklets", () => ({
  scheduleOnUI: (fn: Function, ...args: any[]) => fn(...args),
  scheduleOnRN: (fn: Function, ...args: any[]) =>
    ui.queue.push(() => fn(...args)),
}));
vi.mock("../components/mobile/FigmaTree", () => ({ FigmaTree: () => null }));
vi.mock("react-native-svg", () => {
  const Layer = ({ children }: any) => <div>{children}</div>;
  return {
    default: Layer,
    ClipPath: Layer,
    Defs: Layer,
    G: Layer,
    Image: Layer,
    Path: Layer,
    Rect: Layer,
  };
});
vi.mock("../design/generated/mobileAssetManifest", async () => {
  const { homeRenderEvidence } = await import("../design/homeRenderEvidence");
  return {
    mobileAssets: Object.fromEntries(
      homeRenderEvidence.images.map((image) => [
        image.assetNodeId,
        { nodeId: image.assetNodeId, source: { uri: "local-test-asset" } },
      ]),
    ),
  };
});
vi.mock("../components/mobile/glass/useBackdropInvalidation.native", () => ({
  useBackdropInvalidation: () => ({
    begin: () => {
      ui.leases++;
      let released = false;
      return () => {
        if (!released) {
          released = true;
          ui.leases--;
        }
      };
    },
  }),
}));
vi.mock("../components/mobile/FigmaGeometry", () => ({
  FigmaGeometry: () => {
    ui.geometryRenders++;
    return null;
  },
}));
import {
  HomeCardMotion,
  HomeCardMotionArtwork,
  type HomeCardMotionSlot,
} from "../features/home/HomeCardMotion.native";
import * as policy from "../features/home/homeMotionPolicy";
vi.mock("expo-router", () => ({
  Stack: { Screen: () => null },
  useLocalSearchParams: () => ({}),
  useRouter: () => ({ push: (path: string) => ui.paths.push(path) }),
}));
vi.mock("react-native-safe-area-context", () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));
vi.mock("../services/api", () => ({
  authAPI: {
    getMe: async () => ({ data: { username: "controlled local fixture" } }),
  },
}));
vi.mock("../features/community/useCommunityPosts", () => ({
  useCommunityPosts: () => ui.posts,
}));
vi.mock("../components/mobile/SourceRouteTransition", () => ({
  useSourceRouteTransition: () => () => {},
}));
vi.mock("../components/mobile/sourceRouteShared", () => ({
  SourceRouteNode: ({ children }: any) => children,
}));
vi.mock("../components/mobile/useSourceTreeMotion", () => ({
  useSourceTreeMotion: (node: any) => node,
}));
vi.mock("../components/mobile/useSourceMotion", async () => {
  const web = await vi.importActual<any>("react-native-web");
  return {
    useSourceMotion: () => {
      ui.oldMotions++;
      return {
        progress: React.useRef(new web.Animated.Value(0)).current,
        animateTo: () => {},
        cancel: () => {},
      };
    },
  };
});
vi.mock("../components/mobile/FigmaText", () => ({
  FigmaText: ({ evidence }: any) => <span>{evidence.characters}</span>,
}));
vi.mock("../features/home/HomeArtwork", () => ({
  HomeAvatar: () => null,
  HomeCardArtwork: () => null,
  matrix: () => "",
}));
vi.mock("../features/home/OrderedHomeCards", () => ({
  OrderedHomeCards: ({ children }: any) => children,
}));
vi.mock("../features/home/HomeMotionBackdrop", () => ({
  HomeFooterBackdrop: ({ children, scrollContent }: any) => (
    <>
      {scrollContent}
      {children}
    </>
  ),
  HomeControlBackdrop: ({ children, artwork }: any) => (
    <>
      {artwork}
      {children}
    </>
  ),
}));
vi.mock("../components/mobile/glass/LiveGlassBackdrop", () => ({
  LiveGlassBackdrop: ({ children, underlay }: any) => (
    <>
      {underlay}
      {children}
    </>
  ),
}));
vi.mock("../components/mobile/glass/useBackdropInvalidation", () => ({
  useBackdropInvalidation: () => ({
    contentCommitted() {},
    begin: () => () => {},
  }),
}));
vi.mock("../components/mobile", () => ({
  AppBackground: ({ children }: any) => children,
  BrandHeader: ({ action }: any) => action,
  BottomNav: () => null,
  MobileIcon: () => null,
  CircleAction: ({ testID, onPress }: any) => (
    <button data-testid={testID} onClick={onPress} />
  ),
}));

const cases = [
  {
    key: "store",
    closedHeight: 70,
    translateY: -119,
    node: "266:21248",
    target: "268:22904",
  },
  {
    key: "products",
    closedHeight: 69,
    translateY: -116,
    node: "266:21339",
    target: "268:23238",
  },
  {
    key: "community",
    closedHeight: 69,
    translateY: -122,
    node: "266:21373",
    target: "268:23572",
  },
  {
    key: "profile",
    closedHeight: 68,
    translateY: -113,
    node: "268:22898",
    target: "268:23906",
  },
] as const;
let root: Root, host: HTMLDivElement, commits: number;
beforeEach(() => {
  (globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
  ui.frames.clear();
  ui.styles.clear();
  ui.queue = [];
  ui.leases = 0;
  commits = 0;
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
});
afterEach(async () => {
  await act(async () => root.unmount());
  expect(ui.leases).toBe(0);
  host.remove();
  vi.unstubAllEnvs();
});
function frame(timestamp: number) {
  ui.frames.forEach((fn) => fn({ timestamp }));
}
function geometry(key: string) {
  return ui.styles.get(`home-${key}-ui-geometry`)?.();
}
function render(
  slot: HomeCardMotionSlot,
  recipe: ReturnType<typeof motionRecipe>,
  expanded: boolean,
  child: React.ReactNode = <span>native text</span>,
) {
  return (
    <Profiler id="home" onRender={() => commits++}>
      <HomeCardMotion slot={slot} recipe={recipe} expanded={expanded}>
        {child}
      </HomeCardMotion>
    </Profiler>
  );
}

test.each(cases)(
  "$key roundtrip preserves exact source trajectory and independent text metrics without frame commits",
  async (row) => {
    const source = getSourceMotion(row.node, "ON_HOVER", row.target)!,
      recipe = motionRecipe(source);
    const slot = {
      key: row.key,
      width: 321,
      closedHeight: row.closedHeight,
      expandedHeight: 195,
      translateY: row.translateY,
    };
    await act(async () =>
      root.render(
        render(
          slot,
          recipe,
          false,
          <span style={{ fontSize: 16, lineHeight: "20px", width: 229 }}>
            live title
          </span>,
        ),
      ),
    );
    expect(geometry(row.key)?.height).toBe(row.closedHeight);
    await act(async () => root.render(render(slot, recipe, true)));
    const initial = commits;
    frame(0);
    for (const t of [0, 0.25, 0.5, 0.75, 1]) {
      frame(recipe.durationMs * t);
      const p = sampleSourceEasing(source, t),
        style = geometry(row.key);
      expect(style?.height).toBeCloseTo(
        row.closedHeight + (195 - row.closedHeight) * p,
        7,
      );
      expect(style?.transform).toHaveLength(1);
      expect(style?.transform[0].translateY).toBeCloseTo(row.translateY * p, 7);
    }
    expect(recipe.durationMs).toBe(638.8086080551147);
    expect(commits).toBe(initial);
    await act(async () => root.render(render(slot, recipe, false)));
    frame(recipe.durationMs);
    for (const t of [0.25, 0.5, 0.75, 1]) {
      frame(recipe.durationMs * (1 + t));
      expect(geometry(row.key)?.height).toBeCloseTo(
        195 + (row.closedHeight - 195) * sampleSourceEasing(source, t),
        7,
      );
    }
    expect(geometry(row.key)?.height).toBe(row.closedHeight);
  },
);

test("halfway reversal preserves displayed height and velocity while live content updates remain discrete", async () => {
  const recipe = motionRecipe(
    getSourceMotion("266:21248", "ON_HOVER", "268:22904")!,
  );
  const slot: HomeCardMotionSlot = {
    key: "store",
    width: 321,
    closedHeight: 70,
    expandedHeight: 195,
    translateY: -119,
  };
  await act(async () => root.render(render(slot, recipe, true)));
  frame(0);
  frame(recipe.durationMs * 0.5 - 0.000001);
  const before = geometry("store")?.height;
  frame(recipe.durationMs * 0.5);
  const height = geometry("store")?.height;
  expect(height).toBeGreaterThan(70);
  await act(async () => root.render(render(slot, recipe, false)));
  frame(recipe.durationMs * 0.5);
  expect(geometry("store")?.height).toBeCloseTo(height, 8);
  frame(recipe.durationMs * 0.5 + 0.000001);
  expect((geometry("store")?.height - height) / 0.000001).toBeCloseTo(
    (height - before) / 0.000001,
    5,
  );
  let update!: (value: string) => void;
  function LivePost() {
    const [text, set] = useState("first public post");
    update = set;
    return (
      <span style={{ fontSize: 12, lineHeight: "20px", width: 229 }}>
        {text}
      </span>
    );
  }
  await act(async () => root.render(render(slot, recipe, true, <LivePost />)));
  await act(async () => update("updated public post"));
  expect(host.textContent).toBe("updated public post");
  const text = host.querySelector("span")!;
  expect(text.style.fontSize).toBe("12px");
  expect(text.style.lineHeight).toBe("20px");
  expect(text.style.width).toBe("229px");
  const count = commits;
  for (let i = 1; i <= 80; i++) frame(1000 + i * 10);
  expect(commits).toBe(count);
  expect(text.style.transform).toBe("");
  expect(
    geometry("store")?.transform.every((item: any) =>
      Object.keys(item).every((key) => key === "translateY"),
    ),
  ).toBe(true);
});

test.each(cases)(
  "$key artwork uses finite endpoint alpha without React or geometry work on frames",
  async (row) => {
    const recipe = motionRecipe(
      getSourceMotion(row.node, "ON_HOVER", row.target)!,
    );
    const slot = {
      key: row.key,
      width: 321,
      closedHeight: row.closedHeight,
      expandedHeight: 195,
      translateY: row.translateY,
    };
    await act(async () =>
      root.render(
        render(slot, recipe, true, <HomeCardMotionArtwork slot={slot} />),
      ),
    );
    frame(0);
    expect(ui.styles.get(`home-${row.key}-ui-expanded-art`)?.()?.opacity).toBe(
      0,
    );
    const initial = commits,
      geometryCount = ui.geometryRenders;
    frame(recipe.durationMs * 0.25);
    expect(
      ui.styles.get(`home-${row.key}-ui-expanded-art`)?.()?.opacity,
    ).toBeCloseTo(0.8524334361939796, 7);
    for (let index = 26; index <= 100; index++)
      frame((recipe.durationMs * index) / 100);
    expect(ui.styles.get(`home-${row.key}-ui-expanded-art`)?.()?.opacity).toBe(
      1,
    );
    expect(commits).toBe(initial);
    expect(ui.geometryRenders).toBe(geometryCount);
  },
);

test.each(cases)(
  "$key policy supplies original geometry and the hover-to-expanded source recipe",
  (row) => {
    const api = policy as unknown as Partial<{
      getHomeCardMotion(key: string): ReturnType<typeof motionRecipe>;
      getHomeCardMotionSlot(key: string, width: number): HomeCardMotionSlot;
    }>;
    expect(api.getHomeCardMotionSlot?.(row.key, 390)).toEqual({
      key: row.key,
      width: 390,
      closedHeight: row.closedHeight,
      expandedHeight: 195,
      translateY: row.translateY,
    });
    expect(api.getHomeCardMotion?.(row.key)).toEqual(
      motionRecipe(getSourceMotion(row.node, "ON_HOVER", row.target)!),
    );
  },
);

test("explicit native Home path renders four motion consumers and updated latest posts without old card motion", async () => {
  vi.stubEnv("EXPO_PUBLIC_HOME_CARD_UI_DIAGNOSTIC", "1");
  ui.oldMotions = 0;
  const { MobileHome } = await import("../features/home/MobileHome");
  await act(async () =>
    root.render(
      <Profiler id="product" onRender={() => commits++}>
        <MobileHome />
      </Profiler>,
    ),
  );
  expect(ui.oldMotions).toBe(0);
  for (const row of cases)
    expect(ui.styles.has(`home-${row.key}-ui-geometry`)).toBe(true);
  expect(ui.styles.get("home-card-community")?.()?.height).toBe(69);
  await act(async () =>
    host
      .querySelector<HTMLElement>('[data-testid="home-card-community"]')!
      .click(),
  );
  const scroll = host.querySelector('[data-testid="home-community-latest"]');
  expect(scroll?.textContent).toContain("first title");
  expect(scroll?.textContent).toContain("controlled author");
  expect(scroll?.textContent).toContain("first body");
  ui.posts = {
    ...ui.posts,
    data: {
      items: [{ title: "new title", author: "new author", body: "new body" }],
    },
  };
  await act(async () =>
    root.render(
      <Profiler id="product" onRender={() => commits++}>
        <MobileHome />
      </Profiler>,
    ),
  );
  expect(host.querySelector('[data-testid="home-community-latest"]')).toBe(
    scroll,
  );
  expect(scroll?.textContent).toContain("new title");
  expect(scroll?.textContent).toContain("new author");
  expect(scroll?.textContent).toContain("new body");
  const count = commits;
  for (let index = 0; index <= 80; index++) frame(index * 10);
  expect(commits).toBe(count);
  expect(ui.styles.get("home-card-community")?.()?.height).toBe(195);
});

test("default Home retains legacy card motion until native diagnostic acceptance", async () => {
  ui.oldMotions = 0;
  const { MobileHome } = await import("../features/home/MobileHome");
  await act(async () => root.render(<MobileHome />));
  expect(ui.oldMotions).toBeGreaterThanOrEqual(4);
  expect(ui.frames.size).toBe(0);
});

test("Web ignores the native diagnostic opt-in and preserves the source path", async () => {
  vi.stubEnv("EXPO_PUBLIC_HOME_CARD_UI_DIAGNOSTIC", "1");
  const native = await import("react-native");
  const platform = native.Platform as { OS: string };
  const original = platform.OS;
  platform.OS = "web";
  try {
    ui.oldMotions = 0;
    const { MobileHome } = await import("../features/home/MobileHome");
    await act(async () => root.render(<MobileHome />));
    expect(ui.oldMotions).toBeGreaterThanOrEqual(4);
    expect(ui.frames.size).toBe(0);
  } finally {
    platform.OS = original;
  }
});

test("capture motion leases survive reverse and release on settled or real unmount", async () => {
  const recipe = policy.getHomeCardMotion("store");
  const slot = policy.getHomeCardMotionSlot("store", 321);
  const flush = () => {
    while (ui.queue.length) ui.queue.shift()!();
  };
  await act(async () => root.render(render(slot, recipe, true)));
  frame(0);
  flush();
  expect(ui.leases).toBe(1);
  frame(100);
  await act(async () => root.render(render(slot, recipe, false)));
  frame(100);
  flush();
  expect(ui.leases).toBe(1);
  frame(100 + recipe.durationMs);
  flush();
  expect(ui.leases).toBe(0);
  await act(async () => root.render(render(slot, recipe, true)));
  frame(1000);
  flush();
  expect(ui.leases).toBe(1);
  await act(async () => root.unmount());
  expect(ui.leases).toBe(0);
  flush();
  expect(ui.leases).toBe(0);
});
