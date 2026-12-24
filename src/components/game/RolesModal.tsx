import { TEAM_NAMES, getRoleDefinition, wakeOrder } from "~/server/game/roles";
import type { RoleType } from "~/server/store/types";
import { useTable } from "~/hooks/useGame";
import { RoleToken } from "~/components/Card";
import { Pages } from "~/components/Pages";
import { Modal } from "~/components/ui";

/** Every role in this game, in the order they act at night. */
export function RolesModal({ onClose }: { onClose: () => void }) {
  const { room } = useTable();
  const roles = room.selectedRoles;
  const unique = [...new Set(roles)].sort((a, b) => wakeOrder(a) - wakeOrder(b));
  const awake = unique.filter((r) => wakeOrder(r) !== Infinity);
  const asleep = unique.filter((r) => wakeOrder(r) === Infinity);

  // The title goes with the first role, so it can't end up alone at the end of a page
  const list = (title: string, group: RoleType[]) =>
    group.map((role, i) => {
      const def = getRoleDefinition(role);
      const count = roles.filter((r) => r === role).length;
      return (
        <div key={role}>
          {i === 0 && <p className="mb-2 font-bold text-lamp-light">{title}</p>}
          <div className="flex gap-3">
            <RoleToken role={role} />
            <div>
              <p className="font-bold leading-tight">
                {def.name}
                {count > 1 && <span className="text-lamp-light"> ×{count}</span>}
                <span className="ml-2 text-sm font-medium text-bone-dim">{TEAM_NAMES[def.team]}</span>
              </p>
              <p className="leading-snug text-bone-dim">{def.description}</p>
            </div>
          </div>
        </div>
      );
    });

  return (
    <Modal title="Roles in this game" onClose={onClose}>
      <Pages>
        {list("They act at night, in this order", awake)}
        {list("They sleep all night", asleep)}
        {roles.includes("AlphaWolf") && (
          <p className="leading-snug text-bone-dim">The Alpha Wolf adds one extra Werewolf card to the center.</p>
        )}
        {room.cardsEach === 2 && (
          <p className="leading-snug text-bone-dim">
            <b className="text-bone">You have two cards.</b> Each does its own action. At the end, your most dangerous
            card decides your team. A werewolf comes first, then an alien, then a Tanner. If both are village, both
            powers count.
          </p>
        )}
      </Pages>
    </Modal>
  );
}
