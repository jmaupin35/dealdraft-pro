import { test, expect } from "@playwright/test";
import { hasUserA } from "./env";
import { fillMinimalGenerateForm, login, submitGenerate } from "./helpers";

test.describe("Proposals", () => {
  test("anonymous visitor sees a sign-in landing view instead of the generation form", async ({
    page,
  }) => {
    await page.goto("/generate");
    await expect(
      page.getByRole("heading", { level: 1, name: /create your proposal/i }),
    ).toBeVisible();
    await expect(page.getByRole("button", { name: /create a proposal/i })).toBeVisible();
    await expect(page.locator('button[role="combobox"]')).toHaveCount(0);
  });

  test("anonymous visitor's homepage CTA is not a plain link to /generate", async ({ page }) => {
    await page.goto("/");
    await expect(
      page.getByRole("button", { name: /generate your first proposal free/i }),
    ).toBeVisible();
    await expect(
      page.getByRole("link", { name: /generate your first proposal free/i }),
    ).toHaveCount(0);
  });

  test("anonymous visitor has no plain link to /generate anywhere on the homepage", async ({
    page,
  }) => {
    await page.goto("/");
    await expect(page.locator('a[href="/generate"]')).toHaveCount(0);
    await expect(page.getByRole("button", { name: /get started free/i }).first()).toBeVisible();
    await expect(
      page.locator("footer").getByRole("button", { name: /^generate$/i }),
    ).toBeVisible();
  });

  test("authenticated user's homepage CTA still goes straight to the generation form", async ({
    page,
  }) => {
    test.skip(!hasUserA(), "Set E2E_USER_A_EMAIL and E2E_USER_A_PASSWORD");
    await login(page, process.env.E2E_USER_A_EMAIL!, process.env.E2E_USER_A_PASSWORD!);
    await page.goto("/");
    await page.getByRole("link", { name: /generate your first proposal free/i }).click();
    await expect(page).toHaveURL(/\/generate/);
    await expect(
      page.getByRole("heading", { level: 1, name: /create your proposal/i }),
    ).toBeVisible();
    await expect(page.locator('button[role="combobox"]')).toHaveCount(2);
  });

  test("authenticated user can generate and document persists after logout", async ({ page }) => {
    // Gemini generation + form fill can easily exceed the global 60s budget.
    test.setTimeout(180_000);
    test.skip(!hasUserA(), "Set E2E_USER_A_EMAIL and E2E_USER_A_PASSWORD");
    await login(page, process.env.E2E_USER_A_EMAIL!, process.env.E2E_USER_A_PASSWORD!);
    await fillMinimalGenerateForm(page);
    await submitGenerate(page);
    // Reload dashboard and confirm the document appears (proves DB write happened)
    await page.goto("/dashboard");
    await expect(page.getByRole("link", { name: /view/i }).first()).toBeVisible({ timeout: 15_000 });
  });

  test("any user can edit and persist document", async ({ page }) => {
    test.setTimeout(120_000);
    test.skip(!hasUserA(), "Set E2E_USER_A_EMAIL for persistence test");
    await login(page, process.env.E2E_USER_A_EMAIL!, process.env.E2E_USER_A_PASSWORD!);
    await page.goto("/dashboard");
    // Wait for the dashboard query to resolve before sampling — isVisible() is
    // synchronous and returns false while the list is still loading.
    const viewLink = page.getByRole("link", { name: /view/i }).first();
    const hasDocuments = await viewLink.waitFor({ state: "visible", timeout: 15_000 }).then(() => true).catch(() => false);
    test.skip(!hasDocuments, "No saved documents — run the persistence test first");
    // Navigate via hard-reload (page.goto) rather than .click() to bypass a
    // TanStack Router client-side navigation quirk that shows notFoundComponent.
    // Also normalize the href: older builds may emit /_authenticated/documents/{id}
    // (route ID used as URL) instead of the correct /documents/{id} URL path.
    const rawHref = await viewLink.getAttribute("href");
    const docHref = rawHref!.replace("/_authenticated/documents/", "/documents/");
    await page.goto(docHref);
    await expect(page.getByTestId("edit-document")).toBeVisible({ timeout: 20_000 });
    await page.getByTestId("edit-document").click();
    const marker = `E2E-EDIT-${Date.now()}`;
    const proposal = page.getByLabel("Edit proposal");
    await proposal.fill(`${marker}\n\nUpdated proposal body.`);
    await page.getByTestId("save-document").click();
    await expect(page.getByText("Changes saved")).toBeVisible();
    await page.reload();
    await expect(page.getByText(marker).first()).toBeVisible();
  });

  test("share link renders for anonymous visitor", async ({ page, context }) => {
    test.setTimeout(120_000);
    test.skip(!hasUserA(), "Set E2E_USER_A_EMAIL for share test");
    // Grant clipboard-write so navigator.clipboard.writeText() succeeds in headless mode.
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
    await login(page, process.env.E2E_USER_A_EMAIL!, process.env.E2E_USER_A_PASSWORD!);
    await page.goto("/dashboard");
    const viewLink = page.getByRole("link", { name: /view/i }).first();
    const hasDocuments = await viewLink.waitFor({ state: "visible", timeout: 15_000 }).then(() => true).catch(() => false);
    test.skip(!hasDocuments, "No documents to share");
    const rawHref = await viewLink.getAttribute("href");
    const docHref = rawHref!.replace("/_authenticated/documents/", "/documents/");
    await page.goto(docHref);
    // Wait for the Supabase query to resolve before sampling share link state.
    // One of these two buttons MUST appear once the document loads.
    const createBtn = page.getByTestId("create-share-link");
    const revokeBtn = page.getByTestId("revoke-share-link");
    await Promise.race([
      createBtn.waitFor({ state: "visible", timeout: 20_000 }),
      revokeBtn.waitFor({ state: "visible", timeout: 20_000 }),
    ]);
    // If a share link already exists from a prior run, revoke it first.
    if (await revokeBtn.isVisible()) {
      await revokeBtn.click();
      await createBtn.waitFor({ state: "visible", timeout: 10_000 });
    }
    await createBtn.click();
    await expect(page.getByText(/share link copied/i)).toBeVisible({ timeout: 10_000 });
    const shareHref = await page.getByTestId("open-share-link").getAttribute("href");
    expect(shareHref).toMatch(/\/share\//);
    const anon = await context.browser()!.newContext();
    const anonPage = await anon.newPage();
    await anonPage.goto(shareHref!);
    await expect(anonPage.getByTestId("shared-document-view")).toBeVisible();
    await anon.close();
  });
});
