
/**
 * AHE Corporate Health & Fitness Report Generator
 *
 * Data analysis module.
 *
 * Supports:
 * - Numeric fitness and health summaries
 * - Five-stage readiness classification from actual CSV responses
 * - Aerobic activity guideline: at least 150 minutes/week
 * - Muscle-strengthening guideline: at least 2 days/week
 * - Healthier meals and beverages: at least 5 times/week
 * - Sedentary behaviour categories
 * - Demographic subgroup tables
 *
 * No unsupported clinical cut-offs are invented.
 */

export const readinessStages = [
  "Precontemplation",
  "Contemplation",
  "Preparation",
  "Action",
  "Maintenance"
];

/* =========================================================
   1. GENERAL HELPERS
========================================================= */

function normalise(value) {
  return String(value ?? "")
    .trim()
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[’']/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function numericValue(value) {
  if (
    value === null ||
    value === undefined ||
    String(value).trim() === ""
  ) {
    return null;
  }

  const number = Number(
    String(value).replace(/,/g, "").trim()
  );

  return Number.isFinite(number) ? number : null;
}

export function numericValues(records, key) {
  return records
    .map(record => numericValue(record[key]))
    .filter(value => value !== null);
}

export function average(values) {
  if (!values.length) return null;

  return values.reduce((sum, value) => sum + value, 0) /
    values.length;
}

export function median(values) {
  if (!values.length) return null;

  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);

  return sorted.length % 2
    ? sorted[middle]
    : (sorted[middle - 1] + sorted[middle]) / 2;
}

export function standardDeviation(values) {
  if (values.length < 2) return null;

  const mean = average(values);

  return Math.sqrt(
    values.reduce(
      (sum, value) => sum + (value - mean) ** 2,
      0
    ) / (values.length - 1)
  );
}

export function summary(records, key) {
  const values = numericValues(records, key);

  return {
    n: values.length,
    mean: average(values),
    median: median(values),
    sd: standardDeviation(values),
    min: values.length ? Math.min(...values) : null,
    max: values.length ? Math.max(...values) : null
  };
}

/* =========================================================
   2. CATEGORY SUMMARY
========================================================= */

export function counts(records, key) {
  const output = {};

  for (const record of records) {
    const value = String(record[key] ?? "").trim();

    if (!value) continue;

    output[value] = (output[value] || 0) + 1;
  }

  return output;
}

export function categorySummary(records, key) {
  const count = counts(records, key);

  const n = Object.values(count)
    .reduce((sum, value) => sum + value, 0);

  return {
    n,
    missing: records.length - n,

    categories: Object.entries(count).map(
      ([label, count]) => ({
        label,
        count,
        percent: n ? count / n * 100 : null
      })
    )
  };
}

/* =========================================================
   3. DEMOGRAPHIC SUBGROUP TABLES
========================================================= */

export function crossCounts(records, category, group) {
  const output = {};

  for (const record of records) {
    const groupValue = String(record[group] ?? "").trim();
    const categoryValue = String(record[category] ?? "").trim();

    if (!groupValue || !categoryValue) continue;

    output[groupValue] ??= {};

    output[groupValue][categoryValue] =
      (output[groupValue][categoryValue] || 0) + 1;
  }

  return output;
}

export function subgroupTable(records, category, group) {
  const matrix = crossCounts(records, category, group);

  return Object.entries(matrix).map(
    ([groupName, cells]) => {
      const n = Object.values(cells)
        .reduce((sum, count) => sum + count, 0);

      return {
        group: groupName,
        n,

        categories: Object.entries(cells).map(
          ([label, count]) => ({
            label,
            count,
            percent: n ? count / n * 100 : 0
          })
        )
      };
    }
  );
}

/* =========================================================
   4. READINESS TO CHANGE
========================================================= */

/**
 * Map the actual Tableau survey responses into the
 * five stages of change.
 *
 * Actual CSV responses:
 *
 * No interest in making a change in the next 6 months
 *     -> Precontemplation
 *
 * Planned a change in the next 6 months
 *     -> Contemplation
 *
 * Plan to change this month
 *     -> Preparation
 *
 * Recently started working on this (within the past
 * 6 months) and intend to keep up with the change
 *     -> Action
 *
 * Already made changes to improve my health and
 * well-being consistently for more than 6 months
 *     -> Maintenance
 */

