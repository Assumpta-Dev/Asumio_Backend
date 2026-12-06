import swaggerJsdoc from "swagger-jsdoc";

const options: swaggerJsdoc.Options = {
  definition: {
    openapi: "3.0.3",
    info: {
      title: "Asumio Studio API",
      version: "0.1.0",
      description:
        "Central backend for Asumio Studio — manages authentication, projects, stories, characters, scenes, and AI generation orchestration.",
    },
    servers: [{ url: "http://localhost:4000", description: "Local dev" }],
    components: {
      securitySchemes: {
        bearerAuth: {
          type: "http",
          scheme: "bearer",
          bearerFormat: "JWT",
        },
      },
      schemas: {
        Error: {
          type: "object",
          properties: {
            error: { type: "string" },
            detail: { type: "string" },
          },
          required: ["error"],
        },
        User: {
          type: "object",
          properties: {
            id: { type: "string" },
            email: { type: "string", format: "email" },
            name: { type: "string", nullable: true },
            createdAt: { type: "string", format: "date-time" },
          },
        },
        Project: {
          type: "object",
          properties: {
            id: { type: "string" },
            userId: { type: "string" },
            title: { type: "string" },
            description: { type: "string", nullable: true },
            status: { type: "string", enum: ["DRAFT", "PROCESSING", "COMPLETED"] },
            createdAt: { type: "string", format: "date-time" },
            updatedAt: { type: "string", format: "date-time" },
          },
        },
        Character: {
          type: "object",
          properties: {
            id: { type: "string" },
            projectId: { type: "string" },
            prompt: { type: "string" },
            imageUrl: { type: "string" },
            provider: { type: "string" },
            createdAt: { type: "string", format: "date-time" },
          },
        },
        Scene: {
          type: "object",
          properties: {
            id: { type: "string" },
            projectId: { type: "string" },
            title: { type: "string" },
            script: { type: "string" },
            order: { type: "integer" },
            audioPath: { type: "string", nullable: true },
            videoPath: { type: "string", nullable: true },
            createdAt: { type: "string", format: "date-time" },
            updatedAt: { type: "string", format: "date-time" },
          },
        },
        GenerationJob: {
          type: "object",
          properties: {
            id: { type: "string" },
            projectId: { type: "string" },
            type: { type: "string", enum: ["CHARACTER", "VOICE", "VIDEO"] },
            status: {
              type: "string",
              enum: ["PENDING", "PROCESSING", "COMPLETED", "FAILED"],
            },
            payload: { type: "object" },
            result: { type: "object", nullable: true },
            error: { type: "string", nullable: true },
            createdAt: { type: "string", format: "date-time" },
            updatedAt: { type: "string", format: "date-time" },
          },
        },
      },
    },
    security: [{ bearerAuth: [] }],
  },
  apis: ["./src/routes/*.ts", "./src/index.ts"],
};

export const swaggerSpec = swaggerJsdoc(options);
