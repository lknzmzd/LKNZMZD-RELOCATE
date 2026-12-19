"use strict";
const $=id=>document.getElementById(id), KEY="lknzmzd-relocate-v1";
let state=fresh(), storedRaw=null, mode="normal", editingDoc=null, editingDeadline=null, pendingImport=null, importTicket=0;
function message(s){$("message").textContent=s}
try{
  storedRaw=localStorage.getItem(KEY);
  if(storedRaw!==null){
    try{state=parseBackup(storedRaw)}catch{mode="corrupt";message("Saved data could not be read. Restore a verified backup or erase the saved data. Ordinary changes are blocked.")}
  }
}catch{mode="unavailable";message("Storage unavailable. Changes are session-only. Export a backup before leaving.")}
function clearImport(){
  importTicket++;pendingImport=null;$("import-preview").hidden=true;$("import-preview").replaceChildren();$("backup-file").value="";
}
function checkCurrent(){
  try{
    if(localStorage.getItem(KEY)!==storedRaw){mode="conflict";message("Another tab changed saved data. Reload before making changes.");return false}
    return true;
  }catch{message("Could not check stored data. Reload or export your current session.");return false}
}
function save(next,{restore=false}={}){
  try{next=normalize(next)}catch(e){message(e.message);return false}
  if(mode==="conflict"){message("Another tab changed saved data. Reload before making changes.");return false}
  if(mode==="corrupt"&&!restore){message("Saved data is unreadable. Restore a backup or erase it first.");return false}
  if(mode==="unavailable"){
    state=next;clearImport();message("Session-only change. Storage is unavailable; export a backup now.");return true;
  }
  if(!checkCurrent())return false;
  const raw=JSON.stringify(next);
  try{localStorage.setItem(KEY,raw)}catch{message("Saving failed. Existing data was not replaced. Export a backup or free browser storage.");return false}
  storedRaw=raw;state=next;mode="normal";clearImport();message(restore?"Backup restored.":"Saved on this device.");return true;
}
function el(tag,txt,cls){const n=document.createElement(tag);if(txt!==undefined)n.textContent=txt;if(cls)n.className=cls;return n}
function link(text,url){const a=el("a",text);a.href=url;a.target="_blank";a.rel="noopener noreferrer";return a}
function action(text,fn,label){const b=el("button",text,"small");b.type="button";if(label)b.setAttribute("aria-label",label);b.addEventListener("click",fn);return b}
function today(){const d=new Date();return [d.getFullYear(),String(d.getMonth()+1).padStart(2,"0"),String(d.getDate()).padStart(2,"0")].join("-")}
function newId(){return globalThis.crypto?.randomUUID?.()||Date.now()+"-"+Math.random().toString(36).slice(2)}
function fill(){for(const k of ["city","purpose","arrival"])$(k).value=state.profile[k]}
function resetDocumentForm(){editingDoc=null;$("document-form").reset();$("document-submit").textContent="Add document";$("document-cancel").hidden=true}
function resetDeadlineForm(){editingDeadline=null;$("deadline").reset();$("deadline-submit").textContent="Add";$("deadline-cancel").hidden=true}
function beginDoc(d){editingDoc=d.id;$("document-type").value=d.type;$("document-state").value=d.state;$("document-expiry").value=d.expiry;$("document-submit").textContent="Save document";$("document-cancel").hidden=false;$("document-type").focus()}
function beginDeadline(d){editingDeadline=d.id;$("title").value=d.title;$("date").value=d.date;$("deadline-submit").textContent="Save appointment";$("deadline-cancel").hidden=false;$("title").focus()}
function render(){
  const s=summary(state),dateNow=today();
  $("percent").textContent=s.percent+"%";$("progress").value=s.percent;$("count").textContent=s.done+" of "+s.total+" planning tasks completed";
  const root=$("tasks");root.replaceChildren();let phase="";
  for(const [id,group,title,desc,source] of plan(state.profile.purpose)){
    if(phase!==group){root.append(el("h3",group));phase=group}
    const row=el("div",undefined,"task"),box=document.createElement("input"),body=el("div"),label=el("label",title);
    box.type="checkbox";box.id="task-"+id;label.htmlFor=box.id;box.checked=state.tasks[id]===true;
    box.addEventListener("change",()=>{save({...state,tasks:{...state.tasks,[id]:box.checked}});render();$("task-"+id)?.focus()});
    body.append(label,el("p",desc),link("Official guidance ↗",sources[source]));row.append(box,body);root.append(row)
  }
  const metrics=$("doc-summary"),ds=documentSummary(state.documents,dateNow);metrics.replaceChildren();
  for(const [label,value] of [["Applicable",ds.total],["Marked prepared*",ds.prepared],["Expiry attention",ds.attention]]){
    const metric=el("div",undefined,"metric");metric.append(el("strong",String(value)),el("span",label));metrics.append(metric)
  }
  $("doc-count").textContent=state.documents.length+" tracked";
  const docs=$("documents");docs.replaceChildren();
  docs.append(el("p","*Self-reported preparation only; expired or expiring-today items do not count as prepared. No recorded expiry does not establish validity.","muted"));
  if(!state.documents.length)docs.append(el("p","No documents added.","muted"));
  const docRank={expired:0,due:1,soon:2,later:3,unknown:4,excluded:5};
  for(const d of [...state.documents].sort((a,b)=>docRank[expiryStatus(a,dateNow).code]-docRank[expiryStatus(b,dateNow).code]||(a.expiry||"9999-12-31").localeCompare(b.expiry||"9999-12-31"))){
    const title=documentTypes[d.type],expiry=expiryStatus(d,dateNow),row=el("div",undefined,"document-row"),body=el("div"),actions=el("div",undefined,"actions");
    body.append(el("strong",title),el("p",documentStates[d.state]),el("p",(d.expiry?d.expiry+" · ":"")+expiry.label,"status-"+expiry.code));
    actions.append(action("Edit",()=>beginDoc(d),"Edit "+title),action("Remove",()=>{
      if(confirm("Remove this document entry?")&&save({...state,documents:state.documents.filter(x=>x.id!==d.id)})){
        if(editingDoc===d.id)resetDocumentForm();render();
      }
    },"Remove "+title));row.append(body,actions);docs.append(row)
  }
  const dest=$("deadlines");dest.replaceChildren();
  if(!state.deadlines.length)dest.append(el("p","No deadlines added.","muted"));
  for(const d of [...state.deadlines].sort((a,b)=>Number(a.done)-Number(b.done)||a.date.localeCompare(b.date))){
    const row=el("div",undefined,"deadline"),box=document.createElement("input"),body=el("div"),actions=el("div",undefined,"actions");
    box.type="checkbox";box.id="deadline-"+d.id;box.setAttribute("aria-label","Complete "+d.title);box.checked=d.done;
    box.addEventListener("change",()=>{save({...state,deadlines:state.deadlines.map(x=>x.id===d.id?{...x,done:box.checked}:x)});render();$("deadline-"+d.id)?.focus()});
    body.append(el("strong",d.title),el("p",d.date+" · "+status(d,dateNow)));
    actions.append(action("Edit",()=>beginDeadline(d),"Edit "+d.title),action("Remove",()=>{
      if(confirm("Remove this deadline?")&&save({...state,deadlines:state.deadlines.filter(x=>x.id!==d.id)})){
        if(editingDeadline===d.id)resetDeadlineForm();render()
      }
    },"Remove "+d.title));
    row.append(box,body,actions);dest.append(row)
  }
}
$("profile").addEventListener("submit",e=>{e.preventDefault();if(save({...state,profile:{city:$("city").value,purpose:$("purpose").value,arrival:$("arrival").value}})){fill();render()}});
function populate(id,options){for(const [v,label] of Object.entries(options)){const option=el("option",label);option.value=v;$(id).append(option)}}
populate("document-type",documentTypes);populate("document-state",documentStates);
$("document-form").addEventListener("submit",e=>{
  e.preventDefault();
  if(!editingDoc&&state.documents.length>=MAX_ITEMS){message("Maximum 200 documents.");return}
  const doc={id:editingDoc||newId(),type:$("document-type").value,state:$("document-state").value,expiry:$("document-expiry").value};
  const documents=editingDoc?state.documents.map(x=>x.id===editingDoc?doc:x):[...state.documents,doc];
  if(save({...state,documents})){resetDocumentForm();render()}
});
$("document-cancel").addEventListener("click",resetDocumentForm);
$("deadline").addEventListener("submit",e=>{
  e.preventDefault();
  if(!editingDeadline&&state.deadlines.length>=MAX_ITEMS){message("Maximum 200 deadlines.");return}
  const previous=state.deadlines.find(x=>x.id===editingDeadline);
  const deadline={id:previous?.id||newId(),title:$("title").value,date:$("date").value,done:previous?.done||false};
  const deadlines=previous?state.deadlines.map(x=>x.id===previous.id?deadline:x):[...state.deadlines,deadline];
  if(save({...state,deadlines})){resetDeadlineForm();render()}
});
$("deadline-cancel").addEventListener("click",resetDeadlineForm);
$("export").addEventListener("click",()=>{
  const url=URL.createObjectURL(new Blob([JSON.stringify(state,null,2)],{type:"application/json"})),a=el("a");
  a.href=url;a.download="relocate-backup.json";document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
});
$("import").addEventListener("click",()=>{clearImport();$("backup-file").click()});
$("backup-file").addEventListener("change",async e=>{
  const file=e.target.files[0];if(!file)return;
  clearImport();const ticket=importTicket;
  try{
    if(file.size>MAX_BACKUP_BYTES)throw Error("Backup exceeds 256 KB");
    const candidate=parseBackup(await file.text());
    if(ticket!==importTicket)return;
    pendingImport=candidate;const preview=$("import-preview");preview.hidden=false;
    preview.append(el("strong","Backup preview"),el("p",candidate.documents.length+" documents · "+candidate.deadlines.length+" deadlines · "+Object.keys(candidate.tasks).length+" checked tasks"),
      el("p","Restoring replaces this device's current data. Export your current data first if needed."),
      action("Replace local data",()=>{
        if(!pendingImport)return;
        if(!confirm("Replace all current RELOCATE data with this backup?"))return;
        if(save(pendingImport,{restore:true})){fill();resetDocumentForm();resetDeadlineForm();render()}
      }),action("Cancel",clearImport));
    message("Valid backup. Review before replacing current data.");
  }catch(err){if(ticket===importTicket)message("Backup rejected: "+err.message)}
});
$("reset").addEventListener("click",()=>{
  if(!confirm("Erase all RELOCATE data from this browser?"))return;
  if(mode==="conflict"){message("Reload before erasing data.");return}
  if(mode==="unavailable"){state=fresh();clearImport();fill();resetDocumentForm();resetDeadlineForm();render();message("Session cleared. Browser storage remains inaccessible; clear this site’s data manually if needed.");return}
  if(!checkCurrent())return;
  try{
    localStorage.removeItem(KEY);storedRaw=null;state=fresh();mode="normal";clearImport();fill();resetDocumentForm();resetDeadlineForm();render();message("Local data erased.")
  }catch{message("Could not erase stored data. Clear this site's browser data manually.")}
});
window.addEventListener("storage",e=>{
  if((e.key===KEY||e.key===null)&&mode!=="unavailable"&&e.newValue!==storedRaw){mode="conflict";clearImport();message("Another tab changed saved data. Reload before making changes.")}
});
for(const [key,title] of Object.entries({arrival:"First steps in Germany",visa:"Visa application guidance",housing:"Housing and registration",registration:"Federal registration service",insurance:"Health insurance"}))$("sources").append(link(title+" ↗",sources[key]));
fill();render();document.addEventListener("visibilitychange",()=>{if(!document.hidden)render()});window.addEventListener("focus",render);
