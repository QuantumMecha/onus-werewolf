import { expect, test } from "@playwright/test";

test("the /dev page seats three players, apart from anyone else testing", async ({ browser }) => {
  const codes = await Promise.all(
    [0, 1].map(async () => {
      const page = await (await browser.newContext({ viewport: { width: 1280, height: 900 } })).newPage();
      await page.goto("/dev");
      for (const i of [0, 1, 2]) {
        const frame = page.frameLocator("iframe").nth(i);
        for (const n of [1, 2, 3]) {
          await expect(frame.getByText(`Player ${n}`).first()).toBeVisible({ timeout: 20_000 });
        }
      }
      const rooms = page.frames().slice(1).map((f) => new URL(f.url()).pathname);
      expect(new Set(rooms).size).toBe(1);
      expect(rooms[0]).toMatch(/^\/lobby\/[A-Z0-9]{5}$/);
      return rooms[0];
    })
  );
  expect(codes[0]).not.toBe(codes[1]);
});

test("the test address does nothing without the /dev page", async ({ page }) => {
  await page.goto("/?devPlayer=1");
  await expect(page.getByRole("heading", { name: /one night/i })).toBeVisible();
  await page.waitForTimeout(1500);
  expect(new URL(page.url()).pathname).toBe("/");
});
