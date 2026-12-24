import { expect, test } from "@playwright/test";

test.describe("/", () => {
  test("gates the dashboard when there is no session", async ({ page }) => {
    await page.goto("/");

    await expect(page.getByRole("heading", { level: 1, name: "Test sessions" })).toBeVisible();

    const gate = page.getByRole("region", { name: "Your session ended" });
    await expect(gate).toBeVisible();
    await expect(gate.getByRole("heading", { level: 2, name: "Your session ended" })).toBeVisible();
    await expect(gate.getByText("Sign in again to continue.")).toBeVisible();
    await expect(gate.getByRole("link", { name: "Sign in" })).toHaveAttribute("href", "/login");

    // The header action swaps from sign-out to sign-in for an ended session.
    await expect(page.getByRole("link", { name: "Sign in" }).first()).toBeVisible();
    await expect(page.getByRole("button", { name: "Sign out" })).toHaveCount(0);
  });

  test("navigates to the sign-in page from the session gate", async ({ page }) => {
    await page.goto("/");
    const gate = page.getByRole("region", { name: "Your session ended" });

    await gate.getByRole("link", { name: "Sign in" }).click();

    await expect(page).toHaveURL(/\/login$/);
    await expect(page.getByRole("heading", { level: 2, name: "Sign in" })).toBeVisible();
  });

  test("links to the pointer and headpiece views from the header", async ({ page }) => {
    await page.goto("/");
    const header = page.locator("header").first();

    expect(await header.locator("a").allTextContents()).toEqual([
      "Pointer view",
      "Headpiece view",
      "Sign in",
    ]);
    await expect(header.getByRole("link", { name: "Pointer view" })).toHaveAttribute(
      "href",
      "/pointer",
    );
    await expect(header.getByRole("link", { name: "Headpiece view" })).toHaveAttribute(
      "href",
      "/headpiece",
    );

    await header.getByRole("link", { name: "Headpiece view" }).click();

    await expect(page).toHaveURL(/\/headpiece$/);
    await expect(page.getByRole("heading", { level: 1, name: "Headpiece view" })).toBeVisible();
  });

  test("shows the local-network footer facts", async ({ page }) => {
    await page.goto("/");

    await expect(page.getByText("Auris dashboard")).toBeVisible();
    await expect(page.getByText("Local network only")).toBeVisible();
  });
});
