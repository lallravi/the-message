import { createHash, randomBytes, timingSafeEqual } from "crypto";
import { cookies } from "next/headers";

export const DEVICE_COOKIE = "device_token";

export function hashDeviceToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

export function createDeviceToken() {
  return randomBytes(32).toString("hex");
}

export function deviceTokenMatches(token: string | undefined, hash: string | null) {
  if (!token || !hash) return false;
  const incoming = Buffer.from(hashDeviceToken(token), "hex");
  const expected = Buffer.from(hash, "hex");
  return incoming.length === expected.length && timingSafeEqual(incoming, expected);
}

export async function readDeviceToken() {
  try {
    const jar = await cookies();
    return jar.get(DEVICE_COOKIE)?.value;
  } catch {
    return undefined;
  }
}

export async function writeDeviceToken(token: string) {
  const jar = await cookies();
  jar.set(DEVICE_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure:
      process.env.NODE_ENV === "production" ||
      (process.env.NEXTAUTH_URL ?? "").startsWith("https://"),
    path: "/",
    maxAge: 60 * 60 * 24 * 365,
  });
}
