
/**
 * AHE Corporate Health & Fitness Report Generator
 *
 * Main application orchestration:
 * - CSV import
 * - Participant management
 * - Agency selection and filtering
 * - Outlier detection integration
 * - Report generation
 * - Word, PDF and HTML exports
 */

/* =========================================================
   1. IMPORTS
========================================================= */
import {
  exportToPptx
} from "./pptx-export.js";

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
  getDuplicateRecords,
  getImportStats,
  FIELDS
} from "./participant-data.js";

import {
  renderReport
} from "./report/report-renderer.js";

import {
  exportReportsToDocx,
  createDocxBlob
} from "./docx-export.js";

import {
  setOutlierRecords,
  setOutlierAgency,
  getAnalysisRecords,
  initialiseOutlierUI
} from "./outlier-ui.js";

import {
  detectOutliers,
  cleanOutliers,
  downloadOutlierCSV
} from "./outlier-detection.js";

/* =========================================================
   2. CONSTANTS
========================================================= */

const ALL = "__ALL__";

/* =========================================================
   3. PARTICIPANT AND AGENCY HELPERS
========================================================= */

/**
 * Read the agency name from a participant record.
 */
function agencyOf(record) {
  const value = String(record.agency ?? "").trim();

  return value || "Unassigned";
}

/**
 * Return a de-duplicated list of agencies.
 *
 * Agency names are compared without case sensitivity.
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
 * Synchronise the latest participant records with
 * the outlier detection module.
 *
 * This also supports manually entered participant rows.
 */
function syncOutlierRecords() {
  const records = readParticipants();

  setOutlierRecords(records);

  return records;
}

/**
 * Refresh the agency dropdown.
 *
 * Agency counts are based on the imported participant
 * dataset before outlier measurements are excluded.
 *
 * Excluding an individual measurement must not remove
 * the participant from the agency headcount.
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
    `${records.length.toLocaleString("en-SG")} imported participants · ${names.length} agencies`;

  return names;
}

/**
 * Return records for the selected agency.
 *
 * Important:
 * 1. Synchronise participant records.
 * 2. Apply the outlier exclusion setting.
 * 3. Filter the cleaned records by agency.
 * Outlier detection is calculated independently
 * for the selected agency.
 */
function selectedRecords(
  name = $("agencySelect").value
) {
  // Synchronise the complete participant dataset.
  syncOutlierRecords();

  // Set the agency before calculating outliers.
  setOutlierAgency(name);

  // Return only this agency's cleaned records.
  return getAnalysisRecords();
}

/* =========================================================
   4. REPORT METADATA
========================================================= */

/**
 * Collect report metadata and PSD benchmarks.
 */
function metadata(name) {
  return {
    company: name === ALL
      ? (
          $("company").value.trim() ||
          "All agencies"
        )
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

      perProductivity: Number(
        $("psdProductivity").value
      ),

      perLeadership: Number(
        $("psdLeadership").value
      )
    }
  };
}

/* =========================================================
   5. REPORT GENERATION
========================================================= */

/**
 * Render a report for a given agency.
 *
 * The renderer receives the cleaned participant records.
 */

function build(name = $("agencySelect").value) {
  const records = selectedRecords(name);

  if (!records.length) {
    const summary = $("datasetSummary");

    if (summary) {
      summary.textContent =
        "No participant records available. Import a Tableau CSV or enter participant rows first.";
    }

    return null;
  }

  renderReport(
    records,
    metadata(name)
  );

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
 *
 * Each report uses the same outlier exclusion setting.
 */
function allReports() {
  const names = agencies(readParticipants());

  return names.map(name => {
    build(name);

    return $("report").cloneNode(true);
  });
}

/* =========================================================
   6. FILE EXPORT HELPERS
========================================================= */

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
  )?.href || "./styles.css";

  const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>AHE Agency Reports</title>

<link rel="stylesheet" href="${escapeHTML(css)}">

<style>
.report {
  page-break-after: always;
}

@media print {
  .report {
    page-break-after: always;
  }
}
</style>

</head>
<body>

${nodes.map(node => node.outerHTML).join("\n")}

