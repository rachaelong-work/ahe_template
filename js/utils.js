/** Shared utilities */

export const $ = id => document.getElementById(id);

export const formatNumber = (value, digits = 1) =>
  value == null || !Number.isFinite(Number(value))
    ? "Not available"
    : Number(value).toFixed(digits);

export function parseCSV(text) {
  text = String(text ?? "").replace(/^\uFEFF/, "");

  const firstLine = text.split(/\r?\n/, 1)[0] || "";

  const countOutsideQuotes = delimiter => {
    let count = 0;
    let quoted = false;

    for (let i = 0; i < firstLine.length; i++) {
      if (firstLine[i] === '"') {
        if (quoted && firstLine[i + 1] === '"') {
          i++;
        } else {
          quoted = !quoted;
        }
      } else if (firstLine[i] === delimiter && !quoted) {
        count++;
      }
    }

    return count;
  };

  const delimiter = [",", ";", "\t"]
    .sort((a, b) => countOutsideQuotes(b) - countOutsideQuotes(a))[0];

  const rows = [];
  let row = [];
  let cell = "";
  let quoted = false;

  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    const next = text[i + 1];

    if (char === '"' && quoted && next === '"') {
      cell += '"';
      i++;
    } else if (char === '"') {
      quoted = !quoted;
    } else if (char === delimiter && !quoted) {
      row.push(cell.trim());
      cell = "";
    } else if ((char === "\n" || char === "\r") && !quoted) {
      if (char === "\r" && next === "\n") i++;

      row.push(cell.trim());

      if (row.some(value => value !== "")) {
        rows.push(row);
      }

      row = [];
      cell = "";
    } else {
      cell += char;
    }
  }

  if (cell !== "" || row.length) {
    row.push(cell.trim());

    if (row.some(value => value !== "")) {
      rows.push(row);
    }
  }

  return rows;
}

export function downloadFile(filename, content, mimeType) {
  const blob = content instanceof Blob
    ? content
    : new Blob([content], { type: mimeType });

  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");

  link.href = url;
  link.download = filename;

  document.body.appendChild(link);
  link.click();
  link.remove();

  // Do not revoke the URL immediately.
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}

export function escapeHTML(value = "") {
  return String(value).replace(/[&<>"']/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  }[char]));
}
