import { isPrivateOrLocalIp } from "@/lib/request-context";

export type VpnCheckStatus = "SUCCESS" | "TIMEOUT" | "ERROR" | "SKIPPED" | "MOCK";

export type IpIntel = {
  isVpn: boolean;
  isProxy: boolean;
  isHosting: boolean;
  isMobileNetwork: boolean;
  isp: string | null;
  asn: string | null;
  networkType: string | null;
  connectionLabel: string;
  status: VpnCheckStatus;
};

const VPN_TIMEOUT_MS = 2500;

function connectionLabel(intel: {
  isVpn: boolean;
  isProxy: boolean;
  isHosting: boolean;
  isMobileNetwork: boolean;
  networkType: string | null;
}) {
  if (intel.isVpn) return "VPN";
  if (intel.isProxy) return "Proxy";
  if (intel.isHosting) return "Hosting / datacenter IP";
  if (intel.isMobileNetwork) return "Mobile data";
  if (intel.networkType) return intel.networkType;
  return "Unknown network type";
}

function looksMobile(value: string | null | undefined) {
  if (!value) return false;
  return /mobile|wireless|cellular|lte|5g|4g|airtel|jio|vodafone|idea|bsnl|t-mobile|verizon wireless/i.test(
    value
  );
}

export async function lookupIpIntel(
  ipAddress: string | null,
  userAgent?: string | null
): Promise<IpIntel> {
  const mock = process.env.VPN_CHECK_MOCK?.trim().toLowerCase();
  if (mock === "block") {
    return {
      isVpn: true,
      isProxy: true,
      isHosting: false,
      isMobileNetwork: false,
      isp: "Mock VPN",
      asn: null,
      networkType: "VPN",
      connectionLabel: "VPN",
      status: "MOCK",
    };
  }
  if (mock === "allow") {
    const mobile = looksMobile(userAgent);
    return {
      isVpn: false,
      isProxy: false,
      isHosting: false,
      isMobileNetwork: mobile,
      isp: "Mock ISP",
      asn: null,
      networkType: mobile ? "Mobile" : "Residential",
      connectionLabel: mobile ? "Mobile data" : "Residential",
      status: "MOCK",
    };
  }

  if (isPrivateOrLocalIp(ipAddress)) {
    const mobile = looksMobile(userAgent);
    return {
      isVpn: false,
      isProxy: false,
      isHosting: false,
      isMobileNetwork: mobile,
      isp: null,
      asn: null,
      networkType: "Local",
      connectionLabel: mobile ? "Mobile data" : "Local network",
      status: "SKIPPED",
    };
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), VPN_TIMEOUT_MS);

  try {
    const key = process.env.PROXYCHECK_API_KEY;
    const url = new URL(`https://proxycheck.io/v2/${encodeURIComponent(ipAddress!)}`);
    url.searchParams.set("vpn", "1");
    url.searchParams.set("asn", "1");
    if (key) url.searchParams.set("key", key);

    const response = await fetch(url, {
      signal: controller.signal,
      headers: { Accept: "application/json" },
    });

    if (!response.ok) {
      console.warn(`IP intel lookup failed with HTTP ${response.status} for ${ipAddress}`);
      const mobile = looksMobile(userAgent);
      return {
        isVpn: false,
        isProxy: false,
        isHosting: false,
        isMobileNetwork: mobile,
        isp: null,
        asn: null,
        networkType: null,
        connectionLabel: mobile ? "Mobile data (from device)" : "Unknown network type",
        status: "ERROR",
      };
    }

    const payload = (await response.json()) as Record<string, unknown>;
    const record = payload[ipAddress!] as
      | {
          proxy?: string;
          type?: string;
          provider?: string;
          organisation?: string;
          asn?: string;
        }
      | undefined;

    const proxyValue = String(record?.proxy ?? "").toLowerCase();
    const typeValue = String(record?.type ?? "").trim();
    const typeLower = typeValue.toLowerCase();
    const isp = record?.provider || record?.organisation || null;
    const isProxy = proxyValue === "yes" || typeLower.includes("proxy");
    const isVpn =
      proxyValue === "yes" ||
      typeLower.includes("vpn") ||
      typeLower.includes("tor");
    const isHosting =
      typeLower.includes("hosting") ||
      typeLower.includes("datacenter") ||
      typeLower.includes("data center");
    const isMobileNetwork =
      looksMobile(typeValue) || looksMobile(isp) || looksMobile(userAgent);

    const intel = {
      isVpn,
      isProxy,
      isHosting,
      isMobileNetwork,
      isp,
      asn: record?.asn ?? null,
      networkType: typeValue || null,
      status: "SUCCESS" as const,
    };

    return {
      ...intel,
      connectionLabel: connectionLabel(intel),
    };
  } catch (error) {
    const timedOut =
      (error instanceof Error && error.name === "AbortError") ||
      (typeof error === "object" &&
        error !== null &&
        "name" in error &&
        error.name === "AbortError");
    console.warn(
      `IP intel lookup ${timedOut ? "timed out" : "errored"} for ${ipAddress}; failing open.`
    );
    const mobile = looksMobile(userAgent);
    return {
      isVpn: false,
      isProxy: false,
      isHosting: false,
      isMobileNetwork: mobile,
      isp: null,
      asn: null,
      networkType: null,
      connectionLabel: mobile ? "Mobile data (from device)" : "Unknown network type",
      status: timedOut ? "TIMEOUT" : "ERROR",
    };
  } finally {
    clearTimeout(timeout);
  }
}
