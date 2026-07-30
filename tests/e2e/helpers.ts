import { type Page, expect, type Locator } from "@playwright/test";

/** Works before and after E2E test-id deploys (SSR uses #email / accessible names). */
export function loginEmail(page: Page): Locator {
  return page.getByTestId("login-email").or(page.getByRole("textbox", { name: "Email" }));
}

export function loginPassword(page: Page): Locator {
  return page.getByTestId("login-password").or(page.getByRole("textbox", { name: "Password" }));
}

export function loginSubmit(page: Page): Locator {
  return page.getByTestId("login-submit").or(page.getByRole("button", { name: /^log in$/i }));
}

export function generateSubmit(page: Page): Locator {
  return page
    .getByTestId("generate-submit")
    .or(page.getByRole("button", { name: /generate my proposal/i }));
}

export function signupSubmit(page: Page): Locator {
  return page
    .getByTestId("signup-submit")
    .or(page.getByRole("button", { name: /^(sign up|create free account)$/i }));
}

export function logoutButton(page: Page): Locator {
  return page.getByTestId("logout-button").or(page.getByRole("button", { name: /^log out$/i }));
}

export async function login(page: Page, email: string, password: string) {
  await page.goto("/login");
  await loginEmail(page).waitFor({ state: "visible" });
  await loginEmail(page).fill(email);
  await loginPassword(page).fill(password);
  await expect(loginSubmit(page)).toBeEnabled({ timeout: 15_000 });
  await loginSubmit(page).click();
  await expect(page).toHaveURL(/\/dashboard/, { timeout: 15_000 });
}

export async function logout(page: Page) {
  await logoutButton(page).click();
  await expect(logoutButton(page)).not.toBeVisible({ timeout: 10_000 });
}

export async function fillMinimalGenerateForm(page: Page) {
  await page.goto("/generate");
  await page.getByRole("heading", { name: /create your proposal/i }).waitFor();

  // Radix Select renders two combobox elements per field: a <button role="combobox"> (the
  // visible trigger) and a hidden native <select> for form submission. Targeting only the
  // buttons avoids the index misalignment caused by the hidden native selects.
  // We also wait for the first trigger to be enabled — the heading appears via SSR before
  // Radix JS has hydrated, so clicking immediately only focuses the element without opening
  // the dropdown. Waiting for `enabled` confirms hydration is complete.
  const selectTriggers = page.locator('button[role="combobox"]');
  const projectTypeTrigger = selectTriggers.first();
  const paymentTermsTrigger = selectTriggers.nth(1);

  await expect(projectTypeTrigger).toBeEnabled({ timeout: 15_000 });

  // `toBeEnabled` fires when the HTML attribute is absent, but Radix attaches its
  // click handler later during JS hydration. Retry the click up to 3 times with an
  // Escape-reset between attempts so a partial hydration state doesn't brick the test.
  let opened = false;
  for (let attempt = 0; attempt < 3; attempt++) {
    await projectTypeTrigger.click();
    opened = await page
      .getByRole("listbox")
      .waitFor({ state: "visible", timeout: 4_000 })
      .then(() => true)
      .catch(() => false);
    if (opened) break;
    await page.keyboard.press("Escape");
    await page.waitForTimeout(600);
  }
  if (!opened) throw new Error("Project-type dropdown never opened after 3 attempts");
  await page.getByRole("option", { name: "Web Design" }).click();
  await expect(projectTypeTrigger).toContainText("Web Design", { timeout: 5_000 });

  await page.getByPlaceholder("Jane Smith").fill("E2E Freelancer");
  await page.getByPlaceholder("Acme Corp / John Davis").fill("E2E Client");
  await page.getByPlaceholder(/brand identity/i).fill(`E2E Project ${Date.now()}`);
  await page
    .getByPlaceholder(/what is this project/i)
    .fill("Build a landing page with CMS integration.");
  await page.getByPlaceholder(/5 blog posts/i).fill("Homepage, about page, contact form.");

  const dates = page.locator('input[type="date"]');
  await dates.nth(0).fill("2026-07-01");
  await dates.nth(1).fill("2026-08-01");

  await page.getByPlaceholder("2500").fill("2500");

  let ptOpened = false;
  for (let attempt = 0; attempt < 3; attempt++) {
    await paymentTermsTrigger.click();
    ptOpened = await page
      .getByRole("listbox")
      .waitFor({ state: "visible", timeout: 4_000 })
      .then(() => true)
      .catch(() => false);
    if (ptOpened) break;
    await page.keyboard.press("Escape");
    await page.waitForTimeout(600);
  }
  if (!ptOpened) throw new Error("Payment-terms dropdown never opened after 3 attempts");
  await page.getByRole("option").first().click();
}

export async function submitGenerate(page: Page) {
  await generateSubmit(page).click();
  // Wait for the ResultsView to render. The "proposal" tab only exists inside ResultsView —
  // NOT in the upgrade modal ("Unlimited proposals and contracts") that may also appear.
  // Using a tab role assertion prevents a false-positive match on the modal text.
  await expect(page.getByRole("tab", { name: /proposal/i })).toBeVisible({ timeout: 120_000 });
}
