import { test, expect } from "@playwright/test";
import { hasUserA, uniqueEmail } from "./env";
import { login, loginEmail, loginPassword, loginSubmit, logout, signupSubmit } from "./helpers";

test.describe("Auth", () => {
  test("homepage cold load has no Supabase init console errors", async ({ page }) => {
    const errors: string[] = [];
    page.on("console", (msg) => {
      if (msg.type() === "error" && msg.text().includes("Supabase init failed")) {
        errors.push(msg.text());
      }
    });
    await page.goto("/");
    await page.waitForLoadState("networkidle");
    expect(errors).toEqual([]);
  });

  test("invalid login shows error", async ({ page }) => {
    await page.goto("/login");
    await loginEmail(page).waitFor({ state: "visible" });
    await expect(loginSubmit(page)).toBeEnabled({ timeout: 15_000 });
    await loginEmail(page).fill("not-a-real-user@dealdraft.test");
    await loginPassword(page).fill("wrong-password-123");
    await loginSubmit(page).click();
    await expect(page.locator("[data-sonner-toast]")).toContainText(
      /invalid login credentials|invalid email or password/i,
      { timeout: 20_000 },
    );
  });

  test("valid login and logout", async ({ page }) => {
    test.skip(!hasUserA(), "Set E2E_USER_A_EMAIL and E2E_USER_A_PASSWORD");
    await login(page, process.env.E2E_USER_A_EMAIL!, process.env.E2E_USER_A_PASSWORD!);
    await logout(page);
    await page.goto("/dashboard");
    await expect(page).toHaveURL(/\/login/, { timeout: 15_000 });
  });

  test("signup with unique email", async ({ page }) => {
    const email = uniqueEmail();
    await page.goto("/signup");
    await page.locator("#full_name").waitFor();
    await page.locator("#full_name").fill("E2E Signup User");
    await page.locator("#email").fill(email);
    await page.locator("#password").fill("E2eTestPass123!");
    await page.locator("#confirm").fill("E2eTestPass123!");
    await signupSubmit(page).click();
    await expect(page.getByText(/welcome|check your email|account created/i)).toBeVisible({
      timeout: 15_000,
    });
  });

  test("email login preserves a next redirect that carries a query string", async ({ page }) => {
    test.skip(!hasUserA(), "Set E2E_USER_A_EMAIL and E2E_USER_A_PASSWORD");
    await page.goto("/login?next=%2Fgenerate%3Ftype%3Dphotography");
    await loginEmail(page).waitFor({ state: "visible" });
    await loginEmail(page).fill(process.env.E2E_USER_A_EMAIL!);
    await loginPassword(page).fill(process.env.E2E_USER_A_PASSWORD!);
    await expect(loginSubmit(page)).toBeEnabled({ timeout: 15_000 });
    await loginSubmit(page).click();
    await expect(page).toHaveURL(/\/generate\?type=photography/, { timeout: 15_000 });
    const projectTypeTrigger = page.locator('button[role="combobox"]').first();
    await expect(projectTypeTrigger).toContainText("Photography", { timeout: 10_000 });
  });
});
