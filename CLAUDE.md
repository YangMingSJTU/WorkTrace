# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

WorkTrace Lite — a keyframe-driven workflow generator (关键帧驱动的工作流生成器). Users upload operation screenshots + descriptions, and the system uses Vision LLMs to analyze UI elements, detect state changes between frames, and generate structured, editable workflows.

## Architecture

pnpm monorepo with three packages:

- **packages/shared** (`@worktrace/shared`) — TypeScript types, Zod schemas, abstract interfaces (IStorageProvider, ILLMProvider, IExporter)
- **packages/server** (`@worktrace/server`) — Fastify 5 backend with file-based storage, multipart upload, REST API
- **packages/web** (`@worktrace/web`) — React 18 + Vite 6 + Ant Design 5 + Zustand + i18n (zh/en)

## Commands

```bash
pnpm dev              # Start both server (port 3000) and web (port 5173) concurrently
pnpm dev:server       # Start only the Fastify backend
pnpm dev:web          # Start only the Vite frontend dev server
pnpm build            # Build all packages (shared → server → web)
pnpm build:shared     # Build only the shared types package (must run before server/web builds)
```

## Key Patterns

- **Shared types first**: All data models (Project, Frame, Workflow, StateDiff) and Zod schemas live in `packages/shared/src/`. Both server and web import from `@worktrace/shared`.
- **Interface-driven extensibility**: Storage, LLM, and Export are behind abstract interfaces in `packages/shared/src/interfaces/`. MVP uses LocalFsStorage; swap implementations without changing business logic.
- **ESM throughout**: All packages use `"type": "module"`. Use `.js` extensions in relative imports within server/shared.
- **File-based storage**: Projects stored as directories under `data/projects/<id>/` with meta.json, frames/, analysis/, workflow.json. The `data/` directory is gitignored.
- **API prefix**: All REST endpoints under `/api/v1/`. Vite proxies `/api` to the Fastify server in dev mode.
- **i18n**: react-i18next with translations in `packages/web/src/i18n/zh.ts` and `en.ts`.

## Primary branch

master
