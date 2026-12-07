
/**
 * AHE Corporate Health & Fitness Report Generator
 *
 * Complete CSV import and participant data module.
 *
 * Supports:
 * - Tableau CSV exports with metadata rows before the headers
 * - Automatic field detection using survey question headers
 * - Agency detection using Agency, Ministry / Organ of State
 *   and Statutory Board columns
 * - Age group calculation from Birth Year
 * - Blood pressure, BMI, PBF and sedentary classifications
 * - Original survey response preservation
 * - Manual participant entry and sample data
 * - Participant deduplication using Work Email
 * - Latest assessment selection using timestamp
 *
 * Participant names are not imported.
 * Work Email and timestamp are retained internally only.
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
    label: "Shoulder mobility (worse side) (cm)",
    type: "number",
    aliases: [
      "shoulder mobility (worse side)",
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
    label: "Healthier meals and beverages category",
    type: "text",
    aliases: ["healthy choices category"]
  },
  {
    id: "sedentary",
    label: "Daily sedentary time",
    type: "text",
    aliases: [
      "On a typical day, how much time do you usually spend sitting, lying or reclining during waking hours? (Hours, Minutes)",
      "on a typical day how much time do you usually spend sitting lying or reclining during waking hours hours minutes",
      "sedentary time",
      "sitting hours",
      "sedentary hours"
    ]
  },
  {
    id: "sedentaryCat",
    label: "Sedentary category",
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
      "readiness to change",
      "stage of change",
      "how ready are you"
    ]
  },
  {
    id: "perHealth",
    label: "Perception: health and well-being",
    type: "number",
    aliases: [
      "In general, how would you rate your health and well-being?",
      "personal health",
      "health perception"
    ]
  },
  {
    id: "perActive",
    label: "Perception: sport to stay active",
    type: "number",
    aliases: [
      "How likely are you to choose sport as a way to stay active/get fitter?",
      "sport to stay active"
    ]
  },
  {
    id: "perProductivity",
    label: "Perception: productivity",
    type: "number",
    aliases: [
      "On a typical day, how productive do you feel?",
      "productivity"
    ]
  },
  {
    id: "perSocial",
    label: "Perception: social connectedness",
    type: "number",
    aliases: [
      "On a typical day, to what extent do you feel socially connected to your colleagues?",
      "To what extent do you feel socially connected to your colleagues?",
      "social connectedness"
    ]
  },
  {
    id: "perLeadership",
    label: "Perception: leadership support",
    type: "number",
    aliases: [
      "To what extent do you feel supported by your leaders in your personal health and well-being?",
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
let importedRecords = null;

// Records identified as duplicates during the latest import.
let duplicateRecords = [];

/* =========================================================
   2A. ADDITIONAL SOURCE FIELDS
========================================================= */

const EXTRA_FIELDS = [
  {
    id: "ministry",
    aliases: [
      "ministry / organ of state",
      "ministry",
      "organ of state"
    ]
  },
  {
    id: "statutory",
    aliases: [
      "statutory board",
      "statutory boards"
    ]
  },
  {
    id: "birthYear",
    aliases: [
      "birth year",
      "year of birth"
    ]
  },
  {
    id: "shoulderLeft",
    aliases: [
      "shoulder mobility left (cm)",
      "left shoulder mobility",
      "left back scratch"
    ]
  },
  {
    id: "shoulderRight",
    aliases: [
      "shoulder mobility right (cm)",
      "right shoulder mobility",
      "right back scratch"
    ]
  },
  {
    id: "workEmail",
    label: "Work Email (deduplication only)",
    aliases: [
      "work email",
      "work e-mail",
      "email address"
    ]
  },
  {
    id: "timestamp",
    label: "Assessment Timestamp (deduplication only)",
    aliases: [
      "timestamp",
      "date timestamp",
      "submission timestamp",
      "submitted at",
      "date submitted",
      "submission date",
      "created at",
      "response date",
      "assessment date"
    ]
  }
];

/* =========================================================
   3. BASIC VALUE CONVERSION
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
 * Parse Tableau sedentary responses.
 *
 * Examples:
 * "6;0" = 6 hours
 * "6;30" = 6.5 hours
 * "6 hours 30 minutes" = 6.5 hours
 */
