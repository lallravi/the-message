"use client";

import { restoreUserAccessAction, revokeUserAccessAction } from "./actions";

export default function RevokeAccessButton({
  userId,
  email,
  revoked,
}: {
  userId: string;
  email: string;
  revoked: boolean;
}) {
  if (revoked) {
    return (
      <form action={restoreUserAccessAction.bind(null, userId)}>
        <button
          type="submit"
          className="rounded-md border border-border px-2 py-1 text-xs font-medium hover:bg-muted"
        >
          Restore / Re-approve
        </button>
      </form>
    );
  }

  return (
    <form
      action={revokeUserAccessAction.bind(null, userId)}
      onSubmit={(event) => {
        const confirmed = window.confirm(
          `Revoke access for ${email}? They will be signed out immediately.`
        );
        if (!confirmed) {
          event.preventDefault();
        }
      }}
    >
      <button
        type="submit"
        className="rounded-md border border-red-200 px-2 py-1 text-xs font-medium text-red-700 hover:bg-red-50"
      >
        Revoke Access
      </button>
    </form>
  );
}
