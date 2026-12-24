import { useLayoutEffect, useRef } from "react";

const SMALLEST = 0.6;

/**
 * Nothing in the game scrolls. Most things fit by themselves, and when they
 * don't, this makes them a little smaller until they do. The outer element has
 * the room, and the inner one gets shrunk.
 */
export function useFit<T extends HTMLElement>() {
  const outer = useRef<T>(null);
  const inner = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const [box, content] = [outer.current!, inner.current!];
    const shrink = (zoom: number) => {
      while (zoom > SMALLEST && box.scrollHeight > box.clientHeight + 1) {
        zoom -= 0.05;
        content.style.zoom = String(zoom);
      }
    };
    const fit = () => {
      content.style.zoom = "1";
      shrink(1);
    };
    // Something inside changed its own size. Only ever shrink for that, or the two could go on forever
    const shrinkMore = () => shrink(Number(content.style.zoom));
    const parts = new ResizeObserver(shrinkMore);
    const watchParts = () => {
      parts.disconnect();
      for (const part of content.children) parts.observe(part);
    };
    fit();
    watchParts();
    const watch = new MutationObserver((changes) => {
      if (changes.some((c) => c.type !== "attributes")) fit();
      else shrinkMore();
      if (changes.some((c) => c.target === content && c.type === "childList")) watchParts();
    });
    watch.observe(content, { childList: true, characterData: true, subtree: true, attributeFilter: ["style"] });
    const resized = new ResizeObserver(fit);
    resized.observe(box);
    window.addEventListener("resize", fit);
    // Letters change size once the real font is in
    void document.fonts.ready.then(fit);
    return () => {
      watch.disconnect();
      parts.disconnect();
      resized.disconnect();
      window.removeEventListener("resize", fit);
    };
  }, []);

  return { outer, inner };
}
