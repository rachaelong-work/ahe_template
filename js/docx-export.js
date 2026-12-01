
/**
 * DOCX export for the AHE Corporate Health & Fitness Report.
 *
 * Features:
 * - A4 portrait layout
 * - Readable Aptos typography
 * - Wrapped table text
 * - Repeating table headers
 * - Visible colour legends
 * - Aspect-safe chart images
 * - Separate page for each agency report
 */

const D = () => window.docx;


/* =========================================================
   1. PARAGRAPH HELPER
========================================================= */

function paragraph(text, options = {}) {
  const { Paragraph, TextRun } = D();

  return new Paragraph({
    spacing: {
      after: 100,
      line: 280
    },

    ...options,

    children: [
      new TextRun({
        text: String(text ?? "").replace(/\u00a0/g, " "),
        breakLine: false,
        size: 20
      })
    ]
  });
}


/* =========================================================
   2. CONVERT SVG CHART TO PNG
========================================================= */

async function svgToPng(svg) {
  const xml = new XMLSerializer().serializeToString(svg);

  const blob = new Blob(
    [xml],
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

    const viewBox = svg.viewBox?.baseVal;

    const width = viewBox?.width || image.width;
    const height = viewBox?.height || image.height;

    if (!width || !height) {
      throw new Error("SVG dimensions unavailable");
    }

    // High-resolution rasterisation while preserving aspect ratio.
    const canvas = document.createElement("canvas");

    canvas.width = 1800;
    canvas.height = Math.max(
      1,
      Math.round(1800 * height / width)
    );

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

    return {
      data: canvas.toDataURL("image/png").split(",")[1],
      width,
      height
    };

  } finally {
    URL.revokeObjectURL(url);
  }
}


/* =========================================================
   3. CONVERT HTML TABLE TO WORD TABLE
========================================================= */

