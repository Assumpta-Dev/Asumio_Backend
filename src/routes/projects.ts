import { Router } from "express";
import { z } from "zod";
import prisma from "../lib/prisma.js";

export const projectsRouter = Router();

const createSchema = z.object({
  title: z.string().trim().min(1).max(100),
  description: z.string().trim().max(500).optional(),
  userId: z.string().min(1),
});

const updateSchema = z.object({
  title: z.string().trim().min(1).max(100).optional(),
  description: z.string().trim().max(500).optional(),
  status: z.enum(["DRAFT", "PROCESSING", "COMPLETED"] as const).optional(),
});

/**
 * @openapi
 * /api/projects:
 *   post:
 *     tags: [Projects]
 *     summary: Create a new project
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [title, userId]
 *             properties:
 *               title:
 *                 type: string
 *                 maxLength: 100
 *                 example: "The Hidden Kingdom"
 *               description:
 *                 type: string
 *                 maxLength: 500
 *                 example: "A young girl discovers a hidden kingdom beneath her grandmother's house."
 *               userId:
 *                 type: string
 *                 example: "clxyz123"
 *     responses:
 *       201:
 *         description: Project created
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Project'
 *       400:
 *         description: Validation error
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 */
projectsRouter.post("/", async (req, res) => {
  const parsed = createSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid input", detail: parsed.error.issues[0]?.message });
    return;
  }
  try {
    const project = await prisma.project.create({ data: parsed.data });
    res.status(201).json(project);
  } catch {
    res.status(500).json({ error: "Database unavailable" });
  }
});

/**
 * @openapi
 * /api/projects:
 *   get:
 *     tags: [Projects]
 *     summary: List all projects (most recent first)
 *     parameters:
 *       - in: query
 *         name: userId
 *         schema:
 *           type: string
 *         description: Filter projects by user ID
 *     responses:
 *       200:
 *         description: Array of projects
 *         content:
 *           application/json:
 *             schema:
 *               type: array
 *               items:
 *                 $ref: '#/components/schemas/Project'
 */
projectsRouter.get("/", async (req, res) => {
  const userId = req.query.userId as string | undefined;
  try {
    const projects = await prisma.project.findMany({
      where: userId ? { userId } : undefined,
      orderBy: { createdAt: "desc" },
      take: 50,
      include: { characters: true, scenes: { orderBy: { order: "asc" } } },
    });
    res.json(projects);
  } catch {
    res.status(500).json({ error: "Database unavailable" });
  }
});

/**
 * @openapi
 * /api/projects/{id}:
 *   get:
 *     tags: [Projects]
 *     summary: Get a single project by ID
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Project found
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Project'
 *       404:
 *         description: Project not found
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 */
projectsRouter.get("/:id", async (req, res) => {
  try {
    const project = await prisma.project.findUnique({
      where: { id: req.params.id },
      include: { characters: true, scenes: { orderBy: { order: "asc" } }, jobs: true },
    });
    if (!project) { res.status(404).json({ error: "Project not found" }); return; }
    res.json(project);
  } catch {
    res.status(500).json({ error: "Database unavailable" });
  }
});

/**
 * @openapi
 * /api/projects/{id}:
 *   patch:
 *     tags: [Projects]
 *     summary: Update a project's title, description, or status
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               title:
 *                 type: string
 *               description:
 *                 type: string
 *               status:
 *                 type: string
 *                 enum: [DRAFT, PROCESSING, COMPLETED]
 *     responses:
 *       200:
 *         description: Updated project
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Project'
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
projectsRouter.patch("/:id", async (req, res) => {
  const parsed = updateSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid input", detail: parsed.error.issues[0]?.message });
    return;
  }
  try {
    const project = await prisma.project.update({
      where: { id: req.params.id },
      data: parsed.data,
    });
    res.json(project);
  } catch (e: any) {
    if (e?.code === "P2025") { res.status(404).json({ error: "Project not found" }); return; }
    res.status(500).json({ error: "Database unavailable" });
  }
});

/**
 * @openapi
 * /api/projects/{id}:
 *   delete:
 *     tags: [Projects]
 *     summary: Delete a project and all its related data
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       204:
 *         description: Deleted successfully
 *       404:
 *         description: Project not found
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 */
projectsRouter.delete("/:id", async (req, res) => {
  try {
    await prisma.project.delete({ where: { id: req.params.id } });
    res.status(204).send();
  } catch (e: any) {
    if (e?.code === "P2025") { res.status(404).json({ error: "Project not found" }); return; }
    res.status(500).json({ error: "Database unavailable" });
  }
});
