import type { AccessOutcome } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { sendAdminAccessAlert } from "@/lib/email";
import { parseDeviceLabel, type RequestContext } from "@/lib/request-context";

export async function recordAccessAttempt(input: {
  outcome: AccessOutcome;
  userId?: string | null;
  email?: string | null;
  name?: string | null;
  context: RequestContext;
  isVpn?: boolean;
  vpnCheckStatus?: string | null;
  reason?: string | null;
  alertAdmin?: boolean;
}) {
  const deviceLabel = parseDeviceLabel(input.context.userAgent);

  await prisma.accessLog.create({
    data: {
      userId: input.userId ?? null,
      email: input.email ?? null,
      name: input.name ?? null,
      ipAddress: input.context.ipAddress,
      city: input.context.city,
      region: input.context.region,
      country: input.context.country,
      userAgent: input.context.userAgent,
      deviceLabel,
      isVpn: input.isVpn ?? false,
      vpnCheckStatus: input.vpnCheckStatus ?? null,
      outcome: input.outcome,
      reason: input.reason ?? null,
    },
  });

  if (input.alertAdmin !== false && input.outcome !== "PENDING_DEVICE" && input.outcome !== "BLOCKED_NEW_DEVICE") {
    await sendAdminAccessAlert({
      outcome: input.outcome,
      name: input.name,
      email: input.email,
      ipAddress: input.context.ipAddress,
      city: input.context.city,
      region: input.context.region,
      country: input.context.country,
      userAgent: input.context.userAgent,
      reason: input.reason,
    });
  }
}
