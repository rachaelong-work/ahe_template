/** App orchestration: import, filtering, report and exports. */

import {
  $,
  downloadFile,
  escapeHTML
} from "./utils.js";

import {
  createParticipantRow,
  readParticipants,
  importCSV,
  applyCSVMapping,
  csvTemplate,
  loadSample,
  FIELDS
} from "./participant-data.js";

import { renderReport } from "./report-renderer.js";

import {
  exportReportsToDocx,
  createDocxBlob
} from "./docx-export.js";

const ALL = "__ALL__";

let reportIsCurrent = false;

function agencyOf(record) {
  return String(record.agency || "").trim() || "Unassigned";
}

function agencies(records) {
  return [...new Set(records.map(agencyOf))]
    .sort((a, b) => a.localeCompare(b));
}

function refreshAgencyPicker() {
  const records = readParticipants();
  const select = $("agencySelect");
  const previous = select.value;

  const counts = new Map();

  records.forEach(record => {
    const name = agencyOf(record);
    counts.set(name, (counts.get(name) || 0) + 1);
  });

  const names = [...counts.keys()]
    .sort((a, b) => a.localeCompare(b));

  select.replaceChildren(
    new Option("All agencies (combined)", ALL)
  );

  names.forEach(name => {
    select.add(
      new Option(`${name} (${counts.get(name)})`, name)
    );
  });

  select.value = names.includes(previous)
    ? previous
    : ALL;

  $("datasetSummary").textContent =
    `${records.length} imported rows · ${names.length} agencies detected`;

  return names;
}

function selectedRecords(name = $("agencySelect").value) {
  const records = readParticipants();

  return name === ALL
    ? records
    : records.filter(record => agencyOf(record) === name);
}

function metadata(name) {
  return {
    company: name === ALL
      ? "All agencies"
      : name,

    programme: "AHE assessment",
    date: $("date").value,
    author: "",

    about:
      "The Active Health Experience (AHE) assessment " +
      "provides insights into staff health indicators, " +
      "health behaviours, fitness performance and " +
      "perceptions of personal and workplace well-being.",

    context: $("reportNotes")?.value.trim() || "",
    limits: $("limits")?.value.trim() || "",

    psd: {
      perHealth: Number($("psdHealth").value),
      perActive: Number($("psdActive").value),
      perSocial: Number($("psdSocial").value),
      perProductivity: Number($("psdProductivity").value),
      perLeadership: Number($("psdLeadership").value)
    }
  };
}

function build(name = $("agencySelect").value) {
  const records = selectedRecords(name);

  if (!records.length) {
    $("overview").textContent =
      "Import a Tableau CSV or enter participant rows first.";

    reportIsCurrent = false;
    return null;
  }

  renderReport(records, metadata(name));
  reportIsCurrent = true;

  return $("report").cloneNode(true);
}

function generate() {
  return Boolean(build());
}

function safeFile(value) {
  return String(value || "Agency")
    .replace(/[^a-z0-9_-]+/gi, "_")
    .replace(/^_|_$/g, "");
}

function downloadHTML(nodes, filename) {
  const css = document.querySelector(
    'link[rel="stylesheet"]'
  ).href;

  const html = `
    <!doctype html>
    <html>
      <head>
        <meta charset="utf-8">
        <title>AHE agency report</title>
        <link rel="stylesheet" href="${css}">
        <style>
          .report {
            page-break-after: always;
          }
        </style>
      </head>
      <body>
        ${nodes.map(node => node.outerHTML).join("")}
      </body>
    </html>
  `;

  downloadFile(
    filename,
    html,
    "text/html;charset=utf-8"
  );
}

