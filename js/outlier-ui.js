
import {
  detectOutliers,
  cleanOutliers
} from "./outlier-detection.js";

let sourceRecords = [];

export function setOutlierRecords(records = []) {
  sourceRecords = Array.isArray(records)
    ? records
    : [];

  refreshOutlierDisplay();
}

export function getAnalysisRecords() {
  const mode = document.getElementById(
    "outlierMethod"
  )?.value ?? "both";

  const exclude = document.getElementById(
    "excludeOutliers"
  )?.checked ?? false;

  if (!exclude) {
    return sourceRecords;
  }

  const flags = detectOutliers(sourceRecords, mode);

  return cleanOutliers(sourceRecords, flags);
}

export function refreshOutlierDisplay() {
  const mode = document.getElementById(
    "outlierMethod"
  )?.value ?? "both";

  const exclude = document.getElementById(
    "excludeOutliers"
  )?.checked ?? false;

  const flags = detectOutliers(sourceRecords, mode);

  const count = document.getElementById(
    "outlierCount"
  );

  const excludedCount = document.getElementById(
    "excludedOutlierCount"
  );

  const tbody = document.getElementById(
    "outlierTableBody"
  );

  if (count) count.textContent = flags.length;

  if (excludedCount) {
    excludedCount.textContent = exclude
      ? flags.length
      : 0;
  }

  if (!tbody) return;

  tbody.replaceChildren();

  if (!flags.length) {
    const tr = document.createElement("tr");
    const td = document.createElement("td");

    td.colSpan = 6;
    td.textContent = "No outliers detected.";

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

export function initialiseOutlierUI() {
  document.getElementById("outlierMethod")
    ?.addEventListener("change", refreshOutlierDisplay);

  document.getElementById("excludeOutliers")
    ?.addEventListener("change", refreshOutlierDisplay);
}
