import { BookOpen, LogOut } from "lucide-react";
import { useRouter } from "next/router";
import { useState, type ReactNode } from "react";
import { useTable } from "~/hooks/useGame";
import { useFit } from "~/hooks/useFit";
import { Button, Modal } from "~/components/ui";
import { RolesModal } from "./RolesModal";

/** The frame around every phase: the table, and what you need to know or do beside it. */
export function Stage({
  title,
  aside,
  table,
  children,
}: {
  title: ReactNode;
  /** Shown next to the title, e.g. a timer. */
  aside?: ReactNode;
  table: ReactNode;
  children: ReactNode;
}) {
  const router = useRouter();
  const { room, leave } = useTable();
  const [open, setOpen] = useState<"roles" | "leave" | null>(null);
  const { outer, inner } = useFit<HTMLElement>();

  return (
    <div className="stage mx-auto max-w-7xl">
      <header className="flex items-center gap-2 [grid-area:top]">
        <h1 className="on-sky font-title text-3xl font-bold leading-none">{title}</h1>
        <div className="on-sky ml-1 flex-1 text-bone">{aside}</div>
        <button
          type="button"
          onClick={() => setOpen("roles")}
          aria-label="Roles"
          className="panel flex h-11 items-center gap-2 !rounded-xl px-3.5 font-bold"
        >
          <BookOpen size={18} /> <span className="low:hidden">Roles</span>
        </button>
        <button
          type="button"
          onClick={() => setOpen("leave")}
          aria-label="Leave the game"
          className="panel grid h-11 w-11 place-items-center !rounded-xl"
        >
          <LogOut size={18} />
        </button>
      </header>

      <div className="min-h-0 min-w-0 [grid-area:table]">{table}</div>
      <section ref={outer} className="stage-panel panel flex flex-col overflow-hidden [grid-area:panel]">
        <div ref={inner} className="flex min-h-0 flex-col p-4 lg:p-6 low:p-3">
          {children}
        </div>
      </section>

      {open === "roles" && <RolesModal onClose={() => setOpen(null)} />}
      {open === "leave" && (
        <Modal title="Leave the game?" onClose={() => setOpen(null)}>
          <p className="text-bone-dim">The others can carry on. You can come back with code {room.code}.</p>
          <div className="mt-5 grid grid-cols-2 gap-3">
            <Button onClick={() => setOpen(null)}>Stay</Button>
            <Button
              look="danger"
              onClick={() => {
                leave();
                void router.push("/");
              }}
            >
              Leave
            </Button>
          </div>
        </Modal>
      )}
    </div>
  );
}
