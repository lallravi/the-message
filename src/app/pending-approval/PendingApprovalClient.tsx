"use client";

import { useEffect, useState } from "react";

export default function PendingApprovalClient({
  initiallyApproved,
}: {
  initiallyApproved: boolean;
}) {
  const [approved, setApproved] = useState(initiallyApproved);

  useEffect(() => {
    if (approved) {
      window.location.assign("/api/pending-approval/complete");
      return;
    }

    const timer = window.setInterval(async () => {
      try {
        const response = await fetch("/api/pending-approval/status", {
          cache: "no-store",
        });
        if (!response.ok) return;
        const data = (await response.json()) as { approved?: boolean };
        if (data.approved) {
          setApproved(true);
        }
      } catch {
        // Keep waiting; a later poll or refresh can succeed.
      }
    }, 4000);

    return () => window.clearInterval(timer);
  }, [approved]);

  return (
    <div className="space-y-4">
      <p className="rounded-md bg-amber-50 px-3 py-2 text-sm text-amber-900" role="status">
        {approved
          ? "This device has been approved. Signing you in…"
          : "Waiting for the administrator to approve this login…"}
      </p>
      <button
        type="button"
        onClick={() => window.location.reload()}
        className="rounded-md border border-border px-4 py-2 text-sm font-medium hover:bg-muted"
      >
        Refresh
      </button>
    </div>
  );
}
