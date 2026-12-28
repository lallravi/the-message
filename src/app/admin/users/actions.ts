"use server";

import bcrypt from "bcryptjs";
import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/admin";
import { prisma } from "@/lib/prisma";
import { deleteUserAccount } from "@/lib/users";

export type CreateUserState = {
  error?: string;
  success?: string;
  email?: string;
  password?: string;
};

export async function setUserApprovalAction(userId: string, approved: boolean) {
  const admin = await requireAdmin();
  if (!admin) {
    throw new Error("Not authorized.");
  }

  await prisma.user.update({
    where: { id: userId },
    data: { approved },
  });

  revalidatePath("/admin/users");
}

export async function createUserAction(
  _prevState: CreateUserState,
  formData: FormData
): Promise<CreateUserState> {
  const admin = await requireAdmin();
  if (!admin) {
    return { error: "Not authorized." };
  }

  const name = String(formData.get("name") ?? "").trim();
  const email = String(formData.get("email") ?? "")
    .trim()
    .toLowerCase();
  const password = String(formData.get("password") ?? "");

  if (!name || !email || !password) {
    return { error: "Name, email, and password are required." };
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return { error: "Please enter a valid email address." };
  }
  if (password.length < 8) {
    return { error: "Password must be at least 8 characters." };
  }

  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) {
    return { error: "An account with this email already exists." };
  }

  const passwordHash = await bcrypt.hash(password, 10);

  await prisma.user.create({
    data: {
      name,
      email,
      passwordHash,
      provider: "CREDENTIALS",
      role: "USER",
      approved: true,
      emailVerified: new Date(),
    },
  });

  revalidatePath("/admin/users");

  return {
    success: "User created. Share this login and password so they can sign in.",
    email,
    password,
  };
}

export type SetPasswordState = {
  error?: string;
  success?: string;
  email?: string;
  password?: string;
};

export async function setUserPasswordAction(
  userId: string,
  _prevState: SetPasswordState,
  formData: FormData
): Promise<SetPasswordState> {
  const admin = await requireAdmin();
  if (!admin) {
    return { error: "Not authorized." };
  }

  const password = String(formData.get("password") ?? "");
  if (password.length < 8) {
    return { error: "Password must be at least 8 characters." };
  }

  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, email: true },
  });
  if (!user) {
    return { error: "User not found." };
  }

  const passwordHash = await bcrypt.hash(password, 10);

  await prisma.user.update({
    where: { id: user.id },
    data: {
      passwordHash,
      provider: "CREDENTIALS",
      emailVerified: new Date(),
      sessionVersion: { increment: 1 },
    },
  });

  revalidatePath("/admin/users");

  return {
    success: "Password updated. Share the new password so they can sign in.",
    email: user.email,
    password,
  };
}

export async function deleteUserAction(userId: string) {
  const admin = await requireAdmin();
  if (!admin) {
    throw new Error("Not authorized.");
  }

  if (userId === admin.id) {
    throw new Error("You cannot delete your own account.");
  }

  const result = await deleteUserAccount(userId);
  if ("error" in result) {
    throw new Error(result.error);
  }

  revalidatePath("/admin/users");
}

async function requireMemberUser(userId: string) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, role: true },
  });
  if (!user) {
    throw new Error("User not found.");
  }
  if (user.role === "ADMIN") {
    throw new Error("Admin accounts cannot be changed this way.");
  }
  return user;
}

export async function revokeUserAccessAction(userId: string) {
  const admin = await requireAdmin();
  if (!admin) {
    throw new Error("Not authorized.");
  }

  await requireMemberUser(userId);
  await prisma.user.update({
    where: { id: userId },
    data: {
      accessRevoked: true,
      approved: false,
      sessionVersion: { increment: 1 },
    },
  });
  revalidatePath("/admin/users");
}

export async function restoreUserAccessAction(userId: string) {
  const admin = await requireAdmin();
  if (!admin) {
    throw new Error("Not authorized.");
  }

  await requireMemberUser(userId);
  await prisma.user.update({
    where: { id: userId },
    data: {
      accessRevoked: false,
      approved: true,
    },
  });
  revalidatePath("/admin/users");
}

export async function approvePendingDeviceAction(userId: string) {
  const admin = await requireAdmin();
  if (!admin) {
    throw new Error("Not authorized.");
  }

  await requireMemberUser(userId);
  const pending = await prisma.pendingDevice.findFirst({
    where: { userId },
    orderBy: { createdAt: "desc" },
  });
  if (!pending) {
    throw new Error("No pending device request.");
  }

  await prisma.$transaction([
    prisma.user.update({
      where: { id: userId },
      data: {
        approvedDeviceTokenHash: pending.tokenHash,
        approvedDeviceUserAgent: pending.userAgent,
        approvedDeviceIp: pending.ipAddress,
        approvedDeviceCity: pending.city,
        approvedDeviceCountry: pending.country,
        approvedDeviceAt: new Date(),
        sessionVersion: { increment: 1 },
      },
    }),
    prisma.pendingDevice.deleteMany({ where: { userId } }),
  ]);

  revalidatePath("/admin/users");
}

export async function rejectPendingDeviceAction(userId: string) {
  const admin = await requireAdmin();
  if (!admin) {
    throw new Error("Not authorized.");
  }

  await requireMemberUser(userId);
  await prisma.pendingDevice.deleteMany({ where: { userId } });
  revalidatePath("/admin/users");
}

export async function resetApprovedDeviceAction(userId: string) {
  const admin = await requireAdmin();
  if (!admin) {
    throw new Error("Not authorized.");
  }

  await requireMemberUser(userId);
  await prisma.user.update({
    where: { id: userId },
    data: {
      approvedDeviceTokenHash: null,
      approvedDeviceUserAgent: null,
      approvedDeviceIp: null,
      approvedDeviceCity: null,
      approvedDeviceCountry: null,
      approvedDeviceAt: null,
      sessionVersion: { increment: 1 },
    },
  });
  revalidatePath("/admin/users");
}
