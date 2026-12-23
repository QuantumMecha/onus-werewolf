import { useEffect, useState } from "react";

/** Whole seconds left until `end` (server time), or null when there is no end. */
export function useCountdown(end: number | null, clockOffset: number): number | null {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (end === null) return;
    setNow(Date.now());
    const t = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(t);
  }, [end]);
  return end === null ? null : Math.max(0, Math.ceil((end - now - clockOffset) / 1000));
}

export const clock = (seconds: number) =>
  `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
