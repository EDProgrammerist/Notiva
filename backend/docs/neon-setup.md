# Run the Express backend with Neon

The React frontend and Express API build separately. Express serves the built landing page and the API on the same origin. The API uses Drizzle with a reusable `pg` pool for Postgres and the AWS S3 client with path-style addressing for the private Neon `uploads` bucket.

## Provision the linked branch

Run Neon commands from `backend/`. Use `neon init` to link the intended project and branch, `neon config plan` to preview changes, and `neon deploy` to apply `backend/neon.ts`. Neon writes the service credentials to `backend/.env.local`, or to `backend/.env` if it already exists. See `backend/.env.example` for the backend variables. [Neon CLI](https://neon.com/docs/cli) · [Neon Object Storage](https://neon.com/docs/storage/get-started)

- Express uses the pooled `DATABASE_URL` for a restricted login with the `notiva_study` role. Drizzle migrations use the schema owner's direct `DATABASE_URL_UNPOOLED`. [Clerk and RLS setup](clerk-auth.md#neon-row-level-security)
- Object Storage uses `AWS_ENDPOINT_URL_S3`, `AWS_REGION`, `AWS_ACCESS_KEY_ID`, and `AWS_SECRET_ACCESS_KEY`. The optional `NEON_STORAGE_BUCKET` overrides the bucket name.
- Set `CLERK_PUBLISHABLE_KEY` and `CLERK_SECRET_KEY` in the server's environment to enable the study endpoints. Use the same Clerk instance as the frontend and set `FRONTEND_URL` to the user's browser origin. Configure the `user.deleted` webhook with `CLERK_WEBHOOK_SIGNING_SECRET`. [Clerk auth guide](clerk-auth.md)
- Set `GEMINI_API_KEY` in `backend/.env.local` for transcription and quiz generation. `GEMINI_MODEL` defaults to `gemini-3.8-flash`, which uses medium thinking for both tasks. Set `DAILY_USER_AI_LIMIT` and `DAILY_PROJECT_AI_LIMIT` using the project's quota in AI Studio. The defaults are 4 and 20 requests per Pacific day.
- For local testing, set both daily limits to `unlimited` in `backend/.env.local` and restart Express. Usage is still recorded and Gemini enforces its own quota.

## Build and start

Apply the checked-in Drizzle migration once the Neon connection variables are available. Build the apps from the repository root.

```bash
npm ci --prefix backend
npm ci --prefix frontend
npm --prefix backend run db:migrate
npm --prefix frontend run build
npm --prefix backend run build
npm --prefix backend start
```

Express listens on port `7000` unless `PORT` is set. `GET /api/health` checks that Express is running. Startup requires an RLS-restricted database connection. `GET /api/health/ready` checks that RLS applies to the runtime login and that the bucket is accessible. `GET /api/notes/v1/get-notes` lists the authenticated owner's note metadata.

## Verify both services

With Express running, use a second terminal from the repository root.

```bash
npm --prefix backend run smoke:neon
```

The smoke check expects HTTP 200 for readiness and HTTP 401 on the notes route without a bearer token. It inserts, reads, and removes a disposable note, checks owner scoping, then uploads and downloads a small test object and verifies deletion. For a live study-flow check, sign in with Google or Facebook, upload a non-sensitive note, edit the transcript, generate a quiz, submit it, and reopen the saved result. [Notes and Quizzes API](notes-api.md)
