# Smart Resume Screener

An AI-powered resume screening application that extracts candidate information, compares resumes against a job description, and produces structured candidate matches, scores, and rankings.

## Live Demo

- **Frontend:** https://smart-resume-screener-pearl-kappa.vercel.app/
- **Backend health:** https://smart-resume-screener-api-59vl.onrender.com/api/health

Create an account or sign in to access your private recruiter workspace. Each account has isolated screening history and candidate records.

> **Demo notice:** This is a portfolio project, not a production hiring or applicant-tracking system. Screening scores are decision-support signals and should always be reviewed by a human. Use synthetic/sample resumes only.

## Features

- Email/password sign-up and login with hashed passwords and signed sessions.
- Account-isolated candidate history and dashboards.
- Per-IP authentication and screening rate limits.
- Per-account and app-wide daily screening quotas.
- Job description and PDF resume upload.
- AI-assisted job requirement extraction with Google Gemini.
- Resume information extraction and semantic requirement matching.
- Structured AI responses validated with Zod.
- Candidate scoring, confidence levels, screening decisions, and ranking.
- Rule-based fallback processing when the AI provider is unavailable.
- Candidate list, candidate details, and screening dashboard.
- PostgreSQL persistence through Prisma.
- Health endpoint for backend status checks.

## Example screening flow

1. Create an account or sign in to your private workspace.
2. Enter a job description.
3. Upload one or more PDF resumes.
4. Run screening.
5. Review candidate scores, decisions, confidence, matched requirements, and ranking.
6. Open candidate details for supporting information.

## Technology

| Layer | Stack |
|---|---|
| Frontend | React, TypeScript, Vite |
| Backend | Node.js, Express, TypeScript |
| AI | Google Gemini via `@google/genai` |
| Validation | Zod |
| Database | PostgreSQL, Prisma |
| Frontend hosting | Vercel |
| Backend hosting | Render |
| Database hosting | Neon PostgreSQL |

## Architecture

```text
Recruiter
   |
   v
React + TypeScript (Vercel)
   |
   | HTTPS / REST
   v
Express + TypeScript API (Render)
   |             |
   v             v
Gemini AI    Prisma ORM
                 |
                 v
          PostgreSQL (Neon)
```

The Gemini API key stays on the backend and is never sent to the browser. The backend validates structured model output before using it. If an AI request fails, the affected processing step can use deterministic rule-based fallback logic; the interface indicates whether the result used AI-powered or fallback processing.

## Run locally

### Prerequisites

- Node.js 18+
- npm
- PostgreSQL
- A Google Gemini API key for live AI processing

### 1. Clone the repository

```bash
git clone https://github.com/Adityaa0206/smart-resume-screener.git
cd smart-resume-screener
```

### 2. Configure the backend

```bash
cd backend
npm install
cp .env.example .env
```

On Windows PowerShell, use:

```powershell
Copy-Item .env.example .env
```

Set the values in `backend/.env`:

```env
PORT=4000
NODE_ENV=development
DATABASE_URL="postgresql://USER:PASSWORD@HOST:5432/DATABASE?schema=public"
DIRECT_URL="postgresql://USER:PASSWORD@HOST:5432/DATABASE?schema=public"
GEMINI_API_KEY=your_gemini_api_key
GEMINI_MODEL=gemini-3.5-flash-lite
MAX_UPLOAD_FILE_SIZE_MB=5
MAX_RESUMES_PER_REQUEST=5
MAX_SCREENINGS_PER_DAY=3
MAX_RESUMES_PER_DAY=5
MAX_GLOBAL_SCREENINGS_PER_DAY=6
MAX_GLOBAL_RESUMES_PER_DAY=6
FRONTEND_URL=http://localhost:5173
SESSION_SECRET=use_a_random_secret_at_least_32_characters_long
```

Use your provider's pooled URL for `DATABASE_URL` and direct URL for `DIRECT_URL` when required by your PostgreSQL provider. Never commit `.env`, API keys, passwords, or database connection strings.

