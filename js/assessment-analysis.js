
/**
 * =========================================================
 * AHE CORPORATE HEALTH & FITNESS REPORT GENERATOR
 * assessment-analysis.js
 * =========================================================
 *
 * PURPOSE
 * Central analysis module for the corporate health and
 * fitness report generator.
 *
 * RESPONSIBILITIES
 * 1. Numeric descriptive statistics
 * 2. Health and fitness measure summaries
 * 3. Fitness norm classifications
 * 4. Lifestyle behaviour classification
 * 5. Blood pressure category support
 * 6. BMI, PBF and SMM category support
 * 7. Sedentary behaviour classification
 * 8. Readiness-to-change summaries
 * 9. Demographic summaries
 * 10. Subgroup tables
 *
 * IMPORTANT
 * - Missing values are not treated as zero.
 * - Percentages use valid responses for each measure.
 * - Unclassifiable responses are counted as missing.
 * - SMM categories are taken from the supplied source.
 * - No new clinical cut-offs are invented here.
 * - Handgrip uses the highest valid attempt.
 * - Shoulder mobility uses the worse shoulder result.
 * - Outliers are excluded measure by measure.
 */

import {
  classifyFitness
} from "./fitness-norms.js";


/* =========================================================
   1. READINESS-TO-CHANGE CATEGORIES
========================================================= */

export const readinessStages = [
  "Precontemplation",
  "Contemplation",
  "Preparation",
  "Action",
  "Maintenance"
];


/* =========================================================
   2. GENERAL NORMALISATION HELPERS
========================================================= */

export function normalise(value) {
  return String(value ?? "")
    .toLowerCase()
    .replace(/[–—−]/g, "-")
    .replace(/\s+/g, " ")
    .trim();
}


function cleanValue(value) {
  if (value === null || value === undefined) {
    return null;
  }

  const text = String(value).trim();

  return text || null;
}


function numericValue(value) {
  if (
    value === null ||
    value === undefined ||
    value === ""
  ) {
    return null;
  }

  if (typeof value === "number") {
    return Number.isFinite(value) ? value : null;
  }

  const text = String(value)
    .replace(/,/g, "")
    .trim();

  if (!text) {
    return null;
  }

  const number = Number(text);

  return Number.isFinite(number) ? number : null;
}


/* =========================================================
   3. HANDGRIP AND SHOULDER MOBILITY HANDLING
========================================================= */

/**
 * Returns the highest valid handgrip value.
 *
 * Supports:
 * - A pre-calculated grip field
 * - Six generic attempt fields
 * - Three left and three right hand attempts
 *
 * The two hands are NOT added together.
 */

function handgripBest(record = {}) {
  const attemptKeys = [
    "gripAttempt1",
    "gripAttempt2",
    "gripAttempt3",
    "gripAttempt4",
    "gripAttempt5",
    "gripAttempt6",

    "grip1",
    "grip2",
    "grip3",
    "grip4",
    "grip5",
    "grip6",

    "leftGrip1",
    "leftGrip2",
    "leftGrip3",
    "rightGrip1",
    "rightGrip2",
    "rightGrip3",

    "gripLeft1",
    "gripLeft2",
    "gripLeft3",
    "gripRight1",
    "gripRight2",
    "gripRight3"
  ];

  const attempts = attemptKeys
    .map(key => numericValue(record[key]))
    .filter(value =>
      isValidAssessmentValue("grip", value)
    );

  if (attempts.length) {
    return Math.max(...attempts);
  }

  const existing = numericValue(record.grip);

  return isValidAssessmentValue("grip", existing)
    ? existing
    : null;
}


/**
 * Return the worse Back Scratch Test result.
 *
 * The lower score is treated as the worse result.
 * If only one shoulder has a valid result, use that result.
 *
 * Supported field names:
 * - shoulderLeft / shoulderRight
 * - leftShoulder / rightShoulder
 * - shoulderL / shoulderR
 * - leftShoulderMobility / rightShoulderMobility
 * - shoulderLeftScore / shoulderRightScore
 *
 * The participant-data module must map the source columns
 * into one of these supported field-name patterns.
 */

