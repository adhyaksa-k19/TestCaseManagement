# Testcase Management

Monorepo untuk aplikasi Testcase Management. MVP pertama ada di web, dengan struktur yang siap diperluas ke backend API, mobile, dan desktop.

## Stack

- Monorepo: pnpm Workspace + Turborepo
- Web: React + Vite, TanStack Router, TanStack Query, Tailwind CSS, shadcn-style components
- Forms: React Hook Form + Zod
- Tables: TanStack Table
- Backend: NestJS-ready folder, REST + OpenAPI, Drizzle ORM
- Mobile: Expo-ready folder
- Desktop: Tauri-ready folder
- Tests: Vitest untuk web/shared, Jest/Supertest untuk API nanti, Playwright untuk E2E web

## Menjalankan MVP Web

```bash
pnpm install
docker compose up -d postgres
pnpm --filter @tcm/api db:migrate
pnpm --filter @tcm/api dev
pnpm --filter @tcm/web dev
```

API akan berjalan di `http://localhost:3000`.
Web akan berjalan di `http://localhost:5173`.

## Database

Runtime data disimpan di PostgreSQL melalui API NestJS. Docker Compose menyediakan database lokal:

```text
postgres://postgres:postgres@localhost:5432/testcase_management
```

Migration SQL ada di `apps/api/drizzle/`. Seed default project dan sample test case dijalankan saat API start jika tabel masih kosong.

## Struktur

```text
apps/
  web/      MVP web application
  api/      NestJS API scaffold
  mobile/   Expo scaffold placeholder
  desktop/  Tauri scaffold placeholder
packages/
  contracts/ Shared schema, type, dan fixture domain
  ui/        Shared UI placeholder untuk web/mobile reuse nanti
```