</body>
</html>`;

  downloadFile(
    filename,
    html,
    "text/html;charset=utf-8"
  );
}


/**
 * Display duplicate participant records.
 */
function refreshDuplicateDisplay() {
  const allDuplicates = getDuplicateRecords();
  const stats = getImportStats();

  const selectedAgency = $("agencySelect")?.value || "__ALL__";

  const normalise = value =>
    String(value || "Unassigned").trim().toLowerCase();

  // Filter duplicate records according to the selected agency.
  const duplicates = selectedAgency === "__ALL__"
    ? allDuplicates
    : allDuplicates.filter(record =>
        normalise(record.agency) === normalise(selectedAgency)
      );

  // Count removed records for the selected agency.
  const removedDuplicates = duplicates.filter(record =>
    record.duplicateStatus.startsWith("Removed")
  );

  const button = $("showDuplicates");
  const tbody = $("duplicateTableBody");
  const removedCount = $("duplicateRemovedCount");
  const reviewCount = $("duplicateReviewCount");
  const agencyLabel = $("duplicateAgencyLabel");

  if (agencyLabel) {
    agencyLabel.textContent = selectedAgency === "__ALL__"
      ? "All agencies (duplicates checked separately)"
      : selectedAgency;
  }

  if (button) {
    button.textContent = `Show Duplicates (${removedDuplicates.length})`;
    button.disabled = removedDuplicates.length === 0;
  }

  if (removedCount) {
    removedCount.textContent =
      removedDuplicates.length.toLocaleString("en-SG");
  }

  if (reviewCount) {
    reviewCount.textContent =
      duplicates.length.toLocaleString("en-SG");
  }

  if (!tbody) return;

  tbody.replaceChildren();

  if (duplicates.length === 0) {
    const tr = document.createElement("tr");
    const td = document.createElement("td");

    td.colSpan = 5;
    td.textContent = selectedAgency === "__ALL__"
      ? "No duplicate records found."
      : `No duplicate records found for ${selectedAgency}.`;

    tr.appendChild(td);
    tbody.appendChild(tr);

    return;
  }

  const formatTimestamp = value => {
    if (!Number.isFinite(value)) return "Unavailable";

    return new Date(value).toLocaleString("en-SG", {
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit"
    });
  };

  duplicates.forEach(record => {
    const tr = document.createElement("tr");

    tr.className = record.duplicateStatus.startsWith("Kept")
      ? "status-kept"
      : "status-removed";

    const values = [
      record.workEmail,
      record.id,
      record.agency,
      formatTimestamp(record.assessmentTimestamp),
      record.duplicateStatus
    ];

    values.forEach(value => {
      const td = document.createElement("td");
      td.textContent = String(value ?? "");
      tr.appendChild(td);
    });

    tbody.appendChild(tr);
  });
}

/* =========================================================
   7. APPLICATION SETUP
========================================================= */

function setup() {

  /* -------------------------------------------------------
     7A. INITIALISE OUTLIER DETECTION
  ------------------------------------------------------- */

  initialiseOutlierUI();

  /*
   * Initialise with any records already available.
   */
  syncOutlierRecords();


/* -------------------------------------------------------
   OUTLIER CSV EXPORT
------------------------------------------------------- */

$("downloadOutlierCSV")
  ?.addEventListener("click", () => {

    try {
      // Always retrieve the original imported records.
      // Do not use selectedRecords(), because it may
      // return records with flagged measurements removed.
      const allRecords = readParticipants();

      if (!allRecords || allRecords.length === 0) {
        alert("Please import participant data first.");
        return;
      }

      // Apply the agency filter without applying
      // the outlier exclusion setting.
      const selectedAgency = $("agencySelect")?.value || ALL;

      const normalise = value =>
        String(value || "Unassigned")
          .trim()
          .toLowerCase();

      const records = selectedAgency === ALL
        ? allRecords
        : allRecords.filter(record =>
            normalise(record.agency) ===
            normalise(selectedAgency)
          );

      if (records.length === 0) {
        alert("No participant records found for this agency.");
        return;
      }

      const result = downloadOutlierCSV(
        records,
        "AHE_Out_of_Range_Measurements.csv"
      );

      if (!result.downloaded) {
        console.log("Outlier export diagnostic:", {
          totalRecords: records.length,
          selectedAgency,
          flaggedMeasurements: result.flaggedMeasurements,
          recordsChecked: records.slice(0, 3)
        });

        alert(
          "No measurements were found outside the accepted management ranges."
        );
        return;
      }

      alert(
        "Out-of-range CSV exported successfully.\n\n" +
        `Participants affected: ${result.totalParticipants}\n` +
        `Measurements outside range: ${result.flaggedMeasurements}`
      );

    } catch (error) {
      console.error("Outlier CSV export failed:", error);

      alert(
        "Unable to export the out-of-range CSV. Please check the console."
      );
    }
  });

  /* -------------------------------------------------------
     7B. INITIALISE PARTICIPANT TABLE
  ------------------------------------------------------- */

  $("inputHeaders").innerHTML =
    FIELDS.map(field =>
      `<th>${escapeHTML(field.label)}</th>`
    ).join("") +
    "<th>Remove</th>";

  $("date").value = new Date()
    .toISOString()
    .slice(0, 10);

  createParticipantRow();


  /* -------------------------------------------------------
     7C. CSV FILE SELECTION
  ------------------------------------------------------- */

  $("file").addEventListener(
    "change",
    async event => {
      const file = event.target.files?.[0];

      if (!file) return;

      try {
        const result = await importCSV(file);

        $("datasetSummary").textContent =
          `${result.count.toLocaleString("en-SG")} source data rows detected. Review the field mapping and click Apply field mapping / import rows.`;

        $("generateAfterImport").disabled = true;

        console.log(
          "CSV loaded successfully. Review the field mapping."
        );

      } catch (error) {
        console.error("CSV import failed:", error);

        alert(
          `CSV import failed: ${error.message}`
        );
      }

      event.target.value = "";
    }
  );


  /* -------------------------------------------------------
     7D. APPLY CSV FIELD MAPPING
  ------------------------------------------------------- */

  $("applyMapping").addEventListener(
    "click",
    () => {
      try {
        /*
         * Convert CSV rows into participant records.
         * Latest-timestamp deduplication occurs inside
         * applyCSVMapping() in participant-data.js.
         */
        const count = applyCSVMapping();
         refreshDuplicateDisplay();

        /*
         * Pass the deduplicated records to the
         * outlier detection module.
         */
        syncOutlierRecords();

        /*
         * Refresh agency selection.
         */
        const names = refreshAgencyPicker();

        $("generateAfterImport").disabled =
          count === 0;

        $("datasetSummary").textContent =
          `${count.toLocaleString("en-SG")} unique participants imported · ${names.length} agencies detected`;

        if (count > 0) {

          /*
           * Generate an initial report.
           * Outlier exclusion settings are applied.
           */
          generate();

          $("generateAfterImport").scrollIntoView({
            behavior: "smooth",
            block: "nearest"
          });
        }

        alert(
          `${count.toLocaleString("en-SG")} unique participants imported. ${names.length} agencies detected.`
        );

      } catch (error) {
        console.error(
          "Field mapping failed:",
          error
        );

        alert(
          `Mapping could not be applied: ${error.message}`
        );
      }
    }
  );


  /* -------------------------------------------------------
     7E. GENERATE REPORT AFTER CSV IMPORT
  ------------------------------------------------------- */

  $("generateAfterImport").addEventListener(
    "click",
    () => {
      refreshAgencyPicker();

      if (generate()) {
        $("report").scrollIntoView({
          behavior: "smooth",
          block: "start"
        });
      }
    }
  );


  /* -------------------------------------------------------
     7F. LOAD SAMPLE DATA
  ------------------------------------------------------- */

  $("sample").addEventListener(
    "click",
    () => {
      loadSample();
       refreshDuplicateDisplay();

      /*
       * Refresh outlier detection with sample records.
       */
      syncOutlierRecords();

      refreshAgencyPicker();

      $("generateAfterImport").disabled = false;

      generate();
    }
  );


  /* -------------------------------------------------------
     7G. DOWNLOAD CSV MAPPING TEMPLATE
  ------------------------------------------------------- */

  $("template").addEventListener(
    "click",
    () => {
      downloadFile(
        "AHE_Tableau_Field_Mapping_Template.csv",
        csvTemplate(),
        "text/csv;charset=utf-8"
      );
    }
  );


  /* -------------------------------------------------------
     7H. AGENCY SELECTION AND REPORT REFRESH
  ------------------------------------------------------- */

$("agencySelect").addEventListener(
  "change",
  () => {
    setOutlierAgency($("agencySelect").value);

    generate();
  }
);

  $("build").addEventListener(
    "click",
    generate
  );


  /* -------------------------------------------------------
     7I. EXPORT SELECTED AGENCY TO WORD
  ------------------------------------------------------- */

  $("word").addEventListener(
    "click",
    async () => {
      if (!build()) return;

      try {
        const name =
          $("agencySelect").value === ALL
            ? (
                $("company").value ||
                "All_Agencies"
              )
            : $("agencySelect").value;

        await exportReportsToDocx(
          [$("report")],
          `${safeFile(name)}_AHE_Report.docx`
        );

      } catch (error) {
        console.error("Word export failed:", error);

        alert(
          `Word export failed: ${error.message}`
        );
      }
    }
  );


  /* -------------------------------------------------------
     7J. EXPORT SEPARATE WORD DOCUMENTS FOR ALL AGENCIES
  ------------------------------------------------------- */

  $("wordAll").addEventListener(
    "click",
    async () => {
      const sourceRecords = readParticipants();

      if (!sourceRecords.length) {
        alert("Import or map the CSV first.");
        return;
      }

      if (!window.JSZip) {
        alert(
          "ZIP library did not load. Check your internet connection."
        );

        return;
      }

      try {
        const zip = new JSZip();

        const names = agencies(sourceRecords);

        for (const name of names) {

          /*
           * Get the cleaned records for this agency.
           */
          const records = selectedRecords(name);

          if (!records.length) {
            continue;
          }

          renderReport(
            records,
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

        /*
         * Restore the currently selected report.
         */
        generate();

      } catch (error) {
        console.error(
          "Separate agency Word export failed:",
          error
        );

        alert(
          `Separate agency Word export failed: ${error.message}`
        );
      }
    }
  );


  /* -------------------------------------------------------
     7K. PRINT / SAVE AS PDF
  ------------------------------------------------------- */

  $("pdf").addEventListener(
    "click",
    () => {
      if (generate()) {
        window.print();
      }
    }
  );


  /* -------------------------------------------------------
     7L. EXPORT SELECTED AGENCY AS HTML
  ------------------------------------------------------- */

  $("html").addEventListener(
    "click",
    () => {
      const node = build();

      if (node) {
        downloadHTML(
          [node],
          "AHE_Agency_Report.html"
        );
      }
    }
  );


  /* -------------------------------------------------------
     7M. EXPORT ALL AGENCIES AS HTML
  ------------------------------------------------------- */

  $("htmlAll").addEventListener(
    "click",
    () => {
      if (!readParticipants().length) {
        alert("Import the CSV first.");
        return;
      }

      const reports = allReports();

      if (!reports.length) {
        alert("No agency reports could be generated.");
        return;
      }

      downloadHTML(
        reports,
        "AHE_All_Agency_Reports.html"
      );

      /*
       * Restore the currently selected report.
       */
      generate();
    }
  );

/* -------------------------------------------------------
   DUPLICATE REVIEW BUTTONS
------------------------------------------------------- */

$("showDuplicates").addEventListener("click", () => {
  refreshDuplicateDisplay();


  $("duplicatePanel").hidden = false;

  $("duplicatePanel").scrollIntoView({
    behavior: "smooth",
    block: "nearest"
  });
});

$("closeDuplicates").addEventListener("click", () => {
  $("duplicatePanel").hidden = true;
});


/* =====================================================
   POWERPOINT EXPORT
===================================================== */

$("pptx").addEventListener("click", async () => {
  try {
    // Refresh the report before exporting.
    build();

    const report = $("report");

    const records = selectedRecords();

    if (!records || !records.length) {
      throw new Error(
        "No participant records are available for the selected agency."
      );
    }

    const selectedAgency = $("agencySelect").value;

    const reportMeta = metadata(selectedAgency);

    const agencyName =
      selectedAgency === ALL
        ? ($("company").value.trim() || "All_Agencies")
        : selectedAgency;

    const filename =
      `${safeFile(agencyName)}_AHE_Presentation.pptx`;

    await exportToPptx(
      records,
      reportMeta,
      report,
      filename
    );

  } catch (error) {
    console.error(
      "PowerPoint export error:",
      error
    );

    alert(
      `Unable to export PowerPoint: ${error.message}`
    );
  }
});
}

/* =========================================================
   8. INITIALISE APPLICATION
========================================================= */

setup();

refreshAgencyPicker();
refreshDuplicateDisplay();
generate();
