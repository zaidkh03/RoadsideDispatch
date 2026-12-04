import request from "supertest";
import { describe, expect, it } from "vitest";
import { createDatabase } from "../src/server/db/database.js";
import { createApp } from "../src/server/app.js";

describe("server scaffold", () => {
  it("returns a healthy local service status", async () => {
    const database = createDatabase(":memory:");
    const response = await request(createApp({ database })).get("/api/health");
    database.close();

    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      status: "ok",
      service: "roadside-dispatch",
      mode: "development",
    });
  });
});
