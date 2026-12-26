// Lightweight Upstash / Vercel KV REST client (zero external dependencies)
export function getRedisConfig() {
  const url =
    process.env.UPSTASH_REDIS_REST_URL ||
    process.env.KV_REST_API_URL ||
    "";
  const token =
    process.env.UPSTASH_REDIS_REST_TOKEN ||
    process.env.KV_REST_API_TOKEN ||
    "";
  return { url: url.replace(/\/+$/, ""), token, configured: Boolean(url && token) };
}

export async function redisPipeline(commands) {
  const { url, token, configured } = getRedisConfig();
  if (!configured) return null;
  const res = await fetch(`${url}/pipeline`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(commands),
  });
  if (!res.ok) {
    throw new Error(`Redis pipeline failed: ${res.status}`);
  }
  return res.json();
}

export function getMskDateKey(offsetDays = 0) {
  const now = new Date();
  const mskMs = now.getTime() + 3 * 3600 * 1000 - offsetDays * 86400 * 1000;
  const d = new Date(mskMs);
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, "0");
  const day = String(d.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function formatShortDate(dateKey) {
  const [, m, d] = dateKey.split("-");
  return `${d}.${m}`;
}
