import { Router, type Request, type Response } from "express";
import { z } from "zod";
import prisma from "../lib/prisma.js";

export const scenesRouter = Router({ mergeParams: true } as any);

const createSchema = z.object({
  title: z.string().trim().min(1).max(150),
  script: z.string().trim().min(1).max(10000),
  order: z.number().int().min(0),
});

const updateSchema = z.object({
  title: z.string().trim().min(1).max(150).optional(),
  script: z.string().trim().min(1).max(10000).optional(),
  order: z.number().int().min(0).optional(),
});

/**
 * @openapi
 * /api/projects/{id}/scenes:
 *   get:
 *     tags: [Scenes]
 *     summary: List all scenes for a project ordered by scene order
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: Project ID
 *     responses:
 *       200:
 *         description: Array of scenes
 *         content:
 *           application/json:
 *             schema:
 *               type: array
 *               items:
 *                 $ref: '#/components/schemas/Scene'
 *       404:
 *         description: Project not found
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 */
scenesRouter.get("/", async (req: Request<{ id: string }>, res: Response) => {
  try {
    const project = await prisma.project.findUnique({ where: { id: req.params.id } });
    if (!project) { res.status(404).json({ error: "Project not found" }); return; }
    const scenes = await prisma.scene.findMany({
      where: { projectId: req.params.id },
      orderBy: { order: "asc" },
    });
    res.json(scenes);
  } catch {
    res.status(500).json({ error: "Database unavailable" });
  }
});

/**
 * @openapi
 * /api/projects/{id}/scenes:
 *   post:
 *     tags: [Scenes]
 *     summary: Add a new scene to a project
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
 *             required: [title, script, order]
 *             properties:
 *               title:
 *                 type: string
 *                 example: "Scene 1 - The Discovery"
 *               script:
 *                 type: string
 *                 example: "Lily pushes aside the old rug and finds a glowing trapdoor..."
 *               order:
 *                 type: integer
 *                 example: 0
 *     responses:
 *       201:
 *         description: Scene created
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Scene'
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
 *       409:
 *         description: Scene order already exists in this project
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 */
scenesRouter.post("/", async (req: Request<{ id: string }>, res: Response) => {
  const parsed = createSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid input", detail: parsed.error.issues[0]?.message });
    return;
  }
  try {
    const project = await prisma.project.findUnique({ where: { id: req.params.id } });
    if (!project) { res.status(404).json({ error: "Project not found" }); return; }
    const scene = await prisma.scene.create({
      data: { projectId: req.params.id, ...parsed.data },
    });
    res.status(201).json(scene);
  } catch (e: any) {
    if (e?.code === "P2002") { res.status(409).json({ error: "Scene order already exists" }); return; }
    res.status(500).json({ error: "Database unavailable" });
  }
});

/**
 * @openapi
 * /api/projects/{id}/scenes/{sceneId}:
 *   patch:
 *     tags: [Scenes]
 *     summary: Update a scene's title, script, or order
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: Project ID
 *       - in: path
 *         name: sceneId
 *         required: true
 *         schema:
 *           type: string
 *         description: Scene ID
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               title:
 *                 type: string
 *               script:
 *                 type: string
 *               order:
 *                 type: integer
 *     responses:
 *       200:
 *         description: Updated scene
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Scene'
 *       404:
 *         description: Scene not found
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 */
scenesRouter.patch("/:sceneId", async (req: Request<{ id: string; sceneId: string }>, res: Response) => {
  const parsed = updateSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid input", detail: parsed.error.issues[0]?.message });
    return;
  }
  try {
    const scene = await prisma.scene.update({
      where: { id: req.params.sceneId },
      data: parsed.data,
    });
    res.json(scene);
  } catch (e: any) {
    if (e?.code === "P2025") { res.status(404).json({ error: "Scene not found" }); return; }
    res.status(500).json({ error: "Database unavailable" });
  }
});

/**
 * @openapi
 * /api/projects/{id}/scenes/{sceneId}:
 *   delete:
 *     tags: [Scenes]
 *     summary: Delete a scene
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: Project ID
 *       - in: path
 *         name: sceneId
 *         required: true
 *         schema:
 *           type: string
 *         description: Scene ID
 *     responses:
 *       204:
 *         description: Deleted successfully
 *       404:
 *         description: Scene not found
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 */
scenesRouter.delete("/:sceneId", async (req: Request<{ id: string; sceneId: string }>, res: Response) => {
  try {
    await prisma.scene.delete({ where: { id: req.params.sceneId } });
    res.status(204).send();
  } catch (e: any) {
    if (e?.code === "P2025") { res.status(404).json({ error: "Scene not found" }); return; }
    res.status(500).json({ error: "Database unavailable" });
  }
});
