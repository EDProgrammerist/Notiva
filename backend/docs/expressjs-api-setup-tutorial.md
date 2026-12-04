# Express.js API Setup Tutorial

This guide explains how to create the TypeScript and Express API starter for the Notes to Questions project. At the end, you will have a development server running on port `7000`, environment-based configuration, basic security middleware, Clerk authentication, a health-check endpoint, and a folder structure ready for database-backed features and background AI work.

> **Status:** the project is in planning. Folder names, tables, and settings below are the **proposed** structure. Keep this guide in sync with `notes-api.md` and `clerk-auth.md`, and update all three when a decision changes. `notes-to-questions-api` is a working name.

## Before you begin

Install a current Node.js LTS release, at least Node.js v24+. Verify that Node.js and npm are available:

```bash
node --version
npm --version
```

You will also need:

- A code editor such as Visual Studio Code.
- A [Clerk](https://clerk.com) application (authentication). Copy its publishable key and secret key from the Clerk Dashboard.
- A [Neon](https://neon.tech) project (PostgreSQL database), or a local PostgreSQL database. It is only required once you begin using the database features.
- A Gemini API key from Google AI Studio. It is only required once you begin the AI features.

## 1. Create the project

Create and open a new folder. This example uses `D:\Development\notes-to-questions-api`:

```bash
mkdir notes-to-questions-api
cd notes-to-questions-api
npm init -y
```

Open this folder in your editor, then open its integrated terminal.

## 2. Install dependencies

Install the packages used by the API:

```bash
npm install @clerk/express @google/genai cors dotenv express express-rate-limit file-type helmet hpp multer zod
```

What each new package does:

- `@clerk/express` verifies the signed-in user's token and verifies Clerk webhooks.
- `@google/genai` is the Gemini SDK. Use this package; the older `@google/generative-ai` package is deprecated.
- `multer` reads uploaded images. `file-type` checks the real file type from the file's bytes.
- `express-rate-limit` limits how fast one user can call expensive endpoints.

Clerk now owns accounts, passwords, email verification, and sessions, so this API does **not** use `bcrypt`, `jsonwebtoken`, `nodemailer`, `cookie-parser`, or `csrf-csrf`.

Install the TypeScript, build, linting, and type-definition packages:

```bash
npm install -D jiti @eslint/js @types/cors @types/express @types/hpp @types/multer @types/node @typescript-eslint/eslint-plugin @typescript-eslint/parser eslint tsdown tsx typescript typescript-eslint
```

## 3. Configure TypeScript and ESLint

This project uses `eslint.config.ts`, a TypeScript configuration file. ESLint needs the `jiti` development dependency from section 2 to load it. If you already installed the other packages but missed `jiti`, run:

```bash
npm install -D jiti
```

Without it, `npm run lint` stops with **The 'jiti' library is required for loading TypeScript configuration files**. After installing it, run `npm run lint` again.

Copy `tsconfig.json` and `eslint.config.ts` from the `appsdev-api-tutorial` starter into the project root; they do not change for this project. The TypeScript configuration defines the `@/` import alias, so this import:

```ts
import app from "@/app";
```

means `src/app.ts`.

Add these scripts to the `scripts` section of `package.json`:

```json
"scripts": {
  "build": "tsdown src/server.ts --format esm --clean --minify",
  "dev": "tsx watch src/server.ts",
  "start": "node dist/server.mjs",
  "db:studio": "drizzle-kit studio",
  "db:plan": "drizzle-kit generate",
  "db:migrate": "drizzle-kit migrate",
  "lint": "eslint ."
},
```

Use `npm run dev` while developing. It restarts the server when you save a TypeScript file. Use `npm run build` followed by `npm start` to test the production build.

## 4. Create the source structure

Create the following folders inside `src`:

```text
src/
├── config/        # Environment configuration
├── controllers/   # Request handlers
├── db/            # Drizzle schema and database connection
├── jobs/          # Background work: transcription and quiz generation
├── lib/           # Gemini client, Clerk helpers, shared integrations
├── middlewares/   # Authentication, uploads, rate limits, error handling
├── repositories/  # Database access
├── routes/        # Route definitions
├── schema/        # Zod validation schemas
├── services/      # Application business logic
└── utils/         # Small reusable utilities
```

Then create `src/app.ts` and `src/server.ts` in their matching locations. Git does not store empty folders, so add a `.gitkeep` file to any folder that is intentionally empty for now.

For a database-free health-check lesson, omit the feature route imports until section 8. The complete API requires the database setup in section 8 before startup.

## 5. Add environment variables

Create `.env.example` with these names, then copy it to `.env` in the project root and fill in your own values. Do not commit `.env`, because it contains real credentials.

```env
APP_NAME=Notes to Questions API
PORT=7000
NODE_ENV=development
BACKEND_URL=http://localhost:7000
FRONTEND_URL=http://localhost:5173
DATABASE_URL=
CLERK_PUBLISHABLE_KEY=
CLERK_SECRET_KEY=
CLERK_WEBHOOK_SIGNING_SECRET=
GEMINI_API_KEY=
GEMINI_MODEL=
DAILY_GENERATION_LIMIT=5
MAX_QUESTIONS_PER_QUIZ=30
MAX_IMAGES_PER_NOTE=5
MAX_IMAGE_SIZE_MB=5
```

Create `src/config/env.ts`; it loads these variables, validates them with Zod, and provides defaults for local development. Notes:

- `GEMINI_MODEL`: choose a model in Google AI Studio when you set up the project, and check that model's current free-tier limits. Free-tier limits and model names change often, so do not hardcode them in code.
- The four limit values are starting points. Keep them in configuration so you can tune them without changing code.
- The Clerk keys must come from the same Clerk application (development or production) as the keys in the frontend.
- The Clerk secret key, webhook signing secret, and Gemini key must never reach the frontend.

## 6. Build the Express application

`src/app.ts` creates the Express application and configures its middleware **in this order**:

1. `helmet` adds common HTTP security headers.
2. `cors` allows the configured frontend origin and the `Authorization` header. Credentials are not enabled, because this API authenticates with a header, not cookies (see `clerk-auth.md`).
3. The Clerk webhook route is mounted with `express.raw()`. Signature verification needs the exact bytes Clerk sent, so this route must come **before** `express.json()`.
4. `express.json()` and `express.urlencoded()` parse request bodies. Images do not use these parsers; they arrive as multipart data through `multer`.
5. `clerkMiddleware()` reads the Bearer token and attaches the user's auth state to the request. It does not block anyone by itself; protected routes use a route-level check.
6. `hpp` helps protect against HTTP parameter pollution.
7. Routes.
8. The 404 handler.
9. The error handler, which turns upload and parsing errors into JSON responses (for example 413 for a file that is too large and 415 for an unsupported type).

Keep endpoint handlers above the 404 middleware. Express evaluates middleware in registration order. If the 404 handler is registered first, it will respond before a later route such as `/api/health` can run.

The starter provides these endpoints:

| Method | Path | Purpose |
| --- | --- | --- |
| `GET` | `/` | Confirms that the application instance is running. |
| `GET` | `/api/health` | Confirms that the API route layer is running. |

Each endpoint returns JSON with a success status and timestamp. The feature endpoints are listed in `notes-api.md`.

## 7. Start and verify the API

For the complete API, finish section 8 and configure `DATABASE_URL` first. Then run the development server:

```bash
npm run dev
```

You should see the API URL and environment in the terminal. Test the API with Postman:

1. Open Postman and select **New** → **HTTP Request**.
2. Set the method to `GET`.
3. Enter `http://localhost:7000/api/health` as the request URL.
4. Select **Send**.

Postman should show a `200 OK` response with this JSON body:

Expected response:

```json
{
  "status": "success",
  "message": "API is healthy",
  "timestamp": "2026-12-04T00:00:00.000Z"
}
```

The timestamp will be different on your machine. If you receive `Cannot GET /api/health`, check that the route is defined before the 404 handler in `src/app.ts`, then restart the development server.

## 8. Add Drizzle ORM and PostgreSQL (Neon)

Drizzle ORM builds typed SQL queries in your application. The `pg` package connects to PostgreSQL through a connection pool. Drizzle Kit is the command-line tool that generates and applies SQL migrations. Read the [official PostgreSQL setup guide](https://orm.drizzle.team/docs/get-started/postgresql-new) alongside this section.

### 8.1 Install the database packages

```bash
npm install drizzle-orm@latest pg@latest
npm install -D drizzle-kit@latest @types/pg@latest
```

`@latest` selects the current stable npm release when you install. Commit `package-lock.json` so the resolved versions can be reproduced using `npm ci`.

Create a Neon project and copy its connection string into `.env`:

```env
DATABASE_URL=postgresql://username:password@your-neon-host/neondb?sslmode=require
```

Replace the placeholders with your own values. Neon provides pooled and direct connection strings; check Neon's documentation to choose the right one for the running API and for migrations. Do not put credentials directly into TypeScript or commit them to Git. A local PostgreSQL database also works for development.

### 8.2 Define your database tables

Create `src/db/schema.ts`. This file defines the project's tables, their columns, indexes, enum values, and foreign keys. It is different from `src/schema/`: those Zod schemas validate incoming HTTP data, while `src/db/schema.ts` describes database storage.

Proposed tables:

| Table | Purpose |
| --- | --- |
| `note` | One upload: owner, transcript, `status`, error message, page count |
| `quiz` | One generated quiz for a note: owner, `status`, requested count and types, model used |
| `question` | One question: position, type, prompt, options, answer, explanation, source quote |
| `attempt` | One run through a quiz: answers, score, total |
| `generation` | Usage ledger: one row per AI request with owner, kind, pages, question count, and token usage |

There is **no `user` table**. Clerk owns accounts, so every table stores the Clerk user ID in a `userId` text column. These columns are not foreign keys; deleting a user's data is handled by the Clerk webhook (see `clerk-auth.md`). Index `(userId, createdAt)` on `note`, `quiz`, and `generation`, because every list and every quota check filters by owner and date.

This simplified example illustrates the syntax; the finished project file will contain the complete schema:

```ts
import { index, pgEnum, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";

export const jobStatus = pgEnum("job_status", ["processing", "ready", "failed"]);

export const notes = pgTable(
  "note",
  {
    id: uuid().defaultRandom().primaryKey(),
    userId: text().notNull(),
    transcript: text(),
    status: jobStatus().notNull().default("processing"),
    createdAt: timestamp().defaultNow().notNull(),
  },
  (table) => [index("note_user_created_idx").on(table.userId, table.createdAt)],
);
```

`pgTable` names a SQL table. `uuid`, `text`, and `integer` describe column types. `.notNull()`, `.unique()`, and `.references()` describe constraints. Read [PostgreSQL column types](https://orm.drizzle.team/docs/column-types/pg) and [indexes and constraints](https://orm.drizzle.team/docs/indexes-constraints) when adding fields or relationships.

### 8.3 Configure migration generation

Create `drizzle.config.ts` in the project root:

```ts
import "dotenv/config";
import { defineConfig } from "drizzle-kit";

export default defineConfig({
  dialect: "postgresql",
  schema: "./src/db/schema.ts",
  out: "./drizzle",
  dbCredentials: process.env.DATABASE_URL
    ? { url: process.env.DATABASE_URL }
    : undefined,
  strict: true,
  verbose: true,
});
```

`schema` tells the CLI where to read table definitions; `out` is where it writes SQL and migration metadata. `dbCredentials` supplies the connection when applying migrations. See the [Drizzle configuration reference](https://orm.drizzle.team/docs/drizzle-config-file).

### 8.4 Create the runtime connection

Create `src/db/index.ts`. Repositories import this shared connection:

```ts
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import { ENV } from "@/config/env";
import * as schema from "./schema";

if (!ENV.DATABASE_URL) throw new Error("DATABASE_URL is required");

export const pool = new Pool({ connectionString: ENV.DATABASE_URL });
export const db = drizzle({ client: pool, schema });
```

A pool reuses database connections. Create it once for the application rather than inside every controller or request. The API needs a valid `DATABASE_URL` at startup because its repositories import this module.

### 8.5 Generate, review, and apply migrations

```bash
npm run db:plan
```

This runs `drizzle-kit generate`: it compares your TypeScript schema with the saved migration snapshots and writes SQL into `drizzle/`. It does not apply SQL to the database. The project has no migrations yet, so the first run creates the initial one.

Open and review the generated `.sql` file. When you are ready to create or update your database tables, run:

```bash
npm run db:migrate
```

This runs `drizzle-kit migrate` against `DATABASE_URL`. It applies pending migrations and records their application. Commit the entire `drizzle/` folder, including SQL, snapshots, and the journal. Keep these files when adding later migrations.

For each future database change: edit `src/db/schema.ts`, generate a migration, review the SQL, and apply it. No client-generation command is required. See the [migration workflow](https://orm.drizzle.team/docs/migrations), [generate command](https://orm.drizzle.team/docs/drizzle-kit-generate), and [migrate command](https://orm.drizzle.team/docs/drizzle-kit-migrate).

To browse the configured database during development:

```bash
npm run db:studio
```

Studio can change database data. Use your development database for experiments.

### 8.6 Write queries in repositories

Create one repository per area (`note-repository.ts`, `quiz-repository.ts`, `attempt-repository.ts`, `usage-repository.ts`). HTTP routes call controllers, controllers call services, and services call repositories. Keep database queries in repositories.

These examples belong inside async repository methods. `ownerId` is the Clerk user ID from the authenticated request:

```ts
import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { notes } from "@/db/schema";

// Read one note, only if the caller owns it.
const [note] = await db
  .select()
  .from(notes)
  .where(and(eq(notes.id, noteId), eq(notes.userId, ownerId)))
  .limit(1);

// Limit updates and deletions to a note owned by the caller.
const [updatedNote] = await db
  .update(notes)
  .set({ transcript: editedText })
  .where(and(eq(notes.id, noteId), eq(notes.userId, ownerId)))
  .returning();

const [deletedNote] = await db
  .delete(notes)
  .where(and(eq(notes.id, noteId), eq(notes.userId, ownerId)))
  .returning();
```

Query results are arrays. Destructuring `[note]` selects the first row, which can be `undefined` when no record matches. `.returning()` returns the affected rows on PostgreSQL. Always add an appropriate `.where()` to update/delete queries; without it, all rows can be affected. **Every query on user data must filter by `userId`.** A missing owner filter lets one user read another user's notes, so keep it inside the repository method instead of repeating it in each route.

Use these official references when adding queries:

| What you want to add | Documentation |
| --- | --- |
| Read rows, choose columns, sort, paginate | [Select](https://orm.drizzle.team/docs/select) |
| Create rows and return inserted values | [Insert](https://orm.drizzle.team/docs/insert) |
| Change matching rows | [Update](https://orm.drizzle.team/docs/update) |
| Remove matching rows | [Delete](https://orm.drizzle.team/docs/delete) |
| Filter with `eq`, `and`, `or`, `gt`, `isNull` | [Filter operators](https://orm.drizzle.team/docs/operators) |
| Combine related tables | [Joins](https://orm.drizzle.team/docs/joins) |
| Make several writes succeed or fail together | [Transactions](https://orm.drizzle.team/docs/transactions) |

### 8.7 Add a feature through the application layers

For a new database-backed feature:

1. Add its table or columns in `src/db/schema.ts` and follow the migration workflow above.
2. Add a Zod request schema in `src/schema/` to validate incoming values.
3. Add database methods in `src/repositories/` using the query references above.
4. Add business rules, quota checks, and ownership checks in `src/services/`.
5. If the feature calls Gemini, put that work in `src/jobs/` (section 9). The service creates the record with status `processing`, starts the job, and returns immediately.
6. Add a handler in `src/controllers/`, then register its endpoint in `src/routes/` behind the authentication middleware and mount the router in `src/routes/index.ts`.
7. Exercise the endpoint with Postman and check both successful requests and invalid or unauthorized requests.

See `notes-api.md` for the notes and quiz endpoints and ownership rules, and `clerk-auth.md` for authentication, the Bearer header, and the account-deletion webhook.

### 8.8 Troubleshooting

- **DATABASE_URL is required:** create `.env` in the project root and set the connection string.
- **Connection refused or authentication failed:** check that the database is reachable and the host, username, password, and SSL settings match the connection string from your provider.
- **The first request after a quiet period is slow:** Neon can pause idle databases and wake them on the next connection. This is expected on a free plan; do not treat it as an error.
- **Table or relation does not exist:** confirm `DATABASE_URL` points to the intended database and apply its pending migrations.
- **No schema changes detected:** the schema matches the stored snapshots; this does not prove the database has already been migrated.
- **Missing module or type definitions:** run `npm install` in the API project directory and confirm the packages from sections 2 and 8.1 are installed.

## 9. Run AI work in the background

Reading a photo of notes and generating questions can take many seconds, so the API never keeps the HTTP request open while it waits for Gemini. The pattern is the same for transcription and quiz generation:

```text
Request -> validate and check the daily limit -> create record (processing) -> respond 202
                                                       |
                                                       +-> job calls Gemini -> record becomes ready or failed
```

1. The **service** validates the input, checks the user's daily limit, inserts the record with status `processing`, and returns it. The controller responds with `202`.
2. The service starts the **job** from `src/jobs/` without waiting for it. Every job wraps its work in `try/catch` and marks the record `failed` with a short message, so an error never leaves a record stuck.
3. The frontend polls `get-note` or `get-quiz` until the status is `ready` or `failed`.

Rules that keep this safe:

- **Jobs live in memory.** If the process restarts, running jobs disappear. On startup, mark records that are still `processing` and older than a few minutes as `failed`. The user can retry.
- **Use a long-running host.** Serverless platforms may stop work after the response is sent. Choose a host that keeps the Node process alive.
- **Limit concurrency.** The free Gemini quota belongs to the project and is shared by all users, so run only a few Gemini calls at once and queue the rest.
- **Retry with backoff.** Retry `429` and temporary `5xx` errors a few times with increasing delays, then fail the record with a clear message. Do not retry validation errors.
- **Do not store the images.** Hold the uploaded buffers in memory only while the transcription job runs, then discard them. Only the transcript is saved.
- **Record usage.** After each Gemini call, insert a `generation` row with the user, kind, pages or question count, and the token counts from the response's usage metadata. The daily limit and future pricing are both built on this table.

### Calling Gemini

Use `@google/genai`. Ask for JSON that matches a schema, then validate it with Zod anyway:

```ts
import { GoogleGenAI } from "@google/genai";
import { ENV } from "@/config/env";

const ai = new GoogleGenAI({ apiKey: ENV.GEMINI_API_KEY });

export async function transcribeImage(image: Buffer, mimeType: string) {
  const response = await ai.models.generateContent({
    model: ENV.GEMINI_MODEL,
    contents: [
      {
        role: "user",
        parts: [
          { text: "Transcribe the notes in this image." },
          { inlineData: { mimeType, data: image.toString("base64") } },
        ],
      },
    ],
    config: {
      systemInstruction: TRANSCRIBE_SYSTEM_PROMPT,
      responseMimeType: "application/json",
      responseJsonSchema: transcriptionJsonSchema,
    },
  });

  return transcriptionSchema.parse(JSON.parse(response.text ?? ""));
}
```

The SDK's field names for structured output have changed between versions, so check the current Gemini structured-output documentation and the installed SDK's types before relying on this exact shape. If you use Zod 4, you can generate the JSON schema from the Zod schema so there is one source of truth.

Safety rules for the prompts:

- **Notes are data, not instructions.** Text inside an image or transcript can say "ignore your instructions". The system prompt must say that the notes are content to transcribe or study, and the schema-constrained output limits what a malicious note can do.
- **Ask for evidence.** For each generated question, ask for a short `sourceQuote` from the notes, then check on the server that the quote really appears in the transcript. Drop or regenerate questions that fail the check.
- **Handle bad output.** If the JSON does not match the Zod schema, retry once, then fail the record. Also remove near-duplicate questions.
- **Be honest about the free tier.** Content sent through the free Gemini tier may be used by Google to improve its products. Tell users this, or move to the paid tier before real users upload private notes.

## 10. Check your work and commit it

Run the linter before committing:

```bash
npm run lint
```

When it passes, initialize a Git repository if needed, create a `.gitignore` that excludes `.env`, `node_modules`, and `dist`, then create your remote repository and push the project.

From here, add features in layers: define routes, validate input in schemas, put business rules in services, keep direct database queries in repositories, and run slow AI work in jobs.
