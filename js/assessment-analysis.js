/** Data-driven descriptive statistics. No clinical cut-offs are invented. */
export const readinessStages = ["Precontemplation", "Contemplation", "Preparation", "Action", "Maintenance"];
export const numericValues = (records, key) => records.map(r => r[key]).filter(v => typeof v === "number" && Number.isFinite(v));
export const average = values => values.length ? values.reduce((a,b)=>a+b,0)/values.length : null;
export function median(values){ if(!values.length)return null;const s=[...values].sort((a,b)=>a-b),m=Math.floor(s.length/2);return s.length%2?s[m]:(s[m-1]+s[m])/2; }
export function standardDeviation(values){ if(values.length<2)return null;const mean=average(values);return Math.sqrt(values.reduce((s,v)=>s+(v-mean)**2,0)/(values.length-1)); }
export function summary(records,key){const v=numericValues(records,key);return {n:v.length,mean:average(v),median:median(v),sd:standardDeviation(v),min:v.length?Math.min(...v):null,max:v.length?Math.max(...v):null};}
export function counts(records,key){const out={};for(const r of records){const value=String(r[key]??"").trim();if(value)out[value]=(out[value]||0)+1;}return out;}
export function categorySummary(records,key){const count=counts(records,key),n=Object.values(count).reduce((a,b)=>a+b,0);return {n,missing:records.length-n,categories:Object.entries(count).map(([label,count])=>({label,count,percent:n?count/n*100:null}))};}
export function crossCounts(records,category,group){const out={};for(const r of records){const g=String(r[group]??"").trim(),c=String(r[category]??"").trim();if(!g||!c)continue;out[g]??={};out[g][c]=(out[g][c]||0)+1;}return out;}
export function subgroupTable(records,category,group){const matrix=crossCounts(records,category,group);return Object.entries(matrix).map(([groupName,cells])=>{const n=Object.values(cells).reduce((a,b)=>a+b,0);return {group:groupName,n,categories:Object.entries(cells).map(([label,count])=>({label,count,percent:n?count/n*100:0}))};});}
export function analyse(records){
 const measureDefs=[
  ["bmi","BMI","kg/m²"],["fat","Percentage body fat","%"],["smm","Skeletal muscle mass","kg"],["sbp","Systolic blood pressure","mmHg"],["dbp","Diastolic blood pressure","mmHg"],
  ["bal","Single-leg balance","seconds"],["shoulder","Shoulder mobility (left/right average)","cm"],["grip","Handgrip strength","kg"],["sitStand","Sit-to-Stand","repetitions"],["stepHR","3-minute step-test recovery heart rate","bpm"]
 ];
 const measures=measureDefs.map(([key,label,unit])=>({key,label,unit,...summary(records,key)}));
 const behaviorDefs=[
  {key:"aerobic",label:"Moderate-to-vigorous aerobic activity",unit:"minutes/week",target:"≥150 minutes/week",test:v=>v>=150},
  {key:"strengthDays",label:"Muscle-strengthening activity",unit:"days/week",target:"≥2 days/week",test:v=>v>=2},
  {key:"healthyChoices",label:"Healthier food and beverage choices",unit:"times/week",target:"≥5 times/week",test:v=>v>=5},
  {key:"sedentary",label:"Sedentary time",unit:"hours/day",target:"≤8 hours/day",test:v=>v<=8}
 ];
 const behavior=behaviorDefs.map(d=>{const vals=numericValues(records,d.key),met=vals.filter(d.test).length;return {...d,n:vals.length,missing:records.length-vals.length,mean:average(vals),met,notMet:vals.length-met,percent:vals.length?met/vals.length*100:null};});
 const readiness=counts(records,"readiness"),rN=Object.values(readiness).reduce((a,b)=>a+b,0);
 const perceptionDefs=[["perHealth","Health and well-being"],["perActive","Sport to stay active"],["perSocial","Social connectedness"],["perProductivity","Productivity"],["perLeadership","Leadership support"]];
 const perception=perceptionDefs.map(([key,label])=>({key,label,...summary(records,key)}));
 const demographics=["age","sex","designation"].map(key=>({key,label:key==="age"?"Age group":key==="sex"?"Sex":"Designation",...categorySummary(records,key)}));
 return {n:records.length,measures,behavior,readiness,rN,perception,demographics};
}
