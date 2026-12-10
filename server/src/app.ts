import cookieParser from "cookie-parser";
import express from "express";
import swaggerUi from "swagger-ui-express";
import { buildOpenApiDocument } from "./openapi.js";
import { query } from "./db.js";
import { errorHandler, notFound, ok } from "./http.js";
import { authRouter } from "./routes/auth.js";
import { barRouter } from "./routes/bar.js";
import { catalogRouter } from "./routes/catalog.js";
import { ordersRouter } from "./routes/orders.js";
import { reportsRouter } from "./routes/reports.js";

export function createApp() {
  const app = express();
  app.disable("x-powered-by");
  app.use(express.json({ limit: "100kb" }));
  app.use(cookieParser());

  app.get("/api/health", async (_req, res) => {
    await query("SELECT 1");
    ok(res, { status: "ok", db: "ok", time: new Date().toISOString() });
  });

  // Production không công khai sơ đồ API, trừ khi bật rõ ràng bằng API_DOCS=true.
  if (process.env.NODE_ENV !== "production" || process.env.API_DOCS === "true") {
    const doc = buildOpenApiDocument();
    app.get("/api/openapi.json", (_req, res) => {
      res.json(doc);
    });
    app.use(
      "/api/docs",
      swaggerUi.serve,
      swaggerUi.setup(doc, {
        customSiteTitle: "CoffeePOS API",
        swaggerOptions: { withCredentials: true, persistAuthorization: true, displayRequestDuration: true },
      }),
    );
  }

  app.use("/api/auth", authRouter);
  app.use("/api/orders", ordersRouter);
  app.use("/api/bar", barRouter);
  app.use("/api/reports", reportsRouter);
  app.use("/api", catalogRouter);

  app.use(notFound);
  app.use(errorHandler);
  return app;
}
