"use strict";
const sources={"arrival":"https://www.make-it-in-germany.com/en/arriving-living/getting-started","visa":"https://www.make-it-in-germany.com/en/visa-recognition/apply-for-visa","housing":"https://www.make-it-in-germany.com/en/arriving-living/getting-started/housing-registration","registration":"https://verwaltung.bund.de/leistungsverzeichnis/DE/leistung/99115005104000","insurance":"https://www.make-it-in-germany.com/en/arriving-living/getting-started/health-insurance"};
const catalog=[["entry","Before moving","Confirm entry and residence requirements","Ask the responsible authority which process applies to your nationality, existing permit and purpose of stay.","visa","all"],["identity","Before moving","Prepare identity and supporting documents","Check the authority's specific document list, translations and validity requirements.","visa","all"],["housing","Before moving","Arrange accommodation","Confirm housing availability and prepare for address registration.","housing","all"],["insurance","Before moving","Confirm health insurance coverage","Check which coverage applies from arrival and how to avoid gaps.","insurance","all"],["work","Before moving","Confirm work authorization and employer paperwork","Confirm authorization before starting employment; check your employer's requirements.","visa","work"],["study","Before moving","Confirm enrollment and study paperwork","Verify the institution's and immigration authority's requirements.","visa","study"],["family","Before moving","Confirm family-related requirements","Check the appropriate process with the competent authority.","visa","family"],["registration","After arrival","Arrange address registration (Anmeldung)","Confirm local appointment availability, required documents and applicable deadline.","registration","all"],["permit","After arrival","Check residence title and renewal needs","Verify whether a residence title or appointment is needed for your circumstances.","visa","all"],["bank","After arrival","Arrange banking","Compare account options and check identification requirements.","arrival","all"],["settle","After arrival","Arrange daily services","Plan mobile service, transport and local support.","arrival","all"]];
function validDate(v){if(typeof v!=="string"||!/^\d{4}-\d{2}-\d{2}$/.test(v)||v.startsWith("0000-"))return false;const d=new Date(v+"T00:00:00Z");return !Number.isNaN(d.valueOf())&&d.toISOString().slice(0,10)===v}
function fresh(){return {version:2,profile:{purpose:"other",city:"",arrival:""},tasks:{},deadlines:[],documents:[]}}
function normalize(x){if(!x||!([1,2].includes(x.version)))throw Error("Unsupported data version");const p=x.profile;if(!p||!["work","study","family","other"].includes(p.purpose)||typeof p.city!=="string"||p.city.length>100||!(p.arrival===""||validDate(p.arrival)))throw Error("Invalid profile");if(!x.tasks||typeof x.tasks!=="object"||Array.isArray(x.tasks)||!Array.isArray(x.deadlines)||x.deadlines.length>200)throw Error("Invalid data");const tasks={};for(const [id] of catalog){if(Object.hasOwn(x.tasks,id)&&typeof x.tasks[id]!=="boolean")throw Error("Invalid checklist status");if(x.tasks[id]===true)tasks[id]=true;}const ids=new Set();const deadlines=x.deadlines.map(d=>{if(!d||typeof d.id!=="string"||!/^[a-zA-Z0-9-]{1,80}$/.test(d.id)||ids.has(d.id)||typeof d.title!=="string"||!d.title.trim()||d.title.length>120||!validDate(d.date)||typeof d.done!=="boolean")throw Error("Invalid deadline");ids.add(d.id);return {id:d.id,title:d.title.trim(),date:d.date,done:d.done}});return {version:2,profile:{purpose:p.purpose,city:p.city.trim(),arrival:p.arrival},tasks,deadlines,documents:normalizeDocuments(x.version===1?[]:x.documents)}}
function plan(purpose){return catalog.filter(t=>t[5]==="all"||t[5]===purpose)}
function summary(state){const list=plan(state.profile.purpose);const done=list.filter(t=>state.tasks[t[0]]===true).length;return {total:list.length,done,percent:Math.round(done/list.length*100)}}
function status(d,today){if(d.done)return "Completed";if(d.date<today)return "Overdue";if(d.date===today)return "Today";return "Upcoming"}



// These are examples for personal organization, NOT an official requirements list.
const documentTypes=Object.freeze({
  passport:"Passport / identity document",visa:"Visa",permit:"Residence permit",
  employment:"Employment paperwork",enrollment:"Enrollment paperwork",
  housing:"Housing paperwork",insurance:"Insurance paperwork",
  registration:"Registration paperwork",translation:"Translation / certification",other:"Other document"
});
const documentStates=Object.freeze({needed:"To prepare",requested:"Requested",ready:"Prepared",irrelevant:"Not applicable"});
const MAX_ITEMS=200,MAX_BACKUP_BYTES=256*1024;
function normalizeDocuments(list){
  if(!Array.isArray(list)||list.length>MAX_ITEMS)throw Error("Invalid document list");
  const ids=new Set();
  return list.map(d=>{
    if(!d||typeof d.id!=="string"||!/^[a-zA-Z0-9-]{1,80}$/.test(d.id)||ids.has(d.id)||
      typeof d.type!=="string"||!Object.hasOwn(documentTypes,d.type)||
      typeof d.state!=="string"||!Object.hasOwn(documentStates,d.state)||
      !(d.expiry===""||validDate(d.expiry)))throw Error("Invalid or duplicate document");
    ids.add(d.id);
    return {id:d.id,type:d.type,state:d.state,expiry:d.expiry};
  });
}
function parseBackup(raw){
  if(typeof raw!=="string"||new TextEncoder().encode(raw).length>MAX_BACKUP_BYTES)throw Error("Backup exceeds 256 KB");
  let value;
  try{value=JSON.parse(raw)}catch{throw Error("Invalid JSON backup")}
  return normalize(value);
}
function daysBetween(from,to){
  if(!validDate(from)||!validDate(to))throw Error("Invalid calendar date");
  return (Date.parse(to+"T00:00:00Z")-Date.parse(from+"T00:00:00Z"))/86400000;
}
function expiryStatus(doc,today){
  if(doc.state==="irrelevant")return {code:"excluded",label:"Not applicable"};
  if(!doc.expiry)return {code:"unknown",label:"No expiry recorded"};
  const days=daysBetween(today,doc.expiry);
  if(days<0)return {code:"expired",label:"Expired "+(-days)+" day(s) ago"};
  if(days===0)return {code:"due",label:"Expires today"};
  if(days<=30)return {code:"soon",label:"Expires in "+days+" day(s)"};
  return {code:"later",label:"Expires in "+days+" day(s)"};
}
function documentSummary(documents,today){
  const relevant=documents.filter(d=>d.state!=="irrelevant");
  return {total:relevant.length,
    prepared:relevant.filter(d=>d.state==="ready"&&!["expired","due"].includes(expiryStatus(d,today).code)).length,
    attention:relevant.filter(d=>["expired","due","soon"].includes(expiryStatus(d,today).code)).length};
}
if(typeof module!=="undefined")module.exports={validDate,fresh,normalize,plan,summary,status,documentTypes,documentStates,MAX_ITEMS,MAX_BACKUP_BYTES,parseBackup,daysBetween,expiryStatus,documentSummary};
