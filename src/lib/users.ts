import { prisma } from "@/lib/prisma";

export async function deleteUserAccount(userId: string) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, email: true, role: true },
  });

  if (!user) {
    return { error: "User not found.", status: 404 as const };
  }

  if (user.role === "ADMIN") {
    return { error: "Admin accounts cannot be deleted.", status: 403 as const };
  }

  await prisma.$transaction([
    prisma.verificationToken.deleteMany({
      where: { identifier: user.email },
    }),
    prisma.passwordResetToken.deleteMany({
      where: { identifier: user.email },
    }),
    prisma.loginEvent.deleteMany({ where: { userId: user.id } }),
    prisma.pendingDevice.deleteMany({ where: { userId: user.id } }),
    prisma.accessLog.updateMany({
      where: { userId: user.id },
      data: { userId: null },
    }),
    prisma.session.deleteMany({ where: { userId: user.id } }),
    prisma.account.deleteMany({ where: { userId: user.id } }),
    prisma.user.delete({ where: { id: user.id } }),
  ]);

  return { success: true as const };
}
