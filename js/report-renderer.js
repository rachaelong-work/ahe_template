
/** Responsive report renderer. All counts and percentages are computed from selected records. */
import { $, escapeHTML } from "./utils.js";
import {
  analyse,
  categorySummary,
  subgroupTable as calculateSubgroupTable,
  readinessStages
} from "./assessment-analysis.js";

const esc = escapeHTML;

const colors = [
  "#286c9f",
  "#39977c",
  "#d49a32",
  "#7c69a8",
  "#d45d62",
  "#5d91b8",
  "#88a94e",
  "#b87543"
];

const fmt = (value, decimals = 1) => {
  if (value == null || !Number.isFinite(Number(value))) return "—";

  return Number(value).toLocaleString("en-SG", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals
  });
};

const pct = (numerator, denominator) =>
  denominator ? `${fmt(numerator / denominator * 100, 1)}%` : "—";


/* =========================================================
   1. SHARED FIGURE HELPERS
========================================================= */

function legend(items) {
  if (!items || !items.length) return "";

  return `
    <div class="legend" role="list" aria-label="Figure legend">
      ${items.map(item => `
        <span role="listitem">
          <i style="background:${item.color}"></i>
          ${esc(item.label)}
        </span>
      `).join("")}
    </div>
  `;
}

function empty(title) {
  return `
    <figure class="figure">
      <figcaption class="figure-title">${esc(title)}</figcaption>
      <p class="hint">
        No valid responses for this measure in the selected dataset.
      </p>
    </figure>
  `;
}

function figure(title, content, note = "") {
  return `
    <figure class="figure">
      <figcaption class="figure-title">${esc(title)}</figcaption>
      ${content}
      ${note ? `<p class="figure-note">${esc(note)}</p>` : ""}
    </figure>
  `;
}


/* =========================================================
   2. CATEGORICAL BAR CHART
   Used for blood pressure, readiness and other categories.
========================================================= */

function categoryChart(records, key, title) {
  const summary = categorySummary(records, key);

  if (!summary.n) return empty(title);

  const palette = summary.categories.map(
    (_, index) => colors[index % colors.length]
  );

  const maxCount = Math.max(
    1,
    ...summary.categories.map(item => item.count)
  );

  const height = Math.max(
    90,
    summary.categories.length * 30 + 20
  );

  const left = 18;
  const plotWidth = 510;

  const bars = summary.categories.map((item, index) => {
    const y = 12 + index * 30;
    const width = item.count / maxCount * plotWidth;

    return `
      <g>
        <rect
          x="${left}"
          y="${y}"
          width="${plotWidth}"
          height="18"
          rx="4"
          class="bar-bg"
        />

        <rect
          x="${left}"
          y="${y}"
          width="${width}"
          height="18"
          rx="4"
          fill="${palette[index]}"
        />

        <text
          x="${left + width + 7}"
          y="${y + 14}"
          class="chart-value"
        >
          ${item.count} · ${fmt(item.percent, 1)}%
        </text>
      </g>
    `;
  }).join("");

  const details = `
    <div class="table-wrap">
      <table class="report-table">
        <thead>
          <tr>
            <th>Source category label (full text)</th>
            <th>Count</th>
            <th>Valid n</th>
            <th>Percentage</th>
          </tr>
        </thead>

        <tbody>
          ${summary.categories.map(item => `
            <tr>
              <th>${esc(item.label)}</th>
              <td>${item.count}</td>
              <td>${summary.n}</td>
              <td>${fmt(item.percent, 1)}%</td>
            </tr>
          `).join("")}
        </tbody>
      </table>
    </div>
  `;

  const chartLegend = legend(
    summary.categories.map((item, index) => ({
      label: `${item.label} — ${item.count} (${fmt(item.percent, 1)}%)`,
      color: palette[index]
    }))
  );

  return figure(
    title,

    `
      <svg
        class="chart-svg"
        viewBox="0 0 680 ${height}"
        role="img"
        aria-label="${esc(title)}"
      >
        ${bars}
      </svg>

      ${chartLegend}
      ${details}
    `,

    `Valid n=${summary.n}; missing/blank=${summary.missing}. Percentage denominator is valid nonblank responses for this field.`
  );
}


