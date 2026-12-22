import { createServer } from "node:http";
import { WebSocketServer } from "ws";

export interface FixtureServer {
  url: string;
  wsUrl: string;
  stop(): void;
}

export function startFixtureServer(port = 47392): FixtureServer {
  const server = createServer((req, res) => {
    res.setHeader("content-type", "application/json");
    if (req.url === "/health") {
      res.end(JSON.stringify({ ok: true }));
      return;
    }
    res.setHeader("set-cookie", "igf=harness; Path=/");
    res.end(JSON.stringify({ ok: true, path: req.url, method: req.method, echoed: true }));
  });
  const sockets = new WebSocketServer({ noServer: true });
  server.on("upgrade", (req, socket, head) => {
    if (req.url !== "/ws") { socket.destroy(); return; }
    sockets.handleUpgrade(req, socket, head, (ws) => sockets.emit("connection", ws));
  });
  sockets.on("connection", (ws) => {
    ws.on("message", (message, binary) => ws.send(message, { binary }));
  });
  server.listen(port, "127.0.0.1");

  return {
    url: `http://127.0.0.1:${port}`,
    wsUrl: `ws://127.0.0.1:${port}/ws`,
    stop: () => { for (const ws of sockets.clients) ws.terminate(); sockets.close(); server.close(); },
  };
}
