
/**
 * =========================================================
 * AHE CORPORATE HEALTH & FITNESS REPORT
 * PowerPoint Export Module
 * =========================================================
 *
 * Creates an eight-slide management presentation.
 *
 * Slides:
 * 1. Demographic overview
 * 2. Age distribution
 * 3. Blood pressure profile
 * 4. Body composition profile
 * 5. Lifestyle behaviours
 * 6. Fitness performance classification
 * 7. Fitness mean and median
 * 8. Personal and workplace wellbeing
 *
 * Fitness classifications are generated directly from
 * assessment-analysis.js using the existing ASTAR norms.
 *
 * Existing report charts are reused where appropriate.
 * =========================================================
 */

// IMPORTANT:
// This path assumes pptx-export.js is inside a subfolder
// one level below assessment-analysis.js.
// Change it to "./assessment-analysis.js" if both files
// are in the same folder.

import { analyse } from "../assessment-analysis.js";


/* =========================================================
   1. COLOUR PALETTE AND CONSTANTS
========================================================= */

const PPT_COLORS = {
  navy: "073B68",
  blue: "286C9F",
  lightBlue: "EAF2F8",
  grey: "66798A",
  lightGrey: "F1F4F7",
  white: "FFFFFF",
  border: "DCE4EB",
  darkText: "263746"
};

const PPT_WIDTH = 13.333;
const PPT_HEIGHT = 7.5;

const FITNESS_CATEGORY_ORDER = [
  "Very Poor",
  "Poor",
  "Below Average",
  "Average",
  "Above Average",
  "Good",
  "Excellent"
];


/* =========================================================
   2. POWERPOINT INITIALISATION
========================================================= */

function getPptxConstructor() {
  const PptxGenJS =
    window.pptxgen ||
    window.PptxGenJS;

  if (!PptxGenJS) {
    throw new Error(
      "PptxGenJS could not be found. " +
      "Check that the PowerPoint library is loaded in index.html."
    );
  }

  return PptxGenJS;
}


/* =========================================================
   3. GENERAL HELPERS
========================================================= */

function cleanText(value) {
  return String(value ?? "")
    .replace(/\s+/g, " ")
    .trim();
}


function addSlideHeader(
  slide,
  title,
  subtitle = "",
  options = {}
) {
  slide.background = {
    color: PPT_COLORS.white
  };

  slide.addText(title, {
    x: 0.55,
    y: 0.3,
    w: 12.2,
    h: options.titleHeight ?? 0.55,
    fontFace: "Aptos Display",
    fontSize: options.titleFontSize ?? 24,
    bold: true,
    color: PPT_COLORS.navy,
    margin: 0,
    fit: "shrink"
  });

  slide.addShape("line", {
    x: 0.55,
    y: 0.93,
    w: 12.2,
    h: 0,
    line: {
      color: PPT_COLORS.blue,
      width: 1.5
    }
  });

  if (subtitle) {
    slide.addText(subtitle, {
      x: 0.58,
      y: 1.02,
      w: 12,
      h: options.subtitleHeight ?? 0.35,
      fontFace: "Aptos",
      fontSize: options.subtitleFontSize ?? 9,
      color: PPT_COLORS.grey,
      margin: 0,
      fit: "shrink",
      valign: "mid"
    });
  }
}


function addSlideFooter(slide, company, slideNumber) {
  slide.addText(
    `${company} | AHE Corporate Health & Fitness Report`,
    {
      x: 0.55,
      y: 7.17,
      w: 10.8,
      h: 0.16,
      fontFace: "Aptos",
      fontSize: 8,
      color: PPT_COLORS.grey,
      margin: 0
    }
  );

  slide.addText(String(slideNumber), {
    x: 12.2,
    y: 7.14,
    w: 0.5,
    h: 0.2,
    fontFace: "Aptos",
    fontSize: 9,
    color: PPT_COLORS.grey,
    align: "right",
    margin: 0
  });
}


function getReportElement(report, selector) {
  if (!report) return null;

  return report.querySelector(selector);
}


function getReportSvgs(container) {
  if (!container) return [];

  return [
    ...container.querySelectorAll("svg")
  ];
}


