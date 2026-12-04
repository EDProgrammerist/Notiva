# Frontend Structure and API Guide

This guide explains how the Notes to Questions frontend is organized and how it communicates with `notes-to-questions-api`. It assumes you already know how to create and run a React project. There are no installation steps here.

> **Status:** the project is in planning. File paths, endpoints, and statuses below are the **proposed** structure. Keep this guide in sync with the backend guide, and update both when a decision changes. `notes-to-questions-web` and `notes-to-questions-api` are working names.

## 1. Understand the folders

```text
src/
├── assets/                 # Images and other files imported by the UI
├── components/
│   ├── common/             # Shared application UI
│   ├── context/            # Auth token bridge and route guard (Clerk owns the auth state itself)
│   ├── features/
│   │   ├── notes/          # Image upload, client-side checks, transcript review/edit
│   │   ├── quiz/           # Generate form, progress, quiz player, results
│   │   ├── history/        # Past quizzes list and deletion
│   │   └── usage/          # Remaining daily generations
│   └── ui/                 # Small building blocks: Button, Input, Modal, etc.
├── lib/                    # Configured Axios client, token helper, image resizing
├── pages/
│   ├── landing/            # Public landing page
│   ├── auth/               # Sign-in and sign-up pages hosting Clerk's components
│   └── app/                # Dashboard, new note, transcript review, quiz, results
├── services/               # API endpoints, payloads, and response handling
├── styles/                 # Global styles and Tailwind entry point
├── types/                  # Shared TypeScript declarations
└── main.tsx                # App entry point, providers, and routes
```

### Pages: arrange the screen

A page represents a route. It arranges headings, navigation links, account actions, and feature components. Avoid putting the entire screen into one large component, but keep enough composition in the page to see its structure.

For example, the dashboard page (`pages/app/home/index.tsx`) uses `PageHeader`, `UsageMeter`, and `QuizHistory`. The quiz page (`pages/app/quiz/index.tsx`) uses `PageHeader` and `QuizPlayer`.

### Features: handle a specific task

A feature component understands a particular part of the application:

- `NoteUploader` owns file selection, client-side checks and resizing, the upload request, and upload errors.
- `TranscriptEditor` fetches one note, waits until transcription finishes, and lets the user correct the text.
- `QuizGenerateForm` owns the question count and type options, submits the request, and navigates to the quiz page.
- `QuizPlayer` fetches one quiz, waits until generation finishes, tracks the user's answers, and submits the attempt.
- `QuizResults` displays the score and a per-question review.
- `QuizHistory` fetches past quizzes and handles deletion.
- `UsageMeter` displays how many generations the user has left today.

Use meaningful names and ordinary named functions such as `async function handleSubmit()` so the flow is easy to follow.

### Common: share application UI

Put UI here when it is useful across different features. `PageHeader` accepts a title, description, eyebrow text, and optional action elements. `LoadingState`, `EmptyState`, and `ErrorMessage` give every feature the same look for waiting, empty, and failed situations. `QuestionCard` displays one question and is used by both the quiz player and the results review.

### UI: reuse the building blocks

Before creating a button, input, select, modal, or progress bar, check `components/ui`. Use the existing primitive if it fits. Add a new one there when the application needs a reusable control that does not exist yet.

UI primitives use named exports:

```tsx
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
```

The `@/` alias points to `src/`. Primitives receive props and render UI; they should not know quiz endpoints or perform upload requests.

## 2. Follow the request flow

```text
Page -> Feature component -> Service function -> Shared Axios client -> API
                          <- Returned data or error                 <-
```

The feature decides when to request data and how to display it. The service knows the endpoint, method, request body, and response shape. The Axios client handles the base URL and attaches the signed-in user's token to each request.

### The note-to-quiz flow

Reading notes and generating questions are slow AI operations, so the app does not wait for them inside one HTTP request. The API starts the work, returns a record with a `status`, and the frontend checks that record until it reaches a final state.

```text
Upload images -> note (processing) -> note (ready: transcript) -> user reviews/edits
              -> generate quiz -> quiz (processing) -> quiz (ready) -> take quiz -> results
```

| Record | Statuses |
| --- | --- |
| Note | `processing`, `ready`, `failed` |
| Quiz | `processing`, `ready`, `failed` |

The review step exists because handwriting and photos are misread sometimes. A wrong transcript produces wrong questions, so the user gets a chance to fix the text before generating. If planning replaces this with a single image-to-questions step, only the `TranscriptEditor` feature and one status change.

## 3. Connect the frontend to your API

