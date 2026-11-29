import { expect, test } from "@playwright/test";
import { demoLogin, devLogin, H } from "@/tests/e2e/helpers";

test("visitors are sent from /admin to Admin Login, and admin APIs refuse them", async ({ page }) => {
  await page.goto("/admin");
  await page.waitForLoadState("networkidle");
  await expect(page).toHaveURL(/\/admin-login\?next=%2Fadmin/);
  const r = await page.request.get("/api/admin/overview");
  expect(r.status()).toBe(401);
});

test("teachers cannot open admin pages", async ({ page }) => {
  await devLogin(page, "teacher-e2e@example.com");
  await page.goto("/admin");
  await page.waitForLoadState("networkidle");
  await expect(page).toHaveURL(/\/admin-login/);
  expect((await page.request.get("/api/admin/overview")).status()).toBe(403);
});

test("admin demo is read-only", async ({ page }) => {
  await page.goto("/admin-login");
  await page.waitForLoadState("networkidle");
  await page.getByRole("button", { name: "View admin demo" }).click();
  await expect(page).toHaveURL(/\/admin$/);
  await expect(page.getByText("Demo mode.")).toBeVisible();
  await expect(page.getByRole("heading", { name: "This week" })).toBeVisible();
  await page.getByRole("link", { name: "Activities", exact: true }).click();
  await page.getByRole("button", { name: /^Feature |^Unfeature / }).first().click();
  await expect(page.getByText("Demo mode is read-only.")).toBeVisible();
  for (const tab of ["System health", "Security", "Audit log", "Results", "Word lists", "Site settings"]) {
    await page.getByRole("link", { name: tab }).click();
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  }
});

test("admin can publish and the change is audited", async ({ page }) => {
  const title = `Audit me ${Date.now()}`;
  await devLogin(page, "admin@example.com");
  const created = await page.request.post("/api/admin/activities", {
    headers: H,
    data: { kind: "wordle", title, words: [{ english: "thin", phonemes: ["θ", "ɪ", "n"] }] },
  });
  expect(created.ok()).toBeTruthy();
  await page.goto("/admin/activities");
  await page.waitForLoadState("networkidle");
  await page.getByRole("row", { name: new RegExp(title) }).getByRole("button", { name: "Draft" }).click();
  await expect(page.getByRole("row", { name: new RegExp(title) }).getByText("Published")).toBeVisible();
  await page.goto("/admin/audit");
  await page.waitForLoadState("networkidle");
  await expect(page.getByText(`Changed is_published on ${title}`)).toBeVisible();
  await page.goto("/play");
  await page.waitForLoadState("networkidle");
  await expect(page.getByText(title)).toBeVisible();
});

test("demo session can't reach real data via the API", async ({ page }) => {
  await demoLogin(page);
  const r = await page.request.post("/api/admin/words", { headers: H, data: { english: "nope", phonemes: ["n"] } });
  expect(r.status()).toBe(403);
});
