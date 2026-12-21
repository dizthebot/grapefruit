export type Platform = "android" | "ios";
export type Target = "simulator" | "device";
export type Kind = "rpc" | "hook" | "transport" | "persistence";

export interface Args {
  igfPath: string;
  platform: Platform | "both";
  target: Target;
  androidSerial?: string | undefined;
  iosUdid?: string | undefined;
  cases?: string[] | undefined;
  host: string;
  port: number;
  controlPort: number;
  artifacts: string;
}

export interface IgfCall {
  namespace: string;
  method: string;
  args?: unknown[] | undefined;
}

export interface AppTrigger {
  id: string;
  params?: Record<string, unknown> | undefined;
  timeoutMs?: number | undefined;
}

export interface ExpectedEvent {
  name: string;
  where?: Record<string, unknown> | undefined;
  min?: number | undefined;
  timeoutMs?: number | undefined;
}

export interface ExpectedHistory {
  path: string;
  min?: number | undefined;
  where?: Record<string, unknown> | undefined;
}

export interface HarnessCase {
  id: string;
  platform: Platform;
  kind: Kind;
  title: string;
  requires?: string[] | undefined;
  igfCall?: IgfCall | undefined;
  igfCalls?: IgfCall[] | undefined;
  appTrigger?: AppTrigger | undefined;
  expectedEvents?: ExpectedEvent[] | undefined;
  expectedHistory?: ExpectedHistory[] | undefined;
  skipWhen?: string[] | undefined;
}

export interface MatrixFile {
  version: 1;
  cases: HarnessCase[];
}

export interface HelloMessage {
  type: "hello";
  platform: Platform;
  appVersion: string;
  capabilities: string[];
  cases: string[];
}

export interface ResultMessage {
  type: "result";
  id: string;
  ok: boolean;
  detail?: unknown | undefined;
}

export interface LogMessage {
  type: "log";
  level?: "debug" | "info" | "warn" | "error" | undefined;
  text: string;
}

export type AppMessage = HelloMessage | ResultMessage | LogMessage;

export type ControlCommand =
  | { type: "run"; id: string; params?: Record<string, unknown> | undefined }
  | { type: "reset" }
  | { type: "setControlFilter"; value: string };

export interface CaseResult {
  id: string;
  platform: Platform;
  status: "passed" | "failed" | "skipped";
  durationMs: number;
  reason?: string | undefined;
  detail?: unknown | undefined;
}
