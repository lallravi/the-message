import { headers } from "next/headers";

export type RequestContext = {
  ipAddress: string | null;
  userAgent: string | null;
  city: string | null;
  region: string | null;
  country: string | null;
};

export function parseDeviceLabel(userAgent: string | null | undefined) {
  if (!userAgent) return "Unknown device";

  const browser = userAgent.includes("Edg/")
    ? "Edge"
    : userAgent.includes("Chrome/")
      ? "Chrome"
      : userAgent.includes("Firefox/")
        ? "Firefox"
        : userAgent.includes("Safari/")
          ? "Safari"
          : "Browser";

  const platform = userAgent.includes("Android")
    ? "Android"
    : userAgent.includes("iPhone") || userAgent.includes("iPad")
      ? "iOS"
      : userAgent.includes("Mac OS X")
        ? "macOS"
        : userAgent.includes("Windows")
          ? "Windows"
          : userAgent.includes("Linux")
            ? "Linux"
            : "Unknown OS";

  return `${browser} on ${platform}`;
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
