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

| Variable                    | Purpose                                              |
| --------------------------- | ---------------------------------------------------- |
| `NEXT_PUBLIC_API_BASE_URL`  | API base used by the Axios client                    |
| `NEXT_PUBLIC_API_URL`       | API origin used by rewrites and socket configuration |
| `NEXT_PUBLIC_USE_API_PROXY` | Enables server-side rewrites in production           |
| `ALLOWED_DEV_ORIGINS`       | Comma-separated development origins                  |

## Project Structure

The layout follows the
[bulletproof-react project structure](https://github.com/alan2207/bulletproof-react/blob/master/docs/project-structure.md).
All application code lives under `src/`, including the Next.js App Router
(`src/app`) and the request proxy (`src/proxy.ts`).

```text
frontend/
├── src/
│   ├── app/                    Next.js App Router (routes only)
│   │   ├── admin/              Administrator console
│   │   ├── student/            Student portal
│   │   ├── login/              Authentication page
│   │   └── layout.tsx          Root layout
│   ├── components/             Shared components
│   │   ├── common/             App-wide components
│   │   ├── icons/              Icon components
│   │   ├── layout/             Shared layout shells
│   │   └── ui/                 Reusable UI primitives
│   ├── config/                 App configuration and constants
│   ├── features/               Feature modules
│   │   ├── admin/              Admin components
│   │   ├── landing/            Marketing/landing components
│   │   ├── profile/            Profile components
│   │   └── student/            Student components
│   ├── hooks/                  Shared hooks
│   ├── lib/                    API client, socket, and libraries
│   ├── providers/              Global React context providers
│   ├── testing/                Test setup and shared test utilities
│   ├── types/                  Shared TypeScript types
│   ├── utils/                  Shared utility functions
│   ├── workers/                Browser workers
│   └── proxy.ts                Next.js request proxy
├── e2e/                        Playwright end-to-end tests
└── package.json
```

### Conventions

- **File and folder names are kebab-case.** `check-file` enforces this for all
  `.ts`/`.tsx` files and every folder under `src/`. Next.js route files
  (`page.tsx`, `layout.tsx`, `error.tsx`) and dynamic segments (`[examId]`) keep
  their framework-defined names.
- **Absolute imports only.** Use `@/…`, which maps to `src/…`. Relative imports
  are not used across modules.
- **Unidirectional architecture.** Shared code (`components`, `hooks`, `lib`,
  `types`, `utils`, `config`, `providers`) must not import from `features` or
  `app`. Features must not import from `app`, and features must not import from
  one another. `import-x/no-restricted-paths` enforces these rules.
- **Feature code stays with its feature.** Put components used by a single
  domain in `src/features/<feature>/components`; promote only genuinely reusable
  pieces to `src/components`.
- **Formatting.** Prettier owns formatting; ESLint owns correctness and
  architecture. Do not fight the formatter in code review.

### Commands

```bash
npm run dev          # start the dev server
npm run lint         # ESLint (naming, imports, architecture)
npm run lint:fix     # autofix what ESLint can
npm run typecheck    # tsc --noEmit
npm run format       # Prettier write
npm run format:check # Prettier check
npm run test         # Vitest
npm run build        # production build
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
