
/**
 * Fitness performance summary table.
 *
 * Groups the existing ASTAR classifications into:
 * - Below Average: Very Poor, Poor, Below Average
 * - Average: Average
 * - Above Average: Above Average, Good, Excellent
 *
 * Does not change the existing fitness norms or classifications.
 */

import { esc, fmt, table } from "./report-utils.js";

const FITNESS_ASSESSMENTS = [
  {
    key: "balance",
    label: "Balance"
  },
  {
    key: "shoulder",
    label: "Flexibility"
  },
  {
    key: "grip",
    label: "Muscular Strength"
  },
  {
    key: "sitStand",
    label: "Muscular Endurance"
  },
  {
    key: "step",
    label: "Cardiorespiratory Fitness"
  }
];

function normaliseCategory(category) {
  return String(category || "")
    .trim()
    .toLowerCase()
    .replace(/[_-]/g, " ")
    .replace(/\s+/g, " ");
}

function getPerformanceBand(category) {
  const value = normaliseCategory(category);

  if (
    ["very poor", "poor", "below average"].includes(value)
  ) {
    return "belowAverage";
  }

  if (value === "average") {
    return "average";
  }

  if (
    ["above average", "good", "excellent"].includes(value)
  ) {
    return "aboveAverage";
  }

  return null;
}

function formatCount(count, total) {
  if (!total) return "0 (0%)";

  const percentage = (count / total) * 100;

  return `${count} (${fmt(percentage, 0)}%)`;
}

export function participantFitnessTable(model) {
  const participants = model.fitnessResults || [];

  const rows = FITNESS_ASSESSMENTS.map(assessment => {
    const counts = {
      belowAverage: 0,
      average: 0,
      aboveAverage: 0
    };

    let total = 0;

    participants.forEach(participant => {
      const result = participant.results?.[assessment.key];

      if (!result || !result.category) return;

      const band = getPerformanceBand(result.category);

      if (!band) return;

      counts[band]++;
      total++;
    });

    return [
      esc(`${assessment.label} (n=${total})`),
      formatCount(counts.belowAverage, total),
      formatCount(counts.average, total),
      formatCount(counts.aboveAverage, total)
    ];
  });

  return `
    <h4>Fitness Performance of Staff</h4>

    <p class="figure-note">
      Staff performance is grouped into three categories:
      below average, average and above average. Below average
      combines Very Poor, Poor and Below Average classifications.
      Above average combines Above Average, Good and Excellent
      classifications. Percentages are calculated using the number
      of participants with a valid result for each assessment.
      Existing age- and sex-specific ASTAR reference norms
      are retained.
    </p>

    ${table(
      [
        "Fitness Component",
        "Below Average",
        "Average",
        "Above Average"
      ],
      rows
    )}
  `;
}
