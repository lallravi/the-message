import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { deviceTokenMatches, readDeviceToken } from "@/lib/device";
import { readPendingLoginCookie } from "@/lib/pending-login";

export async function GET() {
  const pendingUserId = await readPendingLoginCookie();
  if (!pendingUserId) {
    return NextResponse.json({ approved: false, pending: false }, { status: 401 });
  }

  const user = await prisma.user.findUnique({
    where: { id: pendingUserId },
    select: {
      accessRevoked: true,
      approvedDeviceTokenHash: true,
      pendingDevices: { select: { id: true }, take: 1 },
    },
  });

  if (!user || user.accessRevoked) {
    return NextResponse.json({ approved: false, pending: false });
  }

  const deviceToken = await readDeviceToken();
  const approved = deviceTokenMatches(deviceToken, user.approvedDeviceTokenHash);

  return NextResponse.json({
    approved,
    pending: user.pendingDevices.length > 0 && !approved,
  });
}