function getReportTables(container) {
  if (!container) return [];

  return [
    ...container.querySelectorAll("table")
  ];
}


/* =========================================================
   4. SVG TO PNG CONVERSION
========================================================= */

function inlineSvgStyles(sourceSvg) {
  const clone = sourceSvg.cloneNode(true);

  if (!clone.getAttribute("xmlns")) {
    clone.setAttribute(
      "xmlns",
      "http://www.w3.org/2000/svg"
    );
  }

  const nodes = [
    clone,
    ...clone.querySelectorAll("*")
  ];

  const properties = [
    "fill",
    "stroke",
    "stroke-width",
    "stroke-linecap",
    "stroke-linejoin",
    "font-family",
    "font-size",
    "font-weight",
    "text-anchor",
    "opacity",
    "display",
    "visibility"
  ];

  nodes.forEach(node => {
    if (!(node instanceof Element)) return;

    const computed = window.getComputedStyle(node);

    const styles = properties.map(property => {
      const value = computed.getPropertyValue(property);

      return value
        ? `${property}:${value}`
        : "";
    }).filter(Boolean);

    const existingStyle =
      node.getAttribute("style") || "";

    node.setAttribute(
      "style",
      `${existingStyle};${styles.join(";")}`
    );
  });

  return clone;
}


