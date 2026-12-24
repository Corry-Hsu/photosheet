// Only reconstruct reviewed changes to fixed dispatch paths. Never stage the working tree.
const fs = require("node:fs"), os = require("node:os"), path = require("node:path");
const {execFileSync} = require("node:child_process");
const C = global.PSCore = require("../core.js"), P = require("../dispatch-plan.js");
require("../dispatch-public.js");
const D = global.DispatchPublic;
const origin = "https://github.com/Corry-Hsu/photosheet";
function ensure(ok, reason) { if (!ok) throw Error(reason); }
async function prepare(request, bases) {
  const {kind, mode, date, changes} = request;
  ensure(kind === "photosheet-git-v1" && ["add","remove"].includes(mode) &&
    date && C.date(date) === date && Array.isArray(changes) && changes.length === 6, "請從快速發布重新複製");
  const outputs = [], batch = C.today() + "-" + crypto.randomUUID().slice(0,8);
  for (const [i,r] of P.recipients.entries()) {
    const base = bases[i], row = changes[i];
    P.validate(base);
    ensure(base.person.id === r.id && row.before === await D.revision(base), r.file + " 線上版本已變動，請重新預覽");
    const removed = base.tasks.filter(t => t.resultDate && t.resultDate < date);
    if (mode === "remove") ensure(!!row.after === !!removed.length, "移除範圍不一致");
    if (!row.after) continue;
    const entry = P.create(base);
    let affected;
    if (mode === "remove") {
      affected = removed;
      for (const t of removed) P.remove(entry,t);
    } else {
      const incoming = D.project({...base, settings:row.settings ?? base.settings, tasks:row.tasks, features:row.features});
      affected = incoming.tasks;
      ensure(affected.length && affected.every(t => t.resultDate === date && !t.completed &&
        (r.type ? t.type === r.type : t.assignee === r.id) &&
        !bases.some((b,j) => !!P.recipients[j].type === !!r.type && b.tasks.some(o => o.id === t.id))), "任務日期、入口或指派不符");
      entry.incoming = incoming;
    }
    const plan = P.plan(entry);
    ensure(!plan.suspended.length && !plan.conflicts.length &&
      plan.result.tasks.length === base.tasks.length + (mode === "add" ? affected.length : -affected.length), "有衝突，請重新核對");
    const pack = {...plan.result, batch, generatedAt:new Date().toISOString()};
    pack.tasks = mode === "add" ? base.tasks.concat(affected) : base.tasks.filter(t => !removed.includes(t));
    P.validate(pack);
    pack.revision = await D.revision(pack);
    ensure(row.after === pack.revision, r.file + " 與預覽不一致，停止發布");
    outputs.push({r,pack,affected,before:base.tasks.length});
  }
  ensure(outputs.length, "沒有變更");
  return outputs;
}
async function main() {
  const options = {encoding:"utf8",maxBuffer:64*1024*1024,windowsHide:true};
  const clip = execFileSync("powershell.exe",["-NoProfile","-NonInteractive","-Command",
    "[Console]::OutputEncoding=[Text.UTF8Encoding]::new($false); [Console]::Write((Get-Clipboard -Raw -Format Text))"],options);
  let request;
  try { request = JSON.parse(clip); } catch { throw Error("剪貼簿沒有發布資料，請重新複製"); }
  const git = (args,input) => execFileSync("git",args,{...options,input}).trim();
  ensure(git(["remote","get-url","origin"]).replace(/\.git$/,"") === origin, "儲存庫不符");
  git(["fetch","--no-tags","origin","main"]);
  const head = git(["rev-parse","FETCH_HEAD"]);
  const outputs = await prepare(request,P.recipients.map(r => JSON.parse(git(["show",head+":data/"+r.file]))));
  const title = request.mode === "add" ? "新增成果日 " + request.date : "移除早於 " + request.date + "（不含當天）";
  console.log(origin + " / main", title);
  for (const {r,pack,affected,before} of outputs) {
    console.log(r.name,before,"→",pack.tasks.length,pack.tasks.length ? "" : "【清空】");
    for (const t of affected) console.log(JSON.stringify([t.resultDate,t.type,t.caseNo,t.parcels.map(p=>p.district+p.section+p.lot)]));
  }
  const rl = require("node:readline/promises").createInterface({input:process.stdin,output:process.stdout});
  try { if (await rl.question("輸入 YES 推送到 GitHub Pages，其他輸入取消：") !== "YES") return; }
  finally { rl.close(); }
  const commit = commitDispatch(git,options,head,outputs,title);
  git(["push",origin+".git",commit+":refs/heads/main"]);
  console.log("已推送",commit,"請等候部署完成後核對 Pages。");
}
function commitDispatch(git,options,head,outputs,title) {
  const temp = fs.mkdtempSync(path.join(os.tmpdir(),"photosheet-index-"));
  options.env = {...process.env,GIT_INDEX_FILE:path.join(temp,"index")};
  try {
    git(["read-tree",head]);
    for (const {r,pack} of outputs) {
      const hash = git(["hash-object","-w","--stdin"],JSON.stringify(pack,null,2)+"\n");
      git(["update-index","--cacheinfo","100644,"+hash+",data/"+r.file]);
    }
    return git(["commit-tree",git(["write-tree"]),"-p",head,"-m",title+" 的派工"]);
  } finally {
    fs.rmSync(options.env.GIT_INDEX_FILE,{force:true});
    delete options.env;
    fs.rmdirSync(temp);
  }
}
module.exports = {prepare,commitDispatch};
if (require.main === module) main().catch(e => { console.error(e.message); process.exitCode = 1; });
