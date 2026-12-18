'use strict';
const {createHash}=require('node:crypto');
const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),assert=require('node:assert/strict');
let chromium;try{({chromium}=require('playwright'))}catch{({chromium}=require(path.join(process.env.PHOTOSHEET_TEST_NODE_MODULES||path.join(process.env.USERPROFILE||process.env.HOME,'.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules'),'playwright')))}
async function main(){
 const root=path.resolve(__dirname,'..'),exchange=fs.readFileSync(path.join(root,'field-camera.js'),'utf8').split('/* Field-only camera.')[0];
 const server=http.createServer((req,res)=>{const scripts={'/exifr.js':fs.readFileSync(path.join(root,'vendor/exifr.js')),'/core.js':fs.readFileSync(path.join(root,'core.js')),'/export.js':exchange,'/fflate.js':fs.readFileSync(path.join(root,'vendor/fflate.js'))};res.setHeader('Content-Type',req.url==='/'?'text/html; charset=utf-8':'text/javascript; charset=utf-8');res.end(req.url==='/'?'<script src="/exifr.js"></script><script src="/core.js"></script><script src="/export.js"></script><script src="/fflate.js"></script>':scripts[req.url]||'')}).listen(0,'127.0.0.1');
 await new Promise(r=>server.on('listening',r));let browser;
 try{
  browser=await chromium.launch(process.env.PHOTOSHEET_CHROMIUM?{executablePath:process.env.PHOTOSHEET_CHROMIUM,headless:true}:process.platform==='win32'?{channel:'msedge',headless:true}:{headless:true});
  const page=await browser.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));const url='http://127.0.0.1:'+server.address().port;
  await page.route('**/*',r=>r.request().url().startsWith(url)||/^(data:|blob:)/.test(r.request().url())?r.continue():r.abort());await page.goto(url);
  const result=await page.evaluate(async()=>{
   const task={id:'doc-synthetic-december',type:'雜草垃圾',serial:'12',caseNo:'SYNTHETIC',resultDate:'2026-11-05',parcels:[{county:'測試縣',district:'測試鄉',section:'測試段',sectionCode:'0123',lot:'1'},{county:'測試縣',district:'測試鄉',section:'測試段',sectionCode:'0123',lot:'2-3'}]},snapshot={...task,resultDate:'2026-12-15'},rows=[];
   for(const [i,[width,height]]of [[80,120],[160,90]].entries()){
    const canvas=document.createElement('canvas');canvas.width=width;canvas.height=height;const x=canvas.getContext('2d');['#ff0000','#00ff00','#0000ff','#ffff00'].forEach((color,n)=>{x.fillStyle=color;x.fillRect(n%2*width/2,Math.floor(n/2)*height/2,width/2,height/2)});
    const blob=await new Promise(r=>canvas.toBlob(r,'image/jpeg',.98));rows.push({id:'photo-'+i,taskId:task.id,taskSnapshot:structuredClone(snapshot),blob,capturedAt:'2026-12-15T02:00:00Z'});
   }
   const originals=await Promise.all(rows.map(async p=>Array.from(new Uint8Array(await p.blob.arrayBuffer())))),before=JSON.stringify(task),files=await PSPhotoExchange.pack(task,rows),m=JSON.parse(new TextDecoder().decode(files[PSPhotoExchange.NAME])),images=[];
   for(const r of m.photos){const bitmap=await createImageBitmap(new Blob([files[r.file]],{type:'image/jpeg'})),c=document.createElement('canvas');c.width=bitmap.width;c.height=bitmap.height;const x=c.getContext('2d');x.drawImage(bitmap,0,0);bitmap.close();images.push({size:[c.width,c.height],corners:[[.2,.2],[.8,.2],[.2,.8],[.8,.8]].map(([a,b])=>Array.from(x.getImageData(Math.floor(a*c.width),Math.floor(b*c.height),1,1).data).slice(0,3))})}
   // The fallback decoder used by Safari must produce the same normalized image.
   const bitmapDecoder=globalThis.createImageBitmap;globalThis.createImageBitmap=undefined;const fallback=await PSPhotoExchange.pack(task,rows.slice(0,1));globalThis.createImageBitmap=bitmapDecoder;
   const fallbackManifest=JSON.parse(new TextDecoder().decode(fallback[PSPhotoExchange.NAME]));
   const gpsCanvas=document.createElement('canvas');gpsCanvas.width=900;gpsCanvas.height=1400;const g=gpsCanvas.getContext('2d');g.fillStyle='#31483b';g.fillRect(0,0,900,1400);g.translate(900,0);g.rotate(Math.PI/2);g.fillStyle='white';g.font='bold 48px Arial';g.textAlign='center';g.textBaseline='top';g.fillText('115年12月15日 10:00:00',700,780);g.fillText('GPS 22.600000, 120.500000  ±5m',700,840);const gpsBlob=await new Promise(r=>gpsCanvas.toBlob(r,'image/jpeg',.95));
   const gpsFiles=await PSPhotoExchange.pack(task,[{id:'gps-real',taskId:task.id,taskSnapshot:snapshot,blob:gpsBlob}]);
   const capturedAt='2026-12-02T01:02:03Z',gps={latitude:22.612345,longitude:120.523456,accuracy:5,timestamp:Date.parse(capturedAt)};
   const located=await PSPhotoExchange.pack(task,rows.map(r=>({...r,capturedAt,gps})));
   const records=JSON.parse(new TextDecoder().decode(located[PSPhotoExchange.NAME])).photos;
   for(const row of records){
    const point=await exifr.gps(located[row.file]);
    if(row.gps.accuracy!==5 || Math.abs(point.latitude-gps.latitude)>1e-7 || Math.abs(point.longitude-gps.longitude)>1e-7) throw Error('GPS EXIF roundtrip');
   }
   return {m,images,originals,output:m.photos.map(p=>Array.from(files[p.file])),unchanged:before===JSON.stringify(task),sourceAfter:await Promise.all(rows.map(async p=>Array.from(new Uint8Array(await p.blob.arrayBuffer())))),fallbackRotation:fallbackManifest.photos[0].imageTransform.rotation,zip:Array.from(fflate.zipSync(files,{level:0})),gpsZip:Array.from(fflate.zipSync(gpsFiles,{level:0})),snapshot};
  });
  assert.equal(result.m.schemaVersion,2);assert.equal(result.m.photos[0].task.resultDate,'2026-12-15');assert.equal(result.m.photos[0].task.parcels.length,2);assert.equal(result.m.photos[0].imageTransform.rotation,270);assert.equal(result.m.photos[1].imageTransform.rotation,0);assert.equal(result.fallbackRotation,270);
  assert.deepEqual(result.images.map(p=>p.size),[[120,80],[160,90]]);const expected=[[0,255,0],[255,255,0],[255,0,0],[0,0,255]];for(let i=0;i<4;i++)assert.ok(result.images[0].corners[i].every((v,j)=>Math.abs(v-expected[i][j])<12));assert.deepEqual(result.output[1],result.originals[1]);assert.deepEqual(result.sourceAfter,result.originals);assert.ok(result.unchanged);assert.deepEqual(errors,[]);
  for(let i=0;i<2;i++){assert.equal(result.m.photos[i].sha256,createHash('sha256').update(Buffer.from(result.output[i])).digest('hex'));assert.equal(result.m.photos[i].imageTransform.sourceSha256,createHash('sha256').update(Buffer.from(result.originals[i])).digest('hex'))}
  if(process.env.PHOTOSHEET_EXPORT_OUTPUT){fs.mkdirSync(process.env.PHOTOSHEET_EXPORT_OUTPUT,{recursive:true});fs.writeFileSync(path.join(process.env.PHOTOSHEET_EXPORT_OUTPUT,'metadata-v2.zip'),Buffer.from(result.zip));fs.writeFileSync(path.join(process.env.PHOTOSHEET_EXPORT_OUTPUT,'metadata-v2-gps.zip'),Buffer.from(result.gpsZip));fs.writeFileSync(path.join(process.env.PHOTOSHEET_EXPORT_OUTPUT,'task.json'),JSON.stringify(result.snapshot))}
  console.log('PASS ZIP v2 capture snapshot/result date/multi-parcels; real JPEG left rotation and corner pixels; landscape unchanged; original blobs/task unchanged; Image fallback decoder');
 }finally{await browser?.close();server.closeAllConnections();await new Promise(r=>server.close(r))}
}
main().catch(e=>{console.error(e);process.exitCode=1});
