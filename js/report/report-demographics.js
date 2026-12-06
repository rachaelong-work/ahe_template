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

  /* -------------------------------------------------------
     CHART DIMENSIONS
  ------------------------------------------------------- */

  const width = Math.max(900, 150 + data.length * 140);
  const height = 440;

  const left = 78;
  const top = 28;

  const plotW = width - 130;
  const plotH = 300;

  const slot = plotW / data.length;
  const barW = Math.min(54, slot * 0.42);

  // Minimum segment height for displaying labels inside.
  const MIN_LABEL_HEIGHT = 38;

  /* -------------------------------------------------------
     GRID LINES
  ------------------------------------------------------- */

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

  /* -------------------------------------------------------
     DRAW STACKED COLUMNS AND LABELS
  ------------------------------------------------------- */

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

    /**
     * Generate a label for each segment.
     *
     * Large segments:
     * Display percentage and count inside.
     *
     * Small segments:
     * Display percentage and count outside
     * with a connecting line.
     */
    function createSegmentLabel({
      value,
      percentage,
      segmentY,
      segmentHeight,
      side
    }) {
      if (value === 0) return "";

      const centreX = x + barW / 2;
      const centreY = segmentY + segmentHeight / 2;

      const labelText =
        `${value.toLocaleString("en-SG")} (${fmt(percentage)}%)`;

      // Sufficient space inside the segment.
      if (segmentHeight >= MIN_LABEL_HEIGHT) {
        return `
          <text
            x="${centreX}"
            y="${centreY - 5}"
            text-anchor="middle"
            fill="#ffffff"
            font-family="Arial, sans-serif"
            font-size="12"
            font-weight="bold"
          >${fmt(percentage)}%</text>

          <text
            x="${centreX}"
            y="${centreY + 12}"
            text-anchor="middle"
            fill="#ffffff"
            font-family="Arial, sans-serif"
            font-size="12"
            font-weight="bold"
          >${value}</text>
        `;
      }

      // Small segment: place label outside the bar.
      const labelX = side === "left"
        ? x - 7
        : x + barW + 7;

      const anchor = side === "left"
        ? "end"
        : "start";

      const lineStartX = side === "left"
        ? x
        : x + barW;

      const lineEndX = side === "left"
        ? labelX + 3
        : labelX - 3;

      return `
        <line
          x1="${lineStartX}"
          y1="${centreY}"
          x2="${lineEndX}"
          y2="${centreY}"
          stroke="#34495e"
          stroke-width="1"
        />

        <text
          x="${labelX}"
          y="${centreY + 4}"
          text-anchor="${anchor}"
          fill="#263746"
          font-family="Arial, sans-serif"
          font-size="11"
          font-weight="bold"
          paint-order="stroke"
          stroke="#ffffff"
          stroke-width="3"
          stroke-linejoin="round"
        >${esc(labelText)}</text>
      `;
    }

    // Draw female and male segments.
    const femaleBar = `
      <rect
        x="${x}"
        y="${femaleY}"
        width="${barW}"
        height="${femaleH}"
        fill="${C.female}"
      />
    `;

    const maleBar = `
      <rect
        x="${x}"
        y="${maleY}"
        width="${barW}"
        height="${maleH}"
        fill="${C.male}"
      />
    `;

    // Female small-segment labels go to the right.
    const femaleLabel = createSegmentLabel({
      value: item.female,
      percentage: femalePct,
      segmentY: femaleY,
      segmentHeight: femaleH,
      side: "right"
    });

    // Male small-segment labels go to the left.
    const maleLabel = createSegmentLabel({
      value: item.male,
      percentage: malePct,
      segmentY: maleY,
      segmentHeight: maleH,
      side: "left"
    });

    return `
      ${femaleBar}
      ${maleBar}

      ${femaleLabel}
      ${maleLabel}

      <text
        x="${x + barW / 2}"
        y="${baseY + 25}"
        text-anchor="middle"
        class="chart-label"
      >${esc(item.age)}</text>
    `;
  }).join("");

  /* -------------------------------------------------------
     LEGEND
  ------------------------------------------------------- */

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

  /* -------------------------------------------------------
     CHART
  ------------------------------------------------------- */

  const chart = figure(
    titleWithN(
      "Figure 1. Percentage distribution of female and male staff within each age group",
      totalN
    ),

    `
      <svg
        xmlns="http://www.w3.org/2000/svg"
        class="chart-svg age-sex-chart"
        viewBox="0 0 ${width} ${height + 40 + ageSexLegend.height}"
        width="${width}"
        height="${height + 40 + ageSexLegend.height}"
      >
        <rect
          x="0"
          y="0"
          width="${width}"
          height="${height + 40 + ageSexLegend.height}"
          fill="#ffffff"
        />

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

  /* -------------------------------------------------------
     TABLE 1
  ------------------------------------------------------- */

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

