// node tools/build-field.cjs [--check] generates plain HTML for GitHub Pages.
const fs = require("node:fs"), path = require("node:path");
const { recipients } = require("../dispatch-plan.js");
const template = fs.readFileSync(path.join(__dirname, "field-template.html"), "utf8").replaceAll("\r\n", "\n");
for (const r of recipients) {
  const html = template.replace("{{ID}}", r.id)
    .replace("{{TITLE}}", r.type ? "廠商任務｜" + r.type : "現場任務｜人員 " + r.id.slice(1))
    .replace("{{HEADING}}", r.type ? "廠商任務" : "我的任務")
    .replace("{{FILTER}}", r.type ? "" : '<button id="worker-filter-toggle" aria-expanded="false">篩選</button>');
  const file = path.join(__dirname, "..", r.file.replace(".json", ".html"));
  if (process.argv.includes("--check")) {
    if (html !== fs.readFileSync(file, "utf8").replaceAll("\r\n", "\n")) throw Error(file + " 與模板不一致");
  } else fs.writeFileSync(file, html);
}
