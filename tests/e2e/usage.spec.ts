import { test, expect } from "@playwright/test";
import { hasUserA } from "./env";
import { fillMinimalGenerateForm, login, submitGenerate } from "./helpers";

test.describe("Freemium usage", () => {
  test("usage badge visible for logged-in free user", async ({ page }) => {
    test.skip(!hasUserA(), "Set E2E_USER_A_EMAIL for usage badge test");
    await login(page, process.env.E2E_USER_A_EMAIL!, process.env.E2E_USER_A_PASSWORD!);
    // login() lands on /dashboard; UsageBadge (compact) renders in SiteNav when authenticated
    await expect(page).toHaveURL(/\/dashboard/);
    await expect(page.getByTestId("usage-badge").first()).toBeVisible({ timeout: 15_000 });
  });

  test("fourth generation shows upgrade modal", async ({ page }) => {
    test.skip(!hasUserA(), "Set E2E_USER_A_FREE_EMAIL at limit for this test");
    test.skip(true, "Requires a free account pre-seeded at 3/3 usage — run manually after reset");
    await login(page, process.env.E2E_USER_A_EMAIL!, process.env.E2E_USER_A_PASSWORD!);
    await fillMinimalGenerateForm(page);
    await submitGenerate(page);
    await expect(page.getByText(/used all 3 free generations/i)).toBeVisible();
  });
});
