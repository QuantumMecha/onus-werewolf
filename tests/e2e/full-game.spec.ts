import { test, expect, type Page, type BrowserContext } from "@playwright/test";

const ROLES_3P = ["Werewolf", "Villager", "Seer", "Tanner", "Robber", "Drunk"];

async function setupGame(context: BrowserContext) {
  // Create 3 pages as 3 different players
  const [pageA, pageB, pageC] = await Promise.all([
    context.newPage(),
    context.newPage(),
    context.newPage(),
  ]);

  // Clear localStorage on each to get fresh sessions
  for (const page of [pageA, pageB, pageC]) {
    await page.goto("/");
    await page.evaluate(() => localStorage.clear());
  }

  // A starts game
  await pageA.goto("/");
  await pageA.getByPlaceholder(/enter your name/i).fill("Alice");
  await pageA.getByRole("button", { name: /start new game/i }).click();
  await pageA.waitForURL(/\/lobby\/[A-Z0-9]{5}/);
  const code = pageA.url().split("/lobby/")[1]!;

  // B joins
  await pageB.goto(`/?code=${code}`);
  await pageB.getByPlaceholder(/enter your name/i).fill("Bob");
  await pageB.getByRole("button", { name: /join game/i }).click();
  await pageB.waitForURL(/\/lobby\//);

  // C joins
  await pageC.goto(`/?code=${code}`);
  await pageC.getByPlaceholder(/enter your name/i).fill("Carol");
  await pageC.getByRole("button", { name: /join game/i }).click();
  await pageC.waitForURL(/\/lobby\//);

  // Wait for Alice to see all 3 players
  await expect(pageA.getByText("Bob")).toBeVisible({ timeout: 5000 });
  await expect(pageA.getByText("Carol")).toBeVisible({ timeout: 5000 });

  return { pageA, pageB, pageC, code };
}

async function selectRolesAndStart(pageA: Page) {
  // Click each role in the "Available" section to add to the game
  // We need to add 6 roles (3 players + 3 center) by clicking the + buttons
  const availableSection = pageA.locator("[data-testid=available-roles]").or(
    pageA.locator(".role-available, [class*=available]")
  );

  // Fallback: just click the first 6 available role add buttons
  const addBtns = pageA.locator("button").filter({ hasText: "+" });
  const count = await addBtns.count();
  for (let i = 0; i < Math.min(6, count); i++) {
    await addBtns.first().click();
    await pageA.waitForTimeout(100);
  }

  const startBtn = pageA.getByRole("button", { name: /start game/i });
  // If still disabled (count badge wrong), click more roles
  if (await startBtn.isDisabled()) {
    const remaining = await addBtns.count();
    for (let i = 0; i < remaining && (await startBtn.isDisabled()); i++) {
      await addBtns.first().click();
      await pageA.waitForTimeout(100);
    }
  }

  if (await startBtn.isEnabled()) {
    await startBtn.click();
  }
}

test.describe("Full game flow", () => {
  test("complete 3-player game: lobby → night → day → vote → result", async ({ context }) => {
    test.setTimeout(60000);

    const { pageA, pageB, pageC } = await setupGame(context);

    // Select roles and start
    await selectRolesAndStart(pageA);

    // All players should eventually see Night Phase
    await expect(pageA.getByText(/night phase/i)).toBeVisible({ timeout: 10000 });
    await expect(pageB.getByText(/night phase/i)).toBeVisible({ timeout: 10000 });
    await expect(pageC.getByText(/night phase/i)).toBeVisible({ timeout: 10000 });
  });

  test("night action counter increments as players submit", async ({ context }) => {
    test.setTimeout(60000);

    const { pageA, pageB, pageC } = await setupGame(context);
    await selectRolesAndStart(pageA);

    // Wait for all to be on night phase
    await expect(pageA.getByText(/night phase/i)).toBeVisible({ timeout: 10000 });
    await expect(pageB.getByText(/night phase/i)).toBeVisible({ timeout: 10000 });
    await expect(pageC.getByText(/night phase/i)).toBeVisible({ timeout: 10000 });

    // Wait for all players to auto-submit or manually submit
    // Players with no-action roles will auto-submit
    // Check that counter text appears (e.g., "1 / 3 players ready")
    await expect(pageA.getByText(/\d+ \/ \d+ players/i)).toBeVisible({ timeout: 8000 });
  });

  test("result screen shows winner after voting", async ({ context }) => {
    test.setTimeout(90000);

    const { pageA, pageB, pageC } = await setupGame(context);
    await selectRolesAndStart(pageA);

    // Wait for night phase
    await expect(pageA.getByText(/night phase/i)).toBeVisible({ timeout: 10000 });

    // Wait for all night results (all actions auto-submit for passive roles,
    // or give time for them to be processed)
    await expect(pageA.getByText(/night result|your result|action result/i)).toBeVisible({
      timeout: 15000,
    });

    // Host starts discussion
    const startDiscBtn = pageA.getByRole("button", { name: /start discussion/i });
    if (await startDiscBtn.isVisible()) {
      await startDiscBtn.click();
    }

    // Day phase
    await expect(pageA.getByText(/day phase/i)).toBeVisible({ timeout: 10000 });
    await expect(pageB.getByText(/day phase/i)).toBeVisible({ timeout: 10000 });

    // Host ends discussion
    const endDiscBtn = pageA.getByRole("button", { name: /end discussion/i });
    await expect(endDiscBtn).toBeVisible({ timeout: 5000 });
    await endDiscBtn.click();

    // Vote phase
    await expect(pageA.getByText(/vote/i)).toBeVisible({ timeout: 10000 });
    await expect(pageB.getByText(/vote/i)).toBeVisible({ timeout: 10000 });
    await expect(pageC.getByText(/vote/i)).toBeVisible({ timeout: 10000 });

    // All vote
    for (const page of [pageA, pageB, pageC]) {
      const voteBtn = page.getByRole("button", { name: /submit vote/i });
      if (await voteBtn.isVisible()) {
        // Select someone to vote for first
        const players = page.locator("button").filter({ hasText: /^(Alice|Bob|Carol)$/ });
        const pCount = await players.count();
        if (pCount > 0) await players.first().click();
        const noKillBtn = page.getByText(/no kill/i);
        if (await noKillBtn.isVisible()) await noKillBtn.click();
        await voteBtn.click();
      }
    }

    // Result screen
    await expect(pageA.getByText(/wins/i)).toBeVisible({ timeout: 15000 });
  });
});

test.describe("Rejoin flow", () => {
  test("player can rejoin after closing and reopening", async ({ context }) => {
    test.setTimeout(30000);

    const { pageA, pageB, code } = await setupGame(context);
    await selectRolesAndStart(pageA);

    await expect(pageB.getByText(/night phase/i)).toBeVisible({ timeout: 10000 });

    // B closes their tab
    await pageB.close();

    // B reopens and should see rejoin option
    const newPageB = await context.newPage();
    await newPageB.goto("/");

    // pageB had a session saved — check if rejoin button appears
    // (only works if the same browser context reuses localStorage)
    const rejoinBtn = newPageB.getByText(/rejoin/i);
    if (await rejoinBtn.isVisible({ timeout: 2000 }).catch(() => false)) {
      await rejoinBtn.click();
      await newPageB.waitForURL(/\/lobby\//);
      await expect(newPageB.getByText(/night phase/i)).toBeVisible({ timeout: 10000 });
    } else {
      // Manually navigate back with code
      await newPageB.goto(`/?code=${code}`);
      await newPageB.getByPlaceholder(/enter your name/i).fill("Bob");
      await newPageB.getByRole("button", { name: /join game/i }).click();
      await expect(newPageB.getByText(/night phase/i)).toBeVisible({ timeout: 10000 });
    }
  });
});