The frontend `.env` file belongs in `notes-to-questions-web/`, beside `vite.config.ts`:

```env
VITE_API_BASE_URL=http://localhost:7000/api
VITE_CLERK_PUBLISHABLE_KEY=pk_test_your_key_here
```

`lib/axios.ts` reads the first value using `import.meta.env.VITE_API_BASE_URL`. There is no hardcoded fallback: a missing value produces a clear error. Restart Vite after changing `.env`.

A service request to `/quizzes/v1/get-quizzes` therefore calls:

```text
http://localhost:7000/api/quizzes/v1/get-quizzes
```

The API must be reachable, with its database configured and migrated. Its `FRONTEND_URL` must match the actual browser origin, usually `http://localhost:5173`, and its CORS settings must allow the `Authorization` header. Use the same hostname consistently; `localhost` and `127.0.0.1` are different hosts. Because authentication uses a token header instead of cookies, `withCredentials` is not needed.

Variables beginning with `VITE_` are available to browser code. Only put public configuration such as the API URL and the Clerk publishable key there. The Clerk secret key, the Gemini API key, and database credentials belong in the backend environment. Never create a `VITE_GEMINI_KEY`: anything prefixed `VITE_` ships to every visitor.

## 4. Keep endpoint code in services

Service function names end in `Service`, one file per area: `notes-service.ts`, `quiz-service.ts`, `usage-service.ts`.

```ts
import { http } from "@/lib/axios";

export async function getQuizzesService() {
  const response = await http.get("/quizzes/v1/get-quizzes");
  return response.data.data.quizzes;
}
```

The two `.data` properties mean different things. Axios puts the HTTP response body in `response.data`. The API body itself contains a `data` property:

```json
{
  "code": 200,
  "status": "success",
  "data": {
    "quizzes": []
  }
}
```

The service unwraps that body so components receive the quizzes directly. Axios rejects unsuccessful HTTP statuses; callers handle those errors with `try/catch`.

TypeScript types describe the expected data. A cast such as `as Quiz[]` does not validate the actual server response at runtime. Question content is AI-generated, so write components defensively, for example by handling a question with no explanation instead of assuming one exists.

### Proposed endpoints

Paths below are relative to the configured base URL, which already includes `/api`. Every endpoint requires a signed-in user and only returns that user's data.

| Service | Method | Endpoint | Purpose |
| --- | --- | --- | --- |
| `uploadNotesService` | POST | `/notes/v1/upload-notes` | Upload note images (multipart); returns the new note |
| `getNoteService` | GET | `/notes/v1/get-note/:id` | One note with its `status` and transcript |
| `updateTranscriptService` | POST | `/notes/v1/update-transcript/:id` | Save the user's corrected transcript |
| `deleteNoteService` | POST | `/notes/v1/delete-note/:id` | Delete a note and its quizzes |
| `generateQuizService` | POST | `/quizzes/v1/generate-quiz` | Start generation from a note, count, and types |
| `getQuizService` | GET | `/quizzes/v1/get-quiz/:id` | One quiz with its `status` and questions |
| `getQuizzesService` | GET | `/quizzes/v1/get-quizzes` | The user's quiz history |
| `submitAttemptService` | POST | `/quizzes/v1/submit-attempt/:id` | Submit answers; returns the score and review |
| `deleteQuizService` | POST | `/quizzes/v1/delete-quiz/:id` | Delete a quiz |
| `getUsageService` | GET | `/usage/v1/get-usage` | Remaining generations and when the limit resets |

The update and delete endpoints use POST in this convention. Follow the backend contract instead of assuming every update uses PUT or every deletion uses DELETE. IDs are UUID strings.

### Send images as multipart form data

```ts
export async function uploadNotesService(files: File[]) {
  const formData = new FormData();
  files.forEach(function addFile(file) {
    formData.append("images", file);
  });

  const response = await http.post("/notes/v1/upload-notes", formData);
  return response.data.data.note;
}
```

Do not set the `Content-Type` header yourself. The browser adds it with the boundary the server needs.

Before uploading, `NoteUploader` should:

- Accept only the image types the API accepts, and limit the number of pages and the size per file.
- Shrink large photos with `lib/image-resize.ts` (for example, to about 1600px on the long edge). This speeds up the upload and reduces the AI cost per image.
- Keep the page order explicit, since the order affects the transcript.

Many browsers cannot draw HEIC photos (the default on some phones) to a canvas, so resizing may fail for them. Decide during planning whether the server converts HEIC or the UI rejects it with a clear message.

### Manage request state in the feature

Fetching a list follows this pattern, adapted for `QuizHistory`. Declare it inside the component:

