import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { io, type Socket } from "socket.io-client";
import { start } from "./process.ts";
import type { Args, ExpectedEvent, ExpectedHistory, IgfCall, Platform } from "./types.ts";

type EventBucket = Map<string, unknown[]>;

export class IgfServer {
  private readonly args: Args;
  private child: ReturnType<typeof start> | undefined;
  private projectDir: string | undefined;

  constructor(args: Args) { this.args = args; }

  get baseUrl(): string {
    return `http://${this.args.host}:${this.args.port}`;
  }

  async start(): Promise<void> {
    this.projectDir = await fs.mkdtemp(path.join(os.tmpdir(), "igf-harness-"));
    console.info(`[igf] starting ${this.args.igfPath} with PROJECT_DIR=${this.projectDir}`);
    this.child = start(process.execPath, ["--disable-warning=ExperimentalWarning", "src/index.ts"], {
      cwd: this.args.igfPath,
      env: {
        HOST: this.args.host,
        PORT: String(this.args.port),
        PROJECT_DIR: this.projectDir,
      },
      onOutput: (line) => process.stderr.write(`[igf] ${line}`),
    });
    await this.waitHealthy();
  }

  async stop(): Promise<void> {
    this.child?.kill("SIGTERM");
    this.child = undefined;
    if (this.projectDir) {
      await fs.rm(this.projectDir, { recursive: true, force: true });
      this.projectDir = undefined;
    }
  }

  async devices(): Promise<unknown[]> {
    const res = await fetch(`${this.baseUrl}/api/devices`);
    if (!res.ok) throw new Error(`GET /api/devices failed: ${res.status}`);
    return await res.json() as unknown[];
  }

  async history(pathname: string): Promise<unknown> {
    const res = await fetch(`${this.baseUrl}${pathname}`);
    if (!res.ok) throw new Error(`GET ${pathname} failed: ${res.status}`);
    return await res.json();
  }

  async waitHealthy(timeoutMs = 30000): Promise<void> {
    const startTime = Date.now();
    while (Date.now() - startTime < timeoutMs) {
      try {
        const res = await fetch(`${this.baseUrl}/api/version`);
        if (res.ok) return;
      } catch { /* Wait for the server to start. */ }
      await delay(300);
    }
    throw new Error("Timed out waiting for IGF server");
  }
}

export class IgfSession {
  private readonly server: IgfServer;
  private readonly platform: Platform;
  private readonly deviceId: string;
  private readonly bundle: string;
  private readonly events: EventBucket = new Map();
  private socket: Socket | undefined;

  constructor(
    server: IgfServer,
    platform: Platform,
    deviceId: string,
    bundle: string,
  ) {
    this.server = server;
    this.platform = platform;
    this.deviceId = deviceId;
    this.bundle = bundle;
  }

  async connect(): Promise<void> {
    const url = `${this.server.baseUrl}/session`;
    this.socket = io(url, {
      transports: ["websocket"],
      query: {
        device: this.deviceId,
        platform: this.platform === "ios" ? "fruity" : "droid",
        mode: "app",
        bundle: this.bundle,
        name: "IGF Harness",
      },
    });

    const socket = this.socket;
    for (const name of [
      "hook",
      "crypto",
      "nsurl",
      "droidHttp",
      "jni",
      "privacy",
      "flutter",
      "xpc",
      "hermes",
      "memoryScan",
      "syslog",
      "log",
      "detached",
      "fatal",
    ]) {
      socket.on(name, (...payload: unknown[]) => this.collect(name, payload.length === 1 ? payload[0] : payload));
    }

    await new Promise<void>((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error("Timed out waiting for session ready")), 45000);
      socket.once("ready", () => {
        clearTimeout(timer);
        resolve();
      });
      socket.once("denied", () => {
        clearTimeout(timer);
        reject(new Error("IGF denied attaching to harness bundle"));
      });
      socket.once("invalid", () => {
        clearTimeout(timer);
        reject(new Error("IGF rejected session parameters"));
      });
      socket.once("connect_error", (err) => {
        clearTimeout(timer);
        reject(err);
      });
    });
  }

  disconnect(): void {
    this.socket?.disconnect();
    this.socket = undefined;
  }

  async rpc(call: IgfCall): Promise<unknown> {
    const socket = this.requireSocket();
    return await new Promise((resolve, reject) => {
      socket.emit(
        "rpc",
        call.namespace,
        call.method,
        call.args ?? [],
        (err: string | null, result: unknown) => {
          if (err) reject(new Error(err));
          else resolve(result);
        },
      );
    });
  }

  clearEvents(): void {
    this.events.clear();
  }

  async expectEvent(expected: ExpectedEvent): Promise<void> {
    const min = expected.min ?? 1;
    const timeoutMs = expected.timeoutMs ?? 15000;
    const startTime = Date.now();

    while (Date.now() - startTime < timeoutMs) {
      const matches = (this.events.get(expected.name) ?? [])
        .filter((event) => matchesWhere(event, expected.where));
      if (matches.length >= min) return;
      await delay(150);
    }

    throw new Error(`Expected ${min} ${expected.name} event(s) matching ${JSON.stringify(expected.where ?? {})}`);
  }

  async expectHistory(expected: ExpectedHistory): Promise<void> {
    const pathname = expected.path
      .replaceAll("{device}", encodeURIComponent(this.deviceId))
      .replaceAll("{identifier}", encodeURIComponent(this.bundle));
    const data = await this.server.history(pathname);
    const rows = rowsFromHistory(data).filter((row) => matchesWhere(row, expected.where));
    const min = expected.min ?? 1;
    if (rows.length < min) {
      throw new Error(`Expected ${min} history row(s) at ${pathname}`);
    }
  }

  private collect(name: string, event: unknown): void {
    const bucket = this.events.get(name) ?? [];
    bucket.push(event);
    this.events.set(name, bucket);
  }

  private requireSocket(): Socket {
    if (!this.socket) throw new Error("Session is not connected");
    return this.socket;
  }
}

function rowsFromHistory(data: unknown): unknown[] {
  if (Array.isArray(data)) return data;
  if (data && typeof data === "object") {
    const obj = data as Record<string, unknown>;
    if (Array.isArray(obj.requests)) return obj.requests;
    if (Array.isArray(obj.items)) return obj.items;
    if (Array.isArray(obj.rows)) return obj.rows;
    if (Array.isArray(obj.data)) return obj.data;
  }
  return [];
}

function matchesWhere(value: unknown, where?: Record<string, unknown>): boolean {
  if (!where) return true;
  if (!value || typeof value !== "object") return false;
  const obj = value as Record<string, unknown>;
  return Object.entries(where).every(([key, expected]) => obj[key] === expected);
}
