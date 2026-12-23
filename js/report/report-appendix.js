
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
   SHARED HELPERS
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

function formatNorm(value) {
  if (value === null || value === undefined) {
    return "—";
  }

  return String(value);
}


/* =========================================================
   APPENDIX E — BLOOD PRESSURE FIGURE COLOUR SCHEME
========================================================= */

const APPENDIX_COLOURS = {
  green: "#35A56B",
  orange: "#EE741D",
  amber: "#E9A23B",
  red: "#D83D35",

  header: "#D83D35",

  white: "#FFFFFF",
  text: "#333333",
  border: "#D1D5DB"
};


/* MAIN TABLE HEADERS */

const NORM_HEADER_STYLE = `
  background-color: ${APPENDIX_COLOURS.header};
  color: #FFFFFF;
  font-weight: bold;
  text-align: center;
  vertical-align: middle;
  padding: 9px 6px;
  border: 1px solid ${APPENDIX_COLOURS.border};
`;


/* AGE COLUMN — NO BLUE BACKGROUND */

const NORM_AGE_STYLE = `
  background-color: #FFFFFF;
  color: #333333;
  font-weight: bold;
  text-align: center;
  vertical-align: middle;
  padding: 7px 5px;
  border: 1px solid ${APPENDIX_COLOURS.border};
`;


/* NUMERICAL DATA CELLS */

const NORM_DATA_STYLE = `
  background-color: #FFFFFF;
  color: #333333;
  text-align: center;
  vertical-align: middle;
  padding: 7px 5px;
  border: 1px solid ${APPENDIX_COLOURS.border};
`;


/* E3–E6 FITNESS NORMS */

const NORM_CATEGORY_STYLES = {

  "Very Poor": `
    background-color: ${APPENDIX_COLOURS.red};
    color: #FFFFFF;
  `,

  "Poor": `
    background-color: ${APPENDIX_COLOURS.orange};
    color: #FFFFFF;
  `,

  "Below Average": `
    background-color: ${APPENDIX_COLOURS.red};
    color: #FFFFFF;
  `,

  "Average": `
    background-color: ${APPENDIX_COLOURS.amber};
    color: #333333;
  `,

  "Above Average": `
    background-color: ${APPENDIX_COLOURS.green};
    color: #FFFFFF;
  `,

  "Good": `
    background-color: ${APPENDIX_COLOURS.green};
    color: #FFFFFF;
  `,

  "Excellent": `
    background-color: ${APPENDIX_COLOURS.green};
    color: #FFFFFF;
  `

};


/* E7 — 3-MINUTE STEP TEST
   Below Average uses orange.
*/

const STEP_TEST_CATEGORY_STYLES = {

  ...NORM_CATEGORY_STYLES,

  "Below Average": `
    background-color: ${APPENDIX_COLOURS.orange};
    color: #FFFFFF;
  `

};


/* =========================================================
   SHARED FITNESS NORM TABLE BUILDER
========================================================= */

