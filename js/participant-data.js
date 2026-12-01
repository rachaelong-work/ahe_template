/**
 * AHE Corporate Health & Fitness Report Generator
 *
 * Complete CSV import and participant data module.
 *
 * Supports:
 * - Tableau CSV exports with metadata rows before the headers
 * - Automatic field detection using the actual survey question headers
 * - Agency detection using the Agency, Ministry / Organ of State
 *   and Statutory Board columns
 * - Age group calculation from Birth Year
 * - Blood pressure, BMI, PBF and sedentary classifications
 * - Original survey response preservation for lifestyle analysis
 * - Manual participant entry and sample data
 *
 * Participant names and email addresses are deliberately not imported.
 */

import { $, parseCSV } from "./utils.js";

/* =========================================================
   1. REPORT FIELDS
========================================================= */

export const FIELDS = [
  {
    id: "agency",
    label: "Agency",
    type: "text",
    aliases: ["agency name", "organisation", "organization"]
  },
  {
    id: "id",
    label: "Participant ID",
    type: "text",
    aliases: ["response id", "participant id", "staff id"]
  },
  {
    id: "age",
    label: "Age group",
    type: "text",
    aliases: ["age group", "age band", "age category"]
  },
  {
    id: "sex",
    label: "Sex",
    type: "text",
    aliases: ["sex", "gender"]
  },
  {
    id: "designation",
    label: "Designation",
    type: "text",
    aliases: [
      "do you manage a team in your course of work?",
      "management status",
      "management"
    ]
  },
  {
    id: "bmi",
    label: "BMI (kg/m²)",
    type: "number",
    aliases: [
      "body mass index (kg/m^2)",
      "body mass index (kg/m²)",
      "body mass index",
      "bmi"
    ]
  },
  {
    id: "fat",
    label: "Percentage body fat (PBF)",
    type: "number",
    aliases: [
      "percentage body fat (%)",
      "percentage body fat",
      "body fat percentage",
      "pbf"
    ]
  },
  {
    id: "smm",
    label: "Skeletal muscle mass (kg)",
    type: "number",
    aliases: [
      "skeletal muscle mass (kg)",
      "skeletal muscle mass",
      "smm"
    ]
  },
  {
    id: "smmCat",
    label: "SMM indicator",
    type: "text",
    aliases: [
      "smm indicator",
      "smm category",
      "skeletal muscle category"
    ]
  },
  {
    id: "bpComplete",
    label: "Completed blood pressure test?",
    type: "text",
    aliases: [
      "did you complete the blood pressure test?"
    ]
  },
  {
    id: "bpCategory",
    label: "Blood pressure category",
    type: "text",
    aliases: ["blood pressure category", "bp category"]
  },
  {
    id: "sbp",
    label: "Systolic BP (mmHg)",
    type: "number",
    aliases: [
      "systolic blood pressure (mmhg)",
      "systolic blood pressure",
      "sbp"
    ]
  },
  {
    id: "dbp",
    label: "Diastolic BP (mmHg)",
    type: "number",
    aliases: [
      "diastolic blood pressure (mmhg)",
      "diastolic blood pressure",
      "dbp"
    ]
  },
  {
    id: "bal",
    label: "Single-leg balance (seconds)",
    type: "number",
    aliases: [
      "single leg balance (seconds)",
      "single leg balance",
      "single-leg balance",
      "balance"
    ]
  },
  {
    id: "shoulder",
    label: "Shoulder mobility average (cm)",
    type: "number",
    aliases: [
      "shoulder mobility",
      "shoulder mobility cm",
      "back scratch"
    ]
  },
  {
    id: "grip",
    label: "Handgrip strength (kg)",
    type: "number",
    aliases: [
      "handgrip strength (kg)",
      "handgrip strength",
      "hand grip",
      "grip strength"
    ]
  },
  {
    id: "sitStand",
    label: "Sit-to-Stand (repetitions)",
    type: "number",
    aliases: [
      "sit-to-stand (reps)",
      "sit to stand",
      "sit-to-stand",
      "sit stand reps"
    ]
  },
  {
    id: "stepHR",
    label: "3-Minute Step Test recovery HR (bpm)",
    type: "number",
    aliases: [
      "3-minute step test (bpm)",
      "3 minute step test (bpm)",
      "3-minute step test",
      "3 minute step test",
      "step recovery hr"
    ]
  },
  {
    id: "fitnessCat",
    label: "Fitness performance category",
    type: "text",
    aliases: [
      "fitness category",
      "fitness performance category"
    ]
  },
  {
    id: "aerobic",
    label: "Aerobic activity response",
    type: "text",
    aliases: [
      "during a typical week how many minutes of moderate to vigorous intensity aerobic physical activity do you do?",
      "aerobic activity"
    ]
  },
  {
    id: "aerobicCat",
    label: "Aerobic activity category",
    type: "text",
    aliases: ["aerobic category"]
  },
  {
    id: "strengthDays",
    label: "Muscle-strengthening activity response",
    type: "text",
    aliases: [
      "on average how many days per week do you engage in muscle strengthening activities at moderate to vigorous intensity?",
      "strength training days",
      "strength days"
    ]
  },
  {
    id: "strengthCat",
    label: "Muscle-strengthening category",
    type: "text",
    aliases: ["strength category"]
  },
  {
    id: "healthyChoices",
    label: "Healthier meals and beverages response",
    type: "text",
    aliases: [
      "during a typical week how often do you try to choose healthier meal and beverage options?",
      "healthier choices",
      "healthy food choices"
    ]
  },
  {
    id: "healthyCat",
    label: "Healthier choices category",
    type: "text",
    aliases: ["healthier choices category"]
  },
  {
    id: "sedentary",
    label: "Sedentary time (hours/day)",
    type: "number",
    aliases: [
      "on a typical day how much time do you usually spend sitting lying or reclining during waking hours hours minutes",
      "sedentary hours",
      "sitting hours"
    ]
  },
  {
    id: "sedentaryCat",
    label: "Sedentary behaviour category",
    type: "text",
    aliases: [
      "sedentary category",
      "sedentary behaviour category",
      "sedentary behavior category"
    ]
  },
  {
    id: "readiness",
    label: "Readiness to change",
    type: "text",
    aliases: [
      "how ready are you to make changes in your life to improve and or maintain your health and well being?",
      "readiness stage",
      "readiness to change"
    ]
  },
  {
    id: "perHealth",
    label: "Perception: health and well-being",
    type: "number",
    aliases: [
      "in general how would you rate your health and well being?",
      "health and well being"
    ]
  },
  {
    id: "perActive",
    label: "Perception: sport to stay active",
    type: "number",
    aliases: [
      "how likely are you to choose sport as a way to stay active get fitter?",
      "sport to stay active"
    ]
  },
  {
    id: "perSocial",
    label: "Perception: social connectedness",
    type: "number",
    aliases: [
      "on a typical day to what extent do you feel socially connected to your colleagues?",
      "to what extent do you feel socially connected to your colleagues?",
      "social connectedness"
    ]
  },
  {
    id: "perProductivity",
    label: "Perception: productivity",
    type: "number",
    aliases: [
      "on a typical day how productive do you feel?",
      "productivity"
    ]
  },
  {
    id: "perLeadership",
    label: "Perception: leadership support",
    type: "number",
    aliases: [
      "to what extent do you feel supported by your leaders in your personal health and well being?",
      "leadership support"
    ]
  }
];

