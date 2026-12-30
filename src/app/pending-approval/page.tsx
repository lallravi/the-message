import type { Metadata } from "next";
import HardRedirect from "@/components/HardRedirect";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { deviceTokenMatches, readDeviceToken } from "@/lib/device";
import { readPendingLoginCookie } from "@/lib/pending-login";
import PendingApprovalClient from "./PendingApprovalClient";

export const metadata: Metadata = {
  title: "Waiting for approval",
  description: "This device is waiting for administrator approval.",
};

export default async function PendingApprovalPage() {
  const session = await auth();
  if (session?.user) {
    return <HardRedirect href="/the-message" />;
  }

  const pendingUserId = await readPendingLoginCookie();
  if (!pendingUserId) {
    return <HardRedirect href="/sign-in" />;
  }

  const user = await prisma.user.findUnique({
    where: { id: pendingUserId },
    select: {
      name: true,
      email: true,
      accessRevoked: true,
      approvedDeviceTokenHash: true,
      pendingDevices: { orderBy: { createdAt: "desc" }, take: 1 },
    },
  });

  if (!user || user.accessRevoked) {
    return <HardRedirect href="/sign-in" />;
  }

  const deviceToken = await readDeviceToken();
  const approved = deviceTokenMatches(deviceToken, user.approvedDeviceTokenHash);
  const pending = user.pendingDevices[0];

  return (
    <div className="mx-auto flex max-w-md flex-col px-4 py-16 sm:px-6">
      <h1 className="font-serif text-3xl font-bold text-foreground">
        Waiting for approval
      </h1>
      <p className="mt-3 text-sm text-foreground/70">
        {user.name ? `${user.name}, this` : "This"} device is waiting for the
        administrator to approve the login. You can leave this page open. It
        will continue automatically after approval, or you can refresh.
      </p>
      {pending && (
        <p className="mt-4 rounded-md bg-muted px-4 py-3 text-sm text-foreground/80">
          Request sent for {pending.deviceLabel ?? "this device"}
          {pending.city || pending.country
            ? ` from ${[pending.city, pending.region, pending.country].filter(Boolean).join(", ")}`
            : ""}
          .
        </p>
      )}
      <div className="mt-8">
        <PendingApprovalClient initiallyApproved={approved} />
      </div>
    </div>
  );
}
