import { parseArgs } from "./args.ts";
import { ControlServer } from "./control.ts";
import { bundleFor, launchHarnessApp, resolveDeviceId } from "./devices.ts";
import { IgfServer, IgfSession } from "./igf.ts";
import { loadMatrix } from "./matrix.ts";
import { writeReports } from "./report.ts";
import { startFixtureServer } from "../../fixtures/server.ts";
import type { CaseResult, HarnessCase, Platform } from "./types.ts";

const args = parseArgs();
const control = new ControlServer(args.controlPort);
const igf = new IgfServer(args);
const fixtures = startFixtureServer(47392);
const results: CaseResult[] = [];

try {
  control.start();
  console.info(`[control] listening at ${control.url}`);
  console.info(`[fixtures] listening at ${fixtures.url}`);
  const cases = await loadMatrix(args);
  await igf.start();
  const devices = await igf.devices();

  for (const platform of selectedPlatforms(args.platform)) {
    const platformCases = cases.filter((item) => item.platform === platform);
    if (!platformCases.length) continue;

    await launchHarnessApp(platform, args, control.url);
    const hello = await control.waitHello(platform).catch((error) => {
      console.warn(`[${platform}] no app control connection: ${error.message}`);
      return undefined;
    });

    const deviceId = await resolveDeviceId(platform, args, devices);
    const session = new IgfSession(igf, platform, deviceId, bundleFor(platform));
    await session.connect();

    try {
      const interfaces = new Set(await loadInterfaces(session));

      for (const testCase of platformCases) {
        const result = await runCase(testCase, session, hello?.capabilities ?? [], interfaces);
        results.push(result);
        console.info(`[${result.status}] ${testCase.id}${result.reason ? `: ${result.reason}` : ""}`);
      }
    } finally {
      session.disconnect();
    }
  }
} finally {
  await writeReports(args.artifacts, results);
  await igf.stop();
  control.stop();
  fixtures.stop();
}

const failed = results.filter((item) => item.status === "failed").length;
if (failed > 0) process.exitCode = 1;

function selectedPlatforms(input: typeof args.platform): Platform[] {
  return input === "both" ? ["android", "ios"] : [input];
}

async function loadInterfaces(session: IgfSession): Promise<string[]> {
  try {
    const value = await session.rpc({
      namespace: "script",
      method: "evaluate",
      args: [
        "typeof rpc !== 'undefined' && rpc.exports && rpc.exports.interfaces ? JSON.stringify(rpc.exports.interfaces()) : '[]'",
        "interfaces-probe",
      ],
    });
    return JSON.parse(String(value)) as string[];
  } catch {
    return [];
  }
}

async function runCase(
  testCase: HarnessCase,
  session: IgfSession,
  capabilities: string[],
  interfaces: Set<string>,
): Promise<CaseResult> {
  const start = Date.now();

  try {
    const missing = (testCase.requires ?? []).filter((cap) => !capabilityPresent(cap, capabilities, interfaces));
    if (missing.length) {
      return skipped(testCase, start, `missing capability: ${missing.join(", ")}`);
    }

    session.clearEvents();

    const calls = [
      ...(testCase.igfCalls ?? []),
      ...(testCase.igfCall ? [testCase.igfCall] : []),
    ];
    for (const call of calls) {
      await session.rpc(call);
    }

    if (testCase.appTrigger) {
      const params = {
        ...defaultTriggerParams(testCase.platform),
        ...(testCase.appTrigger.params ?? {}),
      };
      const result = await control.run(
        testCase.platform,
        testCase.appTrigger.id,
        params,
        testCase.appTrigger.timeoutMs,
      );
      if (!result.ok) throw new Error(`app trigger failed: ${JSON.stringify(result.detail)}`);
    }

    for (const expected of testCase.expectedEvents ?? []) {
      await session.expectEvent(expected);
    }
    for (const expected of testCase.expectedHistory ?? []) {
      await session.expectHistory(expected);
    }

    return {
      id: testCase.id,
      platform: testCase.platform,
      status: "passed",
      durationMs: Date.now() - start,
    };
  } catch (error) {
    return {
      id: testCase.id,
      platform: testCase.platform,
      status: "failed",
      durationMs: Date.now() - start,
      reason: error instanceof Error ? error.message : String(error),
      detail: error,
    };
  }
}

function defaultTriggerParams(platform: Platform): Record<string, unknown> {
  if (platform === "android") {
    return {
      baseUrl: args.target === "simulator" ? "http://10.0.2.2:47392" : fixtures.url,
      controlUrl: args.target === "simulator" ? "ws://10.0.2.2:47391/control" : control.url,
    };
  }
  return {
    baseUrl: fixtures.url,
    controlUrl: control.url,
  };
}

function skipped(testCase: HarnessCase, start: number, reason: string): CaseResult {
  return {
    id: testCase.id,
    platform: testCase.platform,
    status: "skipped",
    durationMs: Date.now() - start,
    reason,
  };
}

function capabilityPresent(cap: string, appCaps: string[], interfaces: Set<string>): boolean {
  if (cap.startsWith("app:")) return appCaps.includes(cap.slice(4));
  if (cap.startsWith("rpc:")) return interfaces.size === 0 || interfaces.has(cap.slice(4));
  return appCaps.includes(cap) || interfaces.has(cap);
}
