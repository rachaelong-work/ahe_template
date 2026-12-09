
/**
 * AHE Corporate Health & Fitness Report
 * PowerPoint export — 8-slide management presentation.
 *
 * Charts are exported as SVG images to preserve their appearance.
 * Tables are recreated as native PowerPoint tables.
 *
 * Requires PptxGenJS to be loaded in index.html.
 */

const COLORS = {
  navy: "073B68",
  blue: "286C9F",
  lightBlue: "EAF2F8",
  grey: "66798A",
  lightGrey: "F1F4F7",
  white: "FFFFFF",
  border: "DCE4EB",
  female: "D66B9B",
  male: "286C9F",
  green: "39A96B",
  yellow: "E6B83F",
  orange: "E87525",
  red: "D83B36"
};

const SW = 13.333;
const SH = 7.5;

function getPptxLibrary() {
  const Pptx = window.PptxGenJS;

  if (!Pptx) {
    throw new Error(
      "PowerPoint export library did not load. Check the PptxGenJS script in index.html."
    );
  }

  return Pptx;
}

function safeText(value) {
  return String(value ?? "")
    .replace(/\s+/g, " ")
    .trim();
}

function addSlideHeader(slide, title, subtitle = "") {
  slide.background = { color: COLORS.white };

  slide.addText(title, {
    x: 0.55,
    y: 0.28,
    w: 12.2,
    h: 0.48,
    fontFace: "Aptos Display",
    fontSize: 25,
    bold: true,
    color: COLORS.navy,
    margin: 0
  });

  slide.addShape("line", {
    x: 0.55,
    y: 0.92,
    w: 12.2,
    h: 0,
    line: {
      color: COLORS.blue,
      width: 1.5
    }
  });

  if (subtitle) {
    slide.addText(subtitle, {
      x: 0.58,
      y: 1.02,
      w: 12,
      h: 0.3,
      fontFace: "Aptos",
      fontSize: 10,
      color: COLORS.grey,
      margin: 0
    });
  }
}

function addFooter(slide, company, page) {
  slide.addText(
    `${company} | AHE Corporate Health & Fitness Report`,
    {
      x: 0.55,
      y: 7.17,
      w: 10.8,
      h: 0.16,
      fontFace: "Aptos",
      fontSize: 8,
      color: COLORS.grey,
      margin: 0
    }
  );

  slide.addText(String(page), {
    x: 12.2,
    y: 7.14,
    w: 0.5,
    h: 0.2,
    fontFace: "Aptos",
    fontSize: 9,
    color: COLORS.grey,
    align: "right",
    margin: 0
  });
}

function svgToData(svg) {
  if (!svg) return null;

  const clone = svg.cloneNode(true);

  if (!clone.getAttribute("xmlns")) {
    clone.setAttribute(
      "xmlns",
      "http://www.w3.org/2000/svg"
    );
  }

  if (!clone.getAttribute("width")) {
    clone.setAttribute("width", "1000");
  }

  if (!clone.getAttribute("height")) {
    clone.setAttribute("height", "600");
  }

  const source = new XMLSerializer()
    .serializeToString(clone);

  return (
    "data:image/svg+xml;base64," +
    btoa(unescape(encodeURIComponent(source)))
  );
}

function addSvg(slide, svg, options = {}) {
  if (!svg) return false;

  const data = svgToData(svg);

  const x = options.x ?? 0.7;
  const y = options.y ?? 1.5;
  const w = options.w ?? 5.8;
  const h = options.h ?? 4.9;

  slide.addImage({
    data,
    x,
    y,
    w,
    h,
    sizing: "contain"
  });

  return true;
}

function getSvgs(container) {
  return container
    ? [...container.querySelectorAll("svg")]
    : [];
}

function getTables(container) {
  return container
    ? [...container.querySelectorAll("table")]
    : [];
}

function findHeadingSection(container, headingText) {
  if (!container) return null;

  const headings = [
    ...container.querySelectorAll("h1,h2,h3,h4,h5")
  ];

  const heading = headings.find(item =>
    safeText(item.textContent)
      .toLowerCase()
      .includes(headingText.toLowerCase())
  );

  if (!heading) return null;

  let current = heading.nextElementSibling;

  while (current) {
    if (current.tagName === "TABLE") {
      return current;
    }

    const nestedTable = current.querySelector?.("table");

    if (nestedTable) {
      return nestedTable;
    }

    if (/^H[1-5]$/.test(current.tagName)) {
      break;
    }

    current = current.nextElementSibling;
  }

  return null;
}

