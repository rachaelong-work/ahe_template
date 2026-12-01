
import { $, downloadFile, escapeHTML, slugify } from "./utils.js";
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
let importedRecords = [];
let currentRecords = [];
let currentAgency = ALL;

function agencyOf(record) {
  return String(record.agency ?? "").trim() || "Unassigned";
}

function getMeta(companyOverride) {
  const psd = {
    perHealth: Number($("psdHealth").value),
    perActive: Number($("psdActive").value),
    perSocial: Number($("psdSocial").value),
    perProductivity: Number($("psdProductivity").value),
    perLeadership: Number($("psdLeadership").value)
  };

  return {
    company: companyOverride || $("company").value.trim() || "Agency",
    date: $("date").value,
    programme: $("programme").value.trim() || "AHE assessment",
    author: $("author").value.trim(),
    about: $("about").value.trim(),
    context: $("context").value.trim(),
    limits: $("limits").value.trim(),
    psd
  };
}

function getAgencies(records) {
  const names = new Map();

  records.forEach(record => {
    const name = agencyOf(record).replace(/\s+/g, " ").trim();
    const key = name.toLocaleLowerCase();

    if (!names.has(key)) names.set(key, name);
  });

  return [...names.values()].sort((a, b) => a.localeCompare(b));
}

function refreshAgencyPicker() {
  const select = $("agencySelect");
  const previous = select.value;
  const agencies = getAgencies(importedRecords);
  const fragment = document.createDocumentFragment();

  fragment.append(new Option("All agencies (combined)", ALL));

  agencies.forEach(name => {
    const count = importedRecords.filter(
      record => agencyOf(record) === name
    ).length;

    fragment.append(new Option(`${name} (${count})`, name));
  });

  select.replaceChildren(fragment);

  if (agencies.includes(previous)) {
    select.value = previous;
  } else {
    select.value = ALL;
  }

  $("datasetSummary").textContent =
    `${importedRecords.length.toLocaleString("en-SG")} imported rows · ${agencies.length} agencies detected`;
}

function selectedRecords() {
  const selected = $("agencySelect").value;

  if (selected === ALL) {
    currentAgency = ALL;
    currentRecords = importedRecords;
    return currentRecords;
  }

  currentAgency = selected;

  currentRecords = importedRecords.filter(
    record => agencyOf(record) === selected
  );

  return currentRecords;
}

function generateSelectedReport() {
  const records = selectedRecords();

  if (!records.length) {
    alert("There are no participant records for this selection.");
    return;
  }

  const agency = currentAgency === ALL
    ? "All agencies (combined)"
    : currentAgency;

  $("company").value = agency;

  renderReport(records, getMeta(agency));

  $("report").scrollIntoView({
    behavior: "smooth",
    block: "start"
  });
}

async function handleCSVFile(file) {
  if (!file) return;

  try {
    await importCSV(file);
    $("columnMapping").hidden = false;
  } catch (error) {
    console.error(error);
    alert(`Unable to read CSV: ${error.message}`);
  }
}

function applyMappingAndImport() {
  try {
    const count = applyCSVMapping();

    importedRecords = readParticipants();

    refreshAgencyPicker();

    $("datasetSummary").textContent =
      `${count.toLocaleString("en-SG")} imported rows · ${getAgencies(importedRecords).length} agencies detected`;

    alert("CSV data imported successfully. Select an agency and generate the report.");
  } catch (error) {
    console.error(error);
    alert(`Unable to apply mapping: ${error.message}`);
  }
}

function downloadSelectedWord() {
  if (!currentRecords.length) {
    generateSelectedReport();
  }

  if (!currentRecords.length) return;

  const company = currentAgency === ALL
    ? "All-Agencies"
    : currentAgency;

  exportReportsToDocx(
    [$("report")],
    `${slugify(company)}-AHE-Report.docx`
  );
}

async function downloadAllAgencyReports() {
  if (!importedRecords.length) {
    alert("Please import the CSV first.");
    return;
  }

  if (!window.JSZip) {
    alert("ZIP library did not load. Check your internet connection.");
    return;
  }

  const zip = new JSZip();
  const agencies = getAgencies(importedRecords);

  for (const agency of agencies) {
    const records = importedRecords.filter(
      record => agencyOf(record) === agency
    );

    renderReport(records, getMeta(agency));

    const blob = await createDocxBlob([$("report")]);

    zip.file(
      `${slugify(agency)}-AHE-Report.docx`,
      blob
    );
  }

  const result = await zip.generateAsync({ type: "blob" });

  downloadFile(
    result,
    "AHE-Reports-All-Agencies.zip",
    "application/zip"
  );

  generateSelectedReport();
}

function exportCurrentHTML() {
  const report = $("report").outerHTML;
  const css = [...document.styleSheets]
    .map(sheet => {
      try {
        return [...sheet.cssRules].map(rule => rule.cssText).join("\n");
      } catch {
        return "";
      }
    })
    .join("\n");

  const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>AHE Corporate Health & Fitness Report</title>
<style>${css}</style>
</head>
<body>${report}</body>
</html>`;

  downloadFile(
    html,
    `${slugify(currentAgency)}-AHE-Report.html`,
    "text/html;charset=utf-8"
  );
}

function exportAllHTML() {
  const agencies = getAgencies(importedRecords);

  if (!agencies.length) {
    alert("Please import the CSV first.");
    return;
  }

  agencies.forEach(agency => {
    const records = importedRecords.filter(
      record => agencyOf(record) === agency
    );

    renderReport(records, getMeta(agency));

    const report = $("report").outerHTML;

    const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<link rel="stylesheet" href="css/styles.css">
<title>${escapeHTML(agency)} AHE Report</title>
</head>
<body>${report}</body>
</html>`;

    downloadFile(
      html,
      `${slugify(agency)}-AHE-Report.html`,
      "text/html;charset=utf-8"
    );
  });

  generateSelectedReport();
}

function setupEvents() {
  $("file").addEventListener("change", event => {
    handleCSVFile(event.target.files[0]);
  });

  $("applyMapping").addEventListener("click", applyMappingAndImport);

  $("generateAfterImport").addEventListener("click", generateSelectedReport);
  $("build").addEventListener("click", generateSelectedReport);

  $("agencySelect").addEventListener("change", generateSelectedReport);

  $("word").addEventListener("click", downloadSelectedWord);
  $("wordAll").addEventListener("click", downloadAllAgencyReports);

  $("pdf").addEventListener("click", () => window.print());
  $("html").addEventListener("click", exportCurrentHTML);
  $("htmlAll").addEventListener("click", exportAllHTML);

  $("template").addEventListener("click", () => {
    downloadFile(
      csvTemplate(),
      "AHE-CSV-Field-Mapping-Template.csv",
      "text/csv;charset=utf-8"
    );
  });

  $("sample").addEventListener("click", () => {
    importedRecords = loadSample();
    refreshAgencyPicker();
    generateSelectedReport();
  });
}

function initialise() {
  setupEvents();

  if ($("inputTable")) {
    $("inputTable").querySelector("tbody").replaceChildren();
  }

  refreshAgencyPicker();
}

initialise();
