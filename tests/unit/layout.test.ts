import { describe, expect, it } from "vitest";
import { tableLayout } from "~/lib/layout";

/** The room left for the table on the smallest phones, on normal ones, sideways, and on a big screen. */
const SIZES = [
  { width: 304, height: 230 },
  { width: 304, height: 290 },
  { width: 344, height: 340 },
  { width: 374, height: 460 },
  { width: 300, height: 300 },
  { width: 380, height: 350 },
  { width: 460, height: 400 },
  { width: 830, height: 760 },
];

describe("the table", () => {
  it.each([1, 2])("always has room for everybody, with %i card(s) each", (cardsEach) => {
    for (const size of SIZES) {
      for (let players = 3; players <= 12; players++) {
        for (const centerCount of [2 + cardsEach, 3 + cardsEach]) {
          const t = tableLayout(size, players, cardsEach, centerCount);
          const name = `${size.width}x${size.height}, ${players} players`;
          expect(t.seats, name).toHaveLength(players);
          expect(t.center, name).toHaveLength(centerCount);
          expect(t.card, name).toBeGreaterThan(20);

          const boxes = [
            ...t.seats.map((p) => [p.x - t.seat.width / 2, p.y - t.card * 0.7, t.seat.width, t.seat.height]),
            ...t.center.map((p) => [p.x - t.centerCard / 2, p.y - t.centerCard * 0.7, t.centerCard, t.centerCard * 1.4]),
          ] as [number, number, number, number][];
          for (const [i, [x, y, w, h]] of boxes.entries()) {
            expect(x, name).toBeGreaterThanOrEqual(0);
            expect(y, name).toBeGreaterThanOrEqual(0);
            expect(x + w, name).toBeLessThanOrEqual(size.width);
            expect(y + h, name).toBeLessThanOrEqual(size.height);
            for (const [x2, y2, w2, h2] of boxes.slice(i + 1)) {
              const apart = x + w <= x2 || x2 + w2 <= x || y + h <= y2 || y2 + h2 <= y;
              expect(apart, name).toBe(true);
            }
          }
        }
      }
    }
  });

  it("puts you at the bottom, and goes round to your left", () => {
    const { seats } = tableLayout({ width: 400, height: 400 }, 4, 1, 3);
    expect(seats[0]!.y).toBe(Math.max(...seats.map((s) => s.y)));
    expect(seats[1]!.x).toBe(Math.min(...seats.map((s) => s.x)));
  });
});
