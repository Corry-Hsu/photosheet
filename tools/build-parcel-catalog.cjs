#!/usr/bin/env node
'use strict';
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
global.sax=require('../vendor/sax.js');
const C=require('../core.js'),G=require('../parcel-geometry-core.js');
const sha=b=>crypto.createHash('sha256').update(b).digest('hex');
const encode=o=>Buffer.from(JSON.stringify(o)+'\n');
function canonical(file) {
  let current=path.resolve(file),tail=[];
  while(!fs.existsSync(current)) {tail.unshift(path.basename(current));const parent=path.dirname(current);if(parent===current)throw Error('路徑不存在');current=parent;}
  const resolved=path.join(fs.realpathSync(current),...tail);
  return process.platform==='win32'?resolved.toLowerCase():resolved;
}
const within=(file,dir)=>file===dir||file.startsWith(dir+path.sep);
function files(dir) {return fs.readdirSync(dir,{withFileTypes:true}).sort((a,b)=>a.name<b.name?-1:1).flatMap(e=>e.isSymbolicLink()?[]:e.isDirectory()?files(path.join(dir,e.name)):[path.join(dir,e.name)]);}
function build(options) {
  const start=Date.now(),input=path.resolve(options.input),output=path.resolve(options.output);
  const sourcePath=canonical(input),destPath=canonical(output);
  if(within(destPath,sourcePath)||within(sourcePath,destPath))throw Error('輸出不得與原始資料夾重疊');
  if(options.report && (within(canonical(options.report),sourcePath)||within(canonical(options.report),destPath)))throw Error('私人報告不得寫入原始資料夾或公開輸出目錄');
  if(!options.county)throw Error('必須明確指定 --county，不從檔名猜縣市');
  const county=C.norm(options.county),all=files(input),sources=all.filter(f=>/\.kml$/i.test(f));
  const reference=options.reference?JSON.parse(fs.readFileSync(options.reference,'utf8')).sections:[];
  const report={schemaVersion:1,files:all.length,kmlFiles:sources.length,inputBytes:0,extensions:{},placemarks:0,parsed:0,uniqueParcels:0,fragments:0,duplicateFragments:0,multipleFragmentKeys:0,missingOrInvalid:0,sensitiveFiles:0,fields:{},errors:[],warnings:[],sourceHashes:[],outputBytes:0,maxChunkBytes:0,indexBytes:0};
  for(const f of all) {const ext=path.extname(f).toLowerCase();report.extensions[ext]=(report.extensions[ext]||0)+1;}
  for(const f of all.filter(f=>/\.(zip|kmz)$/i.test(f)))report.errors.push({file:f,error:'此CLI只處理未壓縮KML；封裝檔必須先在來源以外安全解壓再盤點'});
  const records=new Map();
  for(const file of sources) {
    const bytes=fs.readFileSync(file),before=sha(bytes);report.inputBytes+=bytes.length;
    try {
      const text=new TextDecoder('utf-8',{fatal:true}).decode(bytes);
      report.placemarks+=(text.match(/<(?:\w+:)?Placemark\b/g)||[]).length;
      if(/權利人|所有權人|統一編號|身分證|持分|ownership|owner|token/i.test(text))report.sensitiveFiles++;
      for(const m of text.matchAll(/<(?:\w+:)?(?:SimpleData|Data)\s+name=["']([^"']+)["']/g))report.fields[m[1]]=(report.fields[m[1]]||0)+1;
      const parsed=C.parseKML(text,path.basename(file));report.parsed+=parsed.features.length;
      report.warnings.push(...parsed.warnings.map(message=>({file,message})));
      for(const f of parsed.features) {
        const k=f.code+'|'+f.lot;
        if(!records.has(k))records.set(k,{county,code:f.code,lot:f.lot,parts:new Map()});
        const r=records.get(k);
        for(const p of f.polygons) {const h=sha(encode(p));if(r.parts.has(h))report.duplicateFragments++;else r.parts.set(h,p);}
      }
    }catch(e){report.errors.push({file,error:e.message});}
    const after=sha(fs.readFileSync(file));report.sourceHashes.push({file,hash:before,unchanged:before===after});
    if(before!==after)report.errors.push({file,error:'來源讀取期間改變'});
  }
  report.missingOrInvalid=report.placemarks-report.parsed;
  const sections=new Map(),artifacts=new Map(),target=Number(options.chunkBytes||1048576);
  if(!Number.isSafeInteger(target)||target<1024||target>8*1048576)throw Error('分片容量設定錯誤');
  function artifact(data) {const bytes=encode(data),hash=sha(bytes);if(bytes.length>16*1048576)throw Error('單一圖形或索引超過16MiB');artifacts.set(hash+'.json',bytes);return {file:hash+'.json',hash,bytes:bytes.length};}
  for(const r of [...records.values()].sort((a,b)=>(a.code+'|'+a.lot).localeCompare(b.code+'|'+b.lot,'en'))) {
    const polygons=[...r.parts].sort(([a],[b])=>a<b?-1:1).map(([,p])=>p);
    G.geometry(polygons);report.fragments+=polygons.length;if(polygons.length>1)report.multipleFragmentKeys++;
    const f={county,code:r.code,lot:r.lot,polygons};
    if(!sections.has(r.code))sections.set(r.code,[]);sections.get(r.code).push(f);
  }
  const entries=[];
  for(const [code,features] of sections) {
    const names=reference.filter(s=>C.norm(s.county)===county && s.code===code);
    const unique=new Map(names.map(s=>[C.norm(s.district)+'|'+C.norm(s.section),s]));
    if(unique.size>1) {report.errors.push({code,error:'地段名稱衝突'});continue;}
    const name=[...unique.values()][0]||{district:'',section:''},lots=Object.create(null);
    let batch=[],size=0;
    function flush() {if(!batch.length)return;const d=artifact({schemaVersion:1,county,code,features:batch});report.maxChunkBytes=Math.max(report.maxChunkBytes,d.bytes);for(const f of batch)lots[f.lot]=d;batch=[];size=0;}
    for(const f of features) {const n=encode(f).length;if(batch.length && size+n>target)flush();batch.push(f);size+=n;}flush();
    const index=artifact({schemaVersion:1,county,code,lots});
    entries.push({county,code,district:C.norm(name.district),section:C.norm(name.section),records:features.length,index});
  }
  report.uniqueParcels=records.size;
  if(!sources.length || !records.size)report.errors.push({error:'沒有可用KML地籍'});
  const version=sha(encode(entries)),catalog={schemaVersion:1,version,sections:entries};
  G.sections(catalog);const cat=encode(catalog);report.indexBytes=cat.length;report.outputBytes=cat.length+[...artifacts.values()].reduce((n,b)=>n+b.length,0);report.version=version;report.artifactFiles=artifacts.size;report.durationMs=Date.now()-start;
  if(!options.dryRun && !report.errors.length) {
    fs.mkdirSync(output,{recursive:true});
    // Content-addressed immutable artifacts first; the small catalogue changes last.
    for(const [name,bytes] of artifacts) {const dest=path.join(output,name);if(fs.existsSync(dest)){if(sha(fs.readFileSync(dest))!==sha(bytes))throw Error('既有hash檔內容不符');}else fs.writeFileSync(dest,bytes,{flag:'wx'});}
    const temp=path.join(output,'catalog.'+process.pid+'.tmp');fs.writeFileSync(temp,cat,{flag:'wx'});fs.renameSync(temp,path.join(output,'catalog.json'));
  }
  if(options.report) {fs.mkdirSync(path.dirname(path.resolve(options.report)),{recursive:true});fs.writeFileSync(options.report,JSON.stringify(report,null,2)+'\n');}
  return report;
}
if(require.main===module) {
  try {const opts={};for(let i=2;i<process.argv.length;i++){const a=process.argv[i];if(a==='--dry-run')opts.dryRun=true;else {const name={'--input':'input','--output':'output','--county':'county','--reference':'reference','--report':'report','--chunk-bytes':'chunkBytes'}[a];if(!name||!process.argv[i+1])throw Error('參數錯誤：'+a);opts[name]=process.argv[++i];}}
    if(!opts.input||!opts.output||!opts.report)throw Error('需要 --input --output --county --report（私人報告應置於 Git 外）');
    const r=build(opts);console.log(JSON.stringify({...r,sourceHashes:undefined,warnings:r.warnings.length,errors:r.errors.length,fields:r.fields}));if(r.errors.length)process.exitCode=1;
  }catch(e){console.error(e.message);process.exitCode=1;}
}
module.exports={build,sha};