/* =========================================================
   3. DEMOGRAPHIC DONUT CHART
   Used for age group, sex and designation.
========================================================= */

function donutChart(records, key, title) {
  const summary = categorySummary(records, key);

  if (!summary.n) return empty(title);

  const cx = 150;
  const cy = 150;
  const outerRadius = 105;
  const innerRadius = 62;

  let angle = -Math.PI / 2;

  const paths = [];
  const legendItems = [];

  summary.categories.forEach((item, index) => {
    const portion = item.count / summary.n;
    const nextAngle = angle + portion * Math.PI * 2;

    const x1 = cx + outerRadius * Math.cos(angle);
    const y1 = cy + outerRadius * Math.sin(angle);

    const x2 = cx + outerRadius * Math.cos(nextAngle);
    const y2 = cy + outerRadius * Math.sin(nextAngle);

    const innerX1 = cx + innerRadius * Math.cos(angle);
    const innerY1 = cy + innerRadius * Math.sin(angle);

    const innerX2 = cx + innerRadius * Math.cos(nextAngle);
    const innerY2 = cy + innerRadius * Math.sin(nextAngle);

    const largeArc = nextAngle - angle > Math.PI ? 1 : 0;

    const path = `
      M ${x1} ${y1}
      A ${outerRadius} ${outerRadius} 0 ${largeArc} 1 ${x2} ${y2}
      L ${innerX2} ${innerY2}
      A ${innerRadius} ${innerRadius} 0 ${largeArc} 0 ${innerX1} ${innerY1}
      Z
    `;

    const color = colors[index % colors.length];

    paths.push(`
      <path
        d="${path}"
        fill="${color}"
        stroke="#ffffff"
        stroke-width="2"
      >
        <title>
          ${esc(item.label)}: ${item.count} (${fmt(item.percent, 1)}%)
        </title>
      </path>
    `);

    legendItems.push({
      label: `${item.label} — ${item.count} (${fmt(item.percent, 1)}%)`,
      color
    });

    angle = nextAngle;
  });

  const chartLegend = legend(legendItems);

  const details = `
    <div class="table-wrap">
      <table class="report-table">
        <thead>
          <tr>
            <th>Category</th>
            <th>Count</th>
            <th>Valid n</th>
            <th>Percentage</th>
          </tr>
        </thead>

        <tbody>
          ${summary.categories.map(item => `
            <tr>
              <th>${esc(item.label)}</th>
              <td>${item.count}</td>
              <td>${summary.n}</td>
              <td>${fmt(item.percent, 1)}%</td>
            </tr>
          `).join("")}
        </tbody>
      </table>
    </div>
  `;

  return figure(
    title,

    `
      <div class="chart-center">
        <svg
          class="chart-svg donut-svg"
          viewBox="0 0 300 300"
          role="img"
          aria-label="${esc(title)} donut chart"
        >
          ${paths.join("")}

          <text
            x="${cx}"
            y="${cy - 3}"
            text-anchor="middle"
            class="donut-total"
          >
            ${summary.n}
          </text>

          <text
            x="${cx}"
            y="${cy + 19}"
            text-anchor="middle"
            class="donut-subtitle"
          >
            valid n
          </text>
        </svg>
      </div>

      ${chartLegend}
      ${details}
    `,

    `Valid n=${summary.n}; missing/blank=${summary.missing}. Donut segments show the share of valid nonblank responses.`
  );
}


/* =========================================================
   4. NUMERIC HISTOGRAM
   Used for BMI, PBF, blood pressure and fitness measures.
========================================================= */

