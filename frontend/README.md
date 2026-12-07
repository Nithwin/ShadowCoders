# ShadowCoders Frontend

The frontend is a Next.js 16 application built with React 19, TypeScript 6, and
Tailwind CSS 4. It provides the student exam experience and the administrator
console.

## Quick Start

### Prerequisites

- Node.js 22 or newer
- npm
- Backend API available at `http://localhost:8080`

### Installation

```bash
npm install
cp .env.local.example .env.local   # if present, otherwise create .env.local
npm run dev
```

The application starts at `http://localhost:3000`.

## Environment Variables

Create `frontend/.env.local`:

```env
NEXT_PUBLIC_API_BASE_URL=http://localhost:8080/api/v1
NEXT_PUBLIC_API_URL=http://localhost:8080
NEXT_PUBLIC_USE_API_PROXY=false
ALLOWED_DEV_ORIGINS=localhost:3000
```

| Variable | Purpose |
| -------- | ------- |
| `NEXT_PUBLIC_API_BASE_URL` | API base used by the Axios client |
| `NEXT_PUBLIC_API_URL` | API origin used by rewrites and socket configuration |
| `NEXT_PUBLIC_USE_API_PROXY` | Enables server-side rewrites in production |
| `ALLOWED_DEV_ORIGINS` | Comma-separated development origins |

## Project Structure

```text
frontend/
├── app/                  Next.js App Router
│   ├── admin/            Administrator console
│   ├── student/          Student portal
│   ├── login/            Authentication page
│   └── layout.tsx        Root layout
├── components/           React components
│   ├── admin/            Admin feature components
│   ├── student/          Student feature components
│   ├── ui/               Reusable UI primitives
│   └── Landing/          Landing page components
├── context/              React context providers
├── hooks/                Custom hooks
├── lib/                  API client and utilities
├── types/                TypeScript types
├── utils/                Helper functions
├── workers/              Browser workers
└── package.json
```

## Features

### Authentication

- Email and password login
- JWT access token with automatic refresh
- Refresh token stored in an HTTP-only cookie
- Role-based views for students and staff
- Protected routes

### Administrator Console

- Exam creation and editing
- Section and question management
- Question generation
- Assignment and publishing
- Submission review and manual grading
- Rubrics and evaluation
- Analytics dashboards
- Points and redemption approval
- Reports and templates
- Excel export

### Student Portal

- Assigned exam list
- Timed attempts with autosave
- Multiple question types
- Code execution against test cases
- Proctoring signals
- Results and leaderboards
- Points and redemption history

### Question Types

- Multiple choice
- Coding
- SQL
- Essay
- Speaking
- Listening
- Reading
- Fill in the blank

## Scripts

```bash
npm run dev          Start the development server
npm run dev:local    Start on localhost only
npm run build        Create a production build
npm run start        Run the production server
npm run lint         Run ESLint
npm test             Run Vitest in watch mode
npx vitest run       Run Vitest once
npm run test:e2e     Run Playwright tests
```

## Architecture

- Next.js App Router with server and client components
- Feature-based component organization
- React Context for authentication and UI state
- Axios client with request and response interceptors
- Zod and React Hook Form for form validation
- Tailwind CSS for styling
- Recharts for analytics visualizations
- Monaco Editor for coding questions

## Testing

```bash
npx tsc --noEmit
npx vitest run
npm run lint
npm run build
```

Vitest handles unit tests. Playwright handles end-to-end tests. The Vitest
configuration excludes the Playwright `e2e` directory.

## Troubleshooting

### API connection failures

- Confirm the backend is running on port 8080.
- Verify `NEXT_PUBLIC_API_BASE_URL` points to `/api/v1`.
- Check CORS settings on the backend.

### Authentication problems

- Clear cookies and local storage.
- Confirm the refresh token cookie is present.
- Verify the backend clock and token expiry.

### Build problems

```bash
rm -rf .next node_modules
npm install
npm run build
```

## License

MIT. See the repository root `LICENSE`.
