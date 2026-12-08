# Frontend - Chamkani Gathering Hall

This directory contains the user interface and web application for Chamkani Gathering Hall, built with Next.js 16 (App Router), React 19, and Tailwind CSS.

## Structure

```
frontend/
├── public/                # Static assets (icons, SVGs)
├── src/
│   ├── app/               # Next.js App Router (pages, layouts, route handlers)
│   ├── components/        # Reusable UI components (calendar, nav, forms, cards)
│   ├── lib/               # Server actions, Supabase clients, auth & booking logic
│   └── middleware.ts      # Auth route guard and session middleware
├── .env.example           # Frontend environment variables template
├── next.config.ts         # Next.js configuration
├── package.json           # Frontend dependencies & scripts
├── postcss.config.mjs     # PostCSS configuration for Tailwind
├── tsconfig.json          # TypeScript configuration
└── vite.config.ts         # Vitest test runner configuration
```

## Getting Started

1. **Environment Variables**:
   Create a `.env.local` in `frontend/` (or at the root):
   ```env
   NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
   NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-key
   SUPABASE_SERVICE_ROLE_KEY=your-service-role-key
   ```

2. **Run Development Server**:
   ```bash
   npm run dev
   ```
   Open [http://localhost:3000](http://localhost:3000) to view the application.

3. **Running Tests**:
   ```bash
   npm test
   ```

4. **Production Build**:
   ```bash
   npm run build
   npm run start
   ```

## Event checklists and offline behavior

The dashboard's **Event Tasks** module provides checklists for confirmed bookings. Hall owners can create tasks, assign active staff, and reuse templates; staff with the **Manage Event Tasks** permission can update tasks assigned to them. Task changes appear in the Activity feed.

Before deploying the task module, apply [`backend/database/migrations/002_event_checklists_and_tasks.sql`](../backend/database/migrations/002_event_checklists_and_tasks.sql) to the existing database and regenerate the Prisma client as described in the backend README.

The production service worker provides an offline fallback page only. It does not cache booking, customer, or other authenticated data.
