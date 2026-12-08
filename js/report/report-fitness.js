
/**
 * Shared participant fitness classification table.
 * Used by the main report and appendix.
 */

import {
  esc,
  fmt,
  table
} from "./report-utils.js";


export function participantFitnessTable(model) {
  const participants = model.fitnessResults || [];

  if (!participants.length) {
    return `
      <h4>Participant Fitness Performance Classification</h4>
      <p class="hint">
        No participant fitness classifications available.
      </p>
    `;
  }

  const formatResult = result => {
    if (!result || !result.category) {
      return "Not classified";
    }

    const score = result.value == null
      ? ""
      : ` (${fmt(result.value)})`;

    return `${esc(result.category)}${score}`;
  };

  const rows = participants.map(participant => {
    const results = participant.results || {};

    return [
      esc(participant.id || "—"),
      esc(participant.agency || "—"),

      participant.ageYears == null
        ? "—"
        : fmt(participant.ageYears, 0),

      esc(participant.sex || "—"),

      formatResult(results.shoulder),
      formatResult(results.grip),
      formatResult(results.balance),
      formatResult(results.sitStand),
      formatResult(results.step)
    ];
  });

  return `
    <h4>Participant Fitness Performance Classification</h4>

    <p class="figure-note">
      Individual fitness classifications are based on the
      existing age- and sex-specific ASTAR reference norms.
      Values in brackets represent the assessment score.
      Handgrip strength uses the highest valid attempt, while
      shoulder mobility uses the worse shoulder result.
    </p>

    ${table(
      [
        "Participant ID",
        "Agency",
        "Age",
        "Sex",
        "Shoulder Mobility (cm)",
        "Handgrip (kg)",
        "Balance (sec)",
        "Sit-to-Stand (reps)",
        "3-Minute Step Test (bpm)"
      ],
      rows
    )}
  `;
}
