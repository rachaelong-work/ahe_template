/** Word export with SVG charts converted to PNG. */

const D = () => window.docx;

async function svgPng(svg) {
  const xml = new XMLSerializer().serializeToString(svg);
  const blob = new Blob([xml], {
    type: "image/svg+xml;charset=utf-8"
  });

  const url = URL.createObjectURL(blob);

  try {
    const image = new Image();

    await new Promise((resolve, reject) => {
      image.onload = resolve;
      image.onerror = reject;
      image.src = url;
    });

    const canvas = document.createElement("canvas");
    canvas.width = 1300;
    canvas.height = Math.round(
      1300 * image.height / image.width
    );

    const context = canvas.getContext("2d");

    context.fillStyle = "#ffffff";
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(image, 0, 0, canvas.width, canvas.height);

    return canvas.toDataURL("image/png").split(",")[1];
  } finally {
    URL.revokeObjectURL(url);
  }
}

function tableToDocx(table) {
  const {
    Table,
    TableRow,
    TableCell,
    Paragraph,
    TextRun,
    WidthType
  } = D();

  const rows = [...table.rows].map((row, rowIndex) =>
    new TableRow({
      children: [...row.cells].map(cell =>
        new TableCell({
          children: [
            new Paragraph({
              children: [
                new TextRun({
                  text: cell.innerText.trim(),
                  bold: rowIndex === 0
                })
              ]
            })
          ],
          width: {
            size: 100 / row.cells.length,
            type: WidthType.PERCENTAGE
          }
        })
      )
    })
  );

  return new Table({
    rows,
    width: {
      size: 100,
      type: WidthType.PERCENTAGE
    }
  });
}

async function nodeToBlocks(node, blocks) {
  const {
    Paragraph,
    TextRun,
    HeadingLevel,
    ImageRun
  } = D();

  if (node.nodeType !== 1) return;

  const tag = node.tagName.toLowerCase();

  if (/^h[1-4]$/.test(tag)) {
    const level = tag === "h1"
      ? HeadingLevel.HEADING_1
      : tag === "h2"
        ? HeadingLevel.HEADING_2
        : HeadingLevel.HEADING_3;

    blocks.push(new Paragraph({
      heading: level,
      children: [
        new TextRun({
          text: node.innerText.trim(),
          bold: true
        })
      ]
    }));

    return;
  }

  if (tag === "svg") {
    try {
      const data = await svgPng(node);
      const bytes = Uint8Array.from(
        atob(data),
        char => char.charCodeAt(0)
      );

      const viewBox = node.viewBox.baseVal;
      const width = 520;
      const height = Math.min(
        280,
        width * viewBox.height / viewBox.width
      );

      blocks.push(new Paragraph({
        alignment: "center",
        children: [
          new ImageRun({
            data: bytes,
            transformation: { width, height }
          })
        ]
      }));
    } catch (error) {
      blocks.push(new Paragraph({
        children: [
          new TextRun({
            text: "[Chart could not be embedded]",
            italics: true
          })
        ]
      }));
    }

    return;
  }

  if (tag === "table") {
    blocks.push(tableToDocx(node));
    return;
  }

  if (["p", "li", "div", "span"].includes(tag)) {
    const text = node.innerText?.trim();

    if (text && !node.querySelector("svg,table")) {
      blocks.push(new Paragraph({
        children: [
          new TextRun({ text })
        ]
      }));

      return;
    }
  }

  if (
    tag === "section" &&
    node.classList.contains("reportsection")
  ) {
    blocks.push(new Paragraph({
      heading: HeadingLevel.HEADING_1,
      children: [
        new TextRun({
          text: node.querySelector("h3")?.innerText ||
            "Report section",
          bold: true
        })
      ]
    }));

    for (const child of [...node.children]) {
      if (child.tagName.toLowerCase() !== "h3") {
        await nodeToBlocks(child, blocks);
      }
    }

    return;
  }

  for (const child of [...node.children]) {
    await nodeToBlocks(child, blocks);
  }
}

export async function createDocxBlob(reportNodes) {
  if (!D()) {
    throw new Error(
      "Word export library did not load. Check your internet connection."
    );
  }

  const {
    Document,
    Packer,
    Paragraph,
    TextRun,
    HeadingLevel
  } = D();

  const blocks = [];

  for (let index = 0; index < reportNodes.length; index++) {
    const report = reportNodes[index];

    if (index > 0) {
      blocks.push(new Paragraph({
        pageBreakBefore: true,
        heading: HeadingLevel.HEADING_1,
        children: [
          new TextRun({
            text: report.querySelector("#outCompany")?.innerText ||
              `Agency ${index + 1}`
          })
        ]
      }));
    }

    await nodeToBlocks(report, blocks);
  }

  const document = new Document({
    creator: "AHE Corporate Report Generator",
    title: "AHE Corporate Health & Fitness Report",
    sections: [{ children: blocks }]
  });

  return Packer.toBlob(document);
}


export async function exportReportsToDocx(
  reportNodes,
  filename
) {
  if (!window.docx) {
    throw new Error(
      "The Word export library did not load. Please refresh the page."
    );
  }

  if (!reportNodes || reportNodes.length === 0) {
    throw new Error("There is no report to export.");
  }

  const blob = await createDocxBlob(reportNodes);

  if (!blob || blob.size === 0) {
    throw new Error("The Word document was generated empty.");
  }

  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");

  link.href = url;
  link.download = filename || "AHE_Report.docx";
  link.style.display = "none";

  document.body.appendChild(link);
  link.click();
  link.remove();

  // Give the browser time to begin downloading.
  setTimeout(() => {
    URL.revokeObjectURL(url);
  }, 10000);
}
