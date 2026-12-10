
/** Complete appendix builder for the AHE Corporate Report. */

import { readinessStages } from "../assessment-analysis.js";

import {
  esc,
  fmt,
  table
} from "./report-utils.js";

import {
  subgroupHTML,
  distributionTable,
  perceptionHTML,
  numericSummaryTable
} from "./report-health.js";

import {
  participantFitnessTable
} from "./report-fitness.js";


/* =========================================================
   APPENDIX BUILDER
========================================================= */

export function appendix(records, model, meta = {}) {

  let html = `

    <section class="appendix-section">

      <h3>Appendices</h3>

      <!-- ================================================
           APPENDIX A
      ================================================ -->

      <h4>Appendix A. Demographic subgroup breakdowns</h4>

      <h5>Blood pressure distribution by demographic group</h5>

  `;


  /* -------------------------------------------------------
     APPENDIX A — BLOOD PRESSURE BY DEMOGRAPHIC GROUP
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
     APPENDIX A — BODY COMPOSITION DISTRIBUTIONS
  ------------------------------------------------------- */

  html += `

    <h5>Body composition distributions</h5>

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


  /* ================================================
     APPENDIX B — DETAILED LIFESTYLE BREAKDOWNS
  ================================================ */

  html += `

    <h4>Appendix B. Detailed lifestyle breakdowns</h4>

  `;


  /* -------------------------------------------------------
     SEDENTARY BEHAVIOUR
  ------------------------------------------------------- */

  html += distributionTable(
    records,
    "sedentaryCat",
    "Distribution of staff by sedentary behaviour"
  );


  /* -------------------------------------------------------
     MUSCLE-STRENGTHENING ACTIVITY
  ------------------------------------------------------- */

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

    <h5>Muscle-strengthening activity</h5>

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


  /* -------------------------------------------------------
     READINESS TO CHANGE
  ------------------------------------------------------- */

  html += `

    <h5>Readiness to change</h5>

    ${table(

      [
        "Stage",
        "Count",
        "Valid n",
        "Percentage"
      ],

      readinessStages.map(stage => {

        const count =
          model.readiness[stage] || 0;

        return [

          esc(stage),
          count,
          model.rN,

          `${fmt(
            model.rN
              ? count / model.rN * 100
              : 0
          )}%`

        ];

      })

    )}

  `;


  /* -------------------------------------------------------
     PERCEPTION OF HEALTH AND WELL-BEING
  ------------------------------------------------------- */

  html += `

    <h5>Perception of health and well-being</h5>

    ${perceptionHTML(model, {})}

  `;


  /* ================================================
     APPENDIX C — FITNESS AND REFERENCE DATA
  ================================================ */

  html += `

    <h4>Appendix C. Fitness and reference data</h4>

    <p>
      Attach or include approved protocol-specific norms
      where applicable. No cut-offs are invented by this
      generator.
    </p>

    <h5>Fitness performance of staff</h5>

    ${participantFitnessTable(model)}

    <h5>Fitness Indicator Descriptive Statistics</h5>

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


  /* ================================================
     APPENDIX D — DATA LIMITATIONS
  ================================================ */

  const defaultLimitations =

    "Blood pressure categories are calculated only for participants who indicated that they completed the blood pressure test and have valid systolic and diastolic readings. BP categories use the adapted thresholds supplied for this report. BMI categories use <18.5, 18.5–22.9 and >22.9 kg/m². PBF categories use male 10–20% and female 18–28%. SMM uses the supplied SMM Indicator. Sedentary categories are low <6 hours, moderate 6–8 hours inclusive and high >8 hours per day. Percentages exclude missing and unclassifiable responses.";


  const limitations =
    meta.limits || defaultLimitations;


  html += `

    <h4>Appendix D. Data limitations</h4>

    <p>
      ${esc(limitations)}
    </p>

    </section>

  `;


  /* -------------------------------------------------------
     RETURN COMPLETE APPENDICES
  ------------------------------------------------------- */

  return html;

}
