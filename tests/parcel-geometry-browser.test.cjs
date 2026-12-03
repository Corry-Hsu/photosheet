'use strict';
const fs=require('fs'),path=require('path'),http=require('http'),assert=require('node:assert/strict'),crypto=require('crypto');
let chromium;try{({chromium}=require('playwright'))}catch{({chromium}=require(path.join(process.env.PHOTOSHEET_TEST_NODE_MODULES||path.join(process.env.USERPROFILE,'.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules'),'playwright')))}
const root=path.resolve(__dirname,'..'),G=require('../parcel-geometry-core.js');
const hash=b=>crypto.createHash('sha256').update(b).digest('hex');
const ring=[[120,22],[120.01,22],[120.01,22.01],[120,22]],county='屏東縣',code='0582';
const f={county,code,lot:'1198',polygons:[[ring,ring],[ring]]};
function fixture(version='1') {
  const files=new Map(),put=o=>{const b=Buffer.from(JSON.stringify(o)),h=hash(b);files.set(h+'.json',b);return {file:h+'.json',hash:h,bytes:b.length};};
  const d=put({schemaVersion:1,county,code,features:[version==='1'?f:{...f,polygons:[[[[120.1,22],[120.11,22],[120.11,22.01],[120.1,22]]]]}]}),idx=put({schemaVersion:1,county,code,lots:{1198:d}});
  const sections=[{county,code,district:'東港鎮',section:'關帝段',index:idx,records:1}];files.set('catalog.json',Buffer.from(JSON.stringify({schemaVersion:1,version:hash(JSON.stringify(sections)+'\n'),sections})));
  return {files,chunk:d.file};
}
const parcel={county,district:'東港鎮',section:'關帝段',sectionCode:code,lot:'1198'};
const task={id:'synthetic',type:'雜草垃圾',district:parcel.district,section:parcel.section,sectionCode:code,parcels:[parcel],items:[],resultDate:'2026-12-03',navigation:{point:[120.1,22.1],confirmed:true},parcelChoices:{keep:'local'},unknown:{protected:1}};
async function main(){
  const server=http.createServer((req,res)=>{if(req.url==='/harness'){res.setHeader('Content-Type','text/html; charset=utf-8');res.end('<html><body>test</body></html>');return;}let name=decodeURIComponent(req.url.split('?')[0]);const file=path.resolve(root,'.'+(name==='/'?'/index.html':name));if(!file.startsWith(root+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile()){res.writeHead(404);res.end();return;}res.setHeader('Content-Type',({'.js':'application/javascript; charset=utf-8','.html':'text/html; charset=utf-8','.json':'application/json','.css':'text/css'})[path.extname(file)]||'application/octet-stream');fs.createReadStream(file).pipe(res);}).listen(0,'127.0.0.1');
  await new Promise(r=>server.on('listening',r));const url='http://127.0.0.1:'+server.address().port;
  const browser=await chromium.launch({channel:'msedge',headless:true}),report={synthetic:[],realData:{},pageErrors:[]};
  try {
    async function harness(mode='ok') {
      const ctx=await browser.newContext(),page=await ctx.newPage(),fx=fixture(),requests=[];page.on('pageerror',e=>report.pageErrors.push(e.message));let release,delay;
      if(mode==='delayed'||mode==='timeout')delay=new Promise(r=>release=r);
      await ctx.route('**/*',async route=>{
        const u=route.request().url();if(!u.startsWith(url))return route.abort();
        if(u.includes('/data/land-geometry/')) {
          const name=u.split('/').at(-1);requests.push(name);
          if((mode==='delayed'||mode==='timeout')&&name===fx.chunk)await delay;
          if(mode==='404')return route.fulfill({status:404,body:''});if(mode==='offline')return route.abort();if(mode==='json')return route.fulfill({body:'{'});if(mode==='schema'&&name==='catalog.json')return route.fulfill({body:JSON.stringify({schemaVersion:99})});
          let body=fx.files.get(name);if(!body)return route.fulfill({status:404,body:''});
          if(mode==='corrupt'&&name===fx.chunk)body=Buffer.from('{}');
          return route.fulfill({contentType:'application/json',body});
        }
        return route.continue();
      });
      await page.goto(url+'/harness');await page.evaluate(async()=>{await new Promise((yes,no)=>{const r=indexedDB.open('photosheet-static-v1',2);r.onupgradeneeded=()=>{for(const n of ['state','geo','photos'])r.result.createObjectStore(n,{keyPath:'id'});r.transaction.objectStore('photos').createIndex('personTask',['person','taskId']);};r.onsuccess=()=>{r.result.close();yes()};r.onerror=()=>no(r.error);});});
      for(const script of ['core.js','db.js','parcel-geometry-core.js','parcel-geometry.js'])await page.addScriptTag({url:url+'/'+script});
      await page.evaluate(async t=>{
        window.state={id:'manager',tasks:[t],sectionReference:[]};window.geo=[];window.statuses=[];
        await Store.replaceManager(state,{features:[]});
        window.loader=ParcelGeometry.create({state:()=>state,features:()=>geo,apply:f=>{geo=f},status:(s,e)=>statuses.push({s,e})});
      },task);
      return {ctx,page,requests,release,fx};
    }
    let h=await harness();
    await h.page.evaluate(()=>{window.before=JSON.stringify(state);loader.schedule();});
    await h.page.waitForFunction(()=>geo.length===1);assert.equal(await h.page.evaluate(()=>JSON.stringify(state)),await h.page.evaluate(()=>before));
    assert.equal(await h.page.evaluate(()=>geo[0].polygons.length),2);assert.equal(h.requests.length,3);
    await h.page.evaluate(async()=>{geo=[];await Store.saveGeo({features:[]});loader.retry()});await h.page.waitForFunction(()=>geo.length===1);assert.equal(h.requests.length,4,'same-version artifacts cached');
    // Persistence failures retain the full existing geo store and support retry.
    await h.page.evaluate(async()=>{window.oldAppend=Store.appendCatalogGeometry;geo=[];await Store.saveGeo({features:[]});Store.appendCatalogGeometry=async()=>{throw Error('quota injected')};loader.retry()});
    await h.page.waitForFunction(()=>statuses.some(x=>x.s.includes('quota injected')));assert.equal(await h.page.evaluate(()=>geo.length),0);assert.equal(await h.page.evaluate(async()=>(await Store.getGeo()).features.length),0);
    await h.page.evaluate(()=>{Store.appendCatalogGeometry=oldAppend;loader.retry()});await h.page.waitForFunction(()=>geo.length===1);
    await h.page.evaluate(async()=>{geo=[{...geo[0],id:'manual',polygons:[geo[0].polygons[0]]}];await Store.saveGeo({features:geo});window.oldGeo=JSON.stringify(geo);loader.retry()});
    await h.page.waitForFunction(()=>statuses.some(x=>x.s.includes('本機衝突')));assert.equal(await h.page.evaluate(()=>JSON.stringify(geo)),await h.page.evaluate(()=>oldGeo));assert.equal(await h.page.evaluate(async()=>(await Store.get('geometryCache','conflicts')).conflicts.length),1);
    const nextVersion=fixture('2');h.fx.files.clear();for(const [k,v] of nextVersion.files)h.fx.files.set(k,v);const previousRequests=h.requests.length;await h.page.evaluate(()=>loader.retry());await h.page.waitForFunction(()=>statuses.filter(x=>x.s.includes('本機衝突')).length===2);assert.equal(h.requests.length-previousRequests,3);assert.equal(await h.page.evaluate(()=>JSON.stringify(geo)),await h.page.evaluate(()=>oldGeo));
    report.synthetic.push('new content version fetches new artifacts and retains prior local geometry');
    report.synthetic.push('lazy 3 requests, persistent hash cache, protected task fields, holes/parts, quota rollback/retry, local conflict retention');await h.ctx.close();
    for(const mode of ['404','corrupt','offline','json','schema']) {
      h=await harness(mode);await h.page.evaluate(()=>loader.schedule());await h.page.waitForFunction(()=>statuses.some(x=>x.e));assert.equal(await h.page.evaluate(()=>geo.length),0);await h.ctx.close();
    }
    report.synthetic.push('404, offline, malformed JSON/schema and corrupt hash preserve geo');
    h=await harness('delayed');await h.page.evaluate(()=>loader.schedule());await h.page.waitForFunction(()=>true);while(!h.requests.includes(h.fx.chunk))await new Promise(r=>setTimeout(r,30));
    await h.page.evaluate(async()=>{state.tasks=[];await Store.put('state',state);loader.schedule()});h.release();await h.page.waitForTimeout(300);assert.equal(await h.page.evaluate(()=>geo.length),0);assert.equal(await h.page.evaluate(async()=>(await Store.getGeo()).features.length),0);await h.ctx.close();
    report.synthetic.push('delete during fetch cancels stale result');
    h=await harness('delayed');await h.page.evaluate(()=>loader.schedule());while(!h.requests.includes(h.fx.chunk))await new Promise(r=>setTimeout(r,30));
    await h.page.evaluate(async()=>{await Store.put('state',{...state,otherTab:'changed'})});h.release();await h.page.waitForFunction(()=>statuses.some(x=>x.s.includes('資料已變更')));assert.equal(await h.page.evaluate(()=>geo.length),0);await h.ctx.close();
    report.synthetic.push('other-tab state compare-and-swap rejection');
    h=await harness();await h.page.evaluate(()=>{window.realPut=Store.put;Store.put=async function(n,v){if(n==='geometryCache')throw Error('cache quota injected');return realPut.call(this,n,v)};loader.schedule()});await h.page.waitForFunction(()=>statuses.some(x=>x.s.includes('cache quota injected')));assert.equal(await h.page.evaluate(()=>geo.length),0);await h.page.evaluate(()=>{Store.put=realPut;loader.retry()});await h.page.waitForFunction(()=>geo.length===1);await h.ctx.close();
    h=await harness();await h.page.evaluate(async()=>{await Store.put('photos',{id:'safe',person:'manager',taskId:'synthetic',blob:new Blob(['safe'])});window.realWrite=Store.writeGeo;Store.writeGeo=function(t,g){realWrite.call(this,t,g);t.abort()};loader.schedule()});await h.page.waitForFunction(()=>statuses.some(x=>x.e));assert.equal(await h.page.evaluate(async()=>(await Store.getGeo()).features.length),0);assert.equal(await h.page.evaluate(async()=>(await Store.all('photos')).length),1);assert.equal(await h.page.evaluate(async()=>!!await Store.get('geometryCache','conflicts')),false);await h.page.evaluate(()=>{Store.writeGeo=realWrite;loader.retry()});await h.page.waitForFunction(()=>geo.length===1);await h.ctx.close();
    report.synthetic.push('cache quota failure/retry and actual IDB abort preserve geo/photos/conflict metadata');
    h=await harness('timeout');await h.page.evaluate(()=>{const old=setTimeout;window.setTimeout=(fn,ms,...args)=>old(fn,ms===20000?40:ms,...args);loader.schedule()});await h.page.waitForFunction(()=>statuses.some(x=>x.e));assert.equal(await h.page.evaluate(()=>geo.length),0);h.release();await h.ctx.close();report.synthetic.push('fetch timeout retains existing store');

    // Real public output plus an optional PRIVATE backup, never copied to evidence.
    const backupPath=process.env.PHOTOSHEET_PRIVATE_BACKUP;
    const backup=backupPath?JSON.parse(fs.readFileSync(backupPath,'utf8')):null;
    const catalog=JSON.parse(fs.readFileSync(path.join(root,'data/land-geometry/catalog.json')));
    for(const existing of backup?[false,true]:[false]) {
      const ctx=await browser.newContext({viewport:{width:1440,height:960}}),page=await ctx.newPage(),requests=[];page.on('pageerror',e=>report.pageErrors.push(e.message));let active=0,maxActive=0,bytes=0;
      await ctx.route('**/*',async r=>{
        if(!r.request().url().startsWith(url))return r.abort();
        if(r.request().url().includes('/data/land-geometry/')){active++;maxActive=Math.max(active,maxActive);const name=r.request().url().split('/').at(-1).split('?')[0];const b=fs.readFileSync(path.join(root,'data/land-geometry',name));requests.push(name);bytes+=b.length;await r.fulfill({contentType:'application/json',body:b});active--;return;}
        return r.continue();
      });
      await page.goto(url);await page.waitForFunction(()=>window.PSApp?.map);
      const state=backup?backup.state:{...await page.evaluate(()=>PSApp.state),tasks:[task]};
      await page.evaluate(async o=>{await Store.replaceManager(o.state,{features:o.features,counts:o.counts})},{state,features:existing?backup.features:[],counts:backup?.geoCounts});
      const start=Date.now(),catalogResponse=page.waitForResponse(r=>r.url().endsWith('/data/land-geometry/catalog.json'));await page.reload();await catalogResponse;await page.waitForFunction(()=>PSApp.state.tasks.length>0);
      const before=await page.evaluate(()=>JSON.stringify(PSApp.state));
      await page.waitForFunction(()=>!document.querySelector('#geometry-status').textContent.includes('正在'),null,{timeout:120000});
      const text=await page.locator('#geometry-status').textContent();assert(!/失敗|不符|已變更/.test(text),text);
      const n=await page.evaluate(()=>PSApp.features.length);assert(n>0);assert.equal(await page.evaluate(()=>JSON.stringify(PSApp.state)),before);assert(maxActive<=4);
      const first={requests:requests.length,bytes,timeMs:Date.now()-start,maxActive,features:n};
      if(existing)assert.equal(await page.evaluate(n=>JSON.stringify(PSApp.features.slice(0,n)),backup.features.length),JSON.stringify(backup.features));
      requests.length=0;bytes=0;const reloadCatalog=page.waitForResponse(r=>r.url().endsWith('/data/land-geometry/catalog.json'));await page.reload();await reloadCatalog;await page.waitForFunction(()=>PSApp.state.tasks.length>0);await page.waitForFunction(()=>!document.querySelector('#geometry-status').textContent.includes('正在'),null,{timeout:120000});
      assert.equal(requests.length,1,'reopen only checks catalogue version');
      for(const width of [320,390,1440]){await page.setViewportSize({width,height:960});assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));}
      report.realData[existing?'existingBackup':'emptyGeo']={...first,reloadRequests:requests.length,reloadBytes:bytes,version:catalog.version,protectedStateUnchanged:true};
      if(existing) {
        await page.evaluate(async()=>{await Store.put('photos',{id:'restore-safe',person:'manager',taskId:'synthetic',blob:new Blob(['safe'])})});
        await page.locator('#restore-file').setInputFiles({name:'private-test-backup.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(backup))});
        await page.waitForSelector('#confirm-restore');const restoredCatalog=page.waitForResponse(r=>r.url().endsWith('/data/land-geometry/catalog.json'));await page.click('#confirm-restore');await restoredCatalog;await page.waitForFunction(()=>!document.querySelector('#geometry-status').textContent.includes('正在'));
        assert.equal(await page.evaluate(()=>PSApp.features.length),first.features);assert(await page.evaluate(async()=>!!await Store.get('photos','restore-safe')));assert.equal(await page.evaluate(()=>JSON.stringify(PSApp.state)),JSON.stringify(backup.state));
        report.realData.existingBackup.actualRestoreUiPreservesPhotosAndState=true;
        const manual=await page.evaluate(()=>{const f=PSApp.features.find(f=>f.geometrySource?.kind==='online-catalog');return {code:f.code,lot:f.lot,before:JSON.stringify(PSApp.features)}});
        const kml='<kml><Placemark><name>'+manual.code+'/'+manual.lot+'</name><Polygon><outerBoundaryIs><LinearRing><coordinates>120,22 120.01,22 120.01,22.01 120,22</coordinates></LinearRing></outerBoundaryIs></Polygon></Placemark></kml>';
        await page.locator('#geo-files').setInputFiles({name:'synthetic-conflict.kml',mimeType:'application/xml',buffer:Buffer.from(kml)});await page.waitForFunction(()=>document.querySelector('#cancel-geo').hidden);assert.equal(await page.evaluate(()=>JSON.stringify(PSApp.features)),manual.before);report.realData.existingBackup.manualKmlConflictPreservesExistingOnlineGeometry=true;

      }

      await ctx.close();
    }
    assert.deepEqual(report.pageErrors,[]);fs.mkdirSync(path.join(root,'.local'),{recursive:true});fs.writeFileSync(path.join(root,'.local/geometry-browser-result.json'),JSON.stringify(report,null,2));console.log(JSON.stringify(report,null,2));
  } finally{await browser.close();await new Promise(r=>server.close(r));}
}
main().catch(e=>{console.error(e);process.exitCode=1});
