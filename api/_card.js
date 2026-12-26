import fs from "node:fs";
import path from "node:path";
import { ImageResponse } from "@vercel/og";

let cachedFonts = null;
function loadFonts() {
  if (cachedFonts) return cachedFonts;
  const root = process.cwd();
  const bebas = fs.readFileSync(path.join(root, "fonts", "bebasneuecyrillic.ttf"));
  const manrope = fs.readFileSync(path.join(root, "fonts", "Manrope.ttf"));
  cachedFonts = [
    { name: "Bebas", data: bebas, style: "normal", weight: 700 },
    { name: "Manrope", data: manrope, style: "normal", weight: 400 },
    { name: "Manrope", data: manrope, style: "normal", weight: 600 },
  ];
  return cachedFonts;
}

// Helper to create Satori-compatible React-like element nodes without JSX compilation
function h(type, style, ...children) {
  const flat = children.flat().filter((c) => c !== null && c !== undefined && c !== false);
  return {
    type,
    props: {
      style,
      children: flat.length === 1 ? flat[0] : flat,
    },
  };
}

export async function renderStatsPng(stats) {
  const fonts = loadFonts();
  const conv =
    stats.totalUv > 0
      ? ((stats.cta.totalTg / stats.totalUv) * 100).toFixed(1)
      : "0.0";

  // Limit chart to max 14 bars for crisp visual rhythm
  const chartBars = stats.daily.length > 14 ? stats.daily.slice(-14) : stats.daily;
  const maxBar = Math.max(1, ...chartBars.map((d) => d.uv || d.pv));
  const maxCase = Math.max(1, ...(stats.topCases.map((c) => c.count)));

  const tree = h(
    "div",
    {
      width: "1200px",
      height: "675px",
      display: "flex",
      flexDirection: "column",
      justifyContent: "space-between",
      backgroundColor: "#FAF9F6",
      color: "#141414",
      padding: "44px 52px 38px 52px",
      fontFamily: "Manrope",
    },
    // HEADER
    h(
      "div",
      {
        display: "flex",
        justifyContent: "space-between",
        alignItems: "flex-end",
        borderBottom: "1px solid #E2DDD2",
        paddingBottom: "20px",
      },
      h(
        "div",
        { display: "flex", flexDirection: "column" },
        h(
          "div",
          {
            fontSize: "13px",
            letterSpacing: "4px",
            color: "#6B6760",
            textTransform: "uppercase",
          },
          "PANTHEONPROD.PRO · АНАЛИТИКА"
        ),
        h(
          "div",
          {
            fontFamily: "Bebas",
            fontSize: "62px",
            lineHeight: "0.95",
            letterSpacing: "4px",
            marginTop: "6px",
            color: "#141414",
          },
          `СВОДКА ЗА ${stats.periodLabel.toUpperCase()}`
        )
      ),
      h(
        "div",
        {
          display: "flex",
          flexDirection: "column",
          alignItems: "flex-end",
        },
        h(
          "div",
          {
            backgroundColor: "#141414",
            color: "#FAF9F6",
            borderRadius: "999px",
            padding: "8px 20px",
            fontSize: "13px",
            letterSpacing: "2px",
          },
          `ОБНОВЛЕНО · ${stats.updatedAt}`
        ),
        h(
          "div",
          {
            fontSize: "13px",
            color: "#6B6760",
            marginTop: "8px",
          },
          `Мобильный трафик: ${stats.mobilePct}% · Десктоп: ${
            stats.totalPv > 0 ? 100 - stats.mobilePct : 0
          }%`
        )
      )
    ),

    // KPI ROW (4 CARDS)
    h(
      "div",
      {
        display: "flex",
        gap: "18px",
        marginTop: "22px",
      },
      // Card 1: Unique Visitors
      h(
        "div",
        {
          flex: 1,
          display: "flex",
          flexDirection: "column",
          backgroundColor: "#141414",
          color: "#FAF9F6",
          borderRadius: "24px",
          padding: "22px 24px",
        },
        h("div", { fontSize: "12px", letterSpacing: "2px", color: "#B8B3A8" }, "УНИКАЛЬНЫЕ"),
        h(
          "div",
          { fontFamily: "Bebas", fontSize: "54px", lineHeight: "1.02", marginTop: "6px" },
          String(stats.totalUv)
        ),
        h("div", { fontSize: "13px", color: "#B8B3A8", marginTop: "4px" }, "живых людей на сайте")
      ),
      // Card 2: Pageviews
      h(
        "div",
        {
          flex: 1,
          display: "flex",
          flexDirection: "column",
          backgroundColor: "#F2ECE0",
          border: "1px solid #E5DFD3",
          borderRadius: "24px",
          padding: "22px 24px",
        },
        h("div", { fontSize: "12px", letterSpacing: "2px", color: "#6B6760" }, "ПРОСМОТРЫ"),
        h(
          "div",
          { fontFamily: "Bebas", fontSize: "54px", lineHeight: "1.02", marginTop: "6px" },
          String(stats.totalPv)
        ),
        h(
          "div",
          { fontSize: "13px", color: "#5C5852", marginTop: "4px" },
          `открытий окна связи: ${stats.cta.modal}`
        )
      ),
      // Card 3: Telegram Clicks (Pavel vs Sasha)
      h(
        "div",
        {
          flex: 1,
          display: "flex",
          flexDirection: "column",
          backgroundColor: "#FFFFFF",
          border: "1px solid #E5DFD3",
          borderRadius: "24px",
          padding: "22px 24px",
        },
        h("div", { fontSize: "12px", letterSpacing: "2px", color: "#6B6760" }, "КЛИКИ В TELEGRAM"),
        h(
          "div",
          { fontFamily: "Bebas", fontSize: "54px", lineHeight: "1.02", marginTop: "6px" },
          String(stats.cta.totalTg)
        ),
        h(
          "div",
          { fontSize: "13px", color: "#5C5852", marginTop: "4px" },
          `Павел: ${stats.cta.pavel} · Саша: ${stats.cta.sasha}`
        )
      ),
      // Card 4: Conversion
      h(
        "div",
        {
          flex: 1,
          display: "flex",
          flexDirection: "column",
          backgroundColor: "#FFFFFF",
          border: "1px solid #E5DFD3",
          borderRadius: "24px",
          padding: "22px 24px",
        },
        h("div", { fontSize: "12px", letterSpacing: "2px", color: "#6B6760" }, "КОНВЕРСИЯ В КЛИК"),
        h(
          "div",
          { fontFamily: "Bebas", fontSize: "54px", lineHeight: "1.02", marginTop: "6px" },
          `${conv}%`
        ),
        h(
          "div",
          { fontSize: "13px", color: "#5C5852", marginTop: "4px" },
          `переходов на сайты: ${stats.cta.sites}`
        )
      )
    ),

    // BOTTOM TWO COLUMNS: CHART + TOP CASES
    h(
      "div",
      {
        display: "flex",
        gap: "20px",
        marginTop: "20px",
        flex: 1,
      },
      // Left: Daily Bar Chart
      h(
        "div",
        {
          flex: 1.15,
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          backgroundColor: "#FFFFFF",
          border: "1px solid #E5DFD3",
          borderRadius: "24px",
          padding: "22px 26px",
        },
        h(
          "div",
          { display: "flex", justifyContent: "space-between", alignItems: "center" },
          h(
            "div",
            { fontSize: "12px", letterSpacing: "2px", color: "#6B6760" },
            "ДИНАМИКА УНИКАЛЬНЫХ ПО ДНЯМ"
          ),
          h(
            "div",
            { fontSize: "12px", color: "#6B6760" },
            stats.topRefs.length
              ? `Топ источник: ${stats.topRefs[0].name} (${stats.topRefs[0].count})`
              : "Источники собираются"
          )
        ),
        h(
          "div",
          {
            display: "flex",
            alignItems: "flex-end",
            justifyContent: "space-between",
            height: "152px",
            gap: "10px",
            paddingTop: "16px",
          },
          ...chartBars.map((bar) => {
            const val = bar.uv || 0;
            const barH = Math.max(8, Math.round((val / maxBar) * 116));
            return h(
              "div",
              {
                flex: 1,
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                justifyContent: "flex-end",
                height: "100%",
              },
              h(
                "div",
                { fontSize: "11px", color: "#5C5852", marginBottom: "4px" },
                val > 0 ? String(val) : ""
              ),
              h("div", {
                width: "100%",
                maxWidth: "42px",
                height: `${barH}px`,
                backgroundColor: val > 0 ? "#141414" : "#E7E2D8",
                borderRadius: "8px 8px 3px 3px",
              }),
              h("div", { fontSize: "10px", color: "#706D67", marginTop: "6px" }, bar.date)
            );
          })
        )
      ),

      // Right: Top Cases
      h(
        "div",
        {
          flex: 0.95,
          display: "flex",
          flexDirection: "column",
          backgroundColor: "#FFFFFF",
          border: "1px solid #E5DFD3",
          borderRadius: "24px",
          padding: "22px 26px",
        },
        h(
          "div",
          { fontSize: "12px", letterSpacing: "2px", color: "#6B6760", marginBottom: "14px" },
          "ТОП КЕЙСОВ ПО ОТКРЫТИЯМ"
        ),
        ...(stats.topCases.length > 0
          ? stats.topCases.slice(0, 4).map((c) => {
              const pct = Math.max(10, Math.round((c.count / maxCase) * 100));
              return h(
                "div",
                {
                  display: "flex",
                  flexDirection: "column",
                  marginBottom: "12px",
                },
                h(
                  "div",
                  {
                    display: "flex",
                    justifyContent: "space-between",
                    fontSize: "14px",
                    color: "#141414",
                    marginBottom: "5px",
                  },
                  h("div", {}, c.name),
                  h("div", { fontWeight: 600 }, String(c.count))
                ),
                h(
                  "div",
                  {
                    width: "100%",
                    height: "7px",
                    backgroundColor: "#EFEBE2",
                    borderRadius: "99px",
                    display: "flex",
                  },
                  h("div", {
                    width: `${pct}%`,
                    height: "7px",
                    backgroundColor: "#141414",
                    borderRadius: "99px",
                  })
                )
              );
            })
          : [
              h(
                "div",
                {
                  flex: 1,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  color: "#706D67",
                  fontSize: "15px",
                },
                stats.configured
                  ? "Пока нет открытий кейсов за этот период"
                  : "Подключите Upstash Redis в Vercel → Storage"
              ),
            ])
      )
    )
  );

  const imgRes = new ImageResponse(tree, {
    width: 1200,
    height: 675,
    fonts,
  });
  const ab = await imgRes.arrayBuffer();
  return Buffer.from(ab);
}