function groupedNormTable({
  title,
  unit,
  ageBands,
  menRows,
  womenRows,
  categories,
  note = "",
  categoryStyles = NORM_CATEGORY_STYLES
}) {

  const categoryHeaders = categories.map(category => {

    const colourStyle =
      categoryStyles[category] ||
      `
        background-color: #555555;
        color: #FFFFFF;
      `;

    return `
      <th style="
        ${colourStyle}
        font-weight: bold;
        text-align: center;
        vertical-align: middle;
        padding: 8px 5px;
        border: 1px solid #FFFFFF;
      ">
        ${esc(category)}
      </th>
    `;

  }).join("");


  const rowsHTML = ageBands.map(ageBand => {

    const men = menRows[ageBand] || {};
    const women = womenRows[ageBand] || {};

    const menCells = categories.map(category => `
      <td style="${NORM_DATA_STYLE}">
        ${formatNorm(men[category])}
      </td>
    `).join("");

    const womenCells = categories.map(category => `
      <td style="${NORM_DATA_STYLE}">
        ${formatNorm(women[category])}
      </td>
    `).join("");

    return `
      <tr>

        <th style="${NORM_AGE_STYLE}">
          ${esc(ageBand)}
        </th>

        ${menCells}

        ${womenCells}

      </tr>
    `;

  }).join("");


  return `

    <div class="norm-table-section docx-page-break-before">

      <h5>${esc(title)}</h5>

      <div class="norm-table-wrapper">

        <table
          class="norm-reference-table fitness-reference-table"
          style="
            width: 100%;
            border-collapse: collapse;
            table-layout: auto;
            font-size: 10pt;
          "
        >

          <thead>

            <tr>

              <th
                rowspan="3"
                style="${NORM_HEADER_STYLE}"
              >
                Age
              </th>

              <th
                colspan="${categories.length * 2}"
                style="${NORM_HEADER_STYLE}"
              >
                ${esc(title.replace(/^E\d+\.\s*/, ""))}
                ${unit ? ` (${esc(unit)})` : ""}
              </th>

            </tr>

            <tr>

              <th
                colspan="${categories.length}"
                style="${NORM_HEADER_STYLE}"
              >
                Men
              </th>

              <th
                colspan="${categories.length}"
                style="${NORM_HEADER_STYLE}"
              >
                Women
              </th>

            </tr>

            <tr>

              ${categoryHeaders}
              ${categoryHeaders}

            </tr>

          </thead>

          <tbody>
            ${rowsHTML}
          </tbody>

        </table>

      </div>

      ${note ? `
        <p class="norm-table-note">
          ${note}
        </p>
      ` : ""}

    </div>

  `;
}


/* =========================================================
   E1 — BLOOD PRESSURE CLASSIFICATION
========================================================= */

function bloodPressureReferenceTable() {

  const categoryStyles = {

    normal: `
      background-color: ${APPENDIX_COLOURS.green};
      color: #FFFFFF;
      font-weight: bold;
    `,

    highNormal: `
      background-color: ${APPENDIX_COLOURS.amber};
      color: #333333;
      font-weight: bold;
    `,

    grade1: `
      background-color: ${APPENDIX_COLOURS.orange};
      color: #FFFFFF;
      font-weight: bold;
    `,

    grade2: `
      background-color: ${APPENDIX_COLOURS.red};
      color: #FFFFFF;
      font-weight: bold;
    `

  };

  return `

    <div class="norm-table-section">

      <h5>E1. Blood pressure classification</h5>

      <div class="norm-table-wrapper">

        <table
          class="norm-reference-table bp-reference-table"
          style="
            width: 100%;
            border-collapse: collapse;
            font-size: 10pt;
          "
        >

          <thead>

            <tr>
              <th colspan="3" style="${NORM_HEADER_STYLE}">
                Blood Pressure Classification (mmHg)
              </th>
            </tr>

            <tr>
              <th style="${NORM_HEADER_STYLE}">
                Category
              </th>

              <th style="${NORM_HEADER_STYLE}">
                Systolic Blood Pressure
              </th>

              <th style="${NORM_HEADER_STYLE}">
                Diastolic Blood Pressure
              </th>
            </tr>

          </thead>

          <tbody>

            <tr>

              <th style="
                ${categoryStyles.normal}
                padding: 8px;
                border: 1px solid #D1D5DB;
              ">
                Normal
              </th>

              <td style="${NORM_DATA_STYLE}">
                &lt;130
              </td>

              <td style="${NORM_DATA_STYLE}">
                &lt;85
              </td>

            </tr>

            <tr>

              <th style="
                ${categoryStyles.highNormal}
                padding: 8px;
                border: 1px solid #D1D5DB;
              ">
                High-normal
              </th>

              <td style="${NORM_DATA_STYLE}">
                130–139
              </td>

              <td style="${NORM_DATA_STYLE}">
                85–89
              </td>

            </tr>

            <tr>

              <th style="
                ${categoryStyles.grade1}
                padding: 8px;
                border: 1px solid #D1D5DB;
              ">
                Grade 1 hypertension
              </th>

              <td style="${NORM_DATA_STYLE}">
                140–159
              </td>

              <td style="${NORM_DATA_STYLE}">
                90–99
              </td>

            </tr>

            <tr>

              <th style="
                ${categoryStyles.grade2}
                padding: 8px;
                border: 1px solid #D1D5DB;
              ">
                Grade 2 hypertension
              </th>

              <td style="${NORM_DATA_STYLE}">
                ≥160
              </td>

              <td style="${NORM_DATA_STYLE}">
                ≥100
              </td>

            </tr>

          </tbody>

        </table>

      </div>

      <p class="norm-table-note">
        Note: Systolic and diastolic blood pressure are
        classified independently. Where the two readings
        fall into different categories, the more severe
        category determines the participant's final
        classification.
      </p>

    </div>

  `;
}


