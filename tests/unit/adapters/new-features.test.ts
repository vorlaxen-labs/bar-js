import { WebDispatcher, createWebBar } from "../../../src/adapters/web";
import { barErrorHandler } from "../../../src/adapters/express";
import { createBarFastifyErrorHandler } from "../../../src/adapters/fastify";

describe("New lightweight features", () => {
  describe("timingHeader option", () => {
    it("sets Server-Timing header when timingHeader is true", () => {
      const req = new Request("https://example.com/test");
      const res = createWebBar(req, { timingHeader: true })
        .data({ ok: true })
        .build() as unknown as Response;

      expect(res.headers.get("Server-Timing")).toMatch(/^bar;dur=\d+$/);
      expect(res.headers.get("X-Response-Time")).toBeNull();
    });

    it("sets both Server-Timing and X-Response-Time when timingHeader is 'both'", () => {
      const req = new Request("https://example.com/test");
      const res = createWebBar(req, { timingHeader: "both" })
        .data({ ok: true })
        .build() as unknown as Response;

      expect(res.headers.get("Server-Timing")).toMatch(/^bar;dur=\d+$/);
      expect(res.headers.get("X-Response-Time")).toMatch(/^\d+ms$/);
    });
  });

  describe("Web Standard Response adapter (createWebBar)", () => {
    it("returns a standard Response with JSON body and status", async () => {
      const req = new Request("https://example.com/users", {
        headers: { "x-request-id": "web-req-123" },
      });

      const res = createWebBar(req).data({ id: 1, name: "Ada" }).build() as unknown as Response;
      expect(res).toBeInstanceOf(Response);
      expect(res.status).toBe(200);
      expect(res.headers.get("content-type")).toContain("application/json");

      const body = (await res.json()) as any;
      expect(body.success).toBe(true);
      expect(body.data).toEqual({ id: 1, name: "Ada" });
      expect(typeof body.metadata.request_id).toBe("string");
    });

    it("returns 204 with null body", () => {
      const res = createWebBar().status(204).build() as unknown as Response;
      expect(res.status).toBe(204);
      expect(res.body).toBeNull();
    });
  });

  describe("Global Error Handler (Express & Fastify)", () => {
    it("maps ZodError-like objects to 400 VALIDATION_ERROR in Express", () => {
      const handler = barErrorHandler();
      const json = jest.fn();
      const status = jest.fn();
      const setHeader = jest.fn();
      const res: any = { headersSent: false, status, json, setHeader };

      const zodLikeError = {
        name: "ZodError",
        issues: [{ path: ["email"], message: "Invalid email", code: "invalid_string" }],
      };

      handler(zodLikeError, {} as any, res, jest.fn());

      expect(status).toHaveBeenCalledWith(400);
      expect(json).toHaveBeenCalledWith(
        expect.objectContaining({
          success: false,
          error: expect.objectContaining({
            code: "VALIDATION_ERROR",
            details: [{ field: "email", message: "Invalid email", code: "invalid_string" }],
          }),
        }),
      );
    });

    it("maps generic errors to 500 in Fastify", () => {
      const handler = createBarFastifyErrorHandler();
      const send = jest.fn();
      const status = jest.fn();
      const header = jest.fn();
      const reply: any = { sent: false, raw: { headersSent: false }, status, send, header };

      handler(new Error("Boom"), {} as any, reply);

      expect(status).toHaveBeenCalledWith(500);
      expect(send).toHaveBeenCalledWith(
        expect.objectContaining({
          success: false,
          error: expect.objectContaining({
            message: "Boom",
          }),
        }),
      );
    });
  });
});
