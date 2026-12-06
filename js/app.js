/**
 * App orchestration:
 * CSV import, agency filtering, report generation and export.
 */

import {
  setOutlierRecords,
  getAnalysisRecords,
  initialiseOutlierUI
} from "./outlier-ui.js";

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

import {
  renderReport
} from "./report-renderer.js";

import {
  exportReportsToDocx,
  createDocxBlob
} from "./docx-export.js";

const ALL = "__ALL__";

/**
 * Read the agency name from a participant record.
 */
function agencyOf(record) {
  const value = String(record.agency ?? "").trim();
  return value || "Unassigned";
}

/**
 * Return a de-duplicated list of agencies.
 */
function agencies(records) {
  const byKey = new Map();

  records.forEach(record => {
    const name = agencyOf(record)
      .replace(/\s+/g, " ")
      .trim();

    const key = name.toLocaleLowerCase();

    if (!byKey.has(key)) {
      byKey.set(key, name);
    }
  });

  return [...byKey.values()].sort((a, b) =>
    a.localeCompare(b)
  );
}

/**
 * Refresh the agency dropdown.
 */
function refreshAgencyPicker() {
  const records = readParticipants();
  const select = $("agencySelect");
  const previous = select.value;
  const names = agencies(records);

  select.replaceChildren(
    new Option("All agencies (combined)", ALL)
  );

  const counts = new Map();

  records.forEach(record => {
    const name = agencyOf(record);

    counts.set(
      name,
      (counts.get(name) || 0) + 1
    );
  });

  names.forEach(name => {
    select.add(
      new Option(
        `${name} (${counts.get(name) || 0})`,
        name
      )
    );
  });

  select.value = names.includes(previous)
    ? previous
    : ALL;

  $("datasetSummary").textContent =
    `${records.length.toLocaleString("en-SG")} imported rows · ${names.length} agencies`;

  return names;
}

/**
 * Return records for the selected agency.
 */
function selectedRecords(name = $("agencySelect").value) {
  // Retrieve records after applying outlier settings.
  const records = getAnalysisRecords();

  return name === ALL
    ? records
    : records.filter(record => agencyOf(record) === name);
}

/**
 * Collect report metadata and PSD benchmarks.
 */
function metadata(name) {
  return {
    company: name === ALL
      ? ($("company").value.trim() || "All agencies")
      : name,

    programme: $("programme").value.trim(),
    date: $("date").value,
    author: $("author").value.trim(),
    about: $("about").value.trim(),
    context: $("context").value.trim(),
    limits: $("limits").value.trim(),

    psd: {
      perHealth: Number($("psdHealth").value),
      perActive: Number($("psdActive").value),
      perSocial: Number($("psdSocial").value),
      perProductivity: Number($("psdProductivity").value),
      perLeadership: Number($("psdLeadership").value)
    }
  };
}

/**
 * Render a report for a given agency.
 */
function build(name = $("agencySelect").value) {
  const records = selectedRecords(name);

  if (!records.length) {
    $("overview").textContent =
      "Import a Tableau CSV or enter participant rows first.";

    return null;
  }

  renderReport(records, metadata(name));

  return $("report").cloneNode(true);
}

/**
 * Generate the currently selected report.
 */
function generate() {
  refreshAgencyPicker();

  return Boolean(build());
}

/**
 * Generate one report per agency.
 */
function allReports() {
  return agencies(readParticipants()).map(name => {
    build(name);
    return $("report").cloneNode(true);
  });
}

/**
 * Create a safe filename.
 */
function safeFile(value) {
  return String(value || "Agency")
    .replace(/[^a-z0-9_-]+/gi, "_")
    .replace(/^_|_$/g, "");
}

/**
 * Export report HTML.
 */
function downloadHTML(nodes, filename) {
  const css = document.querySelector(
    'link[rel="stylesheet"]'
  ).href;

  const html = `<!doctype html>
<html>
<head>
<meta charset="utf-8">
<title>AHE agency reports</title>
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
</html>`;

  downloadFile(
    filename,
    html,
    "text/html;charset=utf-8"
  );
}

initialiseOutlierUI();

/**
 * Set up page event listeners.
 */
