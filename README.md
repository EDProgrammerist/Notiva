# Notiva

![Notiva artwork showing a student turning study notes into a practice quiz](docs/assets/notiva.png)

![TypeScript](https://img.shields.io/badge/TypeScript-007ACC?style=for-the-badge&logo=typescript&logoColor=white)
![React](https://img.shields.io/badge/React-20232A?style=for-the-badge&logo=react&logoColor=61DAFB)
![Vite](https://img.shields.io/badge/Vite-B73BFE?style=for-the-badge&logo=vite&logoColor=FFD62E)
![Node.js](https://img.shields.io/badge/Node%20js-339933?style=for-the-badge&logo=nodedotjs&logoColor=white)
![Express](https://img.shields.io/badge/Express%20js-000000?style=for-the-badge&logo=express&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-316192?style=for-the-badge&logo=postgresql&logoColor=white)
![Google Gemini](https://img.shields.io/badge/Google%20Gemini-8E75B2?style=for-the-badge&logo=googlegemini&logoColor=white)

Notiva turns photos of handwritten or printed study notes into practice quizzes. Review the transcript, answer questions based on your notes, and see the source excerpts behind each answer.

## Features

- **Upload note photos.** Add up to five JPEG, PNG, or WebP images in reading order. Each image can be up to 5 MiB, with a combined limit of 14 MiB.
- **Review and edit the transcript.** Gemini reads the photos, and you can correct the extracted text before generating a quiz.
- **Generate a practice quiz.** Request 10–30 questions and choose multiple choice, true/false, or both.
- **Review answers and retake quizzes.** See your score, explanations, and supporting excerpts. Reopen saved quizzes and view your past attempts from the dashboard.
- **Sign in and manage your study history.** Use Google or Facebook through Clerk, and delete notes or quizzes from your account.

## Tech Stack

| Layer | Technologies |
| --- | --- |
| Frontend | React, TypeScript, Vite, React Router, Tailwind CSS, Axios |
| Backend | Node.js, Express, TypeScript |
| Data | Neon PostgreSQL, Drizzle ORM, Neon Object Storage |
| Authentication | Clerk |
| AI | Google Gemini for transcription and quiz generation |

## Quick Start

### Prerequisites

- Node.js 24 and npm
- A Neon branch with PostgreSQL and Object Storage
- A Clerk development instance with Google and Facebook sign-in enabled
- A Gemini API key

### Install Dependencies

```bash
git clone https://github.com/EDProgrammerist/Notiva.git
cd Notiva
npm --prefix backend ci
npm --prefix frontend ci
```

### Configure the Environment

Copy `backend/.env.example` to `backend/.env` and `frontend/.env.example` to `frontend/.env.local`. Set the values below. Uncomment the Clerk and Gemini entries in the backend template before filling them in.

| File | Variables | Purpose |
| --- | --- | --- |
| `backend/.env` | `DATABASE_URL_UNPOOLED` | Schema owner's direct connection for migrations |
| `backend/.env` | `DATABASE_URL` | Pooled connection for a restricted login with the `notiva_study` role |
| `backend/.env` | `AWS_ENDPOINT_URL_S3`, `AWS_REGION`, `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY` | Neon Object Storage credentials |
| `backend/.env` | `CLERK_PUBLISHABLE_KEY`, `CLERK_SECRET_KEY` | Clerk instance used by the API |
| `backend/.env` | `GEMINI_API_KEY` | Transcription and quiz generation |
| `frontend/.env.local` | `VITE_CLERK_PUBLISHABLE_KEY` | Publishable key from the same Clerk instance |

Follow the Neon guide to provision storage and the Clerk guide to set up the database runtime login and account-deletion webhook. [Neon setup](backend/docs/neon-setup.md) · [Clerk and row-level security](backend/docs/clerk-auth.md#neon-row-level-security)

From the repository root, apply the checked-in database migrations and start Express.

```bash
npm --prefix backend run db:migrate
npm --prefix backend run dev
```

Start Vite in a second terminal from the same directory.

```bash
npm --prefix frontend run dev
```

Open [the app on port 5173](http://localhost:5173). Express listens on port `7000` by default. Set `VITE_API_BASE_URL` to the API URL ending in `/api` and `FRONTEND_URL` to the browser origin if you change the local defaults.

## Repository Structure

```text
Notiva/
├── frontend/
│   ├── src/          # Pages, components, and API services
│   ├── public/       # Fonts and branding assets
│   └── docs/         # Frontend structure and API guide
├── backend/
│   ├── src/          # Express API, job queue, and persistence
│   ├── drizzle/      # Database migrations
│   └── docs/         # API contract and service setup guides
├── docs/assets/      # README artwork
└── PLAN.md           # Product scope and architecture
```

## Architecture Overview

The React app sends Clerk session tokens to Express and polls for transcription and quiz progress. Express checks ownership, queues Gemini requests, grades submissions, and stores notes, quizzes, and attempts in Neon. Quiz generation uses the reviewed transcript as its source. [Frontend guide](frontend/docs/frontend-structure-and-api-guide.md) · [Project plan](PLAN.md)

### Example API Endpoints

| Method | Endpoint | Purpose |
| --- | --- | --- |
| `GET` | `/api/health/ready` | Check database and storage readiness |
| `POST` | `/api/notes/v1/upload-notes` | Upload photos and queue transcription |
| `POST` | `/api/notes/v1/update-transcript/:id` | Save transcript edits |
| `POST` | `/api/quizzes/v1/generate-quiz` | Queue quiz generation |
| `POST` | `/api/quizzes/v1/submit-attempt/:id` | Grade and save an attempt |
| `GET` | `/api/quizzes/v1/get-attempts/:id` | View past attempts for a quiz |

Notes and quiz routes require a Clerk bearer token. See the API contract for request and response formats. [Notes and Quizzes API](backend/docs/notes-api.md)

## Lint and Build

```bash
npm --prefix frontend run lint
npm --prefix backend run lint
npm --prefix frontend run build
npm --prefix backend run build
```

After building both apps, `npm --prefix backend start` serves the frontend and API on the same origin. The Neon guide covers running the database and storage smoke check against a configured development instance. [Build and smoke-check guide](backend/docs/neon-setup.md)

Badges from [Badges 4 README Profile](https://alexandresanlim.github.io/Badges4-README.md-Profile/).
