# Authentication with Clerk

Clerk owns accounts, passwords, email verification, and sessions. This API never sees a password. It only verifies the session token that the frontend sends, and uses the Clerk user ID as the owner of every note, quiz, and attempt.

## Google and Facebook sign-in

In the Clerk Dashboard, select the instance used by the deployment. Set **Access mode** to **Open**. Under **SSO connections**, enable Google and Facebook for all users with sign-up and sign-in enabled. The prebuilt Clerk components at `/sign-in` and `/sign-up` display the enabled providers. [Clerk access modes](https://clerk.com/docs/guides/secure/restricting-access)

Use the same Clerk development instance for the browser and API in a hosted preview. Google and Facebook use Clerk's shared credentials in development. A production instance uses your own domain and custom OAuth credentials from each provider. [Google setup](https://clerk.com/docs/guides/configure/auth-strategies/social-connections/google) · [Facebook setup](https://clerk.com/docs/guides/configure/auth-strategies/social-connections/facebook)

## How it works

```text
Frontend: getToken() -> "Authorization: Bearer <token>"
API:      clerkMiddleware() -> requireUser -> controller (userId) -> service -> repository
```

1. The signed-in frontend asks Clerk for a short-lived session token and sends it as `Authorization: Bearer <token>`.
2. `clerkMiddleware()` runs on every request. It reads the token, verifies it, and attaches the auth state to the request. It does not reject anyone.
3. `requireUser`, our own route-level middleware, rejects requests that are not authenticated with 401 and passes the `userId` on.
4. Services use `userId` in every repository call, so a user can only reach their own records.

There is no login endpoint, no refresh endpoint, and no logout endpoint in this API. Clerk handles all of that between the browser and Clerk.

## No cookies, no CSRF token

The previous cookie-based design needed CSRF tokens because browsers send cookies automatically. This API authenticates with a header that the browser never adds by itself, so cross-site requests cannot borrow the user's session. That is only true while the API stays header-only. Keep these three rules:

- **The frontend does not send credentials.** Its Axios client must not set `withCredentials: true`.
- **CORS does not enable credentials.** Allow the frontend origin and the `Authorization` header, nothing more.
- **The API requires the `Bearer` header explicitly.** `clerkMiddleware()` can also read a session from cookies, so `requireUser` checks for the header itself. A request that arrives with only a cookie is rejected.

## The auth middleware

Create `src/middlewares/auth-middleware.ts`:

```ts
import type { NextFunction, Request, Response } from "express";
import { getAuth } from "@clerk/express";

export function requireUser(req: Request, res: Response, next: NextFunction) {
  const hasBearerHeader = req.headers.authorization?.startsWith("Bearer ");
  const { isAuthenticated, userId } = getAuth(req);

  if (!hasBearerHeader || !isAuthenticated || !userId) {
    res.status(401).json({
      code: 401,
      status: "error",
      message: "Authentication required",
    });
    return;
  }

  res.locals.userId = userId;
  next();
}
```

Use it on every route except the health checks and the webhook:

```ts
router.get("/get-quizzes", requireUser, quizController.getQuizzes);
```

Controllers read the owner with `res.locals.userId` and pass it to the service. Do not read the user ID from the request body or URL: clients must never choose their own owner.

Clerk's current documentation protects routes with `clerkMiddleware()` plus `getAuth()`; the older `requireAuth()` helper is deprecated. If you use TypeScript types for the auth object, add the optional global type file from Clerk's Express quickstart.

## Environment variables

```env
CLERK_PUBLISHABLE_KEY=
CLERK_SECRET_KEY=
CLERK_WEBHOOK_SIGNING_SECRET=
```

- Copy the first two from the Clerk Dashboard's API keys page.
- Use keys from the **same Clerk application** (development or production) as the frontend. A token created by one Clerk application is rejected by the other.
- The secret key and the signing secret stay on the server only.

## Order in `app.ts`

```text
helmet -> cors -> POST /api/webhooks/clerk (raw body) -> express.json() -> clerkMiddleware() -> routes -> 404 -> error handler
```

The webhook route must come before `express.json()`; see the next section.

## Deleting a user's data

When someone deletes their account in Clerk, their notes, transcripts, quizzes, attempts, and usage rows must be removed. Clerk tells the API through a webhook.

In the Clerk Dashboard, add a webhook endpoint that points to `https://<your-api>/api/webhooks/clerk`, subscribe it to `user.deleted`, and copy its signing secret into `CLERK_WEBHOOK_SIGNING_SECRET`. During local development, expose your API through a tunnel (for example ngrok) and use the tunnel URL.

```ts
import express from "express";
import { verifyWebhook } from "@clerk/express/webhooks";

router.post(
  "/webhooks/clerk",
  express.raw({ type: "application/json" }),
  async function handleClerkWebhook(req, res) {
    let event;

    try {
      event = await verifyWebhook(req);
    } catch {
      res.status(400).json({ code: 400, status: "error", message: "Invalid webhook" });
      return;
    }

    try {
      if (event.type === "user.deleted" && event.data.id) {
        await deleteUserDataService(event.data.id);
      }
      res.status(200).json({ code: 200, status: "success" });
    } catch {
      res.status(500).json({ code: 500, status: "error", message: "Processing failed" });
    }
  },
);
```

Notes:

- The webhook route is **public**: it has no `requireUser`. Its protection is the signature check in `verifyWebhook`.
- Signature verification needs the exact bytes Clerk sent. That is why this route uses `express.raw()` and must be registered before `express.json()`. A parsed and re-serialized body fails verification with an "invalid signature" error that looks like a wrong secret.
- A failed verification returns 400. A failed deletion returns 500 so Clerk can retry the delivery. Deleting already-deleted data is harmless, so the handler is safe to run more than once.
- `deleteUserDataService` removes the user's rows from `attempt`, `quiz`, `note` (quizzes and questions cascade from their note), and `generation`, in one transaction.

## Rate limits per user

Generating questions costs real AI quota, so limits are keyed by the user, not the IP address. Put the limiter **after** `requireUser` so the ID is available:

```ts
import rateLimit from "express-rate-limit";

export const generationBurstLimiter = rateLimit({
  windowMs: 60_000,
  limit: 3,
  keyGenerator: (_req, res) => res.locals.userId,
  handler: (_req, res) => {
    res.status(429).json({
      code: 429,
      status: "error",
      message: "Too many requests. Please wait a moment.",
    });
  },
});
```

This burst limit protects the API from rapid repeats. The **daily** limit is separate and is calculated from the `generation` table, so it survives restarts. Both return 429. Anonymous requests never reach the AI features, because `requireUser` rejects them first.

## Testing with Postman or another client

Clerk session tokens are short-lived, so a token copied earlier will expire within about a minute. For manual tests, copy a fresh token from the signed-in frontend (for example, call `await window.Clerk.session.getToken()` in the browser console) and paste it as a Bearer token. Any other client, such as a mobile app, uses the same `Authorization: Bearer` header with a token from its own Clerk SDK.

## Troubleshooting

| Symptom | What to check |
| --- | --- |
| 401 on every request | The `Authorization: Bearer ...` header is present in the request |
| 401 with a header present | The token expired (copy a fresh one), or the API and frontend use keys from different Clerk applications |
| 401 only when a cookie is sent | Expected: cookie-only requests are rejected by design |
| CORS error mentioning credentials | Credentials were enabled on the client or the server; turn both off |
| Webhook returns 400 | The signing secret does not match the endpoint, or the route is registered after `express.json()` |
| Webhook never arrives locally | The tunnel is running and its URL is the endpoint URL in the Clerk Dashboard |
| User deleted but data remains | The endpoint is not subscribed to `user.deleted`, or the deletion service failed (check the 500 responses and logs) |
