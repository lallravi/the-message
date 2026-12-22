import NextAuth, { CredentialsSignin } from "next-auth";
import Google from "next-auth/providers/google";
import Credentials from "next-auth/providers/credentials";
import { PrismaAdapter } from "@auth/prisma-adapter";
import type { Adapter, AdapterUser } from "next-auth/adapters";
import bcrypt from "bcryptjs";
import { headers } from "next/headers";
import { prisma } from "@/lib/prisma";
import authConfig from "@/auth.config";

class EmailNotVerifiedError extends CredentialsSignin {
  code = "email_not_verified";
}

function normalizeEmail(email: string | null | undefined) {
  return email?.trim().toLowerCase() ?? "";
}

function isBootstrapAdminEmail(email: string) {
  const adminEmail = normalizeEmail(process.env.ADMIN_EMAIL);
  return Boolean(adminEmail && email === adminEmail);
}

async function findUserByEmail(email: string) {
  return prisma.user.findUnique({ where: { email } });
}

function createPrivateAdapter(): Adapter {
  const adapter = PrismaAdapter(prisma);

  return {
    ...adapter,
    async createUser(data: AdapterUser) {
      const email = normalizeEmail(data.email);
      if (!email) {
        throw new Error("Email is required.");
      }

      const existing = await findUserByEmail(email);
      if (existing) {
        return existing as AdapterUser;
      }

      // Public sign-up is disabled. The only account that may be created
      // automatically is the bootstrap admin identified by ADMIN_EMAIL.
      if (!isBootstrapAdminEmail(email)) {
        throw new Error("Public registration is disabled.");
      }

      return adapter.createUser!({
        ...data,
        email,
      });
    },
  };
}

export const { handlers, auth, signIn, signOut } = NextAuth({
  ...authConfig,
  adapter: createPrivateAdapter(),
  trustHost: true,
  providers: [
    Google({
      clientId: process.env.GOOGLE_CLIENT_ID,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET,
      // Family members are pre-created by the admin with an email address
      // and no Google account row yet. Linking is safe here because
      // sign-in is already restricted to emails that exist in the database.
      allowDangerousEmailAccountLinking: true,
      profile(profile) {
        return {
          id: profile.sub,
          name: profile.name,
          email: profile.email,
          image: profile.picture,
          // Google has already verified this email address for us.
          emailVerified: profile.email_verified ? new Date() : null,
          role: "USER" as const,
          provider: "GOOGLE" as const,
        };
      },
    }),
    Credentials({
      name: "Email and password",
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" },
      },
      async authorize(credentials) {
        const email = normalizeEmail(credentials?.email as string | undefined);
        const password = credentials?.password as string | undefined;
        if (!email || !password) return null;

        const user = await prisma.user.findUnique({ where: { email } });
        if (!user || !user.passwordHash) return null;

        const valid = await bcrypt.compare(password, user.passwordHash);
        if (!valid) return null;

        if (!user.emailVerified) {
          throw new EmailNotVerifiedError();
        }

        return {
          id: user.id,
          name: user.name,
          email: user.email,
          image: user.image,
          role: user.role,
        };
      },
    }),
  ],
  callbacks: {
    ...authConfig.callbacks,
    async signIn({ user, account }) {
      if (account?.provider === "google") {
        const email = normalizeEmail(user.email);
        if (!email) return false;

        const existing = await findUserByEmail(email);
        if (existing) return true;
        if (isBootstrapAdminEmail(email)) return true;

        return "/sign-in?error=AccessDenied";
      }
      return true;
    },
  },
  events: {
    async createUser({ user }) {
      // First-time provisioning of the site admin: whichever sign-in method
      // first registers this address becomes admin.
      const adminEmail = process.env.ADMIN_EMAIL;
      if (adminEmail && user.email === adminEmail) {
        await prisma.user.update({
          where: { id: user.id },
          data: { role: "ADMIN", provider: "GOOGLE", approved: true },
        });
      }
    },
    async signIn({ user }) {
      if (!user.id) return;

      let ipAddress: string | null = null;
      let userAgent: string | null = null;
      let city: string | null = null;
      let region: string | null = null;
      let country: string | null = null;
      try {
        const hdrs = await headers();
        userAgent = hdrs.get("user-agent");
        ipAddress =
          hdrs.get("x-forwarded-for")?.split(",")[0]?.trim() ??
          hdrs.get("x-real-ip") ??
          null;
        // Vercel's edge network attaches these on every production request;
        // they're absent in local dev, so city/region/country stay null there.
        const rawCity = hdrs.get("x-vercel-ip-city");
        city = rawCity ? decodeURIComponent(rawCity) : null;
        region = hdrs.get("x-vercel-ip-country-region");
        country = hdrs.get("x-vercel-ip-country");
      } catch {
        // headers() is unavailable outside a request context — ignore.
      }

      await prisma.$transaction([
        prisma.user.update({
          where: { id: user.id },
          data: { lastLoginAt: new Date() },
        }),
        prisma.loginEvent.create({
          data: { userId: user.id, ipAddress, userAgent, city, region, country },
        }),
      ]);
    },
  },
});