/* =========================================================
   E2 — BODY COMPOSITION CLASSIFICATION
========================================================= */

function bodyCompositionReferenceTables() {

  const categoryStyles = {

    under: `
      background-color: ${APPENDIX_COLOURS.orange};
      color: #FFFFFF;
      font-weight: bold;
    `,

    normal: `
      background-color: ${APPENDIX_COLOURS.green};
      color: #FFFFFF;
      font-weight: bold;
    `,

    over: `
      background-color: ${APPENDIX_COLOURS.orange};
      color: #FFFFFF;
      font-weight: bold;
    `,

    obese: `
      background-color: ${APPENDIX_COLOURS.red};
      color: #FFFFFF;
      font-weight: bold;
    `

  };

  const headerStyle = NORM_HEADER_STYLE;

  const cellStyle = `
    padding: 8px;
    border: 1px solid ${APPENDIX_COLOURS.border};
    text-align: center;
    color: #333333;
    background-color: #FFFFFF;
  `;

  const sexStyle = `
    background-color: #FFFFFF;
    color: #333333;
    font-weight: bold;
    text-align: center;
    padding: 8px;
    border: 1px solid ${APPENDIX_COLOURS.border};
  `;

  return `

    <div class="norm-table-section">

      <h5>E2. Body composition classification</h5>

      <h6>Body Mass Index (BMI)</h6>

      <div class="norm-table-wrapper">

        <table
          class="norm-reference-table body-composition-table"
          style="
            width: 100%;
            border-collapse: collapse;
            font-size: 10pt;
          "
        >

          <thead>

            <tr>
              <th style="${headerStyle}">
                Classification
              </th>

              <th style="${headerStyle}">
                BMI (kg/m²)
              </th>
            </tr>

          </thead>

          <tbody>

            <tr>
              <th style="${categoryStyles.under} padding: 8px; border: 1px solid ${APPENDIX_COLOURS.border};">
                Underweight
              </th>

              <td style="${cellStyle}">
                Below 18.5
              </td>
            </tr>

            <tr>
              <th style="${categoryStyles.normal} padding: 8px; border: 1px solid ${APPENDIX_COLOURS.border};">
                Normal weight
              </th>

              <td style="${cellStyle}">
                18.5–24.9
              </td>
            </tr>

            <tr>
              <th style="${categoryStyles.over} padding: 8px; border: 1px solid ${APPENDIX_COLOURS.border};">
                Overweight
              </th>

              <td style="${cellStyle}">
                25.0–29.9
              </td>
            </tr>

            <tr>
              <th style="${categoryStyles.obese} padding: 8px; border: 1px solid ${APPENDIX_COLOURS.border};">
                Obese
              </th>

              <td style="${cellStyle}">
                ≥30.0
              </td>
            </tr>

          </tbody>

        </table>

      </div>

      <div class="appendix-table-spacer"></div>

      <h6>Percent Body Fat (PBF)</h6>

      <div class="norm-table-wrapper">

        <table
          class="norm-reference-table body-composition-table pbf-reference-table"
          style="
            width: 100%;
            border-collapse: collapse;
            font-size: 10pt;
          "
        >

          <thead>

            <tr>
              <th style="${headerStyle}">Sex</th>
              <th style="${headerStyle}">Under</th>
              <th style="${headerStyle}">Normal</th>
              <th style="${headerStyle}">Over</th>
            </tr>

          </thead>

          <tbody>

            <tr>

              <th style="${sexStyle}">
                Male
              </th>

              <td style="${categoryStyles.under} padding: 8px; border: 1px solid ${APPENDIX_COLOURS.border};">
                Below 10%
              </td>

              <td style="${categoryStyles.normal} padding: 8px; border: 1px solid ${APPENDIX_COLOURS.border};">
                10–20%
              </td>

              <td style="${categoryStyles.over} padding: 8px; border: 1px solid ${APPENDIX_COLOURS.border};">
                Above 20%
              </td>

            </tr>

            <tr>

              <th style="${sexStyle}">
                Female
              </th>

              <td style="${categoryStyles.under} padding: 8px; border: 1px solid ${APPENDIX_COLOURS.border};">
                Below 18%
              </td>

              <td style="${categoryStyles.normal} padding: 8px; border: 1px solid ${APPENDIX_COLOURS.border};">
                18–28%
              </td>

              <td style="${categoryStyles.over} padding: 8px; border: 1px solid ${APPENDIX_COLOURS.border};">
                Above 28%
              </td>

            </tr>

          </tbody>

        </table>

      </div>

    </div>

  `;
}


