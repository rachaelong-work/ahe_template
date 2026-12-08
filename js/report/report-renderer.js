/**
 * Main AHE report assembly.
 * Keeps the public renderReport(records, meta) interface used by app.js.
 */
import { analyse, readinessStages } from "../assessment-analysis.js";
import { $ } from "../utils.js";

import {
  C,
  esc,
  fmt,
  put,
  putText,
  table
} from "./report-utils.js";
import { donutChart } from "./report-charts.js";
import { ageSexFigure, demographicDonuts } from "./report-demographics.js";
import {
  stackedCategoryBars,
  distributionTable,
  perceptionHTML,
  numericSummaryTable
} from "./report-health.js";
import {
  comparisonBar,
  sedentaryChart,
  readinessFigure
} from "./report-lifestyle.js";
import { appendix } from "./report-appendix.js";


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
      Individual classifications are based on the existing
      age- and sex-specific ASTAR reference norms.
      Values in brackets represent assessment scores.
      Handgrip strength uses the highest valid attempt,
      while shoulder mobility uses the worse shoulder result.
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

put(
  "fitnessTables",

  `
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
  `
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
