
import { parseNumeric } from "./utils.js";

export const readinessStages = [
  "Precontemplation",
  "Contemplation",
  "Preparation",
  "Action",
  "Maintenance"
];

function numberValues(records, key) {
  return records
    .map(record => {
      const value = record[key];
      return typeof value === "number" && Number.isFinite(value)
        ? value
        : parseNumeric(value);
    })
    .filter(value => value !== null && Number.isFinite(value));
}

function median(values) {
  if (!values.length) return null;

  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);

  return sorted.length % 2
    ? sorted[mid]
    : (sorted[mid - 1] + sorted[mid]) / 2;
}

function summary(records, key) {
  const values = numberValues(records, key);
  const n = values.length;

  if (!n) {
    return {
      n: 0,
      mean: null,
      median: null,
      sd: null,
      min: null,
      max: null
    };
  }

  const mean = values.reduce((sum, value) => sum + value, 0) / n;
  const variance = values.reduce(
    (sum, value) => sum + Math.pow(value - mean, 2),
    0
  ) / n;

  return {
    n,
    mean,
    median: median(values),
    sd: Math.sqrt(variance),
    min: Math.min(...values),
    max: Math.max(...values)
  };
}

function counts(records, key) {
  const result = {};

  records.forEach(record => {
    const value = String(record[key] ?? "").trim();

    if (!value) return;

    result[value] = (result[value] || 0) + 1;
  });

  return result;
}

export function categorySummary(records, key) {
  const result = counts(records, key);
  const n = Object.values(result).reduce((sum, value) => sum + value, 0);

  return {
    n,
    missing: records.length - n,
    categories: Object.entries(result)
      .map(([label, count]) => ({
        label,
        count,
        percent: n ? count / n * 100 : null
      }))
      .sort((a, b) => b.count - a.count)
  };
}

export function crossCounts(records, category, group) {
  const result = {};

  records.forEach(record => {
    const groupValue = String(record[group] ?? "").trim();
    const categoryValue = String(record[category] ?? "").trim();

    if (!groupValue || !categoryValue) return;

    result[groupValue] ??= {};
    result[groupValue][categoryValue] =
      (result[groupValue][categoryValue] || 0) + 1;
  });

  return result;
}

export function subgroupTable(records, category, group) {
  const matrix = crossCounts(records, category, group);

  return Object.entries(matrix).map(([groupName, cells]) => {
    const n = Object.values(cells).reduce((sum, value) => sum + value, 0);

    return {
      group: groupName,
      n,
      categories: Object.entries(cells).map(([label, count]) => ({
        label,
        count,
        percent: n ? count / n * 100 : 0
      }))
    };
  });
}

function normaliseAnswer(value) {
  return String(value ?? "")
    .toLowerCase()
    .replace(/[–—−]/g, "-")
    .replace(/\s+/g, " ")
    .trim();
}

function classifyAerobic(record) {
  const answer = normaliseAnswer(record.aerobicResponse);

  if (!answer) return null;

  const meets = [
    "150 to <300 mins",
    "150 to 300 mins",
    "150 to <300 minutes",
    "150 to 300 minutes",
    "150 to 300 minutes a week",
    "150 to <300 minutes a week",
    ">300 mins",
    ">300 minutes",
    ">300 minutes a week"
  ];

  const doesNotMeet = [
    "<30 mins",
    "<30 minutes",
    "30-90 mins",
    "30 to <90 mins",
    "30-90 minutes",
    "30 to <90 minutes",
    "90 to <150 mins",
    "90 to <150 minutes"
  ];

  if (meets.includes(answer)) return true;
  if (doesNotMeet.includes(answer)) return false;

  return null;
}

function classifyStrength(record) {
  const answer = normaliseAnswer(record.strengthResponse);
  const match = answer.match(/^([0-7])\s*days?$/);

  if (!match) return null;

  return Number(match[1]) >= 2;
}

function classifyHealthy(record) {
  const answer = normaliseAnswer(record.healthyResponse);

  const meets = [
    "5-6 times",
    "5-6 times a week",
    "5 to 6 times",
    "5 to 6 times a week",
    "7 times",
    "7 times a week"
  ];

  const doesNotMeet = [
    "never",
    "1-2 times",
    "1-2 times a week",
    "1 to 2 times",
    "1 to 2 times a week",
    "3-4 times",
    "3-4 times a week",
    "3 to 4 times",
    "3 to 4 times a week"
  ];

  if (meets.includes(answer)) return true;
  if (doesNotMeet.includes(answer)) return false;

  return null;
}

export function analyse(records) {
  const measureDefinitions = [
    ["bmi", "Body mass index", "kg/m²"],
    ["fat", "Percentage body fat", "%"],
    ["smm", "Skeletal muscle mass", "kg"],
    ["sbp", "Systolic blood pressure", "mmHg"],
    ["dbp", "Diastolic blood pressure", "mmHg"],
    ["bal", "Single-leg balance", "seconds"],
    ["shoulder", "Shoulder mobility", "cm"],
    ["grip", "Handgrip strength", "kg"],
    ["sitStand", "Sit-to-Stand", "repetitions"],
    ["stepHR", "3-minute step-test recovery heart rate", "bpm"]
  ];

  const measures = measureDefinitions.map(([key, label, unit]) => ({
    key,
    label,
    unit,
    ...summary(records, key)
  }));

  const behaviourDefinitions = [
    {
      key: "aerobic",
      label: "Aerobic physical activity",
      target: "At least 150 minutes per week",
      classify: classifyAerobic
    },
    {
      key: "healthyChoices",
      label: "Healthier meals and beverages",
      target: "At least 5 times per week",
      classify: classifyHealthy
    },
    {
      key: "strengthDays",
      label: "Muscle-strengthening exercise",
      target: "At least 2 days per week",
      classify: classifyStrength
    }
  ];

  const behaviour = behaviourDefinitions.map(definition => {
    const answers = records.map(definition.classify);
    const valid = answers.filter(value => value !== null);
    const met = valid.filter(Boolean).length;

    return {
      ...definition,
      n: valid.length,
      missing: records.length - valid.length,
      met,
      notMet: valid.length - met,
      percent: valid.length ? met / valid.length * 100 : null
    };
  });

  const readiness = counts(records, "readiness");
  const readinessN = Object.values(readiness)
    .reduce((sum, value) => sum + value, 0);

  const perceptionDefinitions = [
    ["perHealth", "Health & well-being"],
    ["perActive", "Sport to stay active"],
    ["perSocial", "Social connectedness"],
    ["perProductivity", "Productivity"],
    ["perLeadership", "Leadership support"]
  ];

  const perception = perceptionDefinitions.map(([key, label]) => ({
    key,
    label,
    ...summary(records, key)
  }));

  const demographics = ["age", "sex", "designation"].map(key => ({
    key,
    label: key === "age"
      ? "Age group"
      : key === "sex"
        ? "Sex"
        : "Designation",
    ...categorySummary(records, key)
  }));

  return {
    n: records.length,
    measures,
    behaviour,
    readiness,
    readinessN,
    perception,
    demographics
  };
}