### 3. Generate Prisma Client and apply migrations

```bash
npx prisma generate
npx prisma migrate dev
```

### 4. Start the backend

```bash
npm run dev
```

The backend runs at `http://localhost:4000`.

### 5. Start the frontend

In a second terminal:

```bash
cd frontend
npm install
```

Create `frontend/.env.local`:

```env
VITE_API_BASE_URL=http://localhost:4000
```

Then run:

```bash
npm run dev
```

Open the Vite URL shown in the terminal (typically `http://localhost:5173`).

## Environment variables

### Backend

| Variable | Purpose |
|---|---|
| `PORT` | HTTP port; supplied by Render in production |
| `NODE_ENV` | Set to `production` when deployed |
| `DATABASE_URL` | PostgreSQL runtime/pooled connection string |
| `DIRECT_URL` | Direct PostgreSQL connection string for Prisma migrations |
| `GEMINI_API_KEY` | Gemini API key; keep private and backend-only |
| `GEMINI_MODEL` | Gemini model name; default is `gemini-3.5-flash-lite` |
| `MAX_UPLOAD_FILE_SIZE_MB` | Maximum upload size per file |
| `MAX_RESUMES_PER_REQUEST` | Maximum resumes accepted per screening request |
| `FRONTEND_URL` | Exact frontend origin allowed by CORS |
| `SESSION_SECRET` | Random secret (at least 32 characters) used to sign sessions |
| `MAX_SCREENINGS_PER_DAY` / `MAX_RESUMES_PER_DAY` | Per-account daily usage caps |
| `MAX_GLOBAL_SCREENINGS_PER_DAY` / `MAX_GLOBAL_RESUMES_PER_DAY` | Shared daily cap protecting the Gemini API quota |

### Frontend

| Variable | Purpose |
|---|---|
| `VITE_API_BASE_URL` | Backend origin, e.g. `https://your-service.onrender.com` |

Do not add secrets to frontend environment variables. Vite variables are exposed to the browser.

## Production deployment

The live deployment uses:

- **Vercel** for the frontend (project root: `frontend`; build output: `dist`).
- **Render** for the Express backend.
- **Neon PostgreSQL** for persistent data.

See [DEPLOYMENT.md](./DEPLOYMENT.md) for the step-by-step hosting configuration, environment variables, CORS setup, and smoke tests.

Backend health check:

```text
https://smart-resume-screener-api-59vl.onrender.com/api/health
```

The free Render service may sleep when idle, so the first request after inactivity can take longer.

## Project structure

```text
smart-resume-screener/
├── backend/
│   ├── prisma/
│   │   ├── migrations/
│   │   └── schema.prisma
│   └── src/
│       ├── config/
│       ├── controllers/
│       ├── middleware/
│       ├── routes/
│       ├── services/
│       └── utils/
├── frontend/
│   └── src/
│       ├── components/
│       ├── lib/
│       └── pages/
├── DEPLOYMENT.md
└── README.md
```

## Scripts

Backend (run from `backend/`):

- `npm run dev` — start the development server.
- `npm run build` — compile TypeScript.
- `npm start` — start the compiled server.
- `npm test` — run tests.
- `npx prisma generate` — generate Prisma Client.
- `npx prisma migrate dev` — apply development migrations.

Frontend (run from `frontend/`):

- `npm run dev` — start Vite.
- `npm run build` — type-check and build the frontend.
- `npm run preview` — preview the production build.

## Privacy and responsible use

The application can persist candidate names, contact details, and extracted resume information to support screening history and candidate detail views. Anyone with access to the shared demo workspace may be able to view its saved records. Use only synthetic or explicitly authorized sample data, restrict access to the demo password, and rotate credentials if they are exposed.

AI-generated rankings can be incomplete or biased. Do not use this project as the sole basis for employment decisions; a qualified human reviewer must assess candidates against job-related criteria.

## License

This repository is provided as a portfolio/educational project. No separate open-source license is currently specified.
