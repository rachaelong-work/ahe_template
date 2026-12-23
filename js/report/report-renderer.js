
/**
 * Main AHE report assembly.
 * Keeps the public renderReport(records, meta) interface used by app.js.
 */

import {
  analyse,
  readinessStages
} from "../assessment-analysis.js";

import { $ } from "../utils.js";


/* =========================================================
   REPORT UTILITIES
========================================================= */

import {
  C,
  esc,
  fmt,
  put,
  putText,
  table,
  tableCaption
} from "./report-utils.js";


/* =========================================================
   REPORT MODULES
========================================================= */

import { donutChart } from "./report-charts.js";

import {
  ageSexFigure,
  demographicDonuts
} from "./report-demographics.js";

import {
  stackedCategoryBars,
  distributionTable,
  perceptionHTML,
  numericSummaryTable
} from "./report-health.js";

import {
  comparisonBar,
  sedentaryChart,
  readinessFigure
} from "./report-lifestyle.js";

import { appendix } from "./report-appendix.js";

import {
  participantFitnessTable
} from "./report-fitness.js";


/* =========================================================
   MAIN REPORT RENDERER
========================================================= */

export function renderReport(records, meta = {}) {

  const model = analyse(records);

  const company = meta.company || "Agency";


  /* -------------------------------------------------------
     REPORT HEADER
  ------------------------------------------------------- */

  putText(
    "outCompany",
    `${company} | Corporate Health & Fitness Report`
  );

  putText(
    "outMeta",
    `Assessment: ${meta.programme || "AHE assessment"} · Date: ${meta.date || "Not stated"} · Participants: ${model.n.toLocaleString("en-SG")} · Prepared by: ${meta.author || "Not stated"}`
  );

  putText(
    "overview",
    `This report summarises ${model.n.toLocaleString("en-SG")} participant records for ${company}. Each percentage uses valid responses for the relevant measure; missing and unclassifiable responses are excluded from that denominator.`
  );

  putText(
    "aboutOut",
    meta.about ||
    "This report presents group-level descriptive results from the supplied AHE assessment data. It is intended for programme planning and does not constitute an individual clinical assessment."
  );

  putText(
    "demoNarrative",
    "Demographic distributions are calculated using valid recorded responses. Percentages within each age group use that age group's valid sex responses."
  );


  /* -------------------------------------------------------
     STAFF DEMOGRAPHICS
     Figure 1, Table 1, Figure 2
  ------------------------------------------------------- */

  put(
    "demoBars",
    ageSexFigure(records) +
    demographicDonuts(records)
  );


  /* -------------------------------------------------------
     FIGURE 3 — BLOOD PRESSURE
  ------------------------------------------------------- */

  put(
    "bpCharts",

    donutChart(
      records,
      "bpCategory",
      "Figure 3. Distribution of staff blood pressure categories (%)",

      {
        Normal: C.green,
        "High-normal": C.yellow,
        "Grade 1 hypertension": C.orange,
        "Grade 2 hypertension": C.red
      }
    )
  );


  /* -------------------------------------------------------
     FIGURE 4 — BODY COMPOSITION
  ------------------------------------------------------- */

  put(
    "bodyCharts",

    stackedCategoryBars(
      records,
      "Figure 4. Proportion of staff by SMM, BMI and PBF categories (%)"
    )
  );


  /* -------------------------------------------------------
     FIGURES 5a–5e — LIFESTYLE
  ------------------------------------------------------- */

  const behaviorTitles = [

    "Figure 5a. Staff meeting the guideline of at least 150 minutes of aerobic exercise per week (%)",

    "Figure 5b. Staff choosing healthier meals and beverages at least 5 times per week (%)",

    "Figure 5c. Staff meeting the muscle-strengthening guideline of at least 2 days per week (%)",

    "Figure 5d. Staff meeting the sedentary behaviour guideline of 8 hours or less per day (%)"

  ];


  /*
   * Figures 5a–5c use the first three behaviour indicators.
   *
   * Figure 5d uses the fourth behaviour indicator,
   * if supplied.
   *
   * Figure 5e shows the low, moderate and high
   * sedentary categories.
   */

  const lifestyleFigures = model.behavior

    .slice(0, 3)

    .map((item, index) =>
      comparisonBar(
        behaviorTitles[index],
        item
      )
    )

    .join("");


  const sedentaryGuideline = model.behavior[3];


  const figure5d = sedentaryGuideline

    ? comparisonBar(
        behaviorTitles[3],
        sedentaryGuideline
      )

    : "";


  put(
    "lifestyleCharts",

    lifestyleFigures +
    figure5d +
    sedentaryChart(records)
  );



/* -------------------------------------------------------
   LIFESTYLE SUMMARY TABLE
------------------------------------------------------- */

put(
  "lifestyleTable",

  `
    ${tableCaption(7, "Lifestyle indicator summary")}

    ${table(
      [
        "Indicator",
        "Target",
        "Valid responses",
        "Missing / unclassifiable",
        "Meets count",
        "Meets (%)",
        "Does not meet count",
        "Does not meet (%)"
      ],

      model.behavior.map(x => [

        esc(x.label),
        esc(x.target),
        x.n,
        x.missing,
        x.met,

        x.n
          ? `${fmt((x.met / x.n) * 100)}%`
          : "—",

        x.notMet,

        x.n
          ? `${fmt((x.notMet / x.n) * 100)}%`
          : "—"

      ])
    )}
  `
);

/* -------------------------------------------------------
   TABLE 9 — READINESS TO CHANGE
------------------------------------------------------- */

put(
  "readinessTable",

  tableCaption(9, "Readiness to change") +

  table(
    [
      "Stage of change",
      "Count",
      "Valid responses",
      "Percentage"
    ],

    readinessStages.map(stage => {

      const count = model.readiness[stage] || 0;

      return [
        esc(stage),
        count,
        model.rN,

        `${fmt(
          model.rN
            ? (count / model.rN) * 100
            : 0
        )}%`
      ];

    })
  )
);
  /* -------------------------------------------------------
     PERCEPTION OF HEALTH AND WELL-BEING
  ------------------------------------------------------- */

  put(
    "perceptionCharts",
    ""
  );

put(
  "perceptionTable",

  tableCaption(
    10,
    "Perception of personal and workplace health and well-being"
  ) +

  perceptionHTML(
    model,
    meta
  )
);


  /* -------------------------------------------------------
     FITNESS INDICATORS
  ------------------------------------------------------- */

  /*
   * Participant-level fitness classification table
   * appears above the descriptive statistics.
   *
   * The table uses the shared report-fitness.js module.
   */

put(
  "fitnessTables",

  tableCaption(
    8,
    "Fitness performance of staff"
  ) +

  participantFitnessTable(model)
);



/* -------------------------------------------------------
   KEY FINDINGS
------------------------------------------------------- */

const aerobic =
  model.behavior[0] || {};

const healthy =
  model.behavior[1] || {};

const strength =
  model.behavior[2] || {};

/**
 * Retrieve a category's percentage from the
 * bodyComposition summaries.
 *
 * The denominator is the number of valid,
 * classifiable results for that measure.
 */
function getBodyCompositionFinding(summary, categoryName) {
  if (!summary || !summary.n || !summary.categories) {
    return null;
  }

  const category = summary.categories.find(item =>
    String(item.label).trim().toLowerCase() ===
    categoryName.toLowerCase()
  );

  if (!category) {
    return null;
  }

  return {
    count: category.count,
    total: summary.n,
    percent: category.percent ??
      (category.count / summary.n * 100)
  };
}

/**
 * Retrieve the three body composition findings.
 *
 * BMI: Over
 * PBF: Over
 * SMM: Under
 */
// BMI findings using the updated WHO classification.
const bmiOverweight = getBodyCompositionFinding(
  model.bodyComposition?.bmi,
  "Overweight"
);

const bmiObese = getBodyCompositionFinding(
  model.bodyComposition?.bmi,
  "Obese"
);

// PBF continues using the existing sex-specific categories.
const pbfOver = getBodyCompositionFinding(
  model.bodyComposition?.pbf,
  "Over"
);

// SMM continues using the supplied SMM Indicator.
const smmLow = getBodyCompositionFinding(
  model.bodyComposition?.smm,
  "Under"
);


put(
  "keyFindings",

  `
    <ul class="findings">

      <li>
        Dataset includes
        ${model.n.toLocaleString("en-SG")}
        participant records.
      </li>

<li>
  ${
    bmiOverweight
      ? `${fmt(bmiOverweight.percent)}% (${bmiOverweight.count}/${bmiOverweight.total}) of participants with valid BMI results are classified as overweight (BMI 25.0–29.9 kg/m²).`
      : "No participants were classified as overweight based on valid BMI results."
  }
</li>

<li>
  ${
    bmiObese
      ? `${fmt(bmiObese.percent)}% (${bmiObese.count}/${bmiObese.total}) of participants with valid BMI results are classified as obese (BMI ≥30 kg/m²).`
      : "No participants were classified as obese based on valid BMI results."
  }
</li>

      <li>
        ${
          pbfOver
            ? `${fmt(pbfOver.percent)}% (${pbfOver.count}/${pbfOver.total}) of participants with valid PBF results are classified as having an Over percent body fat, based on the sex-specific thresholds.`
            : "No classifiable PBF results were available."
        }
      </li>

      <li>
        ${
          smmLow
            ? `${fmt(smmLow.percent)}% (${smmLow.count}/${smmLow.total}) of participants with valid SMM results are classified as having Under skeletal muscle mass, based on the supplied SMM Indicator.`
            : "No classifiable SMM results were available."
        }
      </li>

      <li>
        ${
          aerobic.n
            ? `${fmt(aerobic.percent)}% (${aerobic.met}/${aerobic.n}) of valid aerobic responses meet the 150-minute weekly guideline.`
            : "No classifiable aerobic activity responses were available."
        }
      </li>

      <li>
        ${
          healthy.n
            ? `${fmt(healthy.percent)}% (${healthy.met}/${healthy.n}) of valid responses report healthier meal and beverage choices at least five times per week.`
            : "No classifiable healthier-choice responses were available."
        }
      </li>

      <li>
        ${
          strength.n
            ? `${fmt(strength.percent)}% (${strength.met}/${strength.n}) of valid responses meet the muscle-strengthening guideline.`
            : "No classifiable muscle-strengthening responses were available."
        }
      </li>

    </ul>
  `
);


/* -------------------------------------------------------
   KEY RECOMMENDATIONS — EXECUTIVE SUMMARY
   Recommendations are adjusted according to the results.
------------------------------------------------------- */

// Identify the lifestyle indicator with the lowest
// percentage meeting its recommended guideline.
const availableBehaviours = model.behavior.filter(item =>
  item.n > 0 &&
  Number.isFinite(item.percent)
);

const lowestBehaviour = availableBehaviours.length
  ? [...availableBehaviours].sort(
      (a, b) => a.percent - b.percent
    )[0]
  : null;

// Build recommendations based on available results.
const keyRecommendations = [];

// 1. Health assessments and follow-up.
keyRecommendations.push(
  "Continue implementing regular health and fitness assessments, supported by appropriate follow-up and evidence-based lifestyle interventions, to identify and address participants' health needs."
);

// 2. Target the area with the greatest observed lifestyle need.
if (lowestBehaviour) {
  keyRecommendations.push(
    `Prioritise targeted interventions for ${lowestBehaviour.label.toLowerCase()}, as this was the lifestyle indicator with the lowest proportion of participants meeting the recommended guideline (${fmt(lowestBehaviour.percent)}% of valid responses).`
  );
} else {
  keyRecommendations.push(
    "Strengthen lifestyle data collection and follow-up assessments to identify priority areas for targeted physical activity and healthier dietary interventions."
  );
}

// 3. Organisational and environmental support.
keyRecommendations.push(
  "Strengthen organisational and environmental supports to enable sustained physical activity and healthier dietary behaviours, including accessible opportunities and supportive workplace initiatives."
);

// 4. Fitness programming.
keyRecommendations.push(
  "Prioritise targeted fitness programmes to improve cardiorespiratory fitness and muscular strength, guided by the fitness assessment findings and the needs of different participant groups."
);

// 5. Leadership engagement.
keyRecommendations.push(
  "Maintain strong leadership engagement to reinforce health-promoting behaviours, encourage participation and maximise the long-term impact of workplace health initiatives."
);

// Render the recommendations below Key Findings.
put(
  "execRecs",
  `
    <div class="executive-recommendations">
      <h4>Key Recommendations</h4>

      <ul>
        ${keyRecommendations.map(item => `
          <li>${esc(item)}</li>
        `).join("")}
      </ul>
    </div>
  `
);


  put(
    "recommendations",

    `
      <ol>

        <li>
          Prioritise opportunities that address the largest
          observed health and behaviour needs.
        </li>

        <li>
          Use subgroup results alongside their response
          counts and denominators.
        </li>

        <li>
          Support sustainable improvements through accessible
          aerobic, strength, nutrition and wellbeing programmes.
        </li>

      </ol>
    `
  );


  /* -------------------------------------------------------
     PROGRAMME IDEAS
  ------------------------------------------------------- */

  put(
    "programmeIdeas",

    `
    <div class="offering-section">

        <p><strong>Body Composition Assessment</strong></p>

        <p class="offering-description">
            - Measure and track your body composition in under 5 minutes.
        </p>


        <p><strong>Strength 2.0 - Assessment & Check-in</strong></p>

        <p class="offering-description">
            - Assess and understand your baseline health and fitness metrics,
            with health coaching support to set personalised goals for strength,
            mobility, and functional improvement.
        </p>


        <p><strong>Perform 2.0 - Assessment & Check-in</strong></p>

        <p class="offering-description">
            - Assess your baseline health and fitness across areas such as body
            composition, agility, muscular strength, and power to understand
            your starting point and set personalised performance goals.
        </p>

    </div>


    <!-- 2. STRENGTH AND MOBILITY -->
    <div class="offering-section">

        <p class="section-heading">
            <strong>Workshops to Improve Strength and Mobility</strong>
        </p>


        <p><strong>Strength 1.0</strong></p>

        <p class="offering-description">
            - An 8-week programme introducing seven core strength movements
            to address age-related declines in muscle mass and fitness.
            Sessions include health coaching, hands-on practical components
            to learn proper movement techniques, and theoretical explanations.
        </p>


        <p><strong>Strength 2.0 - Functional Fitness Workout</strong></p>

        <p class="offering-description">
            - A 1-hour workout that introduces multi-directional exercises
            to improve muscular fitness, balance, and coordination,
            highlighting how these elements support daily performance
            and reduce injury risk.
        </p>


        <p><strong>Strength 2.0 - Foundation Strength Workout</strong></p>

        <p class="offering-description">
            - A 1-hour workout that introduces fundamental exercises
            to build muscle mass and strength.
        </p>

    </div>


    <!-- 3. CARDIORESPIRATORY FITNESS AND PERFORMANCE -->
    <div class="offering-section">

        <p class="section-heading">
            <strong>
                Workshops to Improve Cardiorespiratory Fitness,
                Agility and Performance
            </strong>
        </p>


        <p><strong>Perform 2.0 - AMRAP Workout</strong></p>

        <p class="offering-description">
            - This 1-hour workout is designed to build anaerobic endurance
            and muscular strength. You will perform a series of functional
            movements at high-intensity efforts within a set time frame,
            designed to push your body into anaerobic zones.
        </p>


        <p><strong>Perform 2.0 - Multi-Modal Workout</strong></p>

        <p class="offering-description">
            - This 1-hour workout is designed to improve overall fitness.
            You will be engaging in a mix of strength, cardio, power,
            balance, and agility-based movements designed to challenge
            different components of health.
        </p>

    </div>


    <!-- 4. ACTIVE SG SPORTING EVENTS -->
    <div class="offering-section">

        <p class="section-heading">
            <strong>ActiveSG Sporting Events</strong>
        </p>


        <p><strong>1. Corporate Day Out</strong></p>

        <p class="offering-description">
            - Get together for team-bonding activities such as
            Dragon Boating or Organised Sports Day.
        </p>


        <p><strong>2. Exercise Classes</strong></p>
      
<p class="offering-description">
            - Check out offerings from ActiveSG and Active Health
            under the ActiveSG+ portal.
              </p>
    </div>
    `
  );


  /* -------------------------------------------------------
     HEALTH TABLES
  ------------------------------------------------------- */

put(
  "healthTables",

  `
    ${tableCaption(
      2,
      "Health indicator descriptive statistics"
    )}

    ${numericSummaryTable(
      model.measures.filter(x =>
        [
          "bmi",
          "fat",
          "smm",
          "sbp",
          "dbp"
        ].includes(x.key)
      )
    )}

    ${tableCaption(
      3,
      "Blood pressure category distribution"
    )}

    ${distributionTable(
      records,
      "bpCategory",
      "Blood pressure category distribution"
    )}

    ${tableCaption(
      4,
      "SMM category distribution"
    )}

    ${distributionTable(
      records,
      "smmCat",
      "SMM category distribution"
    )}

    ${tableCaption(
      5,
      "BMI category distribution"
    )}

    ${distributionTable(
      records,
      "bmiCat",
      "BMI category distribution"
    )}

    ${tableCaption(
      6,
      "PBF category distribution"
    )}

    ${distributionTable(
      records,
      "pbfCategory",
      "PBF category distribution"
    )}
  `
);


  /* -------------------------------------------------------
     COMPLETE APPENDICES
  ------------------------------------------------------- */

  /*
   * All appendix content is now generated by
   * report-appendix.js.
   *
   * This includes:
   *
   * Appendix A — Demographic subgroup breakdowns
   * Appendix B — Detailed lifestyle breakdowns
   * Appendix C — Fitness and reference data
   * Appendix D — Data limitations
   *
   * The appendix module also generates the main
   * Appendices heading.
   */

  put(
    "appendixTables",

    appendix(
      records,
      model,
      meta
    )
  );


  /* -------------------------------------------------------
     REPORT METADATA
  ------------------------------------------------------- */

  const report = $("report");

  if (report) {

    report.dataset.recordCount =
      String(model.n);

    report.dataset.generatedAt =
      new Date().toISOString();

  }


  /* -------------------------------------------------------
     RETURN ANALYSIS MODEL
  ------------------------------------------------------- */

  return model;

}
