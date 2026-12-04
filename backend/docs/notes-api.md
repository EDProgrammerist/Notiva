# Notes and Quizzes API

All routes below require login. Send the Clerk session token as `Authorization: Bearer <token>`; see [authentication with Clerk](clerk-auth.md) for the complete flow. The only public routes are the health checks and the Clerk webhook.

The first release follows the study flow in [PLAN.md](../../PLAN.md).

## Architecture

The flow follows the layered structure from the setup guide: **routes → controllers → services → repositories**, with **jobs** for slow AI work.

1. `src/app.ts` applies Clerk authentication to the study endpoints. The note and quiz routers register their endpoints and upload middleware.
2. Controllers validate inputs, call services, and return the JSON response envelope.
3. The note and quiz services coordinate state changes. Both use the bounded queue in `src/jobs/`, which runs one request at a time and records the outcome of each AI call.
4. Repositories scope reads and writes to the caller. The usage repository reserves quota before calls, and quiz publication writes the status and questions in one transaction.

There are no roles in the first version. Every signed-in user can upload notes, generate quizzes, take quizzes, and delete their own data. Services enforce ownership through the `userId` filter and never return another user's records.

| Method | Endpoint | Purpose |
| --- | --- | --- |
| GET | `/api/notes/v1/get-notes` | List the user's notes |
| POST | `/api/notes/v1/upload-notes` | Upload note images; starts transcription |
| GET | `/api/notes/v1/get-note/:id` | Read one note, its status, and its transcript |
| POST | `/api/notes/v1/update-transcript/:id` | Save the user's corrected transcript |
| POST | `/api/notes/v1/delete-note/:id` | Delete a note and its quizzes |
| POST | `/api/quizzes/v1/generate-quiz` | Start quiz generation from a note |
| GET | `/api/quizzes/v1/get-quiz/:id` | Read one quiz, its status, and its questions |
| GET | `/api/quizzes/v1/get-quizzes` | List the user's quizzes |
| POST | `/api/quizzes/v1/submit-attempt/:id` | Submit answers and receive the score and review |
| GET | `/api/quizzes/v1/get-attempts/:id` | Read the user's saved score and review by attempt ID |
| POST | `/api/quizzes/v1/delete-quiz/:id` | Delete a quiz |
| GET | `/api/usage/v1/get-usage` | Read the remaining daily generations |

The update and delete endpoints use POST, following the existing API convention. IDs are UUID strings. Upload and generation require an `Idempotency-Key` UUID header. Reuse it when retrying the same request.

## Responses

Responses follow the API envelope: `{ "code": 200, "status": "success", "data": { ... } }`. Starting a job returns `202` with the new record (`data.note` or `data.quiz`) in status `processing`. Errors use `{ "code": 404, "status": "error", "message": "..." }`.

