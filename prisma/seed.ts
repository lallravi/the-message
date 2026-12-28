import "dotenv/config";
import bcrypt from "bcryptjs";
import { PrismaClient } from "../src/generated/prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";

const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL });
const prisma = new PrismaClient({ adapter });

async function main() {
  const adminEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  if (!adminEmail) {
    console.log("No ADMIN_EMAIL set in .env — skipping admin promotion.");
    return;
  }

  const adminPassword = process.env.ADMIN_PASSWORD;
  const existing = await prisma.user.findUnique({ where: { email: adminEmail } });

  if (!existing) {
    if (!adminPassword) {
      console.log(
        `No user found for ADMIN_EMAIL (${adminEmail}) yet. Set ADMIN_PASSWORD ` +
          `and rerun "npm run db:seed" to create the admin account with a password.`
      );
      return;
    }

    if (adminPassword.length < 8) {
      throw new Error("ADMIN_PASSWORD must be at least 8 characters.");
    }

    await prisma.user.create({
      data: {
        email: adminEmail,
        name: "Admin",
        passwordHash: await bcrypt.hash(adminPassword, 10),
        provider: "CREDENTIALS",
        role: "ADMIN",
        approved: true,
        emailVerified: new Date(),
      },
    });
    console.log(`Created admin account for ${adminEmail}.`);
    return;
  }

  const data: {
    role?: "ADMIN";
    approved?: boolean;
    passwordHash?: string;
    provider?: "CREDENTIALS";
    emailVerified?: Date;
    sessionVersion?: { increment: number };
  } = {};

  if (existing.role !== "ADMIN") {
    data.role = "ADMIN";
    data.approved = true;
  }

  if (adminPassword) {
    if (adminPassword.length < 8) {
      throw new Error("ADMIN_PASSWORD must be at least 8 characters.");
    }
    data.passwordHash = await bcrypt.hash(adminPassword, 10);
    data.provider = "CREDENTIALS";
    data.emailVerified = existing.emailVerified ?? new Date();
    data.sessionVersion = { increment: 1 };
  }

  if (Object.keys(data).length === 0) {
    console.log(`${adminEmail} is already an admin.`);
    return;
  }

  await prisma.user.update({
    where: { email: adminEmail },
    data,
  });
  console.log(`Updated admin account for ${adminEmail}.`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
