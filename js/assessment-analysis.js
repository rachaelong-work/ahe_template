/**
 * AHE descriptive analysis:
 * uses valid responses and transparent denominators.
 */

export const readinessStages = [
  "Precontemplation",
  "Contemplation",
  "Preparation",
  "Action",
  "Maintenance"
];

export const numericValues = (records, key) =>
  records
    .map(record => record[key])
    .filter(value =>
      typeof value === "number" &&
      Number.isFinite(value)
    );

export const average = values =>
  values.length
    ? values.reduce((a, b) => a + b, 0) / values.length
    : null;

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
    missing: records.length - values.length,
    mean: average(values),
    median: median(values),
    sd: standardDeviation(values),
    min: values.length ? Math.min(...values) : null,
    max: values.length ? Math.max(...values) : null
  };
}

export function counts(records, key) {
  const result = {};

  for (const record of records) {
    const value = String(record[key] ?? "").trim();

    if (value) {
      result[value] = (result[value] || 0) + 1;
    }
  }

  return result;
}

export function categorySummary(records, key) {
  const count = counts(records, key);

  const n = Object.values(count).reduce(
    (sum, value) => sum + value,
    0
  );

  return {
    n,
    missing: records.length - n,

    categories: Object.entries(count).map(([label, count]) => ({
      label,
      count,
      percent: n ? count / n * 100 : null
    }))
  };
}

export function crossCounts(records, category, group) {
  const result = {};

  for (const record of records) {
    const groupValue = String(record[group] ?? "").trim();
    const categoryValue = String(record[category] ?? "").trim();

    if (!groupValue || !categoryValue) continue;

    result[groupValue] ??= {};

    result[groupValue][categoryValue] =
      (result[groupValue][categoryValue] || 0) + 1;
  }

  return result;
}

export function subgroupTable(records, category, group) {
  const matrix = crossCounts(records, category, group);

  return Object.entries(matrix)
    .map(([groupName, cells]) => {
      const n = Object.values(cells).reduce(
        (sum, value) => sum + value,
        0
      );

      return {
        group: groupName,
        n,

        categories: Object.entries(cells).map(([label, count]) => ({
          label,
          count,
          percent: n ? count / n * 100 : 0
        }))
      };
    })
    .sort((a, b) =>
      a.group.localeCompare(
        b.group,
        undefined,
        { numeric: true }
      )
    );
}

const normalise = value =>
  String(value ?? "")
    .toLowerCase()
    .replace(/[–—−]/g, "-")
    .replace(/\s+/g, " ")
    .trim();

/**
 * Aerobic response categories supplied in the CSV:
 * <30mins
 * 30-90mins
 * 90 to <150mins
 * 150 to <300mins
 * >300 mins
 *
 * Meets guideline: 150 to <300 and >300 mins.
 */
function classifyAerobic(value) {
  const answer = normalise(value).replace(/\s+/g, "");

  if (!answer) return null;

  if (
    /^(150to<300|150-<300|150to300|>300|over300)/.test(answer)
  ) {
    return true;
  }

  if (
    /^(<30|30-90|30to90|90to<150|90-<150)/.test(answer)
  ) {
    return false;
  }

  if (/^150.*300/.test(answer) || /^>300/.test(answer)) {
    return true;
  }

  if (
    /^<30/.test(answer) ||
    /^30.*90/.test(answer) ||
    /^90.*150/.test(answer)
  ) {
    return false;
  }

  return null;
}

/**
 * Strength-training response categories:
 * 0–7 days per week.
 *
 * Meets guideline: 2 days or more.
 */
function classifyStrength(value) {
  const answer = normalise(value);

  if (!answer) return null;

  const match = answer.match(/(?:^|\D)([0-7])(?:\D|$)/);

  return match ? Number(match[1]) >= 2 : null;
}

/**
 * Healthier meal and beverage response categories:
 * Never
 * 1-2 times
 * 3-4 times
 * 5-6 times
 * 7 times
 *
 * Meets guideline: 5-6 times or 7 times.
 */
