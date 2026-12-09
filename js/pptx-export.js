
/**
 * AHE CORPORATE HEALTH & FITNESS REPORT
 * PowerPoint Export
 *
 * Design reference:
 * TKPS AHE 7 Report.pptx
 *
 * Eight-slide presentation:
 * 1. Demographic Overview
 * 2. Age Distribution
 * 3. Blood Pressure
 * 4. Body Composition
 * 5. Lifestyle Behaviours
 * 6. Fitness Performance
 * 7. Fitness Mean and Median
 * 8. Personal and Workplace Wellbeing
 */

import { analyse } from "./assessment-analysis.js";


/* =========================================================
   1. DESIGN SETTINGS
========================================================= */

const THEME = {
  red: "C23541",
  caption: "780000",
  body: "000000",
  grey: "515156",
  lightGrey: "F2F2F2",
  border: "D9D9D9",
  white: "FFFFFF",
  green: "70AD47",
  yellow: "FFC000",
  orange: "ED7D31",
  blue: "4472C4",
  darkBlue: "17365D"
};

const FONT = {
  heading: "Arial",
  body: "Arial",
  caption: "Arial"
};

const PAGE = {
  width: 13.333,
  height: 7.5
};

const LAYOUT = {
  left: 0.55,
  right: 0.55,
  titleY: 0.18,
  titleH: 0.65,
  contentTop: 1.15,
  footerY: 7.18
};

const FITNESS_CATEGORIES = [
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
  const Constructor =
    window.pptxgen ||
    window.PptxGenJS;

  if (!Constructor) {
    throw new Error(
      "PptxGenJS is unavailable. Check the script in index.html."
    );
  }

  return Constructor;
}


function createPresentation(meta = {}) {
  const PptxGenJS = getPptxConstructor();
  const pptx = new PptxGenJS();

  pptx.layout = "LAYOUT_WIDE";

  pptx.author =
    meta.author || "Active Health Experience";

  pptx.company = "Active Health Experience";

  pptx.subject =
    "Corporate Health and Fitness Report";

  pptx.title =
    meta.company ||
    "AHE Corporate Health and Fitness Report";

  pptx.lang = "en-SG";

  pptx.theme = {
    headFontFace: FONT.heading,
    bodyFontFace: FONT.body,
    lang: "en-SG"
  };

  return pptx;
}


/* =========================================================
   3. GENERAL HELPERS
========================================================= */

function cleanText(value) {
  return String(value ?? "")
    .replace(/\s+/g, " ")
    .trim();
}


function getElement(report, selector) {
  return report?.querySelector(selector) || null;
}


function getSvgs(element) {
  if (!element) return [];

  return [
    ...element.querySelectorAll("svg")
  ];
}


function getTables(element) {
  if (!element) return [];

  return [
    ...element.querySelectorAll("table")
  ];
}


function addWhiteBackground(slide) {
  slide.background = {
    color: THEME.white
  };
}


/* =========================================================
   4. SLIDE HEADING
========================================================= */

function addHeading(slide, title, options = {}) {
  addWhiteBackground(slide);

  slide.addText(title, {
    x: 0.55,
    y: options.y ?? LAYOUT.titleY,
    w: 12.23,
    h: options.height ?? LAYOUT.titleH,

    fontFace: FONT.heading,
    fontSize: options.fontSize ?? 30,
    bold: true,

    color: THEME.red,
    align: "center",
    valign: "mid",

    margin: 0,
    fit: "shrink",
    breakLine: false
  });
}


/* =========================================================
   5. FIGURE CAPTIONS
========================================================= */

function addFigureCaption(slide, caption, options = {}) {
  slide.addText(caption, {
    x: options.x ?? 1.0,
    y: options.y ?? 6.35,
    w: options.w ?? 11.3,
    h: options.h ?? 0.35,

    fontFace: FONT.caption,
    fontSize: options.fontSize ?? 13,
    color: THEME.caption,

    align: "center",
    valign: "mid",

    margin: 0.02,
    fit: "shrink"
  });
}


/* =========================================================
   6. NARRATIVE TEXT
========================================================= */

