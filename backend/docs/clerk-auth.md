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
2. `requireBearerToken` checks for the Authorization header on study routes. Clerk then verifies the token and attaches the auth state to the request.
3. `requireUser` reads the verified session, returns 401 if it has no authenticated user, and passes the `userId` on.
4. The API passes the verified `userId` into each study database transaction. PostgreSQL checks that identity against the row policies, and the repositories continue to scope queries to the owner.

There is no login endpoint, no refresh endpoint, and no logout endpoint in this API. Clerk handles all of that between the browser and Clerk.

## Neon row-level security

Apply the Drizzle migrations on the target branch with the schema owner's direct connection in `DATABASE_URL_UNPOOLED`. The migration creates the `notiva_study` role with table and function privileges. Create a login and give it membership in that role from an owner session:

```sql
CREATE ROLE notiva_runtime LOGIN INHERIT;
GRANT notiva_study TO notiva_runtime;
```

Set the login's password using `\password notiva_runtime` in `psql`. Set the deployed backend's `DATABASE_URL` to the pooled URL for this login. The login must have no table ownership, `BYPASSRLS`, or membership in privileged roles. Supply the schema owner's `DATABASE_URL_UNPOOLED` only to the migration process.

The row policies apply the same ownership rules to Clerk administrators. Background study jobs carry the verified owner's ID. The signed account-deletion webhook uses the deleted user's ID. The runtime can call dedicated database functions for the shared AI quota and startup job recovery.

## Request authentication

The Axios client sends an explicit bearer token for each study request. Express allows the configured browser origin via CORS and leaves cross-origin credentials disabled. Requests with only a session cookie receive 401. Controllers use `res.locals.userId` from the [authentication middleware](../src/middlewares/auth-middleware.ts) as the owner.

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
helmet -> cors -> health and raw webhook routes -> bearer check -> Clerk -> requireUser -> JSON parser -> study routes -> 404
```

The webhook route must come before `express.json()`; see the next section.

## Deleting a user's data

When someone deletes their account in Clerk, their notes, transcripts, quizzes, attempts, and usage rows must be removed. Clerk tells the API through a webhook.

In the Clerk Dashboard, add a webhook endpoint that points to `https://<your-api>/api/webhooks/clerk`, subscribe it to `user.deleted`, and copy its signing secret into `CLERK_WEBHOOK_SIGNING_SECRET`. During local development, expose your API through a tunnel (for example ngrok) and use the tunnel URL.

The [webhook handler](../src/controllers/clerk-webhook.ts) verifies the signature against the raw request. It uses the verified deleted user ID to remove that user's notes and AI usage in one transaction. Foreign keys cascade from notes to quizzes, questions, and attempts. Invalid signatures receive 400. A failed deletion receives 500 so Clerk can retry the delivery.

## AI limits

The [usage repository](../src/repositories/usage-repository.ts) uses `ai_usage` to enforce daily per-user and project limits across restarts. Each Gemini call reserves capacity, including retries. An exhausted allowance returns 429 with the reset time for synchronous requests.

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
