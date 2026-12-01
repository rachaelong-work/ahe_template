
import {$,escapeHTML} from "./utils.js";
import {analyse,subgroupTable as crossTab,readinessStages} from "./assessment-analysis.js";

const e=escapeHTML;

const C={
  Normal:"#39a96b",
  "High-normal":"#e6b83f",
  "Grade 1 hypertension":"#e87525",
  "Grade 2 hypertension":"#d83b36",
  Under:"#d83b36",
  Over:"#d83b36",
  Female:"#d66b9b",
  Male:"#286c9f",
  Management:"#286c9f",
  "Non-management":"#69a9c9"
};

const fmt=(v,d=1)=>
  v==null||!Number.isFinite(Number(v))
    ?"—"
    :Number(v).toLocaleString("en-SG",{
      minimumFractionDigits:d,
      maximumFractionDigits:d
    });

const color=(label,i=0)=>
  C[label]||[
    "#286c9f",
    "#39977c",
    "#d49a32",
    "#7c69a8",
    "#d45d62",
    "#5d91b8"
  ][i%6];

function legend(items){
  return `
    <div class="legend">
      ${items.map((x,i)=>`
        <span>
          <i style="background:${x.color||color(x.label,i)}"></i>
          ${e(x.label)}
        </span>
      `).join("")}
    </div>
  `;
}

function table(headers,rows){
  return `
    <div class="table-wrap">
      <table class="report-table">
        <thead>
          <tr>${headers.map(x=>`<th>${x}</th>`).join("")}</tr>
        </thead>
        <tbody>
          ${rows.map(r=>`
            <tr>
              ${r.map((x,i)=>
                i===0?`<th>${x}</th>`:`<td>${x}</td>`
              ).join("")}
            </tr>
          `).join("")}
        </tbody>
      </table>
    </div>
  `;
}

function fig(title,svg,items,note=""){
  return `
    <figure class="figure">
      <figcaption class="figure-title">${e(title)}</figcaption>
      ${svg}
      ${legend(items)}
      ${note?`<p class="figure-note">${e(note)}</p>`:""}
    </figure>
  `;
}


/* =========================================================
   DONUT CHART
========================================================= */


