# ForgeFit

**Live Demo:** [https://forge-fit-beryl.vercel.app](https://forge-fit-beryl.vercel.app)

ForgeFit is a workout, routine, and nutrition tracker built with Next.js (App Router), React 19, Tailwind CSS v4, PostgreSQL, and Google Gemini AI. It is designed for fast, one-handed logging during training and works offline via a PWA service worker and `localStorage` fallback.

---

## Features

- **Today Dashboard & Progress**: Shows today's planned workout, daily calories and macro progress, session volume and bodyweight trend line charts, and a personal records table.
- **Active Workout Tracker**: Dense set-by-set logging table with inline previous-session values (`weight × reps`), numeric keyboard inputs, large touch targets, persistent elapsed time, and an inline rest timer.
- **Workout & Routine Planner**:
  - **Multi-Agent AI Pipeline**: 4-stage streaming pipeline (`Planner → Selector → Optimizer → Reviewer`) powered by Google Gemini with strict JSON schemas and automatic procedural fallback.
  - **Plan Table & Weekly Builder**: Edit sets, reps, and rest times inline, swap or reorder exercises, and build 1–7 day splits (PPL, Upper/Lower, Full Body, Bro Split, Arnold Split).
- **Exercise Media & Video Tutorials**: Server-side `/api/exercises/media` endpoint that resolves exercise demonstrations across **WorkoutX API**, **MuscleWiki API**, **Free Exercise DB** (built-in zero-key fallback), and **Wger Open API**, plus verified playable YouTube form tutorials.
- **Nutrition & Meal Log**: Daily calorie remaining and protein/carbs/fat progress bars, grouped meal log (`Breakfast`, `Lunch`, `Dinner`, `Snacks`), quick-add calories, recent-item repeat, and AI meal plan suggestions.
- **Exercise Library & Custom Builder**: Searchable exercise table, pre-made workout and routine templates, and a builder for custom exercises, workouts, and routines.
- **PWA & Offline Sync**: Installable Progressive Web App (`public/sw.js`) with offline `localStorage` fallback and cloud sync when signed in.

---

## Tech Stack

- **Framework**: Next.js 16 (App Router, Turbopack), React 19
- **Styling**: Tailwind CSS v4 (CSS variable design tokens for light/dark themes), Lucide icons
- **AI**: `@google/generative-ai`
- **Database & Cache**: PostgreSQL (`pg` / `@neondatabase/serverless`), Redis (`ioredis`)
- **Auth**: JWT in HttpOnly cookies (`jsonwebtoken`, `bcryptjs`) + Google OAuth
- **Observability**: `@vercel/otel` (OpenTelemetry)

---

## Getting Started

### 1. Prerequisites

- Node.js 18+
- PostgreSQL

### 2. Installation

```bash
git clone https://github.com/BharatBhargava01/forgeFit.git
cd workout-gen
npm install
```

### 3. Environment Variables

Create or update `.env` in the project root:

```env
# PostgreSQL (use DATABASE_URL or individual DB_* keys)
DATABASE_URL=postgresql://username:password@localhost:5432/forgefit
DB_HOST=localhost
DB_PORT=5432
DB_USER=postgres
DB_PASSWORD=your_postgres_password
DB_NAME=forgefit

# Google Gemini AI (optional — falls back to procedural generator if omitted)
GEMINI_API_KEY=your_gemini_api_key

# Auth & App URL
JWT_SECRET=your_jwt_secret
NEXT_PUBLIC_APP_URL=http://localhost:3000

# Google OAuth (optional)
GOOGLE_CLIENT_ID=your_google_client_id
GOOGLE_CLIENT_SECRET=your_google_client_secret

# Redis / Upstash (optional — rate limiting & caching)
REDIS_URL=redis://localhost:6379

# Exercise Media APIs (optional — falls back to Free Exercise DB & Wger)
WORKOUTX_API_KEY=your_workoutx_api_key_here
MUSCLEWIKI_API_KEY=your_musclewiki_api_key_here
```

### 4. Database Initialization

Tables are initialized automatically on startup, or you can run the script manually:

```bash
npm run db:init
```

### 5. Run the Application

```bash
# Development server (http://localhost:3000)
npm run dev

# Production build & start
npm run build
npm run start

# Lint
npm run lint
```

---

## Project Structure

```text
src/
├── app/
│   ├── api/
│   │   ├── auth/              # Login, register, logout, Google OAuth, profile analysis
│   │   ├── exercises/
│   │   │   ├── custom/        # Custom exercise CRUD
│   │   │   └── media/         # WorkoutX / MuscleWiki / Free Exercise DB / Wger / YouTube lookup
│   │   ├── health/            # Health check endpoint
│   │   ├── logs/              # Workout session logs
│   │   ├── routines/          # Weekly routine CRUD & AI generation
│   │   └── workouts/          # Workout CRUD, AI chat, insights, multi-agent pipeline
│   ├── globals.css            # Tailwind v4 & semantic light/dark CSS variables
│   ├── layout.jsx             # Root layout
│   └── page.jsx               # Main client shell
├── components/
│   ├── ui/                    # Shared primitives (Button, Input, Select, Table, Tabs, Badge, ProgressBar, EmptyState, Skeleton)
│   └── ...                    # Feature tabs, navigation, and modals
├── config/database.js         # PostgreSQL pool & auto initDB()
├── context/                   # ExercisePreviewContext, GamificationContext
├── lib/                       # Generator, multi-agent pipeline, exercise data, Redis, storage
├── models/                    # PostgreSQL models
└── utils/                     # Auth, Gemini, rate limiting, ID helpers
public/
└── sw.js                      # PWA service worker
```

---

## License

MIT
