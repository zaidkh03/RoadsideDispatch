import express, { type Express } from "express";
import { resolve } from "node:path";
import type { HealthResponse } from "../shared/domain/dispatch.js";

interface AppOptions {
  serveClient?: boolean;
}

export function createApp(options: AppOptions = {}): Express {
  const app = express();

  app.disable("x-powered-by");
  app.get("/api/health", (_request, response) => {
    const body: HealthResponse = {
      status: "ok",
      service: "roadside-dispatch",
      mode: process.env.NODE_ENV === "production" ? "production" : "development",
    };
    response.json(body);
  });

  app.use("/api", (_request, response) => {
    response.status(404).json({ error: "API route not found" });
  });

  const serveClient = options.serveClient ?? process.env.NODE_ENV === "production";
  if (serveClient) {
    const clientDirectory = resolve(process.cwd(), "dist/client");
    app.use(express.static(clientDirectory));
    app.use((_request, response) => {
      response.sendFile(resolve(clientDirectory, "index.html"));
    });
  }

  app.use((_request, response) => {
    response.status(404).json({ error: "Not found" });
  });

  return app;
}
