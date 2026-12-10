// Gộp kết quả newman theo TC ID (một TC có thể gồm nhiều request).
import { readFileSync, writeFileSync } from "node:fs";
import { TEST_CASES } from "../testdata/test-cases.mjs";
const run = JSON.parse(readFileSync(new URL("../reports/newman.json", import.meta.url))).run;
const byTc = new Map();
for (const ex of run.executions) {
  const id = ex.item.name.match(/^(TC-[A-Z]+-\d{3})/)?.[1];
  if (!id) continue;
  const r = byTc.get(id) ?? { requests: 0, assertions: 0, failed: [], codes: [] };
  r.requests++;
  r.codes.push(`${ex.item.name.split(" | ")[1]} → ${ex.response?.code}`);
  for (const a of ex.assertions ?? []) {
    r.assertions++;
    if (a.error) r.failed.push(`${a.assertion}: ${a.error.message}`);
  }
  byTc.set(id, r);
}
const out = TEST_CASES.map((t) => {
  const r = byTc.get(t.id);
  return { id: t.id, method: t.method, status: r ? (r.failed.length ? "Fail" : "Pass") : "Not Run", ...(r ?? {}) };
});
writeFileSync(new URL("../reports/results-api.json", import.meta.url), JSON.stringify(out, null, 2));
const count = (s) => out.filter((o) => o.status === s).length;
console.log(`TC total ${out.length} | Pass ${count("Pass")} | Fail ${count("Fail")} | Not Run ${count("Not Run")}`);
for (const o of out.filter((o) => o.status === "Fail")) console.log(o.id, "\n  ", o.failed.join("\n   "));
console.log("Executed by method:", JSON.stringify(out.filter(o=>o.status!=="Not Run").reduce((m,o)=>(m[o.method]=(m[o.method]||0)+1,m),{})));
console.log("Not run by method:", JSON.stringify(out.filter(o=>o.status==="Not Run").reduce((m,o)=>(m[o.method]=(m[o.method]||0)+1,m),{})));
