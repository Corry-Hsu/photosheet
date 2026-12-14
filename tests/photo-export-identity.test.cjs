'use strict';
const fs=require('fs'),path=require('path'),vm=require('vm'),assert=require('node:assert/strict'),{webcrypto,createHash}=require('node:crypto');
const source=fs.readFileSync(path.join(__dirname,'../field-camera.js'),'utf8').split('/* Field-only camera.')[0],context={crypto:webcrypto,Blob,TextEncoder};vm.createContext(context);vm.runInContext(source,context);
async function main(){
 const E=context.PSPhotoExchange,task={id:'synthetic:task'},rows=[{id:'photo:a',taskId:task.id,blob:new Blob(['fixture one'])},{id:'photo/a',taskId:task.id,blob:new Blob(['fixture two'])}];
 const name=(p,i)=>String(i+1).padStart(3,'0')+'_'+p.id.replace(/\W/g,'_')+'.jpg',files=await E.pack(task,rows,name),manifest=JSON.parse(new TextDecoder().decode(files[E.NAME]));
 assert.equal(manifest.kind,'photosheet-photo-export');assert.equal(manifest.schemaVersion,1);assert.equal(manifest.photos.length,2);
 for(const [i,p]of manifest.photos.entries()){assert.equal(p.taskId,task.id);assert.equal(p.photoId,rows[i].id);assert.equal(p.sha256,createHash('sha256').update(files[p.file]).digest('hex'));assert.deepEqual(Buffer.from(files[p.file]),Buffer.from(await rows[i].blob.arrayBuffer()))}
 assert.equal(Object.keys(files).length,3);assert.notEqual(manifest.photos[0].file,manifest.photos[1].file);
 const doc={id:'doc-8d0bcb41-ff8f-4d3b-93f4-f438c28cfbdf',type:'雜草垃圾',serial:'123',caseNo:'case-9',unknown:{keep:1}},before=JSON.stringify(doc);
 assert.equal(E.archiveName(doc),'雜草垃圾_123_照片.zip');assert.equal(E.jpegName(doc,1),'雜草垃圾_123_001.jpg');assert.equal(E.jpegName(doc,1000),'雜草垃圾_123_1000.jpg');
 for(const type of ['砍樹','圍籬'])assert.equal(E.jpegName({...doc,type},2),type+'_123_002.jpg');
 assert.equal(E.taskName({...doc,serial:'０００７'}),'雜草垃圾_0007');assert.equal(E.taskName({...doc,serial:0}),'雜草垃圾_0');
 for(const serial of ['',null,'未編號','未填'])assert.equal(E.taskName({...doc,serial}),'雜草垃圾_案號case-9');
 assert.equal(E.taskName({...doc,serial:'',caseNo:''}),'雜草垃圾_未編號-c28cfbdf');
 const unsafe=E.archiveName({...doc,type:'../砍樹\\*',serial:'12/3:4?<>|"\u0000'});assert(!/[\\/:*?<>|"\x00-\x1f]/.test(unsafe));assert(!unsafe.startsWith('.'));
 assert(Buffer.byteLength(E.jpegName({...doc,type:'樹'.repeat(99),serial:'號'.repeat(200)},1),'utf8')<255);
 assert.equal(E.singleName(doc,{id:'uuid',capturedAt:'2026-12-13T16:00:00.123Z'}),'雜草垃圾_123_20261214_000000123.jpg');
 assert.equal(E.singleName(doc,{id:'photo-12345678',capturedAt:'invalid'}),'雜草垃圾_123_照片-12345678.jpg');
 const docRows=rows.map(p=>({...p,taskId:doc.id})),named=await E.pack(doc,docRows),map=JSON.parse(new TextDecoder().decode(named[E.NAME]));
 assert.deepEqual(map.photos.map(p=>p.file),['雜草垃圾_123_001.jpg','雜草垃圾_123_002.jpg']);
 for(const [i,p]of map.photos.entries()){assert.equal(p.taskId,doc.id);assert.equal(p.photoId,rows[i].id);assert.equal(p.sha256,createHash('sha256').update(named[p.file]).digest('hex'));assert.deepEqual(Buffer.from(named[p.file]),Buffer.from(await rows[i].blob.arrayBuffer()))}
 assert.equal(JSON.stringify(doc),before);assert.throws(()=>E.jpegName(doc,0),/張次/);
 await assert.rejects(E.pack({id:'other-task'},rows,name),/ID/);await assert.rejects(E.pack(task,[rows[0],rows[0]],name),/重複/);await assert.rejects(E.pack(task,rows,()=> 'same.jpg'),/重複/);await assert.rejects(E.pack(task,rows,()=> '../unsafe.jpg'),/不安全/);await assert.rejects(E.pack(task,[{...rows[0],taskId:null}],name),/ID/);
 console.log('PASS readable type/serial names, safe fallbacks, Taipei timestamps, unchanged task/photo IDs and JPEG/SHA-256, collision/path failures');
}
main().catch(e=>{console.error(e);process.exitCode=1});
