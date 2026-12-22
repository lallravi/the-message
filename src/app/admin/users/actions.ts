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
