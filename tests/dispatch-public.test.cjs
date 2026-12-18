const {test} = require("node:test");
const assert = require("node:assert/strict");
global.PSCore = require("../core.js");
require("../dispatch-public.js");
const D = global.DispatchPublic;
const P = require("../dispatch-plan.js");
const task = {
  id:"example", type:"砍樹", caseNo:"1130-01", assignee:"p1", due:"",
  notice:"2026-11-30", resultDate:"2026-12-01", privateNote:"PRIVATE",
  parcels:[{district:"測試鄉", section:"示範段", lot:"1", owner:"PRIVATE"}],
  items:[{name:"修剪", signature:"PRIVATE"}],
  navigation:{point:[120.4,22.6], confirmed:true, notes:"PRIVATE"}
};
const base = {schemaVersion:1, batch:"b", person:{id:"p1", name:"人員一",extra:"PRIVATE"},
  settings:{guide:"測試",secret:"PRIVATE"},tasks:[task],features:[]};
test("public fields, month and immutable input",()=>{
 const pack = D.project(base);
 assert.ok(!JSON.stringify(pack).includes("PRIVATE"));
 assert.equal(base.tasks[0].privateNote,"PRIVATE");
 assert.equal(pack.tasks[0].resultDate,"2026-12-01");
 assert.ok(PSCore.adminVisible(pack.tasks[0],"2026-12-02"));
 assert.equal(pack.tasks[0].notice,"2026-11-30");
});
test("content version ignores generation time and key order, navigation is per task",async()=>{
 const rev=await D.revision(base);
 assert.equal(rev,await D.revision({...base,person:{extra:"PRIVATE",name:"人員一",id:"p1"},revision:"old",generatedAt:"later",batch:"other"}));
 assert.notEqual(rev,await D.revision({...base,tasks:[]}));
 assert.equal(D.navigationKey(task),D.navigationKey({...task,due:"2026-12-05"}));
 assert.notEqual(D.navigationKey(task),D.navigationKey({...task,navigation:null}));
 assert.notEqual(D.navigationKey(task),D.navigationKey({...task,parcels:[{...task.parcels[0],lot:"2"}]}));
});
test("replace allows explicit empty, merge preserves existing and can separate IDs",()=>{
 const entry=P.create(base);
 entry.incoming={...base,tasks:[]};
 assert.equal(P.plan(entry).result.tasks.length,1);
 entry.replace=true;
 assert.equal(P.plan(entry).tasks.removed.length,1);
 entry.replace=false;
 entry.incoming.tasks=[{...task,id:"different"}];
 assert.equal(P.plan(entry).aliases.length,1);
 entry.separateIds=["different"];
 assert.equal(P.plan(entry).result.tasks.length,2);
});
