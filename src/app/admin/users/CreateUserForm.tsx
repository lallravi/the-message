"use client";

import { useActionState, useState } from "react";
import { createUserAction, type CreateUserState } from "./actions";

const initialState: CreateUserState = {};

function generatePassword(length = 12) {
  const alphabet =
    "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789";
  const bytes = crypto.getRandomValues(new Uint8Array(length));
  return Array.from(bytes, (byte) => alphabet[byte % alphabet.length]).join("");
}

export default function CreateUserForm() {
  const [state, formAction, pending] = useActionState(
    createUserAction,
    initialState
  );
  const [password, setPassword] = useState("");

  return (
    <div className="mt-8 rounded-lg border border-border bg-muted/40 p-6">
      <h2 className="font-serif text-lg font-semibold text-foreground">
        Create user
      </h2>
      <p className="mt-1 text-sm text-foreground/70">
        Create a login for a family or church member. The account is verified
        and approved immediately, so you can hand them the email and password
        and they can sign in right away.
      </p>

      <form action={formAction} className="mt-4 grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="name" className="block text-sm font-medium text-foreground">
            Name
          </label>
          <input
            id="name"
            name="name"
            type="text"
            required
            className="mt-1 w-full rounded-md border border-border bg-background px-3 py-2 text-sm focus:border-accent focus:outline-none"
          />
        </div>
        <div>
          <label htmlFor="email" className="block text-sm font-medium text-foreground">
            Email (login)
          </label>
          <input
            id="email"
            name="email"
            type="email"
            required
            autoComplete="off"
            className="mt-1 w-full rounded-md border border-border bg-background px-3 py-2 text-sm focus:border-accent focus:outline-none"
          />
        </div>
        <div className="sm:col-span-2">
          <label
            htmlFor="password"
            className="block text-sm font-medium text-foreground"
          >
            Password
          </label>
          <div className="mt-1 flex flex-col gap-2 sm:flex-row">
            <input
              id="password"
              name="password"
              type="text"
              required
              minLength={8}
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              autoComplete="new-password"
              className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm focus:border-accent focus:outline-none"
            />
            <button
              type="button"
              onClick={() => setPassword(generatePassword())}
              className="rounded-md border border-border px-3 py-2 text-sm font-medium hover:bg-muted"
            >
              Generate password
            </button>
          </div>
          <p className="mt-1 text-xs text-foreground/50">
            At least 8 characters. Type one yourself or generate a password.
          </p>
        </div>

        {state.error && (
          <p className="sm:col-span-2 text-sm text-red-700" role="alert">
            {state.error}
          </p>
        )}
        {state.success && state.email && state.password && (
          <div
            className="sm:col-span-2 rounded-md bg-green-50 px-3 py-3 text-sm text-green-800"
            role="status"
          >
            <p>{state.success}</p>
            <p className="mt-2 font-medium">Login: {state.email}</p>
            <p className="font-medium">Password: {state.password}</p>
          </div>
        )}

        <div className="sm:col-span-2">
          <button
            type="submit"
            disabled={pending}
            className="rounded-md bg-accent px-4 py-2 text-sm font-medium text-accent-foreground hover:opacity-90 disabled:opacity-60"
          >
            {pending ? "Creating…" : "Create user"}
          </button>
        </div>
      </form>
    </div>
  );
}
