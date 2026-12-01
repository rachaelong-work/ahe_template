
/* =========================================================
   AHE REPORT GENERATOR — PARTICIPANT DATA
   Tableau CSV import, field mapping and data conversion.
========================================================= */

import { $, parseCSV, parseNumeric } from "./utils.js";

export const FIELDS = [
  { id: "agency", label: "Agency", type: "text", aliases: ["agency", "agency name"] },
  { id: "id", label: "Participant ID", type: "text", aliases: ["response id", "participant id", "id"] },
  { id: "age", label: "Age group", type: "text", aliases: ["age group", "age band"] },
  { id: "sex", label: "Sex", type: "text", aliases: ["sex", "gender"] },
  { id: "designation", label: "Designation", type: "text", aliases: ["do you manage a team in your course of work?", "management status", "designation"] },
  { id: "bmi", label: "BMI (kg/m²)", type: "number", aliases: ["body mass index (kg/m^2)", "body mass index (kg/m²)", "body mass index", "bmi"] },
  { id: "bmiCategory", label: "BMI category", type: "text", aliases: ["bmi category"] },
  { id: "fat", label: "Body fat (PBF, %)", type: "number", aliases: ["percentage body fat (%)", "percentage body fat", "pbf"] },
  { id: "pbfCategory", label: "PBF category", type: "text", aliases: ["pbf category", "body fat category"] },
  { id: "smm", label: "Skeletal muscle mass (kg)", type: "number", aliases: ["skeletal muscle mass (kg)", "skeletal muscle mass", "smm"] },
  { id: "smmCat", label: "SMM indicator", type: "text", aliases: ["smm indicator", "smm category"] },
  { id: "bpCategory", label: "Blood pressure category", type: "text", aliases: ["blood pressure category", "bp category"] },
  { id: "sbp", label: "Systolic BP (mmHg)", type: "number", aliases: ["systolic blood pressure (mmhg)", "systolic blood pressure", "sbp"] },
  { id: "dbp", label: "Diastolic BP (mmHg)", type: "number", aliases: ["diastolic blood pressure (mmhg)", "diastolic blood pressure", "dbp"] },
  { id: "bal", label: "Single-leg balance (seconds)", type: "number", aliases: ["single leg balance (seconds)", "single leg balance", "balance"] },
  { id: "shoulder", label: "Shoulder mobility average (cm)", type: "number", aliases: ["shoulder mobility", "back scratch"] },
  { id: "grip", label: "Handgrip strength (kg)", type: "number", aliases: ["handgrip strength (kg)", "handgrip strength", "hand grip"] },
  { id: "sitStand", label: "Sit-to-Stand (reps)", type: "number", aliases: ["sit-to-stand (reps)", "sit to stand", "sit-to-stand"] },
  { id: "stepHR", label: "3-Minute Step Test (bpm)", type: "number", aliases: ["3-minute step test (bpm)", "3-minute step test", "step recovery hr"] },
  { id: "fitnessCat", label: "Fitness performance category", type: "text", aliases: ["fitness category", "fitness performance category"] },
  { id: "aerobic", label: "Aerobic activity response", type: "text", aliases: ["during a typical week, how many minutes of moderate- to vigorous-intensity aerobic physical activity do you do?", "aerobic activity"] },
  { id: "strengthDays", label: "Muscle-strengthening response", type: "text", aliases: ["on average, how many days per week do you engage in muscle-strengthening activities at moderate to vigorous intensity?", "strength training days"] },
  { id: "healthyChoices", label: "Healthier meal and beverage response", type: "text", aliases: ["during a typical week, how often do you try to choose healthier meal and beverage options?", "healthier choices"] },
  { id: "sedentary", label: "Sedentary time (hours/day)", type: "text", aliases: ["on a typical day, how much time do you usually spend sitting, lying or reclining during waking hours? (hours, minutes)", "sedentary hours"] },
  { id: "sedentaryCat", label: "Sedentary category", type: "text", aliases: ["sedentary category", "sedentary behaviour category"] },
  { id: "readiness", label: "Readiness to change", type: "text", aliases: ["how ready are you to make changes in your life to improve and/or maintain your health and well-being?", "readiness stage"] },
  { id: "perHealth", label: "Perception: health & well-being", type: "number", aliases: ["in general, how would you rate your health and well-being?", "health and well-being"] },
  { id: "perActive", label: "Perception: sport to stay active", type: "number", aliases: ["how likely are you to choose sport as a way to stay active/get fitter?", "sport to stay active"] },
  { id: "perSocial", label: "Perception: social connectedness", type: "number", aliases: ["to what extent do you feel socially connected to your colleagues?", "social connectedness"] },
  { id: "perProductivity", label: "Perception: productivity", type: "number", aliases: ["on a typical day, how productive do you feel?", "productivity perception"] },
  { id: "perLeadership", label: "Perception: leadership support", type: "number", aliases: ["to what extent do you feel supported by your leaders in your personal health and well-being?", "leadership support"] }
];

