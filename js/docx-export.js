
/**
 * AHE Corporate Health & Fitness Report Generator
 * DOCX Export
 *
 * Features:
 * - A4 page layout
 * - Aptos font
 * - Word-compatible tables
 * - Repeating table headers
 * - Colspan and rowspan support
 * - SVG charts converted to PNG
 * - Preserved chart colours
 * - White chart backgrounds
 * - Word-compatible legends
 * - Preserved inline formatting
 * - Ordered and unordered lists
 * - Automatic page numbers in bottom-right footer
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

  const {
    bold = false,
    ...paragraphOptions
  } = options;

  return new Paragraph({
    alignment: "left",

    spacing: {
      after: 100,
      line: 300
    },

    ...paragraphOptions,

    children: [
      new TextRun({
        text: String(text ?? "")
          .replace(/\u00a0/g, " ")
          .replace(/\s+/g, " ")
          .trim(),
        font: "Aptos",
        size: 24,
        bold
      })
    ]
  });
}


/* =========================================================
   3. INLINE HTML FORMATTING FOR WORD
   Preserves bold, italic and underline formatting.
========================================================= */

function getInlineWordRuns(node, inherited = {}) {
  const { TextRun } = D();

  const runs = [];

  if (node.nodeType === Node.TEXT_NODE) {
    const text = node.textContent
      .replace(/\u00a0/g, " ")
      .replace(/[ \t\r\n]+/g, " ");

    if (text) {
      runs.push({
        text,
        formatting: { ...inherited }
      });
    }

    return runs;
  }

  if (node.nodeType !== Node.ELEMENT_NODE) {
    return runs;
  }

  const tag = node.tagName.toLowerCase();

  if (tag === "br") {
    runs.push({
      text: "\n",
      formatting: { ...inherited }
    });

    return runs;
  }

  const computedStyle = window.getComputedStyle(node);

  const fontWeight =
    computedStyle.fontWeight ||
    node.style.fontWeight ||
    "";

  const isBold =
    tag === "strong" ||
    tag === "b" ||
    fontWeight === "bold" ||
    Number(fontWeight) >= 600;

  const isItalic =
    tag === "em" ||
    tag === "i" ||
    computedStyle.fontStyle === "italic";

  const isUnderline =
    tag === "u" ||
    computedStyle.textDecorationLine?.includes("underline");

  const formatting = {
    bold: inherited.bold || isBold,
    italics: inherited.italics || isItalic,
    underline: inherited.underline || isUnderline
  };

  for (const child of [...node.childNodes]) {
    runs.push(
      ...getInlineWordRuns(child, formatting)
    );
  }

  return runs;
}


/* =========================================================
   4. SVG TO PNG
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

  // Copy styles before adding new SVG elements.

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

  // Add white background after style copying.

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

    if (!context) {
      throw new Error("Unable to create chart canvas.");
    }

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
   5. WORD TABLES
   Supports colspan AND rowspan.
========================================================= */

function getCellColumnSpan(cell) {
  return Math.max(
    1,
    Number(cell.getAttribute("colspan") || cell.colSpan || 1)
  );
}

function getCellRowSpan(cell) {
  return Math.max(
    1,
    Number(cell.getAttribute("rowspan") || cell.rowSpan || 1)
  );
}

function getCellBackground(cell, rowIndex) {
  const computed = window.getComputedStyle(cell);

  const background =
    computed.backgroundColor ||
    cell.style.backgroundColor ||
    "";

  if (
    background &&
    background !== "transparent" &&
    !background.includes("rgba(0, 0, 0, 0)")
  ) {
    return toWordHexColor(background, null);
  }

  if (cell.tagName === "TH" || rowIndex === 0) {
    return "EAF4FB";
  }

  return null;
}

function getCellTextColour(cell) {
  return toWordHexColor(
    window.getComputedStyle(cell).color ||
    cell.style.color,
    "263746"
  );
}

function getCellTextAlignment(cell) {
  const alignment = window.getComputedStyle(cell).textAlign;

  return [
    "left",
    "center",
    "right",
    "both"
  ].includes(alignment)
    ? alignment
    : "left";
}


