import { lookupIpIntel, type VpnCheckStatus } from "@/lib/ip-intel";

export type VpnCheckResult = {
  isVpn: boolean;
  status: VpnCheckStatus;
};

export async function checkVpnOrProxy(ipAddress: string | null): Promise<VpnCheckResult> {
  const intel = await lookupIpIntel(ipAddress);
  return { isVpn: intel.isVpn || intel.isProxy, status: intel.status };
}
