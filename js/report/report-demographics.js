/** Demographic report figures. */
import { C, esc, fmt, titleWithN, empty, figure, svgLegend, table } from "./report-utils.js";
import { donutChart } from "./report-charts.js";

export function demographicDonuts(records) {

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

export function ageSexFigure(records) {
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