function shoulderMobilityBest(record = {}) {
  const leftKeys = [
    "shoulderLeft",
    "leftShoulder",
    "shoulderL",
    "leftShoulderMobility",
    "shoulderLeftScore"
  ];

  const rightKeys = [
    "shoulderRight",
    "rightShoulder",
    "shoulderR",
    "rightShoulderMobility",
    "shoulderRightScore"
  ];

  const firstValid = keys => {
    for (const key of keys) {
      const value = numericValue(record[key]);

      if (
        isValidAssessmentValue("shoulder", value)
      ) {
        return value;
      }
    }

    return null;
  };

  const left = firstValid(leftKeys);
  const right = firstValid(rightKeys);

  if (left !== null && right !== null) {
    return Math.min(left, right);
  }

  if (left !== null) {
    return left;
  }

  if (right !== null) {
    return right;
  }

  const existing = numericValue(record.shoulder);

  return isValidAssessmentValue("shoulder", existing)
    ? existing
    : null;
}


/* =========================================================
   4. NUMERIC DESCRIPTIVE STATISTICS AND DATA CLEANING
========================================================= */

/**
 * Accepted assessment ranges.
 *
 * These are data-cleaning limits, not clinical
 * classification thresholds.
 *
 * Values outside the range are excluded from that
 * assessment measure only.
 */

export const VALID_RANGES = {
  // Body composition
  bmi: { min: 12, max: 60 },
  fat: { min: 5, max: 70 },
  smm: { min: 10, max: 80 },

  // Blood pressure
  sbp: { min: 80, max: 240 },
  dbp: { min: 50, max: 140 },

  // Fitness assessments
  stepHR: { min: 60, max: 220 },
  step: { min: 60, max: 220 },

  sitStand: { min: 5, max: 90 },

  grip: { min: 5, max: 90 },

  shoulder: { min: -50, max: 30 },

  bal: { min: 0, max: Infinity },
  balance: { min: 0, max: Infinity }
};


/**
 * Check whether a value is numeric, finite and within
 * the permitted range for its assessment measure.
 *
 * Numeric strings from Tableau/CSV are supported.
 */

export function isValidAssessmentValue(key, value) {
  const number = numericValue(value);

  if (number === null) {
    return false;
  }

  const range = VALID_RANGES[key];

  if (!range) {
    return true;
  }

  return (
    number >= range.min &&
    number <= range.max
  );
}


/**
 * Return only valid numeric values for a measure.
 */

export function numericValues(records, key) {
  return records
    .map(record => numericValue(record[key]))
    .filter(value =>
      isValidAssessmentValue(key, value)
    );
}


function valuesSummary(
  values,
  totalRecords = values.length
) {
  return {
    n: values.length,

    missing: Math.max(
      0,
      totalRecords - values.length
    ),

    mean: average(values),

    median: median(values),

    sd: standardDeviation(values),

    min: values.length
      ? Math.min(...values)
      : null,

    max: values.length
      ? Math.max(...values)
      : null
  };
}


export function average(values) {
  if (!values.length) {
    return null;
  }

  return values.reduce(
    (sum, value) => sum + value,
    0
  ) / values.length;
}


export function median(values) {
  if (!values.length) {
    return null;
  }

  const sorted = [...values].sort(
    (a, b) => a - b
  );

  const middle = Math.floor(sorted.length / 2);

  return sorted.length % 2
    ? sorted[middle]
    : (
        sorted[middle - 1] +
        sorted[middle]
      ) / 2;
}


export function standardDeviation(values) {
  if (values.length < 2) {
    return null;
  }

  const mean = average(values);

  const variance = values.reduce(
    (sum, value) =>
      sum + Math.pow(value - mean, 2),
    0
  ) / (values.length - 1);

  return Math.sqrt(variance);
}


export function summary(records, key) {
  let values = numericValues(records, key);

  const perceptionFields = [
    "perHealth",
    "perActive",
    "perProductivity",
    "perSocial",
    "perLeadership"
  ];

  // Perception responses must be within the 1–10 scale.
  if (perceptionFields.includes(key)) {
    values = values.filter(
      value => value >= 1 && value <= 10
    );
  }

  return valuesSummary(
    values,
    records.length
  );
}