function addNarrative(slide, text, options = {}) {
  if (!text) return;

  slide.addText(cleanText(text), {
    x: options.x ?? 1.0,
    y: options.y ?? 5.85,
    w: options.w ?? 11.3,
    h: options.h ?? 0.75,

    fontFace: FONT.body,
    fontSize: options.fontSize ?? 12,
    color: THEME.body,

    margin: 0.04,
    valign: "top",
    breakLine: false,
    fit: "shrink"
  });
}


/* =========================================================
   7. SVG STYLING AND CONVERSION
========================================================= */

function prepareSvg(sourceSvg) {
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

  const styleProperties = [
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

    const styles = styleProperties
      .map(property => {
        const value =
          computed.getPropertyValue(property);

        return value
          ? `${property}:${value}`
          : "";
      })
      .filter(Boolean);

    node.setAttribute(
      "style",
      `${node.getAttribute("style") || ""};${styles.join(";")}`
    );
  });

  if (!clone.getAttribute("viewBox")) {
    const width =
      Number(clone.getAttribute("width")) || 1000;

    const height =
      Number(clone.getAttribute("height")) || 600;

    clone.setAttribute(
      "viewBox",
      `0 0 ${width} ${height}`
    );
  }

  // Prevent SVG content from being stretched.
  clone.setAttribute("preserveAspectRatio", "xMidYMid meet");

  return clone;
}


async function svgToPng(svg, scale = 2) {
  if (!svg) return null;

  const clone = prepareSvg(svg);

  const viewBox = clone.getAttribute("viewBox")
    .trim()
    .split(/[\s,]+/)
    .map(Number);

  const width = viewBox[2] || 1000;
  const height = viewBox[3] || 600;

  clone.setAttribute("width", String(width));
  clone.setAttribute("height", String(height));

  const svgText = new XMLSerializer()
    .serializeToString(clone);

  const blob = new Blob(
    [svgText],
    {
      type: "image/svg+xml;charset=utf-8"
    }
  );

  const url = URL.createObjectURL(blob);

  try {
    const image = new Image();

    await new Promise((resolve, reject) => {
      image.onload = resolve;
      image.onerror = reject;
      image.src = url;
    });

    const canvas = document.createElement("canvas");

    canvas.width = Math.ceil(width * scale);
    canvas.height = Math.ceil(height * scale);

    const context = canvas.getContext("2d");

    if (!context) {
      throw new Error("Could not create chart canvas.");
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
    URL.revokeObjectURL(url);
  }
}


/**
 * Add an SVG chart without distorting its proportions.
 *
 * The original chart aspect ratio is retained.
 * The chart is centred within its allocated area.
 */
async function addSvg(slide, svg, options = {}) {
  if (!svg) return false;

  const image = await svgToPng(svg);

  if (!image) return false;

  const viewBox = svg.getAttribute("viewBox");

  let originalWidth = 1000;
  let originalHeight = 600;

  if (viewBox) {
    const values = viewBox
      .trim()
      .split(/[\s,]+/)
      .map(Number);

    if (
      values.length === 4 &&
      values[2] > 0 &&
      values[3] > 0
    ) {
      originalWidth = values[2];
      originalHeight = values[3];
    }
  } else {
    originalWidth =
      Number(svg.getAttribute("width")) || 1000;

    originalHeight =
      Number(svg.getAttribute("height")) || 600;
  }

  const boxX = options.x ?? 0.6;
  const boxY = options.y ?? 1.0;
  const boxW = options.w ?? 12.0;
  const boxH = options.h ?? 4.8;

  const aspectRatio =
    originalWidth / originalHeight;

  const boxRatio = boxW / boxH;

  let imageW;
  let imageH;

  // Fit the image inside the allocated area.
  if (aspectRatio >= boxRatio) {
    imageW = boxW;
    imageH = boxW / aspectRatio;
  } else {
    imageH = boxH;
    imageW = boxH * aspectRatio;
  }

  // Centre the image.
  const imageX =
    boxX + (boxW - imageW) / 2;

  const imageY =
    boxY + (boxH - imageH) / 2;

  slide.addImage({
    data: image,
    x: imageX,
    y: imageY,
    w: imageW,
    h: imageH
  });

  return true;
}


/* =========================================================
   8. HTML TABLE CONVERSION
========================================================= */

function readHtmlTable(htmlTable) {
  if (!htmlTable) return [];

  return [
    ...htmlTable.querySelectorAll("tr")
  ].map(row =>
    [
      ...row.querySelectorAll("th, td")
    ].map(cell =>
      cleanText(cell.innerText || cell.textContent)
    )
  ).filter(row => row.length);
}


function addPowerPointTable(slide, rows, options = {}) {
  if (!rows?.length) {
    slide.addText(
      options.emptyText || "Data unavailable.",
      {
        x: options.x ?? 0.8,
        y: options.y ?? 2.5,
        w: options.w ?? 11.7,
        h: 0.5,
        fontFace: FONT.body,
        fontSize: 14,
        color: THEME.grey,
        align: "center",
        margin: 0.05
      }
    );

    return false;
  }

  const maxColumns = Math.max(
    ...rows.map(row => row.length)
  );

  const cells = rows.map((row, rowIndex) =>
    Array.from(
      { length: maxColumns },
      (_, columnIndex) => {
        const isHeader = rowIndex === 0;
        const isFirstColumn = columnIndex === 0;

        return {
          text: row[columnIndex] || "",

          options: {
            bold: isHeader || isFirstColumn,

            color: isHeader
              ? THEME.white
              : THEME.body,

            fill: {
              color: isHeader
                ? THEME.red
                : rowIndex % 2 === 0
                  ? "F4F4F4"
                  : THEME.white
            },

            fontFace: FONT.body,
            fontSize: options.fontSize ?? 10,

            align: isFirstColumn
              ? "left"
              : "center",

            valign: "mid",
            margin: 0.06
          }
        };
      }
    )
  );

  const tableOptions = {
    x: options.x ?? 0.65,
    y: options.y ?? 1.3,
    w: options.w ?? 12,
    rowH: options.rowH ?? 0.42,

    border: {
      type: "solid",
      color: THEME.border,
      pt: 0.6
    },

    fontFace: FONT.body,
    fontSize: options.fontSize ?? 10,

    margin: 0.06,
    valign: "mid",
    autoFit: false
  };

  if (options.h) {
    tableOptions.h = options.h;
  }

  if (options.colW) {
    tableOptions.colW = options.colW;
  }

  slide.addTable(cells, tableOptions);

  return true;
}


function addHtmlTable(slide, table, options = {}) {
  return addPowerPointTable(
    slide,
    readHtmlTable(table),
    options
  );
}


/* =========================================================
   9. FIND A TABLE BY ITS HEADING
========================================================= */

function findTableAfterHeading(container, searchText) {
  if (!container) return null;

  const target = searchText.toLowerCase();

  const headings = [
    ...container.querySelectorAll(
      "h1, h2, h3, h4, h5, h6"
    )
  ];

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

    const nested = current.querySelector?.("table");

    if (nested) return nested;

    if (/^H[1-6]$/.test(current.tagName)) {
      break;
    }

    current = current.nextElementSibling;
  }

  return null;
}


