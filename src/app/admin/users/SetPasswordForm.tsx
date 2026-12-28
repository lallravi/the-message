"use client";

import { useActionState, useState } from "react";
import { setUserPasswordAction, type SetPasswordState } from "./actions";

const initialState: SetPasswordState = {};

function generatePassword(length = 12) {
  const alphabet =
    "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789";
  const bytes = crypto.getRandomValues(new Uint8Array(length));
  return Array.from(bytes, (byte) => alphabet[byte % alphabet.length]).join("");
}

export default function SetPasswordForm({
  userId,
  email,
}: {
  userId: string;
  email: string;
}) {
  const [open, setOpen] = useState(false);
  const [password, setPassword] = useState("");
  const [state, formAction, pending] = useActionState(
    setUserPasswordAction.bind(null, userId),
    initialState
  );

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="rounded-md border border-border px-2 py-1 text-xs font-medium hover:bg-muted"
      >
        Set password
      </button>
    );
  }

  return (
    <form action={formAction} className="flex min-w-[16rem] flex-col gap-2">
      <label className="sr-only" htmlFor={`password-${userId}`}>
        New password for {email}
      </label>
      <input
        id={`password-${userId}`}
        name="password"
        type="text"
        required
        minLength={8}
        value={password}
        onChange={(event) => setPassword(event.target.value)}
        autoComplete="new-password"
        placeholder="New password"
        className="w-full rounded-md border border-border bg-background px-2 py-1 text-xs focus:border-accent focus:outline-none"
      />
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setPassword(generatePassword())}
          className="rounded-md border border-border px-2 py-1 text-xs font-medium hover:bg-muted"
        >
          Generate
        </button>
        <button
          type="submit"
          disabled={pending}
          className="rounded-md bg-accent px-2 py-1 text-xs font-medium text-accent-foreground hover:opacity-90 disabled:opacity-60"
        >
          {pending ? "Saving…" : "Save password"}
        </button>
        <button
          type="button"
          onClick={() => {
            setOpen(false);
            setPassword("");
          }}
          className="rounded-md border border-border px-2 py-1 text-xs font-medium hover:bg-muted"
        >
          Cancel
        </button>
      </div>
      {state.error && (
        <p className="text-xs text-red-700" role="alert">
          {state.error}
        </p>
      )}
      {state.success && state.password && (
        <p className="text-xs text-green-800" role="status">
          {state.success} Password: {state.password}
        </p>
      )}
    </form>
  );
}
