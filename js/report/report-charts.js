/** Reusable chart builders. */
import { categorySummary } from "../assessment-analysis.js";
import { C, esc, fmt, titleWithN, empty, figure, svgLegend } from "./report-utils.js";

export function donutChart(
  records,
  key,
  title,
  colourMap = {},
  size = "normal"
) {
  const summary = categorySummary(records, key);

  if (!summary.n) {
    return empty(title);
  }

  const fallback = [
    C.blue,
    C.green,
    C.yellow,
    C.orange,
    C.red,
    "#7c69a8",
    "#5d91b8"
  ];

  const items = summary.categories.map((item, index) => ({
    ...item,
    color:
      colourMap[item.label] ||
      fallback[index % fallback.length]
  }));

  /* -------------------------------------------------------
     CHART DIMENSIONS
  ------------------------------------------------------- */

  const W = 1000;
  const isLarge = size === "large";

  const chartH = isLarge ? 760 : 560;

  const cx = 500;
  const cy = chartH / 2;

  const outer = isLarge ? 280 : 205;
  const inner = isLarge ? 145 : 115;

  /* -------------------------------------------------------
     CREATE DONUT SEGMENTS
  ------------------------------------------------------- */

  let angle = -Math.PI / 2;

  const slices = items.map(item => {
    const end =
      angle + item.count / summary.n * Math.PI * 2;

    const large =
      end - angle > Math.PI ? 1 : 0;

    const p1 = [
      cx + outer * Math.cos(angle),
      cy + outer * Math.sin(angle)
    ];

    const p2 = [
      cx + outer * Math.cos(end),
      cy + outer * Math.sin(end)
    ];

    const p3 = [
      cx + inner * Math.cos(end),
      cy + inner * Math.sin(end)
    ];

    const p4 = [
      cx + inner * Math.cos(angle),
      cy + inner * Math.sin(angle)
    ];

    const d = `
      M ${p1[0]} ${p1[1]}
      A ${outer} ${outer} 0 ${large} 1 ${p2[0]} ${p2[1]}
      L ${p3[0]} ${p3[1]}
      A ${inner} ${inner} 0 ${large} 0 ${p4[0]} ${p4[1]}
      Z
    `;

    const mid = (angle + end) / 2;

    const result = {
      ...item,
      d,
      mid,
      side: Math.cos(mid) >= 0 ? "right" : "left"
    };

    angle = end;

    return result;
  });

  /* -------------------------------------------------------
     DRAW DONUT SEGMENTS
  ------------------------------------------------------- */

  const paths = slices.map(item => `
    <path
      d="${item.d}"
      fill="${item.color}"
      stroke="#ffffff"
      stroke-width="4"
    />
  `).join("");

  /* -------------------------------------------------------
     DATA LABELS
     Percentage and count only.
     Category names remain in the legend.
  ------------------------------------------------------- */

  const labelRadius = outer + 35;

  const labels = slices.map(item => {
    const right = item.side === "right";

    const percentage =
      item.count / summary.n * 100;

    const tx =
      cx + labelRadius * Math.cos(item.mid);

    const labelY =
      cy + labelRadius * Math.sin(item.mid);

    const anchor = right ? "start" : "end";

    return `
      <text
        x="${tx}"
        y="${labelY - 8}"
        text-anchor="${anchor}"
        class="donut-percent"
        fill="#263746"
      >${fmt(percentage)}%</text>

      <text
        x="${tx}"
        y="${labelY + 22}"
        text-anchor="${anchor}"
        class="donut-count"
        fill="#263746"
      >${item.count.toLocaleString("en-SG")}</text>
    `;
  }).join("");

  /* -------------------------------------------------------
     SVG LEGEND
  ------------------------------------------------------- */

  const donutLegend = svgLegend(items, {
    width: W,
    x: 100,
    y: chartH + 20,
    fontSize: 17,
    itemHeight: 34,
    markerSize: 15,
    gap: 35
  });

  const height =
    chartH + 35 + donutLegend.height;

  /* -------------------------------------------------------
     COMPLETE SVG
  ------------------------------------------------------- */

  const svg = `
    <svg
      xmlns="http://www.w3.org/2000/svg"
      class="chart-svg donut-svg"
      viewBox="0 0 ${W} ${height}"
      width="${W}"
      height="${height}"
      role="img"
      aria-label="${esc(title)}"
    >
      <rect
        x="0"
        y="0"
        width="${W}"
        height="${height}"
        fill="#ffffff"
      />

      ${paths}

      <text
        x="${cx}"
        y="${cy - 2}"
        text-anchor="middle"
        class="donut-total ${isLarge ? "donut-total-large" : "donut-total-single"}"
      >${summary.n.toLocaleString("en-SG")}</text>

      <text
        x="${cx}"
        y="${cy + 32}"
        text-anchor="middle"
        class="donut-subtitle ${isLarge ? "donut-subtitle-large" : "donut-subtitle-single"}"
      >TOTAL</text>

      ${labels}

      ${donutLegend.markup}
    </svg>
  `;

  /* -------------------------------------------------------
     RETURN FIGURE
  ------------------------------------------------------- */

  return figure(
    titleWithN(title, summary.n),
    svg,
    "Percentages use valid responses for this measure."
  );
}