function classifyHealthy(value) {
  const answer = normalise(value);

  if (!answer) return null;

  if (/^(5\s*-\s*6|7)\s*times?/.test(answer)) {
    return true;
  }

  if (
    answer === "never" ||
    /^(1\s*-\s*2|3\s*-\s*4)\s*times?/.test(answer)
  ) {
    return false;
  }

  return null;
}

function behaviorSummary(
  records,
  key,
  label,
  target,
  classify
) {
  const responseKey =
    key === "aerobic"
      ? "aerobicResponse"
      : key === "strengthDays"
        ? "strengthResponse"
        : "healthyResponse";

  const results = records.map(record =>
    classify(record[responseKey])
  );

  const valid = results.filter(value => value !== null);
  const met = valid.filter(Boolean).length;

  return {
    key,
    label,
    target,
    n: valid.length,
    missing: records.length - valid.length,
    met,
    notMet: valid.length - met,
    percent: valid.length
      ? met / valid.length * 100
      : null
  };
}

export function analyse(records) {
  const measureDefs = [
    ["bmi", "Body mass index", "kg/m²"],
    ["fat", "Percentage body fat", "%"],
    ["smm", "Skeletal muscle mass", "kg"],
    ["sbp", "Systolic blood pressure", "mmHg"],
    ["dbp", "Diastolic blood pressure", "mmHg"],
    ["bal", "Single-leg balance (s)", "seconds"],
    ["shoulder", "Shoulder mobility (cm)", "cm"],
    ["grip", "Handgrip strength (kg)", "kg"],
    ["sitStand", "Sit-to-Stand (reps)", "repetitions"],
    ["stepHR", "3-minute step-test recovery heart rate (bpm)", "bpm"]
  ];

  const measures = measureDefs.map(([key, label, unit]) => ({
    key,
    label,
    unit,
    ...summary(records, key)
  }));

  const behavior = [
    behaviorSummary(
      records,
      "aerobic",
      "Aerobic physical activity",
      "At least 150 minutes per week",
      classifyAerobic
    ),

    behaviorSummary(
      records,
      "healthyChoices",
      "Healthier meals and beverages",
      "At least 5 times per week",
      classifyHealthy
    ),

    behaviorSummary(
      records,
      "strengthDays",
      "Muscle-strengthening exercise",
      "At least 2 days per week",
      classifyStrength
    )
  ];

  const readinessRaw = counts(records, "readiness");
  const readiness = {};

  for (const stage of readinessStages) {
    const found = Object.entries(readinessRaw).find(([label]) => {
      const value = normalise(label);

      return value === normalise(stage) ||
        (
          stage === "Precontemplation" &&
          value.includes("precontempl")
        ) ||
        (
          stage === "Contemplation" &&
          value.includes("contempl") &&
          !value.includes("precontempl")
        ) ||
        (
          stage === "Preparation" &&
          (
            value.includes("prepar") ||
            value.includes("plan to change")
          )
        ) ||
        (
          stage === "Action" &&
          value.includes("action")
        ) ||
        (
          stage === "Maintenance" &&
          value.includes("maint")
        );
    });

    readiness[stage] = found ? found[1] : 0;
  }

  const rN = Object.values(readiness).reduce(
    (sum, value) => sum + value,
    0
  );

  const perceptionDefs = [
    ["perHealth", "Health & well-being"],
    ["perActive", "Sport to stay active"],
    ["perSocial", "Social connectedness"],
    ["perProductivity", "Productivity"],
    ["perLeadership", "Leadership support"]
  ];

  const perception = perceptionDefs.map(([key, label]) => ({
    key,
    label,
    ...summary(records, key)
  }));

  const demographics = ["age", "sex", "designation"].map(key => ({
    key,
    label:
      key === "age"
        ? "Age group"
        : key === "sex"
          ? "Sex"
          : "Designation",
    ...categorySummary(records, key)
  }));

  return {
    n: records.length,
    measures,
    behavior,
    readiness,
    rN,
    perception,
    demographics
  };
}
