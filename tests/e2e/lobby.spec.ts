import { test, expect, type BrowserContext } from "@playwright/test";

test.describe("Lobby", () => {
  async function createLobbyAsHost(context: BrowserContext) {
    const hostPage = await context.newPage();
    await hostPage.goto("/");
    await hostPage.getByPlaceholder(/enter your name/i).fill("HostUser");
    await hostPage.getByRole("button", { name: /start new game/i }).click();
    await hostPage.waitForURL(/\/lobby\/[A-Z0-9]{5}/);
    const code = hostPage.url().split("/lobby/")[1]!;
    return { hostPage, code };
  }

  test("host sees room code and player list", async ({ context }) => {
    const { hostPage, code } = await createLobbyAsHost(context);
    await expect(hostPage.getByText(code)).toBeVisible();
    await expect(hostPage.getByText("HostUser")).toBeVisible();
  });

  test("second player joins and host sees them", async ({ context }) => {
    const { hostPage, code } = await createLobbyAsHost(context);

    const guestPage = await context.newPage();
    await guestPage.goto(`/?code=${code}`);
    await guestPage.getByPlaceholder(/enter your name/i).fill("GuestUser");
    await guestPage.getByRole("button", { name: /join game/i }).click();
    await guestPage.waitForURL(/\/lobby\//);

    await expect(hostPage.getByText("GuestUser")).toBeVisible({ timeout: 5000 });
  });

  test("host can kick a player", async ({ context }) => {
    const { hostPage, code } = await createLobbyAsHost(context);

    const guestPage = await context.newPage();
    await guestPage.goto(`/?code=${code}`);
    await guestPage.getByPlaceholder(/enter your name/i).fill("ToKick");
    await guestPage.getByRole("button", { name: /join game/i }).click();
    await guestPage.waitForURL(/\/lobby\//);

    // Wait for host to see the guest
    await expect(hostPage.getByText("ToKick")).toBeVisible({ timeout: 5000 });

    // Host clicks kick button next to "ToKick"
    const kickBtn = hostPage.locator("button").filter({ hasText: "✕" }).first();
    await kickBtn.click();

    // Guest should see kicked screen
    await expect(guestPage.getByText(/you were kicked/i)).toBeVisible({ timeout: 5000 });
  });

  test("Start Game button is disabled until correct number of roles selected", async ({
    context,
  }) => {
    const { hostPage } = await createLobbyAsHost(context);

    const startBtn = hostPage.getByRole("button", { name: /start game/i });
    await expect(startBtn).toBeDisabled();
  });

  test("non-host cannot change role selection", async ({ context }) => {
    const { hostPage, code } = await createLobbyAsHost(context);

    const guestPage = await context.newPage();
    await guestPage.goto(`/?code=${code}`);
    await guestPage.getByPlaceholder(/enter your name/i).fill("Guest2");
    await guestPage.getByRole("button", { name: /join game/i }).click();
    await guestPage.waitForURL(/\/lobby\//);

    // Role selector on guest page should not have interactive buttons
    const addBtns = guestPage.locator("button").filter({ hasText: "+" });
    expect(await addBtns.count()).toBe(0);
  });
});