function numericHistogram(records, key, title, unit) {
  const values = records
    .map(record => record[key])
    .filter(value =>
      typeof value === "number" &&
      Number.isFinite(value)
    );

  if (!values.length) return empty(title);

  const sorted = [...values].sort((a, b) => a - b);

  const min = sorted[0];
  const max = sorted[sorted.length - 1];

  if (min === max) {
    return figure(
      title,

      `
        <p class="single-value">
          All ${values.length} valid values are ${fmt(min, 2)} ${esc(unit)}.
        </p>

        ${legend([
          {
            label: `Observed value (${unit})`,
            color: colors[0]
          }
        ])}
      `,

      `n=${values.length}; all observed values are identical.`
    );
  }

  const binCount = 6;
  const step = (max - min) / binCount;

  const bins = Array.from(
    { length: binCount },
    (_, index) => ({
      label:
        `${fmt(min + index * step, 1)}–` +
        `${fmt(index === binCount - 1 ? max : min + (index + 1) * step, 1)} ${unit}`,
      count: 0
    })
  );

  values.forEach(value => {
    const index = Math.min(
      binCount - 1,
      Math.floor((value - min) / step)
    );

    bins[index].count++;
  });

  const maxCount = Math.max(
    ...bins.map(item => item.count)
  );

  const left = 190;
  const plotWidth = 500;
  const height = bins.length * 36 + 34;

  const bars = bins.map((item, index) => {
    const y = 20 + index * 36;
    const width = item.count / maxCount * plotWidth;

    return `
      <text
        x="${left - 8}"
        y="${y + 17}"
        text-anchor="end"
        class="chart-label"
      >
        ${esc(item.label)}
      </text>

      <rect
        x="${left}"
        y="${y}"
        width="${plotWidth}"
        height="21"
        rx="4"
        class="bar-bg"
      />

      <rect
        x="${left}"
        y="${y}"
        width="${width}"
        height="21"
        rx="4"
        fill="${colors[index % colors.length]}"
      />

      <text
        x="${left + width + 7}"
        y="${y + 16}"
        class="chart-value"
      >
        ${item.count} (${pct(item.count, values.length)})
      </text>
    `;
  }).join("");

  const chartLegend = legend(
    bins.map((item, index) => ({
      label: `${item.label}: ${item.count} (${pct(item.count, values.length)})`,
      color: colors[index % colors.length]
    }))
  );

  return figure(
    title,

    `
      <svg
        class="chart-svg"
        viewBox="0 0 ${left + plotWidth + 120} ${height}"
        role="img"
        aria-label="${esc(title)}"
      >
        ${bars}
      </svg>

      ${chartLegend}
    `,

    `n=${values.length}; intervals are descriptive bins across the observed range, not clinical categories.`
  );
}


/* =========================================================
   5. SUBGROUP TABLES
========================================================= */

function subgroupTable(records, category, group, title) {
  const rows = calculateSubgroupTable(
    records,
    category,
    group
  );

  if (!rows.length) return empty(title);

  const categories = [
    ...new Set(
      rows.flatMap(row =>
        row.categories.map(category => category.label)
      )
    )
  ];

  return `
    <div class="subgroup-block">
      <h5>${esc(title)}</h5>

      <div class="table-wrap">
        <table class="report-table">
          <thead>
            <tr>
              <th>${esc(groupLabel(group))}</th>
              <th>Valid n</th>

              ${categories.map(category => `
                <th>
                  ${esc(category)}
                  <br>
                  <small>n · % within group</small>
                </th>
              `).join("")}
            </tr>
          </thead>

          <tbody>
            ${rows.map(row => `
              <tr>
                <th>${esc(row.group)}</th>
                <td>${row.n}</td>

                ${categories.map(category => {
                  const item = row.categories.find(
                    value => value.label === category
                  );

                  return `
                    <td>
                      ${item
                        ? `${item.count}<br>${fmt(item.percent, 1)}%`
                        : "0<br>0.0%"}
                    </td>
                  `;
                }).join("")}
              </tr>
            `).join("")}
          </tbody>
        </table>
      </div>

      <p class="figure-note">
        Within each subgroup, percentages use that subgroup's valid
        category responses as denominator. Categories with zero
        responses are displayed as 0.
      </p>
    </div>
  `;
}

function groupLabel(group) {
  return {
    age: "Age group",
    sex: "Sex",
    designation: "Designation"
  }[group] || group;
}


/* =========================================================
   6. TABLE HELPERS
========================================================= */