/**
 * Shoulder mobility summary uses the worse valid
 * shoulder result for each participant.
 */

function shoulderMobilitySummary(records) {
  const values = records
    .map(shoulderMobilityBest)
    .filter(value => value !== null);

  return valuesSummary(
    values,
    records.length
  );
}


/**
 * Handgrip summary uses the highest valid attempt.
 */

function handgripSummary(records) {
  const values = records
    .map(handgripBest)
    .filter(value => value !== null);

  return valuesSummary(
    values,
    records.length
  );
}


/* =========================================================
   5. CATEGORY COUNTS AND SUMMARIES
========================================================= */

export function counts(records, key) {
  const output = {};

  for (const record of records) {
    const value = cleanValue(record[key]);

    if (!value) {
      continue;
    }

    output[value] = (output[value] || 0) + 1;
  }

  return output;
}


export function categorySummary(records, key) {
  const categoryCounts = counts(records, key);

  const n = Object.values(categoryCounts)
    .reduce((sum, count) => sum + count, 0);

  const categories = Object.entries(categoryCounts)
    .map(([label, count]) => ({
      label,
      count,

      percent: n
        ? count / n * 100
        : null
    }));

  return {
    n,

    missing: records.length - n,

    categories
  };
}


/* =========================================================
   6. CROSS-TABULATION AND SUBGROUP TABLES
========================================================= */

export function crossCounts(records, category, group) {
  const output = {};

  for (const record of records) {
    const groupValue = cleanValue(record[group]);
    const categoryValue = cleanValue(record[category]);

    if (!groupValue || !categoryValue) {
      continue;
    }

    output[groupValue] ??= {};

    output[groupValue][categoryValue] =
      (output[groupValue][categoryValue] || 0) + 1;
  }

  return output;
}


export function subgroupTable(records, category, group) {
  const matrix = crossCounts(
    records,
    category,
    group
  );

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

            percent: n
              ? count / n * 100
              : 0
          })
        )
      };
    }
  );
}


/* =========================================================
   7. SURVEY RESPONSE CLASSIFICATION HELPERS
========================================================= */