export function simpleBarChart(title, items, note = "") {
  const valid = items.filter(item =>
    item.count != null && item.count >= 0
  );

  const n = valid.reduce(
    (sum, item) => sum + item.count,
    0
  );

  if (!n) {
    return empty(title);
  }

  const width = 940;
  const left = 250;
  const plot = 470;
  const row = 55;

  const chartHeight = 30 + valid.length * row;
  const legendTop = chartHeight + 12;
  const legendRowHeight = 28;
  const legendBottom = 18;

  // Wrap legend items automatically if they exceed chart width.
  let legendX = 35;
  let legendY = legendTop;

  const legendElements = valid.map(item => {
    const itemWidth = Math.max(
      115,
      item.label.length * 7 + 38
    );

    if (legendX + itemWidth > width - 20) {
      legendX = 35;
      legendY += legendRowHeight;
    }

    const currentX = legendX;
    const currentY = legendY;

    legendX += itemWidth;

    return `
      <rect
        x="${currentX}"
        y="${currentY}"
        width="13"
        height="13"
        rx="3"
        fill="${item.color}"
      />

      <text
        x="${currentX + 21}"
        y="${currentY + 12}"
        fill="#34495e"
        font-family="Arial, sans-serif"
        font-size="13"
      >${esc(item.label)}</text>
    `;
  }).join("");

  const legendHeight =
    legendY - legendTop + legendRowHeight;

  const height =
    legendTop + legendHeight + legendBottom;

  const bars = valid.map((item, index) => {
    const y = 12 + index * row;

    const percentage = n
      ? item.count / n * 100
      : 0;

    const barWidth = percentage / 100 * plot;

    return `
      <text
        x="${left - 12}"
        y="${y + 22}"
        text-anchor="end"
        fill="#34495e"
        font-family="Arial, sans-serif"
        font-size="15"
      >${esc(item.label)}</text>

      <!-- Explicit light-grey background for Word compatibility -->
      <rect
        x="${left}"
        y="${y}"
        width="${plot}"
        height="30"
        rx="5"
        fill="#edf2f6"
        stroke="#dce4eb"
        stroke-width="0.5"
      />

      <!-- Coloured percentage bar -->
      <rect
        x="${left}"
        y="${y}"
        width="${barWidth}"
        height="30"
        rx="5"
        fill="${item.color}"
      />

      <text
        x="${left + plot + 12}"
        y="${y + 13}"
        fill="#173b59"
        font-family="Arial, sans-serif"
        font-size="16"
        font-weight="bold"
      >${fmt(percentage)}%</text>

      <text
        x="${left + plot + 12}"
        y="${y + 29}"
        fill="#64788b"
        font-family="Arial, sans-serif"
        font-size="13"
      >${item.count.toLocaleString("en-SG")} participants</text>
    `;
  }).join("");

  const chartSVG = `
    <svg
      xmlns="http://www.w3.org/2000/svg"
      class="chart-svg"
      viewBox="0 0 ${width} ${height}"
      width="${width}"
      height="${height}"
      role="img"
      aria-label="${esc(title)}"
    >
      <rect
        x="0"
        y="0"
        width="${width}"
        height="${height}"
        fill="#ffffff"
      />

      ${bars}

      <!-- Legend is embedded directly inside the SVG -->
      ${legendElements}
    </svg>
  `;

  return figure(
    titleWithN(title, n),
    chartSVG,
    note
  );
}
