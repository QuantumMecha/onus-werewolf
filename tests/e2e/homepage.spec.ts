import { test, expect } from "@playwright/test";

test.describe("Homepage", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/");
  });

  test("loads with name input", async ({ page }) => {
    await expect(page.getByPlaceholder(/enter your name/i)).toBeVisible();
  });

  test("Start New Game button is disabled without a name", async ({ page }) => {
    const startBtn = page.getByRole("button", { name: /start new game/i });
    await expect(startBtn).toBeDisabled();
  });

  test("entering a name enables Start New Game", async ({ page }) => {
    await page.getByPlaceholder(/enter your name/i).fill("Alice");
    const startBtn = page.getByRole("button", { name: /start new game/i });
    await expect(startBtn).toBeEnabled();
  });

  test("starting a new game navigates to /lobby/[code]", async ({ page }) => {
    await page.getByPlaceholder(/enter your name/i).fill("Alice");
    await page.getByRole("button", { name: /start new game/i }).click();
    await expect(page).toHaveURL(/\/lobby\/[A-Z0-9]{5}/);
  });

  test("?code= param pre-fills the join field", async ({ page }) => {
    await page.goto("/?code=ABC12");
    const input = page.getByPlaceholder(/room code/i);
    await expect(input).toHaveValue("ABC12");
  });

  test("rejoin button appears when lastLobbyCode is in localStorage", async ({ page }) => {
    // Simulate a previous session
    await page.evaluate(() => {
      const today = new Date().toISOString().slice(0, 10);
      localStorage.setItem(
        "onus_session",
        JSON.stringify({
          playerId: "test-uuid",
          createdAt: today,
          lastLobbyCode: "ABCDE",
          playerName: "Alice",
        })
      );
    });
    await page.reload();
    await expect(page.getByText(/rejoin/i)).toBeVisible();
  });
});
