import { redisPipeline, getMskDateKey, formatShortDate, getRedisConfig } from "./_redis.js";

export const CASE_NAMES = {
  "pavel-sales": "Павел Гуполов (YouTube)",
  "artem-nesterenko": "Артём Нестеренко",
  "viktor-golang": "Виктор (Golang)",
  "andrey-javamentor": "Андрей (Java)",
  "aleksey-kirilin": "Алексей Кирилин",
  "michelle-broker": "Мишель (Недвижимость)",
  "hermes-garden": "Сайт · Hermes Garden",
  "radar-leads": "Сайт · RADAR",
  "astro-alfiya": "Сайт · Альфия",
};

export const REF_NAMES = {
  telegram: "Telegram",
  youtube: "YouTube",
  instagram: "Instagram",
  google: "Google",
  yandex: "Яндекс",
  direct: "Прямой заход",
  other: "Другое",
};

function pairsToMap(arr) {
  const out = {};
  if (!Array.isArray(arr)) return out;
  for (let i = 0; i < arr.length; i += 2) {
    out[arr[i]] = Number(arr[i + 1] || 0);
  }
  return out;
}

export async function loadStats(days = 7) {
  const { configured } = getRedisConfig();
  const safeDays = Math.min(30, Math.max(1, Number(days) || 7));
  const keys = [];
  for (let i = safeDays - 1; i >= 0; i--) {
    keys.push(getMskDateKey(i));
  }

  if (!configured) {
    return {
      configured: false,
      days: safeDays,
      periodLabel: safeDays === 1 ? "Сегодня" : `${safeDays} дней`,
      updatedAt: new Date(Date.now() + 3 * 3600 * 1000).toISOString().slice(11, 16) + " МСК",
      totalPv: 0,
      totalUv: 0,
      daily: keys.map((k) => ({ date: formatShortDate(k), pv: 0, uv: 0 })),
      cta: { pavel: 0, sasha: 0, modal: 0, sites: 0, services_tg: 0, totalTg: 0 },
      topCases: [],
      topRefs: [],
      mobilePct: 0,
    };
  }

  // Build single batched Redis pipeline for all days
  const cmds = [];
  for (const k of keys) {
    cmds.push(["GET", `pt:pv:${k}`]);
    cmds.push(["PFCOUNT", `pt:uv:${k}`]);
    cmds.push(["HGETALL", `pt:cta:${k}`]);
    cmds.push(["HGETALL", `pt:ref:${k}`]);
    cmds.push(["HGETALL", `pt:dev:${k}`]);
    cmds.push(["ZRANGE", `pt:cases:${k}`, "0", "-1", "WITHSCORES"]);
  }
  // Exact unique visitors across the entire period via HyperLogLog union PFCOUNT
  cmds.push(["PFCOUNT", ...keys.map((k) => `pt:uv:${k}`)]);

  const res = await redisPipeline(cmds);

  let totalPv = 0;
  const daily = [];
  const cta = { pavel: 0, sasha: 0, modal: 0, sites: 0, services_tg: 0 };
  const refs = {};
  const cases = {};
  let mob = 0;
  let desk = 0;

  for (let i = 0; i < keys.length; i++) {
    const base = i * 6;
    const pv = Number(res[base]?.result || 0);
    const uv = Number(res[base + 1]?.result || 0);
    const ctaMap = pairsToMap(res[base + 2]?.result);
    const refMap = pairsToMap(res[base + 3]?.result);
    const devMap = pairsToMap(res[base + 4]?.result);
    const caseMap = pairsToMap(res[base + 5]?.result);

    totalPv += pv;
    daily.push({ date: formatShortDate(keys[i]), pv, uv });

    for (const k of Object.keys(cta)) cta[k] += ctaMap[k] || 0;
    for (const [rk, rv] of Object.entries(refMap)) refs[rk] = (refs[rk] || 0) + rv;
    for (const [ck, cv] of Object.entries(caseMap)) cases[ck] = (cases[ck] || 0) + cv;
    mob += devMap.mobile || 0;
    desk += devMap.desktop || 0;
  }

  const totalUv = Number(res[keys.length * 6]?.result || 0);
  const totalTg = cta.pavel + cta.sasha + cta.services_tg;
  const totalDev = mob + desk;
  const mobilePct = totalDev > 0 ? Math.round((mob / totalDev) * 100) : 0;

  const topCases = Object.entries(cases)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([slug, count]) => ({ slug, name: CASE_NAMES[slug] || slug, count }));

  const topRefs = Object.entries(refs)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 4)
    .map(([key, count]) => ({ key, name: REF_NAMES[key] || key, count }));

  const updatedAt =
    new Date(Date.now() + 3 * 3600 * 1000).toISOString().slice(11, 16) + " МСК";

  return {
    configured: true,
    days: safeDays,
    periodLabel: safeDays === 1 ? "Сегодня" : safeDays === 7 ? "7 дней" : "30 дней",
    updatedAt,
    totalPv,
    totalUv,
    daily,
    cta: { ...cta, totalTg },
    topCases,
    topRefs,
    mobilePct,
  };
}
