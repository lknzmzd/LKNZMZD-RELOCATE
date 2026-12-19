// Exercise app event handlers in a small DOM/storage adapter. Real layout, CSP,
// browser date controls and downloads still require the separate Playwright suite.
const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const vm=require("node:vm");
const root=path.join(__dirname,"..");
const html=fs.readFileSync(path.join(root,"index.html"),"utf8");
const core=fs.readFileSync(path.join(root,"core.js"),"utf8");
const app=fs.readFileSync(path.join(root,"app.js"),"utf8");
const {fresh}=require("../core.js");
function harness(initial=null){
  class Element{
    constructor(tag){this.tagName=tag;this.listeners={};this.children=[];this.value="";this.checked=false;this.hidden=false;this._text="";}
    set textContent(s){this._text=String(s);this.children=[]}
    get textContent(){return this._text+this.children.map(x=>x.textContent).join(" ")}
    append(...nodes){this.children.push(...nodes);if(this.tagName==="select"&&!this.value)this.value=nodes[0].value}
    replaceChildren(...nodes){this.children=nodes;this._text=""}
    addEventListener(type,fn){(this.listeners[type]??=[]).push(fn)}
    setAttribute(k,v){this[k]=v}
    focus(){}
    reset(){}
    async dispatch(type){for(const fn of this.listeners[type]||[])await fn({target:this,preventDefault(){}})}
    click(){return this.dispatch("click")}
  }
  const nodes=Object.fromEntries([...html.matchAll(/<([a-z]+)[^>]*\sid="([^"]+)"/g)].map(([,tag,id])=>[id,new Element(tag)]));
  const events={},window={addEventListener(name,fn){events[name]=fn}};
  nodes["import-preview"].hidden=true;
  const document={getElementById(id){return nodes[id]},createElement(tag){return new Element(tag)},addEventListener(){},body:new Element("body")};
  let saved=initial,failWrite=false,failRead=false,confirmed=true;
  const localStorage={getItem(){if(failRead)throw Error("Read denied");return saved},setItem(_,value){if(failWrite)throw Error("Quota exceeded");saved=value},removeItem(){if(failWrite)throw Error("Write denied");saved=null}};
  const ctx=vm.createContext({document,window,localStorage,TextEncoder,confirm:()=>confirmed,console,crypto:{randomUUID:()=>String(Math.random()).slice(2)}});
  vm.runInContext(core+"\n"+app,ctx);
  const get=()=>saved===null?null:JSON.parse(saved);
  const click=id=>nodes[id].click();
  const submit=id=>nodes[id].dispatch("submit");
  const upload=async(raw)=>{nodes["backup-file"].files=[{size:Buffer.byteLength(raw),text:async()=>raw}];await nodes["backup-file"].dispatch("change")};
  const find=(node,label)=>node.children.flatMap(n=>[n,...find(n,label)]).filter(n=>n._text===label);
  const previewButton=label=>find(nodes["import-preview"],label)[0];
  return {nodes,click,submit,upload,get,raw:()=>saved,previewButton,find,
    writeFail(){failWrite=true},readFail(){failRead=true},confirm(value){confirmed=value},
    remoteChange(value){saved=value;events.storage({key:"lknzmzd-relocate-v1",newValue:value})}};
}
test("documents persist and expire alerts render",async()=>{
  const h=harness();h.nodes["document-type"].value="passport";h.nodes["document-state"].value="ready";h.nodes["document-expiry"].value="2000-01-01";
  await h.submit("document-form");assert.equal(h.get().documents.length,1);assert.match(h.nodes.documents.textContent,/Expired/);
  const edit=h.find(h.nodes.documents,"Edit")[0];await edit.click();h.nodes["document-expiry"].value="2099-01-01";await h.submit("document-form");assert.equal(h.get().documents.length,1);assert.equal(h.get().documents[0].expiry,"2099-01-01");
});
test("backup preview, cancel and confirm do not accidentally overwrite",async()=>{
  const h=harness(JSON.stringify(fresh())),next={...fresh(),profile:{purpose:"work",city:"Berlin",arrival:""}};
  await h.upload(JSON.stringify(next));assert.equal(h.get().profile.city,"");assert.equal(h.nodes["import-preview"].hidden,false);
  h.confirm(false);await h.previewButton("Replace local data").click();assert.equal(h.get().profile.city,"");
  h.confirm(true);await h.previewButton("Replace local data").click();assert.equal(h.get().profile.city,"Berlin");assert.equal(h.nodes.city.value,"Berlin");
});
test("invalid backup cannot replace saved data",async()=>{
  const h=harness(JSON.stringify(fresh()));await h.upload("{bad");assert.deepEqual(h.get(),fresh());assert.match(h.nodes.message.textContent,/Backup rejected/);
});
test("failed storage write keeps prior state and UI",async()=>{
  const h=harness(JSON.stringify(fresh()));h.writeFail();h.nodes.city.value="Hamburg";await h.submit("profile");assert.deepEqual(h.get(),fresh());assert.match(h.nodes.message.textContent,/Saving failed/);
});
test("stale tab refuses save and reset",async()=>{
  const h=harness(JSON.stringify(fresh())),next={...fresh(),profile:{purpose:"study",city:"Berlin",arrival:""}};
  h.remoteChange(JSON.stringify(next));h.nodes.city.value="Stale";await h.submit("profile");await h.click("reset");assert.deepEqual(h.get(),next);
});
test("corrupt storage blocks normal save but supports confirmed restore",async()=>{
  const h=harness("{bad");h.nodes.city.value="Hamburg";await h.submit("profile");assert.equal(h.raw(),"{bad");await h.upload(JSON.stringify(fresh()));await h.previewButton("Replace local data").click();assert.deepEqual(h.get(),fresh());
});
test("legacy profile migrates without wiping existing checklist",async()=>{
  const old={version:1,profile:{purpose:"work",city:"Berlin",arrival:""},tasks:{entry:true},deadlines:[{id:"old",title:"Old appointment",date:"2099-01-01",done:false}]};
  const h=harness(JSON.stringify(old));h.nodes.city.value="Hamburg";await h.submit("profile");assert.equal(h.get().version,2);assert.equal(h.get().tasks.entry,true);assert.deepEqual(h.get().deadlines,old.deadlines);
});
test("appointment edit preserves completion state",async()=>{
  const old={...fresh(),deadlines:[{id:"a",title:"Appointment",date:"2099-01-01",done:true}]};
  const h=harness(JSON.stringify(old));await h.find(h.nodes.deadlines,"Edit")[0].click();h.nodes.title.value="Updated appointment";h.nodes.date.value="2099-01-02";await h.submit("deadline");assert.deepEqual(h.get().deadlines,[{id:"a",title:"Updated appointment",date:"2099-01-02",done:true}]);
});
test("any successful mutation invalidates pending import",async()=>{
  const h=harness(JSON.stringify(fresh()));await h.upload(JSON.stringify({...fresh(),profile:{purpose:"work",city:"Berlin",arrival:""}}));h.nodes.city.value="Hamburg";await h.submit("profile");assert.equal(h.nodes["import-preview"].hidden,true);assert.equal(h.get().profile.city,"Hamburg");
});
