import crypto from "node:crypto";
import { redisPipeline, getMskDateKey, getRedisConfig } from "./_redis.js";

const ALLOWED_EVENTS = new Set(["pv", "case", "cta"]);
const ALLOWED_CTA = new Set(["pavel", "sasha", "modal", "sites", "services_tg"]);
const ALLOWED_REFS = new Set(["telegram", "youtube", "instagram", "google", "yandex", "direct", "other"]);

function cleanSlug(val) {
  return String(val || "")
    .toLowerCase()
    .replace(/[^a-z0-9_-]/g, "")
    .slice(0, 40);
}

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "POST") {
    return res.status(405).end();
  }

  // Basic same-site origin protection against external spam
  const origin = String(req.headers.origin || req.headers.referer || "");
  if (
    origin &&
    !origin.includes("pantheonprod.pro") &&
    !origin.includes("vercel.app") &&
    !origin.includes("127.0.0.1") &&
    !origin.includes("localhost")
  ) {
    return res.status(403).end();
  }

  // Ignore obvious bots
  const ua = String(req.headers["user-agent"] || "");
  if (!ua || /bot|crawl|spider|headless|lighthouse|preview/i.test(ua)) {
    return res.status(204).end();
  }

  const { configured } = getRedisConfig();
  if (!configured) {
    return res.status(204).end();
  }

  let body = req.body;
  if (typeof body === "string") {
    try {
      body = JSON.parse(body);
    } catch {
      return res.status(400).end();
    }
  }
  if (!body || typeof body !== "object") {
    return res.status(400).end();
  }

  const event = String(body.e || "");
  if (!ALLOWED_EVENTS.has(event)) {
    return res.status(400).end();
  }

  const day = getMskDateKey(0);
  const ttl = 60 * 60 * 24 * 95; // keep 95 days of daily analytics
  const cmds = [];

  if (event === "pv") {
    const ip = String(req.headers["x-forwarded-for"] || "0").split(",")[0].trim();
    const salt = process.env.ANALYTICS_SALT || "pantheon-v1";
    const anonVisitor = crypto
      .createHash("sha256")
      .update(`${ip}|${ua}|${day}|${salt}`)
      .digest("hex")
      .slice(0, 16);

    const ref = ALLOWED_REFS.has(body.r) ? body.r : "direct";
    const dev = body.m ? "mobile" : "desktop";

    cmds.push(["INCR", `pt:pv:${day}`]);
    cmds.push(["EXPIRE", `pt:pv:${day}`, ttl]);
    cmds.push(["PFADD", `pt:uv:${day}`, anonVisitor]);
    cmds.push(["EXPIRE", `pt:uv:${day}`, ttl]);
    cmds.push(["HINCRBY", `pt:ref:${day}`, ref, 1]);
    cmds.push(["EXPIRE", `pt:ref:${day}`, ttl]);
    cmds.push(["HINCRBY", `pt:dev:${day}`, dev, 1]);
    cmds.push(["EXPIRE", `pt:dev:${day}`, ttl]);
  } else if (event === "case") {
    const slug = cleanSlug(body.v);
    if (slug) {
      cmds.push(["ZINCRBY", `pt:cases:${day}`, 1, slug]);
      cmds.push(["EXPIRE", `pt:cases:${day}`, ttl]);
    }
  } else if (event === "cta") {
    const target = String(body.v || "");
    if (ALLOWED_CTA.has(target)) {
      cmds.push(["HINCRBY", `pt:cta:${day}`, target, 1]);
      cmds.push(["EXPIRE", `pt:cta:${day}`, ttl]);
    }
  }

  if (cmds.length > 0) {
    try {
      await redisPipeline(cmds);
    } catch {
      // Never block user experience on analytics failure
    }
  }

  return res.status(204).end();
}
