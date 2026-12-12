
/**
 * Complete appendix builder for the AHE Corporate Report.
 *
 * Appendix A — Demographic subgroup breakdowns
 * Appendix B — Detailed lifestyle breakdowns
 * Appendix C — Fitness and reference data
 * Appendix D — Data limitations
 * Appendix E — Normative reference tables
 * References — Bibliography
 */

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

import {
  getFitnessNorms
} from "../fitness-norms.js";


/* =========================================================
   SHARED TABLE HELPERS
========================================================= */

function sectionHeading(title) {
  return `<h5>${esc(title)}</h5>`;
}

function sexLabel(sex) {
  return sex === "men" ? "Men" : "Women";
}

function formatThreshold(value) {
  if (value === null || value === undefined) {
    return "—";
  }

  return String(value);
}

function referenceTable(title, headers, rows) {
  return `
    <h5>${esc(title)}</h5>
    ${table(headers, rows)}
  `;
}


/* =========================================================
   APPENDIX E — NORMATIVE REFERENCE TABLES
========================================================= */

function shoulderReferenceTable(norms) {

  const rows = Object.entries(norms).map(
    ([ageBand, values]) => [

      ageBand,

      formatThreshold(values.men.below),
      formatThreshold(values.men.averageUpper),

      formatThreshold(values.women.below),
      formatThreshold(values.women.averageUpper)

    ]
  );

  return referenceTable(
    "E3. Shoulder mobility (cm)",
    [
      "Age band",
      "Men: Below Average below",
      "Men: Average up to",
      "Women: Below Average below",
      "Women: Average up to"
    ],
    rows
  );
}


function handgripReferenceTable(norms) {

  const rows = [];

  for (const sex of ["men", "women"]) {

    for (const entry of norms[sex]) {

      const [
        minAge,
        maxAge,
        belowLimit,
        averageLimit
      ] = entry;

      rows.push([

        sexLabel(sex),
        `${minAge}–${maxAge}`,
        formatThreshold(belowLimit),
        formatThreshold(averageLimit)

      ]);

    }

  }

  return referenceTable(
    "E4. Handgrip strength (kg)",
    [
      "Sex",
      "Age band",
      "Below Average below",
      "Average up to"
    ],
    rows
  );
}


function balanceReferenceTable(norms) {

  const rows = [];

  for (const sex of ["men", "women"]) {

    for (const entry of norms[sex]) {

      const [
        minAge,
        maxAge,
        belowLimit,
        averageLimit
      ] = entry;

      rows.push([

        sexLabel(sex),
        `${minAge}–${maxAge}`,
        formatThreshold(belowLimit),
        formatThreshold(averageLimit)

      ]);

    }

  }

  return referenceTable(
    "E5. Single-leg balance, eyes closed (seconds)",
    [
      "Sex",
      "Age band",
      "Below Average below",
      "Average up to"
    ],
    rows
  );
}


function sitStandReferenceTable(norms) {

  const rows = [];

  for (const sex of ["men", "women"]) {

    for (const entry of norms[sex]) {

      const [
        minAge,
        maxAge,
        belowLimit,
        averageLimit
      ] = entry;

      rows.push([

        sexLabel(sex),
        `${minAge}–${maxAge}`,
        formatThreshold(belowLimit),
        formatThreshold(averageLimit)

      ]);

    }

  }

  return referenceTable(
    "E6. 1-minute sit-to-stand (repetitions)",
    [
      "Sex",
      "Age band",
      "Below Average below",
      "Average up to"
    ],
    rows
  );
}


function stepTestReferenceTable(norms) {

  const rows = [];

  const categories = [
    "Very Poor",
    "Poor",
    "Below Average",
    "Average",
    "Above Average",
    "Good",
    "Excellent"
  ];

  for (const sex of ["men", "women"]) {

    for (const [ageBand, values] of Object.entries(norms[sex])) {

      for (const category of categories) {

        const match = values.find(
          item => item[2] === category
        );

        rows.push([

          sexLabel(sex),
          ageBand,
          category,

          match
            ? `${match[0]}–${match[1]}`
            : "—"

        ]);

      }

    }

  }

  return referenceTable(
    "E7. 3-minute step test recovery heart rate (bpm)",
    [
      "Sex",
      "Age band",
      "Classification",
      "Heart rate range"
    ],
    rows
  );
}


