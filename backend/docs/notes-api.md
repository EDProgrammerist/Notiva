# Notes and Quizzes API

All routes below require login. Send the Clerk session token as `Authorization: Bearer <token>`; see [authentication with Clerk](clerk-auth.md) for the complete flow. The only public routes are the health checks and the Clerk webhook.

> **Status:** this is the **proposed** contract. Endpoints, statuses, and limits are decisions to confirm during planning. Items marked **ASSUMPTION** or **OPEN** have not been decided.

## Architecture

The flow follows the layered structure from the setup guide: **routes → controllers → services → repositories**, with **jobs** for slow AI work.

1. `src/routes/note-routes.ts`, `quiz-routes.ts`, and `usage-routes.ts` declare endpoints, authentication, upload, rate-limit, and schema middleware.
2. `src/controllers/` reads request inputs, calls the service, and sends `res.status(result.code).json(result)`.
3. `src/services/` contains one function per file:
   - notes: `upload-notes-service.ts`, `get-note-service.ts`, `update-transcript-service.ts`, `delete-note-service.ts`
   - quizzes: `generate-quiz-service.ts`, `get-quiz-service.ts`, `get-quizzes-service.ts`, `submit-attempt-service.ts`, `delete-quiz-service.ts`
   - usage: `get-usage-service.ts`

   Each service creates repositories, checks the daily limit and ownership, and returns the result inside a try/catch.
4. `src/jobs/` contains the transcription job and the quiz-generation job. Jobs call Gemini, validate the output, update the record, and write the usage ledger.
5. `src/repositories/` contains the database queries (`note-repository.ts`, `quiz-repository.ts`, `attempt-repository.ts`, `usage-repository.ts`). Ownership filters are included in the update and delete queries as well as the read queries.

There are no roles in the first version. Every signed-in user can upload notes, generate quizzes, take quizzes, and delete their own data. Services enforce ownership through the `userId` filter and never return another user's records.

| Method | Endpoint | Purpose |
| --- | --- | --- |
| POST | `/api/notes/v1/upload-notes` | Upload note images; starts transcription |
| GET | `/api/notes/v1/get-note/:id` | Read one note, its status, and its transcript |
| POST | `/api/notes/v1/update-transcript/:id` | Save the user's corrected transcript |
| POST | `/api/notes/v1/delete-note/:id` | Delete a note and its quizzes |
| POST | `/api/quizzes/v1/generate-quiz` | Start quiz generation from a note |
| GET | `/api/quizzes/v1/get-quiz/:id` | Read one quiz, its status, and its questions |
| GET | `/api/quizzes/v1/get-quizzes` | List the user's quizzes |
| POST | `/api/quizzes/v1/submit-attempt/:id` | Submit answers and receive the score and review |
| POST | `/api/quizzes/v1/delete-quiz/:id` | Delete a quiz |
| GET | `/api/usage/v1/get-usage` | Read the remaining daily generations |

The update and delete endpoints use POST, following the existing API convention. IDs are UUID strings.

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
- Limits come from configuration: `MAX_IMAGES_PER_NOTE` files and `MAX_IMAGE_SIZE_MB` per file.
- Files are held in memory only while the transcription job runs. Images are never written to the database, and the buffers are discarded when the job ends.
- Page order is the order of the files in the request.
- The upload counts toward the user's daily limit and the burst rate limit.

**OPEN:** HEIC photos. Decide whether the server converts them to JPEG, or the API rejects them with 415 and a clear message.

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

- `count` is an integer from 10 up to `MAX_QUESTIONS_PER_QUIZ`.
- `types` contains one or more of `multiple_choice`, `true_false`, and `short_answer`.
- The note must belong to the user and be `ready` with a non-empty transcript.
- The daily limit is checked first. The limit counts generation requests, not questions, and the check and the ledger insert happen in one transaction so two simultaneous requests cannot both pass the last remaining slot.

The server generates the UUID `id`, assigns the user's Clerk ID as `userId`, and returns the quiz in status `processing`. Clients cannot assign or change ownership.

For large notes, the job splits the transcript into chunks, generates questions per chunk, then removes near-duplicates and keeps only questions whose `sourceQuote` appears in the transcript. If fewer questions than requested survive, the quiz is `ready` with fewer questions and the response includes the actual `questionCount`.

### Question shape

```json
{
  "id": "0b9f8f0e-6a49-4c0e-9a5e-8a3a3b1d2f11",
  "position": 1,
  "type": "multiple_choice",
  "prompt": "Where does the light reaction take place?",
  "options": ["Thylakoid membrane", "Stroma", "Nucleus", "Cytoplasm"]
}
```

`get-quiz` returns questions **without** `answer`, `explanation`, or `sourceQuote`. The review data is returned only by `submit-attempt`. This keeps the correct answers out of the browser's Network panel while the user is taking the quiz. `options` is `null` for `short_answer`, and `["True", "False"]` for `true_false`.

## Submit an attempt

```json
{
  "answers": [
    { "questionId": "0b9f8f0e-6a49-4c0e-9a5e-8a3a3b1d2f11", "answer": "Thylakoid membrane" },
    { "questionId": "7c1d2a4b-3e5f-4a6b-8c9d-0e1f2a3b4c5d", "answer": "My own wording", "selfMarkedCorrect": true }
  ]
}
```

The server grades multiple-choice and true/false answers by exact comparison with the stored answer. The response contains the `score`, the `total`, and a `review` array with each question's correct answer, the explanation, the source quote, and whether the user was correct.

**OPEN:** How short-answer questions are graded. The proposed first version has the user mark themselves correct or incorrect after seeing the model answer (`selfMarkedCorrect`), which costs no AI quota. The alternative is grading with Gemini, which costs one more request per attempt and can be wrong. A third option is to leave `short_answer` out of the first version.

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

**ASSUMPTION:** the day boundary is the UTC calendar day, and `limit` comes from `DAILY_GENERATION_LIMIT`. Because every plan is currently the same, the limit is one number. When pricing is added later, the same check will read the limit from the user's plan instead.

## Demonstrate ownership

Create two test accounts through the frontend, or in the Clerk Dashboard. Clerk session tokens are short-lived, so copy a fresh token from the signed-in frontend each time you test in Postman; see `clerk-auth.md`. Then:

1. As user A, upload an image, wait for `ready`, and generate a quiz. Both succeed, and both appear in user A's lists.
2. As user B, request user A's note or quiz by ID. The API returns 404.
3. Send a request with no `Authorization` header. The API returns 401.
4. As user A, keep generating until the daily limit is reached. The next request returns 429, and `get-usage` shows `remaining: 0`.

## Migration

The database tables are defined in `src/db/schema.ts`. Create the first migration, review its SQL, then apply it:

```bash
npm run db:plan
npm run db:migrate
```

Database-free checks to write alongside the first version, run with `npx tsx --test src/tests/<name>.test.ts`:

- Zod request schemas (count limits, types, transcript length)
- Daily-limit calculation, including the day boundary
- Status transitions (a `ready` note can be edited; a `processing` note cannot)
- The `sourceQuote` check and duplicate removal
