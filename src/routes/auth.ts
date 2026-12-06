import { Router } from "express";
import { z } from "zod";
import crypto from "node:crypto";
import prisma from "../lib/prisma.js";

export const authRouter = Router();

const hash = (password: string) =>
  crypto.createHash("sha256").update(password).digest("hex");

const registerSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8).max(128),
  name: z.string().trim().max(80).optional(),
});

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string(),
});

/**
 * @openapi
 * /api/auth/register:
 *   post:
 *     tags: [Auth]
 *     summary: Register a new user
 *     security: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [email, password]
 *             properties:
 *               email:
 *                 type: string
 *                 format: email
 *                 example: user@example.com
 *               password:
 *                 type: string
 *                 minLength: 8
 *                 example: "securePass123"
 *               name:
 *                 type: string
 *                 example: "Jane Doe"
 *     responses:
 *       201:
 *         description: User created
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/User'
 *       400:
 *         description: Validation error
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 *       409:
 *         description: Email already registered
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 */
authRouter.post("/register", async (req, res) => {
  const parsed = registerSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid input", detail: parsed.error.issues[0]?.message });
    return;
  }
  try {
    const user = await prisma.user.create({
      data: {
        email: parsed.data.email,
        passwordHash: hash(parsed.data.password),
        name: parsed.data.name,
      },
      select: { id: true, email: true, name: true, createdAt: true },
    });
    res.status(201).json(user);
  } catch (e: any) {
    if (e?.code === "P2002") {
      res.status(409).json({ error: "Email already registered" });
      return;
    }
    console.error("[register error]", e?.message, e?.code);
    res.status(500).json({ error: "Database unavailable", detail: e?.message ?? String(e) });
  }
});

/**
 * @openapi
 * /api/auth/login:
 *   post:
 *     tags: [Auth]
 *     summary: Login and receive a session token
 *     security: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [email, password]
 *             properties:
 *               email:
 *                 type: string
 *                 format: email
 *                 example: user@example.com
 *               password:
 *                 type: string
 *                 example: "securePass123"
 *     responses:
 *       200:
 *         description: Login successful
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 token:
 *                   type: string
 *                   description: Bearer token to use in Authorization header
 *                 user:
 *                   $ref: '#/components/schemas/User'
 *       400:
 *         description: Validation error
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 *       401:
 *         description: Invalid credentials
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 */
authRouter.post("/login", async (req, res) => {
  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid input" });
    return;
  }
  try {
    const user = await prisma.user.findUnique({ where: { email: parsed.data.email } });
    if (!user || user.passwordHash !== hash(parsed.data.password)) {
      res.status(401).json({ error: "Invalid credentials" });
      return;
    }
    // Placeholder token — replace with JWT signing when auth middleware is added
    const token = crypto.randomBytes(32).toString("hex");
    res.json({
      token,
      user: { id: user.id, email: user.email, name: user.name, createdAt: user.createdAt },
    });
  } catch (e: any) {
    console.error("[login error]", e?.message, e?.code);
    res.status(500).json({ error: "Database unavailable", detail: e?.message ?? String(e) });
  }
});
