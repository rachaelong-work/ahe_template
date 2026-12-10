/** Shared formatting and HTML/SVG helpers for report modules. */
import { $, escapeHTML } from "../utils.js";

export const esc = escapeHTML;

export const C = {
  navy: "#073b68",
  blue: "#286c9f",
  green: "#39a96b",
  yellow: "#e6b83f",
  red: "#d83b36",
  orange: "#e87525",
  female: "#d66b9b",
  male: "#286c9f",
  muted: "#66798a"
};

export const fmt = (value, decimals = 1) =>
  value == null || !Number.isFinite(Number(value))
    ? "—"
    : Number(value).toLocaleString("en-SG", {
        minimumFractionDigits: decimals,
        maximumFractionDigits: decimals
      });

export const pct = (count, total) =>
  total ? `${fmt(count / total * 100)}%` : "—";

export function tableCaption(number, title) {
  return `
    <h4 class="table-caption">
      Table ${number}. ${esc(title)}
    </h4>
  `;
}

/* Add sample size to figure titles. */
export function titleWithN(title, n) {
  return `${title} (n=${Number(n).toLocaleString("en-SG")})`;
}


/* =========================================================
   2. HTML HELPERS
========================================================= */

export function put(id, html) {
  const el = $(id);
  if (el) el.innerHTML = html;
}

export function putText(id, value) {
  const el = $(id);
  if (el) el.textContent = value ?? "";
}

export function empty(title) {
  return `
    <figure class="figure">
      <figcaption class="figure-title">${esc(title)}</figcaption>
      <p class="hint">
        No valid responses for this measure in the selected dataset.
      </p>
    </figure>
  `;
}

export function figure(title, content, note = "") {
  return `
    <figure class="figure">
      <figcaption class="figure-title">${esc(title)}</figcaption>
      ${content}
      ${note ? `<p class="figure-note">${esc(note)}</p>` : ""}
    </figure>
  `;
}



/* =========================================================
   SVG LEGEND HELPER
   Legends are embedded inside chart SVGs so that
   Word exports the chart and legend as one image.
========================================================= */

export function svgLegend(items, options = {}) {
  const {
    width = 940,
    x = 30,
    y = 0,
    fontSize = 15,
    itemHeight = 28,
    markerSize = 13,
    gap = 24
  } = options;

  const validItems = items.filter(item => item.label);

  let currentX = x;
  let currentY = y;

  const elements = [];

  validItems.forEach(item => {
    const label = String(item.label);

    const itemWidth =
      markerSize + 9 + label.length * fontSize * 0.56 + gap;

    if (currentX + itemWidth > width - 20) {
      currentX = x;
      currentY += itemHeight;
    }

    elements.push(`
      <rect
        x="${currentX}"
        y="${currentY}"
        width="${markerSize}"
        height="${markerSize}"
        rx="3"
        fill="${item.color}"
      />

      <text
        x="${currentX + markerSize + 8}"
        y="${currentY + markerSize - 1}"
        fill="#34495e"
        font-family="Arial, sans-serif"
        font-size="${fontSize}"
      >${esc(label)}</text>
    `);

    currentX += itemWidth;
  });

  const rows = validItems.length
    ? Math.floor((currentY - y) / itemHeight) + 1
    : 0;

  return {
    markup: elements.join(""),
    height: rows * itemHeight
  };
}



export function table(headers, rows) {
  return `
    <div class="table-wrap">
      <table class="report-table">
        <thead>
          <tr>
            ${headers.map(x => `<th>${esc(x)}</th>`).join("")}
          </tr>
        </thead>
        <tbody>
          ${rows.map(row => `
            <tr>
              ${row.map((x, i) =>
                i === 0 ? `<th>${x}</th>` : `<td>${x}</td>`
              ).join("")}
            </tr>
          `).join("")}
        </tbody>
      </table>
    </div>
  `;
}