function tableRowsFromHTML(table) {
  if (!table) return [];

  return [...table.querySelectorAll("tr")].map(row =>
    [...row.children].map(cell =>
      safeText(cell.innerText || cell.textContent)
    )
  );
}

function addPowerPointTable(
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
        w: options.w ?? 11.8,
        h: 0.5,
        fontSize: 12,
        color: COLORS.grey
      }
    );

    return;
  }

  const rows = tableRowsFromHTML(htmlTable);

  if (!rows.length) return;

  const columnCount = Math.max(
    ...rows.map(row => row.length)
  );

  const data = rows.map((row, rowIndex) =>
    Array.from(
      { length: columnCount },
      (_, index) => ({
        text: row[index] || "",
        options: {
          bold: rowIndex === 0 || index === 0,
          color:
            rowIndex === 0
              ? COLORS.white
              : COLORS.navy,
          fill:
            rowIndex === 0
              ? COLORS.navy
              : rowIndex % 2 === 0
                ? COLORS.lightGrey
                : COLORS.white,
          fontFace: "Aptos",
          fontSize: options.fontSize ?? 10,
          margin: 0.06,
          breakLine: false
        }
      })
    )
  );

  slide.addTable(data, {
    x: options.x ?? 0.65,
    y: options.y ?? 1.55,
    w: options.w ?? 12,
    h: options.h,
    colW: options.colW,
    rowH: options.rowH ?? 0.34,
    border: {
      type: "solid",
      color: COLORS.border,
      pt: 0.5
    },
    color: COLORS.navy,
    fontFace: "Aptos",
    fontSize: options.fontSize ?? 10,
    margin: 0.06,
    valign: "mid",
    autoFit: false
  });
}

function addSectionTable(
  slide,
  container,
  heading,
  options = {}
) {
  const htmlTable = findHeadingSection(
    container,
    heading
  );

  addPowerPointTable(slide, htmlTable, options);
}

function ageDistribution(records) {
  const order = [
    "Under 30",
    "30–39",
    "40–49",
    "50–59",
    "60+"
  ];

  const counts = new Map(
    order.map(label => [label, 0])
  );

  records.forEach(record => {
    const age = safeText(record.age);

    if (counts.has(age)) {
      counts.set(age, counts.get(age) + 1);
    }
  });

  return order.map(label => ({
    label,
    count: counts.get(label)
  }));
}

function addAgeChart(slide, records) {
  const data = ageDistribution(records);
  const total = data.reduce(
    (sum, item) => sum + item.count,
    0
  );

  if (!total) {
    slide.addText(
      "No valid age-group data available.",
      {
        x: 1,
        y: 2.5,
        w: 11,
        h: 0.5,
        fontSize: 16,
        color: COLORS.grey,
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
        labels: data.map(item => item.label),
        values: data.map(item => item.count)
      }
    ],
    {
      x: 1.0,
      y: 1.65,
      w: 11.2,
      h: 4.9,
      catAxisLabelFontFace: "Aptos",
      catAxisLabelFontSize: 13,
      valAxisLabelFontFace: "Aptos",
      valAxisLabelFontSize: 11,
      valAxisMinVal: 0,
      showLegend: false,
      showTitle: false,
      showValue: true,
      showCatName: false,
      showValAxisTitle: true,
      valAxisTitle: "Number of participants",
      showCatAxisTitle: true,
      catAxisTitle: "Age group",
      chartColors: [COLORS.blue],
      showBorder: false,
      showValAxis: true,
      showCatAxis: true,
      showValue: true,
      dataLabelPosition: "outEnd",
      dataLabelColor: COLORS.navy,
      dataLabelFormatCode: "0",
      showDataLabel: true,
      showPercent: false,
      showLeaderLines: false,
      showMarker: false,
      showLine: false,
      showCatName: false,
      showSerName: false,
      showVal: true,
      showLegendKey: false,
      showTitle: false,
      showValue: true,
      showCategoryName: false,
      showSeriesName: false,
      showDataLabel: true,
      showValAxisTitle: true,
      showCatAxisTitle: true,
      showCatName: false,
      showValName: false,
      showVal: true,
      showCat: false,
      showSer: false,
      showPercent: false,
      showLeaderLines: false,
      showLegend: false,
      showTitle: false,
      showValue: true,
      showDataLabel: true,
      showValAxis: true,
      showCatAxis: true,
      showGridLines: true,
      showCatName: false,
      showSerName: false,
      showValName: false,
      showVal: true,
      showCat: false,
      showSer: false,
      showPercent: false,
      showLegendKey: false,
      showLeaderLines: false,
      showMarker: false,
      showLine: false,
      showTitle: false,
      showValue: true,
      showDataLabel: true,
      showCatName: false,
      showSerName: false,
      showValName: false,
      showVal: true,
      showCat: false,
      showSer: false,
      showPercent: false,
      showLegend: false,
      showBorder: false
    }
  );

  slide.addText(
    `Valid age records: ${total}`,
    {
      x: 1,
      y: 6.55,
      w: 11,
      h: 0.25,
      fontSize: 9,
      color: COLORS.grey,
      align: "center"
    }
  );
}

