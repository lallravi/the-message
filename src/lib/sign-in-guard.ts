import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { recordAccessAttempt } from "@/lib/access-log";
import {
  createDeviceToken,
  deviceTokenMatches,
  hashDeviceToken,
  readDeviceToken,
  writeDeviceToken,
} from "@/lib/device";
import { getRequestContext } from "@/lib/request-context";
import { checkVpnOrProxy } from "@/lib/vpn";

export type SignInGuardResult =
  | {
      ok: true;
      user: {
        id: string;
        name: string | null;
        email: string;
        image: string | null;
        role: "USER" | "ADMIN";
        sessionVersion: number;
      };
    }
  | {
      ok: false;
      code:
        | "invalid"
        | "pending_device"
        | "vpn_blocked"
        | "access_revoked"
        | "email_not_verified";
      message: string;
    };

function normalizeEmail(email: string | null | undefined) {
  return email?.trim().toLowerCase() ?? "";
}

export async function evaluateCredentialsSignIn(
  emailInput: string | null | undefined,
  passwordInput: string | null | undefined
): Promise<SignInGuardResult> {
  const email = normalizeEmail(emailInput);
  const password = passwordInput ?? "";
  const context = await getRequestContext();

  if (!email || !password) {
    return {
      ok: false,
      code: "invalid",
      message: "Invalid email or password.",
    };
  }

  const user = await prisma.user.findUnique({ where: { email } });
  const passwordOk =
    !!user?.passwordHash && (await bcrypt.compare(password, user.passwordHash));

  if (!user || !passwordOk) {
    await recordAccessAttempt({
      outcome: "INVALID_PASSWORD",
      userId: user?.id,
      email,
      name: user?.name,
      context,
      reason: "Invalid email or password.",
      alertAdmin: Boolean(user && user.role !== "ADMIN"),
    });
    return {
      ok: false,
      code: "invalid",
      message: "Invalid email or password.",
    };
  }

  if (!user.emailVerified) {
    return {
      ok: false,
      code: "email_not_verified",
      message:
        "Please verify your email before signing in — check your inbox for the verification link.",
    };
  }

  if (user.role !== "ADMIN" && user.accessRevoked) {
    await recordAccessAttempt({
      outcome: "BLOCKED_REVOKED",
      userId: user.id,
      email: user.email,
      name: user.name,
      context,
      reason: "Account access has been revoked.",
    });
    return {
      ok: false,
      code: "access_revoked",
      message: "This account has been revoked. Contact the administrator.",
    };
  }

  if (user.role === "ADMIN") {
    return {
      ok: true,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        image: user.image,
        role: user.role,
        sessionVersion: user.sessionVersion,
      },
    };
  }

  const vpn = await checkVpnOrProxy(context.ipAddress);
  if (vpn.isVpn) {
    await recordAccessAttempt({
      outcome: "BLOCKED_VPN",
      userId: user.id,
      email: user.email,
      name: user.name,
      context,
      isVpn: true,
      vpnCheckStatus: vpn.status,
      reason: "VPN or proxy connections are not allowed.",
    });
    return {
      ok: false,
      code: "vpn_blocked",
      message:
        "VPN or proxy connections are not allowed. Please turn off your VPN and try again.",
    };
  }

  const deviceToken = await readDeviceToken();
  const approvedMatch = deviceTokenMatches(
    deviceToken,
    user.approvedDeviceTokenHash
  );

  if (!approvedMatch) {
    const token = deviceToken || createDeviceToken();
    if (!deviceToken) {
      await writeDeviceToken(token);
    }

    await prisma.pendingDevice.deleteMany({ where: { userId: user.id } });
    await prisma.pendingDevice.create({
      data: {
        userId: user.id,
        tokenHash: hashDeviceToken(token),
        ipAddress: context.ipAddress,
        city: context.city,
        region: context.region,
        country: context.country,
        userAgent: context.userAgent,
      },
    });

    const outcome = user.approvedDeviceTokenHash
      ? "BLOCKED_NEW_DEVICE"
      : "PENDING_DEVICE";

    await recordAccessAttempt({
      outcome,
      userId: user.id,
      email: user.email,
      name: user.name,
      context,
      isVpn: false,
      vpnCheckStatus: vpn.status,
      reason: user.approvedDeviceTokenHash
        ? "Sign-in attempted from a device that is not the approved device."
        : "No approved device yet.",
    });

    return {
      ok: false,
      code: "pending_device",
      message:
        "This device is pending administrator approval. The administrator has been notified.",
    };
  }

  await recordAccessAttempt({
    outcome: "SUCCESS",
    userId: user.id,
    email: user.email,
    name: user.name,
    context,
    isVpn: false,
    vpnCheckStatus: vpn.status,
    reason: `VPN check ${vpn.status.toLowerCase()}.`,
  });

  return {
    ok: true,
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      image: user.image,
      role: user.role,
      sessionVersion: user.sessionVersion,
    },
  };
}
