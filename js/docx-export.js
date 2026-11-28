
/**
 * DOCX Export
 *
 * Features:
 * - Readable A4 page layout
 * - Wrapped table text
 * - Repeatable table headers
 * - Aspect-safe chart images
 * - Separate page for each agency report
 * - Cover page title and report metadata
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
      line: 300
    },

    ...options,

    children: [
      new TextRun({
        text: String(text ?? "").replace(/\u00a0/g, " "),
        breakLine: false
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

    const canvas = document.createElement("canvas");

    canvas.width = 1600;
    canvas.height = Math.round(
      1600 * height / width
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
      data: canvas
        .toDataURL("image/png")
        .split(",")[1],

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
        const cellText = (
          cell.innerText || ""
        )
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
                  text: cellText,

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
   4. WALK THROUGH REPORT HTML
========================================================= */

async function walk(node, blocks) {
  const {
    Paragraph,
    TextRun,
    HeadingLevel,
    ImageRun
  } = D();

  if (node.nodeType !== 1) {
    return;
  }

  const tag = node.tagName.toLowerCase();


  /* -------------------------------------------------------
     HEADINGS
  ------------------------------------------------------- */

  if (/^h[1-5]$/.test(tag)) {
    const level =
      tag === "h1"
        ? HeadingLevel.HEADING_1
        : tag === "h2"
          ? HeadingLevel.HEADING_2
          : tag === "h3"
            ? HeadingLevel.HEADING_3
            : HeadingLevel.HEADING_4;

    blocks.push(
      new Paragraph({
        heading: level,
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

            size:
              tag === "h1"
                ? 30
                : tag === "h2"
                  ? 26
                  : tag === "h3"
                    ? 22
                    : 20
          })
        ]
      })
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

      const scale = Math.min(
        (6.35 * 96) / png.width,
        (5.9 * 96) / png.height
      );

      const imageWidth = png.width * scale;
      const imageHeight = png.height * scale;

      blocks.push(
        new Paragraph({
          alignment: "center",

          spacing: {
            before: 90,
            after: 90
          },

          children: [
            new ImageRun({
              data: bytes,

              transformation: {
                width: imageWidth,
                height: imageHeight
              }
            })
          ]
        })
      );

    } catch (error) {
      console.warn(
        "Unable to convert chart to Word image:",
        error
      );

      blocks.push(
        paragraph(
          "Chart image could not be rendered in Word; see the accompanying exact data table."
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
    const heading = node.querySelector(
      ":scope > h3"
    );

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


  /* -------------------------------------------------------
     LEGENDS
  ------------------------------------------------------- */

  if (
    tag === "div" &&
    node.classList.contains("legend")
  ) {
    const text = node.innerText?.trim();

    if (text) {
      blocks.push(paragraph(text));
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
   5. CREATE DOCX BLOB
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

  for (let i = 0; i < reportNodes.length; i++) {
    const report = reportNodes[i];


    /* -----------------------------------------------------
       PAGE BREAK BETWEEN AGENCIES
    ----------------------------------------------------- */

    if (i) {
      content.push(
        new Paragraph({
          pageBreakBefore: true,

          children: [
            new TextRun({
              text:
                report.querySelector("#outCompany")
                  ?.innerText ||
                `Agency ${i + 1}`,

              bold: true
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

          spacing: {
            after: 140
          },

          children: [
            new TextRun({
              text:
                cover.querySelector("#outCompany")
                  ?.innerText ||
                "AHE Corporate Health & Fitness Report",

              bold: true,
              color: "073B68",
              size: 34
            })
          ]
        })
      );

      const meta = cover.querySelector(
        "#outMeta"
      )?.innerText;

      if (meta) {
        content.push(paragraph(meta));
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

    const footer = report.querySelector(
      "footer"
    )?.innerText;

    if (footer) {
      content.push(paragraph(footer));
    }
  }


  /* =======================================================
     6. WORD DOCUMENT SETTINGS
  ======================================================= */

  const doc = new Document({
    creator: "AHE Corporate Report Generator",

    title:
      "AHE Corporate Health & Fitness Report",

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


  /* -------------------------------------------------------
     RETURN DOCX BLOB
  ------------------------------------------------------- */

  return Packer.toBlob(doc);
}


/* =========================================================
   7. EXPORT REPORTS TO DOCX
========================================================= */

export async function exportReportsToDocx(
  reportNodes,
  filename
) {
  const blob = await createDocxBlob(
    reportNodes
  );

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
