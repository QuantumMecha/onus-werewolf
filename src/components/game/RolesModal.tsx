import { TEAM_NAMES, getRoleDefinition, wakeOrder } from "~/server/game/roles";
import type { RoleType } from "~/server/store/types";
import { RoleToken } from "~/components/Card";
import { Modal } from "~/components/ui";

/** Every role in this game, in the order they act at night. */
export function RolesModal({ roles, onClose }: { roles: RoleType[]; onClose: () => void }) {
  const unique = [...new Set(roles)].sort((a, b) => wakeOrder(a) - wakeOrder(b));
  const awake = unique.filter((r) => wakeOrder(r) !== Infinity);
  const asleep = unique.filter((r) => wakeOrder(r) === Infinity);

  const list = (group: RoleType[]) => (
    <ul className="space-y-3.5">
      {group.map((role) => {
        const def = getRoleDefinition(role);
        const count = roles.filter((r) => r === role).length;
        return (
          <li key={role} className="flex gap-3">
            <RoleToken role={role} />
            <div>
              <p className="font-bold leading-tight">
                {def.name}
                {count > 1 && <span className="text-lamp-light"> ×{count}</span>}
                <span className="ml-2 text-sm font-medium text-bone-dim">{TEAM_NAMES[def.team]}</span>
              </p>
              <p className="leading-snug text-bone-dim">{def.description}</p>
            </div>
          </li>
        );
      })}
    </ul>
  );

  return (
    <Modal title="Roles in this game" onClose={onClose}>
      {awake.length > 0 && (
        <>
          <p className="mb-3 font-bold text-lamp-light">They act at night, in this order</p>
          {list(awake)}
        </>
      )}
      {asleep.length > 0 && (
        <>
          <p className="mb-3 mt-6 font-bold text-lamp-light">They sleep all night</p>
          {list(asleep)}
        </>
      )}
      {roles.includes("AlphaWolf") && (
        <p className="mt-6 leading-snug text-bone-dim">
          The Alpha Wolf adds one extra Werewolf card to the center.
        </p>
      )}
    </Modal>
  );
}