function addChartsFromContainer(
  slide,
  container,
  options = {}
) {
  const svgs = getSvgs(container);

  if (!svgs.length) {
    slide.addText(
      options.emptyText || "No chart data available.",
      {
        x: 1,
        y: 2.5,
        w: 11,
        h: 0.5,
        fontSize: 14,
        color: COLORS.grey,
        align: "center"
      }
    );

    return;
  }

  const positions = options.positions || [];

  svgs.forEach((svg, index) => {
    const position = positions[index] || {
      x: options.x ?? 0.7,
      y: options.y ?? 1.5,
      w: options.w ?? 11.9,
      h: options.h ?? 5.2
    };

    addSvg(slide, svg, position);
  });
}

function addPerceptionSlide(slide, report) {
  const container = report.querySelector(
    "#perceptionTable"
  );

  const tables = getTables(container);

  if (!tables.length) {
    slide.addText(
      "No perception and wellbeing results available.",
      {
        x: 1,
        y: 2.5,
        w: 11,
        h: 0.5,
        fontSize: 14,
        color: COLORS.grey,
        align: "center"
      }
    );

    return;
  }

  // Use the existing report's perception table.
  addPowerPointTable(slide, tables[0], {
    x: 0.75,
    y: 1.55,
    w: 11.85,
    fontSize: 11,
    rowH: 0.43
  });
}

/**
 * Export an eight-slide PowerPoint presentation.
 *
 * @param {Array} records Outlier-cleaned participant records.
 * @param {Object} meta Report metadata.
 * @param {HTMLElement} report Rendered report element.
 * @param {string} filename Output filename.
 */