export function classifyReadiness(value) {
  const answer = normalise(value);

  if (!answer) return null;

  if (
    answer.includes("no interest in making a change")
  ) {
    return "Precontemplation";
  }

  if (
    answer.includes("planned a change in the next 6 months")
  ) {
    return "Contemplation";
  }

  if (
    answer.includes("plan to change this month")
  ) {
    return "Preparation";
  }

  if (
    answer.includes("recently started working on this")
  ) {
    return "Action";
  }

  if (
    answer.includes("already made changes") &&
    answer.includes("more than 6 months")
  ) {
    return "Maintenance";
  }

  /*
   * Also accept records already classified into a stage.
   */
  const exactStage = readinessStages.find(
    stage => normalise(stage) === answer
  );

  return exactStage || "Other / unclassified";
}

function analyseReadiness(records) {
  const output = Object.fromEntries(
    readinessStages.map(stage => [stage, 0])
  );

  let valid = 0;

  for (const record of records) {
    const raw =
      record.readiness ??
      record.readinessResponse ??
      "";

    if (!String(raw).trim()) continue;

    const stage = classifyReadiness(raw);

    if (!stage) continue;

    output[stage] = (output[stage] || 0) + 1;
    valid++;
  }

  return {
    counts: output,
    readiness: output,
    n: valid,
    rN: valid
  };
}

/* =========================================================
   5. LIFESTYLE RESPONSE CLASSIFICATION
========================================================= */

function responseValue(record, keys) {
  for (const key of keys) {
    const value = record[key];

    if (
      value !== null &&
      value !== undefined &&
      String(value).trim() !== ""
    ) {
      return value;
    }
  }

  return null;
}

/**
 * Aerobic activity:
 *
 * CSV options:
 * <30 minutes
 * 30 to <90 minutes
 * 90 to <150 minutes
 * 150 to 300 minutes
 * >300 minutes
 *
 * Meeting guideline:
 * At least 150 minutes per week.
 */
function aerobicMeetsGuideline(value) {
  const answer = normalise(value);

  if (!answer) return null;

  if (
    answer.includes("150 to 300") ||
    answer.includes("150 to less than 300") ||
    answer.includes("more than 300") ||
    answer.startsWith("300") ||
    answer.startsWith("over 300") ||
    answer.startsWith("above 300") ||
    answer.startsWith("greater than 300")
  ) {
    return true;
  }

  if (
    answer.includes("less than 30") ||
    answer.includes("30 to less than 90") ||
    answer.includes("30 to 90") ||
    answer.includes("90 to less than 150") ||
    answer.includes("90 to 150") ||
    answer.startsWith("<30")
  ) {
    return false;
  }

  return null;
}

/**
 * Muscle-strengthening activity:
 *
 * CSV options: 0 to 7 days.
 *
 * Meeting guideline:
 * At least 2 days per week.
 */
function strengthMeetsGuideline(value) {
  const answer = normalise(value);

  if (!answer) return null;

  const match = answer.match(/(\d+(?:\.\d+)?)/);

  if (!match) return null;

  const days = Number(match[1]);

  if (days < 0 || days > 7) return null;

  return days >= 2;
}

/**
 * Healthier meal and beverage choices:
 *
 * CSV options:
 * Never
 * 1 - 2 times a week
 * 3 - 4 times a week
 * 5 - 6 times a week
 * 7 times a week
 *
 * Meeting guideline:
 * At least 5 times per week.
 */
function healthyChoicesMeetsGuideline(value) {
  const answer = normalise(value);

  if (!answer) return null;

  if (
    answer === "5 6 times a week" ||
    answer === "7 times a week" ||
    answer.includes("5 to 6 times") ||
    answer.includes("5 6 times") ||
    answer.includes("7 times")
  ) {
    return true;
  }

  if (
    answer === "never" ||
    answer.includes("1 2 times") ||
    answer.includes("1 to 2 times") ||
    answer.includes("3 4 times") ||
    answer.includes("3 to 4 times")
  ) {
    return false;
  }

  return null;
}

/**
 * Sedentary behaviour thresholds:
 * Low: <6 hours
 * Moderate: 6–8 hours
 * High: >8 hours
 */
function sedentaryCategory(value) {
  const hours = numericValue(value);

  if (hours === null || hours < 0) return null;

  if (hours < 6) return "Low";
  if (hours <= 8) return "Moderate";

  return "High";
}

