
/**
 * Fitness performance classification summary table.
 *
 * Each row represents a fitness assessment.
 * Each column represents an ASTAR performance category.
 *
 * Cell format: Number of participants (percentage).
 *
 * Existing fitness norms and classifications are retained.
 */

import { esc, fmt, table } from "./report-utils.js";

const FITNESS_ASSESSMENTS = [
  {
    key: "balance",
    label: "Balance"
  },
  {
    key: "shoulder",
    label: "Shoulder Mobility"
  },
  {
    key: "grip",
    label: "Handgrip Strength"
  },
  {
    key: "sitStand",
    label: "1-Minute Sit-to-Stand"
  },
  {
    key: "step",
    label: "3-Minute Step Test"
  }
];

const FITNESS_CATEGORIES = [
  "Very Poor",
  "Poor",
  "Below Average",
  "Average",
  "Above Average",
  "Good",
  "Excellent"
];

function normaliseCategory(category) {
  return String(category || "")
    .trim()
    .toLowerCase()
    .replace(/[_-]/g, " ")
    .replace(/\s+/g, " ");
}

function formatCount(count, total) {
  if (total === 0) {
    return "0 (0%)";
  }

  const percentage = (count / total) * 100;

  return `${count} (${fmt(percentage, 0)}%)`;
}

export function participantFitnessTable(model) {
  const participants = model.fitnessResults || [];

  const rows = FITNESS_ASSESSMENTS.map(assessment => {
    const counts = {};

    FITNESS_CATEGORIES.forEach(category => {
      counts[category] = 0;
    });

    let total = 0;

    participants.forEach(participant => {
      const result = participant.results?.[assessment.key];

      if (!result || !result.category) {
        return;
      }

      const category = normaliseCategory(result.category);

      const matchedCategory = FITNESS_CATEGORIES.find(
        item => normaliseCategory(item) === category
      );

      if (!matchedCategory) {
        return;
      }

      counts[matchedCategory]++;
      total++;
    });

    return [
      `${esc(assessment.label)} (n=${total})`,
      ...FITNESS_CATEGORIES.map(category =>
        formatCount(counts[category], total)
      )
    ];
  });

  return `
    <h4>Fitness Performance of Staff</h4>

    <p class="figure-note">
      The table presents the distribution of staff fitness
      performance across the seven classification categories
      based on the existing age- and sex-specific ASTAR
      reference norms. Each cell shows the number of
      participants followed by the percentage in brackets.
      Percentages are calculated using the number of
      participants with a valid classification for each
      respective fitness assessment.
    </p>

    ${table(
      [
        "Fitness Component",
        "Very Poor",
        "Poor",
        "Below Average",
        "Average",
        "Above Average",
        "Good",
        "Excellent"
      ],
      rows
    )}
  `;
}