/* =========================================================
   E3 — SHOULDER MOBILITY
========================================================= */

function shoulderReferenceTable(norms) {

  const ageBands = Object.keys(norms);

  const menRows = {};
  const womenRows = {};

  for (const ageBand of ageBands) {

    const men = norms[ageBand].men;
    const women = norms[ageBand].women;

    menRows[ageBand] = {

      "Below Average":
        `<${formatNorm(men.below)}`,

      "Average":
        `${formatNorm(men.below)}–${formatNorm(men.averageUpper)}`,

      "Above Average":
        `>${formatNorm(men.averageUpper)}`

    };

    womenRows[ageBand] = {

      "Below Average":
        `<${formatNorm(women.below)}`,

      "Average":
        `${formatNorm(women.below)}–${formatNorm(women.averageUpper)}`,

      "Above Average":
        `>${formatNorm(women.averageUpper)}`

    };

  }

  return groupedNormTable({

    title: "E3. Shoulder Mobility",
    unit: "cm",

    ageBands,
    menRows,
    womenRows,

    categories: [
      "Below Average",
      "Average",
      "Above Average"
    ],

    note: `
      Note: Adapted norms categorise values below the
      25th percentile as below average, values between
      the 25th and 75th percentile as average, and values
      above the 75th percentile as above average.
      Upper-end values are rounded to the nearest whole
      number in the source. For individuals outside the
      listed age groups, normative data from the closest
      age group are used.
    `

  });

}


/* =========================================================
   E4 — HANDGRIP STRENGTH
========================================================= */

