import { expect, type Browser, type BrowserContextOptions, type Page } from "@playwright/test";

const NAMES = ["Anna", "Bob", "Cleo", "Dan", "Eve"];

/** One browser window per player, all sitting in the same lobby. The first is the host. */
export async function sitDown(browser: Browser, count: number, options: BrowserContextOptions = {}) {
  const pages: Page[] = [];
  for (let i = 0; i < count; i++) {
    const context = await browser.newContext({ ...options, reducedMotion: "reduce" });
    pages.push(await context.newPage());
  }
  const host = pages[0]!;
  await host.goto("/");
  await host.getByLabel("Your name").fill(NAMES[0]!);
  await host.getByRole("button", { name: "New game" }).click();
  const code = (await host.getByTestId("code").textContent())!;

  for (const [i, page] of pages.entries()) {
    if (i === 0) continue;
    await page.goto(`/?code=${code}`);
    await page.getByLabel("Your name").fill(NAMES[i]!);
    await page.getByRole("button", { name: "Join game" }).click();
    await expect(page.getByTestId("code")).toHaveText(code);
  }
  await expect(host.getByTestId("players").getByRole("listitem")).toHaveCount(count);
  return { pages, host, code };
}

/** Turns over the card, and picks whatever is allowed, until this player is asleep. */
export async function playNight(page: Page) {
  const card = page.getByRole("button", { name: "Turn over your card" });
  const over = page.getByText(/You're fast asleep|Your eyes open|Only you can see this/);
  // Twice at most: your own card, and the one a Doppelganger copied
  for (let turn = 0; turn < 2; turn++) {
    await expect(card.or(over).first()).toBeVisible();
    if (await over.count()) return;
    await card.click();
    await page.getByRole("button", { name: "Got it" }).click();

    const left = page.getByRole("button", { name: "To the left" });
    if (await left.count()) await left.click();
    const done = page.getByRole("button", { name: /^(Do it|Copy them|Go to sleep)$/ });
    while (await done.isDisabled()) {
      await page.locator("button[data-slot]:enabled[aria-pressed=false]").first().click();
    }
    await done.click();
  }
  await expect(over.first()).toBeVisible();
}

/** Clicks through the morning until everything is on the list. */
export async function readMorning(page: Page) {
  const next = page.getByRole("button", { name: /^(Next|Got it)/ });
  const known = page.getByText("What you know");
  await expect(next).toBeVisible();
  while (!(await known.count())) await next.click();
  await expect(known).toBeVisible();
}