/* =========================================================
   10. SLIDE 1 — DEMOGRAPHIC OVERVIEW
========================================================= */

async function buildDemographicSlide(
  pptx,
  report,
  company,
  subtitle
) {
  const slide = pptx.addSlide();

  addHeading(slide, "Demographic Overview");

  const container = getElement(
    report,
    "#demoBars"
  );

  const donutContainer =
    container?.querySelector(".two-donuts") || container;

  const donuts = getSvgs(donutContainer);

  if (donuts.length >= 2) {
    await addSvg(slide, donuts[0], {
      x: 0.55,
      y: 1.15,
      w: 6.0,
      h: 3.65
    });

    await addSvg(slide, donuts[1], {
      x: 6.78,
      y: 1.15,
      w: 6.0,
      h: 3.65
    });

  } else {
    slide.addText(
      "Demographic charts are unavailable.",
      {
        x: 1,
        y: 2.5,
        w: 11,
        h: 0.5,
        fontFace: FONT.body,
        fontSize: 14,
        color: THEME.grey,
        align: "center"
      }
    );
  }

  addFigureCaption(
    slide,
    "Figure 1. Distribution of staff across sex and designation",
    {
      y: 4.95,
      h: 0.35
    }
  );

  addNarrative(
    slide,
    subtitle,
    {
      x: 1.0,
      y: 5.55,
      w: 11.3,
      h: 0.7,
      fontSize: 13
    }
  );

  addFooter(slide, company, 1);
}


