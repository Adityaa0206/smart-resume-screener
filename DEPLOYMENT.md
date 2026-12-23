# Production deployment

The live application is deployed as three services:

- **Frontend:** [Smart Resume Screener](https://smart-resume-screener-pearl-kappa.vercel.app/) on Vercel.
- **Backend:** [Render API health check](https://smart-resume-screener-api-59vl.onrender.com/api/health).
- **Database:** PostgreSQL on Neon.

Users create an account or sign in with an email and password. Each account has isolated candidate history and dashboard data.

## 1. Create the PostgreSQL database

Create a PostgreSQL database with your provider. Configure both connection strings on the Render web service:

- `DATABASE_URL`: pooled/runtime connection string.
- `DIRECT_URL`: direct connection string for Prisma migrations.

Do not commit either URL.

## 2. Deploy the backend on Render

1. Connect this repository to Render and select the `deployment/vercel-render-production` branch (or the branch configured for your production deployment).
2. Choose **New > Blueprint** if using the included `render.yaml`.
3. Set the required environment variables:

| Variable | Value |
|---|---|
| `DATABASE_URL` | Pooled PostgreSQL URL |
| `DIRECT_URL` | Direct PostgreSQL URL |
| `FRONTEND_URL` | Exact Vercel production origin, without trailing slash |
| `SESSION_SECRET` | Separate random secret (at least 32 characters) |
| `MAX_SCREENINGS_PER_DAY` | Per-account screening runs per UTC day (default 3) |
| `MAX_RESUMES_PER_DAY` | Per-account resumes per UTC day (default 5) |
| `MAX_GLOBAL_SCREENINGS_PER_DAY` | Shared app-wide screening runs per UTC day (default 6) |
| `MAX_GLOBAL_RESUMES_PER_DAY` | Shared app-wide resumes per UTC day (default 6) |
| `MAX_UPLOAD_FILE_SIZE_MB` | Per-PDF upload limit (default 5) |
| `MAX_RESUMES_PER_REQUEST` | Per-request PDF count (default 5) |
| `GEMINI_API_KEY` | Gemini API key |
| `GEMINI_MODEL` | `gemini-3.5-flash-lite` |

4. Deploy. The start command runs `prisma migrate deploy` before starting Express.
5. Verify the [backend health endpoint](https://smart-resume-screener-api-59vl.onrender.com/api/health).

Generate a session secret locally with `openssl rand -base64 48` or use a password manager. Do not reuse your database password.

## 3. Deploy the frontend on Vercel

1. Import this GitHub repository into Vercel.
2. Set **Root Directory** to `frontend`.
3. Select **Vite** as the framework preset.
4. Use `npm run build` as the build command and `dist` as the output directory.
5. Add `VITE_API_BASE_URL=https://smart-resume-screener-api-59vl.onrender.com` for the relevant deployment environments.
6. Deploy.

The `frontend/vercel.json` file supplies the SPA rewrite required by React Router.

## 4. Connect the two services

1. Set Render's `FRONTEND_URL` to `https://smart-resume-screener-pearl-kappa.vercel.app` (no trailing slash).
2. Redeploy the Render service so the CORS allowlist includes the Vercel domain.
3. Open the [live frontend](https://smart-resume-screener-pearl-kappa.vercel.app/), create an account, and verify that the new account starts with an empty private dashboard.

If the Vercel production domain changes, update `FRONTEND_URL` on Render.

## 5. Smoke-test before sharing

- Sign-up creates an account and login succeeds with its credentials.
- Sign out returns the visitor to the authentication screen.
- A second account cannot view the first account’s candidate records or dashboard.
- Dashboard loads without a network error.
- A sample PDF resume can be uploaded.
- Screening returns ranked candidates and indicates **AI powered** when Gemini is working.
- Candidate list and detail pages load.
- Requests without a valid bearer token receive HTTP 401.

If the UI reports demo/fallback mode, inspect Render logs for Gemini API errors. Confirm that `GEMINI_API_KEY` is set and that `GEMINI_MODEL` names a model available to the API key. The code and example environment currently default to `gemini-3.5-flash-lite`.

## Privacy and demo limitations

This is a portfolio demonstration, not a production HR system. The database stores extracted resume text and candidate contact details so screening history and candidate details can be shown. Use synthetic/sample resumes only; do not upload real applicants' or confidential personal data. Each account has isolated records. The migration leaves legacy screening runs unassigned; they are not exposed to newly created accounts. The application also applies IP-based login and screening rate limits, per-account daily quotas, and shared daily quotas to protect the Gemini API key. These controls are defense-in-depth, not a substitute for monitoring actual Gemini usage and model quotas.

The free Render web service may sleep when idle, so the first request after inactivity can take longer. A free service is suitable for a portfolio demo, not an uptime commitment.

The deployment uses a hosted PostgreSQL database. Existing local development records are not migrated automatically.
