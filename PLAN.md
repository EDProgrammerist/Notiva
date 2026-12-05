# Notes to Questions — v1 Spec (interview output)

## Context

Notes to Questions is a personal web project that turns photos of study notes into practice quizzes. The first release is a small test with friends. Share a hosted link so they can try the study flow with their own notes and give feedback.

## Product & scope

- **Users.** Adult college students who study from handwritten or printed notes.
- **Main job.** Turn a set of notes into a quiz that helps the student recall what they studied and understand missed answers.
- **V1 scope.** A public landing page, direct sign-up and sign-in with Google or Facebook through Clerk, photo upload, transcript review, quiz generation, automatic scoring, saved quizzes and scores, retakes, and deletion.
- **Later.** Pasted notes, PDFs, short-answer questions, difficulty controls, spaced repetition, and payment plans.

## Core flows

1. **First visit.** A friend opens the shared link, creates an account or signs in with Google or Facebook, and lands on the study dashboard.
2. **Upload notes.** The student selects up to five photos of clear handwriting or print in reading order. Accept JPEG, PNG, and WebP, with HEIC and HEIF included after live smoke tests. Explain free-tier Google data use before uploading.
3. **Review the transcript.** Express starts transcription. React shows progress until the transcript is ready. The student can correct it or continue immediately. The app retains the text and releases the image buffers when processing ends.
4. **Create a quiz.** The student requests 10–30 questions and chooses multiple choice, true/false, or both. Generate in the dominant language of the reviewed notes. If a request for 20 yields 12 supported questions, offer the 12 and explain the shortfall. Below 10, ask for more material.
5. **Take and review the quiz.** After submission, show the score, correct answers, brief explanations, and supporting excerpts. The student can retake the saved quiz and see previous scores.
6. **Return after leaving.** The dashboard links to saved and processing records. Refreshing or closing a tab leaves server work running. If a server restart interrupts processing, show a retry action. An interrupted transcription needs a fresh upload.
7. **Delete study data.** Ask for confirmation before deleting a note and its linked quizzes and attempts. Deleting an individual quiz also removes its attempts.

## Pages & routing (React Router)

| Access | Routes and purpose |
| --- | --- |
| Public | `/` for the landing page, `/sign-in/*` and `/sign-up/*` for Clerk's account flow |
| Signed-in | `/app` for the dashboard, usage allowance, saved notes, and quiz history |
| Signed-in | `/notes/new` for photo upload and `/notes/:id` for transcription progress, review, and quiz settings |
| Signed-in | `/quiz/:id` for generation progress and the quiz player, `/quiz/:id/results` for the submitted score and review |

The study dashboard is the default destination after sign-in. Use Clerk's account controls for sign-out and account deletion. [Frontend structure and API guide](frontend/docs/frontend-structure-and-api-guide.md)

## UI

- Use a responsive React interface with Tailwind. Prioritize the phone flow for photo selection, transcript editing, answering, and review.
- Keep upload limits and page order visible. Provide clear states for processing, unreadable notes, exhausted quota, expired sessions, and empty history. Preserve draft input on validation errors and prevent duplicate submissions while a request is active.
- Give notes and quizzes visible status and recovery actions. Show the actual question count when it falls short and keep each supporting excerpt beside its answer explanation.

## Architecture

- **React and Vite.** Handle routing, forms, navigation, and job polling. Use a shared Axios client to attach Clerk session tokens and call typed API services.
- **Express.** Own validation, authorization, AI calls, grading, quotas, and persistence. Use the documented JSON envelope and route conventions. Return `202` and a record ID for background work. Add `GET /api/notes/v1/get-notes` and `GET /api/quizzes/v1/get-attempts/:id` so users can resume notes or see past scores. [Notes and Quizzes API draft](backend/docs/notes-api.md)
- **Gemini.** Use two stages, from ordered images to a transcript, then from reviewed text to questions. Send images inline from bounded memory. Validate structured output on the server, deduplicate questions, and check each excerpt against the transcript. Attempt one bounded retry per operation for a transient failure or malformed output, subject to quota.
- **Background jobs.** Use one in-process queue with a bounded backlog and one active Gemini call at a time. Persist `processing`, `ready`, and `failed` states in Postgres. Mark interrupted jobs failed after a restart and discard any result whose owner deleted the record while the job was running.
- **Grading.** Store stable answer IDs and the answer key in Express-backed data. Quiz reads expose prompts and choices. A submission returns the answer key and evidence and creates a single attempt, including on a retry of the same submission. Later transcript edits leave existing quizzes and attempts consistent.

## Data model (Neon Postgres and Drizzle)

| Record | Main fields and relationships |
| --- | --- |
| Notes | Clerk owner ID, status, transcript, page count, timestamps, and failure reason |
| Quizzes | Clerk owner ID, note ID, status, question types, requested and delivered counts, model, timestamps, and failure reason |
| Questions | Quiz ID, position, type, prompt, options with stable IDs, correct answer ID, explanation, and source excerpt |
| Attempts | Clerk owner ID, quiz ID, submitted answer IDs, score, total, and submission time |
| AI usage | Clerk owner ID, operation, outcome, model, timing, and input/output token counts when available |

Clerk is the account source. Use the verified Clerk user ID for ownership and indexes that support owner-scoped history and quota queries. Link notes to quizzes and quizzes to questions and attempts with cascading foreign keys. Write a successful quiz and its questions in one transaction. Remove the deleted user's records and usage in the account cleanup flow.

