import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

const pages = ["/", "/products", "/products/mediai", "/product-categories/education", "/enterprise-solutions", "/request-demo", "/contact", "/about", "/security", "/resources/blog/reviewable-ai-in-operations", "/search?q=crm", "/careers", "/partners", "/enterprise-solutions/cloud-devops", "/solutions", "/compare-products?p=medhavya-crm,mediai"];

test.describe("accessibility (axe, WCAG 2.2 AA rules)", () => {
  for (const path of pages) {
    test(`no serious violations on ${path}`, async ({ page }) => {
      await page.goto(path);
      await page.emulateMedia({ reducedMotion: "reduce" });
      const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"]).analyze();
      const serious = results.violations.filter((v) => v.impact === "serious" || v.impact === "critical");
      expect(serious.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`)).toEqual([]);
    });
  }
});

test.describe("keyboard and responsive behaviour", () => {
  test("skip link moves focus to main content", async ({ page, isMobile }) => {
    test.skip(isMobile, "keyboard journey checked on desktop");
    await page.goto("/");
    await page.keyboard.press("Tab");
    const skip = page.getByRole("link", { name: "Skip to content" });
    await expect(skip).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(page).toHaveURL(/#main$/);
  });

  test("desktop products menu opens with keyboard and closes with Escape", async ({ page, isMobile }) => {
    test.skip(isMobile, "desktop navigation only");
    await page.goto("/");
    const trigger = page.getByRole("navigation", { name: "Primary" }).getByRole("button", { name: "Products" });
    await trigger.focus();
    await page.keyboard.press("Enter");
    await expect(trigger).toHaveAttribute("aria-expanded", "true");
    await expect(page.getByRole("navigation", { name: "Primary" }).getByRole("link", { name: /Explore all products/ })).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(trigger).toHaveAttribute("aria-expanded", "false");
  });

  test("mobile menu opens and navigates", async ({ page, isMobile }) => {
    test.skip(!isMobile, "mobile only");
    await page.goto("/");
    await page.getByRole("button", { name: "Open menu" }).click();
    const mobileNav = page.getByRole("navigation", { name: "Mobile" });
    await mobileNav.getByText("Products", { exact: true }).click();
    await mobileNav.getByRole("link", { name: "All products" }).click();
    await expect(page).toHaveURL(/\/products$/);
  });

  test("mobile menu locks the page, returns focus on Escape and closes on a same-page link", async ({ page, isMobile }) => {
    test.skip(!isMobile, "mobile only");
    await page.goto("/products");
    const toggle = page.getByRole("button", { name: /(Open|Close) menu/ });
    const mobileNav = page.getByRole("navigation", { name: "Mobile" });
    await toggle.click();
    await expect(page.locator("#main")).toHaveAttribute("inert", "");
    await page.keyboard.press("Escape");
    await expect(mobileNav).toBeHidden();
    await expect(toggle).toBeFocused();
    await expect(page.locator("#main")).not.toHaveAttribute("inert", "");
    await toggle.click();
    await mobileNav.getByText("Products", { exact: true }).click();
    await mobileNav.getByRole("link", { name: "All products" }).click();
    await expect(mobileNav).toBeHidden();
  });

  test("form fields are at least 16px on touch screens, so iOS does not zoom", async ({ page, isMobile }) => {
    test.skip(!isMobile, "touch only");
    await page.goto("/contact");
    const sizes = await page.locator("input:not([type=checkbox]):not([type=hidden]), select, textarea").evaluateAll((els) => els.map((el) => parseFloat(getComputedStyle(el).fontSize)));
    expect(Math.min(...sizes)).toBeGreaterThanOrEqual(16);
  });

  for (const width of [320, 360, 390, 430, 768, 1024, 1280]) {
    test(`no horizontal overflow at ${width}px`, async ({ page, isMobile }) => {
      test.skip(isMobile, "viewport set explicitly");
      await page.setViewportSize({ width, height: 900 });
      for (const path of ["/", "/products", "/products/medhavya-erp", "/enterprise-solutions", "/contact"]) {
        await page.goto(path);
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
        expect(overflow, `${path} at ${width}px`).toBeLessThanOrEqual(0);
      }
    });
  }
});
