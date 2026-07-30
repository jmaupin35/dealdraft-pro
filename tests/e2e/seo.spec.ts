import { test, expect } from "@playwright/test";
import { hasUserA } from "./env";
import { login } from "./helpers";

test.describe("SEO", () => {
  test("homepage has a correct canonical link and structured data", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
      "href",
      "https://dealdraft.pro/",
    );
    const ldJsonTypes = await page
      .locator('script[type="application/ld+json"]')
      .evaluateAll((nodes) => nodes.map((n) => JSON.parse(n.textContent ?? "{}")["@type"]));
    expect(ldJsonTypes).toContain("Organization");
    expect(ldJsonTypes).toContain("SoftwareApplication");
    expect(ldJsonTypes).toContain("FAQPage");
  });

  test("pricing, signup, and login pages have correct canonical links", async ({ page }) => {
    const pages: Array<[string, string]> = [
      ["/pricing", "https://dealdraft.pro/pricing"],
      ["/signup", "https://dealdraft.pro/signup"],
      ["/login", "https://dealdraft.pro/login"],
    ];
    for (const [path, canonical] of pages) {
      await page.goto(path);
      await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", canonical);
    }
  });

  test("discipline page renders with correct H1, canonical, and FAQ schema", async ({ page }) => {
    await page.goto("/for/photography");
    await expect(page.getByRole("heading", { level: 1, name: /photographers/i })).toBeVisible();
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
      "href",
      "https://dealdraft.pro/for/photography",
    );
    const ldJsonTypes = await page
      .locator('script[type="application/ld+json"]')
      .evaluateAll((nodes) => nodes.map((n) => JSON.parse(n.textContent ?? "{}")["@type"]));
    expect(ldJsonTypes).toContain("FAQPage");
    const faqButtons = page
      .locator("section", { has: page.getByRole("heading", { name: /common questions/i }) })
      .getByRole("button");
    await expect(faqButtons).toHaveCount(5);
  });

  test("discipline pages show discipline-specific feature copy, not shared boilerplate", async ({
    page,
  }) => {
    await page.goto("/for/web-design");
    const webDesignFeatures = page.locator("section", {
      has: page.getByRole("heading", { name: /everything you need/i }),
    });
    await expect(webDesignFeatures.getByText(/IP transfer clause/i)).toBeVisible();
    await page.goto("/for/photography");
    const photographyFeatures = page.locator("section", {
      has: page.getByRole("heading", { name: /everything you need/i }),
    });
    await expect(photographyFeatures.getByText(/usage-rights clause/i)).toBeVisible();
  });

  test("discipline page shows a related disciplines link block", async ({ page }) => {
    await page.goto("/for/web-design");
    const related = page
      .locator("section", {
        has: page.getByRole("heading", { name: /related proposal templates/i }),
      })
      .getByRole("link");
    await expect(related).toHaveCount(3);
    await expect(related.filter({ hasText: "Developers" })).toHaveCount(1);
  });

  test("unknown discipline slug shows a not-found page without a canonical link", async ({
    page,
  }) => {
    await page.goto("/for/not-a-real-discipline");
    await expect(page.getByRole("heading", { name: /page not found/i })).toBeVisible();
    await expect(page.locator('link[rel="canonical"]')).toHaveCount(0);
  });

  test("generate page pre-selects project type from the ?type query param", async ({ page }) => {
    test.skip(!hasUserA(), "Set E2E_USER_A_EMAIL and E2E_USER_A_PASSWORD");
    await login(page, process.env.E2E_USER_A_EMAIL!, process.env.E2E_USER_A_PASSWORD!);
    await page.goto("/generate?type=photography");
    const projectTypeTrigger = page.locator('button[role="combobox"]').first();
    await expect(projectTypeTrigger).toContainText("Photography", { timeout: 10_000 });
  });

  test("generate page shows FAQ structured data even when logged out", async ({ page }) => {
    await page.goto("/generate");
    const ldJsonTypes = await page
      .locator('script[type="application/ld+json"]')
      .evaluateAll((nodes) => nodes.map((n) => JSON.parse(n.textContent ?? "{}")["@type"]));
    expect(ldJsonTypes).toContain("FAQPage");
  });

  test("footer links to all 8 discipline pages", async ({ page }) => {
    await page.goto("/");
    for (const slug of [
      "web-design",
      "graphic-design",
      "copywriting",
      "photography",
      "video-production",
      "software-development",
      "consulting",
      "social-media-management",
    ]) {
      await expect(page.locator(`footer a[href="/for/${slug}"]`)).toHaveCount(1);
    }
  });
});
