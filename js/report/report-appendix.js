/* =========================================================
   PARTICIPANT FITNESS CLASSIFICATION TABLE
========================================================= */

function participantFitnessTable(model) {
  const participants = model.fitnessResults || [];

  if (!participants.length) {
    return `
      <h4>Participant Fitness Performance Classification</h4>
      <p class="hint">
        No participant fitness classifications available.
      </p>
    `;
  }

  const formatResult = result => {
    if (!result || !result.category) {
      return "Not classified";
    }

    const score = result.value == null
      ? ""
      : ` (${fmt(result.value)})`;

    return `${esc(result.category)}${score}`;
  };

  const rows = participants.map(participant => {
    const results = participant.results || {};

    return [
      esc(participant.id || "—"),
      esc(participant.agency || "—"),

      participant.ageYears == null
        ? "—"
        : fmt(participant.ageYears, 0),

      esc(participant.sex || "—"),

      formatResult(results.shoulder),
      formatResult(results.grip),
      formatResult(results.balance),
      formatResult(results.sitStand),
      formatResult(results.step)
    ];
  });

  return `
    <h4>Participant Fitness Performance Classification</h4>

    <p class="figure-note">
      Individual fitness classifications are based on the
      existing age- and sex-specific ASTAR reference norms.
      Values in brackets represent the assessment score.
      Handgrip strength uses the highest valid attempt, while
      shoulder mobility uses the worse shoulder result.
    </p>

    ${table(
      [
        "Participant ID",
        "Agency",
        "Age",
        "Sex",
        "Shoulder Mobility (cm)",
        "Handgrip (kg)",
        "Balance (sec)",
        "Sit-to-Stand (reps)",
        "3-Minute Step Test (bpm)"
      ],
      rows
    )}
  `;
}

/** Supplementary appendix builder. */
import { readinessStages } from "../assessment-analysis.js";
import { esc, fmt, table } from "./report-utils.js";
import {
  subgroupHTML,
  distributionTable,
  perceptionHTML,
  numericSummaryTable
} from "./report-health.js";

export function appendix(records, model) {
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
