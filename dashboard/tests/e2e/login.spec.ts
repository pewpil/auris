import { expect, test } from "@playwright/test";

test.describe("/login", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/login");
  });

  test("renders the default sign-in surface with labelled fields", async ({ page }) => {
    await expect(
      page.getByRole("heading", { level: 1, name: "Sign in to run test sessions." }),
    ).toBeVisible();
    await expect(page.getByRole("heading", { level: 2, name: "Sign in" })).toBeVisible();
    await expect(page.getByLabel("Username")).toBeVisible();
    await expect(page.getByLabel("Password", { exact: true })).toBeVisible();
    await expect(page.getByText("The name you sign in with.")).toBeVisible();
    await expect(page.getByRole("button", { name: "Sign in" })).toBeEnabled();
    await expect(page.getByRole("alert")).toHaveCount(0);
  });

  test("toggles password visibility with a pressed, named toggle", async ({ page }) => {
    const password = page.getByLabel("Password", { exact: true });

    await expect(password).toHaveAttribute("type", "password");
    await expect(page.getByRole("button", { name: "Show password" })).toHaveAttribute(
      "aria-pressed",
      "false",
    );

    await page.getByRole("button", { name: "Show password" }).click();

    await expect(password).toHaveAttribute("type", "text");
    await expect(page.getByRole("button", { name: "Hide password" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );

    await page.getByRole("button", { name: "Hide password" }).click();

    await expect(password).toHaveAttribute("type", "password");
  });

  test("validates both empty fields and focuses the first invalid one", async ({ page }) => {
    await page.getByRole("button", { name: "Sign in" }).click();

    await expect(page.getByText("Enter your username.")).toBeVisible();
    await expect(page.getByText("Enter your password.")).toBeVisible();
    await expect(page.getByLabel("Username")).toHaveAttribute("aria-invalid", "true");
    await expect(page.getByLabel("Username")).toBeFocused();
  });

  test("focuses the password when only the password is missing", async ({ page }) => {
    await page.getByLabel("Username").fill("admin");

    await page.getByRole("button", { name: "Sign in" }).click();

    await expect(page.getByText("Enter your password.")).toBeVisible();
    await expect(page.getByText("Enter your username.")).toHaveCount(0);
    await expect(page.getByLabel("Password", { exact: true })).toBeFocused();
  });
});