function handgripReferenceTable(norms) {

  const ageBands = norms.men.map(row =>
    `${row[0]}–${row[1]}`
  );

  const menRows = {};
  const womenRows = {};

  for (const row of norms.men) {

    const [min, max, below, average] = row;
    const ageBand = `${min}–${max}`;

    menRows[ageBand] = {

      "Below Average":
        `<${formatNorm(below)}`,

      "Average":
        `${formatNorm(below)}–${formatNorm(average)}`,

      "Above Average":
        `>${formatNorm(average)}`

    };

  }

  for (const row of norms.women) {

    const [min, max, below, average] = row;
    const ageBand = `${min}–${max}`;

    womenRows[ageBand] = {

      "Below Average":
        `<${formatNorm(below)}`,

      "Average":
        `${formatNorm(below)}–${formatNorm(average)}`,

      "Above Average":
        `>${formatNorm(average)}`

    };

  }

  return groupedNormTable({

    title: "E4. Handgrip Strength",
    unit: "kg",

    ageBands,
    menRows,
    womenRows,

    categories: [
      "Below Average",
      "Average",
      "Above Average"
    ],

    note: `
      Note: Adapted norms do not include age groups below
      20 years. Handgrip strength uses the highest recorded
      value from six attempts: three left-hand attempts and
      three right-hand attempts. For individuals outside
      the listed age groups, normative data from the closest
      age group are used.
    `

  });

}


/* =========================================================
   E5 — SINGLE-LEG BALANCE, EYES CLOSED
========================================================= */

function balanceReferenceTable(norms) {

  const ageBands = norms.men.map(row =>
    `${row[0]}–${row[1]}`
  );

  const menRows = {};
  const womenRows = {};

  for (const row of norms.men) {

    const [min, max, below, average] = row;
    const ageBand = `${min}–${max}`;

    menRows[ageBand] = {

      "Below Average":
        `<${formatNorm(below)}`,

      "Average":
        `${formatNorm(below)}–${formatNorm(average)}`,

      "Above Average":
        `>${formatNorm(average)}`

    };

  }

  for (const row of norms.women) {

    const [min, max, below, average] = row;
    const ageBand = `${min}–${max}`;

    womenRows[ageBand] = {

      "Below Average":
        `<${formatNorm(below)}`,

      "Average":
        `${formatNorm(below)}–${formatNorm(average)}`,

      "Above Average":
        `>${formatNorm(average)}`

    };

  }

  return groupedNormTable({

    title: "E5. Single Leg Balance",
    unit: "seconds",

    ageBands,
    menRows,
    womenRows,

    categories: [
      "Below Average",
      "Average",
      "Above Average"
    ],

    note: `
      Note: Adapted norms categorise values in the
      three-point range as average, with values below
      that range categorised as below average and values
      above as above average. For individuals outside
      the listed age groups, normative data from the
      closest age group are used.
    `

  });

}


/* =========================================================
   E6 — 1-MINUTE SIT-TO-STAND
========================================================= */

function sitStandReferenceTable(norms) {

  const ageBands = norms.men.map(row =>
    `${row[0]}–${row[1]}`
  );

  const menRows = {};
  const womenRows = {};

  for (const row of norms.men) {

    const [min, max, below, average] = row;
    const ageBand = `${min}–${max}`;

    menRows[ageBand] = {

      "Below Average":
        `<${formatNorm(below)}`,

      "Average":
        `${formatNorm(below)}–${formatNorm(average)}`,

      "Above Average":
        `>${formatNorm(average)}`

    };

  }

  for (const row of norms.women) {

    const [min, max, below, average] = row;
    const ageBand = `${min}–${max}`;

    womenRows[ageBand] = {

      "Below Average":
        `<${formatNorm(below)}`,

      "Average":
        `${formatNorm(below)}–${formatNorm(average)}`,

      "Above Average":
        `>${formatNorm(average)}`

    };

  }

  return groupedNormTable({

    title: "E6. Sit to Stand",
    unit: "repetitions",

    ageBands,
    menRows,
    womenRows,

    categories: [
      "Below Average",
      "Average",
      "Above Average"
    ],

    note: `
      Note: Adapted norms categorise values below the
      25th percentile as below average, values between
      the 25th and 75th percentile as average, and values
      above the 75th percentile as above average.
      For individuals outside the listed age groups,
      normative data from the closest age group are used.
    `

  });

}


/* =========================================================
   E7 — 3-MINUTE STEP TEST
========================================================= */

