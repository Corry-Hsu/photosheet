const { test } = require("node:test");
const assert = require("node:assert/strict");
global.PSCore = require("../core.js");
require("../field-tasks.js");

const parcel = {county:"屏東縣", district:"測試鄉", section:"測試段", sectionCode:"0582", lot:"12"};
const a = {id:"a", type:"雜草垃圾", assignee:"p1", resultDate:"2026-12-01",
  parcels:[parcel, {...parcel, lot:"13-1"}]};
const b = {...a, id:"b", type:"砍樹", caseNo:"1201-1",
  parcels:[{...parcel, lot:"0013之1"}, {...parcel, lot:"0012-0"}]};

test("compare all normalized parcels and result day within the worker's current dispatch", () => {
  const other = [
    {...b, id:"late", resultDate:"2026-12-02"},
    {...b, id:"unassigned", assignee:"p2"},
    {...b, id:"done", completed:true},
    {...b, id:"subset", parcels:[parcel]},
    ...["county","district","section","sectionCode","lot"].map(field =>
      ({...b, id:field, parcels:[a.parcels[1], {...parcel,[field]:"1234"}]})),
  ];
  const tasks = [b,...other,a];
  assert.deepEqual(FieldTasks.group(a,"p1",tasks),[a,b]);
  assert.deepEqual(FieldTasks.group(a,"p2",tasks),[]);
  assert.deepEqual(FieldTasks.group(a,"v1",tasks),[]);
  assert.deepEqual(FieldTasks.group(a,"p1",[b]),[]);
});
test("distinguish duplicate work types and duplicate case numbers by task ID", () => {
  const c = {...b,id:"c",caseNo:"1201-2"};
  assert.equal(FieldTasks.label(c,[a,b,c]),"砍樹 · 1201-2");
  const d = {...b,id:"d"};
  assert.equal(FieldTasks.label(b,[a,b,d]),"砍樹 · b");
  assert.equal(FieldTasks.label(d,[a,b,d]),"砍樹 · d");
});
