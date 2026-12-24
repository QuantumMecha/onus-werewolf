import { ChevronLeft, ChevronRight } from "lucide-react";
import { Children, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { cn } from "~/lib/cn";

/** Height of the row with the buttons, in rem. */
const PAGER = 2.75;

/**
 * A list that shows as many items as there's room for, and puts the rest on
 * the next pages. Goes inside a flex column, where it's the part that gives way.
 */
export function Pages({ children, className }: { children: ReactNode; className?: string }) {
  const items = Children.toArray(children);
  const box = useRef<HTMLDivElement>(null);
  const listEl = useRef<HTMLUListElement>(null);
  const touch = useRef<number | null>(null);
  /** The first item of every page, and how far down the list it is. */
  const [starts, setStarts] = useState<{ item: number; top: number }[]>([{ item: 0, top: 0 }]);
  const [wanted, setPage] = useState(0);
  const page = Math.min(wanted, starts.length - 1);

  const measure = useRef(() => {});
  measure.current = () => {
    const [el, ul] = [box.current!, listEl.current!];
    const rows = [...ul.children] as HTMLElement[];
    const whole = ul.offsetHeight;
    const pager = PAGER * parseFloat(getComputedStyle(document.documentElement).fontSize);
    const tallest = Math.max(0, ...rows.map((r) => r.offsetHeight));
    el.style.minHeight = `${Math.min(whole, tallest + pager)}px`;

    const next = [{ item: 0, top: 0 }];
    if (whole > el.clientHeight + 1) {
      const room = el.clientHeight - pager;
      rows.forEach((row, item) => {
        const { top } = next.at(-1)!;
        if (item > next.at(-1)!.item && row.offsetTop + row.offsetHeight - top > room + 1) {
          next.push({ item, top: row.offsetTop });
        }
      });
    }
    if (JSON.stringify(next) !== JSON.stringify(starts)) setStarts(next);
  };

  useLayoutEffect(() => measure.current());
  useLayoutEffect(() => {
    const watcher = new ResizeObserver(() => measure.current());
    watcher.observe(box.current!);
    watcher.observe(listEl.current!);
    return () => watcher.disconnect();
  }, []);

  const go = (by: number) => setPage(Math.max(0, Math.min(starts.length - 1, page + by)));
  const first = starts[page]!.item;
  const last = starts[page + 1]?.item ?? items.length;

  return (
    <div
      ref={box}
      className="relative overflow-hidden"
      onTouchStart={(e) => (touch.current = e.touches[0]!.clientX)}
      onTouchEnd={(e) => {
        const moved = e.changedTouches[0]!.clientX - (touch.current ?? 0);
        if (Math.abs(moved) > 45) go(moved < 0 ? 1 : -1);
      }}
    >
      <ul
        ref={listEl}
        className={cn("relative flex flex-col gap-3", className)}
        style={{ top: -starts[page]!.top }}
      >
        {items.map((item, i) => (
          <li key={i} className={cn(i < first || i >= last ? "invisible" : starts.length > 1 && "animate-fade")}>
            {item}
          </li>
        ))}
      </ul>
      {starts.length > 1 && (
        <div className="absolute inset-x-0 bottom-0 flex items-end justify-between" style={{ height: `${PAGER}rem` }}>
          <PageButton label="Previous page" disabled={page === 0} onClick={() => go(-1)}>
            <ChevronLeft size={20} />
          </PageButton>
          <span className="flex h-10 items-center text-sm font-bold text-bone-dim">
            Page {page + 1} of {starts.length}
          </span>
          <PageButton label="Next page" disabled={page === starts.length - 1} onClick={() => go(1)}>
            <ChevronRight size={20} />
          </PageButton>
        </div>
      )}
    </div>
  );
}

function PageButton({ label, ...props }: { label: string; disabled: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      aria-label={label}
      {...props}
      className="grid h-10 w-14 place-items-center rounded-lg bg-ink-600 text-lamp-light transition hover:brightness-125 disabled:opacity-30"
    />
  );
}
