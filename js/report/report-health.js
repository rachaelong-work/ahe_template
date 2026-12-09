/** Health, body-composition and reusable report tables. */
import { categorySummary } from "../assessment-analysis.js";
import { C, esc, fmt, figure, svgLegend, table } from "./report-utils.js";

export function stackedCategoryBars(records, title) {
  const definitions = [
    {
      key: "smmCat",
      label: "SMM",
      colors: {
        Under: C.red,
        Normal: C.yellow,
        Over: C.green
      }
    },
    {
      key: "bmiCat",
      label: "BMI",
      colors: {
        Under: C.green,
        Normal: C.yellow,
        Over: C.red
      }
    },
    {
      key: "pbfCategory",
      label: "PBF",
      colors: {
        Under: C.green,
        Normal: C.yellow,
        Over: C.red
      }
    }
  ];

  const summaries = definitions.map(def => {
    const summary = categorySummary(records, def.key);
    const order = ["Under", "Normal", "Over"];

    return {
      ...def,
      summary,
      items: order.map(label => ({
        label,
        count:
          summary.categories.find(x => x.label === label)?.count || 0,
        color: def.colors[label]
      }))
    };
  });

  const width = 1000;
  const left = 170;
  const plot = 760;
  const row = 115;
  const barHeight = 36;

  const height = 35 + summaries.length * row;

  const content = summaries.map((group, index) => {
    const y = 12 + index * row;

    let x = left;

    // Draw the stacked bar.
    const bars = group.items.map(item => {
      const w = group.summary.n
        ? item.count / group.summary.n * plot
        : 0;

      const rect = `
        <rect
          x="${x}"
          y="${y}"
          width="${w}"
          height="${barHeight}"
          fill="${item.color}"
          stroke="#ffffff"
          stroke-width="2"
        />
      `;

      x += w;

      return rect;
    }).join("");

    // Display every count and percentage below the bar.
    // No Under, Normal or Over prefixes.
    const breakdown = group.items.map(item => {
      const percentage = group.summary.n
        ? item.count / group.summary.n * 100
        : 0;

      return `
        <tspan
          fill="#263746"
          font-weight="700"
        >${item.count.toLocaleString("en-SG")} (${fmt(percentage)}%)</tspan>
      `;
    }).join(`
      <tspan fill="#263746">  ·  </tspan>
    `);

    return `
      <text
        x="${left - 14}"
        y="${y + 24}"
        text-anchor="end"
        class="chart-label"
      >${group.label}</text>

      <rect
        x="${left}"
        y="${y}"
        width="${plot}"
        height="${barHeight}"
        rx="4"
        class="bar-bg"
      />

      ${bars}

      <text
        x="${left}"
        y="${y + 65}"
        font-family="Aptos, Arial, sans-serif"
        font-size="15"
        font-weight="600"
      >${breakdown}</text>
    `;
  }).join("");


  const legends = summaries.map((group, index) => {
    const legendY = 12 + index * row + 90;

    const result = svgLegend(group.items, {
      width,
      x: left,
      y: legendY,
      fontSize: 14,
      itemHeight: 25,
      markerSize: 12,
      gap: 25
    });

    return result;
  });

  const contentHeight =
    height + 30;

  const allLegendMarkup = summaries.map((group, index) => {
    const legendY = 12 + index * row + 90;

    return svgLegend(group.items, {
      width,
      x: left,
      y: legendY,
      fontSize: 14,
      itemHeight: 25,
      markerSize: 12,
      gap: 25
    }).markup;
  }).join("");

  return figure(
    title,
    `
      <svg
        xmlns="http://www.w3.org/2000/svg"
        class="chart-svg"
        viewBox="0 0 ${width} ${contentHeight}"
        width="${width}"
        height="${contentHeight}"
      >
        <rect
          x="0"
          y="0"
          width="${width}"
          height="${contentHeight}"
          fill="#ffffff"
        />

        ${content}

        ${allLegendMarkup}
      </svg>
    `,
    "BMI: under <18.5, normal 18.5–22.9, over >22.9 kg/m². PBF: male 10–20%, female 18–28%. SMM uses the source SMM Indicator."
  );}

