import fs from "node:fs/promises";
import path from "node:path";
import { spawn } from "node:child_process";

const root = path.resolve(import.meta.dirname, "..");
const androidDir = path.join(root, "apps", "android");

const args = process.argv.slice(2);
if (args.length === 0) {
  args.push(":app:assembleDebug");
}

const gradle = await resolveGradle();
const env = await resolveEnv();

console.info(`[gradle] ${gradle}`);
if (env.JAVA_HOME) console.info(`[java] ${env.JAVA_HOME}`);
if (env.ANDROID_HOME) console.info(`[android-sdk] ${env.ANDROID_HOME}`);

const child = spawn(gradle, args, {
  cwd: androidDir,
  env,
  stdio: "inherit",
});

child.on("exit", (code, signal) => {
  if (signal) {
    console.error(`Gradle terminated by ${signal}`);
    process.exitCode = 1;
  } else {
    process.exitCode = code ?? 1;
  }
});

async function resolveGradle(): Promise<string> {
  const candidates = [
    process.env.GRADLE,
    process.env.GRADLE_HOME ? path.join(process.env.GRADLE_HOME, "bin", "gradle") : undefined,
    path.join(androidDir, "gradlew"),
    await which("gradle"),
    ...await globExecutables("/Applications/Android Studio.app/Contents/gradle"),
    ...await globExecutables(path.join(home(), ".gradle", "wrapper", "dists")),
  ].filter((item): item is string => Boolean(item));

  const existing: string[] = [];
  for (const candidate of candidates) {
    if (await executable(candidate)) existing.push(candidate);
  }

  existing.sort(compareGradlePath).reverse();
  const found = existing[0];
  if (found) return found;

  throw new Error([
    "Could not find Gradle.",
    "Set GRADLE=/path/to/gradle, GRADLE_HOME=/path/to/gradle-home, install gradle on PATH,",
    "or open this project in Android Studio once so a Gradle distribution exists in ~/.gradle/wrapper/dists.",
  ].join(" "));
}

async function resolveEnv(): Promise<NodeJS.ProcessEnv> {
  const env: NodeJS.ProcessEnv = { ...process.env };

  if (!env.JAVA_HOME) {
    const jbr = "/Applications/Android Studio.app/Contents/jbr/Contents/Home";
    if (await exists(path.join(jbr, "bin", "java"))) {
      env.JAVA_HOME = jbr;
    }
  }

  if (!env.ANDROID_HOME && !env.ANDROID_SDK_ROOT) {
    const sdk = path.join(home(), "Library", "Android", "sdk");
    if (await exists(path.join(sdk, "platforms"))) {
      env.ANDROID_HOME = sdk;
      env.ANDROID_SDK_ROOT = sdk;
    }
  } else if (env.ANDROID_HOME && !env.ANDROID_SDK_ROOT) {
    env.ANDROID_SDK_ROOT = env.ANDROID_HOME;
  } else if (env.ANDROID_SDK_ROOT && !env.ANDROID_HOME) {
    env.ANDROID_HOME = env.ANDROID_SDK_ROOT;
  }

  return env;
}

async function which(cmd: string): Promise<string | undefined> {
  const paths = (process.env.PATH ?? "").split(path.delimiter);
  for (const dir of paths) {
    const candidate = path.join(dir, cmd);
    if (await executable(candidate)) return candidate;
  }
  return undefined;
}

async function globExecutables(base: string): Promise<string[]> {
  if (!await exists(base)) return [];
  const out: string[] = [];
  await walk(base, out);
  return out.filter((item) => path.basename(item) === "gradle" && item.includes(`${path.sep}bin${path.sep}`));
}

async function walk(dir: string, out: string[], depth = 0): Promise<void> {
  if (depth > 8) return;
  let entries: import("node:fs").Dirent[];
  try {
    entries = await fs.readdir(dir, { withFileTypes: true });
  } catch {
    return;
  }

  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) await walk(full, out, depth + 1);
    else if (entry.isFile()) out.push(full);
  }
}

async function exists(file: string): Promise<boolean> {
  try {
    await fs.access(file);
    return true;
  } catch {
    return false;
  }
}

async function executable(file: string): Promise<boolean> {
  try {
    await fs.access(file, 0o1);
    return true;
  } catch {
    return false;
  }
}

function home(): string {
  return process.env.HOME ?? "/Users/cc";
}

function compareGradlePath(a: string, b: string): number {
  return versionScore(a).localeCompare(versionScore(b), undefined, { numeric: true });
}

function versionScore(value: string): string {
  return value.match(/gradle-([0-9.]+)/)?.[1] ?? "0";
}
