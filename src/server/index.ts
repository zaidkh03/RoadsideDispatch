import "dotenv/config";
import { createServer } from "node:http";
import { Server } from "socket.io";
import { createApp } from "./app.js";

const port = Number.parseInt(process.env.PORT ?? "3000", 10);
const host = process.env.HOST ?? "127.0.0.1";
if (host !== "127.0.0.1") {
  throw new Error("Stage 1 binds to 127.0.0.1 only. LAN hosting is added in a later stage.");
}
const isDevelopment = process.env.NODE_ENV !== "production";
const developmentOrigins = new Set([
  "http://127.0.0.1:5173",
  "http://localhost:5173",
]);

const httpServer = createServer(createApp());
const socketServer = new Server(httpServer, {
  ...(isDevelopment
    ? { cors: { origin: [...developmentOrigins], methods: ["GET", "POST"] } }
    : {}),
  allowRequest: (request, callback) => {
    const origin = request.headers.origin;
    const sameOrigin = origin === `http://${request.headers.host}`;
    const allowed =
      origin === undefined ||
      (isDevelopment && developmentOrigins.has(origin)) ||
      (!isDevelopment && sameOrigin);
    callback(allowed ? null : "Origin not allowed", allowed);
  },
});

socketServer.on("connection", () => {
  // Stage 1 verifies connectivity only; board events are added in later stages.
});

httpServer.listen(port, host, () => {
  console.info(`Roadside Dispatch Board listening at http://${host}:${port}`);
});

function stopServer(): void {
  socketServer.close();
}

process.once("SIGINT", stopServer);
process.once("SIGTERM", stopServer);
