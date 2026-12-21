import path from "node:path";
import fs from "node:fs/promises";
import type { Args, HarnessCase, MatrixFile, Platform } from "./types.ts";

const coreFiles = ["matrix/android.core.json", "matrix/ios.core.json"];

function platforms(input: Args["platform"]): Platform[] {
  return input === "both" ? ["android", "ios"] : [input];
}

function selected(id: string, selectors?: string[]): boolean {
  if (!selectors?.length) return true;
  return selectors.some((selector) => {
    if (selector.endsWith("*")) return id.startsWith(selector.slice(0, -1));
    return id === selector;
  });
}

async function read(file: string): Promise<HarnessCase[]> {
  const json = JSON.parse(await fs.readFile(path.resolve(import.meta.dirname, "../..", file), "utf8")) as MatrixFile;
  if (json.version !== 1 || !Array.isArray(json.cases)) {
    throw new Error(`Invalid matrix file: ${file}`);
  }
  return json.cases;
}

export async function loadMatrix(args: Args): Promise<HarnessCase[]> {
  const wanted = new Set(platforms(args.platform));
  const cases = (await Promise.all(coreFiles.map(read))).flat();
  return cases.filter((item) =>
    wanted.has(item.platform) && selected(item.id, args.cases)
  );
}