/* =========================================================
   6. LIFESTYLE INDICATOR CALCULATIONS
========================================================= */

function behaviourSummary(records, definition) {
  let n = 0;
  let met = 0;

  for (const record of records) {
    const response = responseValue(
      record,
      definition.keys
    );

    const result = definition.classify(response);

    if (result === null) continue;

    n++;

    if (result === true) {
      met++;
    }
  }

  return {
    key: definition.key,
    label: definition.label,
    target: definition.target,

    n,
    missing: records.length - n,

    met,
    notMet: n - met,

    percent: n ? met / n * 100 : null
  };
}

/* =========================================================
   7. MAIN ANALYSIS
========================================================= */

export function analyse(records) {
  /*
   * Fitness and health measures.
   */
  const measureDefinitions = [
    ["bmi", "BMI", "kg/m²"],
    ["fat", "Percentage body fat", "%"],
    ["smm", "Skeletal muscle mass", "kg"],
    ["sbp", "Systolic blood pressure", "mmHg"],
    ["dbp", "Diastolic blood pressure", "mmHg"],

    ["bal", "Single-leg balance", "seconds"],
    ["shoulder", "Shoulder mobility (left/right average)", "cm"],
    ["grip", "Handgrip strength", "kg"],
    ["sitStand", "Sit-to-Stand", "repetitions"],
    ["stepHR", "3-minute step-test recovery heart rate", "bpm"]
  ];

  const measures = measureDefinitions.map(
    ([key, label, unit]) => ({
      key,
      label,
      unit,
      ...summary(records, key)
    })
  );

  /*
   * Lifestyle indicators.
   *
   * IMPORTANT:
   * These use the actual text responses in the CSV,
   * not numeric comparisons against text fields.
   */
const behaviour = [
  {
    key: "aerobic",
    label: "Moderate-to-vigorous aerobic activity",
    target: "At least 150 minutes per week",
    keys: [
      "aerobicResponse",
      "aerobic",
      "aerobicCat"
    ],
    classify: aerobicMeetsGuideline
  },

  {
    key: "healthyChoices",
    label: "Healthier meals and beverage choices",
    target: "At least 5 times per week",
    keys: [
      "healthyResponse",
      "healthyChoices",
      "healthyCat"
    ],
    classify: healthyChoicesMeetsGuideline
  },

  {
    key: "strengthDays",
    label: "Muscle-strengthening activity",
    target: "At least 2 days per week",
    keys: [
      "strengthResponse",
      "strengthDays",
      "strengthCat"
    ],
    classify: strengthMeetsGuideline
  },

  {
    key: "sedentary",
    label: "Sedentary behaviour",
    target: "Low or moderate sedentary time (8 hours or less)",
    keys: [
      "sedentaryCat",
      "sedentary"
    ],
    classify: value => {
      const raw = String(value ?? "").trim();

      if (!raw) return null;

      const normalised = raw.toLowerCase();

      let category;

      if (["low", "moderate", "high"].includes(normalised)) {
        category =
          normalised.charAt(0).toUpperCase() +
          normalised.slice(1);
      } else {
        category = sedentaryCategory(value);
      }

      if (!category) return null;

      return category === "Low" || category === "Moderate";
    }
  }
].map(definition =>
  behaviourSummary(records, definition)
);

  /*
   * Readiness stages.
   */
  const readinessResult = analyseReadiness(records);

  /*
   * Perception scores.
   */
  const perceptionDefinitions = [
    ["perHealth", "Health and well-being"],
    ["perActive", "Sport to stay active"],
    ["perSocial", "Social connectedness"],
    ["perProductivity", "Productivity"],
    ["perLeadership", "Leadership support"]
  ];

  const perception = perceptionDefinitions.map(
    ([key, label]) => ({
      key,
      label,
      ...summary(records, key)
    })
  );

  /*
   * Demographics.
   */
  const demographics = [
    {
      key: "age",
      label: "Age group",
      ...categorySummary(records, "age")
    },
    {
      key: "sex",
      label: "Sex",
      ...categorySummary(records, "sex")
    },
    {
      key: "designation",
      label: "Designation",
      ...categorySummary(records, "designation")
    }
  ];

  return {
    n: records.length,

    measures,
    behaviour,
    behavior: behaviour,

    readiness: readinessResult.readiness,
    readinessN: readinessResult.n,
    rN: readinessResult.rN,

    perception,
    demographics
  };
}