function numericTable(measures) {
  return `
    <div class="table-wrap">
      <table class="report-table">
        <thead>
          <tr>
            <th>Measure</th>
            <th>Valid n</th>
            <th>Missing</th>
            <th>Mean</th>
            <th>Median</th>
            <th>SD</th>
            <th>Min</th>
            <th>Max</th>
            <th>Unit</th>
          </tr>
        </thead>

        <tbody>
          ${measures.map(item => `
            <tr>
              <th>${esc(item.label)}</th>
              <td>${item.n}</td>
              <td>${item.missing ?? "—"}</td>
              <td>${fmt(item.mean, 2)}</td>
              <td>${fmt(item.median, 2)}</td>
              <td>${fmt(item.sd, 2)}</td>
              <td>${fmt(item.min, 2)}</td>
              <td>${fmt(item.max, 2)}</td>
              <td>${esc(item.unit)}</td>
            </tr>
          `).join("")}
        </tbody>
      </table>
    </div>
  `;
}

function exactPercentTable(items, title) {
  if (!items.length) return empty(title);

  return `
    <div class="table-wrap">
      <table class="report-table">
        <thead>
          <tr>
            <th>Response / category</th>
            <th>Count</th>
            <th>Valid n</th>
            <th>Percentage</th>
          </tr>
        </thead>

        <tbody>
          ${items.map(item => `
            <tr>
              <th>${esc(item.label)}</th>
              <td>${item.count ?? item.value}</td>
              <td>${item.denominator ?? item.n ?? "—"}</td>
              <td>
                ${item.percent == null
                  ? "—"
                  : `${fmt(item.percent, 1)}%`}
              </td>
            </tr>
          `).join("")}
        </tbody>
      </table>
    </div>
  `;
}


/* =========================================================
   7. LIFESTYLE COMPARISON FIGURE
========================================================= */

function barComparison(title, met, n, target) {
  if (!n) return empty(title);

  const notMet = n - met;

  const metPercent = met / n * 100;
  const notMetPercent = notMet / n * 100;

  return figure(
    title,

    `
      <div class="comparison">
        <div>
          <span>Meeting criterion</span>

          <strong>
            ${met} / ${n} (${fmt(metPercent, 1)}%)
          </strong>

          <div class="stack">
            <i
              style="width:${metPercent}%;background:#39977c"
            ></i>
          </div>
        </div>

        <div>
          <span>Not meeting criterion</span>

          <strong>
            ${notMet} / ${n} (${fmt(notMetPercent, 1)}%)
          </strong>

          <div class="stack">
            <i
              style="width:${notMetPercent}%;background:#d49a32"
            ></i>
          </div>
        </div>
      </div>

      ${legend([
        {
          label: `Meeting: ${met} (${fmt(metPercent, 1)}%)`,
          color: "#39977c"
        },
        {
          label: `Not meeting: ${notMet} (${fmt(notMetPercent, 1)}%)`,
          color: "#d49a32"
        }
      ])}
    `,

    `Criterion: ${target}. Valid numeric responses only; missing responses excluded from denominator.`
  );
}


/* =========================================================
   8. PERCEPTION CHART
========================================================= */

function perceptionChart(data, benchmarks) {
  const valid = data.filter(
    item => item.n && item.mean != null
  );

  if (!valid.length) {
    return empty("Perception scores");
  }

  const width = 780;
  const left = 230;
  const plotWidth = 400;
  const rowHeight = 48;
  const height = valid.length * rowHeight + 30;

  const bars = valid.map((item, index) => {
    const y = 20 + index * rowHeight;

    const meanWidth =
      item.mean / 10 * plotWidth;

    const benchmark = Number(
      benchmarks[item.key]
    );

    const hasBenchmark =
      Number.isFinite(benchmark);

    const benchmarkWidth = hasBenchmark
      ? benchmark / 10 * plotWidth
      : 0;

    return `
      <text
        x="${left - 8}"
        y="${y + 15}"
        text-anchor="end"
        class="chart-label"
      >
        ${esc(item.label)}
      </text>

      <rect
        x="${left}"
        y="${y}"
        width="${plotWidth}"
        height="15"
        class="bar-bg"
      />

      <rect
        x="${left}"
        y="${y}"
        width="${meanWidth}"
        height="15"
        fill="#286c9f"
      />

      <text
        x="${left + meanWidth + 6}"
        y="${y + 12}"
        class="chart-value"
      >
        ${fmt(item.mean, 2)}
      </text>

      ${hasBenchmark ? `
        <rect
          x="${left}"
          y="${y + 20}"
          width="${plotWidth}"
          height="15"
          class="bar-bg"
        />

        <rect
          x="${left}"
          y="${y + 20}"
          width="${benchmarkWidth}"
          height="15"
          fill="#d49a32"
        />

        <text
          x="${left + benchmarkWidth + 6}"
          y="${y + 32}"
          class="chart-value"
        >
          PSD ${fmt(benchmark, 1)}
        </text>
      ` : ""}
    `;
  }).join("");

  return figure(
    "Agency perception mean compared with PSD benchmark",

    `
      <svg
        class="chart-svg"
        viewBox="0 0 ${width} ${height}"
        role="img"
        aria-label="Agency perception mean compared with PSD benchmark"
      >
        ${bars}
      </svg>

      ${legend([
        {
          label: "Agency mean",
          color: "#286c9f"
        },
        {
          label: "PSD benchmark",
          color: "#d49a32"
        }
      ])}
    `,

    "Scale is 1–10. Means are calculated from valid numeric responses; PSD benchmark values are editable report settings, not calculated from this dataset."
  );
}


