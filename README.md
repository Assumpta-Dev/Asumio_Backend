# Asumio Studio — Backend
Express + TypeScript + Prisma + Neon PostgreSQL. Creates projects, stores character metadata and calls the private Python AI service.

## Run
1. `npm install`
2. Copy `.env.example` to `.env` and set a real Neon `DATABASE_URL`.
3. Set `AI_SERVICE_TOKEN` to the **same** strong random value as in the AI service.
4. `npm run db:generate`
5. `npm run db:migrate` (enter a migration name, e.g. `init`)
6. `npm run dev` — http://localhost:4000/health

## Routes
- `GET /health`
- `POST /api/projects` `{ "title": "My story" }`
- `GET /api/projects`
- `POST /api/projects/:id/characters/generate` `{ "prompt": "..." }`
- `GET /uploads/:filename` — local-development image hosting

**Security:** this is an MVP starter, NOT production-ready. There is no authentication, authorization, ownership isolation, rate limiting, or abuse protection yet. Do not deploy publicly until those are added. Replace local image storage with Azure Blob Storage or equivalent in production. Never commit `.env`.
