const test=require("node:test");
const assert=require("node:assert/strict");
const {fresh,normalize,parseBackup,daysBetween,expiryStatus,documentSummary,MAX_BACKUP_BYTES,validDate}=require("../core.js");
const day="2026-12-19";
const doc=(overrides={})=>({id:"d1",type:"passport",state:"ready",expiry:"2027-01-18",...overrides});
const withDoc=(...documents)=>({...fresh(),documents});
const checks={
  "schema v2":()=>assert.equal(fresh().version,2),
  "v1 migration preserves profile tasks and deadlines":()=>{const old={version:1,profile:{purpose:"work",city:"Oberhausen",arrival:"2026-07-02"},tasks:{entry:true},deadlines:[{id:"a",title:"Appointment",date:"2027-01-03",done:false}]};assert.deepEqual(normalize(old),{...old,version:2,documents:[]})},
  "future versions rejected":()=>assert.throws(()=>normalize({...fresh(),version:3})),
  "v2 missing documents rejected":()=>{const x=fresh();delete x.documents;assert.throws(()=>normalize(x))},
  "valid document round trip":()=>assert.deepEqual(parseBackup(JSON.stringify(withDoc(doc()))),withDoc(doc())),
  "duplicate document IDs rejected":()=>assert.throws(()=>normalize(withDoc(doc(),doc()))),
  "unknown doc type rejected":()=>assert.throws(()=>normalize(withDoc(doc({type:"unknown"})))),
  "prototype type rejected":()=>assert.throws(()=>normalize(withDoc(doc({type:"__proto__"})))),
  "prototype status rejected":()=>assert.throws(()=>normalize(withDoc(doc({state:"constructor"})))),
  "unknown status rejected":()=>assert.throws(()=>normalize(withDoc(doc({state:"valid"})))),
  "malformed doc expiry rejected":()=>assert.throws(()=>normalize(withDoc(doc({expiry:"2027-02-29"})))),
  "empty expiry retained":()=>assert.equal(normalize(withDoc(doc({expiry:""}))).documents[0].expiry,""),
  "unsafe additional metadata discarded":()=>assert.deepEqual(normalize(withDoc(doc({passportNumber:"example",file:"data:test"}))).documents[0],doc()),
  "invalid id rejected":()=>assert.throws(()=>normalize(withDoc(doc({id:"bad id"})))),
  "maximum 200 documents":()=>assert.throws(()=>normalize(withDoc(...Array.from({length:201},(_,i)=>doc({id:"d"+i}))))),
  "malformed backup rejected":()=>assert.throws(()=>parseBackup("{")),
  "oversized backup rejected":()=>assert.throws(()=>parseBackup(" ".repeat(MAX_BACKUP_BYTES+1))),
  "UTF-8 byte limit enforced":()=>assert.throws(()=>parseBackup("é".repeat(MAX_BACKUP_BYTES/2+1))),
  "date zero year rejected":()=>assert.equal(validDate("0000-01-01"),false),
  "calendar difference across DST":()=>assert.equal(daysBetween("2026-03-28","2026-03-30"),2),
  "calendar difference across leap day":()=>assert.equal(daysBetween("2028-02-28","2028-03-01"),2),
  "past expiry":()=>assert.equal(expiryStatus(doc({expiry:"2026-12-18"}),day).code,"expired"),
  "today expiry":()=>assert.equal(expiryStatus(doc({expiry:day}),day).code,"due"),
  "30 day boundary":()=>assert.equal(expiryStatus(doc(),day).code,"soon"),
  "31 day boundary":()=>assert.equal(expiryStatus(doc({expiry:"2027-01-19"}),day).code,"later"),
  "unknown expiry":()=>assert.equal(expiryStatus(doc({expiry:""}),day).code,"unknown"),
  "not applicable excluded":()=>assert.equal(expiryStatus(doc({state:"irrelevant",expiry:"2026-12-01"}),day).code,"excluded"),
  "prepared metric excludes expiry today and expired":()=>assert.deepEqual(documentSummary([doc(),doc({id:"d2",expiry:day}),doc({id:"d3",expiry:"2026-12-01"}),doc({id:"d4",state:"requested",expiry:""}),doc({id:"d5",state:"irrelevant"})],day),{total:4,prepared:1,attention:3}),
  "task false type rejection":()=>assert.throws(()=>normalize({...fresh(),tasks:{entry:"true"}})),
  "malformed deadline rejection remains":()=>assert.throws(()=>normalize({...fresh(),deadlines:[{id:"a",title:"test",date:"2027-01-01",done:"false"}]})),
};
for(const [name,fn] of Object.entries(checks))test(name,fn);