## Auth

- Set Clerk Access mode to Open and enable Google and Facebook under SSO connections for all users. The shared link allows anyone who receives it to sign up directly. [Clerk auth guide](backend/docs/clerk-auth.md)
- The frontend sends Clerk session tokens as bearer headers. Express verifies the token and scopes every private read and write to the authenticated user. Return `401` for invalid sessions and `404` for resources outside the caller's ownership.
- Verify the `user.deleted` webhook and make cleanup safe to repeat. [Clerk auth guide](backend/docs/clerk-auth.md)

## Billing & usage

- The pilot has no paid plans. Use a shared quota check and a usage ledger as the place to extend limit rules later.
- Count AI calls for transcription, quiz generation, and retries. Reserve quota atomically before each call. Apply configurable per-user and project-wide caps and deduplicate client submissions so repeated requests do not start duplicate jobs.
- Show remaining allowance and the reset time. Return `429` with actionable retry guidance when capacity is exhausted. Set numeric pilot caps after checking the actual Gemini project limits in AI Studio. [Gemini rate limits](https://ai.google.dev/gemini-api/docs/rate-limits)

## Security & abuse

- Keep the Gemini key, Clerk secret and webhook signing keys, and database credentials in Express. Expose only public configuration such as the API base URL and Clerk publishable key to Vite.
- Check uploaded file signatures, size, and count on the server. Treat all text extracted from an image as study material, including text that resembles instructions.
- Tell students how Google uses free-tier submissions and ask them to keep personal, sensitive, and confidential information out of uploads. Confirm the pilot fits Google's usage terms before sharing the test link. [Gemini API terms](https://ai.google.dev/gemini-api/terms)

## Observability

- Log operation, status, error category, model, latency, and token usage. Keep images, transcripts, session tokens, and answer text out of operational logs.
- Use the ledger and service logs to measure call volume, failure rate, and warm processing time. Measure Render's first-visit delay separately because the free service can sleep. [Render free hosting](https://render.com/docs/free)

## SEO

The landing page describes the study tool and links to account creation. Dashboard, notes, quiz, and results pages stay behind sign-in. Search acquisition can wait until after the friends test.

## Environments & deploy

- **Local.** Run Vite and Express separately with development Clerk credentials and a development database. Follow the existing Express setup guide. [Express setup tutorial](backend/docs/expressjs-api-setup-tutorial.md)
- **Friends test.** Use a hosted preview with Clerk development keys. On Render, Express can serve both the React build and `/api`. If the frontend goes on Vercel, keep Express running on Render, set `VITE_API_BASE_URL` to the Render API URL ending in `/api`, and set the API's `FRONTEND_URL` to the Vercel frontend origin. Configure Vercel to serve the React app for browser routes. Apply Drizzle migrations before releasing schema-dependent code. [Clerk preview environments](https://clerk.com/docs/guides/development/managing-environments#preview-environments)
- **Production.** Configure the custom domain and DNS, a Clerk production instance, custom OAuth credentials for Google and Facebook, and the account-deletion webhook. [Clerk production deployment](https://clerk.com/docs/guides/development/deployment/production)

## Testing / done for v1

- Run lint and builds in both apps. Use a test database to cover ownership, invalid sessions, deletion and webhook replay, upload limits, duplicate submissions, atomic quota checks, and interrupted jobs.
- Test exact-count quizzes, reduced quizzes with at least 10 supported questions, and notes that cannot support 10. Verify automatic scoring and saved scores across retakes.
- Smoke-test the deployed flow on mobile and desktop, with live Gemini tests for handwriting, printed notes, mixed languages, HEIC and HEIF, and a 30-question request. Check that the source excerpts actually support the answers.
- Verify that a new account can sign up and then sign back in with each provider on the hosted preview. Have two friends try the phone flow with non-sensitive notes, from upload and transcript editing through quiz review and a saved retake.

## ASSUMPTIONS

- Use Node.js 24 LTS, npm, and ESLint. Default to 10 questions at a single pilot difficulty.
- Start with 5 MiB per image and 14 MiB total per upload. The total leaves room for base64 encoding and instructions within Gemini’s 20 MB inline request limit. Pass supported iPhone formats directly once the selected model passes the smoke tests. [Gemini image limits](https://aistudio.google.com/docs/image-understanding#inline-image)
- Start with the configurable `gemini-3.8-flash` model. Expect one transcription call and one generation call for a normal study flow. [Gemini model](https://aistudio.google.com/docs/models/gemini-3.8-flash)
- Align the daily app limit with Gemini's Pacific-time reset and display it in the student's local time. Regeneration creates a separate quiz and uses quota. [Gemini rate limits](https://ai.google.dev/gemini-api/docs/rate-limits)

## OPEN RISKS

1. **Gemini eligibility and data use.** Confirm the friends test fits Google's restrictions before sharing the link. The app's image deletion and Google's processing are governed by their respective retention rules. [Gemini API terms](https://ai.google.dev/gemini-api/terms)
2. **Free capacity and latency.** Actual project limits, simultaneous demand, five-page processing times, and Render cold starts need measurement before setting pilot capacity. [Gemini rate limits](https://ai.google.dev/gemini-api/docs/rate-limits) · [Render free hosting](https://render.com/docs/free)
3. **Transcription and question quality.** Clear handwriting, mixed-language notes, and iPhone formats need live verification. A quote can match the transcript while still failing to support the answer, so inspect examples during the dry run.
