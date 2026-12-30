import { headers } from "next/headers";

export type RequestContext = {
  ipAddress: string | null;
  userAgent: string | null;
  city: string | null;
  region: string | null;
  country: string | null;
};

export function parseBrowser(userAgent: string | null | undefined) {
  if (!userAgent) return "Unknown browser";
  if (userAgent.includes("Edg/") || userAgent.includes("EdgiOS/")) return "Edge";
  if (userAgent.includes("CriOS/") || userAgent.includes("Chrome/")) return "Chrome";
  if (userAgent.includes("FxiOS/") || userAgent.includes("Firefox/")) return "Firefox";
  if (userAgent.includes("Safari/")) return "Safari";
  if (userAgent.includes("WhatsApp")) return "WhatsApp browser";
  return "Browser";
}

export function parsePlatform(userAgent: string | null | undefined) {
  if (!userAgent) return "Unknown device";
  if (userAgent.includes("iPhone")) return "iPhone";
  if (userAgent.includes("iPad")) return "iPad";
  if (userAgent.includes("Android")) return "Android";
  if (userAgent.includes("Mac OS X")) return "Mac";
  if (userAgent.includes("Windows")) return "Windows";
  if (userAgent.includes("Linux")) return "Linux";
  return "Unknown device";
}

export function parseDeviceLabel(userAgent: string | null | undefined) {
  if (!userAgent) return "Unknown device";
  return `${parsePlatform(userAgent)} · ${parseBrowser(userAgent)}`;
}

export function isPrivateOrLocalIp(ip: string | null | undefined) {
  if (!ip) return true;
  const value = ip.trim().toLowerCase();
  return (
    value === "127.0.0.1" ||
    value === "::1" ||
    value === "localhost" ||
    value.startsWith("10.") ||
    value.startsWith("192.168.") ||
    value.startsWith("169.254.") ||
    /^172\.(1[6-9]|2\d|3[0-1])\./.test(value) ||
    value.startsWith("fc") ||
    value.startsWith("fd") ||
    value.startsWith("fe80:")
  );
}

export async function getRequestContext(): Promise<RequestContext> {
  try {
    const hdrs = await headers();
    const rawCity = hdrs.get("x-vercel-ip-city");
    return {
      userAgent: hdrs.get("user-agent"),
      ipAddress:
        hdrs.get("x-forwarded-for")?.split(",")[0]?.trim() ??
        hdrs.get("x-real-ip") ??
        null,
      city: rawCity ? decodeURIComponent(rawCity) : null,
      region: hdrs.get("x-vercel-ip-country-region"),
      country: hdrs.get("x-vercel-ip-country"),
    };
  } catch {
    return {
      ipAddress: null,
      userAgent: null,
      city: null,
      region: null,
      country: null,
    };
  }
}

export function formatLocation(parts: {
  city?: string | null;
  region?: string | null;
  country?: string | null;
}) {
  const values = [parts.city, parts.region, parts.country].filter(Boolean);
  return values.length > 0 ? values.join(", ") : "Unknown location";
}
