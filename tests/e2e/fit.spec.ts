import { expect, test, type Page } from "@playwright/test";
import { misfits, playNight, readMorning, sitDown } from "./players";

/** From an old iPhone SE to a big one, both ways up, and a tablet and a computer. */
const PHONES = [
  [320, 480],
  [360, 640],
  [375, 667],
  [390, 844],
  [430, 932],
  [568, 320],
  [932, 430],
  [768, 1024],
  [1280, 720],
] as const;

for (const [players, cards] of [[3, 1], [5, 2], [12, 1], [12, 2]] as const) {
  test(`${players} players with ${cards} card(s) each never have to scroll`, async ({ browser }, info) => {
    test.skip(info.project.name !== "chromium", "This tries every size by itself");
    test.setTimeout(600_000);
    const { pages, host } = await sitDown(browser, players);
    const problems: string[] = [];
    const look = async (page: Page, where: string) => {
      // Two players are enough: the first and the last
      if (page !== host && page !== pages.at(-1)) return;
      for (const [width, height] of PHONES) {
        await page.setViewportSize({ width, height });
        const found = await misfits(page);
        if (found.length) {
          const shot = `${where} ${width}x${height}`.replaceAll(" ", "-");
          await page.screenshot({ path: info.outputPath(`${shot}-${problems.length}.png`) });
          problems.push(...found.map((f) => `${where}, ${width}x${height}: ${f}`));
        }
      }
      await page.setViewportSize({ width: 390, height: 844 });
    };

    if (cards === 2) await host.getByRole("button", { name: "Two cards each" }).click();
    await host.getByRole("button", { name: "Pick for me" }).click();
    await host.getByRole("button", { name: "Deal the cards" }).click();
    for (const page of pages) await playNight(page, look);
    for (const page of pages) await readMorning(page, look);
    await host.getByRole("button", { name: "Start the discussion" }).click();
    await expect(host.getByRole("timer")).toBeVisible();
    await look(host, "the day");
    await host.getByRole("button", { name: "Roles" }).click();
    await look(host, "the roles");
    await host.getByRole("button", { name: "Close" }).click();
    await host.getByRole("button", { name: "Vote now" }).click();

    for (const page of pages) {
      await page.locator("button[data-slot]:enabled").first().click();
      await look(page, "the vote");
      await page.getByRole("button", { name: /^Vote for/ }).click();
      if (page === host) await look(page, "after voting");
    }
    await expect(host.getByText(/^(You win!|You lose)$/)).toBeVisible({ timeout: 15_000 });
    await look(host, "the result");
    await host.getByRole("tab", { name: "Votes" }).click();
    await look(host, "the votes");
    await host.getByRole("tab", { name: "The night" }).click();
    await look(host, "the night played back");
    expect(problems).toEqual([]);
  });
}