function parseSedentary(value) {
  const text = String(value ?? "")
    .trim()
    .toLowerCase();

  if (!text) return null;

  let match = text.match(
    /(\d+(?:\.\d+)?)\s*(?:hours?|hrs?|h)\D*(\d+(?:\.\d+)?)\s*(?:minutes?|mins?|m)?/
  );

  if (match) {
    return Number(match[1]) +
      Number(match[2]) / 60;
  }

  match = text.match(
    /^\s*(\d+)\s*[;,]\s*(\d+)\s*$/
  );

  if (match) {
    return Number(match[1]) +
      Number(match[2]) / 60;
  }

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

function findHeader(headers, candidates) {
  const wanted = candidates.map(normalise).filter(Boolean);
  const normalisedHeaders = headers.map(normalise);

  // Exact matches first.
  for (const candidate of wanted) {
    const exactIndex = normalisedHeaders.indexOf(candidate);

    if (exactIndex >= 0) {
      return headers[exactIndex];
    }
  }

  // Partial matches second.
  for (const candidate of wanted) {
    const index = normalisedHeaders.findIndex(header =>
      header.includes(candidate) || candidate.includes(header)
    );

    if (index >= 0) {
      return headers[index];
    }
  }

  return null;
}

function cleanText(value) {
  const text = String(value ?? "").trim();
  return text || null;
}

/* =========================================================
   3A. EMAIL NORMALISATION
========================================================= */

function normaliseEmail(value) {
  return String(value ?? "")
    .trim()
    .toLowerCase();
}

/* =========================================================
   3B. TIMESTAMP PARSING
========================================================= */

/**
 * Convert supported timestamp formats into milliseconds.
 *
 * Supports:
 * - ISO timestamps
 * - DD/MM/YYYY
 * - DD/MM/YYYY HH:mm
 * - DD/MM/YYYY HH:mm:ss
 * - Excel date serial numbers
 *
 * Returns null for invalid or unrecognised values.
 */
function parseTimestamp(value) {
  if (
    value === null ||
    value === undefined ||
    String(value).trim() === ""
  ) {
    return null;
  }

  const text = String(value).trim();

  // Excel serial date.
  if (/^\d{5}(?:\.\d+)?$/.test(text)) {
    const serial = Number(text);

    if (serial >= 20000 && serial <= 80000) {
      return Date.UTC(1899, 11, 30) +
        serial * 86400000;
    }
  }

  // DD/MM/YYYY or DD/MM/YYYY HH:mm:ss.
  const localMatch = text.match(
    /^(\d{1,2})\/(\d{1,2})\/(\d{4})(?:\s+(\d{1,2}):(\d{2})(?::(\d{2}))?)?$/
  );

  if (localMatch) {
    const day = Number(localMatch[1]);
    const month = Number(localMatch[2]);
    const year = Number(localMatch[3]);
    const hour = Number(localMatch[4] || 0);
    const minute = Number(localMatch[5] || 0);
    const second = Number(localMatch[6] || 0);

    if (
      month < 1 ||
      month > 12 ||
      day < 1 ||
      day > 31 ||
      hour > 23 ||
      minute > 59 ||
      second > 59
    ) {
      return null;
    }

    const date = new Date(
      year,
      month - 1,
      day,
      hour,
      minute,
      second
    );

    // Reject invalid calendar dates.
    if (
      date.getFullYear() !== year ||
      date.getMonth() !== month - 1 ||
      date.getDate() !== day
    ) {
      return null;
    }

    return date.getTime();
  }

  // Other recognised formats, including ISO.
  const parsed = Date.parse(text);

  return Number.isFinite(parsed) ? parsed : null;
}

/* =========================================================
   3C. IMPORT STATISTICS
========================================================= */

let importStats = {
  sourceRows: 0,
  candidateRecords: 0,
  importedRows: 0,
  duplicatesRemoved: 0,
  missingWorkEmail: 0,
  missingTimestamp: 0
};

/**
 * Retrieve the latest import statistics.
 */
export function getImportStats() {
  return { ...importStats };
}

/**
 * Retrieve duplicate records for the review interface.
 *
 * Includes:
 * - The latest record retained.
 * - Older records removed during deduplication.
 */
export function getDuplicateRecords() {
  return duplicateRecords.map(record => ({ ...record }));
}

/* =========================================================
   3D. DEDUPLICATE PARTICIPANTS
========================================================= */

/**
 * Keep the latest assessment for each Work Email.
 *
 * Rules:
 * - Email comparison is case-insensitive.
 * - Leading/trailing spaces are ignored.
 * - Deduplication is global across agencies.
 * - Latest valid timestamp wins.
 * - Valid timestamp beats missing timestamp.
 * - Equal timestamps retain the first record.
 * - If all timestamps are invalid, first record wins.
 * - Records without email are retained.
 *
 * The complete latest record is retained.
 * Assessment fields are never mixed between records.
 */

function deduplicateParticipants(records = []) {
  const recordIndex = new Map();
  const uniqueRecords = [];
  const removedRecords = [];
  const duplicateKeys = new Set();

  let duplicatesRemoved = 0;
  let missingWorkEmail = 0;
  let missingTimestamp = 0;

  records.forEach(record => {
    const email = normaliseEmail(record.workEmail);
    const agency = String(record.agency || "Unassigned")
      .trim()
      .toLowerCase();

    const timestamp = Number.isFinite(record.assessmentTimestamp)
      ? record.assessmentTimestamp
      : null;

    if (!email) {
      missingWorkEmail++;

      uniqueRecords.push({
        ...record,
        workEmail: null
      });

      return;
    }

    if (timestamp === null) {
      missingTimestamp++;
    }

    // Duplicate detection is specific to each agency.
    const duplicateKey = `${agency}::${email}`;

    if (!recordIndex.has(duplicateKey)) {
      recordIndex.set(duplicateKey, uniqueRecords.length);

      uniqueRecords.push({
        ...record,
        workEmail: email
      });

      return;
    }

    duplicatesRemoved++;
    duplicateKeys.add(duplicateKey);

    const existingIndex = recordIndex.get(duplicateKey);
    const existingRecord = uniqueRecords[existingIndex];

    const existingTimestamp = Number.isFinite(
      existingRecord.assessmentTimestamp
    )
      ? existingRecord.assessmentTimestamp
      : null;

    const shouldReplace =
      timestamp !== null &&
      (
        existingTimestamp === null ||
        timestamp > existingTimestamp
      );

    if (shouldReplace) {
      removedRecords.push({
        ...existingRecord,
        workEmail: email,
        duplicateStatus: "Removed — older result"
      });

      uniqueRecords[existingIndex] = {
        ...record,
        workEmail: email
      };

    } else {
      removedRecords.push({
        ...record,
        workEmail: email,
        duplicateStatus: "Removed — older or equal result"
      });
    }
  });

  // Include the retained latest record for every duplicate group.
  const retainedDuplicateRecords = uniqueRecords
    .filter(record => {
      const email = normaliseEmail(record.workEmail);

      if (!email) return false;

      const agency = String(record.agency || "Unassigned")
        .trim()
        .toLowerCase();

      return duplicateKeys.has(`${agency}::${email}`);
    })
    .map(record => ({
      ...record,
      duplicateStatus: "Kept — latest result"
    }));

  duplicateRecords = [
    ...retainedDuplicateRecords,
    ...removedRecords
  ];

  importStats = {
    ...importStats,
    candidateRecords: records.length,
    importedRows: uniqueRecords.length,
    duplicatesRemoved,
    missingWorkEmail,
    missingTimestamp
  };

  return uniqueRecords;
}

/* =========================================================
   4. FIELD MAPPING
========================================================= */

function detectMapping(headers) {
  const detected = {};

  FIELDS.forEach(field => {
    detected[field.id] = findHeader(headers, [
      field.label,
      field.id,
      ...(field.aliases || [])
    ]);
  });

  EXTRA_FIELDS.forEach(field => {
    detected[field.id] = findHeader(
      headers,
      field.aliases
    );
  });

  /*
   * The generic Agency column identifies the agency type.
   * The actual organisation name is stored separately.
   */
  detected.agencyType = findHeader(headers, [
    "agency",
    "agency type"
  ]);

  return detected;
}

function renderMapping(headers) {
  mapping = detectMapping(headers);

  const container = $("csvMapping");

  if (!container) return;

  container.replaceChildren();

  const heading = document.createElement("h3");
  heading.textContent = "CSV column mapping";
  container.append(heading);

  const description = document.createElement("p");
  description.textContent =
    "Check that the detected columns match the correct Tableau fields before importing.";
  container.append(description);

  const fieldsToShow = [
    ...FIELDS,
    ...EXTRA_FIELDS.map(field => ({
      id: field.id,
      label: field.label || field.id,
      type: "text"
    }))
  ];

  fieldsToShow.forEach(field => {
    const wrapper = document.createElement("label");
    wrapper.className = "mapping-field";

    const label = document.createElement("span");
    label.textContent = field.label;
    wrapper.append(label);

    const select = document.createElement("select");
    select.dataset.mapping = field.id;

    const blank = document.createElement("option");
    blank.value = "";
    blank.textContent = "— Not mapped —";
    select.append(blank);

    headers.forEach(header => {
      const option = document.createElement("option");
      option.value = header;
      option.textContent = header;
      select.append(option);
    });

    select.value = mapping[field.id] || "";

    select.addEventListener("change", () => {
      mapping[field.id] = select.value || null;
    });

    wrapper.append(select);
    container.append(wrapper);
  });

  const agencyTypeLabel = document.createElement("label");
  agencyTypeLabel.className = "mapping-field";

  const agencyTypeText = document.createElement("span");
  agencyTypeText.textContent = "Agency type column";
  agencyTypeLabel.append(agencyTypeText);

  const agencyTypeSelect = document.createElement("select");
  agencyTypeSelect.dataset.mapping = "agencyType";

  const agencyBlank = document.createElement("option");
  agencyBlank.value = "";
  agencyBlank.textContent = "— Not mapped —";
  agencyTypeSelect.append(agencyBlank);

  headers.forEach(header => {
    const option = document.createElement("option");
    option.value = header;
    option.textContent = header;
    agencyTypeSelect.append(option);
  });

  agencyTypeSelect.value = mapping.agencyType || "";

  agencyTypeSelect.addEventListener("change", () => {
    mapping.agencyType = agencyTypeSelect.value || null;
  });

  agencyTypeLabel.append(agencyTypeSelect);
  container.append(agencyTypeLabel);
}

/* =========================================================
   5. DEMOGRAPHIC CLASSIFICATION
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

function actualAgeFromBirthYear(value, assessmentYear = 2026) {
  const birthYear = parseNumeric(value);

  if (
    birthYear === null ||
    birthYear < 1900 ||
    birthYear > assessmentYear
  ) {
    return null;
  }

  return assessmentYear - birthYear;
}

/* =========================================================
   6. BLOOD PRESSURE CLASSIFICATION
========================================================= */

function explicitlyNo(value) {
  return ["no", "n", "false", "0"].includes(
    normalise(value)
  );
}

function bpCategory(sbp, dbp, completed = null) {
  if (explicitlyNo(completed)) {
    return null;
  }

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
   7. BODY COMPOSITION CLASSIFICATION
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

function bmiCategory(value) {
  return classifyRange(value, 18.5, 22.9);
}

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

function smmCategory(value) {
  const answer = normalise(value);

  if (!answer) return null;

  if (answer.includes("under")) return "Under";
  if (answer.includes("normal")) return "Normal";
  if (answer.includes("over")) return "Over";

  return String(value).trim();
}

/* =========================================================
   8. SEDENTARY BEHAVIOUR CLASSIFICATION
========================================================= */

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
   9. AGENCY DETECTION
========================================================= */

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

  return ministry || statutory || "Unspecified agency";
}

/* =========================================================
   10. CONVERT CSV ROWS INTO PARTICIPANT RECORDS
========================================================= */

function convertRows() {
  const assessmentYear = 2026;

  return rawRows.map(row => {
    const output = {};

    FIELDS.forEach(field => {
      const value = getValue(row, mapping[field.id]);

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
        const numericValue = parseNumeric(value);

        const perceptionFields = [
          "perHealth",
          "perActive",
          "perProductivity",
          "perSocial",
          "perLeadership"
        ];

        if (perceptionFields.includes(field.id)) {
          output[field.id] =
            numericValue !== null &&
            numericValue >= 1 &&
            numericValue <= 10
              ? numericValue
              : null;
        } else {
          output[field.id] = numericValue;
        }

        return;
      }

      output[field.id] = String(value).trim();
    });

    /* Preserve original lifestyle survey responses. */

    output.aerobicResponse = cleanText(
      getValue(row, mapping.aerobic)
    );

    output.strengthResponse = cleanText(
      getValue(row, mapping.strengthDays)
    );

    output.healthyResponse = cleanText(
      getValue(row, mapping.healthyChoices)
    );

    output.aerobicCat = output.aerobicResponse;
    output.strengthCat = output.strengthResponse;
    output.healthyCat = output.healthyResponse;

    output.readinessResponse = cleanText(
      getValue(row, mapping.readiness)
    );

    output.readiness = output.readinessResponse;

    /* Agency name. */

    output.agencyType = cleanText(
      getValue(row, mapping.agencyType)
    );

    output.agency = agencyName(row);

    /* Internal participant identification. */

    output.workEmail = normaliseEmail(
      getValue(row, mapping.workEmail)
    ) || null;

    /* Internal assessment timestamp. */

    output.assessmentTimestamp = parseTimestamp(
      getValue(row, mapping.timestamp)
    );

    /* Demographics. */

    output.sex = cleanText(
      getValue(row, mapping.sex)
    );

    output.designation = managementLabel(
      getValue(row, mapping.designation)
    );

    const birthYear = getValue(
      row,
      mapping.birthYear
    );

    output.ageYears = actualAgeFromBirthYear(
      birthYear,
      assessmentYear
    );

    output.actualAge = output.ageYears;

    output.age = ageGroupFromBirthYear(
      birthYear,
      assessmentYear
    );

    /* Blood pressure. */

    output.bpComplete = cleanText(
      getValue(row, mapping.bpComplete)
    );

    output.bpCategory = bpCategory(
      output.sbp,
      output.dbp,
      output.bpComplete
    );

    /* Body composition. */

    output.smmCat = smmCategory(
      getValue(row, mapping.smmCat)
    );

    output.bmiCat = bmiCategory(output.bmi);

    output.pbfCategory = pbfCategory(
      output.fat,
      output.sex
    );

    /* Sedentary behaviour. */

    output.sedentaryCat = sedentaryCategory(
      output.sedentary
    );

    /*
     * Shoulder mobility:
     * Use the worse side (lower score) when both sides
     * are available. If only one side is present, use it.
     */

    const left = parseNumeric(
      getValue(row, mapping.shoulderLeft)
    );

    const right = parseNumeric(
      getValue(row, mapping.shoulderRight)
    );

    if (left !== null && right !== null) {
      output.shoulder = Math.min(left, right);
      output.shoulderLeft = left;
      output.shoulderRight = right;
    } else if (left !== null) {
      output.shoulder = left;
      output.shoulderLeft = left;
      output.shoulderRight = null;
    } else if (right !== null) {
      output.shoulder = right;
      output.shoulderLeft = null;
      output.shoulderRight = right;
    }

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
   11. FIND THE TABLEAU HEADER ROW
========================================================= */

function findHeaderRow(rows) {
  const searchLimit = Math.min(rows.length, 20);

  for (let index = 0; index < searchLimit; index++) {
    const headers = rows[index].map(normalise);

    const hasResponseID = headers.includes("response id");
    const hasAgency = headers.includes("agency");
    const hasSex = headers.includes("sex");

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
   12. MANUAL PARTICIPANT ENTRY
========================================================= */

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
   13. READ PARTICIPANT RECORDS
========================================================= */

export function readParticipants() {
  if (Array.isArray(importedRecords)) {
    return importedRecords;
  }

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

      record.bpCategory = bpCategory(
        record.sbp,
        record.dbp,
        record.bpComplete
      );

      record.bmiCat = bmiCategory(record.bmi);

      record.pbfCategory = pbfCategory(
        record.fat,
        record.sex
      );

      record.smmCat = smmCategory(record.smmCat);

      record.sedentaryCat = sedentaryCategory(
        record.sedentary
      );

      record.shoulder = parseNumeric(record.shoulder);

      record.ageYears = parseNumeric(
        record.ageYears ?? record.actualAge
      );

      record.actualAge = record.ageYears;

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
   14. CLEAR PARTICIPANT RECORDS
========================================================= */

export function clearParticipants() {
  importedRecords = null;
   duplicateRecords = [];

  importStats = {
    sourceRows: 0,
    candidateRecords: 0,
    importedRows: 0,
    duplicatesRemoved: 0,
    missingWorkEmail: 0,
    missingTimestamp: 0
  };

  rawHeaders = [];
  rawRows = [];
  mapping = {};

  const tbody = $("inputTable")?.querySelector("tbody");

  if (tbody) {
    tbody.replaceChildren();
  }
}

/* =========================================================
   15. CSV IMPORT
========================================================= */

export async function importCSV(file) {
  if (!file) {
    throw new Error("No CSV file was selected.");
  }

  clearParticipants();

  const text = await file.text();
  const rows = parseCSV(text);

  if (!rows || !rows.length) {
    throw new Error(
      "The CSV file is empty or could not be read."
    );
  }

  const headerIndex = findHeaderRow(rows);

  rawHeaders = rows[headerIndex].map(value =>
    String(value ?? "")
      .replace(/^\uFEFF/, "")
      .replace(/\u00a0/g, " ")
      .trim()
  );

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

  importStats = {
    sourceRows: rawRows.length,
    candidateRecords: 0,
    importedRows: 0,
    duplicatesRemoved: 0,
    missingWorkEmail: 0,
    missingTimestamp: 0
  };

  renderMapping(rawHeaders);

  return {
    count: rawRows.length,
    headers: rawHeaders,
    headerRow: headerIndex + 1
  };
}

/* =========================================================
   16. APPLY CSV MAPPING
========================================================= */

export function applyCSVMapping() {
  if (!rawHeaders.length || !rawRows.length) {
    throw new Error(
      "Please select a CSV file before applying the mapping."
    );
  }

  if (!mapping.workEmail) {
    throw new Error(
      'The "Work Email" column could not be detected. Please map it before importing.'
    );
  }

  if (!mapping.timestamp) {
    throw new Error(
      'The assessment timestamp column could not be detected. Please map it before importing.'
    );
  }

  // Convert CSV rows into participant records.
  const convertedRecords = convertRows();

  // Keep only the latest record for each participant.
  importedRecords = deduplicateParticipants(
    convertedRecords
  );

  const tbody = $("inputTable")?.querySelector("tbody");

  if (tbody) {
    tbody.replaceChildren();
  }

  return importedRecords.length;
}

/* =========================================================
   17. CSV TEMPLATE
========================================================= */

export function csvTemplate() {
  const headers = FIELDS.map(field =>
    `"${String(field.label).replace(/"/g, '""')}"`
  );

  return headers.join(",") + "\n";
}

/* =========================================================
   18. SAMPLE DATA
========================================================= */

export function loadSample() {
   duplicateRecords = [];
  importedRecords = [
    {
      agency: "Agency A",
      id: "S001",
      age: "30–39",
      ageYears: 35,
      actualAge: 35,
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
      ageYears: 45,
      actualAge: 45,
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
      ageYears: 32,
      actualAge: 32,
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

  importStats = {
    sourceRows: importedRecords.length,
    candidateRecords: importedRecords.length,
    importedRows: importedRecords.length,
    duplicatesRemoved: 0,
    missingWorkEmail: 0,
    missingTimestamp: 0
  };

  const tbody = $("inputTable")?.querySelector("tbody");

  if (tbody) {
    tbody.replaceChildren();
  }

  return importedRecords.length;
}
