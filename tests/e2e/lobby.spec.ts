import { expect, test } from "@playwright/test";
import { sitDown } from "./players";

test("you need a name to start a game", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "New game" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "What's your name?" })).toBeVisible();
});

test("a code that doesn't exist says so", async ({ page }) => {
  await page.goto("/");
  await page.getByLabel("Your name").fill("Anna");
  await page.getByRole("button", { name: "Join a game" }).click();
  await page.getByLabel("Game code").fill("zzzzz");
  await page.getByRole("button", { name: "Join game" }).click();
  await expect(page.getByRole("alert").filter({ hasText: /game/i })).toBeVisible();
});

test("the host picks the cards, and everybody sees them", async ({ browser, contextOptions }) => {
  const { pages, host } = await sitDown(browser, 3, contextOptions);
  const guest = pages[1]!;
  await expect(host.getByRole("button", { name: "Add 6 more cards" })).toBeDisabled();

  await host.getByRole("button", { name: "Add Seer" }).click();
  await expect(guest.getByTestId("deck").getByRole("button")).toHaveCount(1);
  await expect(guest.getByRole("button", { name: "Add Seer" })).toHaveCount(0);

  await host.getByRole("button", { name: "Pick for me" }).click();
  await expect(guest.getByTestId("deck").getByRole("button")).toHaveCount(6);
  await expect(host.getByRole("button", { name: "Deal the cards" })).toBeEnabled();
});

test("the host can remove somebody", async ({ browser, contextOptions }) => {
  const { pages, host } = await sitDown(browser, 3, contextOptions);
  await host.getByRole("button", { name: "Remove Bob" }).click();
  await expect(pages[1]!.getByText("The host took you off the table")).toBeVisible();
  await expect(host.getByTestId("players").getByRole("listitem")).toHaveCount(2);
});

test("you can find your way back after closing the page", async ({ browser, contextOptions }) => {
  const { pages, host, code } = await sitDown(browser, 3, contextOptions);
  const bob = pages[1]!;
  await bob.goto("about:blank");
  await expect(host.getByTestId("players").getByText("offline")).toBeVisible();
  await bob.goto("/");
  await bob.getByRole("button", { name: `Back to game ${code}` }).click();
  await expect(bob.getByTestId("code")).toHaveText(code);
  await expect(host.getByTestId("players").getByText("offline")).toHaveCount(0);
});