| Status | Meaning |
| --- | --- |
| 400 | Invalid input, or no files uploaded |
| 401 | Missing or invalid authentication |
| 404 | Missing or inaccessible record (also returned for another user's record, so IDs cannot be probed) |
| 409 | The record is not in the right status for this action (for example, generating from a note that is still `processing`) |
| 413 | A file is too large, or there are too many files |
| 415 | Unsupported file type |
| 429 | Daily generation limit or burst rate limit reached |

## Upload notes

`POST /api/notes/v1/upload-notes` accepts `multipart/form-data` with one or more files in the field `images`.

Rules:

- Allowed types: JPEG, PNG, and WebP. The server checks the real type from the file's bytes with `file-type`, not only the `Content-Type` header the client sent.
- Limits are five files, 5 MiB per file, and 14 MiB combined.
- Files are held in memory only while the transcription job runs. Images are never written to the database, and the buffers are discarded when the job ends.
- Page order is the order of the files in the request.
- The upload counts toward the user's daily limit and the burst rate limit.

HEIC and HEIF are pending live testing. Uploads currently accept JPEG, PNG, and WebP.

When transcription finishes, the note's status becomes `ready` and its `transcript` is filled. When the image is unreadable or the text is too short to quiz on, the status becomes `failed` with an error message.

## Review the transcript

`POST /api/notes/v1/update-transcript/:id` replaces the transcript with the user's corrected text.

```json
{ "transcript": "Photosynthesis converts light energy into chemical energy..." }
```

The note must be `ready`; otherwise the API returns 409. The text has a minimum and a maximum length checked by the Zod schema.

## Generate a quiz

```json
{
  "noteId": "550e8400-e29b-41d4-a716-446655440000",
  "count": 10,
  "types": ["multiple_choice", "true_false"]
}
```

- `count` is an integer from 10 to 30.
- `types` contains `multiple_choice`, `true_false`, or both.
- The note must belong to the user and be `ready` with a non-empty transcript.
- The daily limit is checked first. The limit counts generation requests, not questions, and the check and the ledger insert happen in one transaction so two simultaneous requests cannot both pass the last remaining slot.

The server generates the UUID `id`, assigns the user's Clerk ID as `userId`, and returns the quiz in status `processing`. Clients cannot assign or change ownership.

The job sends the reviewed transcript in one request, removes duplicate prompts, and keeps questions whose `sourceQuote` appears in the transcript. If the quiz has at least 10 supported questions but fewer than requested, it is `ready` and includes the actual `questionCount`. Below 10, it is `failed` and the student can add to the transcript.

### Question shape

```json
{
  "id": "0b9f8f0e-6a49-4c0e-9a5e-8a3a3b1d2f11",
  "position": 1,
  "type": "multiple_choice",
  "prompt": "Where does the light reaction take place?",
  "options": [
    { "id": "3afd8c9f-0e33-4b20-96fc-993895547c2a", "label": "Thylakoid membrane" },
    { "id": "68e31d7e-1790-43af-9206-e5ed8898338f", "label": "Stroma" }
  ]
}
```

`get-quiz` returns prompts and option IDs and labels. The answer key, explanations, and source excerpts are available after submission via `submit-attempt` and `get-attempts`. Multiple-choice questions have four options and true/false questions have two.

## Submit an attempt

```json
{
  "submissionId": "62c3000e-51c5-4dab-9aa3-a38d62845393",
  "answers": [
    { "questionId": "0b9f8f0e-6a49-4c0e-9a5e-8a3a3b1d2f11", "answerId": "3afd8c9f-0e33-4b20-96fc-993895547c2a" }
  ]
}
```

Send one answer ID for every question. The server grades by comparing submitted IDs to its stored key. The response includes `attempt` with its ID, score, and total, and `review` with selections, explanations, and source quotes. Retry a submission with the same UUID to retrieve the same attempt. A retake uses a new UUID.

## Usage

`GET /api/usage/v1/get-usage` returns the user's daily allowance:

```json
{
  "code": 200,
  "status": "success",
  "data": {
    "usage": { "used": 2, "limit": 5, "remaining": 3, "resetsAt": "2026-12-05T00:00:00.000Z" }
  }
}
```

The allowance resets at midnight Pacific time. A request or retry consumes one slot. `remaining` reflects the lower of the per-user and project-wide remaining allowances.

## Demonstrate ownership

Create two test accounts through the frontend, or in the Clerk Dashboard. Clerk session tokens are short-lived, so copy a fresh token from the signed-in frontend each time you test in Postman; see `clerk-auth.md`. Then:

1. As user A, upload an image, wait for `ready`, and generate a quiz. Both succeed, and both appear in user A's lists.
2. As user B, request user A's note or quiz by ID. The API returns 404.
3. Send a request with no `Authorization` header. The API returns 401.
4. As user A, keep generating until the daily limit is reached. The next request returns 429, and `get-usage` shows `remaining: 0`.

## Migration

The database tables are defined in `src/db/schema.ts`. Apply the checked-in migrations to the intended development database before starting Express:

```bash
npm run db:migrate
```
