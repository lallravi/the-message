"use client";

import { useState } from "react";
import {
  deleteEpisodeAction,
  updateEpisodeAction,
} from "@/app/the-message/actions";

export default function AdminEpisodeControls({
  episodeId,
  title,
  date,
  seriesName,
  existingSeries,
}: {
  episodeId: string;
  title: string;
  date: string;
  seriesName: string;
  existingSeries: string[];
}) {
  const [editing, setEditing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function handleUpdate(formData: FormData) {
    setPending(true);
    setError(null);
    const result = await updateEpisodeAction(episodeId, formData);
    setPending(false);
    if (result.error) {
      setError(result.error);
      return;
    }
    setEditing(false);
  }

  async function handleDelete() {
    const confirmed = window.confirm(
      `Permanently delete "${title}"? This cannot be undone.`
    );
    if (!confirmed) return;

    setPending(true);
    setError(null);
    const result = await deleteEpisodeAction(episodeId);
    setPending(false);
    if (result.error) {
      setError(result.error);
    }
  }

  return (
    <div className="mt-3">
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setEditing((value) => !value)}
          className="rounded-md border border-border px-2 py-1 text-xs font-medium hover:bg-muted"
        >
          {editing ? "Cancel" : "Edit"}
        </button>
        <button
          type="button"
          onClick={handleDelete}
          disabled={pending}
          className="rounded-md border border-red-200 px-2 py-1 text-xs font-medium text-red-700 hover:bg-red-50 disabled:opacity-60"
        >
          Delete
        </button>
      </div>

      {editing && (
        <form action={handleUpdate} className="mt-3 space-y-3">
          <div>
            <label
              htmlFor={`title-${episodeId}`}
              className="block text-xs font-medium text-foreground"
            >
              Title
            </label>
            <input
              id={`title-${episodeId}`}
              name="title"
              type="text"
              required
              defaultValue={title}
              className="mt-1 w-full rounded-md border border-border bg-background px-3 py-2 text-sm focus:border-accent focus:outline-none"
            />
          </div>
          <div>
            <label
              htmlFor={`date-${episodeId}`}
              className="block text-xs font-medium text-foreground"
            >
              Date
            </label>
            <input
              id={`date-${episodeId}`}
              name="date"
              type="date"
              required
              defaultValue={date}
              className="mt-1 w-full rounded-md border border-border bg-background px-3 py-2 text-sm focus:border-accent focus:outline-none"
            />
          </div>
          <div>
            <label
              htmlFor={`series-${episodeId}`}
              className="block text-xs font-medium text-foreground"
            >
              Series
            </label>
            <input
              id={`series-${episodeId}`}
              name="series"
              type="text"
              list={`existing-series-${episodeId}`}
              defaultValue={seriesName}
              className="mt-1 w-full rounded-md border border-border bg-background px-3 py-2 text-sm focus:border-accent focus:outline-none"
            />
            <datalist id={`existing-series-${episodeId}`}>
              {existingSeries.map((name) => (
                <option key={name} value={name} />
              ))}
            </datalist>
          </div>
          <button
            type="submit"
            disabled={pending}
            className="rounded-md bg-accent px-3 py-1.5 text-xs font-medium text-accent-foreground hover:opacity-90 disabled:opacity-60"
          >
            {pending ? "Saving…" : "Save changes"}
          </button>
        </form>
      )}

      {error && (
        <p className="mt-2 text-xs text-red-700" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
