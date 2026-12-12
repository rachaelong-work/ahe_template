
/**
 * AHE CORPORATE HEALTH & FITNESS REPORT GENERATOR
 * fitness-norms.js
 *
 * Source: ASTAR AHE Report.docx
 * Tables 10a, 10b, 10c, 10e and 10f.
 *
 * Handgrip input is the highest value from six attempts:
 * three left-hand attempts and three right-hand attempts.
 *
 * DATA CLEANING:
 * Values outside the accepted assessment ranges are not classified.
 * ASTAR norm tables and classification thresholds are unchanged.
 */

const toNumber = value => {
  if (value === null || value === undefined || value === "") {
    return null;
  }

  const n = Number(String(value).replace(/,/g, "").trim());
  return Number.isFinite(n) ? n : null;
};

/* =====================================================
   ACCEPTED ASSESSMENT RANGES
===================================================== */

const VALID_RANGES = {
  shoulder: { min: -50, max: 30 },
  grip: { min: 5, max: 90 },
  balance: { min: 0, max: Infinity },
  sitStand: { min: 5, max: 90 },
  stepHR: { min: 60, max: 220 }
};

/**
 * Returns true when a score is within the accepted range.
 * The minimum and maximum values are inclusive.
 */
function isValidScore(value, range) {
  const score = toNumber(value);

  if (score === null || !range) {
    return false;
  }

  return score >= range.min && score <= range.max;
}

/**
 * Returns a standard result for a score that is outside
 * the accepted measurement range.
 */
function invalidRangeResult(value, range, measureName) {
  const score = toNumber(value);

  return result(
    score,
    null,
    null,
    `${measureName} score is outside the accepted data range (${range.min} to ${range.max}). Not classified.`
  );
}

const normaliseSex = sex => {
  const value = String(sex ?? "").trim().toLowerCase();

  if (value === "male" || value === "m") return "men";
  if (value === "female" || value === "f") return "women";

  return null;
};

const AGE_BANDS = [
  [20, 24], [25, 29], [30, 34], [35, 39],
  [40, 44], [45, 49], [50, 54], [55, 59],
  [60, 64], [65, 69], [70, 74], [75, 79]
];

function closestAgeBand(age, bands = AGE_BANDS) {
  if (!Number.isFinite(age)) return null;

  return bands.reduce((best, band) => {
    const [min, max] = band;
    const distance = age < min
      ? min - age
      : age > max
        ? age - max
        : 0;

    if (!best || distance < best.distance) {
      return { band, distance };
    }

    return best;
  }, null)?.band ?? null;
}

function ageLabel(band) {
  return band ? `${band[0]}–${band[1]}` : "Not available";
}

function result(value, category, ageBand, note = "") {
  return {
    value,
    category,
    ageBand: ageLabel(ageBand),
    note
  };
}

/* =====================================================
   TABLE 10a — SHOULDER MOBILITY
===================================================== */

/*
 * Five age bands from the source table.
 * Each sex has a lower threshold and an upper threshold.
 */

const shoulderNorms = {
  "20–30": {
    men: { below: -3.9, averageUpper: 4.8 },
    women: { below: -3.9, averageUpper: 6.4 }
  },
  "31–40": {
    men: { below: -8.5, averageUpper: 3.7 },
    women: { below: -1.5, averageUpper: 7 }
  },
  "41–50": {
    men: { below: -15.1, averageUpper: -0.5 },
    women: { below: -7.8, averageUpper: 3.9 }
  },
  "51–60": {
    men: { below: -18.5, averageUpper: -4.5 },
    women: { below: -9, averageUpper: 0 }
  },
  "61–65": {
    men: { below: -23, averageUpper: -9.8 },
    women: { below: -11, averageUpper: 0 }
  }
};

function closestShoulderBand(age) {
  const bands = [
    [20, 30, "20–30"],
    [31, 40, "31–40"],
    [41, 50, "41–50"],
    [51, 60, "51–60"],
    [61, 65, "61–65"]
  ];

  if (!Number.isFinite(age)) return null;

  return bands.reduce((best, band) => {
    const [min, max, label] = band;
    const distance = age < min
      ? min - age
      : age > max
        ? age - max
        : 0;

    return !best || distance < best.distance
      ? { label, distance }
      : best;
  }, null);
}

