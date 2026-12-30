import { prisma } from "@/lib/prisma";
import { parseDeviceLabel, parsePlatform } from "@/lib/request-context";

export async function compareWithPreviousLogins(userId: string, current: {
  country: string | null;
  userAgent: string | null;
  approvedDeviceUserAgent: string | null;
  approvedDeviceCountry: string | null;
}) {
  const lastSuccess = await prisma.loginEvent.findFirst({
    where: { userId },
    orderBy: { timestamp: "desc" },
  });

  const previousCountry =
    current.approvedDeviceCountry ?? lastSuccess?.country ?? null;
  const previousDevice = current.approvedDeviceUserAgent
    ? parseDeviceLabel(current.approvedDeviceUserAgent)
    : lastSuccess?.userAgent
      ? parseDeviceLabel(lastSuccess.userAgent)
      : null;
  const previousPlatform = current.approvedDeviceUserAgent
    ? parsePlatform(current.approvedDeviceUserAgent)
    : lastSuccess?.userAgent
      ? parsePlatform(lastSuccess.userAgent)
      : null;
  const currentPlatform = parsePlatform(current.userAgent);

  if (!previousCountry && !previousDevice) {
    return {
      previousCountry: null,
      previousDevice: null,
      sameCountry: null,
      sameDeviceType: null,
      comparisonNote: "No previous approved login on record.",
    };
  }

  const sameCountry =
    previousCountry && current.country
      ? previousCountry.toLowerCase() === current.country.toLowerCase()
      : null;
  const sameDeviceType =
    previousPlatform && currentPlatform
      ? previousPlatform === currentPlatform
      : null;

  const countryText =
    sameCountry === null
      ? "country could not be compared"
      : sameCountry
        ? `same country (${current.country})`
        : `different country (was ${previousCountry}, now ${current.country ?? "unknown"})`;
  const deviceText =
    sameDeviceType === null
      ? "device type could not be compared"
      : sameDeviceType
        ? `same device type (${currentPlatform})`
        : `different device type (was ${previousPlatform}, now ${currentPlatform})`;

  return {
    previousCountry,
    previousDevice,
    sameCountry,
    sameDeviceType,
    comparisonNote: `${countryText}; ${deviceText}. Previous approved device: ${previousDevice ?? "unknown"}.`,
  };
}
