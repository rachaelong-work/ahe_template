
/**
 * participant-data.js
 * AHE Corporate Health & Fitness Report Generator
 *
 * CSV import and field mapping for Tableau extracts.
 *
 * Important:
 * - Detects the actual header row by matching Tableau field names.
 * - Does not assume that row 5 is always the header.
 * - Excludes the first four columns from mapping dropdowns.
 * - Agency is mapped using the actual "Agency" header.
 */

import { $, parseCSV } from "./utils.js";

/* =========================================================
   1. REPORT FIELDS
   Keep these IDs consistent with report-renderer.js.
   ========================================================= */

export const FIELDS = [
  {
    id: "agency",
    label: "Agency",
    type: "text",
    aliases: ["agency", "agency name"]
  },
  {
    id: "id",
    label: "Participant ID",
    type: "text",
    aliases: ["response id", "participant id"]
  },
  {
    id: "age",
    label: "Age group",
    type: "text",
    aliases: ["age group", "age band"]
  },
  {
    id: "sex",
    label: "Sex",
    type: "text",
    aliases: ["sex", "gender"]
  },
  {
    id: "designation",
    label: "Designation (Management / Non-management)",
    type: "text",
    aliases: [
      "do you manage a team in your course of work?",
      "management status",
      "designation"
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
    label: "Body fat (PBF, %)",
    type: "number",
    aliases: [
      "percentage body fat (%)",
      "percentage body fat",
      "body fat percentage"
    ]
  },
  {
    id: "smm",
    label: "Skeletal muscle mass (kg)",
    type: "number",
    aliases: [
      "skeletal muscle mass (kg)",
      "skeletal muscle mass"
    ]
  },
  {
    id: "smmCat",
    label: "SMM indicator",
    type: "text",
    aliases: ["smm indicator"]
  },
  {
    id: "bpCategory",
    label: "Blood pressure category",
    type: "text",
    aliases: ["blood pressure category"]
  },
  {
    id: "sbp",
    label: "Systolic BP (mmHg)",
    type: "number",
    aliases: ["systolic blood pressure (mmhg)"]
  },
  {
    id: "dbp",
    label: "Diastolic BP (mmHg)",
    type: "number",
    aliases: ["diastolic blood pressure (mmhg)"]
  },
  {
    id: "bal",
    label: "Single-leg balance (seconds)",
    type: "number",
    aliases: [
      "single leg balance (seconds)",
      "single leg balance",
      "single leg balance (sec)"
    ]
  },
  {
    id: "shoulder",
    label: "Shoulder mobility average (cm)",
    type: "number",
    aliases: ["shoulder mobility"]
  },
  {
    id: "grip",
    label: "Handgrip strength (kg)",
    type: "number",
    aliases: ["handgrip strength (kg)", "handgrip strength"]
  },
  {
    id: "sitStand",
    label: "Sit-to-Stand (reps)",
    type: "number",
    aliases: ["sit-to-stand (reps)", "sit to stand"]
  },
  {
    id: "stepHR",
    label: "3-Minute Step Test (bpm)",
    type: "number",
    aliases: ["3-minute step test (bpm)", "3 minute step test"]
  },
  {
    id: "fitnessCat",
    label: "Fitness performance category",
    type: "text",
    aliases: ["fitness performance category"]
  },
  {
    id: "aerobic",
    label: "Aerobic activity (min/week)",
    type: "number",
    aliases: ["aerobic activity"]
  },
  {
    id: "aerobicCat",
    label: "Aerobic activity category",
    type: "text",
    aliases: ["aerobic category"]
  },
  {
    id: "strengthDays",
    label: "Strength training (days/week)",
    type: "number",
    aliases: ["strength training days"]
  },
  {
    id: "strengthCat",
    label: "Strength training category",
    type: "text",
    aliases: ["strength training category"]
  },
  {
    id: "healthyChoices",
    label: "Healthier choices (times/week)",
    type: "number",
    aliases: ["healthier choices"]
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
    aliases: ["sedentary hours"]
  },
  {
    id: "sedentaryCat",
    label: "Sedentary category",
    type: "text",
    aliases: ["sedentary category"]
  },
  {
    id: "readiness",
    label: "Readiness to change",
    type: "text",
    aliases: ["readiness to change", "readiness stage"]
  },
  {
    id: "perHealth",
    label: "Perception: health & well-being",
    type: "number",
    aliases: ["health and well being"]
  },
  {
    id: "perActive",
    label: "Perception: sport to stay active",
    type: "number",
    aliases: ["sport to stay active"]
  },
  {
    id: "perSocial",
    label: "Perception: social connectedness",
    type: "number",
    aliases: ["social connectedness"]
  },
  {
    id: "perProductivity",
    label: "Perception: productivity",
    type: "number",
    aliases: ["productivity perception"]
  },
  {
    id: "perLeadership",
    label: "Perception: leadership support",
    type: "number",
    aliases: ["leadership support"]
  }
];


/* =========================================================
   2. NORMALISATION AND IMPORT STATE
   ========================================================= */

const norm = value =>
  String(value ?? "")
    .replace(/^\uFEFF/, "")
    .replace(/\u00A0/g, " ")
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();

let rawHeaders = [];
let rawRows = [];
let mapping = {};


/* =========================================================
   3. TABLEAU HEADER DEFINITIONS
   ========================================================= */

const HEADER_EXACT = {
  agency: ["Agency"],
  id: ["Response ID"],
  sex: ["Sex"],
  designation: [
    "Do you manage a team in your course of work?"
  ],
  bmi: [
    "Body Mass Index (kg/m^2)",
    "Body Mass Index (kg/m²)"
  ],
  fat: ["Percentage Body Fat (%)"],
  smm: ["Skeletal Muscle Mass (kg)"],
  smmCat: ["SMM Indicator"],
  sbp: ["Systolic Blood Pressure (mmHg)"],
  dbp: ["Diastolic Blood Pressure (mmHg)"],
  sitStand: ["Sit-to-Stand (reps)"],
  grip: ["Handgrip Strength (kg)"],
  bal: ["Single Leg Balance (seconds)"],
  stepHR: ["3-Minute Step Test (bpm)"],
  aerobic: [
    "During a typical week, how many minutes of moderate- to vigorous-intensity aerobic physical activity do you do?"
  ],
  strengthDays: [
    "On average, how many days per week do you engage in muscle-strengthening activities at moderate to vigorous intensity?"
  ],
  healthyChoices: [
    "During a typical week, how often do you try to choose healthier meal and beverage options?"
  ],
  sedentary: [
    "On a typical day, how much time do you usually spend sitting, lying or reclining during waking hours? (Hours, Minutes)"
  ],
  readiness: [
    "How ready are you to make changes in your life to improve and/or maintain your health and well-being?"
  ],
  perHealth: [
    "In general, how would you rate your health and well-being?"
  ],
  perActive: [
    "How likely are you to choose sport as a way to stay active/get fitter?"
  ],
  perProductivity: [
    "On a typical day, how productive do you feel?"
  ],
  perSocial: [
    "On a typical day, to what extent do you feel socially connected to your colleagues?",
    "To what extent do you feel socially connected to your colleagues?"
  ],
  perLeadership: [
    "To what extent do you feel supported by your leaders in your personal health and well-being?"
  ]
};


/* =========================================================
   4. HEADER LOOKUP
   ========================================================= */

function findHeader(headers, candidates) {
  const wanted = candidates.map(norm).filter(Boolean);
  const normalized = headers.map(norm);

  let index = normalized.findIndex(header =>
    wanted.includes(header)
  );

  if (index < 0) {
    index = normalized.findIndex(header =>
      wanted.some(candidate =>
        candidate.length >= 18 &&
        header.includes(candidate)
      )
    );
  }

  return index >= 0 ? headers[index] : "";
}


/* =========================================================
   5. DETECT THE ACTUAL TABLEAU HEADER ROW

   Do not use a fixed row number.
   Do not use a data row as a fallback.
   ========================================================= */

function findHeaderRow(rows) {
  const searchLimit = Math.min(rows.length, 40);

  for (let index = 0; index < searchLimit; index++) {
    const row = rows[index].map(value =>
      norm(String(value ?? "").replace(/^\uFEFF/, ""))
    );

    const hasResponseID = row.includes("response id");
    const hasAgency = row.includes("agency");
    const hasSex = row.includes("sex");

    const hasBMI = row.some(value =>
      value.includes("body mass index")
    );

    const hasBodyFat = row.some(value =>
      value.includes("percentage body fat")
    );

    const hasSMM = row.some(value =>
      value.includes("skeletal muscle mass")
    );

    /*
     * A real Tableau header should contain several of these
     * named fields together. A row containing values such as
     * "2598" or "Expected total responses" will not qualify.
     */
    const score = [
      hasResponseID,
      hasAgency,
      hasSex,
      hasBMI,
      hasBodyFat,
      hasSMM
    ].filter(Boolean).length;

    if (
      hasResponseID &&
      hasAgency &&
      hasSex &&
      hasBMI &&
      score >= 5
    ) {
      return index;
    }
  }

  throw new Error(
    "Could not identify the Tableau header row. " +
    "The CSV must contain the actual column names " +
    "Response ID, Agency, Sex and Body Mass Index. " +
    "Please check that you exported the data table, " +
    "not a summary or dashboard view."
  );
}


/* =========================================================
   6. AUTOMATIC FIELD MAPPING
   ========================================================= */

function guessMapping(headers) {
  const result = {};

  FIELDS.forEach(field => {
    const candidates = [
      ...(HEADER_EXACT[field.id] || []),
      field.label,
      ...(field.aliases || [])
    ];

    result[field.id] = findHeader(headers, candidates);
  });

  /*
   * Agency must use the actual column header.
   * Never assign a fixed index such as headers[33].
   */
  result.agency = findHeader(headers, ["Agency"]);

  /*
   * Agency alternatives, used only if Agency is blank
   * in an individual participant record.
   */
  result._ministry = findHeader(
    headers,
    ["Ministry / Organ of State"]
  );

  result._statutory = findHeader(
    headers,
    ["Statutory Board"]
  );

  result._birthYear = findHeader(
    headers,
    ["Birth Year"]
  );

  result._shoulderLeft = findHeader(
    headers,
    ["Left Shoulder Mobility (cm)"]
  );

  result._shoulderRight = findHeader(
    headers,
    ["Right Shoulder Mobility (cm)"]
  );

  return result;
}


/* =========================================================
   7. HTML ESCAPING
   ========================================================= */

function escapeHTML(value) {
  return String(value).replace(/[&<>"']/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  }[char]));
}


/* =========================================================
   8. FIELD MAPPING PANEL
   ========================================================= */

export function renderMapping(headers, initial = {}) {
  rawHeaders = headers;

  mapping = {
    ...guessMapping(headers),
    ...initial
  };

  const root = $("columnMapping");

  /*
   * Only show columns from E onwards in the mapping dropdowns.
   * The first four source columns are intentionally excluded.
   */
  const availableHeaders = headers.slice(4);

  const sourceForField = {
    agency: ["Agency"],
    id: ["Response ID"],
    age: [],
    sex: ["Sex"],
    designation: [
      "Do you manage a team in your course of work?"
    ],
    bmi: [
      "Body Mass Index (kg/m^2)",
      "Body Mass Index (kg/m²)"
    ],
    fat: ["Percentage Body Fat (%)"],
    smm: ["Skeletal Muscle Mass (kg)"],
    smmCat: ["SMM Indicator"],
    bpCategory: ["Blood Pressure Category"],
    sbp: ["Systolic Blood Pressure (mmHg)"],
    dbp: ["Diastolic Blood Pressure (mmHg)"],
    bal: ["Single Leg Balance (seconds)"],
    shoulder: [],
    grip: ["Handgrip Strength (kg)"],
    sitStand: ["Sit-to-Stand (reps)"],
    stepHR: ["3-Minute Step Test (bpm)"],
    fitnessCat: ["Fitness Performance Category"],
    aerobic: HEADER_EXACT.aerobic,
    aerobicCat: ["Aerobic Activity Category"],
    strengthDays: HEADER_EXACT.strengthDays,
    strengthCat: ["Strength Training Category"],
    healthyChoices: HEADER_EXACT.healthyChoices,
    healthyCat: ["Healthier Choices Category"],
    sedentary: HEADER_EXACT.sedentary,
    sedentaryCat: ["Sedentary Category"],
    readiness: HEADER_EXACT.readiness,
    perHealth: HEADER_EXACT.perHealth,
    perActive: HEADER_EXACT.perActive,
    perSocial: HEADER_EXACT.perSocial,
    perProductivity: HEADER_EXACT.perProductivity,
    perLeadership: HEADER_EXACT.perLeadership
  };

  function availableMatch(candidate) {
    return availableHeaders.find(header =>
      norm(header) === norm(candidate)
    ) || "";
  }

  root.innerHTML = `
    <div class="mapping-intro">
      <strong>Review source fields</strong>
      <p>
        The source header is detected automatically.
        Columns A–D are excluded from the mapping options.
        Agency is mapped from the actual Agency column.
        Management status is derived from the team-management
        question. Shoulder mobility is calculated from the
        left and right measurements in cm.
        Age group is calculated from Birth Year when needed.
      </p>
    </div>

    ${FIELDS.map(field => {
      const candidates = sourceForField[field.id] || [];

      const options = candidates
        .map(availableMatch)
        .filter(Boolean);

      let selected = mapping[field.id] || "";

      if (
        options.length &&
        !options.includes(selected)
      ) {
        selected = options[0];
        mapping[field.id] = selected;
      }

      const calculated =
        field.id === "shoulder" ||
        field.id === "age";

      let note = "";

      if (field.id === "shoulder") {
        note =
          "Calculated from left and right mobility columns";
      }

      if (field.id === "age") {
        note = "Calculated from Birth Year";
      }

      return `
        <label class="mapping-label">
          <span>${escapeHTML(field.label)}</span>

          <select
            data-map="${field.id}"
            ${calculated ? "disabled" : ""}
          >
            <option value="">— Not present —</option>

            ${options.map(header => `
              <option
                value="${escapeHTML(header)}"
                ${selected === header ? "selected" : ""}
              >
                ${escapeHTML(header)}
              </option>
            `).join("")}
          </select>

          ${note
            ? `<small class="mapping-note">${escapeHTML(note)}</small>`
            : ""}
        </label>
      `;
    }).join("")}
  `;

  root.hidden = false;

  root.querySelectorAll("select[data-map]").forEach(select => {
    select.addEventListener("change", () => {
      mapping[select.dataset.map] = select.value;
    });
  });
}


/* =========================================================
   9. VALUE CONVERSION
   ========================================================= */

function parseNumeric(value) {
  if (
    value == null ||
    String(value).trim() === ""
  ) {
    return null;
  }

  const match = String(value)
    .replace(/,/g, "")
    .replace(/%/g, "")
    .trim()
    .match(/-?\d+(?:\.\d+)?/);

  if (!match) {
    return null;
  }

  const number = Number(match[0]);

  return Number.isFinite(number)
    ? number
    : null;
}


function parseSedentary(value) {
  const text = String(value ?? "")
    .trim()
    .toLowerCase();

  if (!text) {
    return null;
  }

  let match = text.match(
    /(\d+(?:\.\d+)?)\s*(?:hours?|hrs?|h)\D*(\d+(?:\.\d+)?)\s*(?:minutes?|mins?|m)?/
  );

  if (match) {
    return Number(match[1]) +
      Number(match[2]) / 60;
  }

  match = text.match(
    /^\s*(\d+)\s*[,;:]\s*(\d+)\s*$/
  );

  if (match) {
    return Number(match[1]) +
      Number(match[2]) / 60;
  }

  return parseNumeric(text);
}


function getValue(row, header) {
  if (!header) {
    return null;
  }

  const index = rawHeaders.findIndex(value =>
    value === header
  );

  return index >= 0
    ? row[index] ?? null
    : null;
}


function managementLabel(value) {
  const answer = norm(value);

  if (["yes", "y", "true", "1"].includes(answer)) {
    return "Management";
  }

  if (["no", "n", "false", "0"].includes(answer)) {
    return "Non-management";
  }

  if (!answer) {
    return null;
  }

  return String(value).trim();
}


/* =========================================================
   10. CONVERT CSV ROWS TO REPORT RECORDS
   ========================================================= */

function convertRows() {
  return rawRows
    .map(row => {
      const output = {};

      // --------------------------------------------
      // 1. Map the normal participant fields
      // --------------------------------------------

      FIELDS.forEach(field => {
        const value = getValue(
          row,
          mapping[field.id]
        );

        if (
          value == null ||
          String(value).trim() === ""
        ) {
          output[field.id] = null;
        } else if (field.id === "designation") {
          output.designation = managementLabel(value);
        } else if (field.id === "sedentary") {
          output.sedentary = parseSedentary(value);
        } else if (field.type === "number") {
          output[field.id] = parseNumeric(value);
        } else {
          output[field.id] = String(value).trim();
        }
      });

      // --------------------------------------------
      // 2. Agency extraction
      //
      // CSV columns:
      // AG = index 32: Agency type
      // AH = index 33: Ministry / Organ of State
      // AI = index 34: Statutory Board
      // --------------------------------------------

      const agencyType = String(row[32] ?? "")
        .replace(/\u00a0/g, " ")
        .trim()
        .toLowerCase();

      const ministryName = String(row[33] ?? "")
        .replace(/\u00a0/g, " ")
        .trim();

      const statutoryName = String(row[34] ?? "")
        .replace(/\u00a0/g, " ")
        .trim();

      let agencyName = "";

      if (agencyType.includes("statutory")) {
        agencyName = statutoryName;
      } else if (
        agencyType.includes("ministry") ||
        agencyType.includes("organ of state")
      ) {
        agencyName = ministryName;
      } else {
        // Fallback if the agency type is blank
        agencyName = ministryName || statutoryName;
      }

      output.agency = agencyName || null;

      // --------------------------------------------
      // 3. Shoulder mobility average (cm)
      // --------------------------------------------

      const left = parseNumeric(
        getValue(row, mapping._shoulderLeft)
      );

      const right = parseNumeric(
        getValue(row, mapping._shoulderRight)
      );

      if (left !== null || right !== null) {
        output.shoulder =
          left !== null && right !== null
            ? (left + right) / 2
            : (left ?? right);
      } else {
        output.shoulder = null;
      }

      // --------------------------------------------
      // 4. Derive age group from Birth Year
      // --------------------------------------------

      const birthYear = parseNumeric(
        getValue(row, mapping._birthYear)
      );

      if (
        birthYear !== null &&
        birthYear > 1900 &&
        birthYear < 2100
      ) {
        const age =
          new Date().getFullYear() - birthYear;

        output.age =
          age < 30 ? "Under 30" :
          age < 40 ? "30–39" :
          age < 50 ? "40–49" :
          age < 60 ? "50–59" :
          "60+";
      }

      return output;
    })

    // --------------------------------------------
    // 5. Remove completely empty participant rows
    // --------------------------------------------

    .filter(output =>
      output.id ||
      output.agency ||
      output.bmi !== null ||
      output.sbp !== null ||
      output.dbp !== null ||
      output.smm !== null ||
      output.fat !== null
    );
}



/* =========================================================
   11. PARTICIPANT TABLE
   ========================================================= */

export function createParticipantRow(values = {}) {
  const tr = document.createElement("tr");

  FIELDS.forEach(field => {
    const td = document.createElement("td");
    const input = document.createElement("input");

    input.dataset.key = field.id;
    input.type = field.type;
    input.value = values[field.id] ?? "";

    if (field.type === "number") {
      input.step = "any";
    }

    td.append(input);
    tr.append(td);
  });

  const td = document.createElement("td");
  const button = document.createElement("button");

  button.type = "button";
  button.className = "light";
  button.textContent = "×";
  button.setAttribute(
    "aria-label",
    "Remove participant row"
  );

  button.onclick = () => tr.remove();

  td.append(button);
  tr.append(td);

  $("inputTable")
    .querySelector("tbody")
    .append(tr);
}


export function readParticipants() {
  return [
    ...$("inputTable").querySelectorAll("tbody tr")
  ]
    .map(row => {
      const record = {};

      row.querySelectorAll("input").forEach(input => {
        const value = input.value.trim();

        record[input.dataset.key] =
          value === ""
            ? null
            : input.type === "number"
              ? parseNumeric(value)
              : value;
      });

      return record;
    })
    .filter(record =>
      record.id ||
      record.agency ||
      FIELDS.slice(5).some(field =>
        record[field.id] != null
      )
    );
}


export function clearParticipants() {
  $("inputTable")
    .querySelector("tbody")
    .replaceChildren();
}


/* =========================================================
   12. CSV IMPORT
   ========================================================= */

export async function importCSV(file) {
  const text = await file.text();
  const rows = parseCSV(text);

  if (!rows || !rows.length) {
    throw new Error("The CSV file is empty.");
  }

  /*
   * Find the real header row using Tableau field names.
   * This prevents values such as 2598 from being treated
   * as column names.
   */
  const headerIndex = findHeaderRow(rows);

  if (headerIndex >= rows.length - 1) {
    throw new Error(
      "The CSV contains a header but no participant rows."
    );
  }

  rawHeaders = rows[headerIndex].map(value =>
    String(value ?? "")
      .replace(/^\uFEFF/, "")
      .replace(/\u00A0/g, " ")
      .trim()
  );

  /*
   * Import records only after the detected header.
   * Blank rows are removed.
   */
  rawRows = rows
    .slice(headerIndex + 1)
    .filter(row =>
      row.some(value =>
        String(value ?? "").trim() !== ""
      )
    );

  /*
   * Validate Agency before displaying the mapping.
   */
  const agencyHeader = findHeader(
    rawHeaders,
    ["Agency"]
  );

  if (!agencyHeader) {
    throw new Error(
      "The detected header row does not contain an Agency column."
    );
  }

  renderMapping(rawHeaders);

  console.log("CSV header row detected:", headerIndex + 1);
  console.log("Agency source header:", agencyHeader);
  console.log("CSV participant rows detected:", rawRows.length);

  return {
    count: rawRows.length,
    headers: rawHeaders,
    headerRow: headerIndex + 1
  };
}


/* =========================================================
   13. APPLY MAPPING
   ========================================================= */

export function applyCSVMapping() {
  if (!rawHeaders.length || !rawRows.length) {
    throw new Error(
      "Please select a CSV file before applying the mapping."
    );
  }

  if (!mapping.agency) {
    throw new Error(
      "The Agency field has not been mapped to the CSV Agency column."
    );
  }

  const rows = convertRows();

  if (!rows.length) {
    throw new Error(
      "The CSV was read, but no usable participant records were found. " +
      "Please check the field mapping and source data."
    );
  }

  clearParticipants();

  rows.forEach(createParticipantRow);

  return rows.length;
}


/* =========================================================
   14. FIELD MAPPING TEMPLATE
   ========================================================= */

export function csvTemplate() {
  return FIELDS
    .map(field =>
      `"${field.label.replaceAll('"', '""')}"`
    )
    .join(",") + "\n";
}


/* =========================================================
   15. SAMPLE DATA
   ========================================================= */

export function loadSample() {
  const sample = [
    {
      agency: "Agency A",
      id: "S001",
      age: "30–39",
      sex: "Female",
      designation: "Management",
      bmi: 24.2,
      fat: 29.1,
      smm: 25.6,
      smmCat: "As supplied",
      sbp: 118,
      dbp: 76,
      bal: 28,
      shoulder: 2,
      grip: 27,
      sitStand: 35,
      stepHR: 124,
      aerobic: 90,
      strengthDays: 1,
      healthyChoices: 3,
      sedentary: 9,
      readiness: "Preparation",
      perHealth: 7.1,
      perActive: 7.5,
      perSocial: 7.3,
      perProductivity: 7,
      perLeadership: 7.4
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
      smmCat: "As supplied",
      sbp: 132,
      dbp: 84,
      bal: 19,
      shoulder: -5,
      grip: 39,
      sitStand: 29,
      stepHR: 132,
      aerobic: 180,
      strengthDays: 2,
      healthyChoices: 5,
      sedentary: 7,
      readiness: "Action",
      perHealth: 6.8,
      perActive: 7.1,
      perSocial: 6.9,
      perProductivity: 7.2,
      perLeadership: 7.1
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
      smmCat: "As supplied",
      sbp: 115,
      dbp: 70,
      bal: 34,
      shoulder: 4,
      grip: 31,
      sitStand: 38,
      stepHR: 115,
      aerobic: 45,
      strengthDays: 0,
      healthyChoices: 2,
      sedentary: 10,
      readiness: "Contemplation",
      perHealth: 7.4,
      perActive: 7.3,
      perSocial: 7.2,
      perProductivity: 7,
      perLeadership: 7.6
    }
  ];

  clearParticipants();

  sample.forEach(createParticipantRow);
}
