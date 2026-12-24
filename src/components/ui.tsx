import { X } from "lucide-react";
import { useEffect, type ButtonHTMLAttributes, type ReactNode } from "react";
import { useGame } from "~/hooks/useGame";
import { useFit } from "~/hooks/useFit";
import { cn } from "~/lib/cn";

const BUTTON_STYLES = {
  main: "bg-gradient-to-b from-lamp-light to-lamp text-ink-950 shadow-lg shadow-black/30 hover:brightness-110",
  plain: "border border-white/15 bg-ink-700/80 text-bone hover:bg-ink-600",
  danger: "bg-gradient-to-b from-[#d9494a] to-[#a82a2e] text-white shadow-lg shadow-black/30 hover:brightness-110",
};

export function Button({
  look = "plain",
  className,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { look?: keyof typeof BUTTON_STYLES }) {
  return (
    <button
      type="button"
      {...props}
      className={cn(
        "inline-flex min-h-12 items-center justify-center gap-2 rounded-xl px-5 py-2.5 text-lg font-bold leading-tight transition active:scale-[0.97] disabled:pointer-events-none disabled:opacity-40",
        BUTTON_STYLES[look],
        className
      )}
    />
  );
}

export function Modal({
  title,
  onClose,
  children,
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
}) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const { outer, inner } = useFit<HTMLDivElement>();
  return (
    <div
      className="fixed inset-0 z-40 flex animate-fade items-end justify-center bg-ink-950/70 sm:items-center sm:p-6"
      onClick={onClose}
    >
      <div
        ref={outer}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onClick={(e) => e.stopPropagation()}
        className="panel flex max-h-[90%] w-full max-w-lg animate-rise flex-col overflow-hidden !bg-ink-900/95 max-sm:rounded-b-none"
      >
        <header className="flex shrink-0 items-center justify-between border-b border-white/10 py-2 pl-5 pr-2">
          <h2 className="font-title text-2xl font-bold">{title}</h2>
          <button type="button" onClick={onClose} aria-label="Close" className="rounded-lg p-3 text-bone-dim hover:text-bone">
            <X size={22} />
          </button>
        </header>
        <div ref={inner} className="flex min-h-0 flex-col p-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
          {children}
        </div>
      </div>
    </div>
  );
}

export function Toast() {
  const { toast } = useGame();
  return (
    <div role="status" className="pointer-events-none fixed inset-x-0 top-4 z-50 flex justify-center px-4">
      {toast && (
        <p key={toast.id} className="panel animate-rise !bg-ink-800/95 px-5 py-3 text-center font-medium">
          {toast.text}
        </p>
      )}
    </div>
  );
}
