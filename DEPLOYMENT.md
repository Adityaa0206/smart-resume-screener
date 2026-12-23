# Production deployment

This repository is deployed as two services:

- **Frontend:** Vercel, with the project root set to `frontend`.
- **Backend:** Render, using the root-level `render.yaml` blueprint.
- **Database:** PostgreSQL (Neon is a suitable hosted option).

## 1. Create the PostgreSQL database

Create a PostgreSQL database with your provider. Copy both connection strings:

- `DATABASE_URL`: pooled/runtime connection string.
- `DIRECT_URL`: direct connection string for Prisma migrations.

Set both on the Render web service. Do not commit either URL.

## 2. Deploy the backend on Render

1. Push this branch to GitHub and open the repository in Render.
2. Choose **New > Blueprint** and select this repository.
3. Render should detect `render.yaml` and create `smart-resume-screener-api`.
4. Add the environment variables:
   - `DATABASE_URL`: pooled PostgreSQL URL.
   - `DIRECT_URL`: direct PostgreSQL URL.
   - `FRONTEND_URL`: exact Vercel production origin, e.g. `https://your-project.vercel.app`.
   - `APP_ACCESS_PASSWORD`: a long, unique password to share only with intended demo reviewers.
   - `SESSION_SECRET`: a separate random secret of at least 32 characters.
   - `GEMINI_API_KEY`: optional. Leave empty to use deterministic fallback mode.
5. Deploy. The start command runs `prisma migrate deploy` before starting Express.
6. Verify `https://YOUR-RENDER-SERVICE.onrender.com/api/health` returns `{"status":"ok"}`.

Generate a session secret locally with `openssl rand -base64 48` or a password manager. Do not reuse your database password.

## 3. Deploy the frontend on Vercel

1. Import this GitHub repository into Vercel.
2. Set **Root Directory** to `frontend`.
3. Select **Vite** as the framework preset.
4. Use `npm run build` as the build command and `dist` as the output directory.
5. Add `VITE_API_BASE_URL` with the full Render backend origin, e.g. `https://YOUR-RENDER-SERVICE.onrender.com`.
6. Deploy.

The `frontend/vercel.json` file supplies the SPA rewrite required by React Router.

## 4. Connect the two services

After Vercel has assigned the production domain:

1. Set Render's `FRONTEND_URL` to that exact origin (no trailing slash).
2. Redeploy the Render service so the CORS allowlist includes the Vercel domain.
3. Open the Vercel site and sign in using `APP_ACCESS_PASSWORD`.

If you change the Vercel domain, update `FRONTEND_URL` on Render.

## 5. Smoke-test before sharing

- Sign-in succeeds with the configured access password.
- Dashboard loads without a network error.
- A sample PDF resume can be uploaded.
- Screening returns ranked candidates.
- Candidate list and detail pages load.
- Refreshing the page keeps the signed-in session until its seven-day expiry.
- Requests without a valid bearer token receive HTTP 401.

## Privacy and demo limitations

This is a portfolio demonstration, not a production HR system. The current database stores extracted resume text and candidate contact details so that screening history and candidate details can be shown. Use synthetic/sample resumes only; do not upload real applicants' or confidential personal data. Anyone with the shared demo password can access the same workspace and its saved screening data. Rotate the password if it is shared too widely.

The free Render web service may sleep when idle, so the first request after inactivity can take longer. A free service is suitable for a portfolio demo, not an uptime commitment.

The deployment creates a new PostgreSQL database. Existing local SQLite screening records are not migrated automatically.
