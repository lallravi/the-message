import NextAuth, { CredentialsSignin } from "next-auth";
import Credentials from "next-auth/providers/credentials";
import { PrismaAdapter } from "@auth/prisma-adapter";
import type { Adapter, AdapterUser } from "next-auth/adapters";
import { headers } from "next/headers";
import { prisma } from "@/lib/prisma";
import authConfig from "@/auth.config";
import { evaluateCredentialsSignIn } from "@/lib/sign-in-guard";
import { deviceTokenMatches, readDeviceToken } from "@/lib/device";
import {
  clearPendingLoginCookie,
  readPendingLoginCookie,
} from "@/lib/pending-login";

class EmailNotVerifiedError extends CredentialsSignin {
  code = "email_not_verified";
}

class PendingDeviceError extends CredentialsSignin {
  code = "pending_device";
}

class VpnBlockedError extends CredentialsSignin {
  code = "vpn_blocked";
}

class AccessRevokedError extends CredentialsSignin {
  code = "access_revoked";
}

function normalizeEmail(email: string | null | undefined) {
  return email?.trim().toLowerCase() ?? "";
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

      // Public sign-up is disabled. Accounts are created only by the admin.
      throw new Error("Public registration is disabled.");
    },
  };
}

const nextAuth = NextAuth({
  ...authConfig,
  adapter: createPrivateAdapter(),
  trustHost: true,
  providers: [
    Credentials({
      name: "Email and password",
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" },
      },
      async authorize(credentials) {
        const result = await evaluateCredentialsSignIn(
          credentials?.email as string | undefined,
          credentials?.password as string | undefined
        );

        if (!result.ok) {
          if (result.code === "email_not_verified") {
            throw new EmailNotVerifiedError();
          }
          if (result.code === "pending_device") {
            throw new PendingDeviceError();
          }
          if (result.code === "vpn_blocked") {
            throw new VpnBlockedError();
          }
          if (result.code === "access_revoked") {
            throw new AccessRevokedError();
          }
          return null;
        }

        return result.user;
      },
    }),
    Credentials({
      id: "approved-device",
      name: "Approved device",
      credentials: {},
      async authorize() {
        const pendingUserId = await readPendingLoginCookie();
        if (!pendingUserId) return null;

        const user = await prisma.user.findUnique({
          where: { id: pendingUserId },
        });
        if (!user || user.role === "ADMIN" || user.accessRevoked) {
          return null;
        }

        const deviceToken = await readDeviceToken();
        if (!deviceTokenMatches(deviceToken, user.approvedDeviceTokenHash)) {
          return null;
        }

        await clearPendingLoginCookie();

        return {
          id: user.id,
          name: user.name,
          email: user.email,
          image: user.image,
          role: user.role,
          sessionVersion: user.sessionVersion,
        };
      },
    }),
  ],
  callbacks: {
    ...authConfig.callbacks,
    async signIn({ account }) {
      // Password login, or a pending device that the admin has now approved.
      return (
        account?.provider === "credentials" ||
        account?.provider === "approved-device"
      );
    },
  },
  events: {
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

export const { handlers, signIn, signOut } = nextAuth;

async function validateSessionUser(userId: string, sessionVersion: number) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      email: true,
      name: true,
      image: true,
      role: true,
      approved: true,
      accessRevoked: true,
      sessionVersion: true,
      approvedDeviceTokenHash: true,
    },
  });

  if (!user || user.sessionVersion !== sessionVersion) {
    return null;
  }

  if (user.role !== "ADMIN") {
    if (user.accessRevoked) {
      return null;
    }

    const deviceToken = await readDeviceToken();
    if (!deviceTokenMatches(deviceToken, user.approvedDeviceTokenHash)) {
      return null;
    }
  }

  return user;
}

export const auth = (async (...args: unknown[]) => {
  const session = await (
    nextAuth.auth as (...inner: unknown[]) => Promise<{
      user?: {
        id?: string;
        role?: string;
        sessionVersion?: number;
        email?: string | null;
        name?: string | null;
        image?: string | null;
      };
    } | null>
  )(...args);

  if (!session?.user?.id) {
    return null;
  }

  const user = await validateSessionUser(
    session.user.id,
    session.user.sessionVersion ?? 0
  );
  if (!user) {
    return null;
  }

  session.user.role = user.role;
  session.user.email = user.email;
  session.user.name = user.name;
  session.user.image = user.image;
  session.user.sessionVersion = user.sessionVersion;
  return session;
}) as typeof nextAuth.auth;
