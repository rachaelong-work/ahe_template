
/**
 * outlier-ui.js
 *
 * Agency-specific outlier detection and data cleaning.
 */

import {
  detectOutliers,
  cleanOutliers
} from "./outlier-detection.js";

const ALL = "__ALL__";

let sourceRecords = [];
let selectedAgency = ALL;

/**
 * Normalise agency names for comparison.
 */
function normaliseAgency(value) {
  return String(value ?? "Unassigned")
    .trim()
    .replace(/\s+/g, " ")
    .toLocaleLowerCase();
}

/**
 * Read the currently selected agency.
 */
function readSelectedAgency() {
  return document.getElementById("agencySelect")?.value ?? ALL;
}

/**
 * Filter records to the selected agency.
 *
 * The full source dataset remains unchanged.
 */
function getAgencyRecords() {
  if (selectedAgency === ALL) {
    return sourceRecords;
  }

  const selectedKey = normaliseAgency(selectedAgency);

  return sourceRecords.filter(record =>
    normaliseAgency(record.agency) === selectedKey
  );
}

/**
 * Update the agency used by outlier detection.
 */
export function setOutlierAgency(agency = ALL) {
  selectedAgency = agency || ALL;

  refreshOutlierDisplay();
}

/**
 * Synchronise the original participant records.
 */
export function setOutlierRecords(records = []) {
  sourceRecords = Array.isArray(records)
    ? records
    : [];

  selectedAgency = readSelectedAgency();

  refreshOutlierDisplay();
}

/**
 * Get the analysis records for the selected agency.
 *
 * Outliers are detected only after filtering by agency.
 */
export function getAnalysisRecords() {
  const records = getAgencyRecords();

  const mode = document.getElementById(
    "outlierMethod"
  )?.value ?? "both";

  const exclude = document.getElementById(
    "excludeOutliers"
  )?.checked ?? false;

  if (!exclude) {
    return records;
  }

  const flags = detectOutliers(records, mode);

  return cleanOutliers(records, flags);
}

/**
 * Refresh the outlier interface.
 */
export function refreshOutlierDisplay() {
  const mode = document.getElementById(
    "outlierMethod"
  )?.value ?? "both";

  const exclude = document.getElementById(
    "excludeOutliers"
  )?.checked ?? false;

  const records = getAgencyRecords();

  const flags = detectOutliers(records, mode);

  const agencyLabel = document.getElementById(
    "outlierAgencyLabel"
  );

  const count = document.getElementById(
    "outlierCount"
  );

  const excludedCount = document.getElementById(
    "excludedOutlierCount"
  );

  const tbody = document.getElementById(
    "outlierTableBody"
  );

  // Update selected agency label.
  if (agencyLabel) {
    agencyLabel.textContent =
      selectedAgency === ALL
        ? "All agencies (combined)"
        : selectedAgency;
  }

  // Update measurement counts.
  if (count) {
    count.textContent = flags.length;
  }

  if (excludedCount) {
    excludedCount.textContent = exclude
      ? flags.length
      : 0;
  }

  if (!tbody) return;

  tbody.replaceChildren();

  if (!sourceRecords.length) {
    const tr = document.createElement("tr");
    const td = document.createElement("td");

    td.colSpan = 6;
    td.textContent = "Import participant data to detect outliers.";

    tr.append(td);
    tbody.append(tr);
    return;
  }

  if (!records.length) {
    const tr = document.createElement("tr");
    const td = document.createElement("td");

    td.colSpan = 6;
    td.textContent = "No participants found for this agency.";

    tr.append(td);
    tbody.append(tr);
    return;
  }

  if (!flags.length) {
    const tr = document.createElement("tr");
    const td = document.createElement("td");

    td.colSpan = 6;
    td.textContent = "No outliers detected for this agency.";

    tr.append(td);
    tbody.append(tr);
    return;
  }

  flags.forEach(flag => {
    const tr = document.createElement("tr");

    const values = [
      flag.participantId,
      flag.agency,
      flag.label,
      flag.value,
      flag.type,
      flag.reason
    ];

    values.forEach(value => {
      const td = document.createElement("td");
      td.textContent = String(value ?? "");
      tr.append(td);
    });

    tbody.append(tr);
  });
}

/**
 * Initialise outlier controls.
 */
export function initialiseOutlierUI() {
  document.getElementById("outlierMethod")
    ?.addEventListener(
      "change",
      refreshOutlierDisplay
    );

  document.getElementById("excludeOutliers")
    ?.addEventListener(
      "change",
      refreshOutlierDisplay
    );

  document.getElementById("agencySelect")
    ?.addEventListener(
      "change",
      () => {
        setOutlierAgency(readSelectedAgency());
      }
    );

  selectedAgency = readSelectedAgency();

  refreshOutlierDisplay();
}