function normaliseTableValue(value) {
  if (value == null) return "";

  if (typeof value === "object") {
    const candidate =
      value.label ??
      value.name ??
      value.value ??
      value.category ??
      value.text ??
      value.display ??
      "";

    return String(candidate).trim();
  }

  return String(value).trim();
}



export function subgroupHTML(records, category, group, title) {
  const matrix = new Map();

  for (const record of records) {
    const groupName = normaliseTableValue(record[group]);
    const categoryName = normaliseTableValue(record[category]);

    if (!groupName || !categoryName) continue;

    if (!matrix.has(groupName)) {
      matrix.set(groupName, new Map());
    }

    const cells = matrix.get(groupName);
    cells.set(
      categoryName,
      (cells.get(categoryName) || 0) + 1
    );
  }

  if (!matrix.size) {
    return `
      <h5>${esc(title)}</h5>
      <p class="hint">No valid data.</p>
    `;
  }

  const groupOrder = {
    age: ["Under 30", "30–39", "40–49", "50–59", "60+"],
    sex: ["Female", "Male"],
    designation: ["Management", "Non-management"]
  };

  const preferredCategoryOrder = {
    bpCategory: [
      "Normal",
      "High-normal",
      "Grade 1 hypertension",
      "Grade 2 hypertension"
    ],
    smmCat: ["Under", "Normal", "Over"],
    bmiCat: ["Under", "Normal", "Over"],
    pbfCategory: ["Under", "Normal", "Over"]
  };

  const categories = [
    ...new Set(
      [...matrix.values()].flatMap(cells => [...cells.keys()])
    )
  ];

  const categoryOrder = preferredCategoryOrder[category] || [];

  categories.sort((a, b) => {
    const ai = categoryOrder.indexOf(a);
    const bi = categoryOrder.indexOf(b);

    if (ai !== -1 && bi !== -1) return ai - bi;
    if (ai !== -1) return -1;
    if (bi !== -1) return 1;

    return a.localeCompare(b, undefined, {
      numeric: true
    });
  });

  const groupNames = [...matrix.keys()];
  const preferredGroupOrder = groupOrder[group] || [];

  groupNames.sort((a, b) => {
    const ai = preferredGroupOrder.indexOf(a);
    const bi = preferredGroupOrder.indexOf(b);

    if (ai !== -1 && bi !== -1) return ai - bi;
    if (ai !== -1) return -1;
    if (bi !== -1) return 1;

    return a.localeCompare(b, undefined, {
      numeric: true
    });
  });

  const groupLabel =
    group === "age"
      ? "Age group"
      : group === "sex"
        ? "Sex"
        : "Designation";

  const headers = [
    groupLabel,
    "Responded",
    ...categories.flatMap(name => [
      `${name} count`,
      `${name} (%)`
    ])
  ];

  const rows = groupNames.map(groupName => {
    const cells = matrix.get(groupName);

    const respondedN = [...cells.values()].reduce(
      (sum, count) => sum + count,
      0
    );

    const values = categories.flatMap(categoryName => {
      const count = cells.get(categoryName) || 0;

      const percentage = respondedN
        ? count / respondedN * 100
        : 0;

      return [
        count.toLocaleString("en-SG"),
        `${fmt(percentage)}%`
      ];
    });

    return [
      esc(groupName),
      respondedN.toLocaleString("en-SG"),
      ...values
    ];
  });

  return `
    <h5>${esc(title)}</h5>

    ${table(headers, rows)}

    <p class="figure-note">
      Percentages use valid category responses within each subgroup.
      Responded is the number of participants with a classifiable
      response in that subgroup.
    </p>
  `;
}

