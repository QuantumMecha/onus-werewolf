import { BookOpen, LogOut } from "lucide-react";
import { useRouter } from "next/router";
import { useState, type ReactNode } from "react";
import { useTable } from "~/hooks/useGame";
import { Button, Modal } from "~/components/ui";
import { RolesModal } from "./RolesModal";

/** The frame around every phase: the table, and what you need to know or do beside it. */
export function Stage({
  title,
  aside,
  table,
  children,
}: {
  title: string;
  /** Shown next to the title, e.g. a timer. */
  aside?: ReactNode;
  table: ReactNode;
  children: ReactNode;
}) {
  const router = useRouter();
  const { room, leave } = useTable();
  const [open, setOpen] = useState<"roles" | "leave" | null>(null);

  return (
    <div className="mx-auto flex h-dvh max-w-7xl flex-col">
      <header className="flex items-center gap-2 px-4 pt-[max(0.5rem,env(safe-area-inset-top))]">
        <h1 className="on-sky font-title text-3xl font-bold leading-none sm:text-4xl">{title}</h1>
        <div className="on-sky ml-1 flex-1 text-bone">{aside}</div>
        <button
          type="button"
          onClick={() => setOpen("roles")}
          className="panel flex h-11 items-center gap-2 !rounded-xl px-3.5 font-bold"
        >
          <BookOpen size={18} /> Roles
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

      <main className="flex min-h-0 flex-1 flex-col lg:grid lg:grid-cols-[1fr_400px] lg:items-center lg:gap-6 lg:px-6">
        <div className="flex min-h-[270px] flex-1 px-2 py-2 lg:h-full lg:max-h-[760px]">{table}</div>
        <section className="panel mx-auto max-h-[46dvh] w-full max-w-lg overflow-y-auto p-4 pb-[max(1rem,env(safe-area-inset-bottom))] max-lg:rounded-b-none max-lg:border-b-0 lg:max-h-[80dvh] lg:p-6">
          {children}
        </section>
      </main>

      {open === "roles" && <RolesModal roles={room.selectedRoles} onClose={() => setOpen(null)} />}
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