function wordTable(tableElement) {
  const {
    Table,
    TableRow,
    TableCell,
    Paragraph,
    TextRun,
    WidthType,
    ShadingType,
    BorderStyle,
    VerticalMergeType
  } = D();

  const sourceRows = [...tableElement.rows];

  if (!sourceRows.length) return null;

  // Determine complete table grid.

  const columnCount = Math.max(
    1,
    ...sourceRows.map(row =>
      [...row.cells].reduce(
        (total, cell) => total + getCellColumnSpan(cell),
        0
      )
    )
  );

  const totalTableWidth = 9000;

  const baseWidth = Math.floor(
    totalTableWidth / columnCount
  );

  const columnWidths = Array.from(
    { length: columnCount },
    (_, index) =>
      index === columnCount - 1
        ? totalTableWidth - baseWidth * (columnCount - 1)
        : baseWidth
  );

  // Track vertically merged cells.

  const activeMerges = new Map();

  const rows = sourceRows.map((row, rowIndex) => {
    const wordCells = [];
    let column = 0;

    const sourceCells = [...row.cells];

    function cellWidth(start, span) {
      return columnWidths
        .slice(start, start + span)
        .reduce((sum, width) => sum + width, 0);
    }

    function makeContinuationCell(start, span) {
      return new TableCell({
        columnSpan: span,
        verticalMerge: VerticalMergeType.CONTINUE,
        verticalAlign: "center",

        width: {
          size: cellWidth(start, span),
          type: WidthType.DXA
        },

        margins: {
          top: 75,
          bottom: 75,
          left: 90,
          right: 90
        },

        children: [
          new Paragraph({
            children: []
          })
        ]
      });
    }

    function makeCell(cell, start, span, rowSpan) {
      const content = (
        cell.innerText ||
        cell.textContent ||
        ""
      )
        .replace(/\u00a0/g, " ")
        .replace(/\s*\n\s*/g, " · ")
        .replace(/\s+/g, " ")
        .trim();

      const isHeader =
        cell.tagName === "TH" ||
        rowIndex === 0;

      const background = getCellBackground(
        cell,
        rowIndex
      );

      const shading = background
        ? {
            fill: background,
            type: ShadingType.CLEAR
          }
        : undefined;

      const borders = {
        top: {
          style: BorderStyle.SINGLE,
          size: 4,
          color: "B8C2CC"
        },
        bottom: {
          style: BorderStyle.SINGLE,
          size: 4,
          color: "B8C2CC"
        },
        left: {
          style: BorderStyle.SINGLE,
          size: 4,
          color: "B8C2CC"
        },
        right: {
          style: BorderStyle.SINGLE,
          size: 4,
          color: "B8C2CC"
        }
      };

      return new TableCell({
        columnSpan: span,

        verticalMerge:
          rowSpan > 1
            ? VerticalMergeType.RESTART
            : undefined,

        verticalAlign: "center",

        margins: {
          top: 75,
          bottom: 75,
          left: 90,
          right: 90
        },

        shading,
        borders,

        width: {
          size: cellWidth(start, span),
          type: WidthType.DXA
        },

        children: [
          new Paragraph({
            alignment: getCellTextAlignment(cell),

            spacing: {
              before: 0,
              after: 30,
              line: 260
            },

            children: [
              new TextRun({
                text: content,
                font: "Aptos",
                bold: isHeader,
                color: getCellTextColour(cell),
                size: 18
              })
            ]
          })
        ]
      });
    }

    let sourceIndex = 0;

    while (
      column < columnCount &&
      sourceIndex < sourceCells.length
    ) {
      const merge = activeMerges.get(column);

      if (merge) {
        wordCells.push(
          makeContinuationCell(
            column,
            merge.span
          )
        );

        for (
          let offset = 0;
          offset < merge.span;
          offset++
        ) {
          const remaining =
            activeMerges.get(column + offset);

          if (remaining) {
            remaining.remaining--;

            if (remaining.remaining <= 0) {
              activeMerges.delete(column + offset);
            }
          }
        }

        column += merge.span;
        continue;
      }

      const cell = sourceCells[sourceIndex++];

      const span = Math.min(
        getCellColumnSpan(cell),
        columnCount - column
      );

      const rowSpan = getCellRowSpan(cell);

      wordCells.push(
        makeCell(cell, column, span, rowSpan)
      );

      if (rowSpan > 1) {
        for (let offset = 0; offset < span; offset++) {
          activeMerges.set(column + offset, {
            span,
            remaining: rowSpan - 1
          });
        }
      }

      column += span;
    }

    // Handle remaining vertically merged cells.

    while (column < columnCount) {
      const merge = activeMerges.get(column);

      if (!merge) {
        break;
      }

      wordCells.push(
        makeContinuationCell(
          column,
          merge.span
        )
      );

      for (
        let offset = 0;
        offset < merge.span;
        offset++
      ) {
        const remaining =
          activeMerges.get(column + offset);

        if (remaining) {
          remaining.remaining--;

          if (remaining.remaining <= 0) {
            activeMerges.delete(column + offset);
          }
        }
      }

      column += merge.span;
    }

    return new TableRow({
      tableHeader: rowIndex === 0,
      cantSplit: true,
      children: wordCells
    });
  });

  return new Table({
    rows,

    width: {
      size: totalTableWidth,
      type: WidthType.DXA
    },

    columnWidths
  });
}


