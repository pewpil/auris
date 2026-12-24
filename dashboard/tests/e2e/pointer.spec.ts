import type { Locator, Page } from "@playwright/test";
import { expect, test } from "@playwright/test";

const READOUT_TERMS: readonly string[] = [
  "Board",
  "Beam emitter",
  "Beam",
  "Thumb button",
  "Controller",
  "Sensors",
  "Passives",
  "Zones",
];

const READOUT_VALUES: readonly string[] = [
  "160 × 55 mm handheld pointer · 166 × 61 mm casing",
  "U3 · VL53L1X (CJMCU-531) · back left",
  "Amber cone out the back face (normal) · Ø5 mm case hole",
  "SW1 · left of the ESP32; case plunger and grip below",
  "ESP32 DevKit V1 · front right, USB edge",
  "MPU6050 + HMC5883L · front left",
  "C4, R1, R2 top-right above ESP32; C1–C3 near sensors",
  "Blue: ToF back side · Red: front side",
];

const FALLBACK_FACTS: readonly string[] = [
  "Board 160 × 55 mm in a 166 × 61 mm two-shell casing, 4× M2.5 hex bolts",
  "ToF emitter (U3) on the back side, far left; beam exits the back shell through a Ø5 mm hole",
  "Thumb button SW1 left of the ESP32, clear board below; case plunger through the front shell",
  "ESP32 DevKit V1 on the front right, USB at the edge; USB opening in the front shell",
  "Passives C4, R1, R2 above the ESP32; C1–C3 decoupling near the sensors inside the front shell",
];

const CASING_OUTLINE_SUFFIX: string =
  "A dashed casing outline marks the two bolted shells, four hex bolts and the back-shell ToF hole.";

const READOUT_NOTE: string =
  "Provisional layout, not live hardware data. SW1 sits within thumb reach of the right-hand grip, with clear board below for support. Two bolted shells (4× M2.5 hex bolts) enclose the board; the ToF beam exits through a Ø5 mm hole in the back shell. Positions can change.";

function pageHeader(page: Page): Locator {
  return page.locator("header").first();
}

