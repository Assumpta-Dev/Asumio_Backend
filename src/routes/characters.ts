import { Router, type Request, type Response } from "express";
import { z } from "zod";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import crypto from "node:crypto";
import prisma from "../lib/prisma.js";

export const charactersRouter = Router({ mergeParams: true } as any);

const uploadDir = path.resolve(process.env.UPLOAD_DIR || "./uploads");

/**
 * @openapi
 * /api/projects/{id}/characters:
 *   get:
 *     tags: [Characters]
 *     summary: List all characters for a project
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: Project ID
 *     responses:
 *       200:
 *         description: Array of characters
 *         content:
 *           application/json:
 *             schema:
 *               type: array
 *               items:
 *                 $ref: '#/components/schemas/Character'
 *       404:
 *         description: Project not found
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 */
charactersRouter.get("/", async (req: Request<{ id: string }>, res: Response) => {
  try {
    const project = await prisma.project.findUnique({ where: { id: req.params.id } });
    if (!project) { res.status(404).json({ error: "Project not found" }); return; }
    const characters = await prisma.character.findMany({
      where: { projectId: req.params.id },
      orderBy: { createdAt: "desc" },
    });
    res.json(characters.map((c) => ({ ...c, imageUrl: c.imagePath })));
  } catch {
    res.status(500).json({ error: "Database unavailable" });
  }
});

/**
 * @openapi
 * /api/projects/{id}/characters/generate:
 *   post:
 *     tags: [Characters]
 *     summary: Generate a character image via the AI service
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
 *             required: [prompt]
 *             properties:
 *               prompt:
 *                 type: string
 *                 minLength: 10
 *                 maxLength: 3000
 *                 example: "A brave young girl with curly red hair, wearing a green cloak, fantasy style"
 *     responses:
 *       201:
 *         description: Character generated and saved
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Character'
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
 *       502:
 *         description: AI service error
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 */
charactersRouter.post("/generate", async (req: Request<{ id: string }>, res: Response) => {
  const parsed = z
    .object({ prompt: z.string().trim().min(10).max(3000) })
    .safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Prompt must be 10–3000 characters" });
    return;
  }
  try {
    const project = await prisma.project.findUnique({ where: { id: req.params.id } });
    if (!project) { res.status(404).json({ error: "Project not found" }); return; }

    const aiUrl = process.env.AI_SERVICE_URL || "http://localhost:8000";
    const token = process.env.AI_SERVICE_TOKEN;
    if (!token) throw new Error("AI_SERVICE_TOKEN is missing");

    const response = await fetch(`${aiUrl}/generate/character`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-Service-Token": token },
      body: JSON.stringify({ prompt: parsed.data.prompt }),
    });
    const payload = (await response.json()) as {
      image_base64?: string;
      error?: string;
      detail?: string;
    };
    if (!response.ok || !payload.image_base64) {
      res.status(502).json({ error: "AI generation failed", detail: payload.detail || payload.error || "No image returned" });
      return;
    }

    const bytes = Buffer.from(payload.image_base64, "base64");
    if (bytes.length > 15 * 1024 * 1024) {
      res.status(502).json({ error: "Image too large" });
      return;
    }

    await mkdir(uploadDir, { recursive: true });
    const fileName = `${crypto.randomUUID()}.png`;
    await writeFile(path.join(uploadDir, fileName), bytes);

    const character = await prisma.character.create({
      data: { projectId: project.id, prompt: parsed.data.prompt, imagePath: `/uploads/${fileName}` },
    });
    res.status(201).json({
      id: character.id,
      projectId: character.projectId,
      prompt: character.prompt,
      imageUrl: character.imagePath,
      provider: character.provider,
      createdAt: character.createdAt,
    });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: "Could not generate character" });
  }
});
