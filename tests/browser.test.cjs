// Requires playwright and Chromium for development; app itself has no runtime dependencies.
const {chromium}=require("playwright");
const assert=require("node:assert/strict");
const http=require("node:http");
const fs=require("node:fs/promises");
const path=require("node:path");
const root=path.join(__dirname,"..");
const key="lknzmzd-relocate-v1";
const {fresh}=require("../core.js");
const server=http.createServer(async(req,res)=>{
  const files={"/":"index.html","/styles.css":"styles.css","/core.js":"core.js","/app.js":"app.js"};
  const file=files[req.url];if(!file){res.writeHead(404);res.end();return}
  res.setHeader("Content-Type",file.endsWith(".js")?"text/javascript":file.endsWith(".css")?"text/css":"text/html");
  res.end(await fs.readFile(path.join(root,file)));
});
(async()=>{
  await new Promise(resolve=>server.listen(0,"127.0.0.1",resolve));
  let browser;let count=0;
  try{
    browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,headless:true,args:["--no-sandbox"]});
    const context=await browser.newContext({viewport:{width:1280,height:850},acceptDownloads:true});
    const page=await context.newPage(),errors=[];
    page.on("pageerror",err=>errors.push(err.message));
    page.on("dialog",d=>d.accept());
    const base="http://127.0.0.1:"+server.address().port;
    const check=async(name,fn)=>{await fn();count++;console.log("PASS",name)};
    const stored=()=>page.evaluate(k=>JSON.parse(localStorage.getItem(k)),key);
    const upload=async(data)=>{await page.locator("#backup-file").setInputFiles({name:"backup.json",mimeType:"application/json",buffer:Buffer.from(data)})};
    await page.goto(base);
    await check("v1 migration retains old data",async()=>{
      await page.evaluate(k=>localStorage.setItem(k,JSON.stringify({version:1,profile:{purpose:"work",city:"Oberhausen",arrival:"2026-07-02"},tasks:{entry:true},deadlines:[{id:"legacy",title:"Old appointment",date:"2027-01-02",done:false}]})),key);
      await page.reload();assert.equal(await page.locator("#city").inputValue(),"Oberhausen");assert.equal(await page.locator("#task-entry").isChecked(),true);assert.match(await page.locator("#deadlines").innerText(),/Old appointment/);
    });
    await check("add document persists and upgrades storage",async()=>{
      await page.selectOption("#document-type","passport");await page.selectOption("#document-state","ready");await page.fill("#document-expiry","2099-01-01");await page.click("#document-submit");
      const x=await stored();assert.equal(x.version,2);assert.equal(x.documents.length,1);assert.equal(x.deadlines[0].id,"legacy");assert.equal(x.tasks.entry,true);
      await page.reload();assert.match(await page.locator("#documents").innerText(),/Passport/);
    });
    await check("edit expiry triggers alert",async()=>{
      await page.getByRole("button",{name:"Edit Passport / identity document"}).click();await page.fill("#document-expiry","2000-01-01");await page.click("#document-submit");
      assert.match(await page.locator("#documents").innerText(),/Expired/);assert.match(await page.locator("#doc-summary").innerText(),/0\s+Marked prepared/);
    });
    await check("appointment editing preserves completion",async()=>{
      await page.getByRole("checkbox",{name:"Complete Old appointment"}).check();
      await page.getByRole("button",{name:"Edit Old appointment"}).click();await page.fill("#title","New appointment");await page.fill("#date","2099-03-01");await page.click("#deadline-submit");
      assert.equal((await stored()).deadlines[0].done,true);assert.match(await page.locator("#deadlines").innerText(),/New appointment/);
    });
    await check("export contains matching state",async()=>{
      const [download]=await Promise.all([page.waitForEvent("download"),page.click("#export")]);
      assert.deepEqual(JSON.parse(await fs.readFile(await download.path(),"utf8")),await stored());
    });
    await check("invalid backup leaves state untouched",async()=>{
      const prior=await stored();await upload("{broken");await page.waitForFunction(()=>document.querySelector("#message").textContent.includes("Backup rejected"));assert.deepEqual(await stored(),prior);
    });
    await check("valid preview does not mutate until confirmation",async()=>{
      const prior=await stored();await upload(JSON.stringify(fresh()));await page.locator("#import-preview").waitFor({state:"visible"});assert.deepEqual(await stored(),prior);
      await page.getByRole("button",{name:"Cancel",exact:true}).click();assert.deepEqual(await stored(),prior);
    });
    await check("restore persists selected backup",async()=>{
      const backup={...fresh(),profile:{purpose:"study",city:"Berlin",arrival:""},documents:[{id:"b1",type:"visa",state:"requested",expiry:"2099-01-01"}]};
      await upload(JSON.stringify(backup));await page.getByRole("button",{name:"Replace local data"}).click();assert.deepEqual(await stored(),backup);assert.equal(await page.locator("#city").inputValue(),"Berlin");
    });
    await check("stale tab cannot overwrite another tab's changes",async()=>{
      const second=await context.newPage();await second.goto(base);await second.fill("#city","Hamburg");await second.getByRole("button",{name:"Save profile"}).click();
      await page.waitForFunction(()=>document.querySelector("#message").textContent.includes("Another tab"));await page.fill("#city","Stale");await page.getByRole("button",{name:"Save profile"}).click();assert.equal((await stored()).profile.city,"Hamburg");await second.close();await page.reload();
    });
    await check("corrupt data survives ordinary save",async()=>{
      await page.evaluate(k=>localStorage.setItem(k,"{broken"),key);await page.reload();await page.fill("#city","Try");await page.getByRole("button",{name:"Save profile"}).click();assert.equal(await page.evaluate(k=>localStorage.getItem(k),key),"{broken");
      await upload(JSON.stringify(fresh()));await page.getByRole("button",{name:"Replace local data"}).click();assert.deepEqual(await stored(),fresh());
    });
    await check("mobile viewport has no horizontal overflow",async()=>{
      await page.setViewportSize({width:390,height:844});assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth),true);
    });
    await check("local reset clears storage",async()=>{
      await page.click("#reset");assert.equal(await page.evaluate(k=>localStorage.getItem(k),key),null);
    });
    assert.deepEqual(errors,[]);console.log(count+" browser scenarios passed; no uncaught page errors");
  }finally{if(browser)await browser.close();await new Promise(resolve=>server.close(resolve))}
})().catch(err=>{console.error(err);process.exitCode=1});