// Every test in this file creates a real WebGL context for the pointer stage.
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
  const gate = new Promise<void>((resolve: () => void) => {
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

test.describe("/pointer", () => {
  test("loads without a session and shows the ready model, notes and navigation", async ({
    page,
  }) => {
    await page.goto("/pointer");

    await expect(page.getByRole("heading", { level: 1, name: "Pointer view" })).toBeVisible();
    await expect(
      page.getByText(
        "A provisional model of the handheld pointer. Choose a view to inspect the layout; the notes beside it name each part.",
      ),
    ).toBeVisible();

    const header = pageHeader(page);
    expect(await header.locator("a").allTextContents()).toEqual(["Headpiece view", "Dashboard"]);
    await expect(header.getByRole("link", { name: "Headpiece view" })).toHaveAttribute(
      "href",
      "/headpiece",
    );
    await expect(header.getByRole("link", { name: "Dashboard" })).toHaveAttribute("href", "/");
    await expect(header.getByRole("link", { name: "Sign in" })).toHaveCount(0);

    await expect(page.getByRole("heading", { level: 2, name: "Pointer model" })).toBeVisible();
    await expect(page.getByRole("region", { name: "Pointer model" })).not.toHaveAttribute(
      "aria-busy",
      /.*/,
    );
    await expect(page.getByText("Provisional", { exact: true })).toBeVisible();
    await expect(page.getByRole("group", { name: "View preset" })).toBeVisible();

    const front = page.getByRole("button", { name: "Front", exact: true });
    await expect(front).toBeEnabled();
    await expect(front).toHaveAttribute("aria-pressed", "true");
    await expect(page.getByRole("button", { name: "Back", exact: true })).toHaveAttribute(
      "aria-pressed",
      "false",
    );
    await expect(page.getByRole("button", { name: "Top", exact: true })).toHaveAttribute(
      "aria-pressed",
      "false",
    );
    expect(
      await page.getByRole("button", { name: "Reset view" }).getAttribute("aria-pressed"),
    ).toBeNull();

    const canvas = page.locator("canvas[role='img']");
    await expect(canvas).toBeVisible();
    await expect(canvas).toHaveAttribute("aria-label", "Pointer model, Front view");
    await expect(canvas).toHaveAttribute("aria-describedby", "pointer-stage-description");
    await expect(page.getByText("Front view · provisional handheld layout")).toBeVisible();
    await expect(page.locator("#pointer-stage-description")).toContainText(
      "shown from the front",
    );
    await expect(page.locator("#pointer-stage-description")).toContainText(CASING_OUTLINE_SUFFIX);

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
    await page.goto("/pointer");
    const front = page.getByRole("button", { name: "Front", exact: true });
    await expect(front).toBeEnabled();
    const description = page.locator("#pointer-stage-description");
    const canvas = page.locator("canvas[role='img']");
    await expect(page.locator('[data-label="front:usb"]')).toBeVisible();

    await page.getByRole("button", { name: "Back", exact: true }).click();

    await expect(page.getByRole("button", { name: "Back", exact: true })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await expect(front).toHaveAttribute("aria-pressed", "false");
    await expect(page.getByText("Back view · provisional handheld layout")).toBeVisible();
    await expect(description).toContainText("tilted to show its back face");
    await expect(description).toContainText("perpendicularly out of the back face");
    await expect(description).toContainText(CASING_OUTLINE_SUFFIX);
    await expect(canvas).toHaveAttribute("aria-label", "Pointer model, Back view");
    // The beam is a Back-only annotation; USB is a Front-only one.
    await expect(page.locator('[data-label="back:beam-out"]')).toBeVisible();
    await expect(page.locator('[data-label="back:usb"]')).toHaveCount(0);
    await expect(page.locator('[data-label="front:usb"]')).toHaveCount(0);

    await page.getByRole("button", { name: "Top", exact: true }).click();

    await expect(page.getByRole("button", { name: "Top", exact: true })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await expect(page.getByText("Top view · provisional handheld layout")).toBeVisible();
    await expect(description).toContainText("seen in plan");
    await expect(description).toContainText(CASING_OUTLINE_SUFFIX);
    await expect(canvas).toHaveAttribute("aria-label", "Pointer model, Top view");
    await expect(page.locator('[data-label="top:beam-out"]')).toHaveCount(0);

    await page.getByRole("button", { name: "Reset view" }).click();

    await expect(front).toHaveAttribute("aria-pressed", "true");
    await expect(page.getByText("Front view · provisional handheld layout")).toBeVisible();
    await expect(canvas).toHaveAttribute("aria-label", "Pointer model, Front view");
  });

  test("navigates from the home Pointer view link and back with Dashboard", async ({ page }) => {
    await page.goto("/");

    const homeHeader = pageHeader(page);
    expect(await homeHeader.locator("a").allTextContents()).toEqual([
      "Pointer view",
      "Headpiece view",
      "Sign in",
    ]);

    await homeHeader.getByRole("link", { name: "Pointer view" }).click();

    await expect(page).toHaveURL(/\/pointer$/);
    await expect(page.getByRole("heading", { level: 1, name: "Pointer view" })).toBeVisible();

    await pageHeader(page).getByRole("link", { name: "Dashboard" }).click();

    await expect(page).toHaveURL(/\/$/);
    await expect(page.getByRole("heading", { level: 1, name: "Test sessions" })).toBeVisible();
  });

  test("navigates from the pointer header Headpiece view link to /headpiece", async ({
    page,
  }) => {
    await page.goto("/pointer");
    await expect(page.getByRole("button", { name: "Front", exact: true })).toBeEnabled();

    await pageHeader(page).getByRole("link", { name: "Headpiece view" }).click();

    await expect(page).toHaveURL(/\/headpiece$/);
    await expect(page.getByRole("heading", { level: 1, name: "Headpiece view" })).toBeVisible();
  });

  test("shows the loading state while the 3D chunk is still arriving", async ({ page }) => {
    const releaseThree: () => void = await gateThreeChunk(page);

    await page.goto("/pointer");

    await expect(page.getByRole("region", { name: "Pointer model" })).toHaveAttribute(
      "aria-busy",
      "true",
    );
    await expect(page.getByRole("status")).toContainText("Preparing the pointer model…");
    await expect(page.getByRole("status")).toContainText(
      "The 3D view is starting. The model notes stay available while it loads.",
    );
    await expect(page.getByRole("button", { name: "Front", exact: true })).toBeDisabled();
    await expect(page.getByRole("button", { name: "Reset view" })).toBeDisabled();
    await expect(page.getByText("Starting the 3D view")).toBeVisible();
    await expect(page.getByRole("complementary", { name: "Model notes" })).toBeVisible();

    releaseThree();

    await expect(page.getByRole("button", { name: "Front", exact: true })).toBeEnabled();
    await expect(page.getByRole("status")).toHaveCount(0);
  });

  test("falls back when WebGL is unavailable and recovers on retry", async ({ page }) => {
    await page.addInitScript(() => {
      interface PointerE2E extends Window {
        pointerE2EFailWebGL?: boolean;
      }
      const scope: PointerE2E = window as PointerE2E;
      scope.pointerE2EFailWebGL = true;
      const original: typeof HTMLCanvasElement.prototype.getContext =
        HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function (
        this: HTMLCanvasElement,
        contextId: string,
        ...args: unknown[]
      ): RenderingContext | null {
        if (scope.pointerE2EFailWebGL === true && contextId.startsWith("webgl")) {
          return null;
        }
        return Reflect.apply(original, this, [contextId, ...args]) as RenderingContext | null;
      } as typeof HTMLCanvasElement.prototype.getContext;
    });

    await page.goto("/pointer");

    await expect(
      page.getByRole("heading", { level: 2, name: "3D view unavailable" }),
    ).toBeVisible();
    await expect(
      page.getByText(
        "This browser couldn't start the interactive model. The essentials of the pointer layout:",
      ),
    ).toBeVisible();
    const facts = page.locator("ul li");
    await expect(facts).toHaveCount(5);
    expect(await facts.allTextContents()).toEqual(FALLBACK_FACTS);
    await expect(page.getByRole("button", { name: "Front", exact: true })).toBeDisabled();
    await expect(page.getByText("Static summary · provisional handheld layout")).toBeVisible();
    await expect(page.getByRole("complementary", { name: "Model notes" })).toBeVisible();

    // The failure itself never steals focus from the page.
    expect(await page.evaluate(() => document.activeElement?.tagName)).toBe("BODY");

    // A failed retry moves focus to the retry action...
    await page.getByRole("button", { name: "Try again" }).click();
    await expect(page.getByRole("button", { name: "Try again" })).toBeFocused();

    // ...and a successful one moves it to the stage heading.
    await page.evaluate(() => {
      (window as Window & { pointerE2EFailWebGL?: boolean }).pointerE2EFailWebGL = false;
    });
    await page.getByRole("button", { name: "Try again" }).click();

    await expect(page.getByRole("button", { name: "Front", exact: true })).toBeEnabled();
    await expect(page.getByText("Front view · provisional handheld layout")).toBeVisible();
    await expect(page.locator("canvas[role='img']")).toBeVisible();
    await expect(page.getByRole("heading", { level: 2, name: "Pointer model" })).toBeFocused();
  });

  test("operates the view presets and reset with the keyboard only", async ({ page }) => {
    await page.goto("/pointer");
    const front = page.getByRole("button", { name: "Front", exact: true });
    await expect(front).toBeEnabled();

    // Tab into the preset group from the top of the page.
    let focusedText: string = "";
    for (let presses: number = 0; presses < 20; presses += 1) {
      await page.keyboard.press("Tab");
      focusedText = await page.evaluate(
        () => document.activeElement?.textContent?.trim() ?? "",
      );
      if (focusedText === "Front") {
        break;
      }
    }
    expect(focusedText).toBe("Front");
    expect(
      await page.evaluate(() => document.activeElement?.matches(":focus-visible") ?? false),
    ).toBe(true);

    await page.keyboard.press("Tab");
    await expect(page.getByRole("button", { name: "Back", exact: true })).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(page.getByRole("button", { name: "Back", exact: true })).toHaveAttribute(
      "aria-pressed",
      "true",
    );

    await page.keyboard.press("Tab");
    await expect(page.getByRole("button", { name: "Top", exact: true })).toBeFocused();
    await page.keyboard.press("Space");
    await expect(page.getByRole("button", { name: "Top", exact: true })).toHaveAttribute(
      "aria-pressed",
      "true",
    );

    await page.keyboard.press("Tab");
    await expect(page.getByRole("button", { name: "Reset view" })).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(front).toHaveAttribute("aria-pressed", "true");
  });

  test("recovers from a lost WebGL context through Try again", async ({ page }) => {
    await page.goto("/pointer");
    const front = page.getByRole("button", { name: "Front", exact: true });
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

    await page.getByRole("button", { name: "Try again" }).click();

    await expect(front).toBeEnabled();
    await expect(page.locator("canvas[role='img']")).toBeVisible();
    await expect(page.getByRole("heading", { level: 2, name: "Pointer model" })).toBeFocused();
  });

  test("stops the loading spinner under reduced motion", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "no-preference" });
    const releaseThree: () => void = await gateThreeChunk(page);
    await page.goto("/pointer");

    const status = page.getByRole("status");
    await expect(status).toContainText("Preparing the pointer model…");
    const spinner = status.locator("span[aria-hidden='true']").first();
    const animationName = (): Promise<string> =>
      spinner.evaluate((element: Element): string => getComputedStyle(element).animationName);

    // CSS Modules hash the keyframe name, so match the local name, not the hash.
    expect(await animationName()).toMatch(/spin/);
    await page.emulateMedia({ reducedMotion: "reduce" });
    expect(await animationName()).toBe("none");

    releaseThree();
    await expect(page.getByRole("button", { name: "Front", exact: true })).toBeEnabled();
  });

  test("fits 200% zoom (640px), 390px and 320px viewports without horizontal scroll", async ({
    page,
  }) => {
    await page.goto("/pointer");
    await expect(page.getByRole("button", { name: "Front", exact: true })).toBeEnabled();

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
      await expect(page.getByRole("heading", { level: 1, name: "Pointer view" })).toBeVisible();
      await expect(page.getByRole("complementary", { name: "Model notes" })).toBeVisible();
      await expect(page.getByRole("button", { name: "Front", exact: true })).toBeVisible();
      // Below 720 px the illustration labels are hidden by the layout.
      await expect(page.locator("[data-label]").first()).toBeHidden();
    }
  });
});