/* =========================================================
   11. SLIDE 2 — AGE DISTRIBUTION
========================================================= */

async function buildAgeSlide(
  pptx,
  report,
  company
) {
  const slide = pptx.addSlide();

  addHeading(slide, "Age Distribution");

  const container = getElement(
    report,
    "#demoBars"
  );

  const svgs = getSvgs(container);

  /*
   * Expected renderer order:
   * 0 = First demographic donut
   * 1 = Second demographic donut
   * 2 = Age-and-sex chart
   */

  const ageChart = svgs[2] || null;

  if (ageChart) {
    await addSvg(slide, ageChart, {
      x: 0.85,
      y: 1.15,
      w: 11.65,
      h: 4.55
    });

  } else {
    slide.addText(
      "Age distribution chart unavailable. Check the demographic chart output.",
      {
        x: 1,
        y: 2.5,
        w: 11,
        h: 0.7,
        fontFace: FONT.body,
        fontSize: 14,
        color: THEME.grey,
        align: "center"
      }
    );
  }

  addFigureCaption(
    slide,
    "Figure 2. Distribution of staff across age groups",
    {
      y: 5.85,
      h: 0.4,
      fontSize: 14
    }
  );

  addFooter(slide, company, 2);
}


/* =========================================================
   12. SLIDE 3 — BLOOD PRESSURE
========================================================= */

async function buildBloodPressureSlide(
  pptx,
  report,
  company
) {
  const slide = pptx.addSlide();

  addHeading(slide, "Blood Pressure");

  const container = getElement(
    report,
    "#bpCharts"
  );

  const svgs = getSvgs(container);

  if (svgs.length) {
    await addSvg(slide, svgs[0], {
      x: 0.45,
      y: 1.35,
      w: 6.0,
      h: 4.35
    });
  }

  const appendix = getElement(
    report,
    "#appendixTables"
  );

  const ageTable = findTableAfterHeading(
    appendix,
    "blood pressure distribution by age"
  );

  if (ageTable) {
    addHtmlTable(
      slide,
      ageTable,
      {
        x: 6.65,
        y: 1.55,
        w: 6.1,
        fontSize: 9,
        rowH: 0.4
      }
    );

  } else if (!svgs.length) {
    slide.addText(
      "Blood pressure information unavailable.",
      {
        x: 1,
        y: 2.5,
        w: 11,
        h: 0.5,
        fontFace: FONT.body,
        fontSize: 14,
        color: THEME.grey,
        align: "center"
      }
    );
  }

  addFigureCaption(
    slide,
    "Figure 3. Distribution of staff blood pressure and age-group breakdown",
    {
      y: 6.25,
      fontSize: 11
    }
  );

  addFooter(slide, company, 3);
}


/* =========================================================
   13. SLIDE 4 — BODY COMPOSITION
========================================================= */

async function buildBodyCompositionSlide(
  pptx,
  report,
  company
) {
  const slide = pptx.addSlide();

  addHeading(slide, "Body Composition Profile");

  const container = getElement(
    report,
    "#bodyCharts"
  );

  const svgs = getSvgs(container);

  if (svgs.length) {
    await addSvg(slide, svgs[0], {
      x: 0.55,
      y: 1.25,
      w: 12.2,
      h: 4.65
    });

  } else {
    slide.addText(
      "Body composition charts unavailable.",
      {
        x: 1,
        y: 2.5,
        w: 11,
        h: 0.5,
        fontFace: FONT.body,
        fontSize: 14,
        color: THEME.grey,
        align: "center"
      }
    );
  }

  addFigureCaption(
    slide,
    "Figure 4. Distribution of staff by skeletal muscle mass, BMI and percentage body fat",
    {
      y: 6.05,
      fontSize: 11
    }
  );

  addFooter(slide, company, 4);
}


/* =========================================================
   14. SLIDE 5 — LIFESTYLE BEHAVIOURS
========================================================= */

