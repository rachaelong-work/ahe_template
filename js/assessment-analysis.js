
/** AHE descriptive analysis using the adapted norms supplied by the user. */
export const readinessStages = ["Precontemplation", "Contemplation", "Preparation", "Action", "Maintenance"];

export const numericValues = (records, key) =>
  records.map(r => r[key]).filter(v => typeof v === "number" && Number.isFinite(v));

export const average = a =>
  a.length ? a.reduce((s, v) => s + v, 0) / a.length : null;

export function median(a) {
  if (!a.length) return null;
  const s = [...a].sort((x, y) => x - y);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

export function standardDeviation(a) {
  if (a.length < 2) return null;
  const m = average(a);
  return Math.sqrt(a.reduce((s, v) => s + (v - m) ** 2, 0) / (a.length - 1));
}

export function summary(records, key) {
  const v = numericValues(records, key);
  return {
    n: v.length,
    mean: average(v),
    median: median(v),
    sd: standardDeviation(v),
    min: v.length ? Math.min(...v) : null,
    max: v.length ? Math.max(...v) : null
  };
}

export function counts(records, key) {
  const o = {};
  for (const r of records) {
    const v = String(r[key] ?? "").trim();
    if (v) o[v] = (o[v] || 0) + 1;
  }
  return o;
}

export function categorySummary(records, key) {
  const c = counts(records, key);
  const n = Object.values(c).reduce((a, b) => a + b, 0);
  return {
    n,
    missing: records.length - n,
    categories: Object.entries(c).map(([label, count]) => ({
      label,
      count,
      percent: n ? count / n * 100 : null
    }))
  };
}

export function crossCounts(records, category, group) {
  const o = {};
  for (const r of records) {
    const g = String(r[group] ?? "").trim();
    const c = String(r[category] ?? "").trim();
    if (!g || !c) continue;
    o[g] ??= {};
    o[g][c] = (o[g][c] || 0) + 1;
  }
  return o;
}

export function subgroupTable(records, category, group) {
  const matrix = crossCounts(records, category, group);

  return Object.entries(matrix).map(([groupName, cells]) => {
    const n = Object.values(cells).reduce((a, b) => a + b, 0);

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

const norm = s =>
  String(s ?? "").toLowerCase().replace(/\s+/g, " ").trim();

/* AHE adapted blood pressure categories. */
export function classifyBP(sbp, dbp) {
  if (!Number.isFinite(sbp) || !Number.isFinite(dbp)) return null;

  const cat = v =>
    v >= 160 ? 4 :
    v >= 140 ? 3 :
    v >= 130 ? 2 : 1;

  const dia = v =>
    v >= 100 ? 4 :
    v >= 90 ? 3 :
    v >= 85 ? 2 : 1;

  return [
    "",
    "Normal",
    "High-normal",
    "Grade 1 hypertension",
    "Grade 2 hypertension"
  ][Math.max(cat(sbp), dia(dbp))];
}

/* AHE adapted BMI range: 18.5–22.9 kg/m². */
export function classifyBMI(v) {
  if (!Number.isFinite(v)) return null;
  return v < 18.5 ? "Under" : v <= 22.9 ? "Normal" : "Over";
}

/* AHE adapted PBF ranges differ by sex. */
export function classifyPBF(v, sex) {
  if (!Number.isFinite(v)) return null;

  const s = norm(sex);

  if (s === "male") {
    return v < 10 ? "Under" : v <= 20 ? "Normal" : "Over";
  }

  if (s === "female") {
    return v < 18 ? "Under" : v <= 28 ? "Normal" : "Over";
  }

  return null;
}

function stage(v) {
  const s = norm(v);

  if (s.includes("no interest")) return "Precontemplation";
  if (s.includes("planned a change in the next 6 months")) return "Contemplation";
  if (s.includes("plan to change this month")) return "Preparation";
  if (s.includes("recently started")) return "Action";
  if (s.includes("consistently for more than 6 months")) return "Maintenance";

  return null;
}

function categoricalThreshold(v, kind) {
  const s = norm(v);
  if (!s) return null;

  if (kind === "aerobic") {
    if (s.startsWith("<30")) return false;
    if (s.includes("150 to") || s.startsWith(">300")) return true;
    return false;
  }

  if (kind === "strength") {
    const n = Number((s.match(/\d+/) || [])[0]);
    return Number.isFinite(n) ? n >= 2 : null;
  }

  if (kind === "healthy") {
    if (s === "never") return false;
    const n = Number((s.match(/\d+/) || [])[0]);
    return Number.isFinite(n) ? n >= 5 : null;
  }

  return null;
}

/* Convert "7;30" into 7.5 hours. */
function minutesFromTime(v) {
  if (typeof v === "number") return Number.isFinite(v) ? v : null;

  const m = String(v ?? "").match(/^(\d+)\s*[;:,]\s*(\d+)$/);

  return m ? Number(m[1]) + Number(m[2]) / 60 : null;
}

/* User-specified sedentary categories. */
function classifySedentary(hours) {
  if (!Number.isFinite(hours)) return null;
  if (hours < 6) return "Low";
  if (hours <= 8) return "Moderate";
  return "High";
}

export function analyse(records) {
  const enriched = records
    .map(r => ({
      ...r,
      bpCategory: classifyBP(r.sbp, r.dbp),
      bmiCategory: classifyBMI(r.bmi),
      pbfCategory: classifyPBF(r.fat, r.sex),
      readinessStage: stage(r.readiness),
      sedentaryHours: minutesFromTime(r.sedentaryRaw ?? r.sedentary)
    }))
    .map(r => ({
      ...r,
      sedentaryCategory: classifySedentary(r.sedentaryHours)
    }));

  const defs = [
    ["bmi", "BMI", "kg/m²"],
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

  const measures = defs.map(([key, label, unit]) => ({
    key,
    label,
    unit,
    ...summary(enriched, key)
  }));

  
 const normaliseAnswer = value =>
  String(value ?? "")
    .toLowerCase()
    .replace(/[–—−]/g, "-")
    .replace(/\s+/g, " ")
    .trim();

 function aerobicMeets(record) {
  const answer = normaliseAnswer(record.aerobicResponse);

  if (answer) {
   return (
    /^150\s*(?:to\s*<?\s*300|-\s*300)\s*mins?(?:utes?)?$/.test(answer) ||
    /^>\s*300\s*mins?(?:utes?)?$/.test(answer) ||
    /^150\s*to\s*300\s*minutes?$/.test(answer) ||
    /^>\s*300\s*minutes?$/.test(answer)
   );
  }

  return typeof record.aerobic === "number"
   ? record.aerobic >= 150
   : null;
 }

 function strengthMeets(record) {
  const answer = normaliseAnswer(record.strengthResponse);

  if (answer) {
   const match = answer.match(/^([0-7])\s*days?$/);
   return match ? Number(match[1]) >= 2 : null;
  }

  return typeof record.strengthDays === "number"
   ? record.strengthDays >= 2
   : null;
 }

 function healthyMeets(record) {
  const answer = normaliseAnswer(record.healthyResponse);

  if (answer) {
   if (/^5\s*-\s*6\s*times?(?:\s*a\s*week)?$/.test(answer)) {
    return true;
   }

   if (/^7\s*times?(?:\s*a\s*week)?$/.test(answer)) {
    return true;
   }

   if (
    answer === "never" ||
    /^1\s*-\s*2\s*times?(?:\s*a\s*week)?$/.test(answer) ||
    /^3\s*-\s*4\s*times?(?:\s*a\s*week)?$/.test(answer)
   ) {
    return false;
   }

   return null;
  }

  return typeof record.healthyChoices === "number"
   ? record.healthyChoices >= 5
   : null;
 }

 const behaviorDefs = [
  {
   key: "aerobic",
   label: "Aerobic physical activity",
   target: "At least 150 minutes per week",
   classify: aerobicMeets
  },
  {
   key: "healthyChoices",
   label: "Healthier meals and beverages",
   target: "At least 5 times per week",
   classify: healthyMeets
  },
  {
   key: "strengthDays",
   label: "Muscle-strengthening exercise",
   target: "At least 2 days per week",
   classify: strengthMeets
  }
 ];

 const behavior = behaviorDefs.map(def => {
  const classified = records
   .map(record => def.classify(record))
   .filter(value => value !== null);

  const met = classified.filter(Boolean).length;
  const notMet = classified.length - met;

  return {
   ...def,
   n: classified.length,
   missing: records.length - classified.length,
   met,
   notMet,
   percent: classified.length
    ? met / classified.length * 100
    : null
  };
 });

  ].map(d => {
    const vals = enriched
      .map(r => r[d.field] ?? r[d.key])
      .filter(v => v !== null && v !== undefined && String(v).trim() !== "");

    const met = vals.filter(v => d.test(v) === true).length;
    const classified = vals.filter(v => d.test(v) !== null).length;

    return {
      ...d,
      n: classified,
      missing: records.length - classified,
      met,
      notMet: classified - met,
      percent: classified ? met / classified * 100 : null
    };
  });

  const readiness = Object.fromEntries(
    readinessStages.map(s => [
      s,
      enriched.filter(r => r.readinessStage === s).length
    ])
  );

  const rN = Object.values(readiness).reduce((a, b) => a + b, 0);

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
    ...summary(enriched, key)
  }));

  const demographics = ["age", "sex", "designation"].map(key => ({
    key,
    label:
      key === "age" ? "Age group" :
      key === "sex" ? "Sex" : "Designation",
    ...categorySummary(enriched, key)
  }));

  const sedentary = categorySummary(enriched, "sedentaryCategory");

  return {
    records: enriched,
    n: records.length,
    measures,
    behavior,
    readiness,
    rN,
    perception,
    demographics,
    sedentary
  };
}