/* =========================================================
   6. HEADINGS
========================================================= */

function headingParagraph(node) {
  const {
    Paragraph,
    TextRun,
    HeadingLevel
  } = D();

  const tag = node.tagName.toLowerCase();
  const headingText = (node.innerText || "").trim();

  const isAppendices =
    headingText.toLowerCase() === "appendices";

  const levels = {
    h1: HeadingLevel.HEADING_1,
    h2: HeadingLevel.HEADING_2,
    h3: HeadingLevel.HEADING_3,
    h4: HeadingLevel.HEADING_4,
    h5: HeadingLevel.HEADING_5
  };

  const sizes = {
    h1: 32,
    h2: 24,
    h3: 24,
    h4: 24,
    h5: 24
  };

  return new Paragraph({
    heading: isAppendices
      ? HeadingLevel.HEADING_1
      : levels[tag],

    keepNext: true,

    spacing: {
      before: isAppendices ? 260 : 180,
      after: isAppendices ? 110 : 90
    },

    children: [
      new TextRun({
        text: headingText,
        font: "Aptos",
        bold: true,
        color: "073B68",
        size: isAppendices ? 32 : (sizes[tag] || 24)
      })
    ]
  });
}


/* =========================================================
   7. WORD LEGENDS
========================================================= */

function wordLegend(node) {
  const {
    Paragraph,
    TextRun
  } = D();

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
   8. SVG CHART EXPORT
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
   9. HTML TO WORD CONVERSION
========================================================= */

async function walk(node, blocks) {
  const {
    Paragraph,
    TextRun,
    HeadingLevel
  } = D();

  if (node.nodeType !== 1) return;

  // Start marked sections on a new page.

  if (node.classList?.contains("docx-page-break-before")) {
    blocks.push(
      new Paragraph({
        pageBreakBefore: true,
        children: [new TextRun({ text: "" })]
      })
    );
  }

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
      console.error("Unable to export SVG chart:", error);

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
              size: 32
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

  // Body-composition legend groups

  if (node.classList.contains("body-legend")) {
    const heading = node.querySelector(":scope > strong");

    if (heading?.innerText.trim()) {
      blocks.push(
        paragraph(heading.innerText.trim(), {
          bold: true,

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

  // Body-composition legend wrapper

  if (node.classList.contains("body-legends")) {
    for (const child of [...node.children]) {
      await walk(child, blocks);
    }

    return;
  }

  // Standard chart legends

  if (node.classList.contains("legend")) {
    blocks.push(...wordLegend(node));
    return;
  }

  // Paragraphs, captions and lists

  if (
    tag === "p" ||
    tag === "li" ||
    tag === "small" ||
    tag === "figcaption"
  ) {
    const isRecommendation = Boolean(
      node.closest("#recommendations")
    );

    let listNumberPrefix = "";

    // Ordered-list numbering

    if (tag === "li") {
      const parentTag =
        node.parentElement?.tagName?.toLowerCase();

      if (parentTag === "ol") {
        const listItems = [
          ...node.parentElement.children
        ].filter(
          child => child.tagName.toLowerCase() === "li"
        );

        const startNumber =
          Number(node.parentElement.getAttribute("start")) || 1;

        const itemIndex = listItems.indexOf(node);

        const number = node.hasAttribute("value")
          ? Number(node.getAttribute("value"))
          : startNumber + itemIndex;

        listNumberPrefix = `${number}. `;
      }
    }

    // Extract inline HTML formatting.

    const inlineRuns = [];

    for (const child of [...node.childNodes]) {
      inlineRuns.push(
        ...getInlineWordRuns(child, {
          bold: isRecommendation
        })
      );
    }

    // Clean whitespace while retaining formatting.

    const totalText = inlineRuns
      .map(run => run.text)
      .join("")
      .replace(/\u00a0/g, " ")
      .replace(/[ \t\r\n]+/g, " ")
      .trim();

    const cleanRuns = [];
    let textPosition = 0;

    for (const run of inlineRuns) {
      const runText = run.text
        .replace(/\u00a0/g, " ")
        .replace(/[ \t\r\n]+/g, " ");

      if (!runText) continue;

      const trimmed = runText.trim();

      if (!trimmed) continue;

      const position = totalText.indexOf(
        trimmed,
        textPosition
      );

      if (position === -1) continue;

      // Preserve a single space between inline elements.

      if (
        position > textPosition &&
        cleanRuns.length > 0
      ) {
        cleanRuns.push({
          text: " ",
          formatting: run.formatting
        });
      }

      cleanRuns.push({
        text: trimmed,
        formatting: run.formatting
      });

      textPosition = position + trimmed.length;
    }

    const wordRuns = [];

    // Add ordered-list number exactly once.

    if (listNumberPrefix) {
      wordRuns.push(
        new TextRun({
          text: listNumberPrefix,
          font: "Aptos",
          size: 24,
          bold: isRecommendation
        })
      );
    }

    // Convert cleaned runs into Word runs.

    for (const run of cleanRuns) {
      wordRuns.push(
        new TextRun({
          text: run.text,
          font: "Aptos",
          size: 24,
          bold: run.formatting.bold || false,
          italics: run.formatting.italics || false,

          underline: run.formatting.underline
            ? {}
            : undefined
        })
      );
    }

    if (wordRuns.length) {
      const paragraphOptions = {
        alignment: "left",

        spacing: {
          after: 100,
          line: 300
        },

        children: wordRuns
      };

      // Preserve unordered-list bullets.

      if (
        tag === "li" &&
        node.parentElement?.tagName?.toLowerCase() === "ul"
      ) {
        paragraphOptions.bullet = {
          level: 0
        };
      }

      blocks.push(
        new Paragraph(paragraphOptions)
      );
    }

    return;
  }

  // Continue through other containers.

  for (const child of [...node.children]) {
    await walk(child, blocks);
  }
}


/* =========================================================
   10. CREATE DOCX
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
    HeadingLevel,
    Footer,
    PageNumber,
    AlignmentType
  } = D();

  const content = [];


  /* -------------------------------------------------------
     AUTOMATIC PAGE NUMBERING

     IMPORTANT:
     - PageNumber.CURRENT must be inside a TextRun.
     - Footer must be attached to the section itself.
     - Footer must NOT be nested inside properties.
  ------------------------------------------------------- */

  const pageFooter = new Footer({
    children: [
      new Paragraph({
        alignment: AlignmentType
          ? AlignmentType.RIGHT
          : "right",

        spacing: {
          before: 0,
          after: 0
        },

        children: [
          new TextRun({
            text: "Page ",
            font: "Aptos",
            size: 18,
            color: "66798A"
          }),

          new TextRun({
            children: [
              PageNumber.CURRENT
            ],
            font: "Aptos",
            size: 18,
            color: "66798A"
          })
        ]
      })
    ]
  });


  /* -------------------------------------------------------
     BUILD REPORT CONTENT
  ------------------------------------------------------- */

  for (let index = 0; index < reportNodes.length; index++) {
    const report = reportNodes[index];

    // New page for each additional agency.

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

    // Cover title.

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

    // Main report.

    for (const child of [...report.children]) {
      if (
        child !== cover &&
        child.tagName.toLowerCase() !== "footer"
      ) {
        await walk(child, content);
      }
    }

    // Existing report footer text, if present.

    const reportFooter =
      report.querySelector("footer")?.innerText;

    if (reportFooter) {
      content.push(paragraph(reportFooter));
    }
  }


  /* -------------------------------------------------------
     CREATE WORD DOCUMENT
  ------------------------------------------------------- */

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
            size: 24
          },

          paragraph: {
            alignment: "left",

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
            size: 32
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
            size: 24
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
            },

            // Start automatic page numbering at 1.
            pageNumbers: {
              start: 1
            }
          }
        },

        // IMPORTANT:
        // Footers belong here, as a sibling of properties.

        footers: {
          default: pageFooter
        },

        children: content
      }
    ]
  });

  return Packer.toBlob(document);
}


/* =========================================================
   11. DOWNLOAD WORD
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