function donut(title, items, note = "") {
  const data = items.filter(x => Number(x.count) > 0);
  const n = data.reduce((sum, x) => sum + Number(x.count), 0);

  if (!n) {
    return `
      <figure class="figure">
        <figcaption class="figure-title">${e(title)}</figcaption>
        <p class="hint">No valid responses available.</p>
      </figure>
    `;
  }

  const width = 560;
  const height = 380;
  const cx = 280;
  const cy = 190;
  const outer = 112;
  const inner = 66;

  let angle = -Math.PI / 2;

  const slices = data.map((item, index) => {
    const value = Number(item.count);
    const proportion = value / n;
    const end = angle + proportion * Math.PI * 2;
    const large = end - angle > Math.PI ? 1 : 0;

    const startOuterX = cx + outer * Math.cos(angle);
    const startOuterY = cy + outer * Math.sin(angle);
    const endOuterX = cx + outer * Math.cos(end);
    const endOuterY = cy + outer * Math.sin(end);

    const startInnerX = cx + inner * Math.cos(end);
    const startInnerY = cy + inner * Math.sin(end);
    const endInnerX = cx + inner * Math.cos(angle);
    const endInnerY = cy + inner * Math.sin(angle);

    const path = `
      M ${startOuterX} ${startOuterY}
      A ${outer} ${outer} 0 ${large} 1 ${endOuterX} ${endOuterY}
      L ${startInnerX} ${startInnerY}
      A ${inner} ${inner} 0 ${large} 0 ${endInnerX} ${endInnerY}
      Z
    `;

    const middle = (angle + end) / 2;
    const labelRadius = outer + 12;

    const anchorX = cx + labelRadius * Math.cos(middle);
    const anchorY = cy + labelRadius * Math.sin(middle);

    const percent = proportion * 100;

    const result = {
      path,
      color: item.color || color(item.label, index),
      label: item.label,
      count: value,
      percent,
      anchorX,
      anchorY,
      side: Math.cos(middle) >= 0 ? "right" : "left"
    };

    angle = end;
    return result;
  });

  // Keep outside labels separated to reduce overlap.
  function arrangeLabels(side) {
    const labels = slices
      .filter(x => x.side === side)
      .sort((a, b) => a.anchorY - b.anchorY);

    const minY = 35;
    const maxY = 345;
    const gap = 52;

    labels.forEach((label, index) => {
      label.labelY = Math.max(
        minY,
        label.anchorY
      );

      if (index > 0) {
        label.labelY = Math.max(
          label.labelY,
          labels[index - 1].labelY + gap
        );
      }
    });

    if (labels.length) {
      const overflow = labels[labels.length - 1].labelY - maxY;

      if (overflow > 0) {
        labels.forEach(label => {
          label.labelY -= overflow;
        });
      }
    }
  }

  arrangeLabels("left");
  arrangeLabels("right");

  const paths = slices.map(x => `
    <path
      d="${x.path}"
      fill="${x.color}"
      stroke="#ffffff"
      stroke-width="3"
    />
  `).join("");

  const labels = slices.map(x => {
    const isRight = x.side === "right";
    const labelX = isRight ? 430 : 130;
    const textAnchor = isRight ? "start" : "end";
    const lineStartX = cx + outer * Math.cos(
      Math.atan2(x.anchorY - cy, x.anchorX - cx)
    );
    const lineStartY = cy + outer * Math.sin(
      Math.atan2(x.anchorY - cy, x.anchorX - cx)
    );
    const lineEndX = isRight ? labelX - 8 : labelX + 8;

    return `
      <polyline
        points="${lineStartX},${lineStartY} ${lineEndX},${x.labelY}"
        fill="none"
        stroke="${x.color}"
        stroke-width="1.8"
      />

      <text
        x="${labelX}"
        y="${x.labelY - 12}"
        text-anchor="${textAnchor}"
        class="donut-percent"
      >${fmt(x.percent)}%</text>

      <text
        x="${labelX}"
        y="${x.labelY + 8}"
        text-anchor="${textAnchor}"
        class="donut-category"
      >${e(x.label)}</text>

      <text
        x="${labelX}"
        y="${x.labelY + 27}"
        text-anchor="${textAnchor}"
        class="donut-count"
      >n = ${x.count.toLocaleString("en-SG")}</text>
    `;
  }).join("");

  const chart = `
    <div class="chart-center">
      <svg
        class="chart-svg donut-svg"
        viewBox="0 0 ${width} ${height}"
        role="img"
        aria-label="${e(title)}"
      >
        <g>${paths}</g>

        <text
          x="${cx}"
          y="${cy - 3}"
          text-anchor="middle"
          class="donut-total"
        >${n.toLocaleString("en-SG")}</text>

        <text
          x="${cx}"
          y="${cy + 21}"
          text-anchor="middle"
          class="donut-subtitle"
        >TOTAL n</text>

        ${labels}
      </svg>
    </div>
  `;

  // The legend identifies the categories and their colours.
  // Values are displayed separately beside the donut.
  const legendItems = slices.map(x => ({
    label: x.label,
    color: x.color
  }));

  return fig(
    title,
    chart,
    legendItems,
    note || `Valid responses: n=${n.toLocaleString("en-SG")}. Percentages are calculated using valid responses.`
  );
}



/* =========================================================
   CATEGORICAL BAR CHART
========================================================= */

function barChart(title,groups,note=""){
  const rows=groups.map((g,i)=>({
    label:g.label,
    values:g.values||[
      {
        label:g.label,
        count:g.count,
        color:g.color||color(g.label,i)
      }
    ]
  }));

  const width=760;
  const left=190;
  const plot=430;
  const rowH=38;
  const height=rows.length*rowH+30;

  let max=Math.max(
    1,
    ...rows.flatMap(r=>r.values.map(v=>v.count||0))
  );

  const bars=rows.map((r,i)=>{
    let y=18+i*rowH;

    return `
      <text
        x="${left-9}"
        y="${y+16}"
        text-anchor="end"
        class="chart-label"
      >${e(r.label)}</text>

      ${r.values.map(v=>{
        const w=(v.count||0)/max*plot;

        return `
          <rect
            x="${left}"
            y="${y}"
            width="${plot}"
            height="21"
            rx="3"
            fill="#edf2f6"
          />

          <rect
            x="${left}"
            y="${y}"
            width="${w}"
            height="21"
            rx="3"
            fill="${v.color||color(v.label)}"
          />

          <text
            x="${left+w+6}"
            y="${y+15}"
            class="chart-value"
          >${v.display??v.count}</text>
        `;
      }).join("")}
    `;
  }).join("");

  const lg=[];

  rows.forEach(r=>{
    r.values.forEach(v=>{
      const key=v.label;

      if(!lg.some(x=>x.label===key)){
        lg.push({
          label:key,
          color:v.color||color(key)
        });
      }
    });
  });

  return fig(
    title,
    `<svg class="chart-svg" viewBox="0 0 ${width} ${height}" role="img">${bars}</svg>`,
    lg,
    note
  );
}


