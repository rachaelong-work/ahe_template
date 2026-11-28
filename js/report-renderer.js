/** Responsive report renderer. All counts and percentages are computed from the selected records. */
import {$,formatNumber,escapeHTML} from "./utils.js";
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

const fmt = (v, d = 1) =>
  v == null || !Number.isFinite(Number(v))
    ? "—"
    : Number(v).toLocaleString("en-SG", {
        minimumFractionDigits: d,
        maximumFractionDigits: d
      });

const pct = (n, d) => d ? `${fmt(n / d * 100, 1)}%` : "—";

const safeId = s =>
  String(s).replace(/[^a-z0-9]+/gi, "-").toLowerCase();


function empty(title) {
  return `
    <div class="figure">
      <div class="figure-title">${esc(title)}</div>
      <p class="hint">
        No valid responses for this measure in the selected dataset.
      </p>
    </div>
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


function categoryChart(records, key, title) {
  const s = categorySummary(records, key);

  if (!s.n) {
    return empty(title);
  }

  const max = Math.max(1, ...s.categories.map(x => x.count));
  const h = Math.max(90, s.categories.length * 27 + 20);
  const left = 18;
  const plot = 510;

  const bars = s.categories.map((x, i) => {
    const y = 12 + i * 27;
    const w = x.count / max * plot;

    return `
      <g>
        <rect
          x="${left}"
          y="${y}"
          width="${plot}"
          height="17"
          rx="4"
          class="bar-bg"
        />

        <rect
          x="${left}"
          y="${y}"
          width="${w}"
          height="17"
          rx="4"
          fill="${colors[i % colors.length]}"
        />

        <text
          x="${left + w + 7}"
          y="${y + 13}"
          class="chart-value"
        >
          ${x.count} · ${fmt(x.percent, 1)}%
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
          ${s.categories.map(x => `
            <tr>
              <th>${esc(x.label)}</th>
              <td>${x.count}</td>
              <td>${s.n}</td>
              <td>${fmt(x.percent, 1)}%</td>
            </tr>
          `).join("")}
        </tbody>
      </table>
    </div>
  `;

  return figure(
    title,
    `
      <svg
        class="chart-svg"
        viewBox="0 0 680 ${h}"
        role="img"
        aria-label="${esc(title)}"
      >
        ${bars}
      </svg>

      ${details}
    `,
    `Valid n=${s.n}; missing/blank=${s.missing}. Percentage denominator is valid nonblank responses for this field.`
  );
}


function numericHistogram(records, key, title, unit) {
  const vals = records
    .map(r => r[key])
    .filter(v => typeof v === "number" && Number.isFinite(v));

  if (!vals.length) {
    return empty(title);
  }

  const sorted = [...vals].sort((a, b) => a - b);
  const min = sorted[0];
  const max = sorted.at(-1);

  if (min === max) {
    return figure(
      title,
      `<p class="single-value">All ${vals.length} valid values are ${fmt(min, 2)} ${esc(unit)}.</p>`
    );
  }

  const bins = 6;
  const step = (max - min) / bins;

  const items = Array.from({ length: bins }, (_, i) => ({
    label: `${fmt(min + i * step, 1)}–${fmt(
      i === bins - 1 ? max : min + (i + 1) * step,
      1
    )}`,
    count: 0
  }));

  vals.forEach(v => {
    const i = Math.min(
      bins - 1,
      Math.floor((v - min) / step)
    );

    items[i].count++;
  });

  const mx = Math.max(...items.map(x => x.count));
  const left = 190;
  const plot = 500;
  const h = items.length * 36 + 34;

  const svg = items.map((x, i) => {
    const y = 20 + i * 36;
    const w = x.count / mx * plot;

    return `
      <text
        x="${left - 8}"
        y="${y + 17}"
        text-anchor="end"
        class="chart-label"
      >
        ${esc(x.label)}
      </text>

      <rect
        x="${left}"
        y="${y}"
        width="${plot}"
        height="21"
        rx="4"
        class="bar-bg"
      />

      <rect
        x="${left}"
        y="${y}"
        width="${w}"
        height="21"
        rx="4"
        fill="${colors[i % colors.length]}"
      />

      <text
        x="${left + w + 7}"
        y="${y + 16}"
        class="chart-value"
      >
        ${x.count} (${pct(x.count, vals.length)})
      </text>
    `;
  }).join("");

  return figure(
    title,
    `
      <svg
        class="chart-svg"
        viewBox="0 0 ${left + plot + 120} ${h}"
        role="img"
        aria-label="${esc(title)}"
      >
        ${svg}
      </svg>
    `,
    `n=${vals.length}; intervals are descriptive bins across the observed range, not clinical categories.`
  );
}


function subgroupTable(records, category, group, title) {
  const rows = subgroupTableData(records, category, group);

  if (!rows.length) {
    return empty(title);
  }

  const cats = [
    ...new Set(
      rows.flatMap(r => r.categories.map(c => c.label))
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

              ${cats.map(c => `
                <th>
                  ${esc(c)}
                  <br>
                  <small>n · % within group</small>
                </th>
              `).join("")}
            </tr>
          </thead>

          <tbody>
            ${rows.map(r => `
              <tr>
                <th>${esc(r.group)}</th>
                <td>${r.n}</td>

                ${cats.map(c => {
                  const x = r.categories.find(v => v.label === c);

                  return `
                    <td>
                      ${x
                        ? `${x.count}<br>${fmt(x.percent, 1)}%`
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
        Within each subgroup, percentages use that subgroup’s valid category
        responses as denominator. Categories with zero responses are
        displayed as 0.
      </p>
    </div>
  `;
}


/*
 * IMPORTANT:
 * The imported subgroupTable function is renamed to
 * calculateSubgroupTable to avoid a duplicate declaration.
 */
function subgroupTableData(records, category, group) {
  return calculateSubgroupTable(records, category, group);
}


function groupLabel(g) {
  return ({
    age: "Age group",
    sex: "Sex",
    designation: "Designation"
  })[g] || g;
}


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
          ${measures.map(x => `
            <tr>
              <th>${esc(x.label)}</th>
              <td>${x.n}</td>
              <td>${x.missing ?? "—"}</td>
              <td>${fmt(x.mean, 2)}</td>
              <td>${fmt(x.median, 2)}</td>
              <td>${fmt(x.sd, 2)}</td>
              <td>${fmt(x.min, 2)}</td>
              <td>${fmt(x.max, 2)}</td>
              <td>${esc(x.unit)}</td>
            </tr>
          `).join("")}
        </tbody>
      </table>
    </div>
  `;
}


function exactPercentTable(items, title) {
  if (!items.length) {
    return empty(title);
  }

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
          ${items.map(x => `
            <tr>
              <th>${esc(x.label)}</th>
              <td>${x.count ?? x.value}</td>
              <td>${x.denominator ?? x.n ?? "—"}</td>
              <td>
                ${x.percent == null
                  ? "—"
                  : fmt(x.percent, 1) + "%"}
              </td>
            </tr>
          `).join("")}
        </tbody>
      </table>
    </div>
  `;
}


function barComparison(title, met, n, target) {
  if (!n) {
    return empty(title);
  }

  const not = n - met;

  return figure(
    title,
    `
      <div class="comparison">
        <div>
          <span>Meeting criterion</span>

          <strong>
            ${met} / ${n} (${fmt(met / n * 100, 1)}%)
          </strong>

          <div class="stack">
            <i
              style="width:${met / n * 100}%;background:#39977c"
            ></i>
          </div>
        </div>

        <div>
          <span>Not meeting criterion</span>

          <strong>
            ${not} / ${n} (${fmt(not / n * 100, 1)}%)
          </strong>

          <div class="stack">
            <i
              style="width:${not / n * 100}%;background:#d49a32"
            ></i>
          </div>
        </div>
      </div>
    `,
    `Criterion: ${target}. Valid numeric responses only; missing responses excluded from denominator.`
  );
}


function perceptionChart(data, bench) {
  const valid = data.filter(x => x.n && x.mean != null);

  if (!valid.length) {
    return empty("Perception scores");
  }

  const width = 780;
  const left = 230;
  const plot = 400;
  const row = 48;
  const h = valid.length * row + 30;

  const svg = valid.map((x, i) => {
    const y = 20 + i * row;
    const w = x.mean / 10 * plot;
    const b = Number(bench[x.key]);
    const wb = Number.isFinite(b) ? b / 10 * plot : 0;

    return `
      <text
        x="${left - 8}"
        y="${y + 15}"
        text-anchor="end"
        class="chart-label"
      >
        ${esc(x.label)}
      </text>

      <rect
        x="${left}"
        y="${y}"
        width="${plot}"
        height="15"
        class="bar-bg"
      />

      <rect
        x="${left}"
        y="${y}"
        width="${w}"
        height="15"
        fill="#286c9f"
      />

      <text
        x="${left + w + 6}"
        y="${y + 12}"
        class="chart-value"
      >
        ${fmt(x.mean, 2)}
      </text>

      ${Number.isFinite(b) ? `
        <rect
          x="${left}"
          y="${y + 20}"
          width="${plot}"
          height="15"
          class="bar-bg"
        />

        <rect
          x="${left}"
          y="${y + 20}"
          width="${wb}"
          height="15"
          fill="#d49a32"
        />

        <text
          x="${left + wb + 6}"
          y="${y + 32}"
          class="chart-value"
        >
          PSD ${fmt(b, 1)}
        </text>
      ` : ""}
    `;
  }).join("");

  return figure(
    "Agency perception mean compared with PSD benchmark",
    `
      <svg
        class="chart-svg"
        viewBox="0 0 ${width} ${h}"
        role="img"
      >
        ${svg}
      </svg>

      <div class="legend">
        <span>
          <i style="background:#286c9f"></i>
          Agency mean
        </span>

        <span>
          <i style="background:#d49a32"></i>
          PSD benchmark
        </span>
      </div>
    `,
    "Scale is 1–10. Means are calculated from valid numeric responses; PSD benchmark values are editable report settings, not calculated from this dataset."
  );
}


function renderReport(records, meta) {
  const m = analyse(records);
  const company = meta.company || "Agency";

  const allMeasures = m.measures.map(x => ({
    ...x,
    missing: m.n - x.n
  }));

  $("outCompany").textContent =
    `${company} | Corporate Health & Fitness Report`;

  $("outMeta").textContent =
    `Assessment: ${meta.programme || "AHE assessment"} · ` +
    `Date: ${meta.date || "Not stated"} · ` +
    `Participants: ${m.n.toLocaleString("en-SG")} · ` +
    `Prepared by: ${meta.author || "Not stated"}`;

  $("overview").textContent =
    `This report describes ${m.n.toLocaleString("en-SG")} participant records selected for ${company}. ` +
    `Counts and percentages are calculated from the imported records. ` +
    `For each metric, the valid-response denominator is reported; ` +
    `missing or invalid values are not silently treated as zero.`;

  $("aboutOut").textContent =
    meta.about ||
    "This report follows the section structure of the supplied AHE 6.0 report template. It presents descriptive group-level results from the imported Tableau extract. Results are not clinical diagnoses.";

  $("demoNarrative").textContent =
    "Demographic distributions are based on non-blank responses. Each chart reports its valid sample size and missing responses.";

  $("demoBars").innerHTML = [
    categoryChart(records, "age", "Figure 1. Age-group distribution"),
    categoryChart(records, "sex", "Figure 2a. Sex distribution"),
    categoryChart(records, "designation", "Figure 2b. Designation distribution")
  ].join("");

  $("bpCharts").innerHTML =
    categoryChart(records, "bpCategory", "Figure 3. Blood-pressure categories as supplied in Tableau") +
    numericHistogram(records, "sbp", "Systolic blood pressure distribution", "mmHg") +
    numericHistogram(records, "dbp", "Diastolic blood pressure distribution", "mmHg");

  // BMI and PBF are shown as observed numeric values.
  // The CSV does not include their category labels,
  // so no cut-offs are inferred.
  $("bodyCharts").innerHTML =
    numericHistogram(records, "bmi", "BMI distribution (observed values)", "kg/m²") +
    numericHistogram(records, "fat", "Percentage body-fat distribution (observed values)", "%") +
    categoryChart(records, "smmCat", "Skeletal muscle mass category (source labels)") +
    numericHistogram(records, "smm", "Skeletal muscle mass distribution", "kg");

  $("healthTables").innerHTML = `
    <h4>Health indicator descriptive statistics</h4>

    ${numericTable(
      allMeasures.filter(x =>
        ["bmi", "fat", "smm", "sbp", "dbp"].includes(x.key)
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

  $("lifestyleCharts").innerHTML =
    m.behavior.map(x =>
      barComparison(
        `${x.label}: criterion attainment`,
        x.met,
        x.n,
        x.target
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
          ${m.behavior.map(x => `
            <tr>
              <th>${esc(x.label)}</th>
              <td>${esc(x.target)}</td>
              <td>${x.n}</td>
              <td>${x.missing}</td>
              <td>${x.met}</td>
              <td>${x.notMet}</td>
              <td>
                ${x.percent == null
                  ? "—"
                  : fmt(x.percent, 1) + "%"}
              </td>
            </tr>
          `).join("")}
        </tbody>
      </table>
    </div>

    <p class="figure-note">
      The threshold descriptions are displayed transparently. They are applied
      only to numeric responses present in the CSV; they do not establish
      clinical diagnoses.
    </p>
  `;

  $("lifestyleAppendix").innerHTML =
    [
      "aerobicCat",
      "strengthCat",
      "healthyCat",
      "sedentaryCat"
    ].map((key, i) =>
      categoryChart(
        records,
        key,
        [
          "Aerobic activity category (source labels)",
          "Strength-training category (source labels)",
          "Healthier-choice category (source labels)",
          "Sedentary category (source labels)"
        ][i]
      )
    ).join("") +
    [
      "aerobicCat",
      "strengthCat",
      "healthyCat",
      "sedentaryCat"
    ].map((key, i) =>
      ["age", "sex", "designation"].map(g =>
        subgroupTable(
          records,
          key,
          g,
          `${[
            "Aerobic activity",
            "Strength training",
            "Healthier choices",
            "Sedentary behaviour"
          ][i]} by ${groupLabel(g)}`
        )
      ).join("")
    ).join("");

  $("fitnessCharts").innerHTML =
    [
      "bal",
      "shoulder",
      "grip",
      "sitStand",
      "stepHR"
    ].map((key, i) =>
      numericHistogram(
        records,
        key,
        [
          "Balance",
          "Shoulder mobility",
          "Handgrip strength",
          "Sit-to-Stand",
          "3-minute step-test recovery heart rate"
        ][i],
        allMeasures.find(x => x.key === key)?.unit || ""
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
      allMeasures.filter(x =>
        ["bal", "shoulder", "grip", "sitStand", "stepHR"].includes(x.key)
      )
    )}

    ${["fitnessCat"].map(key =>
      ["age", "sex", "designation"].map(g =>
        subgroupTable(
          records,
          key,
          g,
          `Fitness category by ${groupLabel(g)}`
        )
      ).join("")
    ).join("")}
  `;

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
      percent: m.rN ? count / m.rN * 100 : null
    };
  });

  $("readinessTable").innerHTML = `
    <h4>Readiness counts and valid-response percentages</h4>

    ${exactPercentTable(ready, "Readiness")}

    <p class="figure-note">
      Unrecognised nonblank readiness labels are retained in the category
      chart; named stage rows follow the AHE 5-stage model.
    </p>
  `;

  $("perceptionCharts").innerHTML =
    perceptionChart(m.perception, meta.psd || {});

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
          ${m.perception.map(x => `
            <tr>
              <th>${esc(x.label)}</th>
              <td>${x.n}</td>
              <td>${m.n - x.n}</td>
              <td>${fmt(x.mean, 2)}</td>
              <td>${fmt(x.median, 2)}</td>
              <td>${fmt(x.sd, 2)}</td>
              <td>${fmt(meta.psd?.[x.key], 1)}</td>
            </tr>
          `).join("")}
        </tbody>
      </table>
    </div>
  `;

  const strongest = m.measures
    .filter(x => x.n && x.mean != null)
    .slice(0, 3)
    .map(x =>
      `${x.label}: mean ${fmt(x.mean, 2)} ${x.unit} (n=${x.n})`
    );

  const validBehavior = m.behavior.filter(x => x.n);

  $("keyFindings").innerHTML = `
    <ul class="findings">
      <li>
        Selected dataset:
        <strong>${m.n.toLocaleString("en-SG")}</strong>
        participant records.
      </li>

      <li>
        ${
          m.behavior.find(x => x.key === "aerobic")?.percent == null
            ? "Aerobic activity target attainment is unavailable."
            : `${
                fmt(
                  m.behavior.find(x => x.key === "aerobic").percent,
                  1
                )
              }% (${
                m.behavior.find(x => x.key === "aerobic").met
              }/${
                m.behavior.find(x => x.key === "aerobic").n
              }) of valid aerobic responses meet the displayed 150-minute target.`
        }
      </li>

      <li>
        ${m.perception.filter(x => x.n).length}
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

  $("execRecs").innerHTML = `
    <ul>
      <li>
        Use the actual subgroup counts and response denominators when
        planning targeted programmes.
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

  $("recommendations").innerHTML = `
    <ol>
      <li>
        Review health and fitness measures alongside their valid sample
        sizes and missing-data counts.
      </li>

      <li>
        Use subgroup percentages with the subgroup-specific denominators
        shown in the appendix; avoid interpreting small groups without
        safeguards.
      </li>

      <li>
        Support behaviour change through accessible activity, nutrition
        and wellbeing opportunities aligned with reported readiness.
      </li>

      <li>
        Repeat assessments under consistent protocols to compare change
        over time, using comparable cohorts and measures.
      </li>
    </ol>
  `;

  $("programmeIdeas").innerHTML = `
    <p>
      Potential programme areas, subject to agency priorities and
      practitioner review: health assessment and check-in, progressive
      strength and balance sessions, aerobic conditioning, nutrition
      workshops and behaviour-change coaching.
    </p>
  `;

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
          ${allMeasures.map(x => `
            <tr>
              <th>${esc(x.label)}</th>
              <td>${x.n}</td>
              <td>${x.missing}</td>
              <td>${pct(x.n, m.n)}</td>
            </tr>
          `).join("")}

          ${m.demographics.map(x => `
            <tr>
              <th>${esc(x.label)}</th>
              <td>${x.n}</td>
              <td>${x.missing}</td>
              <td>${pct(x.n, m.n)}</td>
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

  $("appendixLifestyle").innerHTML =
    [
      "aerobicCat",
      "strengthCat",
      "healthyCat",
      "sedentaryCat"
    ].map(k =>
      ["age", "sex", "designation"].map(g =>
        subgroupTable(
          records,
          k,
          g,
          `${k} by ${groupLabel(g)}`
        )
      ).join("")
    ).join("");

  $("limitations").textContent =
    meta.limits ||
    "All counts and percentages are computed from the records selected in the generator. Numeric summaries exclude blanks and non-numeric values. Category percentages use nonblank responses for that field; subgroup percentages use valid responses within each subgroup. The supplied CSV does not include BMI and PBF category labels, and no clinical thresholds are inferred. Interpret using approved protocols, and suppress small cells where required.";

  // Print and export metadata, plus a stable report-level denominator for auditing.
  $("report").dataset.recordCount = String(m.n);
  $("report").dataset.generatedAt = new Date().toISOString();

  return m;
}


export {renderReport};
