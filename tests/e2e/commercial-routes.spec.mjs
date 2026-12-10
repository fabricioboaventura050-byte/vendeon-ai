import { expect, test } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

const routes = [
  "/comercial",
  "/comercial/academy",
  "/comercial/academy/primeiros-passos",
  "/comercial/academy/operacao",
  "/comercial/academy/whatsapp",
  "/comercial/agentes",
  "/comercial/ajuda",
  "/comercial/faq",
  "/comercial/funcionalidades",
  "/comercial/partners",
  "/comercial/planos",
  "/comercial/pre-lancamento",
  "/comercial/privacidade",
  "/comercial/security",
  "/comercial/sobre",
  "/comercial/support",
  "/comercial/termos",
];

for (const route of routes) {
  test(`${route} renders cleanly at the selected viewport`, async ({ page }, testInfo) => {
    const response = await page.goto(route, { waitUntil: "domcontentloaded" });
    expect(response?.status(), route).toBe(200);
    await expect(page.locator("h1")).toHaveCount(1);
    await expect(page.locator("main#conteudo")).toBeVisible();

    const measurements = await page.evaluate(() => {
      const navigation = performance.getEntriesByType("navigation")[0];
      return {
        width: document.documentElement.scrollWidth,
        viewport: window.innerWidth,
        domReady: navigation?.domContentLoadedEventEnd ?? 0,
        documentBytes: navigation?.encodedBodySize ?? 0,
      };
    });
    expect(measurements.width, `${route} horizontal overflow at ${testInfo.project.name}`)
      .toBeLessThanOrEqual(measurements.viewport + 1);
    expect(measurements.domReady, `${route} local navigation budget`).toBeLessThan(5000);
    expect(measurements.documentBytes, `${route} HTML transfer budget`).toBeLessThan(400_000);

    const accessibility = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
      .analyze();
    expect(
      accessibility.violations.map(({ id, impact, help, nodes }) => ({
        id,
        impact,
        help,
        nodes: nodes.map(({ target, html, failureSummary }) => ({
          target,
          html,
          failureSummary,
        })),
      })),
      `${route} WCAG violations at ${testInfo.project.name}`,
    ).toEqual([]);

    if (route === "/comercial") {
      await page.screenshot({
        path: `test-results/${testInfo.project.name}-commercial-home.png`,
        fullPage: true,
      });
    }
  });
}

test("skip link and navigation work on mobile and desktop", async ({ page }) => {
  await page.goto("/comercial");
  const skip = page.getByRole("link", { name: "Pular para o conteúdo" });
  await expect(skip).toBeAttached();
  await skip.focus();
  await expect(skip).toBeFocused();

  const nav = page.getByRole("navigation", { name: "Navegação principal" });
  if ((await page.evaluate(() => window.innerWidth)) <= 700) {
    const menu = page.getByRole("button", { name: "Menu" });
    await menu.click();
    await expect(menu).toHaveAttribute("aria-expanded", "true");
    const plans = nav.getByRole("link", { name: "Planos" });
    await plans.click();
    await expect(page).toHaveURL(/\/comercial\/planos$/);
    await expect(menu).toHaveAttribute("aria-expanded", "false");
  } else {
    await expect(nav.getByRole("link", { name: "Planos" })).toBeVisible();
  }
});