async function buildLifestyleSlide(
  pptx,
  report,
  company
) {
  const slide = pptx.addSlide();

  addHeading(slide, "Lifestyle Behaviours");

  const container = getElement(
    report,
    "#lifestyleCharts"
  );

  const svgs = getSvgs(container);

  /*
   * Expected renderer SVG order:
   *
   * 0 = Aerobic activity
   * 1 = Healthier food choices
   * 2 = Muscle-strengthening activity
   * 3 = Sedentary guideline
   * 4 = Sedentary category distribution
   */

  const figures = [
    {
      index: 0,
      title: "Figure 5a. Meeting aerobic activity guidelines",
      x: 0.35,
      y: 1.05
    },
    {
      index: 2,
      title: "Figure 5b. Meeting muscle-strengthening guidelines",
      x: 6.85,
      y: 1.05
    },
    {
      index: 1,
      title: "Figure 5c. Choosing healthier meals and beverages",
      x: 0.35,
      y: 3.85
    },
    {
      index: 3,
      title: "Figure 5d. Meeting sedentary behaviour guidelines",
      x: 6.85,
      y: 3.85
    }
  ];

  let added = 0;

  for (const figure of figures) {
    const svg = svgs[figure.index];

    if (!svg) continue;

    await addSvg(
      slide,
      svg,
      {
        x: figure.x,
        y: figure.y,
        w: 6.1,
        h: 1.55
      }
    );

    addFigureCaption(
      slide,
      figure.title,
      {
        x: figure.x + 0.05,
        y: figure.y + 1.58,
        w: 6.0,
        h: 0.4,
        fontSize: 10
      }
    );

    added++;
  }

  if (!added) {
    slide.addText(
      "Lifestyle charts unavailable.",
      {
        x: 1,
        y: 2.5,
        w: 11,
        h: 0.5,
        fontFace: FONT.body,
        fontSize: 14,
        color: THEME.grey,
        align: "center"
      }
    );
  }

  addFooter(slide, company, 5);
}


/* =========================================================
   15. SLIDE 6 — FITNESS PERFORMANCE
========================================================= */

function buildFitnessPerformanceSlide(
  pptx,
  model,
  company
) {
  const slide = pptx.addSlide();

  addHeading(
    slide,
    "Fitness Performance",
    {
      fontSize: 32
    }
  );

  const summaries = model?.fitnessSummary || [];

  if (!summaries.length) {
    slide.addText(
      "Fitness classification data unavailable. Check the fitnessSummary returned by analyse(records).",
      {
        x: 0.8,
        y: 2.5,
        w: 11.7,
        h: 0.7,
        fontFace: FONT.body,
        fontSize: 14,
        color: THEME.grey,
        align: "center"
      }
    );

    addFooter(slide, company, 6);
    return;
  }

  const rows = [
    [
      "Fitness Component",
      ...FITNESS_CATEGORIES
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

    FITNESS_CATEGORIES.forEach(label => {
      const category = categoryMap[label];

      if (!category) {
        row.push("0 (0%)");
        return;
      }

      const count =
        Number(category.count) || 0;

      const percentage =
        category.percent == null
          ? 0
          : Number(category.percent);

      row.push(
        `${count} (${percentage.toFixed(0)}%)`
      );
    });

    rows.push(row);
  });

  const cells = rows.map((row, rowIndex) =>
    row.map((value, columnIndex) => {
      const isHeader = rowIndex === 0;
      const isFirst = columnIndex === 0;

      return {
        text: String(value),

        options: {
          bold: isHeader || isFirst,

          color: isHeader
            ? THEME.white
            : THEME.body,

          fill: {
            color: isHeader
              ? THEME.red
              : rowIndex % 2 === 0
                ? "F2F2F2"
                : THEME.white
          },

          fontFace: FONT.body,
          fontSize: isHeader ? 9 : 9,

          align: isFirst ? "left" : "center",
          valign: "mid",
          margin: 0.05
        }
      };
    })
  );

  slide.addTable(cells, {
    x: 0.3,
    y: 1.5,
    w: 12.75,

    colW: [
      2.15,
      1.45,
      1.12,
      1.55,
      1.12,
      1.55,
      1.12,
      1.45
    ],

    rowH: 0.58,

    border: {
      type: "solid",
      color: THEME.border,
      pt: 0.6
    },

    fontFace: FONT.body,
    fontSize: 9,
    margin: 0.05,
    valign: "mid",
    autoFit: false
  });

  addNarrative(
    slide,
    "Each cell shows the number of participants followed by the percentage in brackets. Percentages are calculated using the number of participants with a valid classification for each respective fitness assessment.",
    {
      x: 0.7,
      y: 5.75,
      w: 11.9,
      h: 0.85,
      fontSize: 11
    }
  );

  addFooter(slide, company, 6);
}


