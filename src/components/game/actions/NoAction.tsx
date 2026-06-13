import { useEffect } from "react";
import type { NightAction } from "~/server/store/types";

interface Props {
  roleName: string;
  reason: string;
  submissionsCount: { submitted: number; total: number } | null;
  onSubmit: (action: NightAction) => void;
  submitted: boolean;
}

export default function NoAction({ roleName, reason, submissionsCount, onSubmit, submitted }: Props) {
  // Auto-submit no-action on mount
  useEffect(() => {
    if (!submitted) {
      onSubmit({ type: "no-action" });
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="text-center space-y-4">
      <div className="text-5xl">😴</div>
      <p className="text-indigo-200 text-lg font-medium">{reason || "You sleep through the night."}</p>
      {submissionsCount && (
        <p className="text-indigo-400 text-sm">
          {submissionsCount.submitted} / {submissionsCount.total} players ready
        </p>
      )}
    </div>
  );
}