function setup() {
  $("inputHeaders").innerHTML =
    FIELDS.map(field =>
      `<th>${escapeHTML(field.label)}</th>`
    ).join("") +
    "<th>Remove</th>";

  $("date").value = new Date()
    .toISOString()
    .slice(0, 10);

  createParticipantRow();

  /**
   * CSV file selection.
   */
  $("file").addEventListener("change", async event => {
    const file = event.target.files?.[0];

    if (!file) return;

    try {
      const result = await importCSV(file);

      $("datasetSummary").textContent =
        `${result.count.toLocaleString("en-SG")} source data rows detected. Review mapping and click Apply field mapping / import rows.`;

      $("generateAfterImport").disabled = true;

      console.log("CSV loaded; review the field mapping.");

    } catch (error) {
      alert(`CSV import failed: ${error.message}`);
    }

    event.target.value = "";
  });

  /**
   * Apply the CSV mapping.
   */
  $("applyMapping").addEventListener("click", () => {
    try {
      const count = applyCSVMapping();
      setOutlierRecords(readParticipants());
      const names = refreshAgencyPicker();

      $("generateAfterImport").disabled = count === 0;

      $("datasetSummary").textContent =
        `${count.toLocaleString("en-SG")} participant rows imported · ${names.length} agencies detected`;

      if (count > 0) {
        generate();

        $("generateAfterImport").scrollIntoView({
          behavior: "smooth",
          block: "nearest"
        });
      }

      alert(
        `${count.toLocaleString("en-SG")} rows imported. ${names.length} agencies detected.`
      );

    } catch (error) {
      alert(`Mapping could not be applied: ${error.message}`);
    }
  });

  /**
   * Generate after CSV import.
   */
  $("generateAfterImport").addEventListener("click", () => {
    refreshAgencyPicker();

    if (generate()) {
      $("report").scrollIntoView({
        behavior: "smooth",
        block: "start"
      });
    }
  });

  /**
   * Load sample data.
   */
  $("sample").addEventListener("click", () => {
    loadSample();
    setOutlierRecords(readParticipants());
    refreshAgencyPicker();

    $("generateAfterImport").disabled = false;

    generate();
  });

  /**
   * Download CSV mapping template.
   */
  $("template").addEventListener("click", () => {
    downloadFile(
      "AHE_Tableau_Field_Mapping_Template.csv",
      csvTemplate(),
      "text/csv;charset=utf-8"
    );
  });

  /**
   * Agency selection and report refresh.
   */
  $("agencySelect").addEventListener("change", generate);
  $("build").addEventListener("click", generate);

  /**
   * Export selected agency to Word.
   */
  $("word").addEventListener("click", async () => {
    if (!build()) return;

    try {
      const name = $("agencySelect").value === ALL
        ? ($("company").value || "All_Agencies")
        : $("agencySelect").value;

      await exportReportsToDocx(
        [$("report")],
        `${safeFile(name)}_AHE_Report.docx`
      );

    } catch (error) {
      alert(`Word export failed: ${error.message}`);
    }
  });

  /**
   * Export separate Word documents for all agencies.
   */
  $("wordAll").addEventListener("click", async () => {
    if (!readParticipants().length) {
      alert("Import or map the CSV first.");
      return;
    }

    if (!window.JSZip) {
      alert("ZIP library did not load. Check your internet connection.");
      return;
    }

    try {
      const zip = new JSZip();

      for (const name of agencies(readParticipants())) {
        renderReport(
          selectedRecords(name),
          metadata(name)
        );

        const node = $("report").cloneNode(true);
        const blob = await createDocxBlob([node]);

        zip.file(
          `${safeFile(name)}_AHE_Report.docx`,
          blob
        );
      }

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
      alert(
        `Separate agency Word export failed: ${error.message}`
      );
    }
  });

  /**
   * Print or save as PDF.
   */
  $("pdf").addEventListener("click", () => {
    if (generate()) {
      window.print();
    }
  });

  /**
   * Export selected agency as HTML.
   */
  $("html").addEventListener("click", () => {
    const node = build();

    if (node) {
      downloadHTML(
        [node],
        "AHE_Agency_Report.html"
      );
    }
  });

  /**
   * Export all agencies as HTML.
   */
  $("htmlAll").addEventListener("click", () => {
    if (!readParticipants().length) {
      alert("Import the CSV first.");
      return;
    }

    downloadHTML(
      allReports(),
      "AHE_All_Agency_Reports.html"
    );

    generate();
  });
}

/**
 * Initialise the application.
 */
setup();
refreshAgencyPicker();
