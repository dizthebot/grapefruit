import { run } from "./process.ts";
import type { Args, Platform } from "./types.ts";

const androidBundle = "dev.igf.harness.android";
const iosBundle = "dev.igf.harness.ios";

export function bundleFor(platform: Platform): string {
  return platform === "android" ? androidBundle : iosBundle;
}

export async function launchHarnessApp(
  platform: Platform,
  args: Args,
  controlUrl: string,
): Promise<void> {
  if (platform === "android") {
    await launchAndroid(args.androidSerial, controlUrl);
  } else {
    await launchIos(args.iosUdid, args.target, controlUrl);
  }
}

export async function resolveDeviceId(
  platform: Platform,
  args: Args,
  devices: unknown[],
): Promise<string> {
  const platformName = platform === "android" ? "android" : "ios";
  const explicit = platform === "android" ? args.androidSerial : args.iosUdid;
  if (explicit) return explicit;

  const candidates = devices
    .map((item) => item as Record<string, unknown>)
    .filter((item) => {
      const name = String(item.name ?? item.id ?? "").toLowerCase();
      const type = String(item.type ?? "").toLowerCase();
      return name.includes(platformName) || type.includes(platformName);
    });

  const first = candidates[0] ?? (devices[0] as Record<string, unknown> | undefined);
  const id = first?.id;
  if (typeof id === "string") return id;
  throw new Error(`Could not resolve ${platform} device id; pass --${platform === "android" ? "android-serial" : "ios-udid"}`);
}

async function launchAndroid(serial: string | undefined, controlUrl: string): Promise<void> {
  await run("adb", [...(serial ? ["-s", serial] : []), "reverse", "tcp:47391", "tcp:47391"]);
  await run("adb", [...(serial ? ["-s", serial] : []), "reverse", "tcp:47392", "tcp:47392"]);
  const adbArgs = [
    ...(serial ? ["-s", serial] : []),
    "shell",
    "am",
    "start",
    "-n",
    `${androidBundle}/.MainActivity`,
    "--es",
    "control_url",
    controlUrl,
  ];
  const result = await run("adb", adbArgs);
  if (result.code !== 0) {
    console.warn(`[android] adb launch failed, open the app manually. ${result.stderr.trim()}`);
  }
}

async function launchIos(udid: string | undefined, target: Args["target"], controlUrl: string): Promise<void> {
  if (target === "simulator") {
    const args = ["simctl", "launch", udid ?? "booted", iosBundle, controlUrl];
    const result = await run("xcrun", args);
    if (result.code !== 0) {
      console.warn(`[ios] simctl launch failed, open the app manually. ${result.stderr.trim()}`);
    }
    return;
  }

  console.warn(`[ios] real-device launch is manual in v1; open ${iosBundle} and enter ${controlUrl}`);
}
