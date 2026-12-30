import { createHmac, timingSafeEqual } from "crypto";
import { cookies } from "next/headers";

export const PENDING_LOGIN_COOKIE = "pending_login";
const MAX_AGE_SECONDS = 60 * 60 * 24;

function secret() {
  const value = process.env.AUTH_SECRET ?? process.env.NEXTAUTH_SECRET;
  if (!value) {
    throw new Error("AUTH_SECRET is not set.");
  }
  return value;
}

function sign(payload: string) {
  return createHmac("sha256", secret()).update(payload).digest("hex");
}

export function createPendingLoginToken(userId: string, expiresAt = Date.now() + MAX_AGE_SECONDS * 1000) {
  const payload = `${userId}.${expiresAt}`;
  return `${payload}.${sign(payload)}`;
}

export function readPendingLoginUserId(token: string | undefined) {
  if (!token) return null;
  const parts = token.split(".");
  if (parts.length !== 3) return null;
  const [userId, expiresAt, signature] = parts;
  if (!userId || !expiresAt || !signature) return null;
  if (Number(expiresAt) < Date.now()) return null;

  const expected = sign(`${userId}.${expiresAt}`);
  const incoming = Buffer.from(signature, "hex");
  const wanted = Buffer.from(expected, "hex");
  if (incoming.length !== wanted.length || !timingSafeEqual(incoming, wanted)) {
    return null;
  }
  return userId;
}

export async function writePendingLoginCookie(userId: string) {
  const jar = await cookies();
  jar.set(PENDING_LOGIN_COOKIE, createPendingLoginToken(userId), {
    httpOnly: true,
    sameSite: "lax",
    secure:
      process.env.NODE_ENV === "production" ||
      (process.env.NEXTAUTH_URL ?? "").startsWith("https://"),
    path: "/",
    maxAge: MAX_AGE_SECONDS,
  });
}

export async function readPendingLoginCookie() {
  try {
    const jar = await cookies();
    return readPendingLoginUserId(jar.get(PENDING_LOGIN_COOKIE)?.value);
  } catch {
    return null;
  }
}

export async function clearPendingLoginCookie() {
  try {
    const jar = await cookies();
    jar.delete(PENDING_LOGIN_COOKIE);
  } catch {
    // cookies() is unavailable outside a request context.
  }
}
