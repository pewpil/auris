import type { Locator, Page } from "@playwright/test";
import { expect, test } from "@playwright/test";

const READOUT_TERMS: readonly string[] = [
  "Board",
  "Camera",
  "Camera mount",
  "Controller",
  "Sensors",
  "Strap keepers",
  "USB links",
  "Passives",
];

const READOUT_VALUES: readonly string[] = [
  "96 × 48 × 1.6 mm 2-layer carrier · 102 × 54 × 30.1 mm two-shell casing (provisional)",
  "CAM1 · OV9281 USB UVC · front left, 25 × 25 mm · Ø10 mm lens behind Ø26 mm front aperture",
  "4× 4.0 mm standoffs, 4× M2 through H5–H8 · screwed only; no electrical connection to ESP32 or carrier",
  "U1 · 30-pin ESP32 DevKit V1 · back centre-right, antenna keep-out at −x",
  "U2 MPU6050 head IMU above U3 HMC5883L magnetometer · front centre-right",
  "Case_Front integral left & right side loops · 22 × 4 mm slots for a ~20 mm strap · strap not included",
  "Two direct host links, no hub: CAM1 exits left via Case_Front; U1 exits right via Case_Back",
  "C1/C2 100 nF · C3 100 µF · R1/R2 4.7 kΩ pull-ups (DNP by default)",
];

const FALLBACK_FACTS: readonly string[] = [
  "Carrier 96 × 48 × 1.6 mm in a 102 × 54 × 30.1 mm two-shell casing (2 mm walls, provisional); 4× M2.5 hex bolts through H1–H4",
  "Case_Front has a Ø26 mm lens aperture over CAM1, 4× 4.0 mm standoffs through H5–H8, and integral left/right strap keepers with 22 × 4 mm slots for a ~20 mm strap (strap not included)",
  "CAM1 OV9281 camera is front-left and screwed only, with no electrical connection to the ESP32 or carrier; its own USB cable exits left through the Case_Front opening directly to the host",
  "U1 30-pin ESP32 DevKit V1 on the back centre-right; its own USB cable exits right through the Case_Back opening directly to the host; two direct host USB links, no hub",
  "U2 MPU6050 head IMU above U3 HMC5883L magnetometer on the front centre-right; antenna keep-out at U1's -x end; C1–C3, R1/R2 (DNP)",
];

const READOUT_NOTE: string =
  "Provisional layout, not live hardware data. The two-shell 102 × 54 × 30.1 mm casing (2 mm walls) and strap keepers are a provisional blockout, not fabrication authority; no head strap is included. Case_Front carries the Ø26 mm camera aperture and left USB-C opening; Case_Back carries the right USB opening. Four M2.5 hex bolts close the shells through H1–H4. CAM1 is screwed to the front on 4.0 mm standoffs and connects directly to the host by its own USB-C cable through the left opening, with no electrical connection to the ESP32 or carrier nets. The back-side ESP32 has its own direct USB cable through the right opening: two host USB links, no hub. Module sizes, heights and the camera connector edge are assumed. Positions can change.";

function pageHeader(page: Page): Locator {
  return page.locator("header").first();
}

function buttonNamed(page: Page, name: string): Locator {
  return page.getByRole("button", { name, exact: true });
}

/**
 * Resolves the element's `aria-describedby` references and returns their
 * combined text, so a dangling or stale reference fails the assertion.
 */
async function describedText(locator: Locator): Promise<string> {
  return await locator.evaluate((element: Element): string => {
    const ids: readonly string[] = (element.getAttribute("aria-describedby") ?? "")
      .split(/\s+/)
      .filter((id: string): boolean => id.length > 0);
    return ids
      .map((id: string): string => document.getElementById(id)?.textContent ?? "")
      .join(" ");
  });
}

// Every test in this file creates a real WebGL context for the headpiece stage.
// Run them serially so the default worker pool does not starve software-rendered
// WebGL and leave unrelated pages waiting on the Three.js chunk.
test.describe.configure({ mode: "serial" });