/* =========================================================
   9. MAIN REPORT RENDERER
========================================================= */

function renderReport(records, meta = {}) {
  const m = analyse(records);

  const company = meta.company || "Agency";

  const allMeasures = m.measures.map(item => ({
    ...item,
    missing: m.n - item.n
  }));


  /* -------------------------------------------------------
     COVER AND OVERVIEW
  ------------------------------------------------------- */

  $("outCompany").textContent =
    `${company} | Corporate Health & Fitness Report`;

  $("outMeta").textContent =
    `Assessment: ${meta.programme || "AHE assessment"} · ` +
    `Date: ${meta.date || "Not stated"} · ` +
    `Participants: ${m.n.toLocaleString("en-SG")} · ` +
    `Prepared by: ${meta.author || "Not stated"}`;

  $("overview").textContent =
    `This report describes ${m.n.toLocaleString("en-SG")} participant records selected for ${company}. ` +
    "Counts and percentages are calculated from the imported records. " +
    "For each metric, the valid-response denominator is reported; missing or invalid values are not silently treated as zero.";

  $("aboutOut").textContent =
    meta.about ||
    "This report follows the section structure of the supplied AHE 6.0 report template. It presents descriptive group-level results from the imported Tableau extract. Results are not clinical diagnoses.";

  $("demoNarrative").textContent =
    "Demographic distributions are based on non-blank responses. Each chart reports its valid sample size and missing responses.";


  /* -------------------------------------------------------
     DEMOGRAPHICS
     All three demographic figures use donut charts.
  ------------------------------------------------------- */

  $("demoBars").innerHTML = [
    donutChart(
      records,
      "age",
      "Figure 1. Age-group distribution"
    ),

    donutChart(
      records,
      "sex",
      "Figure 2a. Sex distribution"
    ),

    donutChart(
      records,
      "designation",
      "Figure 2b. Designation distribution"
    )
  ].join("");


  /* -------------------------------------------------------
     BLOOD PRESSURE
  ------------------------------------------------------- */

  $("bpCharts").innerHTML =
    categoryChart(
      records,
      "bpCategory",
      "Figure 3. Blood-pressure categories as supplied in Tableau"
    ) +

    numericHistogram(
      records,
      "sbp",
      "Systolic blood pressure distribution",
      "mmHg"
    ) +

    numericHistogram(
      records,
      "dbp",
      "Diastolic blood pressure distribution",
      "mmHg"
    );


  /* -------------------------------------------------------
     BODY COMPOSITION

     BMI and PBF are shown as observed numeric values.
     No category cut-offs are inferred.
  ------------------------------------------------------- */

  $("bodyCharts").innerHTML =
    numericHistogram(
      records,
      "bmi",
      "BMI distribution (observed values)",
      "kg/m²"
    ) +

    numericHistogram(
      records,
      "fat",
      "Percentage body-fat distribution (observed values)",
      "%"
    ) +

    categoryChart(
      records,
      "smmCat",
      "Skeletal muscle mass category (source labels)"
    ) +

    numericHistogram(
      records,
      "smm",
      "Skeletal muscle mass distribution",
      "kg"
    );


  /* -------------------------------------------------------
     HEALTH TABLES
  ------------------------------------------------------- */

  $("healthTables").innerHTML = `
    <h4>Health indicator descriptive statistics</h4>

    ${numericTable(
      allMeasures.filter(item =>
        ["bmi", "fat", "smm", "sbp", "dbp"].includes(item.key)
      )
    )}

    <h4>Blood-pressure category by demographic subgroup</h4>

    ${subgroupTable(records, "bpCategory", "age", "Blood pressure by age group")}
    ${subgroupTable(records, "bpCategory", "sex", "Blood pressure by sex")}
    ${subgroupTable(records, "bpCategory", "designation", "Blood pressure by designation")}

    <h4>SMM category by demographic subgroup</h4>

    ${subgroupTable(records, "smmCat", "age", "SMM by age group")}
    ${subgroupTable(records, "smmCat", "sex", "SMM by sex")}
    ${subgroupTable(records, "smmCat", "designation", "SMM by designation")}
  `;


  /* -------------------------------------------------------
     LIFESTYLE FIGURES
  ------------------------------------------------------- */

  $("lifestyleCharts").innerHTML =
    m.behavior.map(item =>
      barComparison(
        `${item.label}: criterion attainment`,
        item.met,
        item.n,
        item.target
      )
    ).join("");


  $("lifestyleTable").innerHTML = `
    <h4>Exact lifestyle indicator counts and percentages</h4>

    <div class="table-wrap">
      <table class="report-table">
        <thead>
          <tr>
            <th>Indicator</th>
            <th>Target</th>
            <th>Valid n</th>
            <th>Missing</th>
            <th>Meeting target</th>
            <th>Not meeting target</th>
            <th>Meeting %</th>
          </tr>
        </thead>

        <tbody>
          ${m.behavior.map(item => `
            <tr>
              <th>${esc(item.label)}</th>
              <td>${esc(item.target)}</td>
              <td>${item.n}</td>
              <td>${item.missing}</td>
              <td>${item.met}</td>
              <td>${item.notMet}</td>
              <td>
                ${item.percent == null
                  ? "—"
                  : `${fmt(item.percent, 1)}%`}
              </td>
            </tr>
          `).join("")}
        </tbody>
      </table>
    </div>

    <p class="figure-note">
      The threshold descriptions are displayed transparently.
      They are applied only to numeric responses present in the CSV;
      they do not establish clinical diagnoses.
    </p>
  `;


  /* -------------------------------------------------------
     LIFESTYLE APPENDIX
  ------------------------------------------------------- */

  const lifestyleKeys = [
    "aerobicCat",
    "strengthCat",
    "healthyCat",
    "sedentaryCat"
  ];

  const lifestyleLabels = [
    "Aerobic activity category (source labels)",
    "Strength-training category (source labels)",
    "Healthier-choice category (source labels)",
    "Sedentary category (source labels)"
  ];

  const lifestyleNames = [
    "Aerobic activity",
    "Strength training",
    "Healthier choices",
    "Sedentary behaviour"
  ];

  const lifestyleCharts = lifestyleKeys.map(
    (key, index) =>
      categoryChart(records, key, lifestyleLabels[index])
  ).join("");

  const lifestyleSubgroups = lifestyleKeys.map(
    (key, index) =>
      ["age", "sex", "designation"].map(group =>
        subgroupTable(
          records,
          key,
          group,
          `${lifestyleNames[index]} by ${groupLabel(group)}`
        )
      ).join("")
  ).join("");

  $("lifestyleAppendix").innerHTML =
    lifestyleCharts + lifestyleSubgroups;


  /* -------------------------------------------------------
     FITNESS FIGURES AND TABLES
  ------------------------------------------------------- */

  const fitnessKeys = [
    "bal",
    "shoulder",
    "grip",
    "sitStand",
    "stepHR"
  ];

  const fitnessLabels = [
    "Balance",
    "Shoulder mobility",
    "Handgrip strength",
    "Sit-to-Stand",
    "3-minute step-test recovery heart rate"
  ];

  $("fitnessCharts").innerHTML =
    fitnessKeys.map((key, index) =>
      numericHistogram(
        records,
        key,
        fitnessLabels[index],
        allMeasures.find(item => item.key === key)?.unit || ""
      )
    ).join("") +

    categoryChart(
      records,
      "fitnessCat",
      "Fitness category (source labels, if supplied)"
    );


  $("fitnessTables").innerHTML = `
    <h4>Fitness descriptive statistics</h4>

    ${numericTable(
      allMeasures.filter(item =>
        fitnessKeys.includes(item.key)
      )
    )}

    ${["fitnessCat"].map(key =>
      ["age", "sex", "designation"].map(group =>
        subgroupTable(
          records,
          key,
          group,
          `Fitness category by ${groupLabel(group)}`
        )
      ).join("")
    ).join("")}
  `;


  /* -------------------------------------------------------
     READINESS
  ------------------------------------------------------- */

  $("readinessCharts").innerHTML =
    categoryChart(
      records,
      "readiness",
      "Figure 6. Readiness stage distribution"
    );

  const ready = readinessStages.map(stage => {
    const count = m.readiness[stage] || 0;

    return {
      label: stage,
      count,
      denominator: m.rN,
      percent: m.rN
        ? count / m.rN * 100
        : null
    };
  });

  $("readinessTable").innerHTML = `
    <h4>Readiness counts and valid-response percentages</h4>

    ${exactPercentTable(ready, "Readiness")}

    <p class="figure-note">
      Unrecognised nonblank readiness labels are retained in the
      category chart; named stage rows follow the AHE 5-stage model.
    </p>
  `;


  /* -------------------------------------------------------
     PERCEPTION
  ------------------------------------------------------- */

  $("perceptionCharts").innerHTML =
    perceptionChart(
      m.perception,
      meta.psd || {}
    );


  $("perceptionTable").innerHTML = `
    <div class="table-wrap">
      <table class="report-table">
        <thead>
          <tr>
            <th>Domain</th>
            <th>Valid n</th>
            <th>Missing</th>
            <th>Mean (1–10)</th>
            <th>Median</th>
            <th>SD</th>
            <th>PSD benchmark</th>
          </tr>
        </thead>

        <tbody>
          ${m.perception.map(item => `
            <tr>
              <th>${esc(item.label)}</th>
              <td>${item.n}</td>
              <td>${m.n - item.n}</td>
              <td>${fmt(item.mean, 2)}</td>
              <td>${fmt(item.median, 2)}</td>
              <td>${fmt(item.sd, 2)}</td>
              <td>${fmt(meta.psd?.[item.key], 1)}</td>
            </tr>
          `).join("")}
        </tbody>
      </table>
    </div>
  `;


  /* -------------------------------------------------------
     KEY FINDINGS
  ------------------------------------------------------- */

  const strongest = m.measures
    .filter(item => item.n && item.mean != null)
    .slice(0, 3)
    .map(item =>
      `${item.label}: mean ${fmt(item.mean, 2)} ${item.unit} (n=${item.n})`
    );

  const aerobic = m.behavior.find(
    item => item.key === "aerobic"
  );

  $("keyFindings").innerHTML = `
    <ul class="findings">
      <li>
        Selected dataset:
        <strong>${m.n.toLocaleString("en-SG")}</strong>
        participant records.
      </li>

      <li>
        ${
          aerobic?.percent == null
            ? "Aerobic activity target attainment is unavailable."
            : `${fmt(aerobic.percent, 1)}% (${aerobic.met}/${aerobic.n}) of valid aerobic responses meet the displayed 150-minute target.`
        }
      </li>

      <li>
        ${m.perception.filter(item => item.n).length}
        of 5 perception domains have valid responses.
      </li>

      <li>
        Selected available mean measures:
        ${
          strongest.length
            ? esc(strongest.join("; "))
            : "no numeric measure values"
        }.
      </li>
    </ul>
  `;


  /* -------------------------------------------------------
     EXECUTIVE RECOMMENDATIONS
  ------------------------------------------------------- */

  $("execRecs").innerHTML = `
    <ul>
      <li>
        Use the actual subgroup counts and response denominators
        when planning targeted programmes.
      </li>

      <li>
        Where response coverage is low, prioritise data completeness
        before drawing conclusions.
      </li>

      <li>
        Use approved assessment norms and clinical protocols for
        interpretation; this generator reports descriptive values only.
      </li>
    </ul>
  `;


  /* -------------------------------------------------------
     RECOMMENDATIONS
  ------------------------------------------------------- */

  $("recommendations").innerHTML = `
    <ol>
      <li>
        Review health and fitness measures alongside their valid
        sample sizes and missing-data counts.
      </li>

      <li>
        Use subgroup percentages with the subgroup-specific
        denominators shown in the appendix; avoid interpreting
        small groups without safeguards.
      </li>

      <li>
        Support behaviour change through accessible activity,
        nutrition and wellbeing opportunities aligned with
        reported readiness.
      </li>

      <li>
        Repeat assessments under consistent protocols to compare
        change over time, using comparable cohorts and measures.
      </li>
    </ol>
  `;


  /* -------------------------------------------------------
     PROGRAMME IDEAS
  ------------------------------------------------------- */

  $("programmeIdeas").innerHTML = `
    <p>
      Potential programme areas, subject to agency priorities and
      practitioner review: health assessment and check-in,
      progressive strength and balance sessions, aerobic
      conditioning, nutrition workshops and behaviour-change coaching.
    </p>
  `;


  /* -------------------------------------------------------
     APPENDIX TABLES
  ------------------------------------------------------- */

  $("appendixTables").innerHTML = `
    <h4>Data completeness by measure</h4>

    <div class="table-wrap">
      <table class="report-table">
        <thead>
          <tr>
            <th>Measure</th>
            <th>Valid n</th>
            <th>Missing / invalid</th>
            <th>Completeness</th>
          </tr>
        </thead>

        <tbody>
          ${allMeasures.map(item => `
            <tr>
              <th>${esc(item.label)}</th>
              <td>${item.n}</td>
              <td>${item.missing}</td>
              <td>${pct(item.n, m.n)}</td>
            </tr>
          `).join("")}

          ${m.demographics.map(item => `
            <tr>
              <th>${esc(item.label)}</th>
              <td>${item.n}</td>
              <td>${item.missing}</td>
              <td>${pct(item.n, m.n)}</td>
            </tr>
          `).join("")}
        </tbody>
      </table>
    </div>

    <h4>Body composition category data availability</h4>

    <p>
      The current Tableau file supplies numeric BMI and percentage
      body-fat values, but does not supply separate BMI Indicator or
      PBF Category columns. This generator therefore does not classify
      these measures into Under / Normal / Over or apply unverified
      cut-offs. Add the approved category fields or confirmed norm
      rules before publishing categorical percentages.
    </p>
  `;


  /* -------------------------------------------------------
     APPENDIX LIFESTYLE SUBGROUPS
  ------------------------------------------------------- */

  $("appendixLifestyle").innerHTML =
    ["aerobicCat", "strengthCat", "healthyCat", "sedentaryCat"]
      .map(key =>
        ["age", "sex", "designation"]
          .map(group =>
            subgroupTable(
              records,
              key,
              group,
              `${key} by ${groupLabel(group)}`
            )
          )
          .join("")
      )
      .join("");


  /* -------------------------------------------------------
     LIMITATIONS
  ------------------------------------------------------- */

  $("limitations").textContent =
    meta.limits ||
    "All counts and percentages are computed from the records selected in the generator. " +
    "Numeric summaries exclude blanks and non-numeric values. " +
    "Category percentages use nonblank responses for that field; subgroup percentages use valid responses within each subgroup. " +
    "The supplied CSV does not include BMI and PBF category labels, and no clinical thresholds are inferred. " +
    "Interpret using approved protocols, and suppress small cells where required.";


  /* -------------------------------------------------------
     REPORT METADATA
  ------------------------------------------------------- */

  $("report").dataset.recordCount = String(m.n);
  $("report").dataset.generatedAt = new Date().toISOString();

  return m;
}


export { renderReport };