/* =========================================================
   STACKED BAR CHART
========================================================= */

function stackedBar(title,groups,legendItems,note=""){
  const w=760;
  const left=190;
  const plot=450;
  const rh=42;
  const h=groups.length*rh+25;

  const bars=groups.map((g,i)=>{
    let x=left;
    const y=15+i*rh;

    const total=g.values.reduce(
      (s,v)=>s+v.count,
      0
    );

    const label=`${g.label}`;

    const seg=g.values.map(v=>{
      const ww=total?v.count/total*plot:0;

      const t=`
        <rect
          x="${x}"
          y="${y}"
          width="${ww}"
          height="23"
          fill="${v.color}"
        />

        <text
          x="${x+ww/2}"
          y="${y+16}"
          text-anchor="middle"
          fill="#fff"
          font-size="11"
        >${total?fmt(v.count/total*100,0)+"%":""}</text>
      `;

      x+=ww;
      return t;
    }).join("");

    return `
      <text
        x="${left-9}"
        y="${y+16}"
        text-anchor="end"
        class="chart-label"
      >${e(label)}</text>
      ${seg}
    `;
  }).join("");

  return fig(
    title,
    `<svg class="chart-svg" viewBox="0 0 ${w} ${h}">${bars}</svg>`,
    legendItems,
    note
  );
}


/* =========================================================
   DISTRIBUTION TABLE
========================================================= */

function distributionTable(title,records,key,groupKey=null){
  const vals=records.filter(r=>r[key]);

  if(!vals.length){
    return `
      <h4>${e(title)}</h4>
      <p class="hint">No valid classified responses.</p>
    `;
  }

  if(!groupKey){
    const counts={};

    vals.forEach(r=>{
      counts[r[key]]=(counts[r[key]]||0)+1;
    });

    const n=vals.length;

    return `
      <h4>${e(title)}</h4>
      ${table(
        ["Category","Count","Valid n","Percentage"],
        Object.entries(counts).map(([k,v])=>[
          e(k),
          v,
          n,
          fmt(v/n*100)+"%"
        ])
      )}
    `;
  }

  const groups=[
    ...new Set(
      records.map(r=>r[groupKey]).filter(Boolean)
    )
  ];

  const cats=[
    ...new Set(vals.map(r=>r[key]))
  ];

  return `
    <h4>${e(title)}</h4>
    ${table(
      [
        groupKey==="age"?"Age group":
        groupKey==="sex"?"Sex":"Designation",
        "Responded n",
        ...cats.map(e)
      ],
      groups.map(g=>{
        const subset=vals.filter(r=>r[groupKey]===g);
        const n=subset.length;

        return [
          e(g),
          n,
          ...cats.map(c=>{
            const count=subset.filter(r=>r[key]===c).length;

            return `${count} (${fmt(n?count/n*100:0)}%)`;
          })
        ];
      })
    )}
  `;
}


/* =========================================================
   CROSS-TABULATION
========================================================= */

function crossTable(title,records,key,group){
  const rows=crossTab(records,key,group);

  const cats=[
    ...new Set(
      rows.flatMap(r=>r.categories.map(c=>c.label))
    )
  ];

  return `
    <h4>${e(title)}</h4>
    ${table(
      [
        group==="age"?"Age group":
        group==="sex"?"Sex":"Designation",
        "Responded n",
        ...cats.map(e)
      ],
      rows.map(r=>[
        e(r.group),
        r.n,
        ...cats.map(c=>{
          const x=r.categories.find(v=>v.label===c);

          return `${x?.count||0} (${fmt(x?.percent||0)}%)`;
        })
      ])
    )}
  `;
}


/* =========================================================
   FIGURE 1 AND TABLE 1: AGE GROUP BY SEX
========================================================= */