function classifyShoulder(value, age, sex) {
  const score = toNumber(value);
  const gender = normaliseSex(sex);

  if (score === null || !gender || !Number.isFinite(age)) {
    return result(score, null, null, "Missing shoulder score, age or sex");
  }

  if (!isValidScore(score, VALID_RANGES.shoulder)) {
    return invalidRangeResult(
      score,
      VALID_RANGES.shoulder,
      "Shoulder mobility"
    );
  }

  const selectedBand = closestShoulderBand(age);

  if (!selectedBand) {
    return result(score, null, null);
  }

  const limits = shoulderNorms[selectedBand.label]?.[gender];

  if (!limits) {
    return result(
      score,
      null,
      selectedBand.label,
      "No matching sex-specific shoulder norms"
    );
  }

  const category = score < limits.below
    ? "Below Average"
    : score <= limits.averageUpper
      ? "Average"
      : "Above Average";

  const note = selectedBand.distance > 0
    ? "Closest available shoulder age band used, as specified by the source."
    : "";

  return result(score, category, selectedBand.label, note);
}

/* =====================================================
   TABLE 10b — HANDGRIP STRENGTH (kg)
===================================================== */

const gripNorms = {
  men: [
    [20, 24, 36.8, 56.6],
    [25, 29, 37.7, 57.5],
    [30, 34, 36.0, 55.8],
    [35, 39, 35.8, 55.6],
    [40, 44, 35.5, 55.3],
    [45, 49, 34.7, 54.5],
    [50, 54, 32.9, 50.7],
    [55, 59, 30.7, 48.5],
    [60, 64, 30.2, 48.0],
    [65, 69, 28.2, 44.0],
    [70, 99, 21.3, 35.1]
  ],
  women: [
    [20, 24, 21.5, 35.3],
    [25, 29, 25.6, 41.4],
    [30, 34, 21.5, 35.3],
    [35, 39, 20.3, 34.1],
    [40, 44, 18.9, 32.7],
    [45, 49, 18.6, 32.4],
    [50, 54, 18.1, 31.9],
    [55, 59, 17.7, 31.5],
    [60, 64, 17.2, 31.0],
    [65, 69, 15.4, 27.2],
    [70, 99, 14.7, 24.5]
  ]
};

function classifyGrip(value, age, sex) {
  const score = toNumber(value);
  const gender = normaliseSex(sex);

  if (score === null || !gender || !Number.isFinite(age)) {
    return result(score, null, null, "Missing score, age or sex");
  }

  if (!isValidScore(score, VALID_RANGES.grip)) {
    return invalidRangeResult(
      score,
      VALID_RANGES.grip,
      "Handgrip"
    );
  }

  const rows = gripNorms[gender];

  const row = rows.find(([min, max]) => age >= min && age <= max)
    ?? rows.reduce((best, current) => {
      const distance = age < current[0]
        ? current[0] - age
        : age > current[1]
          ? age - current[1]
          : 0;

      return !best || distance < best.distance
        ? { row: current, distance }
        : best;
    }, null)?.row;

  if (!row) return result(score, null, null);

  const [min, max, belowLimit, averageLimit] = row;

  const category = score < belowLimit
    ? "Below Average"
    : score <= averageLimit
      ? "Average"
      : "Above Average";

  return result(score, category, [min, max]);
}

/* =====================================================
   TABLE 10c — SINGLE-LEG BALANCE, EYES CLOSED (seconds)
===================================================== */

const balanceNorms = {
  men: [
    [20, 24, 18, 41],
    [25, 29, 15, 35],
    [30, 34, 13, 29],
    [35, 39, 12, 27],
    [40, 44, 10, 21],
    [45, 49, 9, 19],
    [50, 54, 8, 16],
    [55, 59, 7, 13],
    [60, 64, 7, 14],
    [65, 69, 6, 12]
  ],
  women: [
    [20, 24, 16, 36],
    [25, 29, 15, 32],
    [30, 34, 13, 28],
    [35, 39, 10, 23],
    [40, 44, 8, 18],
    [45, 49, 7, 15],
    [50, 54, 6, 13],
    [55, 59, 6, 10],
    [60, 64, 6, 12],
    [65, 69, 5, 10]
  ]
};

