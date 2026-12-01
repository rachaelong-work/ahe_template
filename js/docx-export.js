
/**
 * DOCX export for the AHE Corporate Health & Fitness Report.
 * Optimised for readable A4 pages, wrapped tables, repeating headers,
 * visible figure legends and proportionally scaled chart images.
 */

const D = () => window.docx;

function paragraph(text, options = {}) {
  const { Paragraph, TextRun } = D();

  return new Paragraph({
    spacing: { after: 100, line: 280 },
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

async function svgToPng(svg) {
  const xml = new XMLSerializer().serializeToString(svg);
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

    const viewBox = svg.viewBox?.baseVal;
    const width = viewBox?.width || image.width;
    const height = viewBox?.height || image.height;

    if (!width || !height) {
      throw new Error("SVG dimensions unavailable");
    }

    const canvas = document.createElement("canvas");
    canvas.width = 2200;
    canvas.height = Math.max(
      1,
      Math.round(1800 * height / width)
    );

    const context = canvas.getContext("2d");
    context.fillStyle = "#ffffff";
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(image, 0, 0, canvas.width, canvas.height);

    return {
      data: canvas.toDataURL("image/png").split(",")[1],
      width,
      height
    };

  } finally {
    URL.revokeObjectURL(url);
  }
}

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

  const rows = sourceRows.map((row, rowIndex) =>
    new TableRow({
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
                  bold: rowIndex === 0 || cell.tagName === "TH",
                  size: 18
                })
              ]
            })
          ]
        });
      })
    })
  );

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
        size: level === 1 ? 26 : level === 2 ? 22 : 20
      })
    ]
  });
}

async function walk(node, blocks) {
  const { Paragraph, TextRun, ImageRun } = D();

  if (!node || node.nodeType !== 1) return;

  const tag = node.tagName.toLowerCase();

  if (/^h[1-5]$/.test(tag)) {
    blocks.push(
      headingParagraph(node.innerText, Number(tag.slice(1)))
    );
    return;
  }

  if (tag === "svg") {
    try {
      const png = await svgToPng(node);

      const bytes = Uint8Array.from(
        atob(png.data),
        c => c.charCodeAt(0)
      );

      const maxWidth = 6.55 * 96;
      const maxHeight = 7.25 * 96;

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
      console.warn("Word chart conversion failed:", error);

      blocks.push(
        paragraph(
          "Chart image could not be rendered in Word. Refer to the figure's accompanying data table."
        )
      );
    }

    return;
  }

  if (tag === "table") {
    blocks.push(wordTable(node));
    return;
  }

  if (tag === "figcaption") {
    const text = node.innerText?.trim();

    if (text) {
      blocks.push(paragraph(text, { keepNext: true }));
    }

    return;
  }

  if (tag === "div" && node.classList.contains("legend")) {
    const items = [...node.querySelectorAll("span")]
      .map(item => item.innerText?.replace(/\s+/g, " ").trim())
      .filter(Boolean);

    if (items.length) {
      const { Paragraph, TextRun } = D();

      blocks.push(
        new Paragraph({
          spacing: {
            before: 40,
            after: 90,
            line: 260
          },

          children: [
            new TextRun({
              text: "Legend: " + items.join("   |   "),
              size: 18,
              color: "34495E"
            })
          ]
        })
      );
    }

    return;
  }

  if (tag === "p" || tag === "li" || tag === "small") {
    const text = node.innerText?.trim();

    if (text) {
      blocks.push(
        paragraph(
          text,
          tag === "li" ? { bullet: { level: 0 } } : {}
        )
      );
    }

    return;
  }

  if (
    tag === "section" &&
    node.classList.contains("reportsection")
  ) {
    const title = node.querySelector(":scope > h3");

    if (title) {
      blocks.push(headingParagraph(title.innerText, 1));
    }

    for (const child of [...node.children]) {
      if (child !== title) {
        await walk(child, blocks);
      }
    }

    return;
  }

  for (const child of [...node.children]) {
    await walk(child, blocks);
  }
}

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

    const agencyName =
      report.querySelector("#outCompany")?.innerText ||
      `Agency ${index + 1}`;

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
              text: agencyName || "AHE Corporate Health & Fitness Report",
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

    for (const child of [...report.children]) {
      if (
        child !== cover &&
        child.tagName.toLowerCase() !== "footer"
      ) {
        await walk(child, content);
      }
    }

    const footer = report
      .querySelector("footer")
      ?.innerText
      ?.trim();

    if (footer) {
      content.push(paragraph(footer));
    }
  }

  const doc = new Document({
    creator: "AHE Corporate Report Generator",
    title: "AHE Corporate Health & Fitness Report",
    description: "Descriptive report generated from imported participant data",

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

    sections: [{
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
    }]
  });

  return Packer.toBlob(doc);
}

export async function exportReportsToDocx(reportNodes, filename) {
  const blob = await createDocxBlob(reportNodes);
  const url = URL.createObjectURL(blob);

  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.style.display = "none";

  document.body.append(link);
  link.click();
  link.remove();

  setTimeout(() => URL.revokeObjectURL(url), 2000);
}