/* =========================================================
   2. INTERNAL STATE
========================================================= */

let rawHeaders = [];
let rawRows = [];
let mapping = {};
let importedRecords = [];

/*
 * These are supplementary Tableau fields.
 * They are not shown as participant data fields.
 */
const EXTRA_FIELDS = {
  ministry: [
    "Ministry / Organ of State"
  ],
  statutory: [
    "Statutory Board"
  ],
  birthYear: [
    "Birth Year"
  ],
  shoulderLeft: [
    "Left Shoulder Mobility (cm)"
  ],
  shoulderRight: [
    "Right Shoulder Mobility (cm)"
  ]
};

/* =========================================================
   3. HEADER NORMALISATION
========================================================= */

function normalise(value) {
  return String(value ?? "")
    .replace(/^\uFEFF/, "")
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

/**
 * Find a CSV header using exact normalised matching first,
 * followed by a cautious partial match.
 */
function findHeader(headers, candidates) {
  const wanted = candidates
    .map(normalise)
    .filter(Boolean);

  const normalisedHeaders = headers.map(normalise);

  let index = normalisedHeaders.findIndex(header =>
    wanted.includes(header)
  );

  if (index >= 0) {
    return headers[index];
  }

  index = normalisedHeaders.findIndex(header =>
    header.length >= 8 &&
    wanted.some(candidate =>
      candidate.length >= 18 &&
      (
        header.includes(candidate) ||
        (candidate.length >= 18 && candidate.includes(header))
      )
    )
  );

  return index >= 0 ? headers[index] : "";
}

/**
 * Automatically identify the Tableau columns.
 */
function guessMapping(headers) {
  const result = {};

  FIELDS.forEach(field => {
    const candidates = [
      field.label,
      ...(field.aliases || [])
    ];

    result[field.id] = findHeader(headers, candidates);
  });

  /*
   * Exact Tableau agency fields.
   *
   * Agency = agency type
   * Ministry / Organ of State = ministry name
   * Statutory Board = statutory board name
   */
  result.agencyType = findHeader(headers, [
    "Agency"
  ]);

  result.ministry = findHeader(
    headers,
    EXTRA_FIELDS.ministry
  );

  result.statutory = findHeader(
    headers,
    EXTRA_FIELDS.statutory
  );

  result.birthYear = findHeader(
    headers,
    EXTRA_FIELDS.birthYear
  );

  result.shoulderLeft = findHeader(
    headers,
    EXTRA_FIELDS.shoulderLeft
  );

  result.shoulderRight = findHeader(
    headers,
    EXTRA_FIELDS.shoulderRight
  );

  /*
   * The CSV's actual survey headers are used here.
   * Response ID is the first column in the Tableau data.
   */
  result.id = findHeader(headers, [
    "Response ID"
  ]);

  result.sex = findHeader(headers, [
    "Sex"
  ]);

  result.designation = findHeader(headers, [
    "Do you manage a team in your course of work?"
  ]);

  result.bmi = findHeader(headers, [
    "Body Mass Index (kg/m^2)",
    "Body Mass Index (kg/m²)"
  ]);

  result.fat = findHeader(headers, [
    "Percentage Body Fat (%)"
  ]);

  result.smm = findHeader(headers, [
    "Skeletal Muscle Mass (kg)"
  ]);

  result.smmCat = findHeader(headers, [
    "SMM Indicator"
  ]);

  result.bpComplete = findHeader(headers, [
    "Did you complete the Blood Pressure test?"
  ]);

  result.sbp = findHeader(headers, [
    "Systolic Blood Pressure (mmHg)"
  ]);

  result.dbp = findHeader(headers, [
    "Diastolic Blood Pressure (mmHg)"
  ]);

  result.sitStand = findHeader(headers, [
    "Sit-to-Stand (reps)"
  ]);

  result.grip = findHeader(headers, [
    "Handgrip Strength (kg)"
  ]);

  result.bal = findHeader(headers, [
    "Single Leg Balance (seconds)"
  ]);

  result.stepHR = findHeader(headers, [
    "3-Minute Step Test (bpm)",
    "3 Minute Step Test (bpm)"
  ]);

  result.aerobic = findHeader(headers, [
    "During a typical week, how many minutes of moderate- to vigorous-intensity aerobic physical activity do you do?"
  ]);

  result.strengthDays = findHeader(headers, [
    "On average, how many days per week do you engage in muscle-strengthening activities at moderate to vigorous intensity?"
  ]);

  result.healthyChoices = findHeader(headers, [
    "During a typical week, how often do you try to choose healthier meal and beverage options?"
  ]);

  result.sedentary = findHeader(headers, [
    "On a typical day, how much time do you usually spend sitting, lying or reclining during waking hours? (Hours, Minutes)"
  ]);

  result.readiness = findHeader(headers, [
    "How ready are you to make changes in your life to improve and/or maintain your health and well-being?"
  ]);

  result.perHealth = findHeader(headers, [
    "In general, how would you rate your health and well-being?"
  ]);

  result.perActive = findHeader(headers, [
    "How likely are you to choose sport as a way to stay active/get fitter?"
  ]);

  result.perProductivity = findHeader(headers, [
    "On a typical day, how productive do you feel?"
  ]);

  result.perSocial = findHeader(headers, [
    "On a typical day, to what extent do you feel socially connected to your colleagues?",
    "To what extent do you feel socially connected to your colleagues?"
  ]);

  result.perLeadership = findHeader(headers, [
    "To what extent do you feel supported by your leaders in your personal health and well-being?"
  ]);

  return result;
}

/* =========================================================
   4. CSV MAPPING DISPLAY
========================================================= */

/**
 * The Tableau CSV has a fixed structure, so mapping is automatic.
 * Keep this exported function because app.js calls it.
 */


export function renderMapping(headers, initial = {}) {
  rawHeaders = headers;

  mapping = {
    ...guessMapping(headers),
    ...initial
  };

  const root = $("columnMapping");

  if (!root) {
    console.warn("Column mapping container not found.");
    return;
  }

  root.replaceChildren();
  root.hidden = false;

  const heading = document.createElement("h3");
  heading.textContent = "CSV Field Mapping";

  const description = document.createElement("p");
  description.textContent =
    "Check that each detected CSV column is matched to the correct report field.";

  const wrapper = document.createElement("div");
  wrapper.className = "mapping-table-wrapper";

  const table = document.createElement("table");
  table.className = "mapping-table";

  const thead = document.createElement("thead");
  const headerRow = document.createElement("tr");

  ["Report field", "CSV column"].forEach(label => {
    const th = document.createElement("th");
    th.textContent = label;
    headerRow.appendChild(th);
  });

  thead.appendChild(headerRow);

  const tbody = document.createElement("tbody");

  FIELDS.forEach(field => {
    const row = document.createElement("tr");

    const fieldCell = document.createElement("td");
    fieldCell.textContent = field.label;

    const selectCell = document.createElement("td");
    const select = document.createElement("select");

    const emptyOption = document.createElement("option");
    emptyOption.value = "";
    emptyOption.textContent = "-- Not mapped --";
    select.appendChild(emptyOption);

    headers.forEach(header => {
      const option = document.createElement("option");

      // Store the actual header name, not its index.
      option.value = header;
      option.textContent = header;

      if (mapping[field.id] === header) {
        option.selected = true;
      }

      select.appendChild(option);
    });

    select.addEventListener("change", () => {
      mapping[field.id] = select.value || "";
    });

    selectCell.appendChild(select);
    row.appendChild(fieldCell);
    row.appendChild(selectCell);
    tbody.appendChild(row);
  });

  table.appendChild(thead);
  table.appendChild(tbody);
  wrapper.appendChild(table);

  root.appendChild(heading);
  root.appendChild(description);
  root.appendChild(wrapper);
}


/* =========================================================
   5. BASIC VALUE CONVERSION
========================================================= */


function parseNumeric(value) {
  if (value === null || value === undefined) {
    return null;
  }

  let text = String(value)
    .replace(/[\u00A0\u202F]/g, " ")
    .replace(/[−–—]/g, "-")
    .replace(/,/g, "")
    .replace(/%/g, "")
    .trim();

  if (
    !text ||
    /^(n\/a|na|none|null|missing|-)$/i.test(text)
  ) {
    return null;
  }

  const match = text.match(/-?\d+(?:\.\d+)?/);

  if (!match) {
    return null;
  }

  const number = Number(match[0]);

  return Number.isFinite(number) ? number : null;
}


/**
 * Parse Tableau's sedentary response.
 *
 * Example:
 * "6;0" = 6 hours
 * "6;30" = 6.5 hours
 */
function parseSedentary(value) {
  const text = String(value ?? "")
    .trim()
    .toLowerCase();

  if (!text) return null;

  /*
   * Format: 6 hours 30 minutes
   */
  let match = text.match(
    /(\d+(?:\.\d+)?)\s*(?:hours?|hrs?|h)\D*(\d+(?:\.\d+)?)\s*(?:minutes?|mins?|m)?/
  );

  if (match) {
    return Number(match[1]) +
      Number(match[2]) / 60;
  }

  /*
   * Format: 6;30 or 6,30
   */
  match = text.match(
    /^\s*(\d+)\s*[;,]\s*(\d+)\s*$/
  );

  if (match) {
    return Number(match[1]) +
      Number(match[2]) / 60;
  }

  /*
   * Format: 6 hours
   */
  match = text.match(
    /^\s*(\d+(?:\.\d+)?)\s*(?:hours?|hrs?|h)\s*$/
  );

  if (match) {
    return Number(match[1]);
  }

  return parseNumeric(text);
}

function getValue(row, header) {
  if (!header) return null;

  const index = rawHeaders.indexOf(header);

  return index >= 0
    ? (row[index] ?? null)
    : null;
}

function cleanText(value) {
  const text = String(value ?? "").trim();

  return text || null;
}

/* =========================================================
   6. DEMOGRAPHIC CLASSIFICATION
========================================================= */

function managementLabel(value) {
  const answer = normalise(value);

  if (["yes", "y", "true", "1"].includes(answer)) {
    return "Management";
  }

  if (["no", "n", "false", "0"].includes(answer)) {
    return "Non-management";
  }

  if (!answer) return null;

  return String(value).trim();
}

function ageGroupFromBirthYear(value, assessmentYear = 2026) {
  const birthYear = parseNumeric(value);

  if (
    birthYear === null ||
    birthYear < 1900 ||
    birthYear > assessmentYear
  ) {
    return null;
  }

  const age = assessmentYear - birthYear;

  if (age < 30) return "Under 30";
  if (age < 40) return "30–39";
  if (age < 50) return "40–49";
  if (age < 60) return "50–59";

  return "60+";
}

/* =========================================================
   7. BLOOD PRESSURE CLASSIFICATION
========================================================= */

/**
 * Adapted blood pressure categories supplied for this report:
 *
 * Normal:
 *   Systolic <130 AND diastolic <85
 *
 * High-normal:
 *   Systolic 130–139 OR diastolic 85–89
 *
 * Grade 1 hypertension:
 *   Systolic 140–159 OR diastolic 90–99
 *
 * Grade 2 hypertension:
 *   Systolic >=160 OR diastolic >=100
 *
 * The more severe of the two readings determines the category.
 *
 * Valid readings are accepted unless the completion answer
 * explicitly says "No".
 */

function explicitlyNo(value) {
  return ["no", "n", "false", "0"].includes(
    normalise(value)
  );
}


/* =========================================================
   7. BLOOD PRESSURE CLASSIFICATION
========================================================= */

function bpCategory(sbp, dbp) {
  if (
    sbp === null ||
    dbp === null ||
    !Number.isFinite(sbp) ||
    !Number.isFinite(dbp) ||
    sbp <= 0 ||
    dbp <= 0
  ) {
    return null;
  }

  const systolicLevel =
    sbp >= 160 ? 3 :
    sbp >= 140 ? 2 :
    sbp >= 130 ? 1 :
    0;

  const diastolicLevel =
    dbp >= 100 ? 3 :
    dbp >= 90 ? 2 :
    dbp >= 85 ? 1 :
    0;

  const level = Math.max(
    systolicLevel,
    diastolicLevel
  );

  return [
    "Normal",
    "High-normal",
    "Grade 1 hypertension",
    "Grade 2 hypertension"
  ][level];
}

/* =========================================================
   8. BODY COMPOSITION CLASSIFICATION
========================================================= */

function classifyRange(value, lower, upper) {
  if (
    value === null ||
    !Number.isFinite(value) ||
    value <= 0
  ) {
    return null;
  }

  if (value < lower) return "Under";
  if (value <= upper) return "Normal";

  return "Over";
}

/**
 * BMI adapted ranges:
 * Under: <18.5
 * Normal: 18.5–22.9
 * Over: >22.9
 */
function bmiCategory(value) {
  return classifyRange(value, 18.5, 22.9);
}

/**
 * PBF adapted ranges:
 * Male: 10–20%
 * Female: 18–28%
 */
function pbfCategory(value, sex) {
  const gender = normalise(sex);

  if (gender === "male") {
    return classifyRange(value, 10, 20);
  }

  if (gender === "female") {
    return classifyRange(value, 18, 28);
  }

  return null;
}

/**
 * SMM category is taken directly from the Tableau
 * SMM Indicator field. No new SMM cut-offs are invented.
 */
function smmCategory(value) {
  const answer = normalise(value);

  if (!answer) return null;

  if (answer.includes("under")) return "Under";
  if (answer.includes("normal")) return "Normal";
  if (answer.includes("over")) return "Over";

  return String(value).trim();
}

/* =========================================================
   9. SEDENTARY BEHAVIOUR CLASSIFICATION
========================================================= */

/**
 * User-specified sedentary thresholds:
 * Low:      <6 hours
 * Moderate: 6–8 hours
 * High:     >8 hours
 */
function sedentaryCategory(hours) {
  if (
    hours === null ||
    !Number.isFinite(hours) ||
    hours < 0
  ) {
    return null;
  }

  if (hours < 6) return "Low";
  if (hours <= 8) return "Moderate";

  return "High";
}

/* =========================================================
   10. AGENCY DETECTION
========================================================= */

/**
 * IMPORTANT:
 *
 * The Tableau CSV contains three separate agency fields:
 *
 * Agency:
 *   Ministry / Organ of State
 *   Statutory Board
 *
 * Ministry / Organ of State:
 *   Actual ministry or organisation name
 *
 * Statutory Board:
 *   Actual statutory board name
 *
 * The Agency field must NOT be used as the organisation name.
 *
 * This function uses the correct organisation name column
 * based on the Agency type.
 */

function normaliseAgencyName(value) {
  return String(value ?? "")
    .replace(/\u00a0/g, " ")
    .replace(/\u2007/g, " ")
    .replace(/\u202F/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function agencyName(row) {
  const type = normalise(
    getValue(row, mapping.agencyType)
  );

  const ministry = normaliseAgencyName(
    getValue(row, mapping.ministry)
  );

  const statutory = normaliseAgencyName(
    getValue(row, mapping.statutory)
  );

  if (
    type.includes("statutory board") ||
    type.includes("statutory")
  ) {
    return statutory || "Unspecified statutory board";
  }

  if (
    type.includes("ministry") ||
    type.includes("organ of state")
  ) {
    return ministry || "Unspecified ministry / organ of state";
  }

  return (
    ministry ||
    statutory ||
    "Unspecified agency"
  );
}

/* =========================================================
   11. CONVERT CSV ROWS INTO PARTICIPANT RECORDS
========================================================= */

function convertRows() {
  const assessmentYear = 2026;

  return rawRows.map(row => {
    const output = {};

    /*
     * Read all defined report fields.
     *
     * Text fields remain text.
     * Numeric fields are converted to numbers.
     */

    FIELDS.forEach(field => {
      const value = getValue(
        row,
        mapping[field.id]
      );

      if (
        value === null ||
        String(value).trim() === ""
      ) {
        output[field.id] = null;
        return;
      }

      if (field.id === "designation") {
        output.designation = managementLabel(value);
        return;
      }

      if (field.id === "sedentary") {
        output.sedentary = parseSedentary(value);
        return;
      }

      if (field.type === "number") {
        output[field.id] = parseNumeric(value);
        return;
      }

      output[field.id] = String(value).trim();
    });

    /* -----------------------------------------------
       11A. PRESERVE ORIGINAL SURVEY RESPONSES
    ------------------------------------------------ */

    /*
     * Keep the exact original CSV response text.
     *
     * The assessment-analysis.js file uses these values
     * to calculate the lifestyle indicators.
     */

    output.aerobicResponse = cleanText(
      getValue(row, mapping.aerobic)
    );

    output.strengthResponse = cleanText(
      getValue(row, mapping.strengthDays)
    );

    output.healthyResponse = cleanText(
      getValue(row, mapping.healthyChoices)
    );

    /*
     * Retain compatibility with the existing report renderer.
     */

    output.aerobicCat = output.aerobicResponse;

    output.strengthCat = output.strengthResponse;

    output.healthyCat = output.healthyResponse;

     /* Preserve the original readiness response */

   output.readinessResponse = cleanText(
     getValue(row, mapping.readiness)
   );
   
   output.readiness = output.readinessResponse;

    /* -----------------------------------------------
       11B. AGENCY NAME
    ------------------------------------------------ */

    /*
     * Use the actual ministry or statutory board name.
     * Do not use the generic Agency type as the name.
     */

    output.agencyType = cleanText(
      getValue(row, mapping.agencyType)
    );

    output.agency = agencyName(row);

    /* -----------------------------------------------
       11C. DEMOGRAPHICS
    ------------------------------------------------ */

    output.sex = cleanText(
      getValue(row, mapping.sex)
    );

    output.designation = managementLabel(
      getValue(row, mapping.designation)
    );

    /*
     * Calculate age group using Birth Year.
     *
     * Age groups:
     * Under 30
     * 30–39
     * 40–49
     * 50–59
     * 60+
     */

    const birthYear = getValue(
      row,
      mapping.birthYear
    );

    output.age = ageGroupFromBirthYear(
      birthYear,
      assessmentYear
    );

    /* -----------------------------------------------
       11D. BLOOD PRESSURE
    ------------------------------------------------ */

     output.bpCategory = bpCategory(
     output.sbp,
     output.dbp
   );

    /* -----------------------------------------------
       11E. BODY COMPOSITION
    ------------------------------------------------ */

    /*
     * SMM:
     * Use the supplied Tableau SMM Indicator.
     * Do not calculate new SMM cut-offs.
     */

    output.smmCat = smmCategory(
      getValue(row, mapping.smmCat)
    );

    /*
     * BMI:
     * Under: <18.5
     * Normal: 18.5–22.9
     * Over: >22.9
     */

    output.bmiCat = bmiCategory(
      output.bmi
    );

    /*
     * PBF:
     * Male: 10–20%
     * Female: 18–28%
     */

    output.pbfCategory = pbfCategory(
      output.fat,
      output.sex
    );

    /* -----------------------------------------------
       11F. SEDENTARY BEHAVIOUR
    ------------------------------------------------ */

    /*
     * Low: <6 hours
     * Moderate: 6–8 hours
     * High: >8 hours
     */

    output.sedentaryCat = sedentaryCategory(
      output.sedentary
    );

    /* -----------------------------------------------
       11G. SHOULDER MOBILITY
    ------------------------------------------------ */

    /*
     * Calculate left/right average when both values
     * are available.
     *
     * If only one side is available, retain that value.
     */

    const left = parseNumeric(
      getValue(row, mapping.shoulderLeft)
    );

    const right = parseNumeric(
      getValue(row, mapping.shoulderRight)
    );

    if (
      left !== null &&
      right !== null
    ) {
      output.shoulder = (left + right) / 2;

    } else if (left !== null) {
      output.shoulder = left;

    } else if (right !== null) {
      output.shoulder = right;
    }

    /* -----------------------------------------------
       11H. REMOVE UNNECESSARY PERSONAL IDENTIFIERS
    ------------------------------------------------ */

    /*
     * Names and email addresses are not included.
     *
     * The report only needs anonymised participant
     * records and assessment information.
     */

    return output;

  }).filter(record =>
    record.id ||
    record.agency ||
    record.sex ||
    record.age ||
    record.sbp !== null ||
    record.dbp !== null ||
    record.bmi !== null ||
    record.smm !== null ||
    record.fat !== null
  );
}

/* =========================================================
   12. FIND THE TABLEAU HEADER ROW
========================================================= */

/**
 * The Tableau CSV may contain metadata before the headers.
 *
 * This function searches for the actual header row instead
 * of assuming that the headers are always on row 6.
 */

function findHeaderRow(rows) {
  const searchLimit = Math.min(
    rows.length,
    20
  );

  for (let index = 0; index < searchLimit; index++) {
    const headers = rows[index].map(normalise);

    const hasResponseID = headers.includes(
      "response id"
    );

    const hasAgency = headers.includes(
      "agency"
    );

    const hasSex = headers.includes(
      "sex"
    );

    const hasBMI = headers.some(header =>
      header.includes("body mass index")
    );

    if (
      hasResponseID &&
      hasAgency &&
      hasSex &&
      hasBMI
    ) {
      return index;
    }
  }

  throw new Error(
    "Could not identify the Tableau header row. Check that the selected file is the correct CSV export."
  );
}

/* =========================================================
   13. MANUAL PARTICIPANT ENTRY
========================================================= */

/**
 * Create one participant row for manual data entry.
 *
 * Imported CSV records are NOT rendered as thousands of
 * editable rows. This function is only used for manual entry
 * and the small CSV preview.
 */

export function createParticipantRow(values = {}) {
  const tr = document.createElement("tr");

  FIELDS.forEach(field => {
    const td = document.createElement("td");
    const input = document.createElement("input");

    input.dataset.key = field.id;

    input.type = field.type === "number"
      ? "number"
      : "text";

    input.value = values[field.id] ?? "";

    if (field.type === "number") {
      input.step = "any";
    }

    td.append(input);
    tr.append(td);
  });

  const actionCell = document.createElement("td");

  const removeButton = document.createElement("button");

  removeButton.type = "button";
  removeButton.className = "light";
  removeButton.textContent = "Remove";

  removeButton.setAttribute(
    "aria-label",
    "Remove participant row"
  );

  removeButton.addEventListener("click", () => {
    tr.remove();
  });

  actionCell.append(removeButton);
  tr.append(actionCell);

  const tbody = $("inputTable")?.querySelector("tbody");

  if (tbody) {
    tbody.append(tr);
  }

  return tr;
}

/* =========================================================
   14. READ PARTICIPANT RECORDS
========================================================= */

/**
 * Read the participant records.
 *
 * If a CSV has been imported, return the full dataset
 * directly from memory.
 *
 * Otherwise, read manually entered participant rows.
 */

export function readParticipants() {

  /*
   * Imported CSV records.
   */
  if (Array.isArray(importedRecords)) {
    return importedRecords;
  }

  /*
   * Manual participant records.
   */
  const tbody = $("inputTable")?.querySelector("tbody");

  if (!tbody) {
    return [];
  }

  return [...tbody.querySelectorAll("tr")]
    .map(row => {
      const record = {};

      row.querySelectorAll("input").forEach(input => {
        const value = input.value.trim();

        if (!value) {
          record[input.dataset.key] = null;

        } else if (input.type === "number") {
          record[input.dataset.key] = parseNumeric(value);

        } else {
          record[input.dataset.key] = value;
        }
      });

      /*
       * Keep manual records compatible with the analysis module.
       */
      record.aerobicResponse =
        record.aerobicResponse ?? record.aerobic;

      record.strengthResponse =
        record.strengthResponse ?? record.strengthDays;

      record.healthyResponse =
        record.healthyResponse ?? record.healthyChoices;

      record.aerobicCat =
        record.aerobicCat ?? record.aerobicResponse;

      record.strengthCat =
        record.strengthCat ?? record.strengthResponse;

      record.healthyCat =
        record.healthyCat ?? record.healthyResponse;

      /*
       * Calculate classifications for manually entered records.
       */
      record.bpCategory = bpCategory(
        record.sbp,
        record.dbp,
        record.bpComplete
      );

      record.bmiCat = bmiCategory(
        record.bmi
      );

      record.pbfCategory = pbfCategory(
        record.fat,
        record.sex
      );

      record.smmCat = smmCategory(
        record.smmCat
      );

      record.sedentaryCat = sedentaryCategory(
        record.sedentary
      );

      return record;
    })
    .filter(record =>
      record.id ||
      record.agency ||
      record.sex ||
      record.age ||
      record.bmi !== null ||
      record.smm !== null ||
      record.fat !== null
    );
}

/* =========================================================
   15. CLEAR PARTICIPANT RECORDS
========================================================= */

/**
 * Clear imported records and manually entered rows.
 */

export function clearParticipants() {
  importedRecords = null;

  const tbody = $("inputTable")?.querySelector("tbody");

  if (tbody) {
    tbody.replaceChildren();
  }
}

/* =========================================================
   16. CSV IMPORT
========================================================= */

/**
 * Import a Tableau CSV file.
 *
 * The importer:
 * 1. Reads the CSV file.
 * 2. Detects the actual header row.
 * 3. Identifies the required columns.
 * 4. Keeps the participant rows in memory.
 * 5. Does not create thousands of HTML input fields.
 */

export async function importCSV(file) {
  if (!file) {
    throw new Error(
      "No CSV file was selected."
    );
  }

  /*
   * Clear previous import.
   */
  clearParticipants();

  const text = await file.text();

  const rows = parseCSV(text);

  if (!rows || !rows.length) {
    throw new Error(
      "The CSV file is empty or could not be read."
    );
  }

  /*
   * Identify the actual Tableau header row.
   */
  const headerIndex = findHeaderRow(rows);

  rawHeaders = rows[headerIndex].map(value =>
    String(value ?? "")
      .replace(/^\uFEFF/, "")
      .replace(/\u00a0/g, " ")
      .trim()
  );

  /*
   * Keep participant rows aligned with the headers.
   */
  rawRows = rows
    .slice(headerIndex + 1)
    .filter(row =>
      row.some(value =>
        String(value ?? "").trim() !== ""
      )
    );

  if (!rawRows.length) {
    throw new Error(
      "The CSV contains headers but no participant records."
    );
  }

  /*
   * Automatically detect the CSV columns.
   */
  renderMapping(rawHeaders);

  /*
   * Return import information for app.js.
   */
  return {
    count: rawRows.length,
    headers: rawHeaders,
    headerRow: headerIndex + 1
  };
}

/* =========================================================
   17. APPLY CSV MAPPING
========================================================= */

/**
 * Convert the imported CSV rows into report records.
 *
 * IMPORTANT:
 * Do not create one editable input for every imported record.
 *
 * This keeps the browser responsive when processing
 * thousands of participants.
 */

export function applyCSVMapping() {
  if (
    !rawHeaders.length ||
    !rawRows.length
  ) {
    throw new Error(
      "Please select a CSV file before applying the mapping."
    );
  }

  /*
   * Convert every CSV row.
   */
  const records = convertRows();

  /*
   * Store all records in memory.
   */
  importedRecords = records;

  /*
   * Clear the manual-entry table.
   */
  const tbody = $("inputTable")?.querySelector("tbody");

  if (tbody) {
    tbody.replaceChildren();
  }

  /*
   * Do not generate 2,598 editable rows.
   * The full imported dataset remains available through
   * readParticipants().
   */

  return records.length;
}

/* =========================================================
   18. CSV TEMPLATE
========================================================= */

/**
 * Generate a blank CSV template using the report fields.
 */

export function csvTemplate() {
  const headers = FIELDS.map(field =>
    `"${String(field.label).replace(/"/g, '""')}"`
  );

  return headers.join(",") + "\n";
}

/* =========================================================
   19. SAMPLE DATA
========================================================= */

/**
 * Load a small sample dataset for testing the report.
 *
 * These are illustrative records only.
 * They must not be used as actual company results.
 */

export function loadSample() {
  importedRecords = [
    {
      agency: "Agency A",
      id: "S001",
      age: "30–39",
      sex: "Female",
      designation: "Management",

      bmi: 24.2,
      fat: 29.1,
      smm: 25.6,
      smmCat: "Normal",

      bpComplete: "Yes",
      sbp: 118,
      dbp: 76,

      bal: 28,
      shoulder: 2,
      grip: 27,
      sitStand: 35,
      stepHR: 124,

      aerobic: "90 to <150 mins",
      aerobicResponse: "90 to <150 mins",
      aerobicCat: "90 to <150 mins",

      strengthDays: "1 day",
      strengthResponse: "1 day",
      strengthCat: "1 day",

      healthyChoices: "3-4 times",
      healthyResponse: "3-4 times",
      healthyCat: "3-4 times",

      sedentary: 9,
      sedentaryCat: "High",

      readiness: "Plan to change this month",

      perHealth: 7.1,
      perActive: 7.5,
      perSocial: 7.3,
      perProductivity: 7,
      perLeadership: 7.4,

      bpCategory: "Normal",
      bmiCat: "Over",
      pbfCategory: "Over"
    },

    {
      agency: "Agency A",
      id: "S002",
      age: "40–49",
      sex: "Male",
      designation: "Non-management",

      bmi: 26.1,
      fat: 24.5,
      smm: 32.1,
      smmCat: "Normal",

      bpComplete: "Yes",
      sbp: 132,
      dbp: 84,

      bal: 19,
      shoulder: -5,
      grip: 39,
      sitStand: 29,
      stepHR: 132,

      aerobic: "150 to <300 mins",
      aerobicResponse: "150 to <300 mins",
      aerobicCat: "150 to <300 mins",

      strengthDays: "2 days",
      strengthResponse: "2 days",
      strengthCat: "2 days",

      healthyChoices: "5-6 times",
      healthyResponse: "5-6 times",
      healthyCat: "5-6 times",

      sedentary: 7,
      sedentaryCat: "Moderate",

      readiness: "Recently started working on this",

      perHealth: 6.8,
      perActive: 7.1,
      perSocial: 6.9,
      perProductivity: 7.2,
      perLeadership: 7.1,

      bpCategory: "High-normal",
      bmiCat: "Over",
      pbfCategory: "Over"
    },

    {
      agency: "Agency B",
      id: "S003",
      age: "30–39",
      sex: "Female",
      designation: "Non-management",

      bmi: 22.5,
      fat: 26.8,
      smm: 27.9,
      smmCat: "Normal",

      bpComplete: "Yes",
      sbp: 115,
      dbp: 70,

      bal: 34,
      shoulder: 4,
      grip: 31,
      sitStand: 38,
      stepHR: 115,

      aerobic: "<30 mins",
      aerobicResponse: "<30 mins",
      aerobicCat: "<30 mins",

      strengthDays: "0 days",
      strengthResponse: "0 days",
      strengthCat: "0 days",

      healthyChoices: "1-2 times",
      healthyResponse: "1-2 times",
      healthyCat: "1-2 times",

      sedentary: 10,
      sedentaryCat: "High",

      readiness: "No interest in making a change",

      perHealth: 7.4,
      perActive: 7.3,
      perSocial: 7.2,
      perProductivity: 7,
      perLeadership: 7.6,

      bpCategory: "Normal",
      bmiCat: "Normal",
      pbfCategory: "Normal"
    }
  ];

  const tbody = $("inputTable")?.querySelector("tbody");

  if (tbody) {
    tbody.replaceChildren();
  }

  return importedRecords.length;
}
