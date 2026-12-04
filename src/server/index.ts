import "dotenv/config";
import { createServer } from "node:http";
import { Server } from "socket.io";
import { createApp } from "./app.js";
import { createDatabase } from "./db/database.js";

const port = Number(process.env.PORT ?? "3000");
const host = process.env.HOST ?? "127.0.0.1";
if (!Number.isInteger(port) || port < 1 || port > 65535) {
  throw new Error("PORT must be an integer between 1 and 65535");
}
if (host !== "127.0.0.1") {
  throw new Error("This stage binds to 127.0.0.1 only. LAN hosting is added in a later stage.");
}

const isDevelopment = process.env.NODE_ENV !== "production";
const developmentOrigins = new Set([
  "http://127.0.0.1:5173",
  "http://localhost:5173",
]);
const database = createDatabase();
let socketServer: Server | null = null;
const app = createApp({
  database,
  onCommittedChange: () => socketServer?.emit("state:changed"),
});
const httpServer = createServer(app);
socketServer = new Server(httpServer, {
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
socketServer.on("connection", (socket) => socket.emit("state:changed"));

httpServer.listen(port, host, () => {
  console.info(`Roadside Dispatch Board listening at http://${host}:${port}`);
});

let isClosing = false;
function stopServer(): void {
  if (isClosing) return;
  isClosing = true;
  socketServer?.close(() => database.close());
}

process.once("SIGINT", stopServer);
process.once("SIGTERM", stopServer);
