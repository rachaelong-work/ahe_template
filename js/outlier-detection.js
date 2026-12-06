
/**
 * outlier-detection.js
 *
 * Detect outliers and optionally exclude flagged
 * measurements without removing entire participants.
 */

export const OUTLIER_RANGES = {
  stepHR: { min: 60, max: 220, label: "3-Minute Step Test" },
  sitStand: { min: 5, max: 90, label: "1-Minute Sit-to-Stand" },
  grip: { min: 5, max: 90, label: "Handgrip Strength" },
  shoulder: { min: -50, max: 30, label: "Shoulder Mobility" },
  bal: { min: 0, max: Infinity, label: "Single-Leg Balance" },
  sbp: { min: 80, max: 240, label: "Systolic Blood Pressure" },
  dbp: { min: 50, max: 140, label: "Diastolic Blood Pressure" },
  fat: { min: 5, max: 70, label: "Percentage Body Fat" },
  bmi: { min: 12, max: 60, label: "BMI" },
  smm: { min: 10, max: 80, label: "Skeletal Muscle Mass" }
};

const MEASURES = Object.keys(OUTLIER_RANGES);

function numeric(value) {
  if (value === null || value === undefined || value === "") {
    return null;
  }

  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

function percentile(sorted, p) {
  if (!sorted.length) return null;

  const position = (sorted.length - 1) * p;
  const lower = Math.floor(position);
  const upper = Math.ceil(position);

  if (lower === upper) return sorted[lower];

  return sorted[lower] +
    (sorted[upper] - sorted[lower]) *
    (position - lower);
}

function calculateIQR(records, key) {
  const range = OUTLIER_RANGES[key];

  const values = records
    .map(record => numeric(record[key]))
    .filter(value =>
      value !== null &&
      value >= range.min &&
      value <= range.max
    )
    .sort((a, b) => a - b);

  // Avoid statistical detection on very small samples.
  if (values.length < 20) return null;

  const q1 = percentile(values, 0.25);
  const q3 = percentile(values, 0.75);
  const iqr = q3 - q1;

  if (iqr === 0) return null;

  return {
    lower: q1 - 1.5 * iqr,
    upper: q3 + 1.5 * iqr
  };
}

/**
 * Detect outliers in the participant dataset.
 *
 * mode:
 * - "range"
 * - "statistical"
 * - "both"
 */
export function detectOutliers(records = [], mode = "both") {
  const flags = [];

  const iqrBounds = {};

  if (mode === "statistical" || mode === "both") {
    MEASURES.forEach(key => {
      iqrBounds[key] = calculateIQR(records, key);
    });
  }

  records.forEach((record, rowIndex) => {
    MEASURES.forEach(key => {
      const value = numeric(record[key]);
      if (value === null) return;

      const range = OUTLIER_RANGES[key];

      const outsideRange =
        value < range.min || value > range.max;

      const bounds = iqrBounds[key];

      const statistical =
        bounds !== null &&
        bounds !== undefined &&
        (value < bounds.lower || value > bounds.upper);

      let reason = null;
      let type = null;

      if (
        outsideRange &&
        (mode === "range" || mode === "both")
      ) {
        type = "Invalid";
        reason = "Outside accepted measurement range";
      } else if (
        !outsideRange &&
        statistical &&
        (mode === "statistical" || mode === "both")
      ) {
        type = "Statistical";
        reason = "Outside 1.5 × IQR";
      }

      if (!type) return;

      flags.push({
        rowIndex,
        participantId: record.id ?? rowIndex + 1,
        agency: record.agency ?? "Unknown",
        measure: key,
        label: range.label,
        value,
        type,
        reason
      });
    });
  });

  return flags;
}

/**
 * Create a cleaned dataset.
 *
 * Flagged measurements are set to null.
 * All other measurements remain unchanged.
 */
export function cleanOutliers(records = [], flags = []) {
  const cleaned = records.map(record => ({ ...record }));

  flags.forEach(flag => {
    const record = cleaned[flag.rowIndex];

    if (!record) return;

    record[flag.measure] = null;

    // Clear derived categories when source values are excluded.
    if (flag.measure === "bmi") {
      record.bmiCat = null;
    }

    if (flag.measure === "fat") {
      record.pbfCategory = null;
    }

    if (flag.measure === "smm") {
      record.smmCat = null;
    }

    if (
      flag.measure === "sbp" ||
      flag.measure === "dbp"
    ) {
      record.bpCategory = null;
    }
  });

  return cleaned;
}