```tsx
useEffect(function fetchQuizzes() {
  let active = true;

  async function loadQuizzes() {
    try {
      const quizzes = await getQuizzesService();
      if (active) {
        setQuizzes(quizzes);
      }
    } catch {
      if (active) {
        setError("Unable to load your quizzes. Please try again.");
      }
    }
  }

  loadQuizzes();

  function cleanup() {
    active = false;
  }

  return cleanup;
}, []);
```

The effect itself stays synchronous and calls a named async function. Cleanup ignores late responses after the feature is removed; it does not cancel the network request.

After a successful create, update, or delete, update React state or refetch the list. A successful API response alone does not change what React displays. Forms call `onSuccess` so their parent feature can update its data and close the modal.

### Wait for AI work with polling

`TranscriptEditor` and `QuizPlayer` fetch a record that may still be `processing`. They repeat the request until the status is final:

```tsx
useEffect(function pollQuiz() {
  let active = true;
  let timer: ReturnType<typeof setTimeout> | undefined;

  async function checkQuiz() {
    try {
      const quiz = await getQuizService(quizId);
      if (!active) {
        return;
      }
      setQuiz(quiz);
      if (quiz.status === "processing") {
        timer = setTimeout(checkQuiz, 2000);
      }
    } catch {
      if (active) {
        setError("Unable to check progress. Please try again.");
      }
    }
  }

  checkQuiz();

  function cleanup() {
    active = false;
    if (timer) {
      clearTimeout(timer);
    }
  }

  return cleanup;
}, [quizId]);
```

Rules for this pattern:

- Stop polling on `ready` or `failed`, and on any request error. Never poll forever.
- Cleanup also clears the pending timer, so leaving the page stops the requests.
- Show a loading state while `processing`, the content when `ready`, and an error with a retry action when `failed`.
- Use a fixed delay for the first version. Slow down the delay later if the traffic matters.

## 5. Understand authentication

### Clerk keeps the noticeboard

Imagine a classroom with one noticeboard showing who is currently signed in. Instead of each student keeping a separate copy, everyone checks the same board. When the information changes, everyone sees the update.

In the Recipe Book version of this guide, we built that noticeboard ourselves with React Context. In this project, **Clerk provides it**. `ClerkProvider` wraps the app, and any component can ask Clerk who is signed in. We do not write login forms, store passwords, manage refresh tokens, or handle CSRF tokens.

The Clerk state lives in the running app's memory and is restored by the Clerk SDK when the page reloads. Our code never reads or stores the session token in local storage.

### The names you will see in the code

| Name | Plain-language meaning | Where to find it |
| --- | --- | --- |
| `ClerkProvider` | Makes Clerk's session and user information available to the app | Wraps the app in `main.tsx` |
| `useAuth()` | Tells a component whether Clerk finished loading, whether someone is signed in, and gives a function to get a token | Imported from the Clerk React package |
| `useUser()` | Gives account details such as the name and email | Imported from the Clerk React package |
| `AuthTokenBridge` | A tiny component that hands the token function to our Axios client | `components/context/auth-token-bridge.tsx` |
| `ProtectedRoute` | Blocks signed-out visitors from private pages | `components/context/protected-route.tsx` |

The package name has changed between Clerk versions (older tutorials use `@clerk/clerk-react`, the current quickstart uses `@clerk/react`). Check the current Clerk React quickstart before installing.

### Reading the shared information

```tsx
const { isLoaded, isSignedIn } = useAuth();
```

Read this as: "Ask Clerk whether it has finished checking, and whether someone is signed in."

- `isLoaded` is `false` while Clerk does its initial check. It does not mean sign-in failed. Do not redirect or show "signed out" screens until it is `true`.
- `isSignedIn` is only meaningful after `isLoaded` is `true`.

### Sign-in and sign-up

The auth pages (`pages/auth/sign-in` and `pages/auth/sign-up`) render Clerk's prebuilt sign-in and sign-up components inside our layout. Clerk handles the forms, validation, email verification, and errors. Clerk's path-based routing generally needs the route to end with `/*` so it can show its multi-step screens; confirm this in the current Clerk docs.

After signing in, the visitor is sent to `/app`. All accounts are regular users in the first version: there are no roles and no admin area.

### How the API knows who is calling

```text
Component -> Service -> Axios interceptor -> getToken() from Clerk -> "Authorization: Bearer <token>" -> API
```

`lib/auth-token.ts` stores a token function that the Axios client can call from outside React:

```ts
type TokenGetter = () => Promise<string | null>;

let tokenGetter: TokenGetter | null = null;

export function setTokenGetter(getter: TokenGetter) {
  tokenGetter = getter;
}

export async function getAuthToken() {
  return tokenGetter ? tokenGetter() : null;
}
```

`AuthTokenBridge` registers Clerk's function once:

```tsx
export function AuthTokenBridge() {
  const { getToken } = useAuth();

  useEffect(function registerTokenGetter() {
    setTokenGetter(function getSessionToken() {
      return getToken();
    });
  }, [getToken]);

  return null;
}
```

Render `AuthTokenBridge` inside `ClerkProvider` and **before** the router, so the function is registered before any page makes a request. The Axios request interceptor then calls `getAuthToken()` and adds the header. Clerk refreshes short-lived tokens itself, so there is no refresh logic in our client.

The backend verifies the token on every request and scopes all data to that user. If a request returns 401, the API did not accept the session: send the user to sign-in instead of retrying in a loop.

### Handling the daily limit

Generating questions costs real AI quota, so the API limits how many generations each user can make per day. When the limit is reached, the API returns an error status (expected: 429). `QuizGenerateForm` should catch it, show a clear message, and use `getUsageService` to display when the limit resets. `UsageMeter` reads the same data so users see their remaining generations before they hit the wall.

### Signing out and deleting an account

Sign-out and account management come from Clerk's own controls (for example, its user menu component). When a user deletes their account, the backend receives a Clerk webhook and removes that user's notes, transcripts, and quizzes. The frontend does not delete data itself.

## 6. Understand routes and guards

Routes are declared in `main.tsx`.

| URL | Page / behavior |
| --- | --- |
| `/` | Public landing page |
| `/sign-in/*` | Clerk sign-in page |
| `/sign-up/*` | Clerk sign-up page |
| `/app` | Dashboard: usage meter and quiz history |
| `/notes/new` | Upload note images |
| `/notes/:id` | Review the transcript, choose count and types, generate |
| `/quiz/:id` | Waiting state, then the quiz player |
| `/quiz/:id/results` | Score and per-question review |
| Unknown paths | Redirect based on the current session |

`pages/auth/layout.tsx` supplies shared branding and background, and renders child pages through `Outlet`. Signed-in visitors who open an auth page are redirected to `/app`.

`ProtectedRoute` waits until `isLoaded` is `true`, sends signed-out visitors to `/sign-in`, and otherwise renders its child route. These checks control navigation only. The backend token verification and ownership filters secure the data.

## 7. Add a feature using the same approach

1. Check the backend route, HTTP method, request schema, response envelope, and any limits.
2. Add a named function ending in `Service` under `src/services`. Reuse `http` from `lib/axios.ts`.
3. Add the feature component under `components/features/<feature>`. Keep its state, request handling, and feature-specific UI together.
4. Reuse primitives from `components/ui`. Put application UI shared across features in `components/common`.
5. Compose the feature inside a page. Register the URL in `main.tsx`, inside `ProtectedRoute` when the page is private.
6. Check success, empty results, API errors, the `processing` and `failed` states, the daily limit, and signed-out access. For mutations, confirm the visible data updates afterward.

## 8. Trace problems with browser tools

Use the browser Network panel to inspect the request URL, method, payload, response status, and returned JSON. Use the Console for JavaScript errors.

| Symptom | What to check |
| --- | --- |
| Missing API URL error | Frontend `.env` has `VITE_API_BASE_URL`; restart Vite |
| Missing Clerk key error | Frontend `.env` has `VITE_CLERK_PUBLISHABLE_KEY`; restart Vite |
| Network error / connection refused | API is running and the URL/port is correct |
| CORS error | API `FRONTEND_URL` exactly matches the browser origin, and `Authorization` is an allowed header |
| 401 on every request | Network panel shows no `Authorization` header: check `AuthTokenBridge` is rendered before the router. Header present: check the frontend and backend use keys from the same Clerk instance (development vs production) |
| 403 or 404 for a note or quiz | Check its UUID and that it belongs to the signed-in user |
| 413 or 415 on upload | File too large or unsupported type: check the client limits match the API limits |
| 429 on generate | Daily limit or AI quota reached: check `getUsageService` and the API response |
| Note or quiz stuck on `processing` | Polling should stop on `failed`; check the API job result and logs |
| Transcript empty or wrong | Image is blurry, rotated, or not a note: try a clearer photo |
| Changes saved but UI unchanged | Check the success callback and React state update |

Do not put Axios requests directly into UI primitives or duplicate base URLs and auth headers in each component. Keep request behavior in the shared client and endpoint operations in services.
