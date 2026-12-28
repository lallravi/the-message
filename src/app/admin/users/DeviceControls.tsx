"use client";

import {
  approvePendingDeviceAction,
  rejectPendingDeviceAction,
  resetApprovedDeviceAction,
} from "./actions";

export default function DeviceControls({
  userId,
  hasApprovedDevice,
  hasPendingDevice,
}: {
  userId: string;
  hasApprovedDevice: boolean;
  hasPendingDevice: boolean;
}) {
  return (
    <div className="flex flex-col items-start gap-2">
      {hasPendingDevice && (
        <div className="flex flex-wrap gap-2">
          <form action={approvePendingDeviceAction.bind(null, userId)}>
            <button
              type="submit"
              className="rounded-md bg-accent px-2 py-1 text-xs font-medium text-accent-foreground hover:opacity-90"
            >
              Approve Device
            </button>
          </form>
          <form action={rejectPendingDeviceAction.bind(null, userId)}>
            <button
              type="submit"
              className="rounded-md border border-border px-2 py-1 text-xs font-medium hover:bg-muted"
            >
              Reject
            </button>
          </form>
        </div>
      )}
      {hasApprovedDevice && (
        <form action={resetApprovedDeviceAction.bind(null, userId)}>
          <button
            type="submit"
            className="rounded-md border border-border px-2 py-1 text-xs font-medium hover:bg-muted"
          >
            Reset Device
          </button>
        </form>
      )}
    </div>
  );
}
