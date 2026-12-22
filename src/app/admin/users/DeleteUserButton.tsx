"use client";

import { deleteUserAction } from "./actions";

export default function DeleteUserButton({
  userId,
  email,
}: {
  userId: string;
  email: string;
}) {
  return (
    <form
      action={deleteUserAction.bind(null, userId)}
      onSubmit={(event) => {
        const confirmed = window.confirm(
          `Permanently delete ${email}? This cannot be undone.`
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
        Delete
      </button>
    </form>
  );
}