const normaliseHeader = value =>
  String(value ?? "")
    .replace(/^\uFEFF/, "")
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();

let rawHeaders = [];
let rawRows = [];
let mapping = {};
let importedRecords = [];

const EXTRA_HEADERS = {
  ministry: ["Ministry / Organ of State"],
  statutory: ["Statutory Board"],
  birthYear: ["Birth Year"],
  shoulderLeft: ["Left Shoulder Mobility (cm)"],
  shoulderRight: ["Right Shoulder Mobility (cm)"]
};

function findHeader(headers, candidates) {
  const wanted = candidates.map(normaliseHeader).filter(Boolean);
  const normalized = headers.map(normaliseHeader);

  let index = normalized.findIndex(value => wanted.includes(value));

  if (index < 0) {
    index = normalized.findIndex(value =>
      wanted.some(candidate =>
        candidate.length >= 14 && value.includes(candidate)
      )
    );
  }

  return index >= 0 ? headers[index] : "";
}

function guessMapping(headers) {
  const result = {};

  FIELDS.forEach(field => {
    result[field.id] = findHeader(headers, [
      field.label,
      ...(field.aliases || [])
    ]);
  });

  Object.entries(EXTRA_HEADERS).forEach(([key, candidates]) => {
    result[`_${key}`] = findHeader(headers, candidates);
  });

  return result;
}

function parseSedentary(value) {
  const text = String(value ?? "").trim().toLowerCase();

  if (!text) return null;

  const match = text.match(
    /(\d+(?:\.\d+)?)\s*(?:hours?|hrs?|h)\D*(\d+(?:\.\d+)?)\s*(?:minutes?|mins?|m)?/
  );

  if (match) {
    return Number(match[1]) + Number(match[2]) / 60;
  }

  const pair = text.match(/^\s*(\d+)\s*[,;:]\s*(\d+)\s*$/);

  if (pair) {
    return Number(pair[1]) + Number(pair[2]) / 60;
  }

  return parseNumeric(text);
}

function managementLabel(value) {
  const answer = normaliseHeader(value);

  if (["yes", "y", "true", "1"].includes(answer)) {
    return "Management";
  }

  if (["no", "n", "false", "0"].includes(answer)) {
    return "Non-management";
  }

  return String(value ?? "").trim() || null;
}

function getValue(row, header) {
  if (!header) return null;

  const index = rawHeaders.indexOf(header);

  return index >= 0 ? row[index] ?? null : null;
}

