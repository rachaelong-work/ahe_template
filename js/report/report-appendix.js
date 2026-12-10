
/** Supplementary appendix builder. */

import { readinessStages } from "../assessment-analysis.js";
import { esc, fmt, table } from "./report-utils.js";

import {
  subgroupHTML,
  distributionTable,
  perceptionHTML,
  numericSummaryTable
} from "./report-health.js";

import {
  participantFitnessTable
} from "./report-fitness.js";


export function appendix(records, model) {
  let html = `
    <h4>Blood pressure distribution by demographic group</h4>
  `;

  /* -------------------------------------------------------
     BLOOD PRESSURE DISTRIBUTIONS
  ------------------------------------------------------- */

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


  /* -------------------------------------------------------
     BODY COMPOSITION DISTRIBUTIONS
  ------------------------------------------------------- */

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


  /* -------------------------------------------------------
     APPENDIX B — DETAILED LIFESTYLE BREAKDOWNS
  ------------------------------------------------------- */

  html += `
    <h3>Appendix B. Detailed lifestyle breakdowns</h3>
  `;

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


  /* -------------------------------------------------------
     APPENDIX C — FITNESS AND REFERENCE DATA
  ------------------------------------------------------- */

  html += `
    <h3>Appendix C. Fitness and reference data</h3>

    <h4>Fitness performance of staff</h4>

    ${participantFitnessTable(model)}

    <h4>Fitness Indicator Descriptive Statistics</h4>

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
