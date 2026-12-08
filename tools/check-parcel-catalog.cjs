'use strict';
const fs=require('fs'),path=require('path'),crypto=require('crypto'),G=require('../parcel-geometry-core.js');
const sha=b=>crypto.createHash('sha256').update(b).digest('hex');
function check(dir,compare) {
  const root=path.resolve(dir),catalog=JSON.parse(fs.readFileSync(path.join(root,'catalog.json'))),sections=G.sections(catalog),seen=new Map();
  function fields(o,allowed){if(Object.keys(o).some(k=>!allowed.includes(k)))throw Error('公開輸出有非白名單欄位');}
  fields(catalog,['schemaVersion','version','sections']);
  if(sha(Buffer.from(JSON.stringify(sections)+'\n'))!==catalog.version)throw Error('版本hash錯誤');
  function read(d) {
    G.descriptor(d);if(seen.has(d.hash))return seen.get(d.hash);
    const bytes=fs.readFileSync(path.join(root,d.file));if(bytes.length!==d.bytes||sha(bytes)!==d.hash)throw Error('分片hash錯誤');
    if(compare&&!bytes.equals(fs.readFileSync(path.join(compare,d.file))))throw Error('重跑內容不同');
    const o=JSON.parse(bytes);if(o.schemaVersion!==1)throw Error('schema錯誤');seen.set(d.hash,o);return o;
  }
  let features=0,polygons=0,holes=0;
  for(const s of sections) {
    fields(s,['county','code','district','section','records','index']);
    const idx=read(s.index);fields(idx,['schemaVersion','county','code','lots']);
    if(idx.county!==s.county||idx.code!==s.code)throw Error('段索引錯誤');
    const chunks=new Map(Object.values(idx.lots).map(d=>[d.hash,d]));let count=0;
    for(const d of chunks.values()) {
      const chunk=read(d);fields(chunk,['schemaVersion','county','code','features']);
      if(chunk.county!==s.county||chunk.code!==s.code)throw Error('段分片錯誤');
      const lots=new Set();
      for(const f of chunk.features) {
        fields(f,['county','code','lot','polygons']);G.feature(f,s.county,s.code);
        if(lots.has(f.lot)||idx.lots[f.lot]?.hash!==d.hash)throw Error('地號索引錯誤');lots.add(f.lot);
        count++;polygons+=f.polygons.length;holes+=f.polygons.reduce((n,p)=>n+p.length-1,0);
      }
      for(const [lot,desc] of Object.entries(idx.lots))if(desc.hash===d.hash&&!lots.has(lot))throw Error('索引引用缺地號');
    }
    if(count!==s.records||count!==Object.keys(idx.lots).length)throw Error('筆數錯誤');features+=count;
  }
  if(compare&&!fs.readFileSync(path.join(root,'catalog.json')).equals(fs.readFileSync(path.join(compare,'catalog.json'))))throw Error('重跑索引不同');
  return {version:catalog.version,sections:sections.length,features,polygons,holes,artifacts:seen.size,whitelist:true,hashes:true,reproducible:!!compare};
}
if(require.main===module){try{console.log(JSON.stringify(check(process.argv[2]||'data/land-geometry',process.argv[3])))}catch(e){console.error(e.message);process.exitCode=1;}}
module.exports={check};