/* =========================================================
   APPENDIX E — BLOOD PRESSURE AND BODY COMPOSITION
========================================================= */

function bloodPressureReferenceTable() {

  return `
    <h5>E1. Blood pressure classification</h5>

    <p>
      Blood pressure results are classified using the adapted
      thresholds configured for this report. The categories
      below correspond to those used in the report's blood
      pressure distribution.
    </p>

    ${table(

      [
        "Category",
        "Classification"
      ],

      [

        [
          "Normal",
          "Refer to the adapted systolic and diastolic thresholds used by the report."
        ],

        [
          "High-normal",
          "Refer to the adapted systolic and diastolic thresholds used by the report."
        ],

        [
          "Grade 1 hypertension",
          "Refer to the adapted systolic and diastolic thresholds used by the report."
        ],

        [
          "Grade 2 hypertension",
          "Refer to the adapted systolic and diastolic thresholds used by the report."
        ]

      ]

    )}

    <p class="appendix-note">
      Note: The numerical blood pressure cut-offs should be
      inserted from the exact adapted thresholds used in
      assessment-analysis.js. They are not reproduced here
      because they are not defined in this appendix source.
    </p>
  `;
}


function bodyCompositionReferenceTables() {

  return `

    <h5>E2. Body composition classification</h5>

    <p><strong>Body Mass Index (BMI)</strong></p>

    ${table(

      [
        "Category",
        "BMI (kg/m²)"
      ],

      [

        [
          "Under",
          "Below 18.5"
        ],

        [
          "Normal",
          "18.5–22.9"
        ],

        [
          "Over",
          "Above 22.9"
        ]

      ]

    )}

    <p><strong>Percent Body Fat (PBF)</strong></p>

    ${table(

      [
        "Sex",
        "Under",
        "Normal",
        "Over"
      ],

      [

        [
          "Male",
          "Below 10%",
          "10–20%",
          "Above 20%"
        ],

        [
          "Female",
          "Below 18%",
          "18–28%",
          "Above 28%"
        ]

      ]

    )}

    <p class="appendix-note">
      Note: BMI and PBF classifications follow the thresholds
      specified for this report. SMM classification uses the
      supplied SMM Indicator.
    </p>

  `;
}


function appendixE() {

  const norms = getFitnessNorms();

  return `

    <h4>Appendix E. Normative reference tables</h4>

    <p>
      The following reference tables show the thresholds
      used to classify blood pressure, body composition
      and physical fitness results in this report.
    </p>

    ${bloodPressureReferenceTable()}

    ${bodyCompositionReferenceTables()}

    ${shoulderReferenceTable(norms.shoulder)}

    ${handgripReferenceTable(norms.handgrip)}

    ${balanceReferenceTable(norms.balance)}

    ${sitStandReferenceTable(norms.sitStand)}

    ${stepTestReferenceTable(norms.step)}

    <h5>Fitness classification notes</h5>

    <ul>

      <li>
        Shoulder mobility classifications are based on
        sex-specific thresholds and the closest available
        age band in the source table.
      </li>

      <li>
        Handgrip strength uses the highest recorded value
        from six attempts: three left-hand attempts and
        three right-hand attempts.
      </li>

      <li>
        Single-leg balance is assessed with eyes closed.
        Classification uses the participant's sex and
        age-specific thresholds.
      </li>

      <li>
        The 1-minute sit-to-stand classification uses
        sex-specific and age-specific thresholds.
      </li>

      <li>
        The 3-minute step test uses the recovery heart rate
        ranges listed in the source table. Where a score
        does not fall within a listed range, it is assigned
        to the closest category using the source-table
        guidance.
      </li>

      <li>
        Values outside the accepted assessment ranges
        are not classified.
      </li>

    </ul>

  `;
}