export async function exportToPptx(
  records,
  meta,
  report,
  filename = "AHE_Corporate_Health_Fitness_Report.pptx"
) {
  if (!records?.length) {
    throw new Error("There are no participant records to export.");
  }

  if (!report) {
    throw new Error("The report has not been generated.");
  }

  const PptxGenJS = getPptxLibrary();
  const pptx = new PptxGenJS();

  pptx.layout = "LAYOUT_WIDE";
  pptx.author = meta.author || "AHE";
  pptx.subject = "Corporate Health and Fitness Report";
  pptx.title = meta.company || "AHE Corporate Health & Fitness Report";
  pptx.company = "AHE";

  pptx.theme = {
    headFontFace: "Aptos Display",
    bodyFontFace: "Aptos",
    lang: "en-SG"
  };

  const company = meta.company || "Agency";
  const subtitle =
    `${meta.programme || "AHE assessment"} | ` +
    `${meta.date || "Date not stated"} | ` +
    `${records.length.toLocaleString("en-SG")} participants`;

  /* =====================================================
     SLIDE 1 — DEMOGRAPHIC OVERVIEW
  ===================================================== */

  {
    const slide = pptx.addSlide();

    addSlideHeader(
      slide,
      "Demographic Overview",
      subtitle
    );

    const demo = report.querySelector("#demoBars");
    const donuts = demo?.querySelector(".two-donuts");
    const svgs = getSvgs(donuts);

    if (svgs.length >= 2) {
      addSvg(slide, svgs[0], {
        x: 0.65,
        y: 1.45,
        w: 5.9,
        h: 5.3
      });

      addSvg(slide, svgs[1], {
        x: 6.8,
        y: 1.45,
        w: 5.9,
        h: 5.3
      });
    } else {
      addChartsFromContainer(slide, demo, {
        x: 0.8,
        y: 1.5,
        w: 11.7,
        h: 5
      });
    }

    addFooter(slide, company, 1);
  }

  /* =====================================================
     SLIDE 2 — AGE DISTRIBUTION
  ===================================================== */

  {
    const slide = pptx.addSlide();

    addSlideHeader(
      slide,
      "Age Distribution",
      "Distribution of participants across age groups"
    );

    addAgeChart(slide, records);

    addFooter(slide, company, 2);
  }

  /* =====================================================
     SLIDE 3 — BLOOD PRESSURE
  ===================================================== */

  {
    const slide = pptx.addSlide();

    addSlideHeader(
      slide,
      "Blood Pressure Profile",
      "Overall blood pressure distribution and age-group comparison"
    );

    const bp = report.querySelector("#bpCharts");
    const bpSvg = getSvgs(bp)[0];

    if (bpSvg) {
      addSvg(slide, bpSvg, {
        x: 0.35,
        y: 1.45,
        w: 5.3,
        h: 4.95
      });
    }

    addSectionTable(
      slide,
      report.querySelector("#appendixTables"),
      "blood pressure distribution by age",
      {
        x: 5.75,
        y: 1.65,
        w: 7.0,
        fontSize: 9,
        rowH: 0.42
      }
    );

    addFooter(slide, company, 3);
  }

  /* =====================================================
     SLIDE 4 — BODY COMPOSITION
  ===================================================== */

  {
    const slide = pptx.addSlide();

    addSlideHeader(
      slide,
      "Body Composition Profile",
      "Skeletal muscle mass, body mass index and percentage body fat"
    );

    const body = report.querySelector("#bodyCharts");

    addChartsFromContainer(slide, body, {
      positions: [
        { x: 0.55, y: 1.35, w: 12.1, h: 5.5 }
      ]
    });

    addFooter(slide, company, 4);
  }

  /* =====================================================
     SLIDE 5 — LIFESTYLE BEHAVIOURS
  ===================================================== */

  {
    const slide = pptx.addSlide();

    addSlideHeader(
      slide,
      "Lifestyle Behaviours",
      "Aerobic activity, strength training, healthier food choices and sedentary behaviour"
    );

    const lifestyle = report.querySelector(
      "#lifestyleCharts"
    );

    const svgs = getSvgs(lifestyle).slice(0, 4);

    const positions = [
      { x: 0.45, y: 1.4, w: 6.05, h: 2.55 },
      { x: 6.8, y: 1.4, w: 6.05, h: 2.55 },
      { x: 0.45, y: 4.0, w: 6.05, h: 2.55 },
      { x: 6.8, y: 4.0, w: 6.05, h: 2.55 }
    ];

    svgs.forEach((svg, index) => {
      addSvg(slide, svg, positions[index]);
    });

    if (!svgs.length) {
      slide.addText(
        "No lifestyle behaviour charts available.",
        {
          x: 1,
          y: 2.5,
          w: 11,
          h: 0.5,
          fontSize: 14,
          color: COLORS.grey,
          align: "center"
        }
      );
    }

    addFooter(slide, company, 5);
  }

  /* =====================================================
     SLIDE 6 — FITNESS PERFORMANCE
  ===================================================== */

  {
    const slide = pptx.addSlide();

    addSlideHeader(
      slide,
      "Fitness Performance",
      "Distribution of staff across the seven fitness performance categories"
    );

    addSectionTable(
      slide,
      report.querySelector("#fitnessTables"),
      "participant fitness performance classification",
      {
        x: 0.55,
        y: 1.55,
        w: 12.25,
        fontSize: 9,
        rowH: 0.58
      }
    );

    addFooter(slide, company, 6);
  }

  /* =====================================================
     SLIDE 7 — FITNESS MEAN AND MEDIAN
  ===================================================== */

  {
    const slide = pptx.addSlide();

    addSlideHeader(
      slide,
      "Fitness Performance — Mean and Median",
      "Descriptive statistics for the fitness assessments"
    );

    addSectionTable(
      slide,
      report.querySelector("#fitnessTables"),
      "fitness indicator descriptive statistics",
      {
        x: 0.8,
        y: 1.65,
        w: 11.75,
        fontSize: 11,
        rowH: 0.55
      }
    );

    addFooter(slide, company, 7);
  }

  /* =====================================================
     SLIDE 8 — PERCEPTION AND WELLBEING
  ===================================================== */

  {
    const slide = pptx.addSlide();

    addSlideHeader(
      slide,
      "Perception of Personal and Workplace Wellbeing",
      "Staff-reported perceptions across the wellbeing indicators"
    );

    addPerceptionSlide(slide, report);

    addFooter(slide, company, 8);
  }

  await pptx.writeFile({
    fileName: filename
  });
}