/**
 * Holds the Three.js chunk request until the returned release function is
 * called. The chunk is identified by payload size, not by its hashed file name,
 * so a Vite chunk rename cannot silently stop gating: Three.js is by far the
 * largest script the page loads (the app's own entry chunk stays well below the
 * threshold).
 */
async function gateThreeChunk(page: Page): Promise<() => void> {
  let release: () => void = () => undefined;
  const gate: Promise<void> = new Promise<void>((resolve: () => void) => {
    release = resolve;
  });
  let gated: boolean = false;
  await page.route("**/*.js", async (route) => {
    const response = await route.fetch();
    const body: string = await response.text();
    if (!gated && body.length > 250_000) {
      gated = true;
      await gate;
    }
    await route.fulfill({ response, body });
  });
  return release;
}

test.describe("/headpiece", () => {
  test("loads without a session and shows the ready model, notes and navigation", async ({
    page,
  }) => {
    await page.goto("/headpiece");

    await expect(page.getByRole("heading", { level: 1, name: "Headpiece view" })).toBeVisible();
    await expect(
      page.getByText(
        "A provisional model of the headpiece carrier. Choose a view to inspect the camera, sensors and ESP32; the notes beside it name each part.",
      ),
    ).toBeVisible();

    // Public route: no session gate, no sign-in action, no sign-out.
    await expect(page.getByRole("region", { name: "Your session ended" })).toHaveCount(0);
    const header = pageHeader(page);
    expect(
      (await header.locator("a").allTextContents()).map((text: string): string => text.trim()),
    ).toEqual(["Pointer view", "Dashboard"]);
    await expect(header.getByRole("link", { name: "Pointer view" })).toHaveAttribute(
      "href",
      "/pointer",
    );
    await expect(header.getByRole("link", { name: "Dashboard" })).toHaveAttribute("href", "/");
    await expect(header.getByRole("link", { name: "Sign in" })).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Sign out" })).toHaveCount(0);

    await expect(page.getByRole("heading", { level: 2, name: "Headpiece model" })).toBeVisible();
    await expect(page.getByRole("region", { name: "Headpiece model" })).not.toHaveAttribute(
      "aria-busy",
      /.*/,
    );
    await expect(page.getByText("Provisional", { exact: true })).toBeVisible();
    await expect(page.getByRole("group", { name: "View preset" })).toBeVisible();

    const front = buttonNamed(page, "Front");
    await expect(front).toBeEnabled();
    await expect(front).toHaveAttribute("aria-pressed", "true");
    await expect(buttonNamed(page, "Back")).toHaveAttribute("aria-pressed", "false");
    await expect(buttonNamed(page, "Top")).toHaveAttribute("aria-pressed", "false");
    expect(await buttonNamed(page, "Reset view").getAttribute("aria-pressed")).toBeNull();

    const canvas = page.locator("canvas[role='img']");
    await expect(canvas).toBeVisible();
    await expect(canvas).toHaveAttribute("role", "img");
    await expect(canvas).toHaveAttribute("aria-label", "Headpiece model, Front view");
    await expect.poll(async (): Promise<string> => await describedText(canvas)).toContain(
      "shown from the front or outward face",
    );
    await expect.poll(async (): Promise<string> => await describedText(canvas)).toContain(
      "The casing is closed by four M2.5 hex bolts through H1–H4 on integral Ø4.4 millimetre bosses in both shells, with Ø2.5 millimetre shanks; camera holes H5–H8 pass through under CAM1.",
    );
    const figure = page.locator("figure").first();
    await expect.poll(async (): Promise<string> => await describedText(figure)).toContain(
      "Headpiece carrier model on a dark stage, shown from the front or outward face.",
    );
    await expect.poll(async (): Promise<string> => await describedText(figure)).toContain(
      "Four M2.5 hex bolts close the shells through H1–H4 on integral Ø4.4 millimetre bosses in both shells, with Ø2.5 millimetre shanks.",
    );
    await expect(page.getByText("Front view · provisional headpiece layout")).toBeVisible();

    const readout = page.getByRole("complementary", { name: "Model notes" });
    await expect(readout).toBeVisible();
    await expect(readout.locator("dt")).toHaveCount(8);
    expect(await readout.locator("dt").allTextContents()).toEqual(READOUT_TERMS);
    expect(await readout.locator("dd").allTextContents()).toEqual(READOUT_VALUES);
    await expect(readout.locator("dt span[aria-hidden='true']")).toHaveCount(4);
    await expect(readout).toContainText(READOUT_NOTE);

    await expect(page.getByText("Auris dashboard")).toBeVisible();
    await expect(page.getByText("Local network only")).toBeVisible();
  });

  test("switches views and resets from the preset group", async ({ page }) => {
    await page.goto("/headpiece");
    const front = buttonNamed(page, "Front");
    await expect(front).toBeEnabled();
    const canvas = page.locator("canvas[role='img']");
    const figure = page.locator("figure").first();

    await expect.poll(async (): Promise<string> => await describedText(canvas)).toContain(
      "shown from the front or outward face",
    );

    await buttonNamed(page, "Back").click();

    await expect(buttonNamed(page, "Back")).toHaveAttribute("aria-pressed", "true");
    await expect(front).toHaveAttribute("aria-pressed", "false");
    await expect(page.getByText("Back view · provisional headpiece layout")).toBeVisible();
    await expect(canvas).toHaveAttribute("aria-label", "Headpiece model, Back view");
    await expect(canvas).toHaveAttribute("role", "img");
    await expect.poll(async (): Promise<string> => await describedText(canvas)).toContain(
      "shown from the back or head side",
    );
    await expect.poll(async (): Promise<string> => await describedText(canvas)).toContain(
      "Four M2.5 hex bolts close the shells through H1–H4 on integral Ø4.4 millimetre bosses in both shells, with Ø2.5 millimetre shanks.",
    );
    await expect.poll(async (): Promise<string> => await describedText(figure)).toContain(
      "Headpiece carrier model on a dark stage, shown from the back or head side.",
    );
    await expect.poll(async (): Promise<string> => await describedText(figure)).toContain(
      "Four M2.5 hex bolts close the shells through H1–H4 on integral Ø4.4 millimetre bosses in both shells, with Ø2.5 millimetre shanks.",
    );

    await buttonNamed(page, "Top").click();

    await expect(buttonNamed(page, "Top")).toHaveAttribute("aria-pressed", "true");
    await expect(page.getByText("Top view · provisional headpiece layout")).toBeVisible();
    await expect(canvas).toHaveAttribute("aria-label", "Headpiece model, Top view");
    await expect(canvas).toHaveAttribute("role", "img");
    await expect.poll(async (): Promise<string> => await describedText(canvas)).toContain(
      "seen in plan",
    );
    await expect.poll(async (): Promise<string> => await describedText(canvas)).toContain(
      "Four M2.5 hex bolts close the shells through H1–H4 on integral Ø4.4 millimetre bosses in both shells, with Ø2.5 millimetre shanks; camera holes H5–H8 pass through under CAM1.",
    );
    await expect.poll(async (): Promise<string> => await describedText(figure)).toContain(
      "Headpiece carrier model on a dark stage, shown in plan.",
    );
    await expect.poll(async (): Promise<string> => await describedText(figure)).toContain(
      "Four M2.5 hex bolts close the shells through H1–H4 on integral Ø4.4 millimetre bosses in both shells, with Ø2.5 millimetre shanks; H5–H8 pass through under CAM1.",
    );

    await buttonNamed(page, "Reset view").click();

    await expect(front).toHaveAttribute("aria-pressed", "true");
    await expect(page.getByText("Front view · provisional headpiece layout")).toBeVisible();
    await expect(canvas).toHaveAttribute("aria-label", "Headpiece model, Front view");
    await expect(canvas).toHaveAttribute("role", "img");
  });

  test("navigates between the headpiece, pointer and dashboard views from the header", async ({
    page,
  }) => {
    await page.goto("/headpiece");

    await pageHeader(page).getByRole("link", { name: "Pointer view" }).click();
    await expect(page).toHaveURL(/\/pointer$/);
    await expect(page.getByRole("heading", { level: 1, name: "Pointer view" })).toBeVisible();

    await pageHeader(page).getByRole("link", { name: "Headpiece view" }).click();
    await expect(page).toHaveURL(/\/headpiece$/);
    await expect(page.getByRole("heading", { level: 1, name: "Headpiece view" })).toBeVisible();

    await pageHeader(page).getByRole("link", { name: "Dashboard" }).click();
    await expect(page).toHaveURL(/\/$/);
    await expect(page.getByRole("heading", { level: 1, name: "Test sessions" })).toBeVisible();
  });

  test("is reachable from the home header Headpiece view link", async ({ page }) => {
    await page.goto("/");

    const homeHeader = pageHeader(page);
    expect(
      (await homeHeader.locator("a").allTextContents()).map((text: string): string => text.trim()),
    ).toEqual(["Pointer view", "Headpiece view", "Sign in"]);
    await homeHeader.getByRole("link", { name: "Headpiece view" }).click();

    await expect(page).toHaveURL(/\/headpiece$/);
    await expect(page.getByRole("heading", { level: 1, name: "Headpiece view" })).toBeVisible();
  });

  test("shows the loading state while the 3D chunk is still arriving", async ({ page }) => {
    const releaseThree: () => void = await gateThreeChunk(page);

    await page.goto("/headpiece");

    await expect(page.getByRole("region", { name: "Headpiece model" })).toHaveAttribute(
      "aria-busy",
      "true",
    );
    await expect(page.getByRole("status")).toContainText("Preparing the headpiece model…");
    await expect(page.getByRole("status")).toContainText(
      "The 3D view is starting. The model notes stay available while it loads.",
    );
    await expect(buttonNamed(page, "Front")).toBeDisabled();
    await expect(buttonNamed(page, "Reset view")).toBeDisabled();
    await expect(page.getByText("Starting the 3D view")).toBeVisible();
    const readout = page.getByRole("complementary", { name: "Model notes" });
    await expect(readout).toBeVisible();
    await expect(readout).toContainText(READOUT_NOTE);

    releaseThree();

    await expect(buttonNamed(page, "Front")).toBeEnabled();
    await expect(page.getByRole("status")).toHaveCount(0);
  });

  test("falls back when WebGL is unavailable and recovers on retry", async ({ page }) => {
    await page.addInitScript(() => {
      interface HeadpieceE2E extends Window {
        headpieceE2EFailWebGL?: boolean;
      }
      const scope: HeadpieceE2E = window as HeadpieceE2E;
      scope.headpieceE2EFailWebGL = true;
      const original: typeof HTMLCanvasElement.prototype.getContext =
        HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function (
        this: HTMLCanvasElement,
        contextId: string,
        ...args: unknown[]
      ): RenderingContext | null {
        if (scope.headpieceE2EFailWebGL === true && contextId.startsWith("webgl")) {
          return null;
        }
        return Reflect.apply(original, this, [contextId, ...args]) as RenderingContext | null;
      } as typeof HTMLCanvasElement.prototype.getContext;
    });

    await page.goto("/headpiece");

    await expect(
      page.getByRole("heading", { level: 2, name: "3D view unavailable" }),
    ).toBeVisible();
    await expect(
      page.getByText(
        "This browser couldn't start the interactive model. The essentials of the headpiece layout:",
      ),
    ).toBeVisible();
    const facts = page.getByRole("alert").locator("ul li");
    await expect(facts).toHaveCount(5);
    expect(await facts.allTextContents()).toEqual(FALLBACK_FACTS);
    await expect(buttonNamed(page, "Front")).toBeDisabled();
    await expect(buttonNamed(page, "Reset view")).toBeDisabled();
    await expect(page.getByText("Static summary · provisional headpiece layout")).toBeVisible();
    const readout = page.getByRole("complementary", { name: "Model notes" });
    await expect(readout).toBeVisible();
    await expect(readout).toContainText(READOUT_NOTE);

    // The failure itself never steals focus from the page.
    expect(await page.evaluate(() => document.activeElement?.tagName)).toBe("BODY");

    // A failed retry moves focus to the retry action...
    await buttonNamed(page, "Try again").click();
    await expect(buttonNamed(page, "Try again")).toBeFocused();

    // ...and a successful one moves it to the stage heading.
    await page.evaluate(() => {
      (window as Window & { headpieceE2EFailWebGL?: boolean }).headpieceE2EFailWebGL = false;
    });
    await buttonNamed(page, "Try again").click();

    await expect(buttonNamed(page, "Front")).toBeEnabled();
    await expect(page.getByText("Front view · provisional headpiece layout")).toBeVisible();
    await expect(page.locator("canvas[role='img']")).toBeVisible();
    await expect(page.getByRole("heading", { level: 2, name: "Headpiece model" })).toBeFocused();
  });

  test("recovers from a lost WebGL context through Try again", async ({ page }) => {
    await page.goto("/headpiece");
    const front = buttonNamed(page, "Front");
    await expect(front).toBeEnabled();
    const canvas = page.locator("canvas[role='img']");
    await expect(canvas).toBeVisible();

    await canvas.evaluate((element: HTMLCanvasElement) => {
      element.dispatchEvent(new Event("webglcontextlost", { cancelable: true }));
    });

    await expect(page.getByRole("alert")).toBeVisible();
    await expect(
      page.getByRole("heading", { level: 2, name: "3D view unavailable" }),
    ).toBeVisible();
    await expect(front).toBeDisabled();

    await buttonNamed(page, "Try again").click();

    await expect(front).toBeEnabled();
    await expect(page.locator("canvas[role='img']")).toBeVisible();
    await expect(page.getByRole("heading", { level: 2, name: "Headpiece model" })).toBeFocused();
  });

  test("operates the header links and view presets with the keyboard only", async ({ page }) => {
    await page.goto("/headpiece");
    const front = buttonNamed(page, "Front");
    await expect(front).toBeEnabled();

    // Tab order from the top of the page: header Pointer view, Dashboard, then presets.
    await page.keyboard.press("Tab");
    await expect(pageHeader(page).getByRole("link", { name: "Pointer view" })).toBeFocused();
    await page.keyboard.press("Tab");
    await expect(pageHeader(page).getByRole("link", { name: "Dashboard" })).toBeFocused();
    await page.keyboard.press("Tab");
    await expect(front).toBeFocused();
    expect(
      await page.evaluate(() => document.activeElement?.matches(":focus-visible") ?? false),
    ).toBe(true);

    await page.keyboard.press("Tab");
    await expect(buttonNamed(page, "Back")).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(buttonNamed(page, "Back")).toHaveAttribute("aria-pressed", "true");

    await page.keyboard.press("Tab");
    await expect(buttonNamed(page, "Top")).toBeFocused();
    await page.keyboard.press("Space");
    await expect(buttonNamed(page, "Top")).toHaveAttribute("aria-pressed", "true");

    await page.keyboard.press("Tab");
    await expect(buttonNamed(page, "Reset view")).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(front).toHaveAttribute("aria-pressed", "true");
  });

  test("stops the loading spinner and view transitions under reduced motion", async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: "no-preference" });
    const releaseThree: () => void = await gateThreeChunk(page);
    await page.goto("/headpiece");

    const status = page.getByRole("status");
    await expect(status).toContainText("Preparing the headpiece model…");
    const spinner = status.locator("span[aria-hidden='true']").first();
    const animationName = (): Promise<string> =>
      spinner.evaluate((element: Element): string => getComputedStyle(element).animationName);
    const runningAnimations = (): Promise<number> =>
      page.evaluate(
        (): number =>
          document
            .getAnimations()
            .filter((animation: Animation): boolean => animation.playState === "running").length,
      );

    // CSS Modules hash the keyframe name, so match the local name, not the hash.
    expect(await animationName()).toMatch(/spin/);
    await page.emulateMedia({ reducedMotion: "reduce" });
    expect(await animationName()).toBe("none");

    releaseThree();
    await expect(buttonNamed(page, "Front")).toBeEnabled();
    await expect.poll(runningAnimations).toBe(0);

    await buttonNamed(page, "Back").click();
    await expect(page.getByText("Back view · provisional headpiece layout")).toBeVisible();
    await expect.poll(runningAnimations).toBe(0);
  });

  test("fits 200% zoom (640px), 390px and 320px viewports without horizontal scroll", async ({
    page,
  }) => {
    await page.goto("/headpiece");
    await expect(buttonNamed(page, "Front")).toBeEnabled();
    const stage = page.getByRole("region", { name: "Headpiece model" });
    const readout = page.getByRole("complementary", { name: "Model notes" });
    const canvas = page.locator("canvas[role='img']");
    const labels = page.locator("[data-label]");
    const labelCount: number = await labels.count();

    // 640 CSS px is the layout width of a 1280 px window at 200% browser zoom.
    for (const width of [640, 390, 320]) {
      await page.setViewportSize({ width, height: 900 });

      const metrics = await page.evaluate(() => ({
        scrollWidth: document.documentElement.scrollWidth,
        clientWidth: document.documentElement.clientWidth,
      }));
      expect(metrics.scrollWidth, `horizontal overflow at ${width}px`).toBeLessThanOrEqual(
        metrics.clientWidth,
      );
      await expect(page.getByRole("heading", { level: 1, name: "Headpiece view" })).toBeVisible();
      await expect(stage).toBeVisible();
      await expect(readout).toBeVisible();
      await expect(canvas).toBeVisible();
      await expect(buttonNamed(page, "Front")).toBeVisible();
      await expect(pageHeader(page).getByRole("link", { name: "Pointer view" })).toBeVisible();
      await expect(pageHeader(page).getByRole("link", { name: "Dashboard" })).toBeVisible();

      // Below 720px the layout is one column: the readout stacks under the stage.
      const stageBox = await stage.boundingBox();
      const readoutBox = await readout.boundingBox();
      expect(stageBox, `stage box at ${width}px`).not.toBeNull();
      expect(readoutBox, `readout box at ${width}px`).not.toBeNull();
      if (stageBox !== null && readoutBox !== null) {
        expect(readoutBox.y, `readout stacks below the stage at ${width}px`).toBeGreaterThanOrEqual(
          stageBox.y + stageBox.height - 1,
        );
        expect(readoutBox.x, `readout left edge at ${width}px`).toBeGreaterThanOrEqual(0);
        expect(
          readoutBox.x + readoutBox.width,
          `readout right edge at ${width}px`,
        ).toBeLessThanOrEqual(width + 1);
      }
      // The readout wraps its long values instead of overflowing its card.
      expect(
        await readout.evaluate((element: Element): boolean => {
          return element.scrollWidth <= element.clientWidth + 1;
        }),
        `readout horizontal overflow at ${width}px`,
      ).toBe(true);

      // Below 720 px the decorative illustration labels are hidden by the layout.
      if (labelCount > 0) {
        const hiddenLabels: number = await labels.evaluateAll((elements: Element[]): number =>
          elements.filter((element: Element): boolean => {
            const computed: CSSStyleDeclaration = getComputedStyle(element);
            return (
              element.hasAttribute("hidden") ||
              computed.display === "none" ||
              computed.visibility === "hidden" ||
              element.getClientRects().length === 0
            );
          }).length,
        );
        expect(hiddenLabels, `illustration labels hidden at ${width}px`).toBe(labelCount);
      }
    }
  });
});