/* =========================================================
   REFERENCES
========================================================= */

function referencesSection() {

  const references = [

    "Anderer. (2025). JAMA, 334(6), 477. https://doi.org/10.1001/jama.2025.10326",

    "Bremner et al. (2020). Nutrients, 12(8), 2428. https://doi.org/10.3390/nu12082428",

    "Chang. (2024). Journal of Education, Humanities and Social Sciences, 29, 372–378. https://doi.org/10.54097/9ft7db35",

    "Ekelund et al. (2016). Lancet, 388(10051), 1302–1310. https://doi.org/10.1016/S0140-6736(16)30370-1",

    "Ford et al. (2011). Work & Stress, 25(3), 185–204.",

    "Hartanto et al. (2024). Journal of Psychosomatic Research, 178, Article 111594. https://doi.org/10.1016/j.jpsychores.2024.111594",

    "Hewett et al. (2018). Journal of Occupational Health Psychology, 23(1), 71.",

    "Artinian et al. (2010). Circulation, 122(4), 406–441. https://doi.org/10.1161/CIR.0b013e3181e8edf1",

    "Kjær et al. (2016). Normative Values for Musculoskeletal- and Neuromotor Fitness in Apparently Healthy Norwegian Adults and the Association with Obesity: A Cross-Sectional Study. BMC Sports Science, Medicine & Rehabilitation, 8, 37. https://doi.org/10.1186/s13102-016-0059-4",

    "Lee et al. (2010). International Journal of Workplace Health Management, 3(1), 58–69. https://doi.org/10.1108/17538351011031948",

    "Leon. (2016). American Journal of Lifestyle Medicine, 11(1), 4–16. https://doi.org/10.1177/1559827615589319",

    "Massy-Westropp et al. (2011). BMC Research Notes, 4, 127. https://doi.org/10.1186/1756-0500-4-127",

    "Ministry of Health. (2024). National Population Health Survey 2024 (Household Interview and Health Examination).",

    "Neshitov et al. (2023). Scientific Reports, 13(1), 15808. https://doi.org/10.1038/s41598-023-43024-x",

    "Prochaska et al. (2015). The transtheoretical model and stages of change. In K. Glanz, B. K. Rimer, & K. Viswanath (Eds.), Health behavior: Theory, research, and practice (5th ed., pp. 125–148).",

    "Silveira et al. (2021). DEMETRA: Alimentação, Nutrição & Saúde, 16, e48505. https://doi.org/10.12957/demetra.2021.48505",

    "Sport Singapore and Health Promotion Board. (2022). Singapore Physical Activity Guidelines. https://www.activesgcircle.gov.sg/campaigns/spag",

    "Strain et al. (2024). Lancet Global Health, 12(8), e1232–e1243.",

    "Strassmann et al. (2013). International Journal of Public Health, 58. https://doi.org/10.1007/s00038-013-0504-z",

    "Walsh et al. (2018). BMC Musculoskeletal Disorders, 19(1), Article 233. https://doi.org/10.1186/s12891-018-2137-0",

    "World Health Organization. (2013). A Global Brief on Hypertension.",

    "World Health Organization. (2024). Physical activity fact sheet.",

    "Yuan et al. (2013). One-legged standing with eyes closed in physical fitness testing. Chinese Journal of Tissue Engineering Research, 17, 6049–6054. https://doi.org/10.3969/j.issn.2095-4344.2013.33.023"

  ];

  return `

    <h4>References</h4>

    <ol class="appendix-references">

      ${references.map(reference => `
        <li>${esc(reference)}</li>
      `).join("")}

    </ol>

  `;
}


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

  `;


  /* ================================================
     APPENDIX E — NORMATIVE REFERENCE TABLES
  ================================================ */

  html += appendixE();


  /* ================================================
     REFERENCES
  ================================================ */

  html += referencesSection();


  html += `

    </section>

  `;


  return html;

}