function stepTestReferenceTable(norms) {

  const categories = [
    "Very Poor",
    "Poor",
    "Below Average",
    "Average",
    "Above Average",
    "Good",
    "Excellent"
  ];

  const ageBands = Object.keys(norms.men);

  const menRows = {};
  const womenRows = {};

  function getCategoryRanges(values) {

    const result = {};

    for (const category of categories) {

      const match = values.find(
        item => item[2] === category
      );

      result[category] = match
        ? `${match[0]}–${match[1]}`
        : "—";

    }

    return result;
  }


  for (const ageBand of ageBands) {

    menRows[ageBand] = getCategoryRanges(
      norms.men[ageBand] || []
    );

    womenRows[ageBand] = getCategoryRanges(
      norms.women[ageBand] || []
    );

  }


  return groupedNormTable({

    title: "E7. 3 Minute Step Test",
    unit: "bpm",

    ageBands,
    menRows,
    womenRows,

    categories,

    note: `
      Note: For analysis, values that do not belong to
      any category are assigned to the closest category.
      If a value is exactly between two categories, the
      lower category is used. For individuals outside
      the listed age groups, normative data from the
      closest age group are used.
    `,

    // E7 exception: Below Average is orange.
    categoryStyles: STEP_TEST_CATEGORY_STYLES

  });

}


/* =========================================================
   APPENDIX E — MAIN BUILDER
========================================================= */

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

    <h4 class="docx-page-break-before">References</h4>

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
     APPENDIX D — METHODOLOGY AND DATA LIMITATIONS
  ================================================ */

  html += `

    <h4>Appendix D. Methodology and Data Limitations</h4>

    <h5>Body Composition</h5>

    <p>
      BMI categories follow the following classification:
      underweight (&lt;18.5 kg/m²), normal weight
      (18.5–24.9 kg/m²), overweight (25.0–29.9 kg/m²)
      and obese (≥30.0 kg/m²). PBF categories use male
      10–20% and female 18–28%. SMM uses the supplied
      SMM Indicator. Sedentary categories are low
      &lt;6 hours, moderate 6–8 hours inclusive and high
      &gt;8 hours per day. Percentages exclude missing
      and unclassifiable responses.
    </p>

    <h5>Blood Pressure</h5>

    <p>
      Blood pressure categories are calculated only for
      participants who indicated that they completed the
      blood pressure test and have valid systolic and
      diastolic readings. Blood pressure data were reviewed
      to remove clearly implausible systolic and diastolic
      values suggestive of measurement or data-entry errors;
      specifically, systolic blood pressure values below
      80 mmHg or above 240 mmHg and diastolic blood pressure
      values below 50 mmHg or above 140 mmHg were excluded.
      No clinical thresholds were applied.
    </p>

    <h5>Single Leg Balance</h5>

    <p>
      Single-leg balance (eyes closed) results were included
      if values were non-missing and physiologically
      plausible (≥0 seconds). No upper limit was imposed
      due to the absence of a protocol-defined maximum
      duration.
    </p>

    <h5>Shoulder Mobility</h5>

    <p>
      Shoulder mobility (back scratch test) results were
      included if values fell within a physiologically
      plausible range (–50 to +30 cm). Records with missing
      or implausible values were excluded from analysis.
    </p>

    <h5>Handgrip Strength</h5>

    <p>
      Handgrip strength results were included if values
      fell within a physiologically plausible range
      (5–90 kg). Records with missing or implausible values
      were excluded from analysis.
    </p>

    <h5>Sit to Stand</h5>

    <p>
      1-Minute Sit-to-Stand results were included if
      repetition counts fell within a physiologically
      plausible range (5–90 repetitions).
    </p>

    <h5>3MST</h5>

    <p>
      3-Minute Step Test results were included only if
      post-test heart rate values fell within a
      physiologically plausible range (60–220 bpm).
      Records with missing or implausible values were
      excluded from analysis.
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