function wordTable(table) {
  const {
    Table,
    TableRow,
    TableCell,
    Paragraph,
    TextRun,
    WidthType,
    ShadingType
  } = D();

  const sourceRows = [...table.rows];

  const columnCount = Math.max(
    1,
    sourceRows[0]?.cells.length || 1
  );

  const rows = sourceRows.map((row, rowIndex) => {
    return new TableRow({
      tableHeader: rowIndex === 0,
      cantSplit: true,

      children: [...row.cells].map(cell => {
        const text = (cell.innerText || "")
          .replace(/\s*\n\s*/g, " · ")
          .replace(/\s+/g, " ")
          .trim();

        return new TableCell({
          verticalAlign: "center",

          margins: {
            top: 70,
            bottom: 70,
            left: 85,
            right: 85
          },

          shading: rowIndex === 0
            ? {
                fill: "EAF4FB",
                type: ShadingType.CLEAR
              }
            : undefined,

          width: {
            size: Math.floor(100 / columnCount),
            type: WidthType.PERCENTAGE
          },

          children: [
            new Paragraph({
              spacing: {
                after: 20,
                line: 240
              },

              children: [
                new TextRun({
                  text,
                  bold:
                    rowIndex === 0 ||
                    cell.tagName === "TH",
                  size: 18
                })
              ]
            })
          ]
        });
      })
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
   4. HEADING HELPER
========================================================= */

function headingParagraph(text, level = 1) {
  const {
    Paragraph,
    TextRun,
    HeadingLevel
  } = D();

  const heading =
    level <= 1
      ? HeadingLevel.HEADING_1
      : level === 2
        ? HeadingLevel.HEADING_2
        : HeadingLevel.HEADING_3;

  return new Paragraph({
    heading,
    keepNext: true,

    spacing: {
      before: level === 1 ? 220 : 150,
      after: 80
    },

    children: [
      new TextRun({
        text: String(text || "").trim(),
        bold: true,
        color: level === 1 ? "073B68" : "176FA5",
        size:
          level === 1
            ? 26
            : level === 2
              ? 22
              : 20
      })
    ]
  });
}


/* =========================================================
   5. CONVERT LEGEND COLOUR TO HEX
========================================================= */

function getLegendColor(item) {
  const swatch = item.querySelector("i");

  let color = swatch?.style?.backgroundColor || "64788B";

  // Convert rgb(r, g, b) into hexadecimal.
  if (color.startsWith("rgb")) {
    const values = color
      .match(/\d+/g)
      ?.slice(0, 3)
      .map(Number);

    if (values?.length === 3) {
      color = values
        .map(value =>
          value.toString(16).padStart(2, "0")
        )
        .join("")
        .toUpperCase();
    } else {
      color = "64788B";
    }
  } else {
    color = color.replace("#", "").toUpperCase();
  }

  if (!/^[0-9A-F]{6}$/.test(color)) {
    return "64788B";
  }

  return color;
}


/* =========================================================
   6. CONVERT HTML CONTENT TO WORD ELEMENTS
========================================================= */

async function walk(node, blocks) {
  const {
    Paragraph,
    TextRun,
    ImageRun
  } = D();

  if (!node || node.nodeType !== 1) {
    return;
  }

  const tag = node.tagName.toLowerCase();


  /* -------------------------------------------------------
     HEADINGS
  ------------------------------------------------------- */

  if (/^h[1-5]$/.test(tag)) {
    blocks.push(
      headingParagraph(
        node.innerText,
        Number(tag.slice(1))
      )
    );

    return;
  }


  /* -------------------------------------------------------
     SVG CHARTS
  ------------------------------------------------------- */

  if (tag === "svg") {
    try {
      const png = await svgToPng(node);

      const bytes = Uint8Array.from(
        atob(png.data),
        character => character.charCodeAt(0)
      );

      // Approximate usable A4 content width.
      const maxWidth = 6.55 * 96;
      const maxHeight = 7.25 * 96;

      // Scale proportionally without distorting the chart.
      const scale = Math.min(
        maxWidth / png.width,
        maxHeight / png.height
      );

      blocks.push(
        new Paragraph({
          alignment: "center",
          keepNext: false,

          spacing: {
            before: 70,
            after: 70
          },

          children: [
            new ImageRun({
              data: bytes,

              transformation: {
                width: Math.max(1, png.width * scale),
                height: Math.max(1, png.height * scale)
              }
            })
          ]
        })
      );

    } catch (error) {
      console.warn(
        "Word chart conversion failed:",
        error
      );

      blocks.push(
        paragraph(
          "Chart image could not be rendered in Word. Refer to the figure's accompanying data table."
        )
      );
    }

    return;
  }


  /* -------------------------------------------------------
     TABLES
  ------------------------------------------------------- */

  if (tag === "table") {
    blocks.push(wordTable(node));
    return;
  }


  /* -------------------------------------------------------
     FIGURE CAPTIONS
  ------------------------------------------------------- */

  if (tag === "figcaption") {
    const text = node.innerText?.trim();

    if (text) {
      blocks.push(
        paragraph(text, {
          keepNext: true
        })
      );
    }

    return;
  }


  /* -------------------------------------------------------
     LEGENDS

     Each legend item is exported with:
     - A coloured square
     - Its corresponding label
     - Wrapping text
  ------------------------------------------------------- */

  if (
    tag === "div" &&
    node.classList.contains("legend")
  ) {
    const children = [
      new TextRun({
        text: "Legend: ",
        bold: true,
        size: 18,
        color: "34495E"
      })
    ];

    const items = [
      ...node.querySelectorAll("span")
    ];

    items.forEach((item, index) => {
      const label = item.innerText
        ?.replace(/\s+/g, " ")
        .trim();

      if (!label) return;

      const color = getLegendColor(item);

      if (index > 0) {
        children.push(
          new TextRun({
            text: "   |   ",
            size: 18,
            color: "8091A0"
          })
        );
      }

      // Coloured square representing the chart category.
      children.push(
        new TextRun({
          text: "■ ",
          bold: true,
          size: 18,
          color
        })
      );

      // Legend description.
      children.push(
        new TextRun({
          text: label,
          size: 18,
          color: "34495E"
        })
      );
    });

    if (items.length) {
      blocks.push(
        new Paragraph({
          spacing: {
            before: 40,
            after: 90,
            line: 260
          },

          children
        })
      );
    }

    return;
  }


  /* -------------------------------------------------------
     PARAGRAPHS AND LIST ITEMS
  ------------------------------------------------------- */

  if (
    tag === "p" ||
    tag === "li" ||
    tag === "small"
  ) {
    const text = node.innerText?.trim();

    if (text) {
      blocks.push(
        paragraph(
          text,

          tag === "li"
            ? {
                bullet: {
                  level: 0
                }
              }
            : {}
        )
      );
    }

    return;
  }


  /* -------------------------------------------------------
     REPORT SECTIONS
  ------------------------------------------------------- */

  if (
    tag === "section" &&
    node.classList.contains("reportsection")
  ) {
    const title = node.querySelector(
      ":scope > h3"
    );

    if (title) {
      blocks.push(
        headingParagraph(title.innerText, 1)
      );
    }

    for (const child of [...node.children]) {
      if (child !== title) {
        await walk(child, blocks);
      }
    }

    return;
  }


  /* -------------------------------------------------------
     RECURSIVE CHILDREN
  ------------------------------------------------------- */

  for (const child of [...node.children]) {
    await walk(child, blocks);
  }
}


/* =========================================================
   7. CREATE DOCX BLOB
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


  /* -------------------------------------------------------
     PROCESS EACH AGENCY REPORT
  ------------------------------------------------------- */

  for (
    let index = 0;
    index < reportNodes.length;
    index++
  ) {
    const report = reportNodes[index];

    const agencyName =
      report.querySelector("#outCompany")?.innerText ||
      `Agency ${index + 1}`;


    /* -----------------------------------------------------
       PAGE BREAK BETWEEN AGENCIES
    ----------------------------------------------------- */

    if (index > 0) {
      content.push(
        new Paragraph({
          pageBreakBefore: true,

          children: [
            new TextRun({
              text: agencyName,
              bold: true,
              size: 22
            })
          ]
        })
      );
    }


    /* -----------------------------------------------------
       COVER PAGE
    ----------------------------------------------------- */

    const cover = report.querySelector(".cover");

    if (cover) {
      content.push(
        new Paragraph({
          heading: HeadingLevel.TITLE,
          keepNext: true,

          spacing: {
            after: 140
          },

          children: [
            new TextRun({
              text:
                agencyName ||
                "AHE Corporate Health & Fitness Report",

              bold: true,
              color: "073B68",
              size: 32
            })
          ]
        })
      );

      const metadata = cover
        .querySelector("#outMeta")
        ?.innerText
        ?.trim();

      if (metadata) {
        content.push(paragraph(metadata));
      }
    }


    /* -----------------------------------------------------
       REPORT BODY
    ----------------------------------------------------- */

    for (const child of [...report.children]) {
      if (
        child !== cover &&
        child.tagName.toLowerCase() !== "footer"
      ) {
        await walk(child, content);
      }
    }


    /* -----------------------------------------------------
       FOOTER
    ----------------------------------------------------- */

    const footer = report
      .querySelector("footer")
      ?.innerText
      ?.trim();

    if (footer) {
      content.push(paragraph(footer));
    }
  }


  /* =======================================================
     8. WORD DOCUMENT SETTINGS
  ======================================================= */

  const doc = new Document({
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
              line: 280
            }
          }
        }
      },

      heading1: {
        run: {
          font: "Aptos",
          bold: true,
          color: "073B68",
          size: 28
        },

        paragraph: {
          spacing: {
            before: 240,
            after: 100,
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
            before: 180,
            after: 80,
            keepNext: true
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

  return Packer.toBlob(doc);
}


/* =========================================================
   9. DOWNLOAD WORD DOCUMENT
========================================================= */

export async function exportReportsToDocx(
  reportNodes,
  filename
) {
  const blob = await createDocxBlob(reportNodes);

  const url = URL.createObjectURL(blob);

  const link = document.createElement("a");

  link.href = url;
  link.download = filename;
  link.style.display = "none";

  document.body.append(link);

  link.click();

  link.remove();

  setTimeout(() => {
    URL.revokeObjectURL(url);
  }, 2000);
}
