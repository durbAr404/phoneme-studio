import { expect, test } from "@playwright/test";

test("footer shows only the disclaimer and Admin Login", async ({ page }) => {
  await page.goto("/");
  await page.waitForLoadState("networkidle");
  const footer = page.locator("footer");
  await expect(footer.getByRole("link")).toHaveCount(1);
  await footer.getByRole("link", { name: "Admin Login" }).click();
  await expect(page.getByRole("heading", { name: "Admin Login" })).toBeVisible();
  await expect(page.getByText("isn't an organisation's website")).toBeVisible();
});

test("teacher sign-in is a demo with sample class results", async ({ page }) => {
  await page.goto("/teacher-sign-in");
  await page.waitForLoadState("networkidle");
  await page.getByRole("link", { name: "View teacher demo" }).click();
  await expect(page.getByRole("heading", { name: "Class dashboard" })).toBeVisible();
  await expect(page.getByText("Signed in as Sam Teacher")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Hardest words" })).toBeVisible();
});

test("Developers guide page links every admin demo page", async ({ page }) => {
  await page.goto("/developers");
  await page.waitForLoadState("networkidle");
  await expect(page.getByRole("heading", { name: "Developers guide", level: 1 })).toBeVisible();
  const admin = page.locator("#admin");
  await expect(admin.getByRole("link")).toHaveCount(8);
  await admin.getByRole("link", { name: /System health/ }).click();
  await page.getByRole("button", { name: "View admin demo" }).click();
  await expect(page).toHaveURL(/\/admin\/system$/);
  await expect(page.getByText("Demo mode.")).toBeVisible();
});

test("navbar has a Developers guide link", async ({ page }) => {
  await page.goto("/");
  await page.waitForLoadState("networkidle");
  await page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "Developers guide" }).click();
  await expect(page.getByRole("heading", { name: "Developers guide", level: 1 })).toBeVisible();
});

test("public Google sign-in is switched off", async ({ page }) => {
  const r = await page.request.post("/api/auth/google", { data: { credential: "x".repeat(40) }, headers: { "X-Requested-With": "phonemestudio" } });
  expect(r.status()).toBe(404);
});
