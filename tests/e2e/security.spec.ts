import { test, expect } from "@playwright/test";
import { hasUserA, hasUserB } from "./env";
import { login, logoutButton } from "./helpers";

test.describe("Security", () => {
  test("unauthenticated dashboard redirects to login", async ({ page }) => {
    await page.goto("/dashboard");
    await expect(page).toHaveURL(/\/login/, { timeout: 15_000 });
  });

  test("user B cannot access user A document by URL", async ({ page }) => {
    test.skip(!hasUserA() || !hasUserB(), "Set E2E_USER_A_* and E2E_USER_B_* credentials");
    await login(page, process.env.E2E_USER_A_EMAIL!, process.env.E2E_USER_A_PASSWORD!);
    await page.goto("/dashboard");
    const viewLink = page.getByRole("link", { name: /view/i }).first();
    test.skip(!(await viewLink.isVisible()), "User A has no documents");
    const href = await viewLink.getAttribute("href");
    expect(href).toBeTruthy();
    await logoutButton(page).click();
    await login(page, process.env.E2E_USER_B_EMAIL!, process.env.E2E_USER_B_PASSWORD!);
    await page.goto(href!);
    await expect(page.getByText(/not found/i)).toBeVisible();
  });
});
