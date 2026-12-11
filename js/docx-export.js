
/**
 * AHE Corporate Health & Fitness Report Generator
 * DOCX Export
 *
 * - A4 page layout
 * - Aptos font
 * - Word-compatible tables
 * - Repeating table headers
 * - SVG charts converted to PNG
 * - Preserved chart colours
 * - White chart backgrounds
 * - Word-compatible legends
 */

const D = () => window.docx;


/* =========================================================
   1. COLOUR CONVERSION
========================================================= */

function toWordHexColor(value, fallback = "66798A") {
  if (!value) return fallback;

  const text = String(value).trim();

  const hex = text.match(/^#?([0-9a-f]{6})$/i);

  if (hex) return hex[1].toUpperCase();

  const rgb = text.match(
    /rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/
  );

  if (rgb) {
    return rgb.slice(1, 4)
      .map(channel =>
        Math.max(0, Math.min(255, Number(channel)))
          .toString(16)
          .padStart(2, "0")
      )
      .join("")
      .toUpperCase();
  }

  return fallback;
}


/* =========================================================
   2. PARAGRAPHS
========================================================= */

function paragraph(text, options = {}) {
  const { Paragraph, TextRun } = D();

  return new Paragraph({
    spacing: {
      after: 100,
      line: 300
    },
    ...options,
    children: [
      new TextRun({
        text: String(text ?? "")
          .replace(/\u00a0/g, " ")
      })
    ]
  });
}


/* =========================================================
   2A. PRESERVE HTML FORMATTING IN WORD
========================================================= */


function wordParagraph(node) {
  const {
    Paragraph,
    TextRun
  } = D();

  const computed = window.getComputedStyle(node);

  const section = node.closest("section.reportsection");

  const sectionHeading = section
    ?.querySelector(":scope > h3")
    ?.innerText.trim() || "";

  const isSportSGSection =
    /Sport Singapore Offerings/i.test(sectionHeading);

  const pxToTwips = value => {
    const n = parseFloat(value);
    return Number.isFinite(n) ? Math.round(n * 15) : 0;
  };

  const pxToHalfPoints = value => {
    const n = parseFloat(value);
    return Number.isFinite(n) ? Math.round(n * 1.5) : 20;
  };

  function collectRuns(element, inherited = {}) {
    const runs = [];

    for (const child of element.childNodes) {

      if (child.nodeType === Node.TEXT_NODE) {
        if (child.textContent) {
          runs.push(
            new TextRun({
              ...inherited,
              text: child.textContent.replace(/\u00a0/g, " ")
            })
          );
        }

        continue;
      }

      if (child.nodeType !== Node.ELEMENT_NODE) continue;

      if (child.tagName === "BR") {
        runs.push(new TextRun({ text: " " }));
        continue;
      }

      const style = window.getComputedStyle(child);
      const weight = parseInt(style.fontWeight, 10);

      runs.push(
        ...collectRuns(child, {
          ...inherited,
          bold: Number.isFinite(weight)
            ? weight >= 600
            : style.fontWeight === "bold",
          italics: style.fontStyle === "italic",
          underline: style.textDecorationLine.includes("underline"),
          strike: style.textDecorationLine.includes("line-through"),
          color: toWordHexColor(style.color, "34495E"),
          size: pxToHalfPoints(style.fontSize),
          font: style.fontFamily.split(",")[0].replace(/["']/g, "")
        })
      );
    }

    return runs;
  }

  const marginLeft = pxToTwips(computed.marginLeft);
  const paddingLeft = pxToTwips(computed.paddingLeft);

  const textIndent = pxToTwips(computed.textIndent);

  const runs = collectRuns(node);

  return new Paragraph({
    // Justify all report text except the Sport SG section.
    alignment: isSportSGSection
      ? "left"
      : "both",

    spacing: {
      before: pxToTwips(computed.marginTop),
      after: pxToTwips(computed.marginBottom),
      line: 300
    },

    // Retain indentation used in the Sport SG section.
    indent: {
      left: marginLeft + paddingLeft,
      firstLine: textIndent
    },

    children: runs.length
      ? runs
      : [new TextRun({ text: node.innerText || "" })]
  });
}


/* =========================================================
   3. SVG TO PNG
========================================================= */

async function svgToPng(svg) {
  const clone = svg.cloneNode(true);

  const viewBox = svg.viewBox?.baseVal;

  const width =
    viewBox?.width ||
    svg.clientWidth ||
    Number(svg.getAttribute("width")) ||
    900;

  const height =
    viewBox?.height ||
    svg.clientHeight ||
    Number(svg.getAttribute("height")) ||
    500;

  clone.setAttribute(
    "xmlns",
    "http://www.w3.org/2000/svg"
  );

  clone.setAttribute("width", width);
  clone.setAttribute("height", height);

  /*
   * Copy styles before adding any new SVG elements.
   * This preserves the original element correspondence.
   */

  const originals = [
    svg,
    ...svg.querySelectorAll("*")
  ];

  const clones = [
    clone,
    ...clone.querySelectorAll("*")
  ];

  const properties = [
    "fill",
    "stroke",
    "stroke-width",
    "font-family",
    "font-size",
    "font-weight",
    "text-anchor",
    "opacity"
  ];

  originals.forEach((original, index) => {
    const target = clones[index];

    if (!target) return;

    const computed = window.getComputedStyle(original);

    properties.forEach(property => {
      const value = computed.getPropertyValue(property);

      if (value) {
        target.setAttribute(property, value);
      }
    });
  });

  /*
   * Add a white background AFTER style copying.
   */

  const background = document.createElementNS(
    "http://www.w3.org/2000/svg",
    "rect"
  );

  background.setAttribute("x", "0");
  background.setAttribute("y", "0");
  background.setAttribute("width", width);
  background.setAttribute("height", height);
  background.setAttribute("fill", "#ffffff");

  clone.insertBefore(background, clone.firstChild);

  const xml = new XMLSerializer()
    .serializeToString(clone);

  const blob = new Blob(
    [xml],
    { type: "image/svg+xml;charset=utf-8" }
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

    const targetWidth = 2200;

    const targetHeight = Math.round(
      targetWidth * height / width
    );

    canvas.width = targetWidth;
    canvas.height = targetHeight;

    const context = canvas.getContext("2d");

    context.fillStyle = "#ffffff";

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

    const dataURL = canvas.toDataURL("image/png");

    return {
      data: dataURL.split(",")[1],
      width,
      height
    };

  } finally {
    URL.revokeObjectURL(url);
  }
}


/* =========================================================
   4. WORD TABLES
========================================================= */

function wordTable(tableElement) {
  const {
    Table,
    TableRow,
    TableCell,
    Paragraph,
    TextRun,
    WidthType,
    ShadingType
  } = D();

  const sourceRows = [
    ...tableElement.rows
  ];

  if (!sourceRows.length) return null;

  const columnCount = Math.max(
    1,
    sourceRows[0]?.cells.length || 1
  );

  const rows = sourceRows.map((row, rowIndex) => {
    const cells = [
      ...row.cells
    ].map(cell => {
      const content = (cell.innerText || "")
        .replace(/\s*\n\s*/g, " · ")
        .trim();

      return new TableCell({
        verticalAlign: "center",

        margins: {
          top: 75,
          bottom: 75,
          left: 90,
          right: 90
        },

        shading: rowIndex === 0
          ? {
              fill: "EAF4FB",
              type: ShadingType.CLEAR
            }
          : undefined,

        children: [
          new Paragraph({
            spacing: {
              after: 30,
              line: 260
            },

            children: [
              new TextRun({
                text: content,
                bold:
                  rowIndex === 0 ||
                  cell.tagName === "TH",
                size: 18
              })
            ]
          })
        ],

        width: {
          size: 100 / columnCount,
          type: WidthType.PERCENTAGE
        }
      });
    });

    return new TableRow({
      tableHeader: rowIndex === 0,
      cantSplit: true,
      children: cells
    });
  });

  return new Table({
    rows,

    width: {
      size: 100,
      type: WidthType.PERCENTAGE
    },

    columnWidths: Array(columnCount).fill(
      Math.floor(9000 / columnCount)
    )
  });
}


/* =========================================================
   5. HEADINGS
========================================================= */

function headingParagraph(node) {
  const {
    Paragraph,
    TextRun,
    HeadingLevel
  } = D();

  const tag = node.tagName.toLowerCase();

  const levels = {
    h1: HeadingLevel.HEADING_1,
    h2: HeadingLevel.HEADING_2,
    h3: HeadingLevel.HEADING_3,
    h4: HeadingLevel.HEADING_4,
    h5: HeadingLevel.HEADING_5
  };

  const sizes = {
    h1: 30,
    h2: 26,
    h3: 22,
    h4: 20,
    h5: 18
  };

  return new Paragraph({
    heading: levels[tag],
    keepNext: true,

    spacing: {
      before: 180,
      after: 90
    },

    children: [
      new TextRun({
        text: (node.innerText || "").trim(),
        bold: true,
        color: "073B68",
        size: sizes[tag] || 20
      })
    ]
  });
}


/* =========================================================
   6. WORD LEGENDS
========================================================= */

function wordLegend(node) {
  const {
    Paragraph,
    TextRun
  } = D();

  // Read only direct legend items to avoid duplicating nested spans.
  const items = [
    ...node.querySelectorAll(":scope > .legend-item")
  ];

  const paragraphs = [];
  let runs = [];
  let itemCount = 0;

  items.forEach(item => {
    const marker = item.querySelector(".legend-marker, i");

    const rawColour = marker
      ? (
          window.getComputedStyle(marker).backgroundColor ||
          marker.style.backgroundColor
        )
      : null;

    const colour = toWordHexColor(rawColour, "66798A");

    const label = [...item.childNodes]
      .filter(child => child.nodeType === Node.TEXT_NODE)
      .map(child => child.textContent || "")
      .join(" ")
      .replace(/\s+/g, " ")
      .trim() || item.innerText.replace(/\s+/g, " ").trim();

    if (!label) return;

    runs.push(
      new TextRun({
        text: "■",
        color: colour,
        bold: true,
        size: 18
      }),
      new TextRun({
        text: ` ${label}`,
        color: "34495E",
        size: 18
      })
    );

    itemCount++;

    if (itemCount < items.length) {
      runs.push(new TextRun({ text: "     " }));
    }

    // Keep each Word legend line to a maximum of three entries.
    if (itemCount % 3 === 0) {
      paragraphs.push(
        new Paragraph({
          alignment: "center",
          spacing: {
            before: 50,
            after: 50
          },
          children: runs
        })
      );

      runs = [];
    }
  });

  if (runs.length) {
    paragraphs.push(
      new Paragraph({
        alignment: "center",
        spacing: {
          before: 50,
          after: 100
        },
        children: runs
      })
    );
  }

  return paragraphs;
}


/* =========================================================
   7. SVG CHART EXPORT
========================================================= */

async function wordChart(svg) {
  const {
    Paragraph,
    ImageRun
  } = D();

  const png = await svgToPng(svg);

  const bytes = Uint8Array.from(
    atob(png.data),
    character => character.charCodeAt(0)
  );

  const maxWidth = 6.35 * 96;
  const maxHeight = 5.9 * 96;

  const scale = Math.min(
    maxWidth / png.width,
    maxHeight / png.height
  );

  return new Paragraph({
    alignment: "center",

    spacing: {
      before: 90,
      after: 90
    },

    children: [
      new ImageRun({
        data: bytes,

        transformation: {
          width: png.width * scale,
          height: png.height * scale
        }
      })
    ]
  });
}


/* =========================================================
   8. HTML TO WORD CONVERSION
========================================================= */

async function walk(node, blocks) {
  const {
    Paragraph,
    TextRun,
    HeadingLevel
  } = D();

  if (node.nodeType !== 1) return;

  const tag = node.tagName.toLowerCase();

  // Headings
  if (/^h[1-5]$/.test(tag)) {
    blocks.push(headingParagraph(node));
    return;
  }

  // SVG charts
  if (tag === "svg") {
    try {
      blocks.push(await wordChart(node));
    } catch (error) {
      console.error(
        "Unable to export SVG chart:",
        error
      );

      blocks.push(
        paragraph(
          "Chart image could not be rendered in Word. Refer to the accompanying data table."
        )
      );
    }

    return;
  }

  // HTML tables
  if (tag === "table") {
    const converted = wordTable(node);

    if (converted) {
      blocks.push(converted);
    }

    return;
  }

  // Report sections
  if (
    tag === "section" &&
    node.classList.contains("reportsection")
  ) {
    const heading = node.querySelector(":scope > h3");

    if (heading) {
      blocks.push(
        new Paragraph({
          heading: HeadingLevel.HEADING_1,
          keepNext: true,

          spacing: {
            before: 260,
            after: 110
          },

          children: [
            new TextRun({
              text: heading.innerText.trim(),
              bold: true,
              color: "073B68",
              size: 28
            })
          ]
        })
      );
    }

    for (const child of [...node.children]) {
      if (child !== heading) {
        await walk(child, blocks);
      }
    }

    return;
  }

  // Body-composition legend groups.
  if (node.classList.contains("body-legend")) {
    const heading = node.querySelector(":scope > strong");

    if (heading?.innerText.trim()) {
      blocks.push(
        paragraph(heading.innerText.trim(), {
          spacing: {
            before: 100,
            after: 35
          }
        })
      );
    }

    const legendNode = node.querySelector(":scope > .legend");

    if (legendNode) {
      blocks.push(...wordLegend(legendNode));
    }

    return;
  }

  // Wrapper containing the individual body-composition legends.
  if (node.classList.contains("body-legends")) {
    for (const child of [...node.children]) {
      await walk(child, blocks);
    }

    return;
  }

  // Standard chart legends.
  if (node.classList.contains("legend")) {
    blocks.push(...wordLegend(node));
    return;
  }


  // Paragraphs: preserve HTML formatting.
  if (tag === "p") {
    if (node.innerText?.trim()) {
      blocks.push(wordParagraph(node));
    }

    return;
  }

  // Bullet points.
  if (tag === "li") {
    const text = node.innerText?.trim();

    if (text) {
      blocks.push(
        paragraph(text, {
          bullet: { level: 0 }
        })
      );
    }

    return;
  }

  // Captions and supporting text.
  if (
    tag === "small" ||
    tag === "figcaption"
  ) {
    const text = node.innerText?.trim();

    if (text) {
      blocks.push(paragraph(text));
    }

    return;
  }

  // Continue through other containers
  for (const child of [...node.children]) {
    await walk(child, blocks);
  }
}


/* =========================================================
   9. CREATE DOCX
========================================================= */

export async function createDocxBlob(reportNodes) {
  if (!D()) {
    throw new Error(
      "Word export library did not load. Refresh the page and check the connection."
    );
  }

  const {
    Document,
    Packer,
    Paragraph,
    TextRun,
    HeadingLevel
  } = D();

  const content = [];

  for (let index = 0; index < reportNodes.length; index++) {
    const report = reportNodes[index];

    // New page for each additional agency
    if (index > 0) {
      content.push(
        new Paragraph({
          pageBreakBefore: true,

          children: [
            new TextRun({
              text:
                report.querySelector("#outCompany")?.innerText ||
                `Agency ${index + 1}`,
              bold: true
            })
          ]
        })
      );
    }

    // Cover title
    const cover = report.querySelector(".cover");

    if (cover) {
      content.push(
        new Paragraph({
          heading: HeadingLevel.TITLE,

          spacing: {
            after: 140
          },

          children: [
            new TextRun({
              text:
                cover.querySelector("#outCompany")?.innerText ||
                "AHE Corporate Health & Fitness Report",
              bold: true,
              color: "073B68",
              size: 34
            })
          ]
        })
      );

      const meta =
        cover.querySelector("#outMeta")?.innerText;

      if (meta) {
        content.push(paragraph(meta));
      }
    }

    // Main report
    for (const child of [...report.children]) {
      if (
        child !== cover &&
        child.tagName.toLowerCase() !== "footer"
      ) {
        await walk(child, content);
      }
    }

    // Footer
    const footer =
      report.querySelector("footer")?.innerText;

    if (footer) {
      content.push(paragraph(footer));
    }
  }

  const document = new Document({
    creator: "AHE Corporate Report Generator",

    title: "AHE Corporate Health & Fitness Report",

    description:
      "Descriptive report generated from imported participant data",

    styles: {
      default: {
        document: {
          run: {
            font: "Aptos",
            size: 20
          },

          paragraph: {
            spacing: {
              after: 100,
              line: 300
            }
          }
        },

        heading1: {
          run: {
            font: "Aptos",
            bold: true,
            color: "073B68",
            size: 30
          },

          paragraph: {
            spacing: {
              before: 260,
              after: 120,
              keepNext: true
            }
          }
        },

        heading2: {
          run: {
            font: "Aptos",
            bold: true,
            color: "176FA5",
            size: 26
          },

          paragraph: {
            spacing: {
              before: 200,
              after: 90,
              keepNext: true
            }
          }
        }
      }
    },

    sections: [
      {
        properties: {
          page: {
            size: {
              width: 11906,
              height: 16838
            },

            margin: {
              top: 850,
              right: 850,
              bottom: 850,
              left: 850
            }
          }
        },

        children: content
      }
    ]
  });

  return Packer.toBlob(document);
}


/* =========================================================
   10. DOWNLOAD WORD
========================================================= */

export async function exportReportsToDocx(
  reportNodes,
  filename
) {
  const blob = await createDocxBlob(reportNodes);

  const url = URL.createObjectURL(blob);

  const anchor = document.createElement("a");

  anchor.href = url;
  anchor.download = filename;
  anchor.style.display = "none";

  document.body.appendChild(anchor);

  anchor.click();
  anchor.remove();

  setTimeout(() => {
    URL.revokeObjectURL(url);
  }, 2000);
}
