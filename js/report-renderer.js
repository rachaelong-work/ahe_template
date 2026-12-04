
/**
 * AHE Corporate Health & Fitness Report Generator
 * Report figures use calculated categories from participant-data.js.
 *
 * Chart formatting:
 * - Donut charts have no connector lines.
 * - Donut labels show percentage and participant count only.
 * - Category names are shown in the legend.
 * - Figure sample sizes appear in figure titles.
 * - No separate sample-size lines appear beneath figures.
 * - Bar charts show percentage and participant count.
 */

import { $, escapeHTML } from "./utils.js";

import {
  analyse,
  categorySummary,
  readinessStages
} from "./assessment-analysis.js";


/* =========================================================
   1. COLOURS AND FORMATTING
========================================================= */

const esc = escapeHTML;

const C = {
  navy: "#073b68",
  blue: "#286c9f",
  green: "#39a96b",
  yellow: "#e6b83f",
  red: "#d83b36",
  orange: "#e87525",
  female: "#d66b9b",
  male: "#286c9f",
  muted: "#66798a"
};

const fmt = (value, decimals = 1) =>
  value == null || !Number.isFinite(Number(value))
    ? "—"
    : Number(value).toLocaleString("en-SG", {
        minimumFractionDigits: decimals,
        maximumFractionDigits: decimals
      });

const pct = (count, total) =>
  total ? `${fmt(count / total * 100)}%` : "—";


/* Add sample size to figure titles. */
function titleWithN(title, n) {
  return `${title} (n=${Number(n).toLocaleString("en-SG")})`;
}


/* =========================================================
   2. HTML HELPERS
========================================================= */

function put(id, html) {
  const el = $(id);
  if (el) el.innerHTML = html;
}

function putText(id, value) {
  const el = $(id);
  if (el) el.textContent = value ?? "";
}

function empty(title) {
  return `
    <figure class="figure">
      <figcaption class="figure-title">${esc(title)}</figcaption>
      <p class="hint">
        No valid responses for this measure in the selected dataset.
      </p>
    </figure>
  `;
}

function figure(title, content, note = "") {
  return `
    <figure class="figure">
      <figcaption class="figure-title">${esc(title)}</figcaption>
      ${content}
      ${note ? `<p class="figure-note">${esc(note)}</p>` : ""}
    </figure>
  `;
}



/* =========================================================
   SVG LEGEND HELPER
   Legends are embedded inside chart SVGs so that
   Word exports the chart and legend as one image.
========================================================= */

function svgLegend(items, options = {}) {
  const {
    width = 940,
    x = 30,
    y = 0,
    fontSize = 15,
    itemHeight = 28,
    markerSize = 13,
    gap = 24
  } = options;

  const validItems = items.filter(item => item.label);

  let currentX = x;
  let currentY = y;

  const elements = [];

  validItems.forEach(item => {
    const label = String(item.label);

    const itemWidth =
      markerSize + 9 + label.length * fontSize * 0.56 + gap;

    if (currentX + itemWidth > width - 20) {
      currentX = x;
      currentY += itemHeight;
    }

    elements.push(`
      <rect
        x="${currentX}"
        y="${currentY}"
        width="${markerSize}"
        height="${markerSize}"
        rx="3"
        fill="${item.color}"
      />

      <text
        x="${currentX + markerSize + 8}"
        y="${currentY + markerSize - 1}"
        fill="#34495e"
        font-family="Arial, sans-serif"
        font-size="${fontSize}"
      >${esc(label)}</text>
    `);

    currentX += itemWidth;
  });

  const rows = validItems.length
    ? Math.floor((currentY - y) / itemHeight) + 1
    : 0;

  return {
    markup: elements.join(""),
    height: rows * itemHeight
  };
}



function table(headers, rows) {
  return `
    <div class="table-wrap">
      <table class="report-table">
        <thead>
          <tr>
            ${headers.map(x => `<th>${esc(x)}</th>`).join("")}
          </tr>
        </thead>
        <tbody>
          ${rows.map(row => `
            <tr>
              ${row.map((x, i) =>
                i === 0 ? `<th>${x}</th>` : `<td>${x}</td>`
              ).join("")}
            </tr>
          `).join("")}
        </tbody>
      </table>
    </div>
  `;
}



/* =========================================================
   3. DONUT CHART
========================================================= */

/**
 * Donut chart with:
 * - No connector lines.
 * - Percentage labels.
 * - Participant count labels.
 * - Category names shown in the legend only.
 * - Valid sample size in chart title.
 *
 * Size options:
 * - "large": for Sex and Designation demographic charts.
 * - "normal": for individual charts such as Blood Pressure.
 */


