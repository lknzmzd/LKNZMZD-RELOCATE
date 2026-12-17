const {validDate,fresh,normalize,plan,summary,status}=require("../core.js");
const assert=require("node:assert/strict");
const checks=[()=>validDate("2028-02-29"),
()=>!validDate("2026-02-29"),
()=>!validDate("2026-04-31"),
()=>!validDate("2026-1-01"),
()=>plan("work").some(t=>t[0]==="work"),
()=>!plan("study").some(t=>t[0]==="work"),
()=>plan("family").some(t=>t[0]==="family"),
()=>summary(fresh()).percent===0,
()=>{const s=fresh();s.tasks.entry=true;return summary(s).done===1},
()=>{const s=fresh();s.tasks.work=true;return summary(s).done===0},
()=>status({date:"2026-12-16",done:false},"2026-12-17")==="Overdue",
()=>status({date:"2026-12-17",done:false},"2026-12-17")==="Today",
()=>status({date:"2026-12-16",done:true},"2026-12-17")==="Completed",
()=>JSON.stringify(normalize(fresh()))===JSON.stringify(fresh()),
()=>{const s=fresh();s.tasks.unknown=true;return !("unknown" in normalize(s).tasks)},
()=>{try{normalize({version:2});return false}catch{return true}},
()=>{const s=fresh();s.deadlines=[{id:"a",title:"Visa appointment",date:"2027-01-02",done:false}];return normalize(s).deadlines.length===1},
()=>{const s=fresh();const d={id:"a",title:"Appointment",date:"2027-01-02",done:false};s.deadlines=[d,d];try{normalize(s);return false}catch{return true}}];
checks.forEach((t,i)=>assert.ok(t(),"check "+(i+1)));console.log(checks.length+" checks passed");
