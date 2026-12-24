import { expect, test } from "@playwright/test";
import { playNight, readMorning, sitDown } from "./players";

test("a whole game, from the lobby to the next game", async ({ browser, contextOptions }) => {
  test.setTimeout(120_000);
  const { pages, host } = await sitDown(browser, 4, contextOptions);
  const problems: string[] = [];
  pages.forEach((p) => p.on("pageerror", (e) => problems.push(e.message)));

  await host.getByRole("button", { name: "Pick for me" }).click();
  await host.getByRole("button", { name: "Deal the cards" }).click();

  // Nobody learns anything until the last player is done
  for (const page of pages.slice(0, -1)) {
    await playNight(page);
    await expect(page.getByText("You're fast asleep")).toBeVisible();
    await expect(page.locator('[data-up="true"]')).toHaveCount(0);
  }
  // Reloading in the middle of the night keeps your seat
  await host.reload();
  await expect(host.getByText("Morning comes when everybody is done")).toBeVisible();
  await expect(host.getByText(/\d of 4/)).toHaveCount(0);
  await playNight(pages.at(-1)!);

  for (const page of pages) await readMorning(page);
  await host.getByRole("button", { name: "Start the discussion" }).click();
  for (const page of pages) await expect(page.getByRole("timer")).toBeVisible();
  await host.getByRole("button", { name: "Vote now" }).click();

  // Everybody votes for Bob, and Bob votes for Anna
  for (const [i, page] of pages.entries()) {
    const target = i === 1 ? "Anna" : "Bob";
    await page.getByRole("button", { name: `Pick ${target}'s card` }).click();
    await page.getByRole("button", { name: `Vote for ${target}` }).click();
  }

  for (const page of pages) await expect(page.getByText(/^(You win!|You lose)$/)).toBeVisible({ timeout: 15_000 });
  // Four players and three in the center, all face up
  await expect(host.locator('[data-up="true"]')).toHaveCount(7);
  await host.getByRole("tab", { name: "Votes" }).click();
  await expect(host.getByText("You voted for Bob")).toBeVisible();
  await host.getByRole("tab", { name: "The night" }).click();
  await expect(host.getByText("This is how the cards were dealt.")).toBeVisible();

  await host.getByRole("button", { name: "Play again" }).click();
  for (const page of pages) await expect(page.getByTestId("deck").getByRole("button")).toHaveCount(7);
  expect(problems).toEqual([]);
});
