import { expect, type Browser, type BrowserContextOptions, type Page } from "@playwright/test";

const NAMES = ["Anna", "Bob", "Cleo", "Dan", "Eve", "Finn", "Gus", "Hope", "Ivy", "Jo", "Kit", "Lou"];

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

type Look = (page: Page, where: string) => Promise<void>;
const noLook: Look = async () => {};

/** Turns over the card, and picks whatever is allowed, until this player is asleep. */
export async function playNight(page: Page, look = noLook) {
  const card = page.getByRole("button", { name: "Turn over your card" });
  const over = page.getByText(/You're fast asleep|Your eyes open|Only you can see this/);
  const done = page.getByRole("button", { name: /^(Do it|Copy (them|it)|Go to sleep|On to your right card)$/ });
  // At most: two cards, and one more for a Doppelganger to copy
  for (let turn = 0; turn < 3; turn++) {
    await expect(card.or(done).or(over).first()).toBeVisible();
    if (await over.count()) break;
    while (await card.count()) {
      await look(page, "a card face down");
      await card.click();
      await look(page, "a card turned over");
      await page.getByRole("button", { name: "Got it" }).click();
    }
    await look(page, "your turn");
    const whose = page.locator(".stage-panel p").first();
    const now = (await whose.textContent())!;

    const left = page.getByRole("button", { name: "To the left" });
    if (await left.count()) await left.click();
    // From both ends, since some roles need two different players
    for (let i = 0; await done.isDisabled(); i++) {
      const free = page.locator("button[data-slot]:enabled[aria-pressed=false]");
      await (i % 2 ? free.last() : free.first()).click();
    }
    await done.click();
    await expect(whose).not.toHaveText(now);
  }
  await expect(over.first()).toBeVisible();
  if (await page.getByText("You're fast asleep").count()) await look(page, "asleep");
}

/** Clicks through the morning until everything is on the list. */
export async function readMorning(page: Page, look = noLook) {
  const next = page.getByRole("button", { name: /^(Next \(|Got it$)/ });
  const known = page.getByText("What you know");
  await expect(next).toBeVisible();
  while (!(await known.count())) {
    await look(page, "a step of the morning");
    await next.click();
  }
  await expect(known).toBeVisible();
  await look(page, "the end of the morning");
}

/** Everything on the screen that sticks out, is cut off or lies on top of something else. */
export function misfits(page: Page) {
  return page.evaluate(async () => {
    // Wait until nothing moves anymore, without sitting through the animations
    let before = "";
    for (let still = 0, i = 0; still < 4 && i < 60; i++) {
      await new Promise((r) => requestAnimationFrame(r));
      for (const a of document.getAnimations()) {
        if (a.effect?.getComputedTiming().endTime !== Infinity) a.finish();
      }
      const now = [...document.querySelectorAll(".stage button, .stage p, .stage li")]
        .map((el) => [el.getBoundingClientRect().x, el.getBoundingClientRect().y, el.checkVisibility({ visibilityProperty: true })])
        .join();
      still = now === before ? still + 1 : 0;
      before = now;
    }
    const found: string[] = [];
    const root = document.scrollingElement!;
    if (root.scrollHeight > innerHeight + 1) found.push(`page is ${root.scrollHeight} high`);
    if (root.scrollWidth > innerWidth + 1) found.push(`page is ${root.scrollWidth} wide`);

    const seen = (el: Element) => el.checkVisibility({ visibilityProperty: true });
    const name = (el: Element) => (el.getAttribute("aria-label") ?? el.textContent ?? "").trim().slice(0, 40);
    for (const el of document.querySelectorAll(".stage *, .stage ~ * *")) {
      if (!seen(el)) continue;
      const cut = getComputedStyle(el);
      if (/auto|scroll/.test(cut.overflowY) && el.scrollHeight > el.clientHeight + 1) found.push(`scrolls: ${name(el)}`);
      const words = [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent!.trim());
      if (!words && el.tagName !== "BUTTON") continue;
      const r = el.getBoundingClientRect();
      if (!r.width) continue;
      // Everything has to be inside whatever could cut it off, up to the screen itself
      let box = { left: 0, top: 0, right: innerWidth, bottom: innerHeight };
      for (let up = el.parentElement; up; up = up.parentElement) {
        if (getComputedStyle(up).overflowY === "hidden") {
          const b = up.getBoundingClientRect();
          box = {
            left: Math.max(box.left, b.left),
            top: Math.max(box.top, b.top),
            right: Math.min(box.right, b.right),
            bottom: Math.min(box.bottom, b.bottom),
          };
        }
      }
      if (r.left < box.left - 2 || r.top < box.top - 2 || r.right > box.right + 2 || r.bottom > box.bottom + 2) {
        found.push(`cut off: ${name(el)}`);
      }
    }
    // Items of a long list may not end up under the buttons that turn the page
    for (const button of document.querySelectorAll('[aria-label="Next page"]')) {
      const top = button.getBoundingClientRect().top;
      for (const li of button.parentElement!.previousElementSibling!.children) {
        if (seen(li) && li.getBoundingClientRect().bottom > top + 2) found.push(`under the page buttons: ${name(li)}`);
      }
    }
    for (const tag of document.querySelectorAll('[data-testid="name"]')) {
      if (tag.lastElementChild!.clientWidth < 8) found.push(`no room for the name ${name(tag)}`);
    }
    for (const el of document.querySelectorAll<HTMLElement>("[style*=zoom]")) {
      if (Number(el.style.zoom) < 0.75) found.push(`shrunk to ${el.style.zoom}: ${name(el)}`);
    }
    return [...new Set(found)];
  });
}
