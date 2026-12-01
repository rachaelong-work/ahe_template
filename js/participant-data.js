    })
    .filter(record =>
      record.id ||
      record.agency ||
      FIELDS.slice(5).some(field => record[field.id] != null)
    );
}

export function clearParticipants() {
  importedRecords = [];
  $("inputTable").querySelector("tbody").replaceChildren();
}

export async function importCSV(file) {
  const rows = parseCSV(await file.text());

  if (!rows.length) {
    throw new Error("The CSV file is empty.");
  }

  const headerIndex = findHeaderRow(rows);

  if (headerIndex >= rows.length - 1) {
    throw new Error(
      "Could not find a header row followed by participant records."
    );
  }

  rawHeaders = rows[headerIndex].map(value =>
    String(value ?? "")
      .replace(/^\uFEFF/, "")
      .trim()
  );

  // Header row Excel 5 -> data starts Excel row 6.
  rawRows = rows
    .slice(headerIndex + 1)
    .filter(row =>
      row.some(value => String(value ?? "").trim() !== "")
    );

  renderMapping(rawHeaders);

  return {
    count: rawRows.length,
    headers: rawHeaders
  };
}

export function applyCSVMapping() {
  importedRecords = convertRows();

  // Keep thousands of imported records in memory, not as HTML input elements.
  $("inputTable").querySelector("tbody").replaceChildren();

  return importedRecords.length;
}

export function csvTemplate() {
  return FIELDS
    .map(field =>
      `"${field.label.replaceAll('"', '""')}"`
    )
    .join(",") + "\n";
}

export function loadSample() {
  const sample = [
    {
      agency: "Agency A",
      id: "S001",
      age: "30–39",
      sex: "Female",
      designation: "Management",
      bmi: 24.2,
      fat: 29.1,
      smm: 25.6,
      smmCat: "As supplied",
      sbp: 118,
      dbp: 76,
      bal: 28,
      shoulder: 2,
      grip: 27,
      sitStand: 35,
      stepHR: 124,
      aerobic: 90,
      strengthDays: 1,
      healthyChoices: 3,
      sedentary: 9,
      readiness: "Preparation",
      perHealth: 7.1,
      perActive: 7.5,
      perSocial: 7.3,
      perProductivity: 7,
      perLeadership: 7.4
    },
    {
      agency: "Agency A",
      id: "S002",
      age: "40–49",
      sex: "Male",
      designation: "Non-management",
      bmi: 26.1,
      fat: 24.5,
      smm: 32.1,
      smmCat: "As supplied",
      sbp: 132,
      dbp: 84,
      bal: 19,
      shoulder: -5,
      grip: 39,
      sitStand: 29,
      stepHR: 132,
      aerobic: 180,
      strengthDays: 2,
      healthyChoices: 5,
      sedentary: 7,
      readiness: "Action",
      perHealth: 6.8,
      perActive: 7.1,
      perSocial: 6.9,
      perProductivity: 7.2,
      perLeadership: 7.1
    },
    {
      agency: "Agency B",
      id: "S003",
      age: "30–39",
      sex: "Female",
      designation: "Non-management",
      bmi: 22.5,
      fat: 26.8,
      smm: 27.9,
      smmCat: "As supplied",
      sbp: 115,
      dbp: 70,
      bal: 34,
      shoulder: 4,
      grip: 31,
      sitStand: 38,
      stepHR: 115,
      aerobic: 45,
      strengthDays: 0,
      healthyChoices: 2,
      sedentary: 10,
      readiness: "Contemplation",
      perHealth: 7.4,
      perActive: 7.3,
      perSocial: 7.2,
      perProductivity: 7,
      perLeadership: 7.6
    }
  ];

  importedRecords = sample.map(record => ({
    ...record,
    aerobicResponse: record.aerobic >= 150
      ? "150 to 300 minutes"
      : "30 to <90 minutes",

    strengthResponse: `${record.strengthDays} days`,

    healthyResponse: record.healthyChoices >= 5
      ? "5 - 6 times a week"
      : "1 - 2 times a week",

    aerobicCat: record.aerobic >= 150
      ? "150 to 300 minutes"
      : "30 to <90 minutes",

    strengthCat: `${record.strengthDays} days`,

    healthyCat: record.healthyChoices >= 5
      ? "5 - 6 times a week"
      : "1 - 2 times a week"
  }));

  $("inputTable").querySelector("tbody").replaceChildren();

  return importedRecords.length;
}
