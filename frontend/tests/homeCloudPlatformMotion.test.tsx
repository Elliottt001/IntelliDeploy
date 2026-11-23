// @vitest-environment happy-dom
import React, { act, Profiler } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { sourceControlStates } from "../design/sourceControlMotionEvidence";
import { getSourceMotion } from "../design/sourceMotionEvidence";
import { sampleSourceEasing } from "../features/navigation/sourceMotionPolicy";

const ui = vi.hoisted(() => ({
  frames: new Set<(f: any) => void>(),
  styles: new Map<string, () => any>(),
  trees: [] as any[],
}));
vi.mock("react-native", async () => ({
  ...(await vi.importActual<any>("react-native-web")),
  Platform: { OS: "ios" },
  AppState: {
    currentState: "active",
    addEventListener: () => ({ remove() {} }),
  },
  AccessibilityInfo: {
    isReduceMotionEnabled: async () => false,
    addEventListener: () => ({ remove() {} }),
  },
}));
// Only the native scheduling/device boundary is doubled, not motion math.
vi.mock("react-native-reanimated", () => ({
  default: {
    View: ({ testID, style, children }: any) => {
      ui.styles.set(testID, () =>
        Object.assign(
          {},
          ...[style].flat().map((s) => (typeof s === "function" ? s() : s)),
        ),
      );
      return <div data-testid={testID}>{children}</div>;
    },
  },
  useSharedValue: (value: any) => React.useRef({ value }).current,
  useAnimatedStyle: (fn: any) => fn,
  useFrameCallback: (fn: any) => {
    const ref = React.useRef(fn);
    ref.current = fn;
    React.useEffect(() => {
      const cb = (f: any) => ref.current(f);
      ui.frames.add(cb);
      return () => {
        ui.frames.delete(cb);
      };
    }, []);
  },
}));
vi.mock("react-native-worklets", () => ({
  scheduleOnUI: (fn: Function, ...args: any[]) => fn(...args),
  scheduleOnRN: (fn: Function, ...args: any[]) => fn(...args),
}));
vi.mock("../components/mobile/FigmaTree", () => ({
  FigmaTree: ({ node }: any) => {
    ui.trees.push(node);
    return null;
  },
}));
vi.mock("../components/mobile/SourceRouteTransition", () => ({
  useSourceRouteTransition: () => (motion: any, navigate: Function) =>
    navigate(),
}));
vi.mock("../components/mobile/useSourceTreeMotion", () => ({
  useSourceTreeMotion: (node: any) => node,
}));
import {
  HomeCloudMotion,
  HomeAvatarMotion,
} from "../features/home/HomeCloudMotion.native";
import { SourceAvatarMotion } from "../components/mobile/SourceAvatarMotion";