function ageSex(records){
  const ages=[
    ...new Set(records.map(r=>r.age).filter(Boolean))
  ].sort((a,b)=>a.localeCompare(b,undefined,{numeric:true}));

  const groups=ages.map(age=>{
    const s=records.filter(
      r=>r.age===age&&r.sex
    );

    return {
      label:age,
      values:["Female","Male"].map(sex=>({
        label:sex,
        count:s.filter(r=>r.sex===sex).length,
        color:color(sex)
      }))
    };
  });

  return {
    chart:stackedBar(
      "Figure 1. Sex distribution within each age group (%)",
      groups,
      [
        {label:"Female",color:color("Female")},
        {label:"Male",color:color("Male")}
      ],
      "Each age-group bar totals 100%; denominator is participants with a recorded sex in that age group."
    ),

    table:`
      <h4>Table 1. Percentage breakdown of sex distribution across age groups (%)</h4>
      ${table(
        ["Age group","Responded n","Female n (%)","Male n (%)"],
        groups.map(g=>{
          const n=g.values.reduce((s,v)=>s+v.count,0);

          return [
            e(g.label),
            n,
            ...g.values.map(v=>
              `${v.count} (${fmt(n?v.count/n*100:0)}%)`
            )
          ];
        })
      )}
    `
  };
}


/* =========================================================
   BINARY GUIDELINE FIGURES
========================================================= */

function binaryFigure(title,records,field,kind){
  const vals=records
    .map(r=>r[field])
    .filter(v=>
      v!==null&&
      v!==undefined&&
      String(v).trim()!==""
    );

  const yes=vals.filter(v=>kind(v)===true).length;
  const no=vals.filter(v=>kind(v)===false).length;
  const n=yes+no;

  return stackedBar(
    title,
    [{
      label:"Staff",
      values:[
        {
          label:"Meets guideline",
          count:yes,
          color:"#39977c"
        },
        {
          label:"Does not meet",
          count:no,
          color:"#d49a32"
        }
      ]
    }],
    [
      {
        label:`Meets guideline: ${yes} (${fmt(n?yes/n*100:0)}%)`,
        color:"#39977c"
      },
      {
        label:`Does not meet: ${no} (${fmt(n?no/n*100:0)}%)`,
        color:"#d49a32"
      }
    ],
    `Valid n=${n}; counts shown in legend. Responses not classifiable from the source response are excluded.`
  );
}


/* =========================================================
   MAIN REPORT RENDERER
========================================================= */

