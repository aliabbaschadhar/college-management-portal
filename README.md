<p align="center">
  <img src="public/collegelogo.png" alt="College Management Portal logo" width="180" />
</p>

# College Management Portal

Role-based college ERP built with **Next.js (App Router)**, **Clerk**, **Prisma**, and **MySQL** for **Govt. Graduate College, Hafizabad (BSCSF2022-2026)**. Centralizes attendance, grades, fees, timetables, quizzes, admissions, announcements, and public QR profile verification for Students, Faculty, and Admins.

## Tech Stack

- **Framework:** Next.js 16 (App Router, React 19, TypeScript)
- **UI & Charts:** Tailwind CSS v4, ShadCN UI, Framer Motion, Recharts
- **Auth:** Clerk (RBAC via session metadata + `/api/webhooks/clerk` sync)
- **Database:** MySQL + Prisma ORM (`src/lib/prisma.ts` singleton)
- **Runtime:** Bun | **Deployment:** Vercel

## Core Features

- **Role-Based Dashboards:** Dedicated portals and APIs for `student`, `faculty`, and `admin` (gated in `src/proxy.ts`).
- **Academic & Admin Modules:** Attendance (duplicate-day protection), Grades (with lock support), Fees, Timetables, Quizzes/Questions, Admissions, Announcements, and Feedback.
- **Public QR Verification:** `GET /verify/[userId]` and `GET /api/verify/[userId]` expose only safe identity fields, excluding sensitive academic, financial, and contact data.

## Quick Start

**Prerequisites:** Node.js 20+, Bun 1.1+, MySQL 8.0+ (or MariaDB 10.5+), and a Clerk app.

```bash
git clone <your-repository-url>
cd college-management-portal
bun install
```

Create `.env.local` (or copy `.env.example`):

```env
DATABASE_URL="mysql://USER:PASSWORD@localhost:3306/college_erp?allowPublicKeyRetrieval=true"
NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY=pk_test_xxx
CLERK_SECRET_KEY=sk_test_xxx
CLERK_WEBHOOK_SIGNING_SECRET=whsec_xxx
```

Setup database and start the dev server:

```bash
bunx prisma generate
bunx prisma migrate dev
bunx prisma db seed   # optional demo data
bun run dev           # http://localhost:3000
```

## Common Commands

```bash
bun run dev             # Start dev server
bun run build           # Generate Prisma client & production build
bun run lint            # Run ESLint
bunx tsc --noEmit       # Typecheck
bunx prisma studio      # Open Prisma Studio
bun check-db.ts         # Print entity record counts
```

## Clerk & Deployment Notes

- **Clerk Roles:** Set lowercase role values (`student`, `faculty`, `admin`) in Clerk public metadata.
- **Webhooks:** Point Clerk to `https://<your-domain>/api/webhooks/clerk` for `user.created`, `user.updated`, and `user.deleted`.
- **Vercel:** Set all env vars above, ensure MySQL allows Vercel connections, and run `bunx prisma migrate deploy` on release.

## Contributing

Pull requests are warmly welcomed! Whether fixing a bug, improving docs, or adding a feature, please follow the repository rules and conventions below:

### Repo Rules & Conventions

- **Bun Only:** Use `bun` (`bun install`, `bun run ...`); do not add `package-lock.json`, `yarn.lock`, or `pnpm-lock.yaml`.
- **Next.js & UI:** Prefer React Server Components (`"use client"` only when needed). Use Tailwind CSS v4, ShadCN UI, Framer Motion, and **ShadCN Charts (Recharts)** (never Chart.js).
- **Database & Auth:** Always import the Prisma singleton from `src/lib/prisma.ts`. Use `auth()` / `currentUser()` from `@clerk/nextjs/server` for auth/RBAC, and keep `/verify/*` strictly free of sensitive fields.
- **Strict TypeScript:** Never use `any`.
- **Domain Invariants:** Check `AGENTS.md` and `.agent/` docs before changing core flows. Preserve print/PDF HEX + `print-color-adjust: exact` styles, dynamic timetable scaling, and parent-child cloning (e.g., `Question` on `Quiz`).

### PR Checklist

1. Create a focused branch from `main` (include Prisma migrations if `prisma/schema.prisma` changed).
2. Run checks locally:
   ```bash
   bunx tsc --noEmit && bun run lint && bun run build
   ```
3. Open a PR with a clear summary, screenshots (for UI changes), and brief test notes.
