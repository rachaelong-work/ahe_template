
/* =========================================================
   AHE REPORT GENERATOR — REPORT RENDERER
========================================================= */

import { $, escapeHTML } from "./utils.js";
import {
  analyse,
  categorySummary,
  subgroupTable,
  readinessStages
} from "./assessment-analysis.js";

const esc = escapeHTML;

const palette = {
  green: "#39a96b",
  yellow: "#e6b83f",
  red: "#d83b36",
  blue: "#286c9f",
  orange: "#e87525",
  female: "#d66b9b",
  male: "#286c9f"
};

const fmt = (value, decimals = 1) => {
  if (value === null || value === undefined || !Number.isFinite(Number(value))) {
    return "—";
  }

  return Number(value).toLocaleString("en-SG", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals
  });
};

function setHTML(id, html) {
  const element = $(id);
  if (element) element.innerHTML = html;
}

function setText(id, value) {
  const element = $(id);
  if (element) element.textContent = value ?? "";
}

function empty(title) {
  return `
    <figure class="figure">
      <figcaption class="figure-title">${esc(title)}</figcaption>
      <p class="hint">No valid responses for this measure in the selected dataset.</p>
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

function htmlTable(headers, rows) {
  return `
    <div class="table-wrap">
      <table class="report-table">
        <thead>
          <tr>${headers.map(h => `<th>${esc(h)}</th>`).join("")}</tr>
        </thead>
        <tbody>
          ${rows.map(row => `
            <tr>
              ${row.map((value, index) =>
                index === 0
                  ? `<th>${value}</th>`
                  : `<td>${value}</td>`
              ).join("")}
            </tr>
          `).join("")}
        </tbody>
      </table>
    </div>
  `;
}

function legend(items) {
  return `
    <div class="legend">
      ${items.map(item => `
        <span>
          <i style="background:${item.color}"></i>
          ${esc(item.label)}
        </span>
      `).join("")}
    </div>
  `;
}

/* =========================================================
   DONUT CHART
   Outside labels: percentage, category and count.
   Centre: total only. Legend beneath the chart.
========================================================= */

function donutChart(records, key, title, colourMap = {}) {
  const summary = categorySummary(records, key);

  if (!summary.n) return empty(title);

  const items = summary.categories.map((item, index) => ({
    ...item,
    color: colourMap[item.label] ||
      [
        "#39a96b",
        "#e6b83f",
        "#e87525",
        "#d83b36",
        "#286c9f",
        "#7c69a8"
      ][index % 6]
  }));

  const width = 760;
  const height = Math.max(440, items.length * 76 + 120);
  const cx = 380;
  const cy = height / 2;
  const outer = 130;
  const inner = 76;

  let angle = -Math.PI / 2;

  const slices = items.map(item => {
    const end = angle + item.count / summary.n * Math.PI * 2;
    const large = end - angle > Math.PI ? 1 : 0;

    const x1 = cx + outer * Math.cos(angle);
    const y1 = cy + outer * Math.sin(angle);
    const x2 = cx + outer * Math.cos(end);
    const y2 = cy + outer * Math.sin(end);
    const x3 = cx + inner * Math.cos(end);
    const y3 = cy + inner * Math.sin(end);
    const x4 = cx + inner * Math.cos(angle);
    const y4 = cy + inner * Math.sin(angle);

    const path = `
      M ${x1} ${y1}
      A ${outer} ${outer} 0 ${large} 1 ${x2} ${y2}
      L ${x3} ${y3}
      A ${inner} ${inner} 0 ${large} 0 ${x4} ${y4}
      Z
    `;

    const middle = (angle + end) / 2;

    const result = {
      ...item,
      path,
      middle,
      side: Math.cos(middle) >= 0 ? "right" : "left"
    };

    angle = end;
    return result;
  });

  // Allocate label positions independently on each side.
  for (const side of ["left", "right"]) {
    const sideItems = slices
      .filter(item => item.side === side)
      .sort((a, b) =>
        Math.sin(a.middle) - Math.sin(b.middle)
      );

    const minY = 65;
    const maxY = height - 55;
    const gap = Math.min(
      78,
      (maxY - minY) / Math.max(1, sideItems.length - 1)
    );

    sideItems.forEach((item, index) => {
      item.labelY = minY + index * gap;
    });
  }

  const paths = slices.map(item => `
    <path
      d="${item.path}"
      fill="${item.color}"
      stroke="#ffffff"
      stroke-width="3"
    />
  `).join("");

  const labels = slices.map(item => {
    const right = item.side === "right";
    const tx = right ? 570 : 190;
    const anchor = right ? "start" : "end";

    const startX = cx + (outer + 3) * Math.cos(item.middle);
    const startY = cy + (outer + 3) * Math.sin(item.middle);
    const endX = right ? tx - 12 : tx + 12;
    const percent = item.count / summary.n * 100;

    return `
      <polyline
        points="${startX},${startY} ${endX},${item.labelY}"
        fill="none"
        stroke="${item.color}"
        stroke-width="2"
      />

      <text
        x="${tx}"
        y="${item.labelY - 15}"
        text-anchor="${anchor}"
        class="donut-percent"
      >${fmt(percent)}%</text>

      <text
        x="${tx}"
        y="${item.labelY + 7}"
        text-anchor="${anchor}"
        class="donut-category"
      >${esc(item.label)}</text>

      <text
        x="${tx}"
        y="${item.labelY + 29}"
        text-anchor="${anchor}"
        class="donut-count"
      >${item.count.toLocaleString("en-SG")}</text>
    `;
  }).join("");

  const svg = `
    <div class="chart-center">
      <svg
        class="chart-svg donut-svg"
        viewBox="0 0 760 ${height}"
        role="img"
        aria-label="${esc(title)}"
      >
        ${paths}

        <text
          x="${cx}"
          y="${cy - 4}"
          text-anchor="middle"
          class="donut-total"
        >${summary.n.toLocaleString("en-SG")}</text>

        <text
          x="${cx}"
          y="${cy + 24}"
          text-anchor="middle"
          class="donut-subtitle"
        >TOTAL</text>

        ${labels}
      </svg>
    </div>
  `;

  return figure(
    title,
    svg + legend(items),
    `Valid responses: ${summary.n.toLocaleString("en-SG")}. Percentages use valid responses for this measure.`
  );
}

/* =========================================================
   BAR CHART
   Labels show percentage and participant count.
========================================================= */

function barComparison(title, met, notMet, n, target) {
  if (!n) return empty(title);

  const rows = [
    {
      label: "Meets guideline",
      count: met,
      color: "#39977c"
    },
    {
      label: "Does not meet guideline",
      count: notMet,
      color: "#d49a32"
    }
  ];

  const width = 1050;
  const height = 230;
  const left = 270;
  const plot = 500;

  const bars = rows.map((item, index) => {
    const y = 32 + index * 88;
    const percentage = item.count / n * 100;
    const barWidth = percentage / 100 * plot;

    return `
      <text
        x="${left - 14}"
        y="${y + 25}"
        text-anchor="end"
        class="chart-label"
      >${esc(item.label)}</text>

      <rect
        x="${left}"
        y="${y}"
        width="${plot}"
        height="38"
        rx="5"
        fill="#edf2f6"
      />

      <rect
        x="${left}"
        y="${y}"
        width="${barWidth}"
        height="38"
        rx="5"
        fill="${item.color}"
      />

      <text
        x="${left + plot + 14}"
        y="${y + 16}"
        class="chart-value"
      >${fmt(percentage)}%</text>

      <text
        x="${left + plot + 14}"
        y="${y + 34}"
        class="chart-count"
      >${item.count.toLocaleString("en-SG")} participants</text>
    `;
  }).join("");

  return figure(
    title,
    `
      <svg
        class="chart-svg lifestyle-bar"
        viewBox="0 0 ${width} ${height}"
        role="img"
        aria-label="${esc(title)}"
      >
        ${bars}
      </svg>
      ${legend(rows)}
    `,
    `Valid responses: ${n.toLocaleString("en-SG")}. ${target}. Labels show percentage and participant count. Missing or unclassifiable responses are excluded.`
  );
}

/* =========================================================
   STACKED BAR CHART
========================================================= */

function stackedBar(title, groups, categories, note = "") {
  if (!groups.length) return empty(title);

  const width = 1000;
  const left = 190;
  const plot = 570;
  const rowHeight = 58;
  const height = groups.length * rowHeight + 30;

  const bars = groups.map((group, index) => {
    const y = 12 + index * rowHeight;

    const total = group.values.reduce(
      (sum, value) => sum + value.count,
      0
    );

    let x = left;

    const segments = group.values.map(value => {
      const barWidth = total
        ? value.count / total * plot
        : 0;

      const segment = `
        <rect
          x="${x}"
          y="${y}"
          width="${barWidth}"
          height="25"
          fill="${value.color}"
          stroke="#ffffff"
          stroke-width="1"
        />
      `;

      x += barWidth;
      return segment;
    }).join("");

    const details = group.values.map(value => {
      const percentage = total
        ? value.count / total * 100
        : 0;

      return `${value.label}: ${fmt(percentage)}% (${value.count})`;
    }).join(" · ");

    return `
      <text
        x="${left - 10}"
        y="${y + 18}"
        text-anchor="end"
        class="chart-label"
      >${esc(group.label)}</text>

      ${segments}

      <text
        x="${left}"
        y="${y + 45}"
        class="stacked-breakdown"
      >${esc(details)}</text>
    `;
  }).join("");

  return figure(
    title,
    `
      <svg
        class="chart-svg"
        viewBox="0 0 ${width} ${height}"
        role="img"
        aria-label="${esc(title)}"
      >${bars}</svg>
      ${legend(categories)}
    `,
    note
  );
}

/* =========================================================
   AGE GROUP AND SEX — FIGURE 1 AND TABLE 1
========================================================= */

function demographicsAgeSex(records) {
  const ages = [
    ...new Set(records.map(record => record.age).filter(Boolean))
  ].sort((a, b) =>
    a.localeCompare(b, undefined, { numeric: true })
  );

  const groups = ages.map(age => {
    const subset = records.filter(
      record => record.age === age && record.sex
    );

    return {
      label: age,
      values: [
        {
          label: "Female",
          count: subset.filter(record => record.sex === "Female").length,
          color: palette.female
        },
        {
          label: "Male",
          count: subset.filter(record => record.sex === "Male").length,
          color: palette.male
        }
      ]
    };
  });

  const chart = stackedBar(
    "Figure 1. Percentage distribution of female and male staff within each age group (%)",
    groups,
    [
      { label: "Female", color: palette.female },
      { label: "Male", color: palette.male }
    ],
    "Each age-group bar totals 100%. The denominator is the number of participants with a recorded sex in that age group."
  );

  const rows = groups.map(group => {
    const n = group.values.reduce(
      (sum, item) => sum + item.count,
      0
    );

    return [
      esc(group.label),
      n,
      ...group.values.map(item =>
        `${item.count} (${fmt(n ? item.count / n * 100 : 0)}%)`
      )
    ];
  });

  const table = `
    <h4>Table 1. Percentage breakdown of sex distribution across age groups (%)</h4>
    ${htmlTable(
      ["Age group", "Responded n", "Female n (%)", "Male n (%)"],
      rows
    )}
  `;

  return chart + table;
}

/* =========================================================
   FIGURE 2 — SEX AND DESIGNATION DONUTS
========================================================= */

function demographicDonuts(records) {
  const sex = donutChart(
    records,
    "sex",
    "Sex distribution (%)",
    {
      Female: palette.female,
      Male: palette.male
    }
  );

  const designation = donutChart(
    records,
    "designation",
    "Designation distribution (%)"
  );

  return `
    <h4>Figure 2. Distribution of staff across sex and designation (%)</h4>
    <div class="two-donuts">
      ${sex}
      ${designation}
    </div>
  `;
}

/* =========================================================
   BLOOD PRESSURE
========================================================= */

function bloodPressure(records) {
  const colours = {
    Normal: palette.green,
    "High-normal": palette.yellow,
    "Grade 1 hypertension": palette.orange,
    "Grade 2 hypertension": palette.red
  };

  return donutChart(
    records,
    "bpCategory",
    "Figure 3. Distribution of staff blood pressure categories (%)",
    colours
  );
}

/* =========================================================
   FIGURE 4 — SMM, BMI AND PBF
========================================================= */

function bodyComposition(records) {
  const definitions = [
    {
      key: "smmCat",
      label: "SMM",
      colours: {
        Under: palette.red,
        Normal: palette.yellow,
        Over: palette.green
      }
    },
    {
      key: "bmiCategory",
      label: "BMI",
      colours: {
        Under: palette.green,
        Normal: palette.yellow,
        Over: palette.red
      }
    },
    {
      key: "pbfCategory",
      label: "PBF",
      colours: {
        Under: palette.green,
        Normal: palette.yellow,
        Over: palette.red
      }
    }
  ];

  const groups = definitions.map(definition => {
    const summary = categorySummary(records, definition.key);

    return {
      label: definition.label,
      values: ["Under", "Normal", "Over"].map(category => ({
        label: `${definition.label}: ${category}`,
        count: summary.categories.find(
          item => item.label === category
        )?.count || 0,
        color: definition.colours[category]
      }))
    };
  });

  const categories = definitions.flatMap(definition =>
    ["Under", "Normal", "Over"].map(category => ({
      label: `${definition.label}: ${category}`,
      color: definition.colours[category]
    }))
  );

  return stackedBar(
    "Figure 4. Proportion of staff by SMM, BMI and PBF categories (%)",
    groups,
    categories,
    "SMM uses the supplied SMM Indicator. BMI adapted range: 18.5–22.9 kg/m². PBF adapted ranges: male 10–20%, female 18–28%. Values outside the stated ranges are classified as under or over."
  );
}

/* =========================================================
   LIFESTYLE — FIGURES 5a, 5b AND 5c
========================================================= */

function lifestyleCharts(model) {
  const titles = {
    aerobic:
      "Figure 5a. Staff meeting the SPAG guideline of at least 150 minutes of aerobic exercise per week (%)",
    healthyChoices:
      "Figure 5b. Staff choosing healthier meals and beverages at least 5 times per week (%)",
    strengthDays:
      "Figure 5c. Staff meeting the SPAG guideline of muscle-strengthening exercise at least 2 days per week (%)"
  };

  return model.behavior.map(item =>
    barComparison(
      titles[item.key],
      item.met,
      item.notMet,
      item.n,
      item.target
    )
  ).join("");
}

/* =========================================================
   FIGURE 5d — SEDENTARY BEHAVIOUR
========================================================= */

function sedentaryChart(records) {
  const categories = [
    { label: "Low (<6 hours)", key: "Low", color: palette.green },
    { label: "Moderate (6–8 hours)", key: "Moderate", color: palette.yellow },
    { label: "High (>8 hours)", key: "High", color: palette.red }
  ];

  const valid = records.filter(record => record.sedentaryCategory);
  const n = valid.length;

  if (!n) return empty("Figure 5d. Daily sedentary behaviour (%)");

  const rows = categories.map(category => {
    const count = valid.filter(
      record => record.sedentaryCategory === category.key
    ).length;

    return {
      label: category.label,
      count,
      color: category.color
    };
  });

  const width = 900;
  const left = 250;
  const plot = 460;
  const height = rows.length * 55 + 20;

  const bars = rows.map((item, index) => {
    const y = 12 + index * 55;
    const percentage = item.count / n * 100;
    const barWidth = percentage / 100 * plot;

    return `
      <text
        x="${left - 12}"
        y="${y + 21}"
        text-anchor="end"
        class="chart-label"
      >${esc(item.label)}</text>

      <rect
        x="${left}"
        y="${y}"
        width="${plot}"
        height="29"
        rx="4"
        fill="#edf2f6"
      />

      <rect
        x="${left}"
        y="${y}"
        width="${barWidth}"
        height="29"
        rx="4"
        fill="${item.color}"
      />

      <text
        x="${left + plot + 10}"
        y="${y + 20}"
        class="chart-value"
      >${fmt(percentage)}% (${item.count})</text>
    `;
  }).join("");

  return figure(
    "Figure 5d. Distribution of staff daily sedentary behaviour (%)",
    `<svg class="chart-svg" viewBox="0 0 900 ${height}">${bars}</svg>${legend(rows)}`,
    `Low: <6 hours/day; Moderate: 6–8 hours/day inclusive; High: >8 hours/day. Valid responses: ${n}.`
  );
}

/* =========================================================
   FIGURE 6 — READINESS TO CHANGE
========================================================= */

function readinessChart(model) {
  const colours = [
    "#d45d62",
    "#d49a32",
    "#e6b83f",
    "#39977c",
    "#286c9f"
  ];

  const groups = readinessStages.map((stage, index) => ({
    label: stage,
    values: [{
      label: stage,
      count: model.readiness[stage] || 0,
      color: colours[index]
    }]
  }));

  return stackedBar(
    "Figure 6. Staff readiness to improve their health and well-being (%)",
    groups,
    readinessStages.map((stage, index) => ({
      label: stage,
      color: colours[index]
    })),
    `Valid responses: ${model.rN}. Percentages are calculated using valid readiness-stage responses.`
  );
}

/* =========================================================
   TABLE 2 — PERCEPTION VS PSD
========================================================= */

function perceptionTable(model, meta) {
  const benchmarks = meta.psd || {};

  const rows = model.perception.map(item => [
    esc(item.label),
    item.n,
    fmt(item.mean, 2),
    fmt(benchmarks[item.key], 2)
  ]);

  return `
    <h4>Table 2. Perception of personal and workplace health and well-being: company average versus PSD average</h4>
    ${htmlTable(
      ["Domain", "Valid n", "Company average", "PSD average"],
      rows
    )}
    <p class="figure-note">
      PSD AHE 7 benchmark means: health and well-being 6.6;
      sport to stay active 7.3; social connectedness 7.1;
      productivity 6.9; leadership support 6.8.
      Scale: 1–10.
    </p>
  `;
}

/* =========================================================
   APPENDIX TABLES
========================================================= */

function subgroupBreakdown(records, category, group, title) {
  const rows = subgroupTable(records, category, group);

  if (!rows.length) {
    return `<p class="hint">No valid data for ${esc(title)}.</p>`;
  }

  const categories = [
    ...new Set(rows.flatMap(row =>
      row.categories.map(item => item.label)
    ))
  ];

  const groupName = group === "age"
    ? "Age group"
    : group === "sex"
      ? "Sex"
      : "Designation";

  return `
    <h4>${esc(title)}</h4>
    ${htmlTable(
      [
        groupName,
        "Responded n",
        ...categories
      ],
      rows.map(row => [
        esc(row.group),
        row.n,
        ...categories.map(categoryName => {
          const item = row.categories.find(
            categoryItem => categoryItem.label === categoryName
          );

          return item
            ? `${item.count} (${fmt(item.percent)}%)`
            : "0 (0.0%)";
        })
      ])
    )}
  `;
}

function distributionTable(records, key, title) {
  const summary = categorySummary(records, key);

  if (!summary.n) {
    return `<p class="hint">No valid responses for ${esc(title)}.</p>`;
  }

  return `
    <h4>${esc(title)}</h4>
    ${htmlTable(
      ["Category", "Count", "Valid n", "Percentage"],
      summary.categories.map(item => [
        esc(item.label),
        item.count,
        summary.n,
        `${fmt(item.percent)}%`
      ])
    )}
  `;
}

function appendixTables(records, model) {
  let html = "";

  for (const group of [
    { key: "age", label: "age groups" },
    { key: "sex", label: "sex" },
    { key: "designation", label: "designation" }
  ]) {
    html += subgroupBreakdown(
      records,
      "bpCategory",
      group.key,
      `Blood pressure distribution by ${group.label}`
    );
  }

  const measures = [
    { key: "smmCat", label: "SMM" },
    { key: "pbfCategory", label: "PBF" },
    { key: "bmiCategory", label: "BMI" }
  ];

  measures.forEach(measure => {
    html += distributionTable(
      records,
      measure.key,
      `${measure.label} distribution`
    );

    for (const group of [
      { key: "age", label: "age groups" },
      { key: "sex", label: "sex" },
      { key: "designation", label: "designation" }
    ]) {
      html += subgroupBreakdown(
        records,
        measure.key,
        group.key,
        `${measure.label} categories by ${group.label}`
      );
    }
  });

  html += `
    <h4>Distribution of staff by sedentary behaviour</h4>
    ${htmlTable(
      ["Category", "Hours/day", "Count", "Valid n", "Percentage"],
      ["Low", "Moderate", "High"].map(category => {
        const count = records.filter(
          record => record.sedentaryCategory === category
        ).length;

        const n = records.filter(
          record => record.sedentaryCategory
        ).length;

        return [
          category,
          category === "Low" ? "<6" :
          category === "Moderate" ? "6–8" : ">8",
          count,
          n,
          `${fmt(n ? count / n * 100 : 0)}%`
        ];
      })
    )}
  `;

  html += `
    <h4>Distribution of staff meeting the muscle-strengthening guideline</h4>
    ${htmlTable(
      ["Response", "Count", "Valid n", "Percentage"],
      [
        [
          "Meets: at least 2 days/week",
          model.behavior.find(item => item.key === "strengthDays")?.met || 0,
          model.behavior.find(item => item.key === "strengthDays")?.n || 0,
          `${fmt(model.behavior.find(item => item.key === "strengthDays")?.percent || 0)}%`
        ],
        [
          "Does not meet",
          model.behavior.find(item => item.key === "strengthDays")?.notMet || 0,
          model.behavior.find(item => item.key === "strengthDays")?.n || 0,
          `${fmt(100 - (model.behavior.find(item => item.key === "strengthDays")?.percent || 0))}%`
        ]
      ]
    )}
  `;

  html += `
    <h4>Perception of health and well-being of staff</h4>
    ${htmlTable(
      ["Domain", "Valid n", "Mean", "Median", "SD"],
      model.perception.map(item => [
        esc(item.label),
        item.n,
        fmt(item.mean, 2),
        fmt(item.median, 2),
        fmt(item.sd, 2)
      ])
    )}
  `;

  html += `
    <h4>Fitness results of staff</h4>
    ${htmlTable(
      [
        "Fitness measure",
        "Valid n",
        "Mean",
        "Median",
        "SD",
        "Minimum",
        "Maximum",
        "Unit"
      ],
      model.measures.map(item => [
        esc(item.label),
        item.n,
        fmt(item.mean, 2),
        fmt(item.median, 2),
        fmt(item.sd, 2),
        fmt(item.min, 2),
        fmt(item.max, 2),
        esc(item.unit)
      ])
    )}
  `;

  return html;
}

/* =========================================================
   MAIN REPORT RENDERER
========================================================= */

export function renderReport(records, meta = {}) {
  const model = analyse(records);

  const company = meta.company || "Agency";

  setText(
    "outCompany",
    `${company} | Corporate Health & Fitness Report`
  );

  setText(
    "outMeta",
    `Assessment: ${meta.programme || "AHE assessment"} · Date: ${meta.date || "Not stated"} · Participants: ${model.n.toLocaleString("en-SG")} · Prepared by: ${meta.author || "Not stated"}`
  );

  setText(
    "overview",
    `This report summarises ${model.n.toLocaleString("en-SG")} participant records for ${company}. Percentages use valid responses for the relevant measure. Missing and unclassifiable responses are excluded from the relevant denominator.`
  );

  setText(
    "aboutOut",
    meta.about ||
      "This report presents group-level descriptive results from the supplied AHE assessment data."
  );

  setText(
    "demoNarrative",
    "Demographic distributions are calculated using valid recorded responses. Percentages within age groups use the relevant age-group denominator."
  );

  /* Staff demographics */

  setHTML(
    "demoBars",
    demographicsAgeSex(records) +
    demographicDonuts(records)
  );

  /* Figure 3 — blood pressure */

  setHTML(
    "bpCharts",
    bloodPressure(records)
  );

  /* Figure 4 — body composition */

  setHTML(
    "bodyCharts",
    bodyComposition(records)
  );

  setHTML(
    "healthTables",
    distributionTable(records, "smmCat", "SMM category distribution") +
    distributionTable(records, "bmiCategory", "BMI category distribution") +
    distributionTable(records, "pbfCategory", "PBF category distribution")
  );

  /* Lifestyle figures */

  setHTML(
    "lifestyleCharts",
    lifestyleCharts(model) + sedentaryChart(records)
  );

  setHTML(
    "lifestyleTable",
    htmlTable(
      [
        "Indicator",
        "Target",
        "Valid n",
        "Missing",
        "Meets n",
        "Does not meet n",
        "Meets percentage"
      ],
      model.behavior.map(item => [
        esc(item.label),
        esc(item.target),
        item.n,
        item.missing,
        item.met,
        item.notMet,
        item.percent === null ? "—" : `${fmt(item.percent)}%`
      ])
    )
  );

  setHTML(
    "lifestyleAppendix",
    distributionTable(
      records,
      "sedentaryCategory",
      "Sedentary behaviour distribution"
    )
  );

  /* Fitness results */

  setHTML(
    "fitnessCharts",
    ""
  );

  setHTML(
    "fitnessTables",
    htmlTable(
      [
        "Fitness measure",
        "Valid n",
        "Missing",
        "Mean",
        "Median",
        "SD",
        "Minimum",
        "Maximum",
        "Unit"
      ],
      model.measures.map(item => [
        esc(item.label),
        item.n,
        model.n - item.n,
        fmt(item.mean, 2),
        fmt(item.median, 2),
        fmt(item.sd, 2),
        fmt(item.min, 2),
        fmt(item.max, 2),
        esc(item.unit)
      ])
    )
  );

  /* Figure 6 — readiness */

  setHTML(
    "readinessCharts",
    readinessChart(model)
  );

  setHTML(
    "readinessTable",
    htmlTable(
      ["Stage of change", "Count", "Valid n", "Percentage"],
      readinessStages.map(stage => {
        const count = model.readiness[stage] || 0;

        return [
          esc(stage),
          count,
          model.rN,
          `${fmt(model.rN ? count / model.rN * 100 : 0)}%`
        ];
      })
    )
  );

  /* Table 2 — perception */

  setHTML(
    "perceptionCharts",
    ""
  );

  setHTML(
    "perceptionTable",
    perceptionTable(model, meta)
  );

  /* Executive summary */

  const aerobic = model.behavior.find(
    item => item.key === "aerobic"
  );

  const strength = model.behavior.find(
    item => item.key === "strengthDays"
  );

  const healthy = model.behavior.find(
    item => item.key === "healthyChoices"
  );

  setHTML(
    "keyFindings",
    `
      <ul class="findings">
        <li>Dataset includes ${model.n.toLocaleString("en-SG")} participant records.</li>
        <li>${aerobic?.n ? `${fmt(aerobic.percent)}% of valid responses meet the aerobic activity guideline.` : "Aerobic activity responses are unavailable or unclassifiable."}</li>
        <li>${healthy?.n ? `${fmt(healthy.percent)}% of valid responses report healthier meal and beverage choices at least five times per week.` : "Healthier meal and beverage responses are unavailable or unclassifiable."}</li>
        <li>${strength?.n ? `${fmt(strength.percent)}% of valid responses meet the muscle-strengthening guideline.` : "Muscle-strengthening responses are unavailable or unclassifiable."}</li>
      </ul>
    `
  );

  setHTML("execRecs", "");
  setHTML("recommendations", "");
  setHTML("programmeIdeas", "");

  /* Appendices */

  setHTML(
    "appendixTables",
    appendixTables(records, model)
  );

  setHTML(
    "appendixLifestyle",
    ""
  );

  setHTML(
    "appendixFitness",
    ""
  );

  setText(
    "limitations",
    meta.limits ||
      "Blood pressure categories use the supplied Tableau classification where available. BMI and PBF categories use the supplied category fields. SMM classification uses the supplied SMM Indicator. Sedentary behaviour categories use the agreed thresholds: low <6 hours/day, moderate 6–8 hours/day inclusive, and high >8 hours/day. Missing or unclassifiable survey responses are excluded from the relevant denominators. PSD perception benchmarks are editable settings and should be checked against the approved AHE 7 reference."
  );

  const report = $("report");

  if (report) {
    report.dataset.recordCount = String(model.n);
    report.dataset.generatedAt = new Date().toISOString();
  }

  return model;
}
