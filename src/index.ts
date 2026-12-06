import "dotenv/config";
import express from "express";
import cors from "cors";
import helmet from "helmet";
import swaggerUi from "swagger-ui-express";
import path from "node:path";

import { swaggerSpec } from "./swagger.js";
import { authRouter } from "./routes/auth.js";
import { projectsRouter } from "./routes/projects.js";
import { charactersRouter } from "./routes/characters.js";
import { scenesRouter } from "./routes/scenes.js";
import { jobsRouter } from "./routes/jobs.js";

const app = express();
const port = Number(process.env.PORT || 4000);
const uploadDir = path.resolve(process.env.UPLOAD_DIR || "./uploads");

app.use(
  helmet({
    crossOriginResourcePolicy: { policy: "cross-origin" },
    // Allow Swagger UI inline scripts/styles
    contentSecurityPolicy: false,
  })
);
app.use(cors({ origin: process.env.FRONTEND_ORIGIN || "http://localhost:3000" }));
app.use(express.json({ limit: "32kb" }));
app.use("/uploads", express.static(uploadDir));

/**
 * @openapi
 * /health:
 *   get:
 *     tags: [Health]
 *     summary: Health check
 *     security: []
 *     responses:
 *       200:
 *         description: Service is running
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 status:
 *                   type: string
 *                   example: ok
 *                 service:
 *                   type: string
 *                   example: asumio-backend
 */
app.get("/health", (_req, res) => res.json({ status: "ok", service: "asumio-backend" }));

// Swagger UI — available at http://localhost:4000/api/docs
app.use("/api/docs", swaggerUi.serve, swaggerUi.setup(swaggerSpec));
// Raw OpenAPI JSON — useful for importing into Postman or other tools
app.get("/api/docs.json", (_req, res) => res.json(swaggerSpec));

// Routes
app.use("/api/auth", authRouter);
app.use("/api/projects", projectsRouter);
app.use("/api/projects/:id/characters", charactersRouter);
app.use("/api/projects/:id/scenes", scenesRouter);
app.use("/api/projects/:id/jobs", jobsRouter);

// 404 fallback
app.use((_req, res) => res.status(404).json({ error: "Not found" }));

app.listen(port, () =>
  console.log(
    `Asumio backend listening on http://localhost:${port}\nSwagger UI: http://localhost:${port}/api/docs`
  )
);