function convertRows() {
  return rawRows.map(row => {
    const output = {};

    FIELDS.forEach(field => {
      const value = getValue(row, mapping[field.id]);

      if (value == null || String(value).trim() === "") {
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

    // Preserve exact survey responses for classification.
    output.aerobicResponse = String(
      getValue(row, mapping.aerobic) ?? ""
    ).trim() || null;

    output.strengthResponse = String(
      getValue(row, mapping.strengthDays) ?? ""
    ).trim() || null;

    output.healthyResponse = String(
      getValue(row, mapping.healthyChoices) ?? ""
    ).trim() || null;

    // Resolve the actual organisation name from its agency type.
    const agencyType = normaliseHeader(
      getValue(row, mapping.agency)
    );

    const ministry = String(
      getValue(row, mapping._ministry) ?? ""
    ).replace(/\u00a0/g, " ").trim();

    const statutory = String(
      getValue(row, mapping._statutory) ?? ""
    ).replace(/\u00a0/g, " ").trim();

    if (agencyType.includes("statutory board")) {
      output.agency = statutory || "Unspecified statutory board";
    } else if (
      agencyType.includes("ministry") ||
      agencyType.includes("organ of state")
    ) {
      output.agency = ministry || "Unspecified ministry / organ of state";
    } else {
      output.agency = ministry || statutory || "Unassigned";
    }

    // Average left and right shoulder mobility where both exist.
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
          : left ?? right;
    }

    // Derive age group from birth year only when age group is absent.
    if (!output.age) {
      const birthYear = parseNumeric(
        getValue(row, mapping._birthYear)
      );

      if (birthYear && birthYear > 1900 && birthYear < 2100) {
        const age = new Date().getFullYear() - birthYear;

        output.age =
          age < 30 ? "Under 30" :
          age < 40 ? "30–39" :
          age < 50 ? "40–49" :
          age < 60 ? "50–59" :
          "60+";
      }
    }

    // Derive sedentary category using the agreed thresholds.
    if (output.sedentary !== null && output.sedentary !== undefined) {
      output.sedentaryCategory =
        output.sedentary < 6 ? "Low" :
        output.sedentary <= 8 ? "Moderate" :
        "High";
    } else {
      output.sedentaryCategory = null;
    }

    return output;
  }).filter(output =>
    Object.values(output).some(value =>
      value !== null && value !== undefined && String(value).trim() !== ""
    )
  );
}

function findHeaderRow(rows) {
  for (let index = 0; index < Math.min(rows.length, 15); index++) {
    const row = rows[index].map(normaliseHeader);

    const hasAgency = row.includes("agency");
    const hasSex = row.includes("sex");
    const hasBMI = row.some(value => value.includes("body mass index"));

    if (hasAgency && hasSex && hasBMI) {
      return index;
    }
  }

  // User's original Tableau layout: headers on Excel row 5.
  return 4;
}

export function renderMapping(headers) {
  rawHeaders = headers;
  mapping = guessMapping(headers);

  const root = $("columnMapping");

  if (root) {
    root.replaceChildren();
    root.hidden = true;
  }
}

export function createParticipantRow(values = {}) {
  const row = document.createElement("tr");

  FIELDS.forEach(field => {
    const cell = document.createElement("td");
    const input = document.createElement("input");

    input.dataset.key = field.id;
    input.type = field.type === "number" ? "number" : "text";
    input.value = values[field.id] ?? "";

    if (field.type === "number") input.step = "any";

    cell.append(input);
    row.append(cell);
  });

  const actionCell = document.createElement("td");
  const removeButton = document.createElement("button");

  removeButton.type = "button";
  removeButton.className = "light";
  removeButton.textContent = "×";
  removeButton.setAttribute("aria-label", "Remove participant");

  removeButton.addEventListener("click", () => row.remove());

  actionCell.append(removeButton);
  row.append(actionCell);

  $("inputTable").querySelector("tbody").append(row);
}

export function readParticipants() {
  if (importedRecords.length) {
    return importedRecords;
  }

  return [...$("inputTable").querySelectorAll("tbody tr")]
    .map(row => {
      const record = {};

      row.querySelectorAll("input").forEach(input => {
        const value = input.value.trim();

        record[input.dataset.key] = value === ""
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
      FIELDS.some(field => record[field.id] !== null)
    );
}

export function clearParticipants() {
  importedRecords = [];
  $("inputTable").querySelector("tbody").replaceChildren();
}

export async function importCSV(file) {
  const rows = parseCSV(await file.text());

  if (!rows.length) {
    throw new Error("The CSV file is empty.");
  }

  const headerIndex = findHeaderRow(rows);

  if (headerIndex >= rows.length - 1) {
    throw new Error("Could not find a header row followed by participant records.");
  }

  rawHeaders = rows[headerIndex].map(value =>
    String(value ?? "").replace(/^\uFEFF/, "").trim()
  );

  rawRows = rows.slice(headerIndex + 1).filter(row =>
    row.some(value => String(value ?? "").trim() !== "")
  );

  renderMapping(rawHeaders);

  return {
    count: rawRows.length,
    headers: rawHeaders
  };
}

export function applyCSVMapping() {
  importedRecords = convertRows();

  // Do not render thousands of editable HTML inputs.
  $("inputTable").querySelector("tbody").replaceChildren();

  return importedRecords.length;
}

export function csvTemplate() {
  return FIELDS
    .map(field => `"${field.label.replaceAll('"', '""')}"`)
    .join(",") + "\n";
}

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
      smmCat: "Normal",
      bpCategory: "Normal",
      sbp: 118,
      dbp: 76,
      bal: 28,
      shoulder: 2,
      grip: 27,
      sitStand: 35,
      stepHR: 124,
      aerobicResponse: "90 to <150 mins",
      strengthResponse: "1 days",
      healthyResponse: "3-4 times",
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
      smmCat: "Over",
      bpCategory: "High-normal",
      sbp: 132,
      dbp: 84,
      bal: 19,
      shoulder: -5,
      grip: 39,
      sitStand: 29,
      stepHR: 132,
      aerobicResponse: "150 to <300 mins",
      strengthResponse: "2 days",
      healthyResponse: "5-6 times",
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
      smmCat: "Normal",
      bpCategory: "Normal",
      sbp: 115,
      dbp: 70,
      bal: 34,
      shoulder: 4,
      grip: 31,
      sitStand: 38,
      stepHR: 115,
      aerobicResponse: "<30 mins",
      strengthResponse: "0 days",
      healthyResponse: "Never",
      sedentary: 10,
      readiness: "Contemplation",
      perHealth: 7.4,
      perActive: 7.3,
      perSocial: 7.2,
      perProductivity: 7,
      perLeadership: 7.6
    }
  ];

  importedRecords = sample;
  $("inputTable").querySelector("tbody").replaceChildren();

  return importedRecords.length;
}
