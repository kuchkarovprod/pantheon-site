import crypto from "node:crypto";
import { loadStats } from "./_stats.js";
import { renderStatsPng } from "./_card.js";

function tgApiUrl(token, method) {
  return `https://api.telegram.org/bot${token}/${method}`;
}

function expectedWebhookSecret(token) {
  return crypto
    .createHash("sha256")
    .update(`pantheon-tg-hook:${token}`)
    .digest("hex")
    .slice(0, 32);
}

function buildKeyboard(activeDays) {
  const mark = (d, lbl) => (activeDays === d ? `• ${lbl} •` : lbl);
  return {
    inline_keyboard: [
      [
        { text: mark(1, "Сегодня"), callback_data: "stats:1" },
        { text: mark(7, "7 дней"), callback_data: "stats:7" },
        { text: mark(30, "30 дней"), callback_data: "stats:30" },
      ],
      [{ text: "Обновить статистику", callback_data: `stats:${activeDays}` }],
    ],
  };
}

function buildCaption(stats) {
  if (!stats.configured) {
    return (
      `<b>PANTHEON · Аналитика</b>\n\n` +
      `База Upstash Redis пока не подключена.\n` +
      `Подключи её в <b>Vercel → Storage → Create → Upstash Redis</b>, и статистика польётся автоматически.`
    );
  }
  const conv =
    stats.totalUv > 0
      ? ((stats.cta.totalTg / stats.totalUv) * 100).toFixed(1)
      : "0.0";
  const topCasesText =
    stats.topCases.length > 0
      ? stats.topCases
          .slice(0, 3)
          .map((c, i) => `${i + 1}. ${c.name} — <b>${c.count}</b>`)
          .join("\n")
      : "пока нет открытий";
  const topRefsText =
    stats.topRefs.length > 0
      ? stats.topRefs.map((r) => `${r.name}: ${r.count}`).join(" · ")
      : "пока нет данных";

  return (
    `<b>PANTHEON · Статистика (${stats.periodLabel})</b>\n` +
    `🌐 <code>pantheonprod.pro</code> · ${stats.updatedAt}\n\n` +
    `👤 Уникальные: <b>${stats.totalUv}</b>\n` +
    `👁 Просмотры: <b>${stats.totalPv}</b>\n` +
    `💬 Клики в Telegram: <b>${stats.cta.totalTg}</b> (конверсия <b>${conv}%</b>)\n` +
    `   ├ Павел: <b>${stats.cta.pavel}</b>\n` +
    `   ├ Александр: <b>${stats.cta.sasha}</b>\n` +
    `   └ Услуги напрямую: <b>${stats.cta.services_tg}</b>\n` +
    `🪟 Открытий «Кому написать?»: <b>${stats.cta.modal}</b>\n` +
    `🔗 Переходов на сайты кейсов: <b>${stats.cta.sites}</b>\n\n` +
    `🔥 <b>Топ кейсов:</b>\n${topCasesText}\n\n` +
    `📡 <b>Источники:</b> ${topRefsText}\n` +
    `📱 <b>Мобилка:</b> ${stats.mobilePct}%`
  );
}

async function sendText(token, chatId, text, replyMarkup) {
  await fetch(tgApiUrl(token, "sendMessage"), {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      chat_id: chatId,
      text,
      parse_mode: "HTML",
      ...(replyMarkup ? { reply_markup: replyMarkup } : {}),
    }),
  });
}

async function sendStatsPhoto(token, chatId, days) {
  const stats = await loadStats(days);
  const caption = buildCaption(stats);
  const keyboard = buildKeyboard(stats.days);

  try {
    const pngBuffer = await renderStatsPng(stats);
    const form = new FormData();
    form.append("chat_id", String(chatId));
    form.append("caption", caption);
    form.append("parse_mode", "HTML");
    form.append("reply_markup", JSON.stringify(keyboard));
    form.append(
      "photo",
      new Blob([pngBuffer], { type: "image/png" }),
      `pantheon-stats-${stats.days}d.png`
    );
    const r = await fetch(tgApiUrl(token, "sendPhoto"), {
      method: "POST",
      body: form,
    });
    if (!r.ok) {
      await sendText(token, chatId, caption, keyboard);
    }
  } catch {
    await sendText(token, chatId, caption, keyboard);
  }
}

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  const token = process.env.TG_BOT_TOKEN;
  if (!token) {
    return res.status(500).json({ ok: false, error: "TG_BOT_TOKEN not set" });
  }

  // Healthcheck / webhook helper
  if (req.method === "GET") {
    return res.status(200).json({ ok: true, service: "pantheon-analytics-bot" });
  }
  if (req.method !== "POST") {
    return res.status(405).end();
  }

  // Verify Telegram secret token if configured on webhook
  const gotSecret = String(req.headers["x-telegram-bot-api-secret-token"] || "");
  if (gotSecret && gotSecret !== expectedWebhookSecret(token)) {
    return res.status(401).end();
  }

  const update = typeof req.body === "string" ? JSON.parse(req.body) : req.body;
  if (!update) return res.status(200).json({ ok: true });

  const msg = update.message;
  const cb = update.callback_query;
  const chatId = msg?.chat?.id || cb?.message?.chat?.id;
  const userId = msg?.from?.id || cb?.from?.id;

  if (!chatId || !userId) {
    return res.status(200).json({ ok: true });
  }

  // Optional strict whitelist for Pavel & Sasha (env: TG_ALLOWED_IDS="11111,22222")
  const allowedRaw = String(process.env.TG_ALLOWED_IDS || "").trim();
  if (allowedRaw) {
    const allowed = new Set(
      allowedRaw
        .split(",")
        .map((x) => x.trim())
        .filter(Boolean)
    );
    if (!allowed.has(String(userId))) {
      await sendText(
        token,
        chatId,
        `🔒 Доступ закрыт.\nВаш Telegram ID: <code>${userId}</code>`
      );
      return res.status(200).json({ ok: true });
    }
  }

  if (cb) {
    await fetch(tgApiUrl(token, "answerCallbackQuery"), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ callback_query_id: cb.id, text: "Собираю отчёт..." }),
    });
    const data = String(cb.data || "stats:7");
    const days = Number(data.split(":")[1]) || 7;
    await sendStatsPhoto(token, chatId, days);
    return res.status(200).json({ ok: true });
  }

  const text = String(msg?.text || "").trim().toLowerCase();
  if (text.startsWith("/id")) {
    await sendText(token, chatId, `Ваш Telegram ID: <code>${userId}</code>`);
  } else if (text.startsWith("/today")) {
    await sendStatsPhoto(token, chatId, 1);
  } else if (text.startsWith("/month")) {
    await sendStatsPhoto(token, chatId, 30);
  } else {
    // /start, /stats, /week or any message -> 7-day visual PNG card + text
    await sendStatsPhoto(token, chatId, 7);
  }

  return res.status(200).json({ ok: true });
}