function setup() {
  $("inputHeaders").innerHTML =
    FIELDS.map(field =>
      `<th>${escapeHTML(field.label)}</th>`
    ).join("") +
    "<th>Remove</th>";

  if (!$("date").value) {
    $("date").value = new Date()
      .toISOString()
      .slice(0, 10);
  }

  createParticipantRow();

  $("file").addEventListener("change", async event => {
    const file = event.target.files?.[0];

    if (!file) return;

    try {
      const result = await importCSV(file);

      $("datasetSummary").textContent =
        `${result.count} source rows detected. ` +
        "Review the mapping, then click Apply field mapping / import rows.";

    } catch (error) {
      alert(`CSV import failed: ${error.message}`);
    }

    event.target.value = "";
  });

  $("applyMapping").addEventListener("click", () => {
    try {
      const count = applyCSVMapping();

      refreshAgencyPicker();
      generate();

      alert(
        `${count} participant rows imported.\n` +
        "Select an agency and generate the report."
      );
    } catch (error) {
      alert(`Mapping failed: ${error.message}`);
    }
  });

  $("sample").addEventListener("click", () => {
    loadSample();
    refreshAgencyPicker();
    generate();
  });

  $("template").addEventListener("click", () => {
    downloadFile(
      "AHE_Tableau_Field_Mapping_Template.csv",
      csvTemplate(),
      "text/csv;charset=utf-8"
    );
  });

  $("agencySelect").addEventListener("change", generate);
  $("build").addEventListener("click", generate);

  $("word").addEventListener("click", async () => {
    const report = build();

    if (!report) return;

    const button = $("word");
    const originalText = button.textContent;

    button.disabled = true;
    button.textContent = "Generating Word document...";

    try {
      const selectedAgency = $("agencySelect").value;

      const filename = selectedAgency === ALL
        ? "All_Agencies_AHE_Report.docx"
        : `${safeFile(selectedAgency)}_AHE_Report.docx`;

      await exportReportsToDocx([report], filename);

      button.textContent = "Word report generated";
    } catch (error) {
      console.error("DOCX export error:", error);

      alert(
        "Word export failed.\n\n" +
        error.message +
        "\n\nOpen the browser console for details."
      );

      button.textContent = "Word export failed";
    } finally {
      setTimeout(() => {
        button.disabled = false;
        button.textContent = originalText;
      }, 2000);
    }
  });

  $("wordAll").addEventListener("click", async () => {
    const records = readParticipants();

    if (!records.length) {
      alert("Import or map the CSV first.");
      return;
    }

    if (!window.JSZip) {
      alert("ZIP library did not load. Check your internet connection.");
      return;
    }

    const button = $("wordAll");
    const originalText = button.textContent;

    button.disabled = true;
    button.textContent = "Preparing agency reports...";

    try {
      const zip = new JSZip();
      const names = agencies(records);

      for (let index = 0; index < names.length; index++) {
        const name = names[index];

        button.textContent =
          `Generating ${index + 1} of ${names.length}...`;

        const agencyRecords = records.filter(
          record => agencyOf(record) === name
        );

        renderReport(agencyRecords, metadata(name));

        const node = $("report").cloneNode(true);
        const blob = await createDocxBlob([node]);

        zip.file(
          `${safeFile(name)}_AHE_Report.docx`,
          blob
        );
      }

      button.textContent = "Creating ZIP file...";

      const bundle = await zip.generateAsync({
        type: "blob"
      });

      downloadFile(
        "AHE_Separate_Agency_Word_Reports.zip",
        bundle,
        "application/zip"
      );

      generate();
    } catch (error) {
      console.error("Agency ZIP export error:", error);

      alert(
        "Separate agency Word export failed.\n\n" +
        error.message
      );
    } finally {
      button.disabled = false;
      button.textContent = originalText;
    }
  });

  $("pdf").addEventListener("click", () => {
    if (generate()) {
      window.print();
    }
  });

  $("html").addEventListener("click", () => {
    const report = build();

    if (report) {
      downloadHTML([report], "AHE_Agency_Report.html");
    }
  });

  $("htmlAll").addEventListener("click", () => {
    const records = readParticipants();

    if (!records.length) {
      alert("Import the CSV first.");
      return;
    }

    const names = agencies(records);
    const reports = [];

    names.forEach(name => {
      const agencyRecords = records.filter(
        record => agencyOf(record) === name
      );

      renderReport(agencyRecords, metadata(name));
      reports.push($("report").cloneNode(true));
    });

    downloadHTML(
      reports,
      "AHE_All_Agency_Reports.html"
    );

    generate();
  });
}

setup();
refreshAgencyPicker();
