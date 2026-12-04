/**
 * AHE Corporate Health & Fitness Report Generator
 *
 * Word export:
 * - A4 page layout
 * - Aptos font
 * - Wrapped table text
 * - Repeating table headers
 * - Aspect-ratio-preserving chart images
 * - Chart legends and captions
 */

const D = () => window.docx;

/**
 * Create a standard Word paragraph.
 */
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

/**
 * Convert an SVG chart into a PNG image for Word.
 */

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

  // Explicit SVG dimensions.
  clone.setAttribute("xmlns", "http://www.w3.org/2000/svg");
  clone.setAttribute("width", width);
  clone.setAttribute("height", height);

  // Explicit white background.
  const background = document.createElementNS(
    "http://www.w3.org/2000/svg",
    "rect"
  );

  background.setAttribute("x", "0");
  background.setAttribute("y", "0");
  background.setAttribute("width", "100%");
  background.setAttribute("height", "100%");
  background.setAttribute("fill", "#ffffff");

  clone.insertBefore(background, clone.firstChild);

  // Copy computed SVG styles into inline attributes.
  const originalElements = [
    svg,
    ...svg.querySelectorAll("*")
  ];

  const clonedElements = [
    clone,
    ...clone.querySelectorAll("*")
  ];

  const styleProperties = [
    "fill",
    "stroke",
    "stroke-width",
    "font-family",
    "font-size",
    "font-weight",
    "text-anchor",
    "opacity"
  ];

  originalElements.forEach((original, index) => {
    const target = clonedElements[index];

    if (!target) return;

    const computed = window.getComputedStyle(original);

    styleProperties.forEach(property => {
      const value = computed.getPropertyValue(property);

      if (value) {
        target.setAttribute(property, value);
      }
    });

    // Explicit fallback for empty bar backgrounds.
    if (
      original.classList.contains("bar-bg")
    ) {
      target.setAttribute("fill", "#edf2f6");
      target.setAttribute("stroke", "#dce4eb");
    }
  });

  const xml = new XMLSerializer().serializeToString(clone);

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

    const targetWidth = 2200;

    const targetHeight = Math.round(
      targetWidth * height / width
    );

    const canvas = document.createElement("canvas");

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


/**
 * Convert an HTML table into a Word table.
 */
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

  if (!sourceRows.length) {
    return null;
  }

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


/**
 * Convert HTML headings into Word heading styles.
 */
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



function toWordHexColor(value, fallback = "66798A") {
  if (!value) return fallback;

  const text = String(value).trim();

  // #RRGGBB or RRGGBB
  const hex = text.match(/^#?([0-9a-f]{6})$/i);

  if (hex) return hex[1].toUpperCase();

  // rgb(r, g, b) or rgba(r, g, b, a)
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


/**
 * Recursively convert report HTML into Word content.
 */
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

  /*
   * Headings
   */
  if (/^h[1-5]$/.test(tag)) {
    blocks.push(headingParagraph(node));
    return;
  }

  /*
   * SVG chart images
   */
  if (tag === "svg") {
    try {
      const png = await svgToPng(node);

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

  /*
   * HTML tables
   */
  if (tag === "table") {
    blocks.push(wordTable(node));
    return;
  }

  /*
   * Report sections
   */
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

  /*
   * Paragraphs and list items
   */
  if (
    tag === "p" ||
    tag === "li" ||
    tag === "small" ||
    tag === "figcaption"
  ) {
    const text = node.innerText?.trim();

    if (text) {
      blocks.push(
        paragraph(
          text,
          tag === "li"
            ? { bullet: { level: 0 } }
            : {}
        )
      );
    }

    return;
  }



/*
 * Chart legends
 */
if (node.classList.contains("legend")) {
  const {
    Paragraph,
    TextRun
  } = D();

  const legendItems = [
    ...node.querySelectorAll("span")
  ];

  const runs = [];

  legendItems.forEach((item, index) => {
    const marker = item.querySelector("i");

    const rawColour =
      marker
        ? window.getComputedStyle(marker).backgroundColor
        : null;

    const colour = toWordHexColor(
      rawColour,
      "66798A"
    );

    const label = item.innerText
      .replace(/\s+/g, " ")
      .trim();

    if (!label) return;

    if (runs.length > 0) {
      runs.push(
        new TextRun({ text: "     " })
      );
    }

    runs.push(
      new TextRun({
        text: "■ ",
        color: colour,
        bold: true,
        size: 20
      })
    );

    runs.push(
      new TextRun({
        text: label,
        color: "34495E",
        size: 18
      })
    );
  });

  if (runs.length) {
    blocks.push(
      new Paragraph({
        alignment: "center",
        spacing: {
          before: 80,
          after: 160
        },
        children: runs
      })
    );
  }

  return;
}



  /*
   * Figure captions
   */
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

  /*
   * Continue through other containers.
   */
  for (const child of [...node.children]) {
    await walk(child, blocks);
  }
}

/**
 * Create a DOCX Blob from one or more report elements.
 */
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

    /*
     * Start each additional report on a new page.
     */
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

    /*
     * Cover title
     */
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
        content.push(
          paragraph(meta)
        );
      }
    }

    /*
     * Main report sections
     */
    for (const child of [...report.children]) {
      if (
        child !== cover &&
        child.tagName.toLowerCase() !== "footer"
      ) {
        await walk(child, content);
      }
    }

    /*
     * Footer
     */
    const footer =
      report.querySelector("footer")?.innerText;

    if (footer) {
      content.push(
        paragraph(footer)
      );
    }
  }

  /*
   * Create the Word document.
   */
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

/**
 * Download a Word document.
 */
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
