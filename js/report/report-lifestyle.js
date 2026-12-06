/** Lifestyle and readiness report figures. */
import { categorySummary, readinessStages } from "../assessment-analysis.js";
import { C, esc, fmt, titleWithN, empty, figure, svgLegend } from "./report-utils.js";
import { simpleBarChart } from "./report-charts.js";

export function comparisonBar(title, behavior) {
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

export function sedentaryChart(records) {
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

export function readinessFigure(model) {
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
