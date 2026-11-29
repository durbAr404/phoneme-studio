import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

const PAGES = ["/admin-login", "/teacher-sign-in", "/teacher-demo", "/developers"];

for (const theme of ["light", "dark"] as const) {
  for (const path of PAGES) {
    test(`${path} has no axe violations (${theme})`, async ({ page }) => {
      await page.addInitScript((t) => localStorage.setItem("phonemestudio:prefs:v1", JSON.stringify({ theme: t, motion: "off" })), theme);
      await page.goto(path);
      await page.waitForLoadState("networkidle");
      const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa"]).analyze();
      expect(results.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).slice(0, 3).join(" | ")}`)).toEqual([]);
    });
  }
}

const ADMIN = ["/admin", "/admin/activities", "/admin/words", "/admin/results", "/admin/system", "/admin/security", "/admin/audit", "/admin/settings"];
for (const path of ADMIN) {
  test(`${path} has no axe violations (demo)`, async ({ page }) => {
    await page.request.post("/api/auth/demo", { headers: { "X-Requested-With": "phonemestudio" } });
    await page.addInitScript(() => localStorage.setItem("phonemestudio:prefs:v1", JSON.stringify({ motion: "off" })));
    await page.goto(path);
    await page.waitForLoadState("networkidle");
    const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa"]).analyze();
    expect(results.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).slice(0, 3).join(" | ")}`)).toEqual([]);
  });
}