let root: Root, host: HTMLDivElement, commits: number;
beforeEach(() => {
  (globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
  ui.frames.clear();
  ui.styles.clear();
  ui.trees = [];
  commits = 0;
  host = document.createElement("div");
  root = createRoot(host);
});
afterEach(async () => {
  await act(async () => root.unmount());
  expect(ui.frames.size).toBe(0);
  vi.unstubAllEnvs();
});
const rows = [
  {
    Component: HomeCloudMotion,
    prefix: "home-cloud-ui",
    rest: "270:26318",
    active: "188:16981",
    motion: "266:21221",
    trigger: "ON_PRESS",
  },
  {
    Component: HomeAvatarMotion,
    prefix: "home-avatar-ui",
    rest: "270:26291",
    active: "188:16338",
    motion: "266:21194",
    trigger: "ON_HOVER",
  },
] as const;
function frame(timestamp: number) {
  ui.frames.forEach((fn) => fn({ timestamp }));
}
function render(row: (typeof rows)[number], active: boolean) {
  return (
    <Profiler id="layers" onRender={() => commits++}>
      <row.Component active={active} />
    </Profiler>
  );
}

test.each(rows)(
  "$prefix visible layers retain source affine samples without frame tree rebuilding",
  async (row) => {
    const source = getSourceMotion(row.motion, row.trigger)!,
      rest = sourceControlStates[row.rest],
      target = sourceControlStates[row.active];
    await act(async () => root.render(render(row, false)));
    await act(async () => root.render(render(row, true)));
    frame(0);
    const initial = commits,
      treeCount = ui.trees.length;
    for (const t of [0, 0.25, 0.5, 0.75, 1]) {
      frame(source.durationMs * t);
      const p = sampleSourceEasing(source, t);
      rest.children.forEach((node, i) => {
        const end = target.children[i],
          matrix = ui.styles.get(`${row.prefix}-layer-${i}`)?.()?.transform?.[0]
            ?.matrix;
        expect(matrix, `visible layer ${i}`).toHaveLength(16);
        for (const [index, key] of [
          [0, "m00"],
          [1, "m10"],
          [4, "m01"],
          [5, "m11"],
          [12, "m02"],
          [13, "m12"],
        ] as const)
          expect(matrix[index]).toBeCloseTo(
            node.transform[key] +
              (end.transform[key] - node.transform[key]) * p,
            7,
          );
      });
    }
    expect(source.durationMs).toBe(1022.0937728881836);
    expect(commits).toBe(initial);
    expect(ui.trees.length).toBe(treeCount);
    // All fixed endpoint paths/children survive unchanged; this is not pixel equality.
    rest.children.forEach((n) => expect(ui.trees).toContain(n));
    target.children.forEach((n) => expect(ui.trees).toContain(n));
  },
);

test.each(rows)(
  "$prefix release and second press preserve displayed position and velocity",
  async (row) => {
    const duration = getSourceMotion(row.motion, row.trigger)!.durationMs;
    await act(async () => root.render(render(row, true)));
    frame(0);
    const x = () =>
      ui.styles.get(`${row.prefix}-layer-1`)?.()?.transform?.[0]?.matrix?.[12];
    frame(duration * 0.5 - 0.000001);
    const previous = x();
    frame(duration * 0.5);
    const current = x();
    expect(current).toBeTypeOf("number");
    await act(async () => root.render(render(row, false)));
    frame(duration * 0.5);
    expect(x()).toBeCloseTo(current, 8);
    frame(duration * 0.5 + 0.000001);
    expect((x() - current) / 0.000001).toBeCloseTo(
      (current - previous) / 0.000001,
      4,
    );
    const releasing = x();
    await act(async () => root.render(render(row, true)));
    frame(duration * 0.5 + 0.000001);
    expect(x()).toBeCloseTo(releasing, 8);
    frame(duration * 2);
    expect(x()).toBeCloseTo(
      sourceControlStates[row.active].children[1].transform.m02,
      7,
    );
  },
);

test("cloud endpoints contain all25 complete glyph groups in unchanged source order", () => {
  const rest = sourceControlStates["270:26318"],
    target = sourceControlStates["188:16981"];
  expect(rest.children).toHaveLength(26);
  expect(target.children).toHaveLength(26);
  rest.children
    .slice(1)
    .forEach((word, i) =>
      expect(word.geometry.map((g) => g.path)).toEqual(
        target.children[i + 1].geometry.map((g) => g.path),
      ),
    );
});

test("only an explicitly opted-in home avatar selects native finite layers", async () => {
  vi.stubEnv("EXPO_PUBLIC_HOME_CLOUD_UI_DIAGNOSTIC", "1");
  const props = { homeDiagnostic: true, active: true };
  await act(async () => root.render(<SourceAvatarMotion {...props} />));
  expect(ui.frames.size).toBe(1);
  await act(async () => root.render(<SourceAvatarMotion active />));
  expect(ui.frames.size).toBe(0); // Community/other consumers never migrate.
  vi.unstubAllEnvs();
  await act(async () => root.render(<SourceAvatarMotion {...props} />));
  expect(ui.frames.size).toBe(0);
});

test("Web and interactive non-home avatars retain their existing route behavior", async () => {
  vi.stubEnv("EXPO_PUBLIC_HOME_CLOUD_UI_DIAGNOSTIC", "1");
  const native = await import("react-native"),
    platform = native.Platform as { OS: string };
  platform.OS = "web";
  try {
    await act(async () =>
      root.render(<SourceAvatarMotion homeDiagnostic active />),
    );
    expect(ui.frames.size).toBe(0);
  } finally {
    platform.OS = "ios";
  }
  await act(async () =>
    root.render(<SourceAvatarMotion homeDiagnostic interactive active />),
  );
  expect(ui.frames.size).toBe(0);
});

test.each(rows)(
  "$prefix optical alpha stays bounded while geometry keeps spring overshoot",
  async (row) => {
    const source = getSourceMotion(row.motion, row.trigger)!;
    await act(async () => root.render(render(row, true)));
    frame(0);
    let overshoot = false;
    for (let i = 1; i <= 100; i++) {
      frame((source.durationMs * i) / 100);
      const p = sampleSourceEasing(source, i / 100);
      if (p > 1) overshoot = true;
      expect(
        ui.styles.get(`${row.prefix}-layer-1-active`)?.()?.opacity,
      ).toBeCloseTo(Math.max(0, Math.min(1, p)), 7);
    }
    expect(overshoot).toBe(true);
  },
);