function classifyBalance(value, age, sex) {
  const score = toNumber(value);
  const gender = normaliseSex(sex);

  if (score === null || !gender || !Number.isFinite(age)) {
    return result(score, null, null, "Missing score, age or sex");
  }

  if (!isValidScore(score, VALID_RANGES.balance)) {
    return invalidRangeResult(
      score,
      VALID_RANGES.balance,
      "Single-leg balance"
    );
  }

  const rows = balanceNorms[gender];

  const row = rows.find(([min, max]) => age >= min && age <= max)
    ?? rows.reduce((best, current) => {
      const distance = age < current[0]
        ? current[0] - age
        : age > current[1]
          ? age - current[1]
          : 0;

      return !best || distance < best.distance
        ? { row: current, distance }
        : best;
    }, null)?.row;

  if (!row) return result(score, null, null);

  const [min, max, belowLimit, averageLimit] = row;

  const category = score < belowLimit
    ? "Below Average"
    : score <= averageLimit
      ? "Average"
      : "Above Average";

  return result(score, category, [min, max]);
}

/* =====================================================
   TABLE 10e — SIT-TO-STAND (repetitions)
===================================================== */

const sitStandNorms = {
  men: [
    [20, 24, 41, 57],
    [25, 29, 40, 56],
    [30, 34, 40, 56],
    [35, 39, 38, 58],
    [40, 44, 37, 53],
    [45, 49, 35, 52],
    [50, 54, 35, 53],
    [55, 59, 33, 48],
    [60, 64, 31, 46],
    [65, 69, 29, 44],
    [70, 74, 27, 40],
    [75, 79, 25, 37]
  ],
  women: [
    [20, 24, 39, 55],
    [25, 29, 40, 54],
    [30, 34, 37, 51],
    [35, 39, 37, 50],
    [40, 44, 35, 48],
    [45, 49, 35, 50],
    [50, 54, 33, 47],
    [55, 59, 30, 43],
    [60, 64, 28, 40],
    [65, 69, 27, 40],
    [70, 74, 25, 36],
    [75, 79, 22, 30]
  ]
};

function classifySitStand(value, age, sex) {
  const score = toNumber(value);
  const gender = normaliseSex(sex);

  if (score === null || !gender || !Number.isFinite(age)) {
    return result(score, null, null, "Missing score, age or sex");
  }

  if (!isValidScore(score, VALID_RANGES.sitStand)) {
    return invalidRangeResult(
      score,
      VALID_RANGES.sitStand,
      "Sit-to-stand"
    );
  }

  const rows = sitStandNorms[gender];

  const row = rows.find(([min, max]) => age >= min && age <= max)
    ?? rows.reduce((best, current) => {
      const distance = age < current[0]
        ? current[0] - age
        : age > current[1]
          ? age - current[1]
          : 0;

      return !best || distance < best.distance
        ? { row: current, distance }
        : best;
    }, null)?.row;

  if (!row) return result(score, null, null);

  const [min, max, belowLimit, averageLimit] = row;

  const category = score < belowLimit
    ? "Below Average"
    : score <= averageLimit
      ? "Average"
      : "Above Average";

  return result(score, category, [min, max]);
}

/* =====================================================
   TABLE 10f — 3-MINUTE STEP TEST (bpm)
===================================================== */