async function svgToPng(svg, scale = 2) {
  if (!svg) return null;

  const clone = inlineSvgStyles(svg);

  const viewBox = clone.getAttribute("viewBox");

  let width = 1000;
  let height = 600;

  if (viewBox) {
    const values = viewBox
      .split(/\s+/)
      .map(Number);

    if (values.length === 4) {
      width = values[2];
      height = values[3];
    }
  } else {
    width =
      Number(clone.getAttribute("width")) || width;

    height =
      Number(clone.getAttribute("height")) || height;

    clone.setAttribute(
      "viewBox",
      `0 0 ${width} ${height}`
    );
  }

  clone.setAttribute("width", String(width));
  clone.setAttribute("height", String(height));

  const source = new XMLSerializer()
    .serializeToString(clone);

  const svgBlob = new Blob(
    [source],
    {
      type: "image/svg+xml;charset=utf-8"
    }
  );

  const objectUrl = URL.createObjectURL(svgBlob);

  try {
    const image = new Image();

    await new Promise((resolve, reject) => {
      image.onload = resolve;

      image.onerror = () => {
        reject(
          new Error(
            "Unable to convert an SVG chart into an image."
          )
        );
      };

      image.src = objectUrl;
    });

    const canvas = document.createElement("canvas");

    canvas.width = Math.ceil(width * scale);
    canvas.height = Math.ceil(height * scale);

    const context = canvas.getContext("2d");

    if (!context) {
      throw new Error("Unable to create chart canvas.");
    }

    context.fillStyle = "#FFFFFF";

    context.fillRect(
      0,
      0,
      canvas.width,
      canvas.height
    );

    context.drawImage(
      image,
      0,
      0,
      canvas.width,
      canvas.height
    );

    return canvas.toDataURL("image/png");

  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}


async function addSvgToSlide(
  slide,
  svg,
  options = {}
) {
  if (!svg) return false;

  const imageData = await svgToPng(svg);

  if (!imageData) return false;

  slide.addImage({
    data: imageData,
    x: options.x ?? 0.7,
    y: options.y ?? 1.5,
    w: options.w ?? 11.9,
    h: options.h ?? 5.3
  });

  return true;
}


/* =========================================================
   5. HTML TABLE TO POWERPOINT TABLE
========================================================= */

function extractTableRows(htmlTable) {
  if (!htmlTable) return [];

  return [
    ...htmlTable.querySelectorAll("tr")
  ].map(row =>
    [
      ...row.querySelectorAll("th, td")
    ].map(cell =>
      cleanText(cell.innerText || cell.textContent)
    )
  );
}


function addHtmlTableToSlide(
  slide,
  htmlTable,
  options = {}
) {
  if (!htmlTable) {
    slide.addText(
      options.emptyText || "No valid data available.",
      {
        x: options.x ?? 0.8,
        y: options.y ?? 2,
        w: options.w ?? 11.7,
        h: 0.5,
        fontFace: "Aptos",
        fontSize: 13,
        color: PPT_COLORS.grey,
        align: "center",
        margin: 0.05
      }
    );

    return false;
  }

  const rows = extractTableRows(htmlTable)
    .filter(row => row.length);

  if (!rows.length) return false;

  const columnCount = Math.max(
    ...rows.map(row => row.length)
  );

  const data = rows.map((row, rowIndex) =>
    Array.from(
      { length: columnCount },
      (_, columnIndex) => {
        const isHeader = rowIndex === 0;
        const isFirstColumn = columnIndex === 0;

        return {
          text: row[columnIndex] || "",
          options: {
            bold: isHeader || isFirstColumn,

            color: isHeader
              ? PPT_COLORS.navy
              : PPT_COLORS.darkText,

            fill: {
              color: isHeader
                ? PPT_COLORS.lightBlue
                : rowIndex % 2 === 0
                  ? PPT_COLORS.lightGrey
                  : PPT_COLORS.white
            },

            fontFace: "Aptos",
            fontSize: options.fontSize ?? 9,
            margin: 0.06,
            valign: "mid",
            align: isFirstColumn ? "left" : "center",
            breakLine: false
          }
        };
      }
    )
  );

  slide.addTable(data, {
    x: options.x ?? 0.65,
    y: options.y ?? 1.5,
    w: options.w ?? 12,
    ...(options.h ? { h: options.h } : {}),
    ...(options.colW ? { colW: options.colW } : {}),
    rowH: options.rowH ?? 0.38,

    border: {
      type: "solid",
      color: PPT_COLORS.border,
      pt: 0.5
    },

    fontFace: "Aptos",
    fontSize: options.fontSize ?? 9,
    color: PPT_COLORS.navy,
    margin: 0.06,
    valign: "mid",
    autoFit: false
  });

  return true;
}


/* =========================================================
   6. FIND TABLES USING THEIR HEADING
========================================================= */

function findTableAfterHeading(
  container,
  headingText
) {
  if (!container) return null;

  const headings = [
    ...container.querySelectorAll(
      "h1, h2, h3, h4, h5, h6"
    )
  ];

  const target = headingText.toLowerCase();

  const heading = headings.find(item =>
    cleanText(item.textContent)
      .toLowerCase()
      .includes(target)
  );

  if (!heading) return null;

  let current = heading.nextElementSibling;

  while (current) {
    if (current.tagName === "TABLE") {
      return current;
    }

    const nestedTable =
      current.querySelector?.("table");

    if (nestedTable) {
      return nestedTable;
    }

    if (/^H[1-6]$/.test(current.tagName)) {
      break;
    }

    current = current.nextElementSibling;
  }

  return null;
}


/* =========================================================
   7. AGE DISTRIBUTION DATA
========================================================= */

function getAgeDistribution(records) {
  const ageGroups = [
    "Under 30",
    "30–39",
    "40–49",
    "50–59",
    "60+"
  ];

  const counts = Object.fromEntries(
    ageGroups.map(group => [group, 0])
  );

  records.forEach(record => {
    const ageGroup = cleanText(record.age);

    if (
      Object.prototype.hasOwnProperty.call(
        counts,
        ageGroup
      )
    ) {
      counts[ageGroup]++;
    }
  });

  return ageGroups.map(group => ({
    label: group,
    count: counts[group]
  }));
}


/* =========================================================
   8. AGE DISTRIBUTION BAR CHART
========================================================= */

function addAgeDistributionChart(slide, records) {
  const distribution = getAgeDistribution(records);

  const labels = distribution.map(item => item.label);
  const values = distribution.map(item => item.count);

  const total = values.reduce(
    (sum, value) => sum + value,
    0
  );

  if (!total) {
    slide.addText(
      "No valid age-group information available.",
      {
        x: 1,
        y: 2.7,
        w: 11,
        h: 0.5,
        fontFace: "Aptos",
        fontSize: 15,
        color: PPT_COLORS.grey,
        align: "center"
      }
    );

    return;
  }

  slide.addChart(
    "bar",
    [
      {
        name: "Participants",
        labels,
        values
      }
    ],
    {
      x: 0.9,
      y: 1.55,
      w: 11.5,
      h: 4.9,

      catAxisLabelFontFace: "Aptos",
      catAxisLabelFontSize: 13,

      valAxisLabelFontFace: "Aptos",
      valAxisLabelFontSize: 11,

      valAxisMinVal: 0,
      valAxisTitle: "Number of participants",
      catAxisTitle: "Age group",

      showLegend: false,
      showTitle: false,
      showValue: true,

      showCatAxisTitle: true,
      showValAxisTitle: true,

      showValAxis: true,
      showCatAxis: true,

      showGridLines: true,

      chartColors: [
        PPT_COLORS.blue
      ],

      dataLabelPosition: "outEnd",
      dataLabelColor: PPT_COLORS.navy,
      dataLabelFormatCode: "0",

      showBorder: false
    }
  );

  slide.addText(
    `Valid age-group records: ${total.toLocaleString("en-SG")}`,
    {
      x: 1,
      y: 6.55,
      w: 11,
      h: 0.25,
      fontFace: "Aptos",
      fontSize: 9,
      color: PPT_COLORS.grey,
      align: "center"
    }
  );
}


/* =========================================================
   9. SLIDE 1 — DEMOGRAPHIC OVERVIEW
========================================================= */

async function buildDemographicSlide(
  pptx,
  report,
  company,
  subtitle
) {
  const slide = pptx.addSlide();

  addSlideHeader(
    slide,
    "Demographic Overview",
    subtitle,
    {
      titleFontSize: 30,
      subtitleFontSize: 12
    }
  );

  const demo = getReportElement(
    report,
    "#demoBars"
  );

  const donutContainer = demo?.querySelector(
    ".two-donuts"
  );

  const donuts = getReportSvgs(donutContainer);

  if (donuts.length >= 2) {
    await addSvgToSlide(slide, donuts[0], {
      x: 0.65,
      y: 1.45,
      w: 5.9,
      h: 5.2
    });

    await addSvgToSlide(slide, donuts[1], {
      x: 6.8,
      y: 1.45,
      w: 5.9,
      h: 5.2
    });

  } else {
    slide.addText(
      "The sex and designation donut charts could not be found. Check the report demographic chart output.",
      {
        x: 1,
        y: 2.5,
        w: 11,
        h: 0.8,
        fontFace: "Aptos",
        fontSize: 13,
        color: PPT_COLORS.grey,
        align: "center"
      }
    );
  }

  addSlideFooter(slide, company, 1);
}


/* =========================================================
   10. SLIDE 2 — AGE DISTRIBUTION
========================================================= */

function buildAgeSlide(
  pptx,
  records,
  company
) {
  const slide = pptx.addSlide();

  addSlideHeader(
    slide,
    "Age Distribution",
    "Distribution of participants across age groups"
  );

  addAgeDistributionChart(
    slide,
    records
  );

  addSlideFooter(slide, company, 2);
}


/* =========================================================
   11. SLIDE 3 — BLOOD PRESSURE
========================================================= */

async function buildBloodPressureSlide(
  pptx,
  report,
  company
) {
  const slide = pptx.addSlide();

  addSlideHeader(
    slide,
    "Blood Pressure Profile",
    "Overall blood pressure distribution and distribution across age groups"
  );

  const bpContainer = getReportElement(
    report,
    "#bpCharts"
  );

  const bpSvg = getReportSvgs(bpContainer)[0];

  if (bpSvg) {
    await addSvgToSlide(slide, bpSvg, {
      x: 0.35,
      y: 1.5,
      w: 5.2,
      h: 4.9
    });

  } else {
    slide.addText(
      "Blood pressure chart unavailable.",
      {
        x: 0.6,
        y: 2.5,
        w: 4.8,
        h: 0.5,
        fontFace: "Aptos",
        fontSize: 12,
        color: PPT_COLORS.grey,
        align: "center"
      }
    );
  }

  const appendix = getReportElement(
    report,
    "#appendixTables"
  );

  const ageTable = findTableAfterHeading(
    appendix,
    "blood pressure distribution by age"
  );

  addHtmlTableToSlide(
    slide,
    ageTable,
    {
      x: 5.55,
      y: 1.65,
      w: 7.2,
      fontSize: 8,
      rowH: 0.4,
      emptyText:
        "Blood pressure distribution by age group is unavailable."
    }
  );

  addSlideFooter(slide, company, 3);
}


/* =========================================================
   12. SLIDE 4 — BODY COMPOSITION
========================================================= */

async function buildBodyCompositionSlide(
  pptx,
  report,
  company
) {
  const slide = pptx.addSlide();

  addSlideHeader(
    slide,
    "Body Composition Profile",
    "Skeletal muscle mass, body mass index and percentage body fat"
  );

  const bodyContainer = getReportElement(
    report,
    "#bodyCharts"
  );

  const svgs = getReportSvgs(bodyContainer);

  if (svgs.length) {
    await addSvgToSlide(slide, svgs[0], {
      x: 0.65,
      y: 1.45,
      w: 12,
      h: 5.35
    });

  } else {
    slide.addText(
      "Body composition charts are unavailable.",
      {
        x: 1,
        y: 2.5,
        w: 11,
        h: 0.5,
        fontFace: "Aptos",
        fontSize: 14,
        color: PPT_COLORS.grey,
        align: "center"
      }
    );
  }

  addSlideFooter(slide, company, 4);
}


/* =========================================================
   13. SLIDE 5 — LIFESTYLE BEHAVIOURS
========================================================= */

async function buildLifestyleSlide(
  pptx,
  report,
  company
) {
  const slide = pptx.addSlide();

  addSlideHeader(
    slide,
    "Lifestyle Behaviours",
    "Aerobic activity, strength training, healthier food choices and sedentary behaviour"
  );

  const lifestyle = getReportElement(
    report,
    "#lifestyleCharts"
  );

  const svgs = getReportSvgs(lifestyle);

  /*
   * Existing report renderer order:
   *
   * 0 = Aerobic activity
   * 1 = Healthier food choices
   * 2 = Strength training
   * 3 = Sedentary guideline
   * 4 = Sedentary category distribution
   *
   * PowerPoint order:
   *
   * 1. Aerobic activity
   * 2. Strength training
   * 3. Healthier food choices
   * 4. Sedentary behaviour
   */

  const figures = [
    {
      chartIndex: 0,
      title: "Figure 5a. Aerobic activity",
      x: 0.4,
      y: 1.35
    },
    {
      chartIndex: 2,
      title: "Figure 5b. Muscle-strengthening activity",
      x: 6.8,
      y: 1.35
    },
    {
      chartIndex: 1,
      title: "Figure 5c. Healthier food choices",
      x: 0.4,
      y: 4.0
    },
    {
      chartIndex: 4,
      title: "Figure 5d. Sedentary behaviour",
      x: 6.8,
      y: 4.0
    }
  ];

  let added = 0;

  for (const figure of figures) {
    const svg = svgs[figure.chartIndex];

    if (!svg) continue;

    await addSvgToSlide(
      slide,
      svg,
      {
        x: figure.x,
        y: figure.y,
        w: 6.1,
        h: 1.95
      }
    );

    slide.addText(
      figure.title,
      {
        x: figure.x + 0.1,
        y: figure.y + 1.98,
        w: 5.9,
        h: 0.35,
        fontFace: "Aptos",
        fontSize: 12,
        bold: true,
        color: PPT_COLORS.navy,
        align: "center",
        valign: "mid",
        margin: 0.03,
        fit: "shrink"
      }
    );

    added++;
  }

  if (!added) {
    slide.addText(
      "Lifestyle charts are unavailable.",
      {
        x: 1,
        y: 2.5,
        w: 11,
        h: 0.5,
        fontFace: "Aptos",
        fontSize: 14,
        color: PPT_COLORS.grey,
        align: "center"
      }
    );
  }

  addSlideFooter(slide, company, 5);
}


/* =========================================================
   14. SLIDE 6 — FITNESS PERFORMANCE CLASSIFICATION
========================================================= */

/**
 * Creates the fitness classification table directly
 * from model.fitnessSummary.
 *
 * This does NOT depend on an HTML table being present.
 *
 * Each cell contains:
 * count (percentage)
 *
 * Percentages use the valid classified participants
 * for that individual fitness component.
 */

function buildFitnessPerformanceSlide(
  pptx,
  model,
  company
) {
  const slide = pptx.addSlide();

  addSlideHeader(
    slide,
    "Fitness Performance of Staff",
    "Distribution of participants across the seven fitness performance categories based on existing age- and sex-specific ASTAR reference norms",
    {
      titleFontSize: 30,
      subtitleFontSize: 11,
      subtitleHeight: 0.42
    }
  );

  const summaries = model?.fitnessSummary || [];

  if (!summaries.length) {
    slide.addText(
      "Fitness classification data unavailable. Check that analyse(records) returns fitnessSummary.",
      {
        x: 0.8,
        y: 2.5,
        w: 11.7,
        h: 0.7,
        fontFace: "Aptos",
        fontSize: 14,
        color: PPT_COLORS.grey,
        align: "center",
        valign: "mid"
      }
    );

    addSlideFooter(slide, company, 6);
    return;
  }

  const tableRows = [
    [
      "Fitness Component",
      ...FITNESS_CATEGORY_ORDER
    ]
  ];

  summaries.forEach(item => {
    const categoryMap = Object.fromEntries(
      (item.categories || []).map(category => [
        String(category.label).trim(),
        category
      ])
    );

    const row = [
      `${item.label} (n=${item.n})`
    ];

    FITNESS_CATEGORY_ORDER.forEach(categoryName => {
      const category = categoryMap[categoryName];

      if (!category) {
        row.push("0 (0%)");
        return;
      }

      const count = Number(category.count) || 0;

      const percentage =
        category.percent == null
          ? 0
          : Number(category.percent);

      row.push(
        `${count} (${percentage.toFixed(0)}%)`
      );
    });

    tableRows.push(row);
  });

  const tableData = tableRows.map(
    (row, rowIndex) =>
      row.map((value, columnIndex) => {
        const isHeader = rowIndex === 0;
        const isFirstColumn = columnIndex === 0;

        return {
          text: String(value),

          options: {
            bold: isHeader || isFirstColumn,

            color: isHeader || isFirstColumn
              ? PPT_COLORS.navy
              : PPT_COLORS.darkText,

            fill: {
              color: isHeader
                ? PPT_COLORS.lightBlue
                : rowIndex % 2 === 0
                  ? PPT_COLORS.lightGrey
                  : PPT_COLORS.white
            },

            fontFace: "Aptos",
            fontSize: isHeader ? 10 : 9.5,

            align: isFirstColumn
              ? "left"
              : "center",

            valign: "mid",
            margin: 0.08,
            breakLine: false
          }
        };
      })
  );

  slide.addTable(tableData, {
    x: 0.35,
    y: 1.75,
    w: 12.65,

    colW: [
      2.2,
      1.45,
      1.15,
      1.55,
      1.2,
      1.55,
      1.1,
      1.45
    ],

    rowH: 0.62,

    border: {
      type: "solid",
      color: PPT_COLORS.border,
      pt: 0.6
    },

    fontFace: "Aptos",
    fontSize: 9.5,
    color: PPT_COLORS.darkText,
    margin: 0.08,
    valign: "mid",
    autoFit: false
  });

  slide.addText(
    "Each cell shows the number of participants followed by the percentage in brackets. Percentages use valid classified results for the respective fitness assessment. Missing or unclassifiable results are excluded from the denominator.",
    {
      x: 0.55,
      y: 5.95,
      w: 12.1,
      h: 0.65,
      fontFace: "Aptos",
      fontSize: 9,
      italic: true,
      color: PPT_COLORS.grey,
      margin: 0.02,
      valign: "mid",
      fit: "shrink"
    }
  );

  addSlideFooter(slide, company, 6);
}


/* =========================================================
   15. SLIDE 7 — FITNESS MEAN AND MEDIAN
========================================================= */

function buildFitnessStatisticsSlide(
  pptx,
  report,
  company
) {
  const slide = pptx.addSlide();

  addSlideHeader(
    slide,
    "Fitness Performance — Mean and Median",
    "Descriptive statistics for the fitness assessments"
  );

  const appendix = getReportElement(
    report,
    "#appendixTables"
  );

  const statisticsTable = findTableAfterHeading(
    appendix,
    "fitness indicator descriptive statistics"
  );

  addHtmlTableToSlide(
    slide,
    statisticsTable,
    {
      x: 0.65,
      y: 1.65,
      w: 12,
      fontSize: 10,
      rowH: 0.55,
      emptyText:
        "Fitness descriptive statistics unavailable."
    }
  );

  addSlideFooter(slide, company, 7);
}


/* =========================================================
   16. SLIDE 8 — PERCEPTION AND WELLBEING
========================================================= */

function buildWellbeingSlide(
  pptx,
  report,
  company
) {
  const slide = pptx.addSlide();

  addSlideHeader(
    slide,
    "Perception of Personal and Workplace Wellbeing",
    "Staff-reported perceptions and comparison with PSD benchmarks"
  );

  const perception = getReportElement(
    report,
    "#perceptionTable"
  );

  const tables = getReportTables(perception);

  if (tables.length) {
    addHtmlTableToSlide(
      slide,
      tables[0],
      {
        x: 0.75,
        y: 1.65,
        w: 11.85,
        fontSize: 10,
        rowH: 0.48,
        emptyText:
          "No perception and wellbeing results available."
      }
    );

  } else {
    slide.addText(
      "Perception and wellbeing results are unavailable.",
      {
        x: 1,
        y: 2.5,
        w: 11,
        h: 0.5,
        fontFace: "Aptos",
        fontSize: 14,
        color: PPT_COLORS.grey,
        align: "center"
      }
    );
  }

  addSlideFooter(slide, company, 8);
}


/* =========================================================
   17. MAIN POWERPOINT EXPORT FUNCTION
========================================================= */

/**
 * Creates the complete eight-slide PowerPoint presentation.
 *
 * @param {Array} records
 *   Selected and cleaned participant records.
 *
 * @param {Object} meta
 *   Report metadata.
 *
 * @param {HTMLElement} report
 *   Rendered report element containing charts and tables.
 *
 * @param {string} filename
 *   Download filename.
 */

export async function exportToPptx(
  records,
  meta = {},
  report = document.querySelector("#report"),
  filename = "AHE_Corporate_Health_Fitness_Report.pptx"
) {
  if (!Array.isArray(records) || !records.length) {
    throw new Error(
      "There are no participant records available for export."
    );
  }

  if (!report) {
    throw new Error(
      "The report element could not be found. Generate the report first."
    );
  }

  const PptxGenJS = getPptxConstructor();

  const pptx = new PptxGenJS();

  pptx.layout = "LAYOUT_WIDE";

  pptx.author = meta.author || "AHE";

  pptx.subject =
    "Corporate Health and Fitness Report";

  pptx.title =
    meta.company ||
    "AHE Corporate Health & Fitness Report";

  pptx.company = "AHE";

  pptx.lang = "en-SG";

  pptx.theme = {
    headFontFace: "Aptos Display",
    bodyFontFace: "Aptos",
    lang: "en-SG"
  };

  const company =
    meta.company || "Agency";

  const subtitle = [
    meta.programme || "AHE assessment",
    meta.date || "Date not stated",
    `${records.length.toLocaleString("en-SG")} participants`
  ].join(" | ");

  /*
   * Generate the analysis model from the same selected
   * and cleaned records used by the report.
   *
   * This supplies the fitnessSummary for slide 6.
   * Existing ASTAR classification logic is not duplicated.
   */

  const model = analyse(records);

  /*
   * Build all eight slides.
   */

  await buildDemographicSlide(
    pptx,
    report,
    company,
    subtitle
  );

  buildAgeSlide(
    pptx,
    records,
    company
  );

  await buildBloodPressureSlide(
    pptx,
    report,
    company
  );

  await buildBodyCompositionSlide(
    pptx,
    report,
    company
  );

  await buildLifestyleSlide(
    pptx,
    report,
    company
  );

  buildFitnessPerformanceSlide(
    pptx,
    model,
    company
  );

  buildFitnessStatisticsSlide(
    pptx,
    report,
    company
  );

  buildWellbeingSlide(
    pptx,
    report,
    company
  );

  /*
   * Download PowerPoint.
   */

  await pptx.writeFile({
    fileName: filename
  });

  return true;
}
