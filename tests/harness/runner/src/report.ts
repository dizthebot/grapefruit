import fs from "node:fs/promises";
import path from "node:path";
import type { CaseResult } from "./types.ts";

export async function writeReports(dir: string, results: CaseResult[]): Promise<void> {
  await fs.mkdir(dir, { recursive: true });
  await fs.writeFile(
    path.join(dir, "results.json"),
    `${JSON.stringify({ generatedAt: new Date().toISOString(), results }, null, 2)}\n`,
  );
  await fs.writeFile(path.join(dir, "junit.xml"), junit(results));
}

function junit(results: CaseResult[]): string {
  const failures = results.filter((item) => item.status === "failed").length;
  const skipped = results.filter((item) => item.status === "skipped").length;
  const cases = results.map((result) => {
    const attrs = `classname="${escapeXml(result.platform)}" name="${escapeXml(result.id)}" time="${(result.durationMs / 1000).toFixed(3)}"`;
    if (result.status === "skipped") {
      return `    <testcase ${attrs}><skipped message="${escapeXml(result.reason ?? "skipped")}"/></testcase>`;
    }
    if (result.status === "failed") {
      return `    <testcase ${attrs}><failure message="${escapeXml(result.reason ?? "failed")}">${escapeXml(JSON.stringify(result.detail ?? ""))}</failure></testcase>`;
    }
    return `    <testcase ${attrs}/>`;
  }).join("\n");

  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    `<testsuite name="igf-agent-harness" tests="${results.length}" failures="${failures}" skipped="${skipped}">`,
    cases,
    "</testsuite>",
    "",
  ].join("\n");
}

function escapeXml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}
