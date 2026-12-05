// Deployed-site smoke (workflow `smoke`): runs against the live Pages URL after each deploy.
import { test, expect } from "@playwright/test";

test("@smoke home page loads with a heading", async ({ page }) => {
  const res = await page.goto(process.env.BASE_URL);
  expect(res.ok()).toBeTruthy();
  await expect(page.locator("h1")).toBeVisible();
});
