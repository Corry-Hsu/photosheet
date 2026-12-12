'use strict';
const fs=require('fs'),path=require('path'),vm=require('vm'),assert=require('node:assert/strict'),{webcrypto,createHash}=require('node:crypto');
const source=fs.readFileSync(path.join(__dirname,'../field-camera.js'),'utf8').split('/* Field-only camera.')[0],context={crypto:webcrypto,Blob,TextEncoder};vm.createContext(context);vm.runInContext(source,context);
async function main(){
 const E=context.PSPhotoExchange,task={id:'synthetic:task'},rows=[{id:'photo:a',taskId:task.id,blob:new Blob(['fixture one'])},{id:'photo/a',taskId:task.id,blob:new Blob(['fixture two'])}];
 const name=(p,i)=>String(i+1).padStart(3,'0')+'_'+p.id.replace(/\W/g,'_')+'.jpg',files=await E.pack(task,rows,name),manifest=JSON.parse(new TextDecoder().decode(files[E.NAME]));
 assert.equal(manifest.kind,'photosheet-photo-export');assert.equal(manifest.schemaVersion,1);assert.equal(manifest.photos.length,2);
 for(const [i,p]of manifest.photos.entries()){assert.equal(p.taskId,task.id);assert.equal(p.photoId,rows[i].id);assert.equal(p.sha256,createHash('sha256').update(files[p.file]).digest('hex'));assert.deepEqual(Buffer.from(files[p.file]),Buffer.from(await rows[i].blob.arrayBuffer()))}
 assert.equal(Object.keys(files).length,3);assert.notEqual(manifest.photos[0].file,manifest.photos[1].file);
 await assert.rejects(E.pack({id:'other-task'},rows,name),/ID/);await assert.rejects(E.pack(task,[rows[0],rows[0]],name),/重複/);await assert.rejects(E.pack(task,rows,()=> 'same.jpg'),/重複/);await assert.rejects(E.pack(task,rows,()=> '../unsafe.jpg'),/不安全/);await assert.rejects(E.pack(task,[{...rows[0],taskId:null}],name),/ID/);
 console.log('PASS original task IDs/photo IDs, unchanged bytes, SHA-256, collision-safe names and mismatch/duplicate/path failures');
}
main().catch(e=>{console.error(e);process.exitCode=1});