const stepNorms = {
  men: {
    "18–25": [
      [124, 157, "Very Poor"],
      [111, 119, "Poor"],
      [102, 107, "Below Average"],
      [95, 100, "Average"],
      [88, 93, "Above Average"],
      [79, 84, "Good"],
      [50, 76, "Excellent"]
    ],
    "26–35": [
      [126, 161, "Very Poor"],
      [114, 121, "Poor"],
      [104, 110, "Below Average"],
      [96, 102, "Average"],
      [88, 94, "Above Average"],
      [79, 85, "Good"],
      [51, 76, "Excellent"]
    ],
    "36–45": [
      [130, 163, "Very Poor"],
      [116, 124, "Poor"],
      [108, 113, "Below Average"],
      [100, 105, "Average"],
      [88, 92, "Above Average"],
      [80, 87, "Good"],
      [49, 76, "Excellent"]
    ],
    "46–55": [
      [131, 159, "Very Poor"],
      [121, 126, "Poor"],
      [113, 119, "Below Average"],
      [103, 111, "Average"],
      [95, 101, "Above Average"],
      [87, 93, "Good"],
      [56, 82, "Excellent"]
    ],
    "56–65": [
      [131, 154, "Very Poor"],
      [119, 128, "Poor"],
      [111, 117, "Below Average"],
      [103, 109, "Average"],
      [97, 100, "Above Average"],
      [86, 94, "Good"],
      [60, 77, "Excellent"]
    ],
    "66+": [
      [130, 151, "Very Poor"],
      [121, 126, "Poor"],
      [114, 118, "Below Average"],
      [104, 110, "Average"],
      [94, 102, "Above Average"],
      [87, 92, "Good"],
      [59, 81, "Excellent"]
    ]
  },
  women: {
    "18–25": [
      [135, 139, "Very Poor"],
      [122, 131, "Poor"],
      [112, 120, "Below Average"],
      [104, 110, "Average"],
      [96, 102, "Above Average"],
      [85, 93, "Good"],
      [52, 81, "Excellent"]
    ],
    "26–35": [
      [134, 171, "Very Poor"],
      [122, 129, "Poor"],
      [113, 119, "Below Average"],
      [104, 110, "Average"],
      [95, 101, "Above Average"],
      [85, 92, "Good"],
      [58, 80, "Excellent"]
    ],
    "36–45": [
      [137, 169, "Very Poor"],
      [124, 132, "Poor"],
      [115, 120, "Below Average"],
      [107, 112, "Average"],
      [100, 104, "Above Average"],
      [89, 96, "Good"],
      [51, 84, "Excellent"]
    ],
    "46–55": [
      [137, 171, "Very Poor"],
      [126, 132, "Poor"],
      [120, 124, "Below Average"],
      [113, 118, "Average"],
      [104, 110, "Above Average"],
      [95, 101, "Good"],
      [63, 91, "Excellent"]
    ],
    "56–65": [
      [141, 174, "Very Poor"],
      [129, 135, "Poor"],
      [119, 127, "Below Average"],
      [113, 118, "Average"],
      [106, 111, "Above Average"],
      [97, 103, "Good"],
      [60, 92, "Excellent"]
    ],
    "66+": [
      [135, 155, "Very Poor"],
      [128, 133, "Poor"],
      [123, 126, "Below Average"],
      [116, 121, "Average"],
      [104, 111, "Above Average"],
      [96, 101, "Good"],
      [70, 92, "Excellent"]
    ]
  }
};

function stepAgeBand(age) {
  if (age <= 25) return "18–25";
  if (age <= 35) return "26–35";
  if (age <= 45) return "36–45";
  if (age <= 55) return "46–55";
  if (age <= 65) return "56–65";
  return "66+";
}

function classifyStep(value, age, sex) {
  const score = toNumber(value);
  const gender = normaliseSex(sex);

  if (score === null || !gender || !Number.isFinite(age)) {
    return result(score, null, null, "Missing score, age or sex");
  }

  if (!isValidScore(score, VALID_RANGES.stepHR)) {
    return invalidRangeResult(
      score,
      VALID_RANGES.stepHR,
      "3-minute step test"
    );
  }

  const band = stepAgeBand(age);
  const rows = stepNorms[gender][band];

  const matched = rows.find(([low, high]) =>
    score >= low && score <= high
  );

  if (matched) {
    return result(score, matched[2], band);
  }

  const nearest = rows.reduce((best, row) => {
    const [low, high, category] = row;
    const distance = score < low
      ? low - score
      : score > high
        ? score - high
        : 0;

    if (!best || distance < best.distance) {
      return { category, distance };
    }

    if (distance === best.distance) {
      const order = [
        "Very Poor",
        "Poor",
        "Below Average",
        "Average",
        "Above Average",
        "Good",
        "Excellent"
      ];

      return order.indexOf(category) < order.indexOf(best.category)
        ? { category, distance }
        : best;
    }

    return best;
  }, null);

  return result(
    score,
    nearest?.category ?? null,
    band,
    "Assigned to the closest category using the source-table guidance."
  );
}

/* =====================================================
   PUBLIC API
===================================================== */

export function classifyFitness(record = {}) {
  const age = toNumber(record.ageYears ?? record.actualAge);
  const sex = record.sex;

  return {
    shoulder: classifyShoulder(record.shoulder, age, sex),
    grip: classifyGrip(record.grip, age, sex),
    balance: classifyBalance(record.bal, age, sex),
    sitStand: classifySitStand(record.sitStand, age, sex),
    step: classifyStep(record.stepHR, age, sex)
  };
}

export function getFitnessNorms() {
  return {
    shoulder: shoulderNorms,
    handgrip: gripNorms,
    balance: balanceNorms,
    sitStand: sitStandNorms,
    step: stepNorms
  };
}