/* =========================================================
   16. SLIDE 7 — FITNESS MEAN AND MEDIAN
========================================================= */

function buildFitnessStatisticsSlide(
  pptx,
  report,
  company
) {
  const slide = pptx.addSlide();

  addHeading(
    slide,
    "Fitness Profiles of Staff"
  );

  const container = getElement(
    report,
    "#fitnessTables"
  );

  const table = container?.querySelector("table");

  if (table) {
    addHtmlTable(
      slide,
      table,
      {
        x: 0.8,
        y: 1.45,
        w: 11.75,
        fontSize: 11,
        rowH: 0.48
      }
    );

  } else {
    slide.addText(
      "Fitness descriptive statistics unavailable.",
      {
        x: 1,
        y: 2.5,
        w: 11,
        h: 0.5,
        fontFace: FONT.body,
        fontSize: 14,
        color: THEME.grey,
        align: "center"
      }
    );
  }

  addFigureCaption(
    slide,
    "Table 1. Descriptive statistics for staff fitness assessments",
    {
      y: 6.35
    }
  );

  addFooter(slide, company, 7);
}


/* =========================================================
   17. SLIDE 8 — PERSONAL AND WORKPLACE WELLBEING
========================================================= */

function buildWellbeingSlide(
  pptx,
  report,
  company
) {
  const slide = pptx.addSlide();

  addHeading(
    slide,
    "Perception of Personal and Workplace Wellbeing",
    {
      fontSize: 27,
      height: 0.8
    }
  );

  const container = getElement(
    report,
    "#perceptionTable"
  );

  const tables = getTables(container);

  if (tables.length) {
    addHtmlTable(
      slide,
      tables[0],
      {
        x: 0.75,
        y: 1.55,
        w: 11.85,
        fontSize: 10,
        rowH: 0.48
      }
    );

  } else {
    slide.addText(
      "Perception and wellbeing results unavailable.",
      {
        x: 1,
        y: 2.5,
        w: 11,
        h: 0.5,
        fontFace: FONT.body,
        fontSize: 14,
        color: THEME.grey,
        align: "center"
      }
    );
  }

  addFigureCaption(
    slide,
    "Table 2. Staff perception of personal and workplace health and wellbeing",
    {
      y: 6.35,
      fontSize: 11
    }
  );

  addFooter(slide, company, 8);
}


/* =========================================================
   18. FOOTER
========================================================= */

function addFooter(slide, company, page) {
  slide.addText(
    `${company} | Active Health Experience`,
    {
      x: 0.55,
      y: 7.15,
      w: 10.5,
      h: 0.18,

      fontFace: FONT.body,
      fontSize: 8,
      color: THEME.grey,

      margin: 0
    }
  );

  slide.addText(
    String(page),
    {
      x: 12.2,
      y: 7.15,
      w: 0.5,
      h: 0.18,

      fontFace: FONT.body,
      fontSize: 8,
      color: THEME.grey,

      align: "right",
      margin: 0
    }
  );
}


/* =========================================================
   19. MAIN EXPORT FUNCTION
========================================================= */

export async function exportToPptx(
  records,
  meta = {},
  report = document.querySelector("#report"),
  filename = "AHE_Corporate_Health_Fitness_Report.pptx"
) {
  if (!Array.isArray(records) || records.length === 0) {
    throw new Error(
      "No participant records are available for PowerPoint export."
    );
  }

  if (!report) {
    throw new Error(
      "The report element was not found. Generate the report first."
    );
  }

  const pptx = createPresentation(meta);

  const company =
    meta.company || "Agency";

  const participantCount =
    records.length.toLocaleString("en-SG");

  const subtitle = [
    meta.programme || "AHE Assessment",
    meta.date || "",
    `${participantCount} participants`
  ].filter(Boolean).join(" | ");

  /*
   * Use the same selected records as the report.
   * Preserve existing assessment and fitness
   * classification rules.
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

  await buildAgeSlide(
    pptx,
    report,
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
   * Generate the PowerPoint file.
   */

  await pptx.writeFile({
    fileName: filename
  });

  return true;
}
