import { test, expect } from "@playwright/test";
import { hasStripe, hasUserA } from "./env";
import { login } from "./helpers";

test.describe("Billing", () => {
  test("upgrade CTA navigates to Stripe checkout", async ({ page }) => {
    test.skip(!hasUserA(), "Set E2E_USER_A_EMAIL for billing test");
    test.skip(!hasStripe(), "Set a real STRIPE_SECRET_KEY (sk_test_... or sk_live_...) to run billing tests");
    await login(page, process.env.E2E_USER_A_EMAIL!, process.env.E2E_USER_A_PASSWORD!);
    await page.goto("/pricing");
    const upgrade = page.getByRole("button", { name: /upgrade to pro/i }).first();
    if (await upgrade.isVisible()) {
      await upgrade.click();
      await expect(page).toHaveURL(/checkout\.stripe\.com|stripe/, { timeout: 30_000 });
    }
  });
});
