// @vitest-environment happy-dom
import React, { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, test, vi } from "vitest";

const captures = vi.hoisted(() => [] as any[]);
vi.mock("../components/mobile/glass/LiveGlassBackdrop.native", () => ({
  LiveGlassBackdrop: (props: any) => {
    captures.push(props);
    return (
      <>
        {props.underlay}
        {props.children}
      </>
    );
  },
}));
vi.mock("../features/home/HomeCardCaptureScope.native", () => ({
  useOptionalHomeCardCaptureScope: () => null,
}));
import { HomeFooterBackdrop } from "../features/home/HomeMotionBackdrop.native";
let root: Root, host: HTMLDivElement;
beforeEach(() => {
  (globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
  captures.length = 0;
  host = document.createElement("div");
  root = createRoot(host);
});
afterEach(async () => {
  await act(async () => root.unmount());
});
const required = [
  "home-content-prefix",
  ...["store", "products", "community", "profile"].map(
    (k) => `home-card-prefix:${k}`,
  ),
  ...["store", "products", "community", "profile"].map(
    (k) => `home-control:${k}`,
  ),
];

test("default footer retains legacy optical inputs before material capability approval", async () => {
  await act(async () =>
    root.render(
      <HomeFooterBackdrop
        scrollContent={<span>real moving content</span>}
      >
        <span>footer</span>
      </HomeFooterBackdrop>,
    ),
  );
  expect(captures.at(-1).additionalDependencies).toEqual(required);
  expect(host.textContent).toBe("real moving contentfooter");
  expect(captures.at(-1).captureId).toBe("home-footer-prefix");
  expect(captures.at(-1).mode).toBe("flow");
});

test("explicit scoped earlier inputs remain supported and are deduplicated", async () => {
  await act(async () =>
    root.render(
      <HomeFooterBackdrop
        dependencies={[
          "page-atmosphere",
          "home-content-prefix",
          "page-atmosphere",
        ]}
        scrollContent={null}
      />,
    ),
  );
  expect(captures.at(-1).additionalDependencies).toEqual(["page-atmosphere", "home-content-prefix"]);
});

test("footer rejects self feedback before mounting capture work", async () => {
  await expect(
    act(async () =>
      root.render(
        <HomeFooterBackdrop
          dependencies={["home-footer-prefix"]}
          scrollContent={null}
        />,
      ),
    ),
  ).rejects.toThrow("home footer");
  expect(captures).toHaveLength(0);
});
