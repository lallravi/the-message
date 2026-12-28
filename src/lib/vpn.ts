import { isPrivateOrLocalIp } from "@/lib/request-context";

export type VpnCheckResult = {
  isVpn: boolean;
  status: "SUCCESS" | "TIMEOUT" | "ERROR" | "SKIPPED" | "MOCK";
};

const VPN_TIMEOUT_MS = 2500;

export async function checkVpnOrProxy(ipAddress: string | null): Promise<VpnCheckResult> {
  const mock = process.env.VPN_CHECK_MOCK?.trim().toLowerCase();
  if (mock === "block") {
    return { isVpn: true, status: "MOCK" };
  }
  if (mock === "allow") {
    return { isVpn: false, status: "MOCK" };
  }

  if (isPrivateOrLocalIp(ipAddress)) {
    return { isVpn: false, status: "SKIPPED" };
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
      console.warn(`VPN check failed with HTTP ${response.status} for ${ipAddress}`);
      return { isVpn: false, status: "ERROR" };
    }

    const payload = (await response.json()) as Record<string, unknown>;
    const record = payload[ipAddress!] as { proxy?: string; type?: string } | undefined;
    const proxyValue = String(record?.proxy ?? "").toLowerCase();
    const typeValue = String(record?.type ?? "").toLowerCase();
    const isVpn =
      proxyValue === "yes" ||
      typeValue.includes("vpn") ||
      typeValue.includes("proxy") ||
      typeValue.includes("tor");

    return { isVpn, status: "SUCCESS" };
  } catch (error) {
    const timedOut =
      (error instanceof Error && error.name === "AbortError") ||
      (typeof error === "object" &&
        error !== null &&
        "name" in error &&
        error.name === "AbortError");
    console.warn(
      `VPN check ${timedOut ? "timed out" : "errored"} for ${ipAddress}; failing open.`
    );
    return { isVpn: false, status: timedOut ? "TIMEOUT" : "ERROR" };
  } finally {
    clearTimeout(timeout);
  }
}
