import express, { type ErrorRequestHandler, type Express } from "express";
import { resolve } from "node:path";
import Database from "better-sqlite3";
import { z } from "zod";
import type { HealthResponse } from "../shared/domain/dispatch.js";
import { createCallSchema } from "../shared/schemas/calls.js";
import {
  createDriverSchema,
  createVehicleSchema,
  settingsInputSchema,
  startShiftSchema,
  updateDriverSchema,
  updateRosterSchema,
  updateVehicleSchema,
} from "../shared/schemas/dispatch.js";
import { DispatchService, DispatchServiceError } from "./services/dispatch-service.js";

interface AppOptions {
  database: Database.Database;
  onCommittedChange?: () => void;
  serveClient?: boolean;
}

export function createApp(options: AppOptions): Express {
  const app = express();
  const service = new DispatchService(options.database);
  const notifyCommittedChange = options.onCommittedChange ?? (() => undefined);

  app.disable("x-powered-by");
  app.use(express.json({ limit: "32kb" }));

  app.get("/api/health", (_request, response) => {
    const body: HealthResponse = {
      status: "ok",
      service: "roadside-dispatch",
      mode: process.env.NODE_ENV === "production" ? "production" : "development",
    };
    response.json(body);
  });

  app.get("/api/state", (_request, response) => {
    response.json(service.getState());
  });

  app.post("/api/calls", (request, response) => {
    const result = service.createCall(createCallSchema.parse(request.body));
    notifyCommittedChange();
    response.status(201).json(result);
  });

  app.put("/api/settings", (request, response) => {
    const result = service.updateSettings(settingsInputSchema.parse(request.body));
    notifyCommittedChange();
    response.json(result);
  });

  app.post("/api/drivers", (request, response) => {
    const result = service.createDriver(createDriverSchema.parse(request.body));
    notifyCommittedChange();
    response.status(201).json(result);
  });

  app.put("/api/drivers/:id", (request, response) => {
    const result = service.updateDriver(parseId(request.params.id), updateDriverSchema.parse(request.body));
    notifyCommittedChange();
    response.json(result);
  });

  app.post("/api/vehicles", (request, response) => {
    const result = service.createVehicle(createVehicleSchema.parse(request.body));
    notifyCommittedChange();
    response.status(201).json(result);
  });

  app.put("/api/vehicles/:id", (request, response) => {
    const result = service.updateVehicle(parseId(request.params.id), updateVehicleSchema.parse(request.body));
    notifyCommittedChange();
    response.json(result);
  });

  app.post("/api/shifts", (request, response) => {
    const result = service.startShift(startShiftSchema.parse(request.body).assignments);
    notifyCommittedChange();
    response.status(201).json(result);
  });

  app.put("/api/shifts/:id/assignments", (request, response) => {
    const result = service.updateShiftRoster(parseId(request.params.id), updateRosterSchema.parse(request.body));
    notifyCommittedChange();
    response.json(result);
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

  const handleError: ErrorRequestHandler = (error: unknown, _request, response, next) => {
    if (response.headersSent) {
      next(error);
      return;
    }
    if (error instanceof z.ZodError) {
      response.status(400).json({
        error: "Validation failed",
        issues: error.issues.map((issue) => ({ path: issue.path.join("."), message: issue.message })),
      });
      return;
    }
    if (error instanceof DispatchServiceError) {
      response.status(error.status).json({ error: error.message });
      return;
    }
    const sqliteError = error as { code?: string };
    if (sqliteError.code?.startsWith("SQLITE_CONSTRAINT")) {
      response.status(409).json({ error: "That template or assignment conflicts with saved records" });
      return;
    }
    response.status(500).json({ error: "The local server could not complete the request" });
  };
  app.use(handleError);

  return app;
}

function parseId(value: string | string[] | undefined): string {
  return z.string().trim().min(1).max(100).parse(value);
}
