/**
 * Director (vault) IP allow-list. Safe to use in middleware (no Node-only imports).
 *
 * Set ADMIN_ALLOWED_IPS in Railway, comma-separated. Each entry can be:
 *   - an exact address:        49.36.12.34   or   2401:4900:1c2a::1
 *   - an IPv4 range (CIDR):    49.36.0.0/16
 *   - an IPv6 prefix with *:   2401:4900:1c2a:*
 * If ADMIN_ALLOWED_IPS is empty or not set, the IP check is OFF (everyone can reach the login page).
 */

/** Client IP. On Railway, X-Real-IP is set by Railway's edge and cannot be faked by the visitor. */
export function getRequestIp(h: { get(name: string): string | null }): string {
  const real = h.get("x-real-ip");
  if (real) return real.trim();
  const fwd = h.get("x-forwarded-for");
  if (fwd) return fwd.split(",")[0].trim();
  return "unknown";
}

function ipv4ToInt(ip: string): number | null {
  const parts = ip.split(".");
  if (parts.length !== 4) return null;
  let n = 0;
  for (const p of parts) {
    if (!/^\d{1,3}$/.test(p)) return null;
    const v = Number(p);
    if (v > 255) return null;
    n = n * 256 + v;
  }
  return n;
}

function normalise(ip: string): string {
  let x = ip.trim().toLowerCase();
  if (x.startsWith("::ffff:")) x = x.slice(7); // IPv4 shown in IPv6 form
  return x;
}

function matches(ip: string, rule: string): boolean {
  const r = rule.trim().toLowerCase();
  if (!r) return false;
  if (r.endsWith("*")) return ip.startsWith(r.slice(0, -1));
  if (r.includes("/")) {
    const [base, bitsStr] = r.split("/");
    const bits = Number(bitsStr);
    const a = ipv4ToInt(ip);
    const b = ipv4ToInt(base);
    if (a === null || b === null || !(bits >= 0 && bits <= 32)) return false;
    if (bits === 0) return true;
    const mask = bits === 32 ? 0xffffffff : (0xffffffff << (32 - bits)) >>> 0;
    return ((a & mask) >>> 0) === ((b & mask) >>> 0);
  }
  return ip === normalise(r);
}

export function isAdminIpAllowed(rawIp: string): boolean {
  const list = (process.env.ADMIN_ALLOWED_IPS || "").split(",").map((x) => x.trim()).filter(Boolean);
  if (list.length === 0) return true;
  const ip = normalise(rawIp);
  return list.some((rule) => matches(ip, rule));
}
