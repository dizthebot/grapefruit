import path from "node:path";
import type { Args, Platform, Target } from "./types.ts";

function value(argv: string[], name: string): string | undefined {
  const idx = argv.indexOf(name);
  if (idx === -1) return undefined;
  return argv[idx + 1];
}

function platform(input?: string): Platform | "both" {
  if (!input) return "both";
  if (input === "android" || input === "ios" || input === "both") return input;
  throw new Error(`Invalid --platform: ${input}`);
}

function target(input?: string): Target {
  if (!input) return "simulator";
  if (input === "simulator" || input === "device") return input;
  throw new Error(`Invalid --target: ${input}`);
}

function numberArg(argv: string[], name: string, fallback: number): number {
  const raw = value(argv, name);
  if (!raw) return fallback;
  const parsed = Number(raw);
  if (!Number.isInteger(parsed) || parsed <= 0) {
    throw new Error(`Invalid ${name}: ${raw}`);
  }
  return parsed;
}

export function parseArgs(argv = process.argv.slice(2)): Args {
  const igfPath = value(argv, "--igf-path") ?? process.env.IGF_REPO ?? path.resolve(import.meta.dirname, "../../../..");

  const cases = value(argv, "--cases")
    ?.split(",")
    .map((item) => item.trim())
    .filter(Boolean);

  return {
    igfPath: path.resolve(igfPath),
    platform: platform(value(argv, "--platform")),
    target: target(value(argv, "--target")),
    androidSerial: value(argv, "--android-serial"),
    iosUdid: value(argv, "--ios-udid"),
    cases,
    host: value(argv, "--host") ?? "127.0.0.1",
    port: numberArg(argv, "--port", 31337),
    controlPort: numberArg(argv, "--control-port", 47391),
    artifacts: path.resolve(value(argv, "--artifacts") ?? "artifacts"),
  };
}