function renderReport(records,meta={}){
  const m=analyse(records);
  const r=m.records;
  const company=meta.company||"Company";

  const put=(id,html)=>{
    const el=$(id);
    if(el)el.innerHTML=html;
  };

  const text=(id,value)=>{
    const el=$(id);
    if(el)el.textContent=value;
  };

  text(
    "outCompany",
    `${company} | Corporate Health & Fitness Report`
  );

  text(
    "outMeta",
    `Assessment: ${meta.programme||"AHE assessment"} · Date: ${meta.date||"Not stated"} · Participants: ${m.n} · Prepared by: ${meta.author||"Not stated"}`
  );

  text(
    "overview",
    `This report summarises ${m.n.toLocaleString("en-SG")} participant records for ${company}. Percentages use valid responses for the relevant measure; missing or unclassifiable responses are excluded and reported.`
  );

  text(
    "aboutOut",
    meta.about||"This report presents group-level descriptive results using the supplied AHE adapted norms."
  );

  text(
    "demoNarrative",
    "Demographic percentages are calculated within each age group or from valid sex/designation responses, as specified in each figure."
  );


  /* -------------------------------------------------------
     STAFF DEMOGRAPHICS
  ------------------------------------------------------- */

  const as=ageSex(r);

  const sexDonut=donut(
    "Sex",
    [
      {
        label:"Female",
        count:r.filter(x=>x.sex==="Female").length,
        color:color("Female")
      },
      {
        label:"Male",
        count:r.filter(x=>x.sex==="Male").length,
        color:color("Male")
      }
    ]
  );

  const desDonut=donut(
    "Designation",
    [
      {
        label:"Management",
        count:r.filter(x=>x.designation==="Management").length,
        color:color("Management")
      },
      {
        label:"Non-management",
        count:r.filter(x=>x.designation==="Non-management").length,
        color:color("Non-management")
      }
    ]
  );

  put(
    "demoBars",
    as.chart+
    as.table+
    `
      <figure class="figure">
        <figcaption class="figure-title">
          Figure 2. Distribution of staff across sex and designation (%)
        </figcaption>

        <div class="two-donuts">
          ${sexDonut.replace(/^<figure[^>]*><figcaption[^>]*>.*?<\/figcaption>/s,"").replace(/<\/figure>$/s,"")}
          ${desDonut.replace(/^<figure[^>]*><figcaption[^>]*>.*?<\/figcaption>/s,"").replace(/<\/figure>$/s,"")}
        </div>

        <p class="figure-note">
          Each donut has its own valid-response denominator:
          recorded sex or recorded designation, respectively.
        </p>
      </figure>
    `
  );


  /* -------------------------------------------------------
     FIGURE 3: BLOOD PRESSURE
  ------------------------------------------------------- */

  const bpItems=[
    "Normal",
    "High-normal",
    "Grade 1 hypertension",
    "Grade 2 hypertension"
  ].map(label=>({
    label,
    count:r.filter(x=>x.bpCategory===label).length,
    color:color(label)
  }));

  put(
    "bpCharts",
    donut(
      "Figure 3. Distribution of staff blood pressure categories (%)",
      bpItems,
      "Adapted AHE norms: Normal SBP <130 and DBP <85; High-normal 130–139 or 85–89; Grade 1 140–159 or 90–99; Grade 2 ≥160 or ≥100. Where SBP and DBP differ, higher category is used."
    )
  );


  /* -------------------------------------------------------
     FIGURE 4: SMM, BMI AND PBF
  ------------------------------------------------------- */

  const compCats=["Under","Normal","Over"];

  const comp=[
    {
      name:"SMM",
      key:"smmCat",
      colors:{
        Under:"#d83b36",
        Normal:"#e6b83f",
        Over:"#39a96b"
      }
    },
    {
      name:"BMI",
      key:"bmiCategory",
      colors:{
        Under:"#39a96b",
        Normal:"#e6b83f",
        Over:"#d83b36"
      }
    },
    {
      name:"PBF",
      key:"pbfCategory",
      colors:{
        Under:"#39a96b",
        Normal:"#e6b83f",
        Over:"#d83b36"
      }
    }
  ];

  const compGroups=comp.map(c=>({
    label:c.name,
    values:compCats.map(k=>({
      label:`${c.name} ${k}`,
      count:r.filter(x=>x[c.key]===k).length,
      color:c.colors[k]
    }))
  }));

  put(
    "bodyCharts",
    stackedBar(
      "Figure 4. Proportion of staff by SMM, BMI and PBF categories (%)",
      compGroups,
      comp.flatMap(c=>
        compCats.map(k=>({
          label:`${c.name}: ${k}`,
          color:c.colors[k]
        }))
      ),
      "SMM indicator uses the supplied SMM Indicator field. BMI: Under <18.5; Normal 18.5–22.9; Over >22.9 kg/m². PBF: Male Under <10%, Normal 10–20%, Over >20%; Female Under <18%, Normal 18–28%, Over >28%."
    )
  );

  put(
    "healthTables",
    distributionTable(
      "Appendix-ready body composition category counts",
      r,
      "smmCat"
    )+
    distributionTable("BMI categories",r,"bmiCategory")+
    distributionTable("PBF categories",r,"pbfCategory")
  );


  /* -------------------------------------------------------
     FIGURES 5a, 5b AND 5c: LIFESTYLE
  ------------------------------------------------------- */

  const findRaw=x=>String(x??"").toLowerCase();

  const aerobic=v=>{
    const s=findRaw(v);

    if(s.startsWith("<30"))return false;
    if(s.includes("150 to")||s.startsWith(">300"))return true;

    return s.includes("150")||s.includes(">300")?true:false;
  };

  const strength=v=>
    Number((String(v??"").match(/\d+/)||[])[0])>=2;

  const healthy=v=>{
    const s=findRaw(v);

    if(s==="never")return false;

    return Number((s.match(/\d+/)||[])[0])>=5;
  };

  put(
    "lifestyleCharts",
    binaryFigure(
      "Figure 5a. Staff meeting the SPAG guideline of at least 150 minutes of aerobic exercise per week (%)",
      r,
      "aerobicRaw",
      aerobic
    )+
    binaryFigure(
      "Figure 5b. Staff choosing healthier meals and beverages at least 5 times per week (%)",
      r,
      "healthyRaw",
      healthy
    )+
    binaryFigure(
      "Figure 5c. Staff meeting the SPAG guideline of muscle-strengthening exercise at least 2 days per week (%)",
      r,
      "strengthRaw",
      strength
    )
  );

  put(
    "lifestyleTable",
    `
      <h4>Figure 5a–5c. Lifestyle guideline response counts</h4>
      ${table(
        [
          "Indicator",
          "Valid n",
          "Meets guideline n (%)",
          "Does not meet n (%)"
        ],
        [
          ...[
            {
              label:"Aerobic ≥150 min/week",
              raw:"aerobicRaw",
              test:aerobic
            },
            {
              label:"Healthier choices ≥5 times/week",
              raw:"healthyRaw",
              test:healthy
            },
            {
              label:"Strength ≥2 days/week",
              raw:"strengthRaw",
              test:strength
            }
          ].map(x=>{
            const v=r.map(y=>y[x.raw]).filter(
              y=>y!=null&&String(y).trim()
            );

            const yes=v.filter(x.test).length;
            const n=v.length;

            return [
              x.label,
              n,
              `${yes} (${fmt(n?yes/n*100:0)}%)`,
              `${n-yes} (${fmt(n?(n-yes)/n*100:0)}%)`
            ];
          })
        ]
      )}
    `
  );


  /* -------------------------------------------------------
     FIGURE 5d: SEDENTARY BEHAVIOUR
  ------------------------------------------------------- */

  const sedCats=[
    {
      label:"Low (<6 hours/day)",
      key:"Low",
      color:"#39a96b"
    },
    {
      label:"Moderate (6–8 hours/day)",
      key:"Moderate",
      color:"#e6b83f"
    },
    {
      label:"High (>8 hours/day)",
      key:"High",
      color:"#d83b36"
    }
  ];

  const sedCounts=sedCats.map(c=>({
    label:c.label,
    count:r.filter(x=>x.sedentaryCategory===c.key).length,
    color:c.color
  }));

  put(
    "lifestyleCharts",
    ($("lifestyleCharts")?.innerHTML||"")+
    barChart(
      "Figure 5d. Distribution of staff daily sedentary behaviour (%)",
      sedCounts,
      "Low: <6 hours/day; Moderate: 6–8 hours/day (inclusive); High: >8 hours/day. Denominator is valid reported sedentary duration."
    )
  );

  const sedValid=r.filter(x=>x.sedentaryCategory);
  const sedN=sedValid.length;

  put(
    "lifestyleAppendix",
    `
      <h4>Daily sedentary behaviour</h4>
      ${table(
        ["Category","Hours/day","Count","Valid n","Percentage"],
        sedCats.map(c=>{
          const count=sedValid.filter(
            x=>x.sedentaryCategory===c.key
          ).length;

          return [
            c.key,
            c.key==="Low"?"<6":
            c.key==="Moderate"?"6–8":">8",
            count,
            sedN,
            fmt(sedN?count/sedN*100:0)+"%"
          ];
        })
      )}

      <p class="figure-note">
        Valid n=${sedN}; missing/unclassifiable=${r.length-sedN}.
        Moderate includes exactly 6 and 8 hours.
      </p>
    `
  );


  /* -------------------------------------------------------
     FIGURE 6: READINESS TO CHANGE
  ------------------------------------------------------- */

  const readyGroups=readinessStages.map(s=>({
    label:s,
    values:[
      {
        label:s,
        count:m.readiness[s],
        color:color(s,readinessStages.indexOf(s)),
        display:`${m.readiness[s]} (${fmt(m.rN?m.readiness[s]/m.rN*100:0)}%)`
      }
    ]
  }));

  put(
    "readinessCharts",
    barChart(
      "Figure 6. Staff readiness to improve health and well-being (%)",
      readyGroups
    )
  );

  put(
    "readinessTable",
    table(
      ["Stage of change","Count","Valid n","Percentage"],
      readinessStages.map(s=>[
        s,
        m.readiness[s],
        m.rN,
        `${fmt(m.rN?m.readiness[s]/m.rN*100:0)}%`
      ])
    )
  );


  /* -------------------------------------------------------
     TABLE 2: COMPANY VERSUS PSD PERCEPTION
  ------------------------------------------------------- */

  const psd={
    perHealth:6.6,
    perActive:7.3,
    perSocial:7.1,
    perProductivity:6.9,
    perLeadership:6.8,
    ...(meta.psd||{})
  };

  const per=m.perception.map(x=>[
    e(x.label),
    x.n,
    fmt(x.mean,2),
    Number.isFinite(Number(psd[x.key]))
      ?fmt(psd[x.key],2)
      :"Not supplied"
  ]);

  put("perceptionCharts","");

  put(
    "perceptionTable",
    `
      <h4>
        Table 2. Perception of personal and workplace health and well-being:
        company average versus PSD average
      </h4>

      ${table(
        ["Domain","Valid n","Company average","PSD average"],
        per
      )}

      <p class="figure-note">
        PSD AHE 7 benchmarks: health and well-being 6.6;
        sport to stay active 7.3; social connectedness 7.1;
        productivity 6.9; leadership support 6.8.
      </p>
    `
  );


  /* -------------------------------------------------------
     KEY FINDINGS AND RECOMMENDATIONS
  ------------------------------------------------------- */

  put(
    "keyFindings",
    `
      <ul>
        <li>Dataset includes ${m.n.toLocaleString("en-SG")} records.</li>
        <li>
          ${bpItems.map(x=>`${x.label}: ${x.count}`).join("; ")}.
        </li>
        <li>
          SMM, BMI and PBF classifications are calculated using
          the adapted norms specified in the report.
        </li>
      </ul>
    `
  );

  put("execRecs","");
  put("recommendations","");
  put("programmeIdeas","");


  /* -------------------------------------------------------
     APPENDIX FIGURES AND TABLES
     Figure and table numbering continues sequentially.
  ------------------------------------------------------- */

  const append=[];
  let fn=7;
  let tn=3;

  const bpGroups=[
    {key:"age",label:"age groups"},
    {key:"sex",label:"sex"},
    {key:"designation",label:"designation"}
  ];

  for(const g of bpGroups){
    const groups=[
      ...new Set(r.map(x=>x[g.key]).filter(Boolean))
    ];

    const vals=[
      "Normal",
      "High-normal",
      "Grade 1 hypertension",
      "Grade 2 hypertension"
    ];

    const series=groups.map(gr=>({
      label:gr,
      values:vals.map(v=>({
        label:v,
        count:r.filter(
          x=>x[g.key]===gr&&x.bpCategory===v
        ).length,
        color:color(v)
      }))
    }));

    append.push(
      stackedBar(
        `Figure ${fn++}. Blood pressure distribution by ${g.label}`,
        series,
        vals.map(v=>({
          label:v,
          color:color(v)
        })),
        "Within each x-axis group, categories are percentages of valid blood-pressure classifications."
      )
    );

    append.push(
      distributionTable(
        `Table ${tn++}. Blood pressure distribution by ${g.label}`,
        r,
        "bpCategory",
        g.key
      )
    );
  }


  /* -------------------------------------------------------
     SMM, PBF AND BMI DISTRIBUTION
  ------------------------------------------------------- */

  for(const c of [
    {
      key:"smmCat",
      label:"SMM",
      cs:{
        Under:"#d83b36",
        Normal:"#e6b83f",
        Over:"#39a96b"
      }
    },
    {
      key:"pbfCategory",
      label:"PBF",
      cs:{
        Under:"#39a96b",
        Normal:"#e6b83f",
        Over:"#d83b36"
      }
    },
    {
      key:"bmiCategory",
      label:"BMI",
      cs:{
        Under:"#39a96b",
        Normal:"#e6b83f",
        Over:"#d83b36"
      }
    }
  ]){
    const items=["Under","Normal","Over"].map(k=>({
      label:k,
      count:r.filter(x=>x[c.key]===k).length,
      color:c.cs[k]
    }));

    append.push(
      donut(
        `Figure ${fn++}. ${c.label} distribution (%)`,
        items
      )
    );

    append.push(
      distributionTable(
        `Table ${tn++}. ${c.label} distribution`,
        r,
        c.key
      )
    );
  }


  /* -------------------------------------------------------
     BODY COMPOSITION CROSS-TABLES
  ------------------------------------------------------- */

  for(const measure of [
    "smmCat",
    "bmiCategory",
    "pbfCategory"
  ]){
    for(const g of bpGroups){
      append.push(
        crossTable(
          `Table ${tn++}. ${measure.replace("Category","").toUpperCase()} categories by ${g.label}`,
          r,
          measure,
          g.key
        )
      );
    }
  }


  /* -------------------------------------------------------
     APPENDIX TABLE: SEDENTARY BEHAVIOUR
  ------------------------------------------------------- */

  append.push(`
    <h4>Table ${tn++}. Distribution of staff by sedentary behaviour</h4>

    ${table(
      ["Category","Count","Valid n","Percentage"],
      sedCats.map(c=>{
        const count=r.filter(
          x=>x.sedentaryCategory===c.key
        ).length;

        return [
          e(c.label),
          count,
          sedN,
          fmt(sedN?count/sedN*100:0)+"%"
        ];
      })
    )}

    <p class="figure-note">
      Low &lt;6 hours; moderate 6–8 hours inclusive; high &gt;8 hours.
    </p>
  `);


  /* -------------------------------------------------------
     APPENDIX TABLE: MUSCLE STRENGTHENING
  ------------------------------------------------------- */

  append.push(`
    <h4>
      Table ${tn++}. Distribution of staff participating in
      muscle-strengthening exercise at least 2 days/week
    </h4>

    ${table(
      ["Response","Count","Valid n","Percentage"],
      (()=>{
        const vals=r.map(x=>x.strengthRaw).filter(Boolean);
        const yes=vals.filter(strength).length;

        return [
          [
            "Meets guideline",
            yes,
            vals.length,
            fmt(yes/(vals.length||1)*100)+"%"
          ],
          [
            "Does not meet",
            vals.length-yes,
            vals.length,
            fmt((vals.length-yes)/(vals.length||1)*100)+"%"
          ]
        ];
      })()
    )}
  `);


  /* -------------------------------------------------------
     APPENDIX LIFESTYLE FIGURES
  ------------------------------------------------------- */

  append.push(
    barChart(
      `Figure ${fn++}. Distribution of staff by sedentary behaviour (%)`,
      sedCats.map(c=>({
        label:c.label,
        count:r.filter(x=>x.sedentaryCategory===c.key).length,
        color:c.color
      }))
    )
  );

  append.push(
    barChart(
      `Figure ${fn++}. Stages of change of staff (%)`,
      readyGroups
    )
  );

  append.push(
    barChart(
      `Figure ${fn++}. Staff participating in moderate-to-vigorous aerobic physical activity (%)`,
      [
        {
          label:"Meets ≥150 min/week",
          count:r.filter(x=>aerobic(x.aerobicRaw)).length
        },
        {
          label:"Does not meet",
          count:r.filter(
            x=>x.aerobicRaw&&!aerobic(x.aerobicRaw)
          ).length
        }
      ]
    )
  );

  append.push(
    barChart(
      `Figure ${fn++}. Staff choosing healthier meal and beverage options (%)`,
      [
        {
          label:"At least 5 times/week",
          count:r.filter(x=>healthy(x.healthyRaw)).length
        },
        {
          label:"Fewer than 5 times/week",
          count:r.filter(
            x=>x.healthyRaw&&!healthy(x.healthyRaw)
          ).length
        }
      ]
    )
  );


  /* -------------------------------------------------------
     APPENDIX PERCEPTION TABLE
  ------------------------------------------------------- */

  append.push(`
    <h4>Table ${tn++}. Perception of health and well-being of staff</h4>

    ${table(
      ["Domain","Valid n","Mean","Median","SD"],
      m.perception.map(x=>[
        e(x.label),
        x.n,
        fmt(x.mean,2),
        fmt(x.median,2),
        fmt(x.sd,2)
      ])
    )}
  `);


  /* -------------------------------------------------------
     APPENDIX FITNESS RESULTS
  ------------------------------------------------------- */

  append.push(`
    <h4>Table ${tn++}. Fitness results of staff</h4>

    ${table(
      [
        "Fitness measure",
        "Valid n",
        "Mean",
        "Median",
        "SD",
        "Min",
        "Max",
        "Unit"
      ],
      m.measures
        .filter(x=>
          ["bal","shoulder","grip","sitStand","stepHR"].includes(x.key)
        )
        .map(x=>[
          e(x.label),
          x.n,
          fmt(x.mean,2),
          fmt(x.median,2),
          fmt(x.sd,2),
          fmt(x.min,2),
          fmt(x.max,2),
          e(x.unit)
        ])
    )}
  `);

  put("appendixTables",append.join(""));
  put("appendixLifestyle","");


  /* -------------------------------------------------------
     LIMITATIONS AND REPORT METADATA
  ------------------------------------------------------- */

  put(
    "limitations",
    meta.limits||
    "Blood pressure categories use the higher of the systolic or diastolic category. BMI adapted range: 18.5–22.9 kg/m². PBF adapted ranges: male 10–20%, female 18–28%. SMM categories use the supplied SMM Indicator. Sedentary behaviour categories use the user-specified thresholds: low <6 hours/day, moderate 6–8 hours/day inclusive, and high >8 hours/day. PSD perception benchmarks are 6.6, 7.3, 7.1, 6.9 and 6.8 respectively for health and well-being, sport to stay active, social connectedness, productivity and leadership support."
  );

  const report=$("report");

  if(report){
    report.dataset.recordCount=String(m.n);
    report.dataset.generatedAt=new Date().toISOString();
  }

  return m;
}

export {renderReport};
