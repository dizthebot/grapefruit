import { randomUUID } from "node:crypto";
import { createServer, type Server } from "node:http";
import { setTimeout as delay } from "node:timers/promises";
import { WebSocket, WebSocketServer } from "ws";
import type {
  AppMessage,
  ControlCommand,
  HelloMessage,
  Platform,
  ResultMessage,
} from "./types.ts";

interface Client {
  ws: WebSocket;
  hello?: HelloMessage;
}

export class ControlServer {
  private readonly port: number;
  private server: Server | undefined;
  private sockets: WebSocketServer | undefined;
  private clients = new Set<Client>();
  private pending = new Map<string, (result: ResultMessage) => void>();

  constructor(port: number) { this.port = port; }

  get url(): string {
    return `ws://127.0.0.1:${this.port}/control`;
  }

  start(): void {
    this.server = createServer((req, res) => {
      res.writeHead(req.url === "/health" ? 200 : 404);
      res.end(req.url === "/health" ? "ok" : "not found");
    });
    this.sockets = new WebSocketServer({ noServer: true });
    this.server.on("upgrade", (req, socket, head) => {
      if (req.url !== "/control") { socket.destroy(); return; }
      this.sockets!.handleUpgrade(req, socket, head, (ws) => this.sockets!.emit("connection", ws));
    });
    this.sockets.on("connection", (ws) => {
      const client = { ws };
      this.clients.add(client);
      ws.on("message", (raw) => this.onMessage(ws, String(raw)));
      ws.on("close", () => this.clients.delete(client));
    });
    this.server.listen(this.port, "127.0.0.1");
  }

  stop(): void {
    for (const client of this.clients) client.ws.terminate();
    this.sockets?.close();
    this.sockets = undefined;
    this.server?.close();
    this.server = undefined;
    this.clients.clear();
    this.pending.clear();
  }

  async waitHello(platform: Platform, timeoutMs = 30000): Promise<HelloMessage> {
    const existing = this.client(platform)?.hello;
    if (existing) return existing;

    const start = Date.now();
    while (Date.now() - start < timeoutMs) {
      await delay(250);
      const hello = this.client(platform)?.hello;
      if (hello) return hello;
    }
    throw new Error(`Timed out waiting for ${platform} harness app hello`);
  }

  async reset(platform: Platform): Promise<void> {
    this.send(platform, { type: "reset" });
    await delay(250);
  }

  async setControlFilter(platform: Platform, value: string): Promise<void> {
    this.send(platform, { type: "setControlFilter", value });
  }

  async run(
    platform: Platform,
    id: string,
    params?: Record<string, unknown>,
    timeoutMs = 15000,
  ): Promise<ResultMessage> {
    const key = `${platform}:${id}:${randomUUID()}`;
    const result = new Promise<ResultMessage>((resolve) => {
      this.pending.set(key, resolve);
    });
    this.send(platform, { type: "run", id: key, params: { caseId: id, ...params } });

    const timeout = delay(timeoutMs).then(() => {
      this.pending.delete(key);
      return {
        type: "result" as const,
        id: key,
        ok: false,
        detail: `Timed out after ${timeoutMs}ms`,
      };
    });

    return Promise.race([result, timeout]);
  }

  private onMessage(ws: WebSocket, raw: string): void {
    let message: AppMessage;
    try {
      message = JSON.parse(raw) as AppMessage;
    } catch {
      console.warn("Ignoring invalid control message:", raw);
      return;
    }

    const client = [...this.clients].find((item) => item.ws === ws);
    if (!client) return;

    if (message.type === "hello") {
      client.hello = message;
      console.info(`[control] ${message.platform} app connected`);
    } else if (message.type === "result") {
      const resolve = this.pending.get(message.id);
      if (resolve) {
        this.pending.delete(message.id);
        resolve(message);
      }
    } else if (message.type === "log") {
      console[message.level ?? "info"](`[app] ${message.text}`);
    }
  }

  private send(platform: Platform, command: ControlCommand): void {
    const client = this.client(platform);
    if (!client) throw new Error(`${platform} harness app is not connected`);
    client.ws.send(JSON.stringify(command));
  }

  private client(platform: Platform): Client | undefined {
    return [...this.clients].find((client) => client.hello?.platform === platform);
  }
}