function donutChart(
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

  const W = 1000;
  const isLarge = size === "large";

  const chartH = isLarge ? 660 : 560;

  const cx = 500;
  const cy = chartH / 2;

  const outer = isLarge ? 330 : 205;
  const inner = isLarge ? 185 : 115;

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

  const paths = slices.map(item => `
    <path
      d="${item.d}"
      fill="${item.color}"
      stroke="#ffffff"
      stroke-width="4"
    />
  `).join("");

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

  // Create SVG legend below the donut.
  const legend = svgLegend(items, {
    width: W,
    x: 100,
    y: chartH + 20,
    fontSize: 17,
    itemHeight: 34,
    markerSize: 15,
    gap: 35
  });

  const height =
    chartH + 35 + legend.height;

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

      ${legend.markup}
    </svg>
  `;

  return figure(
    titleWithN(title, summary.n),
    svg,
    "Percentages use valid responses for this measure."
  );
}

  /* -------------------------------------------------------
     CHART DIMENSIONS
  ------------------------------------------------------- */

  const W = 1000;
  const isLarge = size === "large";

  const H = isLarge
    ? 660
    : 560;

  const cx = 500;
  const cy = H / 2;

  // Larger circles for the two demographic charts.
  // Smaller circles for individual donut charts.
  const outer = isLarge ? 330 : 205;
  const inner = isLarge ? 185 : 115;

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
     LABELS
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
     COMPLETE SVG
  ------------------------------------------------------- */

  const svg = `
    <svg
      class="chart-svg donut-svg"
      viewBox="0 0 ${W} ${H}"
      role="img"
      aria-label="${esc(title)}"
    >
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
    </svg>

    ${legend(items)}
  `;

  return figure(
    titleWithN(title, summary.n),
    svg,
    "Percentages use valid responses for this measure."
  );
}


/* =========================================================
   4. DEMOGRAPHIC DONUT CHARTS
========================================================= */

function demographicDonuts(records) {

  /* -------------------------------------------------------
     SEX DISTRIBUTION
     Large donut
  ------------------------------------------------------- */

  const sex = donutChart(
    records,
    "sex",
    "Sex distribution (%)",
    {
      Female: C.female,
      Male: C.male
    },
    "large"
  );

  /* -------------------------------------------------------
     DESIGNATION DISTRIBUTION
     Large donut
  ------------------------------------------------------- */

  const designation = donutChart(
    records,
    "designation",
    "Designation distribution (%)",
    {
      Management: C.yellow,
      "Non-management": C.green
    },
    "large"
  );

  return `
    <h4>
      Figure 2. Distribution of staff across sex and designation (%)
    </h4>

    <div class="two-donuts">
      ${sex}
      ${designation}
    </div>
  `;
}


/* =========================================================
   5. GENERAL BAR CHART
========================================================= */

/**
 * Bar chart:
 * - Percentage beside the bar.
 * - Participant count directly underneath.
 * - Sample size in figure title.
 * - No separate sample-size line beneath the chart.
 */


function simpleBarChart(title, items, note = "") {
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



/* =========================================================
   6. FIGURE 1 — AGE AND SEX DISTRIBUTION
========================================================= */


function ageSexFigure(records) {
  const AGE_GROUP_ORDER = [
    "Under 30",
    "30–39",
    "40–49",
    "50–59",
    "60+"
  ];

  const normaliseAgeGroup = value =>
    String(value)
      .trim()
      .replace(/-/g, "–")
      .replace(/\s+/g, " ");

  const ageGroups = [
    ...new Set(records.map(r => r.age).filter(Boolean))
  ].sort((a, b) => {
    const indexA = AGE_GROUP_ORDER.indexOf(
      normaliseAgeGroup(a)
    );

    const indexB = AGE_GROUP_ORDER.indexOf(
      normaliseAgeGroup(b)
    );

    if (indexA !== -1 && indexB !== -1) {
      return indexA - indexB;
    }

    if (indexA !== -1) return -1;
    if (indexB !== -1) return 1;

    return String(a).localeCompare(String(b), undefined, {
      numeric: true
    });
  });

  if (!ageGroups.length) {
    return empty(
      "Figure 1. Sex distribution across age groups (%)"
    );
  }

  const data = ageGroups.map(age => {
    const group = records.filter(
      r => r.age === age &&
        ["Female", "Male"].includes(r.sex)
    );

    return {
      age,
      n: group.length,
      female: group.filter(r => r.sex === "Female").length,
      male: group.filter(r => r.sex === "Male").length
    };
  });

  const totalN = data.reduce(
    (sum, item) => sum + item.n,
    0
  );

  const width = Math.max(760, 150 + data.length * 105);
  const height = 440;
  const left = 78;
  const top = 28;
  const plotW = width - 130;
  const plotH = 300;

  const slot = plotW / data.length;
  const barW = Math.min(54, slot * 0.58);

  const grid = [0, 25, 50, 75, 100]
    .map(value => {
      const y = top + plotH - value / 100 * plotH;

      return `
        <line
          x1="${left}"
          y1="${y}"
          x2="${left + plotW}"
          y2="${y}"
          stroke="#dce5ec"
          stroke-width="1"
        />

        <text
          x="${left - 12}"
          y="${y + 5}"
          text-anchor="end"
          class="chart-axis"
        >${value}</text>
      `;
    }).join("");

  const columns = data.map((item, index) => {
    const x = left + slot * index + (slot - barW) / 2;

    const femalePct = item.n
      ? item.female / item.n * 100
      : 0;

    const malePct = item.n
      ? item.male / item.n * 100
      : 0;

    const femaleH = femalePct / 100 * plotH;
    const maleH = malePct / 100 * plotH;

    const baseY = top + plotH;
    const femaleY = baseY - femaleH;
    const maleY = femaleY - maleH;

    return `
      <rect
        x="${x}"
        y="${femaleY}"
        width="${barW}"
        height="${femaleH}"
        fill="${C.female}"
      />

      <rect
        x="${x}"
        y="${maleY}"
        width="${barW}"
        height="${maleH}"
        fill="${C.male}"
      />

      <text
        x="${x + barW / 2}"
        y="${top + plotH + 25}"
        text-anchor="middle"
        class="chart-label"
      >${esc(item.age)}</text>

      <text
        x="${x + barW / 2}"
        y="${femaleY + Math.max(16, femaleH / 2) - 5}"
        text-anchor="middle"
        class="column-label"
      >${fmt(femalePct)}%</text>

      <text
        x="${x + barW / 2}"
        y="${femaleY + Math.max(16, femaleH / 2) + 11}"
        text-anchor="middle"
        class="column-label"
      >${item.female}</text>

      <text
        x="${x + barW / 2}"
        y="${maleY + Math.max(16, maleH / 2) - 5}"
        text-anchor="middle"
        class="column-label"
      >${fmt(malePct)}%</text>

      <text
        x="${x + barW / 2}"
        y="${maleY + Math.max(16, maleH / 2) + 11}"
        text-anchor="middle"
        class="column-label"
      >${item.male}</text>
    `;
  }).join("");

   const ageSexLegend = svgLegend(
    [
      { label: "Female", color: C.female },
      { label: "Male", color: C.male }
    ],
    {
      width,
      x: 30,
      y: height + 20,
      fontSize: 15
    }
  );

  const chart = figure(
    titleWithN(
      "Figure 1. Percentage distribution of female and male staff within each age group",
      totalN
    ),

    `
      <svg
        class="chart-svg age-sex-chart"
        viewBox="0 0 ${width} ${height + 40 + ageSexLegend.height}"
        width="${width}"
        height="${height + 40 + ageSexLegend.height}"
      >
        ${grid}
        ${columns}

        <text
          x="${left + plotW / 2}"
          y="${height - 8}"
          text-anchor="middle"
          class="chart-axis-title"
        >Age group</text>

        <text
          x="18"
          y="${top + plotH / 2}"
          transform="rotate(-90 18 ${top + plotH / 2})"
          text-anchor="middle"
          class="chart-axis-title"
        >Staff (%)</text>

        ${ageSexLegend.markup}
      </svg>
    `,
    "Each stacked column totals 100%. Percentages use valid sex responses within that age group."
  );
  
  const tab = `
    <h4>
      Table 1. Sex distribution across age groups
    </h4>

    ${table(
      [
        "Age group",
        "Responded",
        "Female count",
        "Female (%)",
        "Male count",
        "Male (%)"
      ],

      data.map(item => [
        esc(item.age),
        item.n,
        item.female,
        `${fmt(item.n ? item.female / item.n * 100 : 0)}%`,
        item.male,
        `${fmt(item.n ? item.male / item.n * 100 : 0)}%`
      ])
    )}
  `;

  return chart + tab;
}


/* =========================================================
   7. FIGURE 4 — SMM, BMI AND PBF
========================================================= */

function stackedCategoryBars(records, title) {
  const definitions = [
    {
      key: "smmCat",
      label: "SMM",
      colors: {
        Under: C.red,
        Normal: C.yellow,
        Over: C.green
      }
    },
    {
      key: "bmiCat",
      label: "BMI",
      colors: {
        Under: C.green,
        Normal: C.yellow,
        Over: C.red
      }
    },
    {
      key: "pbfCategory",
      label: "PBF",
      colors: {
        Under: C.green,
        Normal: C.yellow,
        Over: C.red
      }
    }
  ];

  const summaries = definitions.map(def => {
    const summary = categorySummary(records, def.key);
    const order = ["Under", "Normal", "Over"];

    return {
      ...def,
      summary,
      items: order.map(label => ({
        label,
        count:
          summary.categories.find(x => x.label === label)?.count || 0,
        color: def.colors[label]
      }))
    };
  });

  const width = 1000;
  const left = 170;
  const plot = 760;
  const row = 115;
  const barHeight = 36;

  const height = 35 + summaries.length * row;

  const content = summaries.map((group, index) => {
    const y = 12 + index * row;

    let x = left;

    // Draw the stacked bar.
    const bars = group.items.map(item => {
      const w = group.summary.n
        ? item.count / group.summary.n * plot
        : 0;

      const rect = `
        <rect
          x="${x}"
          y="${y}"
          width="${w}"
          height="${barHeight}"
          fill="${item.color}"
          stroke="#ffffff"
          stroke-width="2"
        />
      `;

      x += w;

      return rect;
    }).join("");

    // Display every count and percentage below the bar.
    // No Under, Normal or Over prefixes.
    const breakdown = group.items.map(item => {
      const percentage = group.summary.n
        ? item.count / group.summary.n * 100
        : 0;

      return `
        <tspan
          fill="#263746"
          font-weight="700"
        >${item.count.toLocaleString("en-SG")} (${fmt(percentage)}%)</tspan>
      `;
    }).join(`
      <tspan fill="#263746">  ·  </tspan>
    `);

    return `
      <text
        x="${left - 14}"
        y="${y + 24}"
        text-anchor="end"
        class="chart-label"
      >${group.label}</text>

      <rect
        x="${left}"
        y="${y}"
        width="${plot}"
        height="${barHeight}"
        rx="4"
        class="bar-bg"
      />

      ${bars}

      <text
        x="${left}"
        y="${y + 65}"
        font-family="Aptos, Arial, sans-serif"
        font-size="15"
        font-weight="600"
      >${breakdown}</text>
    `;
  }).join("");


  const legends = summaries.map((group, index) => {
    const legendY = 12 + index * row + 90;

    const result = svgLegend(group.items, {
      width,
      x: left,
      y: legendY,
      fontSize: 14,
      itemHeight: 25,
      markerSize: 12,
      gap: 25
    });

    return result;
  });

  const contentHeight =
    height + 30;

  const allLegendMarkup = summaries.map((group, index) => {
    const legendY = 12 + index * row + 90;

    return svgLegend(group.items, {
      width,
      x: left,
      y: legendY,
      fontSize: 14,
      itemHeight: 25,
      markerSize: 12,
      gap: 25
    }).markup;
  }).join("");

  return figure(
    title,
    `
      <svg
        xmlns="http://www.w3.org/2000/svg"
        class="chart-svg"
        viewBox="0 0 ${width} ${contentHeight}"
        width="${width}"
        height="${contentHeight}"
      >
        <rect
          x="0"
          y="0"
          width="${width}"
          height="${contentHeight}"
          fill="#ffffff"
        />

        ${content}

        ${allLegendMarkup}
      </svg>
    `,
    "BMI: under <18.5, normal 18.5–22.9, over >22.9 kg/m². PBF: male 10–20%, female 18–28%. SMM uses the source SMM Indicator."
  );






/* =========================================================
   8. FIGURES 5a–5d — LIFESTYLE COMPARISON
========================================================= */

function comparisonBar(title, behavior) {
  if (!behavior || !behavior.n) {
    return empty(title);
  }

  const items = [
    {
      label: "Meets guideline",
      count: behavior.met,
      color: C.green
    },
    {
      label: "Does not meet guideline",
      count: behavior.notMet,
      color: C.yellow
    }
  ];

  const width = 960;
  const left = 280;
  const plot = 480;
  const chartHeight = 210;

  const legend = svgLegend(items, {
    width,
    x: 280,
    y: chartHeight + 12,
    fontSize: 15,
    itemHeight: 30,
    markerSize: 14,
    gap: 30
  });

  const height =
    chartHeight + 30 + legend.height;

  const bars = items.map((item, index) => {
    const y = 28 + index * 82;

    const percentage =
      item.count / behavior.n * 100;

    const w = percentage / 100 * plot;

    return `
      <text
        x="${left - 14}"
        y="${y + 24}"
        text-anchor="end"
        class="chart-label"
      >${esc(item.label)}</text>

      <rect
        x="${left}"
        y="${y}"
        width="${plot}"
        height="38"
        rx="5"
        fill="#edf2f6"
      />

      <rect
        x="${left}"
        y="${y}"
        width="${w}"
        height="38"
        rx="5"
        fill="${item.color}"
      />

      <text
        x="${left + plot + 12}"
        y="${y + 15}"
        class="chart-value"
      >${fmt(percentage)}%</text>

      <text
        x="${left + plot + 12}"
        y="${y + 34}"
        class="chart-count"
      >${item.count.toLocaleString("en-SG")} participants</text>
    `;
  }).join("");

  return figure(
    titleWithN(title, behavior.n),

    `
      <svg
        xmlns="http://www.w3.org/2000/svg"
        class="chart-svg lifestyle-bar"
        viewBox="0 0 ${width} ${height}"
        width="${width}"
        height="${height}"
      >
        <rect
          x="0"
          y="0"
          width="${width}"
          height="${height}"
          fill="#ffffff"
        />

        ${bars}

        ${legend.markup}
      </svg>
    `,

    `${behavior.target || "Percentages use valid responses for this measure."} Missing or unclassifiable responses are excluded.`
  );
}


/* =========================================================
   9. FIGURE 5e — SEDENTARY BEHAVIOUR
========================================================= */

function sedentaryChart(records) {
  const summary = categorySummary(
    records,
    "sedentaryCat"
  );

  if (!summary.n) {
    return empty(
      "Figure 5e. Distribution of staff daily sedentary behaviour (%)"
    );
  }

  const order = [
    {
      label: "Low (<6 hours)",
      key: "Low",
      color: C.green
    },
    {
      label: "Moderate (6–8 hours)",
      key: "Moderate",
      color: C.yellow
    },
    {
      label: "High (>8 hours)",
      key: "High",
      color: C.red
    }
  ];

  return simpleBarChart(
    "Figure 5e. Distribution of staff daily sedentary behaviour (%)",

    order.map(x => ({
      label: x.label,
      count:
        summary.categories.find(
          y => y.label === x.key
        )?.count || 0,
      color: x.color
    })),

    "Low: <6 hours/day; moderate: 6–8 hours/day inclusive; high: >8 hours/day."
  );
}


/* =========================================================
   10. FIGURE 6 — READINESS TO CHANGE
========================================================= */

function readinessFigure(model) {
  const total = model.rN;

  if (!total) {
    return empty(
      "Figure 6. Staff readiness to improve health and well-being (%)"
    );
  }

  const palette = [
    C.red,
    C.orange,
    C.yellow,
    C.green,
    C.blue
  ];

  const items = readinessStages.map((stage, index) => ({
    label: stage,
    count: model.readiness[stage] || 0,
    color: palette[index]
  }));

  return simpleBarChart(
    "Figure 6. Staff readiness to improve their health and well-being (%)",
    items,
    "Percentages use the five recognised stages of change."
  );
}


/* =========================================================
   11. SUBGROUP TABLES
========================================================= */

/*
 * Safely convert a table value into readable text.
 *
 * Some source values may be objects rather than strings.
 * String(object) would produce "[object Object]".
 *
 * This helper checks common display fields first.
 */

function normaliseTableValue(value) {
  if (value == null) return "";

  if (typeof value === "object") {
    const candidate =
      value.label ??
      value.name ??
      value.value ??
      value.category ??
      value.text ??
      value.display ??
      "";

    return String(candidate).trim();
  }

  return String(value).trim();
}



function subgroupHTML(records, category, group, title) {
  const matrix = new Map();

  for (const record of records) {
    const groupName = normaliseTableValue(record[group]);
    const categoryName = normaliseTableValue(record[category]);

    if (!groupName || !categoryName) continue;

    if (!matrix.has(groupName)) {
      matrix.set(groupName, new Map());
    }

    const cells = matrix.get(groupName);
    cells.set(
      categoryName,
      (cells.get(categoryName) || 0) + 1
    );
  }

  if (!matrix.size) {
    return `
      <h5>${esc(title)}</h5>
      <p class="hint">No valid data.</p>
    `;
  }

  const groupOrder = {
    age: ["Under 30", "30–39", "40–49", "50–59", "60+"],
    sex: ["Female", "Male"],
    designation: ["Management", "Non-management"]
  };

  const preferredCategoryOrder = {
    bpCategory: [
      "Normal",
      "High-normal",
      "Grade 1 hypertension",
      "Grade 2 hypertension"
    ],
    smmCat: ["Under", "Normal", "Over"],
    bmiCat: ["Under", "Normal", "Over"],
    pbfCategory: ["Under", "Normal", "Over"]
  };

  const categories = [
    ...new Set(
      [...matrix.values()].flatMap(cells => [...cells.keys()])
    )
  ];

  const categoryOrder = preferredCategoryOrder[category] || [];

  categories.sort((a, b) => {
    const ai = categoryOrder.indexOf(a);
    const bi = categoryOrder.indexOf(b);

    if (ai !== -1 && bi !== -1) return ai - bi;
    if (ai !== -1) return -1;
    if (bi !== -1) return 1;

    return a.localeCompare(b, undefined, {
      numeric: true
    });
  });

  const groupNames = [...matrix.keys()];
  const preferredGroupOrder = groupOrder[group] || [];

  groupNames.sort((a, b) => {
    const ai = preferredGroupOrder.indexOf(a);
    const bi = preferredGroupOrder.indexOf(b);

    if (ai !== -1 && bi !== -1) return ai - bi;
    if (ai !== -1) return -1;
    if (bi !== -1) return 1;

    return a.localeCompare(b, undefined, {
      numeric: true
    });
  });

  const groupLabel =
    group === "age"
      ? "Age group"
      : group === "sex"
        ? "Sex"
        : "Designation";

  const headers = [
    groupLabel,
    "Responded",
    ...categories.flatMap(name => [
      `${name} count`,
      `${name} (%)`
    ])
  ];

  const rows = groupNames.map(groupName => {
    const cells = matrix.get(groupName);

    const respondedN = [...cells.values()].reduce(
      (sum, count) => sum + count,
      0
    );

    const values = categories.flatMap(categoryName => {
      const count = cells.get(categoryName) || 0;

      const percentage = respondedN
        ? count / respondedN * 100
        : 0;

      return [
        count.toLocaleString("en-SG"),
        `${fmt(percentage)}%`
      ];
    });

    return [
      esc(groupName),
      respondedN.toLocaleString("en-SG"),
      ...values
    ];
  });

  return `
    <h5>${esc(title)}</h5>

    ${table(headers, rows)}

    <p class="figure-note">
      Percentages use valid category responses within each subgroup.
      Responded is the number of participants with a classifiable
      response in that subgroup.
    </p>
  `;
}




/* =========================================================
   DISTRIBUTION TABLES — ASCENDING CATEGORY ORDER
========================================================= */



function distributionTable(records, key, title) {
  const s = categorySummary(records, key);

  if (!s.n) {
    return `
      <h5>${esc(title)}</h5>
      <p class="hint">No valid responses.</p>
    `;
  }

  const categoryOrders = {
    aerobicCat: [
      "<30 minutes",
      "30 to <90 minutes",
      "90 to <150 minutes",
      "150 to 300 minutes",
      ">300 minutes"
    ],

    strengthResponse: [
      "0 days",
      "1 day",
      "2 days",
      "3 days",
      "4 days",
      "5 days",
      "6 days",
      "7 days"
    ],

    healthyResponse: [
      "Never",
      "1 - 2 times a week",
      "3 - 4 times a week",
      "5 - 6 times a week",
      "7 times a week"
    ],

    sedentaryCat: [
      "Low",
      "Moderate",
      "High"
    ]
  };

  const normaliseCategory = value =>
    String(value ?? "")
      .toLowerCase()
      .replace(/[–—−]/g, "-")
      .replace(/\s+/g, " ")
      .trim();

  const order = categoryOrders[key] || [];

  const sortedCategories = [...s.categories].sort((a, b) => {
    const indexA = order.findIndex(
      item => normaliseCategory(item) === normaliseCategory(a.label)
    );

    const indexB = order.findIndex(
      item => normaliseCategory(item) === normaliseCategory(b.label)
    );

    if (indexA !== -1 && indexB !== -1) {
      return indexA - indexB;
    }

    if (indexA !== -1) return -1;
    if (indexB !== -1) return 1;

    return String(a.label).localeCompare(
      String(b.label),
      undefined,
      { numeric: true }
    );
  });

  return `
    <h5>${esc(title)}</h5>

    ${table(
      [
        "Category",
        "Participant count",
        "Percentage"
      ],

      sortedCategories.map(item => [
        esc(item.label),
        item.count.toLocaleString("en-SG"),
        `${fmt(item.percent)}%`
      ])
    )}

    <p class="figure-note">
      Valid responses: ${s.n.toLocaleString("en-SG")}.
      Percentages are calculated using valid responses for this measure.
    </p>
  `;
}


/* =========================================================
   13. PERCEPTION TABLE
========================================================= */


function perceptionHTML(model, meta = {}) {
  /*
   * PSD AHE 7 benchmark averages.
   * These defaults ensure the table is populated even if
   * the report settings have not supplied benchmark values.
   *
   * Values in the report settings override these defaults.
   */

  const defaultPSD = {
    perHealth: 6.6,
    perActive: 7.3,
    perSocial: 7.1,
    perProductivity: 6.9,
    perLeadership: 6.8
  };

  const suppliedPSD = meta.psd || {};

  const benchmarks = {};

  for (const [key, defaultValue] of Object.entries(defaultPSD)) {
    const suppliedValue = suppliedPSD[key];

    benchmarks[key] =
      suppliedValue !== "" &&
      suppliedValue != null &&
      Number.isFinite(Number(suppliedValue))
        ? Number(suppliedValue)
        : defaultValue;
  }

  const rows = model.perception.map(item => [
    esc(item.label),
    item.n.toLocaleString("en-SG"),
    fmt(item.mean, 2),
    fmt(benchmarks[item.key], 1)
  ]);

  return `
    <h4>
      Table 2. Perception of personal and workplace health and well-being:
      company average versus PSD average
    </h4>

    ${table(
      [
        "Domain",
        "Valid responses",
        "Company average",
        "PSD average"
      ],
      rows
    )}


    <p class="figure-note">
      PSD AHE 7 benchmark means: health & well-being 6.6;
      sport to stay active 7.3; social connectedness 7.1;
      productivity 6.9; leadership support 6.8.
      Scale: 1–10.
    </p>
  `;
}


/* =========================================================
   14. NUMERIC SUMMARY TABLE
========================================================= */


function numericSummaryTable(measures) {
  return table(
    [
      "Fitness / health measure",
      "Valid responses",
      "Missing",
      "Mean",
      "Median",
      "SD",
      "Minimum",
      "Maximum"
    ],

    measures.map(item => [
      esc(
        item.unit
          ? `${item.label} (${item.unit})`
          : item.label
      ),
      item.n,
      item.missing,
      fmt(item.mean, 2),
      fmt(item.median, 2),
      fmt(item.sd, 2),
      fmt(item.min, 2),
      fmt(item.max, 2)
    ])
  );
}

/* =========================================================
   15. APPENDIX
========================================================= */

function appendix(records, model) {
  let html = `
    <h4>Blood pressure distribution by demographic group</h4>
  `;

  for (const group of [
    "age",
    "sex",
    "designation"
  ]) {
    html += subgroupHTML(
      records,
      "bpCategory",
      group,
      `Blood pressure distribution by ${group}`
    );
  }


  html += `
    <h4>Body composition distributions</h4>
  `;

  for (const [key, label] of [
    ["smmCat", "SMM"],
    ["pbfCategory", "PBF"],
    ["bmiCat", "BMI"]
  ]) {
    html += distributionTable(
      records,
      key,
      `${label} distribution`
    );

    for (const group of [
      "age",
      "sex",
      "designation"
    ]) {
      html += subgroupHTML(
        records,
        key,
        group,
        `${label} categories by ${group}`
      );
    }
  }


  html += distributionTable(
    records,
    "sedentaryCat",
    "Distribution of staff by sedentary behaviour"
  );


  /* Muscle-strengthening activity. */

  const strength = model.behavior[2] || {
    met: 0,
    notMet: 0,
    n: 0,
    percent: null
  };

  const strengthNotMetPercent = strength.n
    ? strength.notMet / strength.n * 100
    : 0;

  html += `
    <h4>Muscle-strengthening activity</h4>

    ${table(
      [
        "Response",
        "Count",
        "Valid n",
        "Percentage"
      ],

      [
        [
          "Meets: at least 2 days/week",
          strength.met,
          strength.n,
          strength.percent == null
            ? "—"
            : `${fmt(strength.percent)}%`
        ],
        [
          "Does not meet",
          strength.notMet,
          strength.n,
          `${fmt(strengthNotMetPercent)}%`
        ]
      ]
    )}
  `;


  /* Readiness to change. */

  html += `
    <h4>Readiness to change</h4>

    ${table(
      [
        "Stage",
        "Count",
        "Valid n",
        "Percentage"
      ],

      readinessStages.map(stage => {
        const count = model.readiness[stage] || 0;

        return [
          esc(stage),
          count,
          model.rN,
          `${fmt(
            model.rN ? count / model.rN * 100 : 0
          )}%`
        ];
      })
    )}
  `;


  /* Perception of health and well-being. */

  html += `
    <h4>Perception of health and well-being</h4>
    ${perceptionHTML(model, {})}
  `;


  /* Fitness results. */

  html += `
    <h4>Fitness results of staff</h4>

    ${numericSummaryTable(
      model.measures.filter(x =>
        [
          "bal",
          "shoulder",
          "grip",
          "sitStand",
          "stepHR"
        ].includes(x.key)
      )
    )}
  `;

  return html;
}


/* =========================================================
   16. MAIN REPORT RENDERER
========================================================= */

export function renderReport(records, meta = {}) {
  const model = analyse(records);

  const company = meta.company || "Agency";


  /* -------------------------------------------------------
     REPORT HEADER
  ------------------------------------------------------- */

  putText(
    "outCompany",
    `${company} | Corporate Health & Fitness Report`
  );

  putText(
    "outMeta",
    `Assessment: ${meta.programme || "AHE assessment"} · Date: ${meta.date || "Not stated"} · Participants: ${model.n.toLocaleString("en-SG")} · Prepared by: ${meta.author || "Not stated"}`
  );

  putText(
    "overview",
    `This report summarises ${model.n.toLocaleString("en-SG")} participant records for ${company}. Each percentage uses valid responses for the relevant measure; missing and unclassifiable responses are excluded from that denominator.`
  );

  putText(
    "aboutOut",
    meta.about ||
      "This report presents group-level descriptive results from the supplied AHE assessment data. It is intended for programme planning and does not constitute an individual clinical assessment."
  );

  putText(
    "demoNarrative",
    "Demographic distributions are calculated using valid recorded responses. Percentages within each age group use that age group's valid sex responses."
  );


  /* -------------------------------------------------------
     STAFF DEMOGRAPHICS
     Figure 1, Table 1, Figure 2
  ------------------------------------------------------- */

  put(
    "demoBars",
    ageSexFigure(records) +
    demographicDonuts(records)
  );


  /* -------------------------------------------------------
     FIGURE 3 — BLOOD PRESSURE
  ------------------------------------------------------- */

  put(
    "bpCharts",

    donutChart(
      records,
      "bpCategory",
      "Figure 3. Distribution of staff blood pressure categories (%)",
      {
        Normal: C.green,
        "High-normal": C.yellow,
        "Grade 1 hypertension": C.orange,
        "Grade 2 hypertension": C.red
      }
    )
  );


  /* -------------------------------------------------------
     FIGURE 4 — BODY COMPOSITION
  ------------------------------------------------------- */

  put(
    "bodyCharts",

    stackedCategoryBars(
      records,
      "Figure 4. Proportion of staff by SMM, BMI and PBF categories (%)"
    )
  );


  /* -------------------------------------------------------
     FIGURES 5a–5e — LIFESTYLE
  ------------------------------------------------------- */

  const behaviorTitles = [
    "Figure 5a. Staff meeting the guideline of at least 150 minutes of aerobic exercise per week (%)",

    "Figure 5b. Staff choosing healthier meals and beverages at least 5 times per week (%)",

    "Figure 5c. Staff meeting the muscle-strengthening guideline of at least 2 days per week (%)",

    "Figure 5d. Staff meeting the sedentary behaviour guideline of 8 hours or less per day (%)"
  ];

  /*
   * Figures 5a–5c use the first three behaviour indicators.
   * Figure 5d uses the fourth behaviour indicator, if supplied.
   * Figure 5e shows the low, moderate and high sedentary categories.
   */

  const lifestyleFigures = model.behavior
    .slice(0, 3)
    .map((item, index) =>
      comparisonBar(behaviorTitles[index], item)
    )
    .join("");

  const sedentaryGuideline = model.behavior[3];

  const figure5d = sedentaryGuideline
    ? comparisonBar(behaviorTitles[3], sedentaryGuideline)
    : "";

  put(
    "lifestyleCharts",
    lifestyleFigures +
    figure5d +
    sedentaryChart(records)
  );


  /* -------------------------------------------------------
     LIFESTYLE SUMMARY TABLE
  ------------------------------------------------------- */

  put(
    "lifestyleTable",

    `
      <h4>Lifestyle indicator summary</h4>

      ${table(
        [
          "Indicator",
          "Target",
          "Valid responses",
          "Missing / unclassifiable",
          "Meets count",
          "Does not meet count",
          "Meets (%)"
        ],

        model.behavior.map(x => [
          esc(x.label),
          esc(x.target),
          x.n,
          x.missing,
          x.met,
          x.notMet,
          x.percent == null
            ? "—"
            : `${fmt(x.percent)}%`
        ])
      )}
    `
  );


  /* -------------------------------------------------------
     LIFESTYLE APPENDIX
  ------------------------------------------------------- */

  put(
    "lifestyleAppendix",

    [
      "aerobicCat",
      "strengthResponse",
      "healthyResponse",
      "sedentaryCat"
    ]
      .map((key, i) =>
        distributionTable(
          records,
          key,
          [
            "Aerobic activity responses",
            "Muscle-strengthening activity responses",
            "Healthier meal and beverage responses",
            "Sedentary behaviour categories"
          ][i]
        )
      )
      .join("")
  );


  /* -------------------------------------------------------
     FIGURE 6 — READINESS
  ------------------------------------------------------- */

  put(
    "readinessCharts",
    readinessFigure(model)
  );


  put(
    "readinessTable",

    table(
      [
        "Stage of change",
        "Count",
        "Valid responses",
        "Percentage"
      ],

      readinessStages.map(stage => {
        const count = model.readiness[stage] || 0;

        return [
          esc(stage),
          count,
          model.rN,
          `${fmt(
            model.rN ? count / model.rN * 100 : 0
          )}%`
        ];
      })
    )
  );


  /* -------------------------------------------------------
     PERCEPTION
  ------------------------------------------------------- */

  put("perceptionCharts", "");

  put(
    "perceptionTable",
    perceptionHTML(model, meta)
  );


  /* -------------------------------------------------------
     FITNESS RESULTS
  ------------------------------------------------------- */

  put("fitnessCharts", "");

  put(
    "fitnessTables",

    numericSummaryTable(
      model.measures.filter(x =>
        [
          "bal",
          "shoulder",
          "grip",
          "sitStand",
          "stepHR"
        ].includes(x.key)
      )
    )
  );


  /* -------------------------------------------------------
     KEY FINDINGS
  ------------------------------------------------------- */

  const aerobic = model.behavior[0] || {};
  const healthy = model.behavior[1] || {};
  const strength = model.behavior[2] || {};

  put(
    "keyFindings",

    `
      <ul class="findings">

        <li>
          Dataset includes
          ${model.n.toLocaleString("en-SG")}
          participant records.
        </li>

        <li>
          ${
            aerobic.n
              ? `${fmt(aerobic.percent)}% (${aerobic.met}/${aerobic.n}) of valid aerobic responses meet the 150-minute weekly guideline.`
              : "No classifiable aerobic activity responses were available."
          }
        </li>

        <li>
          ${
            healthy.n
              ? `${fmt(healthy.percent)}% (${healthy.met}/${healthy.n}) of valid responses report healthier meal and beverage choices at least five times per week.`
              : "No classifiable healthier-choice responses were available."
          }
        </li>

        <li>
          ${
            strength.n
              ? `${fmt(strength.percent)}% (${strength.met}/${strength.n}) of valid responses meet the muscle-strengthening guideline.`
              : "No classifiable muscle-strengthening responses were available."
          }
        </li>

      </ul>
    `
  );


  /* -------------------------------------------------------
     RECOMMENDATIONS
  ------------------------------------------------------- */

  put("execRecs", "");

  put(
    "recommendations",

    `
      <ol>
        <li>
          Prioritise opportunities that address the largest
          observed health and behaviour needs.
        </li>

        <li>
          Use subgroup results alongside their response
          counts and denominators.
        </li>

        <li>
          Support sustainable improvements through accessible
          aerobic, strength, nutrition and wellbeing programmes.
        </li>
      </ol>
    `
  );


  /* -------------------------------------------------------
     PROGRAMME IDEAS
  ------------------------------------------------------- */

  put(
    "programmeIdeas",

    `
      <p>
        Potential programme areas include health assessment
        follow-up, progressive strength and balance sessions,
        aerobic conditioning, nutrition education and
        behaviour-change support.
      </p>
    `
  );


  /* -------------------------------------------------------
     HEALTH TABLES
  ------------------------------------------------------- */

  put(
    "healthTables",

    `
      <h4>Health indicator descriptive statistics</h4>

      ${numericSummaryTable(
        model.measures.filter(x =>
          [
            "bmi",
            "fat",
            "smm",
            "sbp",
            "dbp"
          ].includes(x.key)
        )
      )}

      ${distributionTable(
        records,
        "bpCategory",
        "Blood pressure category distribution"
      )}

      ${distributionTable(
        records,
        "smmCat",
        "SMM category distribution"
      )}

      ${distributionTable(
        records,
        "bmiCat",
        "BMI category distribution"
      )}

      ${distributionTable(
        records,
        "pbfCategory",
        "PBF category distribution"
      )}
    `
  );


  /* -------------------------------------------------------
     APPENDICES
  ------------------------------------------------------- */

  put(
    "appendixTables",
    appendix(records, model)
  );

  put("appendixLifestyle", "");
  put("appendixFitness", "");


  /* -------------------------------------------------------
     LIMITATIONS
  ------------------------------------------------------- */

  putText(
    "limitations",

    meta.limits ||

      "Blood pressure categories are calculated only for participants who indicated that they completed the blood pressure test and have valid systolic and diastolic readings. BP categories use the adapted thresholds supplied for this report. BMI categories use <18.5, 18.5–22.9 and >22.9 kg/m². PBF categories use male 10–20% and female 18–28%. SMM uses the supplied SMM Indicator. Sedentary categories are low <6 hours, moderate 6–8 hours inclusive and high >8 hours per day. Percentages exclude missing and unclassifiable responses."
  );


  /* -------------------------------------------------------
     REPORT METADATA
  ------------------------------------------------------- */

  const report = $("report");

  if (report) {
    report.dataset.recordCount = String(model.n);
    report.dataset.generatedAt = new Date().toISOString();
  }

  return model;
}