export function distributionTable(records, key, title) {
  const s = categorySummary(records, key);

  if (!s.n) {
    return `
      <h5>${esc(title)}</h5>
      <p class="hint">No valid responses.</p>
    `;
  }

  const categoryOrders = {
    aerobicCat: [
      "<30 minutes",
      "30 to <90 minutes",
      "90 to <150 minutes",
      "150 to 300 minutes",
      ">300 minutes"
    ],

    strengthResponse: [
      "0 days",
      "1 day",
      "2 days",
      "3 days",
      "4 days",
      "5 days",
      "6 days",
      "7 days"
    ],

    healthyResponse: [
      "Never",
      "1 - 2 times a week",
      "3 - 4 times a week",
      "5 - 6 times a week",
      "7 times a week"
    ],

    sedentaryCat: [
      "Low",
      "Moderate",
      "High"
    ]
  };

  const normaliseCategory = value =>
    String(value ?? "")
      .toLowerCase()
      .replace(/[–—−]/g, "-")
      .replace(/\s+/g, " ")
      .trim();

  const order = categoryOrders[key] || [];

  const sortedCategories = [...s.categories].sort((a, b) => {
    const indexA = order.findIndex(
      item => normaliseCategory(item) === normaliseCategory(a.label)
    );

    const indexB = order.findIndex(
      item => normaliseCategory(item) === normaliseCategory(b.label)
    );

    if (indexA !== -1 && indexB !== -1) {
      return indexA - indexB;
    }

    if (indexA !== -1) return -1;
    if (indexB !== -1) return 1;

    return String(a.label).localeCompare(
      String(b.label),
      undefined,
      { numeric: true }
    );
  });

  return `
    <h5>${esc(title)}</h5>

    ${table(
      [
        "Category",
        "Participant count",
        "Percentage"
      ],

      sortedCategories.map(item => [
        esc(item.label),
        item.count.toLocaleString("en-SG"),
        `${fmt(item.percent)}%`
      ])
    )}

    <p class="figure-note">
      Valid responses: ${s.n.toLocaleString("en-SG")}.
      Percentages are calculated using valid responses for this measure.
    </p>
  `;
}

export function perceptionHTML(model, meta = {}) {
  /*
   * PSD AHE 7 benchmark averages.
   * These defaults ensure the table is populated even if
   * the report settings have not supplied benchmark values.
   *
   * Values in the report settings override these defaults.
   */

  const defaultPSD = {
    perHealth: 6.8,
    perActive: 7.3,
    perSocial: 7.1,
    perProductivity: 6.9,
    perLeadership: 6.8
  };

  const suppliedPSD = meta.psd || {};

  const benchmarks = {};

  for (const [key, defaultValue] of Object.entries(defaultPSD)) {
    const suppliedValue = suppliedPSD[key];

    benchmarks[key] =
      suppliedValue !== "" &&
      suppliedValue != null &&
      Number.isFinite(Number(suppliedValue))
        ? Number(suppliedValue)
        : defaultValue;
  }

  const rows = model.perception.map(item => [
    esc(item.label),
    item.n.toLocaleString("en-SG"),
    fmt(item.mean, 2),
    fmt(benchmarks[item.key], 1)
  ]);

  return `
    <h4>
      Table 2. Perception of personal and workplace health and well-being:
      company average versus PSD average
    </h4>

    ${table(
      [
        "Domain",
        "Valid responses",
        "Company average",
        "PSD average"
      ],
      rows
    )}


    <p class="figure-note">
      PSD AHE 7 benchmark means: health & well-being 6.6;
      sport to stay active 7.3; social connectedness 7.1;
      productivity 6.9; leadership support 6.8.
      Scale: 1–10.
    </p>
  `;
}

export function numericSummaryTable(measures) {
  return table(
    [
      "Fitness / health measure",
      "Valid responses",
      "Missing",
      "Mean",
      "Median",
      "SD",
      "Minimum",
      "Maximum"
    ],

    measures.map(item => [
      esc(
        item.unit
          ? `${item.label} (${item.unit})`
          : item.label
      ),
      item.n,
      item.missing,
      fmt(item.mean, 2),
      fmt(item.median, 2),
      fmt(item.sd, 2),
      fmt(item.min, 2),
      fmt(item.max, 2)
    ])
  );
}
