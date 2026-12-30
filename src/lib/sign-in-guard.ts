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
import { sendLoginApprovalEmail } from "@/lib/email";
import { lookupIpIntel } from "@/lib/ip-intel";
import { compareWithPreviousLogins } from "@/lib/login-history";
import { writePendingLoginCookie } from "@/lib/pending-login";
import {
  getRequestContext,
  parseBrowser,
  parseDeviceLabel,
  parsePlatform,
} from "@/lib/request-context";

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

  const intel = await lookupIpIntel(context.ipAddress, context.userAgent);
  if (intel.isVpn || intel.isProxy) {
    await recordAccessAttempt({
      outcome: "BLOCKED_VPN",
      userId: user.id,
      email: user.email,
      name: user.name,
      context,
      isVpn: true,
      vpnCheckStatus: intel.status,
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

    const comparison = await compareWithPreviousLogins(user.id, {
      country: context.country,
      userAgent: context.userAgent,
      approvedDeviceUserAgent: user.approvedDeviceUserAgent,
      approvedDeviceCountry: user.approvedDeviceCountry,
    });
    const platform = parsePlatform(context.userAgent);
    const browser = parseBrowser(context.userAgent);
    const deviceLabel = parseDeviceLabel(context.userAgent);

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
        isp: intel.isp,
        asn: intel.asn,
        networkType: intel.networkType,
        connectionLabel: intel.connectionLabel,
        isVpn: intel.isVpn,
        isProxy: intel.isProxy,
        isHosting: intel.isHosting,
        isMobileNetwork: intel.isMobileNetwork,
        deviceLabel,
        platform,
        browser,
        previousCountry: comparison.previousCountry,
        previousDevice: comparison.previousDevice,
        sameCountry: comparison.sameCountry,
        sameDeviceType: comparison.sameDeviceType,
        comparisonNote: comparison.comparisonNote,
      },
    });

    await writePendingLoginCookie(user.id);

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
      vpnCheckStatus: intel.status,
      reason: user.approvedDeviceTokenHash
        ? "Sign-in attempted from a device that is not the approved device."
        : "No approved device yet.",
      alertAdmin: false,
    });

    await sendLoginApprovalEmail({
      userId: user.id,
      name: user.name,
      email: user.email,
      ipAddress: context.ipAddress,
      city: context.city,
      region: context.region,
      country: context.country,
      isp: intel.isp,
      asn: intel.asn,
      connectionLabel: intel.connectionLabel,
      isVpn: intel.isVpn,
      isProxy: intel.isProxy,
      isHosting: intel.isHosting,
      isMobileNetwork: intel.isMobileNetwork,
      userAgent: context.userAgent,
      deviceLabel,
      platform,
      browser,
      comparisonNote: comparison.comparisonNote,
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
    vpnCheckStatus: intel.status,
    reason: `VPN check ${intel.status.toLowerCase()}.`,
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
