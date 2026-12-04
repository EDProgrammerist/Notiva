# AGENTS.md

## Scope and workflow

- Inspect the requested area and applicable `AGENTS.md` files first. Keep changes focused and preserve unrelated user changes. Create commits only when explicitly requested.
- For a scaffold-only request, create the requested directories, empty source placeholders, and any requested configuration. Start application implementation only when the user requests it.
- Consult [PLAN.md](PLAN.md) for approved scope and behavior. Use the guides below for their corresponding implementation area. Where a draft differs from the plan, follow the plan and raise material conflicts.

## Project references

- **Frontend.** Read the [Frontend structure and API guide](frontend/docs/frontend-structure-and-api-guide.md) when working on React, routing, forms, or API clients. Use npm and ESLint.
- **Backend.** Read the [Express setup tutorial](backend/docs/expressjs-api-setup-tutorial.md) for backend setup or migrations, the [Notes and Quizzes API draft](backend/docs/notes-api.md) for feature contracts, and the [Clerk guide](backend/docs/clerk-auth.md) for authentication or account deletion.

## Implementation conventions

- Write English comments. Prefer explicit types, clear names, small functions, and reuse of existing modules. Keep imports at the top and match nearby code.
- Keep frontend rendering, form state, and API requests separate. Centralize requests in services. Handle loading, empty, and failure states, and preserve form inputs on validation errors. Keep layouts responsive and controls accessible.
- Keep Express routing, request handling, validation, business logic, and data access separate. Validate client inputs, scope data access to the authenticated owner, use parameterized queries, and use transactions for related writes.
- Keep provider secrets on the server and session tokens out of local storage. Check file type and size before processing uploads. Keep credentials and note contents out of logs.

## Verification

- Run relevant checks after code changes. In `frontend/`, use `npm run lint` and `npm run build`. Prefer integration or smoke checks for actual user flows and add unit tests when they cover a specific regression or critical edge case.
- Verify the requested outcome and report any check that could not run. Use `git --no-pager diff` when reviewing changes in a Git checkout.
