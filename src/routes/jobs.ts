import { Router, type Request, type Response } from "express";
import { z } from "zod";
import { Prisma } from "@prisma/client";
import prisma from "../lib/prisma.js";

export const jobsRouter = Router({ mergeParams: true } as any);

const createSchema = z.object({
  type: z.enum(["CHARACTER", "VOICE", "VIDEO"] as const, {}),
  payload: z.record(z.string(), z.unknown()),
});

/**
 * @openapi
 * /api/projects/{id}/jobs:
 *   get:
 *     tags: [Generation Jobs]
 *     summary: List all generation jobs for a project
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: Project ID
 *       - in: query
 *         name: status
 *         schema:
 *           type: string
 *           enum: [PENDING, PROCESSING, COMPLETED, FAILED]
 *         description: Filter by job status
 *     responses:
 *       200:
 *         description: Array of generation jobs
 *         content:
 *           application/json:
 *             schema:
 *               type: array
 *               items:
 *                 $ref: '#/components/schemas/GenerationJob'
 *       404:
 *         description: Project not found
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 */
jobsRouter.get("/", async (req: Request<{ id: string }>, res: Response) => {
  const status = req.query.status as string | undefined;
  try {
    const project = await prisma.project.findUnique({ where: { id: req.params.id } });
    if (!project) { res.status(404).json({ error: "Project not found" }); return; }
    const jobs = await prisma.generationJob.findMany({
      where: { projectId: req.params.id, ...(status ? { status } : {}) },
      orderBy: { createdAt: "desc" },
    });
    res.json(jobs);
  } catch {
    res.status(500).json({ error: "Database unavailable" });
  }
});

/**
 * @openapi
 * /api/projects/{id}/jobs:
 *   post:
 *     tags: [Generation Jobs]
 *     summary: Create a new generation job for a project
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: Project ID
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [type, payload]
 *             properties:
 *               type:
 *                 type: string
 *                 enum: [CHARACTER, VOICE, VIDEO]
 *                 example: "VIDEO"
 *               payload:
 *                 type: object
 *                 example: { "sceneId": "clxyz456", "style": "cinematic" }
 *     responses:
 *       201:
 *         description: Job created with PENDING status
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/GenerationJob'
 *       400:
 *         description: Validation error
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 *       404:
 *         description: Project not found
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 */
jobsRouter.post("/", async (req: Request<{ id: string }>, res: Response) => {
  const parsed = createSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid input", detail: parsed.error.issues[0]?.message });
    return;
  }
  try {
    const project = await prisma.project.findUnique({ where: { id: req.params.id } });
    if (!project) { res.status(404).json({ error: "Project not found" }); return; }
    const job = await prisma.generationJob.create({
      data: {
        projectId: req.params.id,
        type: parsed.data.type,
        payload: parsed.data.payload as Prisma.InputJsonValue,
      },
    });
    res.status(201).json(job);
  } catch {
    res.status(500).json({ error: "Database unavailable" });
  }
});

/**
 * @openapi
 * /api/projects/{id}/jobs/{jobId}:
 *   get:
 *     tags: [Generation Jobs]
 *     summary: Get a single generation job by ID
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: Project ID
 *       - in: path
 *         name: jobId
 *         required: true
 *         schema:
 *           type: string
 *         description: Job ID
 *     responses:
 *       200:
 *         description: Generation job
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/GenerationJob'
 *       404:
 *         description: Job not found
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 */
jobsRouter.get("/:jobId", async (req: Request<{ id: string; jobId: string }>, res: Response) => {
  try {
    const job = await prisma.generationJob.findUnique({ where: { id: req.params.jobId } });
    if (!job) { res.status(404).json({ error: "Job not found" }); return; }
    res.json(job);
  } catch {
    res.status(500).json({ error: "Database unavailable" });
  }
});

/**
 * @openapi
 * /api/projects/{id}/jobs/{jobId}:
 *   patch:
 *     tags: [Generation Jobs]
 *     summary: Update a job's status and result (used by AI service callbacks)
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: Project ID
 *       - in: path
 *         name: jobId
 *         required: true
 *         schema:
 *           type: string
 *         description: Job ID
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               status:
 *                 type: string
 *                 enum: [PENDING, PROCESSING, COMPLETED, FAILED]
 *               result:
 *                 type: object
 *               error:
 *                 type: string
 *     responses:
 *       200:
 *         description: Updated job
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/GenerationJob'
 *       404:
 *         description: Job not found
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 */
jobsRouter.patch("/:jobId", async (req: Request<{ id: string; jobId: string }>, res: Response) => {
  const parsed = z
    .object({
      status: z.enum(["PENDING", "PROCESSING", "COMPLETED", "FAILED"] as const, {}).optional(),
      result: z.record(z.string(), z.unknown()).optional(),
      error: z.string().max(500).optional(),
    })
    .safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid input", detail: parsed.error.issues[0]?.message });
    return;
  }
  try {
    const { result, ...rest } = parsed.data;
    const job = await prisma.generationJob.update({
      where: { id: req.params.jobId },
      data: {
        ...rest,
        ...(result !== undefined ? { result: result as Prisma.InputJsonValue } : {}),
      },
    });
    res.json(job);
  } catch (e: any) {
    if (e?.code === "P2025") { res.status(404).json({ error: "Job not found" }); return; }
    res.status(500).json({ error: "Database unavailable" });
  }
});
