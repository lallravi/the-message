import type { Metadata } from "next";
import { auth } from "@/auth";
import HardRedirect from "@/components/HardRedirect";
import { prisma } from "@/lib/prisma";
import { parseDeviceLabel } from "@/lib/request-context";
import CreateUserForm from "./CreateUserForm";
import DeleteUserButton from "./DeleteUserButton";
import SetPasswordForm from "./SetPasswordForm";
import RevokeAccessButton from "./RevokeAccessButton";
import DeviceControls from "./DeviceControls";

export const metadata: Metadata = {
  title: "Users",
  description: "Account administration.",
};

function formatDateTime(date: Date | null) {
  if (!date) return "—";
  return new Date(date).toLocaleString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function formatLocation(event: {
  city: string | null;
  region?: string | null;
  country: string | null;
}) {
  const parts = [event.city, event.region, event.country].filter(Boolean);
  return parts.length > 0 ? parts.join(", ") : "—";
}

function outcomeBadge(outcome: string) {
  switch (outcome) {
    case "SUCCESS":
      return "rounded-full bg-green-100 px-2 py-0.5 text-xs font-medium text-green-800";
    case "PENDING_DEVICE":
    case "BLOCKED_NEW_DEVICE":
      return "rounded-full bg-amber-100 px-2 py-0.5 text-xs font-medium text-amber-800";
    case "BLOCKED_VPN":
    case "BLOCKED_REVOKED":
    case "INVALID_PASSWORD":
      return "rounded-full bg-red-100 px-2 py-0.5 text-xs font-medium text-red-800";
    default:
      return "rounded-full bg-muted px-2 py-0.5 text-xs font-medium text-foreground/70";
  }
}

function outcomeLabel(outcome: string) {
  switch (outcome) {
    case "SUCCESS":
      return "Approved";
    case "PENDING_DEVICE":
      return "Pending Device";
    case "BLOCKED_NEW_DEVICE":
      return "Pending Device";
    case "BLOCKED_VPN":
      return "Blocked VPN";
    case "BLOCKED_REVOKED":
      return "Revoked";
    case "INVALID_PASSWORD":
      return "Invalid password";
    default:
      return outcome;
  }
}

export default async function AdminUsersPage({
  searchParams,
}: {
  searchParams: Promise<{ approve?: string }>;
}) {
  const session = await auth();
  if (!session?.user) {
    return <HardRedirect href="/sign-in?callbackUrl=/admin/users" />;
  }
  if (session.user.role !== "ADMIN") {
    return <HardRedirect href="/" />;
  }

  const { approve } = await searchParams;

  const [users, accessLogs] = await Promise.all([
    prisma.user.findMany({
      orderBy: { createdAt: "desc" },
      include: {
        pendingDevices: { orderBy: { createdAt: "desc" }, take: 1 },
      },
    }),
    prisma.accessLog.findMany({
      orderBy: { timestamp: "desc" },
      take: 100,
    }),
  ]);

  return (
    <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
      <h1 className="font-serif text-3xl font-bold text-foreground">
        Users
      </h1>
      <p className="mt-2 text-sm text-foreground/70">
        Create family logins, approve devices, revoke access, and review IP
        activity. Public sign-up is disabled.
      </p>

      <CreateUserForm />

      {users.some((user) => user.pendingDevices[0]) && (
        <p className="mt-6 rounded-md bg-amber-50 px-4 py-3 text-sm text-amber-900">
          One or more members are waiting for device approval. Use Approve
          Device on the pending row.
        </p>
      )}

      <div className="mt-8 overflow-x-auto rounded-lg border border-border">
        <table className="min-w-full divide-y divide-border text-sm">
          <thead className="bg-muted/60">
            <tr>
              <th className="px-4 py-3 text-left font-medium text-foreground/70">Name</th>
              <th className="px-4 py-3 text-left font-medium text-foreground/70">Email</th>
              <th className="px-4 py-3 text-left font-medium text-foreground/70">Access</th>
              <th className="px-4 py-3 text-left font-medium text-foreground/70">Approved device</th>
              <th className="px-4 py-3 text-left font-medium text-foreground/70">Pending device</th>
              <th className="px-4 py-3 text-left font-medium text-foreground/70">Actions</th>
              <th className="px-4 py-3 text-left font-medium text-foreground/70">Last login</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {users.map((user) => {
              const pending = user.pendingDevices[0];
              return (
                <tr
                  key={user.id}
                  className={
                    approve === user.id ? "bg-amber-50" : undefined
                  }
                >
                  <td className="whitespace-nowrap px-4 py-3">
                    {user.name ?? "—"}
                    {user.role === "ADMIN" && (
                      <span className="ml-2 rounded-full bg-accent/10 px-2 py-0.5 text-xs font-medium text-accent">
                        Admin
                      </span>
                    )}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3">{user.email}</td>
                  <td className="px-4 py-3">
                    {user.role === "ADMIN" ? (
                      <span className="rounded-full bg-accent/10 px-2 py-0.5 text-xs font-medium text-accent">
                        Admin
                      </span>
                    ) : (
                      <div className="flex flex-col items-start gap-2">
                        <span
                          className={
                            user.accessRevoked
                              ? "rounded-full bg-red-100 px-2 py-0.5 text-xs font-medium text-red-800"
                              : user.approved
                                ? "rounded-full bg-green-100 px-2 py-0.5 text-xs font-medium text-green-800"
                                : "rounded-full bg-amber-100 px-2 py-0.5 text-xs font-medium text-amber-800"
                          }
                        >
                          {user.accessRevoked
                            ? "Revoked"
                            : user.approved
                              ? "Approved"
                              : "Pending"}
                        </span>
                      </div>
                    )}
                  </td>
                  <td className="px-4 py-3 text-xs text-foreground/80">
                    {user.role === "ADMIN" ? (
                      "—"
                    ) : user.approvedDeviceTokenHash ? (
                      <div className="space-y-1">
                        <p>{parseDeviceLabel(user.approvedDeviceUserAgent)}</p>
                        <p>{user.approvedDeviceIp ?? "Unknown IP"}</p>
                        <p>
                          {formatLocation({
                            city: user.approvedDeviceCity,
                            country: user.approvedDeviceCountry,
                          })}
                        </p>
                        <p>{formatDateTime(user.approvedDeviceAt)}</p>
                      </div>
                    ) : (
                      "None"
                    )}
                  </td>
                  <td className="px-4 py-3 text-xs text-foreground/80">
                    {pending ? (
                      <div className="space-y-1">
                        <p className="font-medium text-foreground">
                          {pending.deviceLabel ?? parseDeviceLabel(pending.userAgent)}
                        </p>
                        <p>
                          {pending.platform ?? "Unknown device"} ·{" "}
                          {pending.browser ?? "Unknown browser"}
                        </p>
                        <p>{pending.ipAddress ?? "Unknown IP"}</p>
                        <p>{formatLocation(pending)}</p>
                        <p>ISP: {pending.isp ?? "Unknown"}</p>
                        <p>
                          Network: {pending.connectionLabel ?? "Unknown"}
                          {pending.isMobileNetwork ? " · mobile data" : ""}
                          {pending.isVpn ? " · VPN" : ""}
                          {pending.isProxy ? " · proxy" : ""}
                          {pending.isHosting ? " · hosting" : ""}
                        </p>
                        <p>
                          {pending.comparisonNote ??
                            "No previous approved login on record."}
                        </p>
                        <p>{formatDateTime(pending.createdAt)}</p>
                      </div>
                    ) : (
                      "—"
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex flex-col items-start gap-2">
                      <SetPasswordForm userId={user.id} email={user.email} />
                      {user.role !== "ADMIN" && (
                        <>
                          <RevokeAccessButton
                            userId={user.id}
                            email={user.email}
                            revoked={user.accessRevoked}
                          />
                          <DeviceControls
                            userId={user.id}
                            hasApprovedDevice={Boolean(user.approvedDeviceTokenHash)}
                            hasPendingDevice={Boolean(pending)}
                          />
                        </>
                      )}
                      {user.role === "ADMIN" || user.id === session.user.id ? (
                        <span className="text-xs text-foreground/40">—</span>
                      ) : (
                        <DeleteUserButton userId={user.id} email={user.email} />
                      )}
                    </div>
                  </td>
                  <td className="whitespace-nowrap px-4 py-3">
                    {formatDateTime(user.lastLoginAt)}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <h2 className="mt-12 font-serif text-2xl font-bold text-foreground">
        Access & IP Log
      </h2>
      <p className="mt-2 text-sm text-foreground/70">
        Member sign-in attempts, pending devices, and blocked VPN or revoked
        access (most recent 100).
      </p>

      <div className="mt-6 overflow-x-auto rounded-lg border border-border">
        <table className="min-w-full divide-y divide-border text-sm">
          <thead className="bg-muted/60">
            <tr>
              <th className="px-4 py-3 text-left font-medium text-foreground/70">User</th>
              <th className="px-4 py-3 text-left font-medium text-foreground/70">Outcome</th>
              <th className="px-4 py-3 text-left font-medium text-foreground/70">Timestamp</th>
              <th className="px-4 py-3 text-left font-medium text-foreground/70">IP address</th>
              <th className="px-4 py-3 text-left font-medium text-foreground/70">Location</th>
              <th className="px-4 py-3 text-left font-medium text-foreground/70">Device / user agent</th>
              <th className="px-4 py-3 text-left font-medium text-foreground/70">VPN check</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {accessLogs.map((event) => (
              <tr key={event.id}>
                <td className="whitespace-nowrap px-4 py-3">
                  {event.name ?? event.email ?? "Unknown"}
                </td>
                <td className="whitespace-nowrap px-4 py-3">
                  <span className={outcomeBadge(event.outcome)}>
                    {outcomeLabel(event.outcome)}
                  </span>
                </td>
                <td className="whitespace-nowrap px-4 py-3">
                  {formatDateTime(event.timestamp)}
                </td>
                <td className="whitespace-nowrap px-4 py-3">
                  {event.ipAddress ?? "—"}
                </td>
                <td className="whitespace-nowrap px-4 py-3">
                  {formatLocation(event)}
                </td>
                <td className="max-w-xs truncate px-4 py-3" title={event.userAgent ?? undefined}>
                  {event.deviceLabel ?? event.userAgent ?? "—"}
                </td>
                <td className="whitespace-nowrap px-4 py-3">
                  {event.isVpn ? "VPN" : event.vpnCheckStatus ?? "—"}
                </td>
              </tr>
            ))}
            {accessLogs.length === 0 && (
              <tr>
                <td colSpan={7} className="px-4 py-6 text-center text-foreground/50">
                  No access attempts recorded yet.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