function firstAvailable(record, keys) {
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


function behaviourSummary(records, definition) {
  const answers = records.map(record => {
    const value = firstAvailable(
      record,
      definition.keys
    );

    return definition.classify(value);
  });

  const valid = answers.filter(
    answer => answer !== null
  );

  const met = valid.filter(Boolean).length;

  const notMet = valid.length - met;

  return {
    key: definition.key,

    label: definition.label,

    target: definition.target,

    n: valid.length,

    missing: records.length - valid.length,

    met,

    notMet,

    percent: valid.length
      ? met / valid.length * 100
      : null
  };
}


/* =========================================================
   8. AEROBIC PHYSICAL ACTIVITY
========================================================= */

/**
 * Guideline:
 * At least 150 minutes of moderate-to-vigorous
 * aerobic physical activity per week.
 *
 * Categories:
 * <30 minutes                  = Does not meet
 * 30 to <90 minutes            = Does not meet
 * 90 to <150 minutes           = Does not meet
 * 150 to 300 minutes           = Meets
 * >300 minutes                 = Meets
 *
 * Supports category labels and numeric minute values.
 */

export function aerobicMeetsGuideline(value) {
  const answer = normalise(value);

  if (!answer) {
    return null;
  }

  if (
    /^(<|less than|under)\s*30/.test(answer)
  ) {
    return false;
  }

  if (
    /^30\s*(to|-)\s*<?\s*90/.test(answer)
  ) {
    return false;
  }

  if (
    /^90\s*(to|-)\s*<?\s*150/.test(answer)
  ) {
    return false;
  }

  if (
    /^150\s*(to|-)\s*300/.test(answer)
  ) {
    return true;
  }

  if (
    /^(>|more than|over)\s*300/.test(answer)
  ) {
    return true;
  }

  const number = numericValue(value);

  if (number !== null) {
    return number >= 150;
  }

  return null;
}


/* =========================================================
   9. MUSCLE-STRENGTHENING ACTIVITY
========================================================= */

/**
 * Guideline:
 * At least 2 days per week.
 *
 * 0 or 1 day = Does not meet
 * 2–7 days   = Meets
 */

export function strengthMeetsGuideline(value) {
  const answer = normalise(value);

  if (!answer) {
    return null;
  }

  const match = answer.match(
    /^([0-7])\s*days?$/
  );

  if (match) {
    return Number(match[1]) >= 2;
  }

  const number = numericValue(value);

  if (
    number !== null &&
    number >= 0 &&
    number <= 7
  ) {
    return number >= 2;
  }

  return null;
}


/* =========================================================
   10. HEALTHIER MEALS AND BEVERAGE CHOICES
========================================================= */

/**
 * Guideline:
 * At least 5 times per week.
 *
 * Never                 = Does not meet
 * 1–2 times per week    = Does not meet
 * 3–4 times per week    = Does not meet
 * 5–6 times per week    = Meets
 * 7 times per week      = Meets
 */

export function healthyChoicesMeetsGuideline(value) {
  const answer = normalise(value);

  if (!answer) {
    return null;
  }

  if (
    answer === "never" ||
    /^1\s*-\s*2\s*times?(?:\s*a\s*week)?$/.test(answer) ||
    /^3\s*-\s*4\s*times?(?:\s*a\s*week)?$/.test(answer)
  ) {
    return false;
  }

  if (
    /^5\s*-\s*6\s*times?(?:\s*a\s*week)?$/.test(answer) ||
    /^7\s*times?(?:\s*a\s*week)?$/.test(answer)
  ) {
    return true;
  }

  const number = numericValue(value);

  if (
    number !== null &&
    number >= 0 &&
    number <= 7
  ) {
    return number >= 5;
  }

  return null;
}


/* =========================================================
   11. SEDENTARY BEHAVIOUR
========================================================= */

/**
 * User-specified thresholds:
 *
 * Low:       <6 hours
 * Moderate:  6–8 hours inclusive
 * High:      >8 hours
 */

export function sedentaryCategory(value) {
  if (value === null || value === undefined) {
    return null;
  }

  const answer = normalise(value);

  if (!answer) {
    return null;
  }

  if (answer === "low") {
    return "Low";
  }

  if (answer === "moderate") {
    return "Moderate";
  }

  if (answer === "high") {
    return "High";
  }

  const hours = numericValue(value);

  if (
    hours !== null &&
    hours >= 0
  ) {
    if (hours < 6) return "Low";
    if (hours <= 8) return "Moderate";

    return "High";
  }

  const match = answer.match(
    /(\d+(?:\.\d+)?)\s*(?:hours?|hrs?)/
  );

  if (match) {
    const parsedHours = Number(match[1]);

    if (parsedHours < 6) return "Low";
    if (parsedHours <= 8) return "Moderate";

    return "High";
  }

  return null;
}


export function sedentaryMeetsGuideline(value) {
  const category = sedentaryCategory(value);

  if (!category) {
    return null;
  }

  return (
    category === "Low" ||
    category === "Moderate"
  );
}


/* =========================================================
   12. BLOOD PRESSURE CATEGORY SUPPORT
========================================================= */

/**
 * Blood pressure categories:
 *
 * Normal:
 * SBP <130 AND DBP <85
 *
 * High-normal:
 * SBP 130–139 OR DBP 85–89
 *
 * Grade 1 hypertension:
 * SBP 140–159 OR DBP 90–99
 *
 * Grade 2 hypertension:
 * SBP >=160 OR DBP >=100
 *
 * The more severe reading determines the category.
 * Explicit "No" to completion means no classification.
 *
 * Both readings must pass the data-cleaning ranges.
 */

export function bpCategory(
  systolic,
  diastolic,
  completed = null
) {
  const completion = normalise(completed);

  if (
    ["no", "n", "false", "0"].includes(completion)
  ) {
    return null;
  }

  const sbp = numericValue(systolic);
  const dbp = numericValue(diastolic);

  if (
    !isValidAssessmentValue("sbp", sbp) ||
    !isValidAssessmentValue("dbp", dbp)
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
   13. BMI AND PERCENTAGE BODY FAT
========================================================= */

function classifyRange(value, lower, upper) {
  const number = numericValue(value);

  if (
    number === null ||
    number <= 0
  ) {
    return null;
  }

  if (number < lower) {
    return "Under";
  }

  if (number <= upper) {
    return "Normal";
  }

  return "Over";
}


/**
 * BMI classification based on WHO categories:
 *
 * Underweight:  BMI <18.5
 * Normal weight: BMI 18.5–24.9
 * Overweight:   BMI 25.0–29.9
 * Obese:        BMI >=30
 */

export function bmiCategory(value) {
  const number = numericValue(value);

  if (
    number === null ||
    !Number.isFinite(number) ||
    number <= 0
  ) {
    return null;
  }

  if (number < 18.5) {
    return "Underweight";
  }

  if (number < 25) {
    return "Normal weight";
  }

  if (number < 30) {
    return "Overweight";
  }

  return "Obese";
}

/**
 * PBF adapted ranges:
 * Male: 10–20%
 * Female: 18–28%
 *
 * The measurement must also pass the 5–70%
 * data-cleaning range.
 */

export function pbfCategory(value, sex) {
  if (!isValidAssessmentValue("fat", value)) {
    return null;
  }

  const gender = normalise(sex);

  if (gender === "male") {
    return classifyRange(value, 10, 20);
  }

  if (gender === "female") {
    return classifyRange(value, 18, 28);
  }

  return null;
}


/* =========================================================
   14. SKELETAL MUSCLE MASS CATEGORY
========================================================= */

/**
 * SMM category is taken directly from the supplied
 * Tableau SMM Indicator field.
 *
 * Only recognised classifications are accepted.
 * Raw numerical SMM measurements are never treated
 * as category labels.
 */
export function smmCategory(value) {
  const answer = normalise(value);

  if (!answer) {
    return null;
  }

  if (
    answer === "under" ||
    answer.includes("under ")
  ) {
    return "Under";
  }

  if (
    answer === "normal" ||
    answer.includes("normal ")
  ) {
    return "Normal";
  }

  if (
    answer === "over" ||
    answer.includes("over ")
  ) {
    return "Over";
  }

  return null;
}


/* =========================================================
   15. READINESS RESPONSE MAPPING
========================================================= */

export function classifyReadiness(value) {
  const answer = normalise(value);

  if (!answer) {
    return null;
  }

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

  return null;
}


/* =========================================================
   16. FITNESS RESULT HELPERS
========================================================= */

/**
 * Create a participant-level fitness classification.
 *
 * The fitness-norms.js module handles the reference
 * thresholds. This module prepares the participant record
 * and calculates the highest valid handgrip attempt.
 *
 * Invalid assessment values are changed to null before
 * fitness classification.
 */

function analyseFitnessParticipant(record) {
  const bestGrip = handgripBest(record);

  const worseShoulder = shoulderMobilityBest(record);

  const rawBalance = numericValue(
    record.balance ?? record.bal
  );

  const rawStep = numericValue(
    record.step ?? record.stepHR
  );

  const rawSitStand = numericValue(
    record.sitStand
  );

  const rawSBP = numericValue(record.sbp);
  const rawDBP = numericValue(record.dbp);

  const rawBMI = numericValue(record.bmi);
  const rawFat = numericValue(record.fat);
  const rawSMM = numericValue(record.smm);

  const validBalance = isValidAssessmentValue(
    "balance",
    rawBalance
  )
    ? rawBalance
    : null;

  const validStep = isValidAssessmentValue(
    "step",
    rawStep
  )
    ? rawStep
    : null;

  const validSitStand = isValidAssessmentValue(
    "sitStand",
    rawSitStand
  )
    ? rawSitStand
    : null;

  const fitnessRecord = {
    ...record,

    // Body composition
    bmi: isValidAssessmentValue("bmi", rawBMI)
      ? rawBMI
      : null,

    fat: isValidAssessmentValue("fat", rawFat)
      ? rawFat
      : null,

    smm: isValidAssessmentValue("smm", rawSMM)
      ? rawSMM
      : null,

    // Fitness assessments
    grip: bestGrip,

    shoulder: worseShoulder,

    balance: validBalance,

    bal: validBalance,

    sitStand: validSitStand,

    step: validStep,

    stepHR: validStep,

    // Blood pressure
    sbp: isValidAssessmentValue("sbp", rawSBP)
      ? rawSBP
      : null,

    dbp: isValidAssessmentValue("dbp", rawDBP)
      ? rawDBP
      : null,

    ageYears:
      numericValue(record.ageYears) ??
      numericValue(record.actualAge)
  };

  return {
    id: record.id ?? null,

    agency: record.agency ?? null,

    ageYears: fitnessRecord.ageYears,

    sex: record.sex ?? null,

    gripBest: bestGrip,

    results: classifyFitness(fitnessRecord)
  };
}


/**
 * Summarise the number and percentage of participants
 * in each fitness classification.
 */

function fitnessCategorySummary(
  fitnessResults,
  key,
  totalParticipants
) {
  const categoryCounts = {};

  let validN = 0;

  for (const participant of fitnessResults) {
    const category =
      participant.results?.[key]?.category;

    if (
      category === null ||
      category === undefined ||
      String(category).trim() === ""
    ) {
      continue;
    }

    categoryCounts[category] =
      (categoryCounts[category] || 0) + 1;

    validN++;
  }

  const categories = Object.entries(categoryCounts)
    .map(([label, count]) => ({
      label,
      count,

      percent: validN
        ? count / validN * 100
        : null
    }));

  return {
    key,

    n: validN,

    missing: totalParticipants - validN,

    categories
  };
}


/**
 * Return the fitness summary model used by the renderer.
 */

function buildFitnessSummary(
  fitnessResults,
  totalParticipants
) {
  const definitions = [
    {
      key: "shoulder",
      label: "Shoulder mobility",
      unit: "cm"
    },
    {
      key: "grip",
      label: "Handgrip strength",
      unit: "kg"
    },
    {
      key: "balance",
      label: "Single-leg balance",
      unit: "seconds"
    },
    {
      key: "sitStand",
      label: "Sit-to-Stand",
      unit: "repetitions"
    },
    {
      key: "step",
      label: "3-Minute Step Test",
      unit: "bpm"
    }
  ];

  return definitions.map(definition => ({
    ...definition,

    ...fitnessCategorySummary(
      fitnessResults,
      definition.key,
      totalParticipants
    )
  }));
}


/* =========================================================
   17. MAIN ANALYSIS FUNCTION
========================================================= */

export function analyse(records = []) {
  if (!Array.isArray(records)) {
    throw new TypeError(
      "analyse() expects an array of participant records."
    );
  }


  /* -------------------------------------------------------
     A. FITNESS AND HEALTH MEASURES
  ------------------------------------------------------- */

  const measureDefinitions = [
    ["bmi", "BMI", "kg/m²"],
    ["fat", "Percentage body fat", "%"],
    ["smm", "Skeletal muscle mass", "kg"],
    ["sbp", "Systolic blood pressure", "mmHg"],
    ["dbp", "Diastolic blood pressure", "mmHg"],
    ["bal", "Single-leg balance", "seconds"],
    ["shoulder", "Shoulder mobility (worse shoulder)", "cm"],
    ["grip", "Handgrip strength (best of six attempts)", "kg"],
    ["sitStand", "Sit-to-Stand", "repetitions"],
    ["stepHR", "3-minute step-test recovery heart rate", "bpm"]
  ];

  const measures = measureDefinitions.map(
    ([key, label, unit]) => {
      const measureSummary =
        key === "grip"
          ? handgripSummary(records)
          : key === "shoulder"
            ? shoulderMobilitySummary(records)
            : summary(records, key);

      return {
        key,
        label,
        unit,
        ...measureSummary
      };
    }
  );


  /* -------------------------------------------------------
     B. FITNESS NORM CLASSIFICATIONS
  ------------------------------------------------------- */

  const fitnessResults = records.map(
    analyseFitnessParticipant
  );

  const fitnessSummary = buildFitnessSummary(
    fitnessResults,
    records.length
  );


  /* -------------------------------------------------------
     C. LIFESTYLE BEHAVIOUR INDICATORS

     Order is important because report-renderer.js
     uses the following positions:

     [0] Aerobic activity
     [1] Healthier meals and beverages
     [2] Muscle-strengthening activity
     [3] Sedentary behaviour guideline
  ------------------------------------------------------- */

  const behaviourDefinitions = [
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

      target: "8 hours or less per day",

      keys: [
        "sedentaryCat",
        "sedentary"
      ],

      classify: sedentaryMeetsGuideline
    }
  ];

  const behavior = behaviourDefinitions.map(
    definition =>
      behaviourSummary(records, definition)
  );


  /* -------------------------------------------------------
     D. READINESS TO CHANGE
  ------------------------------------------------------- */

  const readiness = Object.fromEntries(
    readinessStages.map(stage => [stage, 0])
  );

  let readinessMissing = 0;

  records.forEach(record => {
    const response =
      record.readinessResponse ??
      record.readiness;

    const stage = classifyReadiness(response);

    if (stage) {
      readiness[stage]++;
    } else {
      readinessMissing++;
    }
  });

  const rN = Object.values(readiness)
    .reduce((sum, value) => sum + value, 0);


  /* -------------------------------------------------------
     E. PERCEPTION OF HEALTH AND WELL-BEING
  ------------------------------------------------------- */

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


  /* -------------------------------------------------------
     F. DEMOGRAPHIC SUMMARIES
  ------------------------------------------------------- */

  const demographics = [
    "age",
    "sex",
    "designation"
  ].map(key => ({
    key,

    label:
      key === "age"
        ? "Age group"
        : key === "sex"
          ? "Sex"
          : "Designation",

    ...categorySummary(records, key)
  }));


  /* -------------------------------------------------------
     G. BLOOD PRESSURE SUMMARY
  ------------------------------------------------------- */

  const bpRecords = records.map(record => ({
    ...record,

    bpCategory: bpCategory(
      record.sbp,
      record.dbp,
      record.bpComplete
    )
  }));

  const bloodPressure = categorySummary(
    bpRecords,
    "bpCategory"
  );


  /* -------------------------------------------------------
     H. BODY COMPOSITION CATEGORY SUMMARIES
  ------------------------------------------------------- */

  const bodyCompositionRecords = records.map(record => {
    const bmi = numericValue(record.bmi);
    const fat = numericValue(record.fat);
    const smm = numericValue(record.smm);

    const validBMI = isValidAssessmentValue("bmi", bmi);
    const validFat = isValidAssessmentValue("fat", fat);
    const validSMM = isValidAssessmentValue("smm", smm);

    return {
      ...record,

      // BMI category only retained for valid BMI values.
      bmiCat: validBMI
        ? (
            record.bmiCat ??
            bmiCategory(bmi)
          )
        : null,

      // PBF category only retained for valid PBF values.
      pbfCategory: validFat
        ? (
            record.pbfCategory ??
            pbfCategory(fat, record.sex)
          )
        : null,

      // SMM category is retained only when the numerical
      // SMM measurement is present and within 10–80 kg.
      smmCat: validSMM
        ? smmCategory(record.smmCat)
        : null
    };
  });

  const bodyComposition = {
    bmi: categorySummary(
      bodyCompositionRecords,
      "bmiCat"
    ),

    pbf: categorySummary(
      bodyCompositionRecords,
      "pbfCategory"
    ),

    smm: categorySummary(
      bodyCompositionRecords,
      "smmCat"
    )
  };


  /* -------------------------------------------------------
     I. SEDENTARY CATEGORY SUMMARY
  ------------------------------------------------------- */

  const sedentaryRecords = records.map(record => ({
    ...record,

    sedentaryCat: sedentaryCategory(
      record.sedentaryCat ??
      record.sedentary
    )
  }));

  const sedentary = categorySummary(
    sedentaryRecords,
    "sedentaryCat"
  );


  /* -------------------------------------------------------
     J. RETURN COMPLETE ANALYSIS MODEL
  ------------------------------------------------------- */

  return {
    n: records.length,

    measures,

    fitnessResults,

    fitnessSummary,

    behavior,

    readiness,

    rN,

    readinessMissing,

    perception,

    demographics,

    bloodPressure,

    bodyComposition,

    sedentary
  };
}
