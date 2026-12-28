import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { deviceTokenMatches, readDeviceToken } from "@/lib/device";

export async function requireAdmin() {
  const session = await auth();
  if (!session?.user?.id) {
    return null;
  }

  // Re-check the role from the database so a stale JWT cannot keep
  // admin privileges after a role change, deletion, or password reset.
  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: { id: true, email: true, role: true, sessionVersion: true },
  });

  if (
    !user ||
    user.role !== "ADMIN" ||
    user.sessionVersion !== (session.user.sessionVersion ?? 0)
  ) {
    return null;
  }

  return user;
}

export async function requireApprovedListener() {
  const session = await auth();
  if (!session?.user?.id) {
    return null;
  }

  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: {
      id: true,
      role: true,
      approved: true,
      accessRevoked: true,
      sessionVersion: true,
      approvedDeviceTokenHash: true,
    },
  });

  if (
    !user ||
    user.sessionVersion !== (session.user.sessionVersion ?? 0) ||
    (user.role !== "ADMIN" && (!user.approved || user.accessRevoked))
  ) {
    return null;
  }

  if (user.role !== "ADMIN") {
    const deviceToken = await readDeviceToken();
    if (!deviceTokenMatches(deviceToken, user.approvedDeviceTokenHash)) {
      return null;
    }
  }

  return user;
}
