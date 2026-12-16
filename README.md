# JobTrack UK

A secure, responsive, full-stack AI-powered job application tracking
platform designed to help students, graduates and
professionals manage their job search in the United Kingdom.

![Next.js](https://img.shields.io/badge/Next.js-16-black)
![React](https://img.shields.io/badge/React-19-61DAFB)
![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4-06B6D4)
![Supabase](https://img.shields.io/badge/Supabase-Database-3ECF8E)
![Tests](https://img.shields.io/badge/Tests-1883_passed-brightgreen)

## Overview

Managing multiple job applications across different recruitment
platforms can become difficult. JobTrack UK provides a
centralised workspace for tracking applications, monitoring
progress, identifying follow-up opportunities and analysing
job search performance.

The application combines a modern responsive interface with
server-side authentication, PostgreSQL Row Level Security,
validated data operations and comprehensive automated testing.

## Live Demo

Deployment link will be added after the initial release.

## Key Features

### Authentication and Account Management

- Email and password registration and login
- Supabase authentication and session management
- Protected application routes
- Profile management
- Password updates with current password verification
- Secure logout and session termination

### Job Application Management

- Create, view, update and delete applications
- Track company, job title, location and employment type
- Store application dates, salary, job links and notes
- Search applications by company name or job title
- Filter by status and employment type
- Sort and paginate application records
- Validate required fields and job posting URLs

### Application Statuses

- Applied
- Under Review
- Interview
- Offer
- Rejected
- Withdrawn

### Dashboard

- Total applications
- Interview count
- Applications awaiting a response
- Estimated response rate
- Application status overview
- Recent application activity

### Analytics

- Application activity over time
- Application status distribution
- Employment type breakdown
- Interview and offer rates
- Top companies by application count
- Seven-day, thirty-day, ninety-day and all-time filters

### Smart Notifications

- Follow-up reminders for eligible applications
- Interview notifications
- Offer notifications
- Priority-based notification ordering
- Individual and bulk mark-as-read functionality
- Browser-local notification read persistence

### User Experience

- Responsive desktop, tablet and mobile layouts
- Light, dark and system appearance modes
- Global application search
- Accessible keyboard navigation
- Loading states and empty states
- Custom error recovery and not-found pages

## AI Career Platform

| Feature | Description |
| --- | --- |
| Career Assistant | Streaming guidance and saved conversations |
| Job Description Analyser | Skills and requirements analysis |
| CV Analyser | CV analysis, PDF extraction and job matching |
| Interview Coach | Practice questions and answer evaluation |
| Writing Assistant | Editable professional career documents |
| Learning Roadmap | Personalised 4, 8 or 12-week learning plans |
| Career Insights | Application-based career recommendations |

AI generation requires explicit consent and is controlled
by server-side availability checks and daily usage limits.

## Technology Stack

| Layer | Technology |
| --- | --- |
| Frontend | React 19, Next.js 16 |
| Language | TypeScript |
| Styling | Tailwind CSS 4 |
| Icons | Lucide React |
| Theme Management | next-themes |
| Backend | Next.js Server Actions and Server Components |
| Database | PostgreSQL via Supabase |
| Authentication | Supabase Auth and Supabase SSR |
| Validation | Zod |
| Unit Testing | Vitest |
| End-to-End Testing | Playwright |
| Code Quality | ESLint and TypeScript |
| AI Provider | Google Gemini |
| AI Integration | Vercel AI SDK |
| PDF Processing | PDF.js |
| Markdown | React Markdown |
| Deployment | Vercel (planned) |

## Application Architecture

```mermaid
flowchart TD
    A[Browser and React UI] --> B[Next.js App Router]
    B --> C[Authentication Proxy]
    B --> D[Server Components]
    B --> E[Server Actions]
    C --> F[Supabase Auth]
    D --> G[Authenticated Queries]
    E --> H[Zod Validation]
    H --> G
    G --> I[Supabase PostgreSQL]
    I --> J[Row Level Security]
```

The application uses Next.js Server Components for
authenticated data retrieval and Server Actions for
validated database mutations.

Supabase provides authentication and PostgreSQL storage.
Row Level Security restricts database operations to records
owned by the authenticated user.

Next.js Cache Components and Partial Prefetching are enabled,
with request-time boundaries for authentication-dependent
operations.

## Project Structure

```text
JobTrack-UK/
├── public/
├── src/
│   ├── app/
│   │   ├── ai/
│   │   ├── api/ai/
│   │   ├── analytics/
│   │   ├── applications/
│   │   ├── auth/
│   │   ├── login/
│   │   ├── register/
│   │   └── settings/
│   ├── components/
│   │   ├── ai/
│   │   ├── analytics/
│   │   ├── applications/
│   │   ├── dashboard/
│   │   ├── layout/
│   │   ├── notifications/
│   │   ├── providers/
│   │   └── settings/
│   ├── lib/
│   │   ├── ai/
│   │   ├── analytics/
│   │   ├── applications/
│   │   ├── dashboard/
│   │   ├── notifications/
│   │   ├── profile/
│   │   ├── supabase/
│   │   ├── types/
│   │   └── validations/
│   └── proxy.ts
├── supabase/
│   ├── schema.sql
│   └── migrations/
├── tests/
│   ├── unit/
│   └── e2e/
├── .env.example
├── next.config.ts
├── playwright.config.ts
├── vitest.config.mts
└── README.md
```

## Getting Started

### Prerequisites

- Node.js 24 recommended
- npm
- Git
- A Supabase account and project

### 1. Install Dependencies

Clone this repository using its GitHub clone URL,
open the project directory and run:

```bash
npm ci
```

### 2. Configure Environment Variables

Create a local environment configuration:

```bash
cp .env.example .env.local
```

Update `.env.local` with your Supabase project credentials:

```env
NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=your-publishable-key
```

Use the Supabase publishable key, not a service-role or
secret key.

Never commit real environment files or test credentials.

### 3. Configure Supabase

1. Create a new Supabase project.
2. Open the Supabase SQL Editor.
3. Run the contents of `supabase/schema.sql` once.
4. Enable email and password authentication.
5. Set the development Site URL to
   `http://localhost:3000`.
6. Add `http://localhost:3000/auth/confirm` to the
   allowed redirect URLs.

For public deployments, configure email verification,
appropriate password requirements and exact HTTPS
redirect URLs.

The schema script is intended for a new database,
not an existing installation.

### 4. Start the Development Server

```bash
npm run dev
```

Open http://localhost:3000 in your browser.

### 5. Run the Production Build

```bash
AI_ENABLED=false npm run build
AI_ENABLED=false npm run start
```

## Database Design

The main database table is `public.applications`.

| Column | Type | Purpose |
| --- | --- | --- |
| id | UUID | Application identifier |
| user_id | UUID | Record owner |
| company_name | TEXT | Company name |
| job_title | TEXT | Job title |
| location | TEXT | Job location |
| employment_type | TEXT | Employment category |
| application_date | DATE | Date applied |
| status | TEXT | Application status |
| salary | TEXT | Optional salary information |
| job_url | TEXT | Optional job posting URL |
| notes | TEXT | Optional application notes |
| created_at | TIMESTAMPTZ | Creation timestamp |
| updated_at | TIMESTAMPTZ | Last application update |

The database includes foreign key constraints, status
and employment type validation, text length restrictions,
URL restrictions, indexes and ownership-based RLS policies.

Application updates maintain the `updated_at` timestamp
through the application mutation layer.

## Security

Security measures implemented include:

- Server-side authentication checks
- Request-time authentication boundaries
- Supabase session cookie management
- Ownership-based PostgreSQL Row Level Security
- Explicit user ownership checks in database queries
- Least-privilege database permissions
- Anonymous database access restrictions
- Database-level input constraints
- Zod server-side input validation
- HTTP and HTTPS job URL restrictions
- Private authenticated response cache policies
- Session refresh cache-header forwarding
- Security-related HTTP response headers
- Generic user-facing error messages
- Environment variable and credential protection

Cross-account data isolation was tested through browser
navigation, direct database operations, concurrent requests
and repeated authenticated requests.

## Testing

JobTrack UK has been validated through unit tests,
browser-based end-to-end tests and standalone database
security checks.

### Verified Test Results

| Category | Passed |
| --- | ---: |
| Unit tests | 1600/1600 |
| Core browser tests | 244/244 |
| AI browser tests | 39/39 |
| Total automated tests | 1883/1883 |

Latest regression: 16 December 2026.

Results combine the passing unit suite, core browser
suite and corrected AI browser regression.

An additional 43 standalone database checks passed
during earlier development.

Production build: 29/29 page generation.
npm audit: zero reported vulnerabilities.

### Historical Version 1 Unit Test Coverage

| Metric | Coverage |
| --- | ---: |
| Statements | 100% |
| Branches | 97.33% |
| Functions | 100% |
| Lines | 100% |

Coverage applies to the configured validation,
statistics and notification storage modules rather than
the entire application codebase.

### Run Unit Tests

```bash
npm test
npm run test:coverage
```

### Run End-to-End Tests

Install the Chromium browser:

```bash
npx playwright install chromium
```

Create a private `.env.e2e.local` file:

```env
E2E_USER_EMAIL=first-test-account@example.com
E2E_USER_PASSWORD=your-test-password
E2E_SECOND_USER_EMAIL=second-test-account@example.com
E2E_SECOND_USER_PASSWORD=your-second-test-password
```

Use two dedicated test accounts in a non-production
Supabase project.

The tests create, update and delete temporary application
records and exercise account profile updates.

For the complete E2E suite, start the production server
in one terminal:

```bash
AI_ENABLED=false npm run build
AI_ENABLED=false npm run start
```

In another terminal, with CI mode unset:

```bash
npm run test:e2e
```

The production server is required for the strict
production cache-header assertions.

View the test report:

```bash
npm run test:e2e:report
```

The standalone API checks were executed separately during
development and are not included in the standard test scripts.

### Code Quality and Dependency Checks

```bash
npx tsc --noEmit
npm run lint
npm audit
npm audit --omit=dev
```

The final local regression reported no TypeScript errors,
ESLint errors or known npm dependency vulnerabilities.

## Known Limitations

- Notifications are generated within the application.
  Background push notifications and email reminders
  are not currently implemented.
- Notification read state is stored locally in the browser
  and is not synchronised across devices.
- Analytics are calculated from current application records
  rather than a historical status-event log.
- Actual expired-token refresh has not been independently
  exercised by the final automated test suite.
- Deployed HTTPS cookie attributes and CDN cache behaviour
  require verification after deployment.
- The local demonstration configuration uses relaxed email
  verification and minimum password settings.
- The database setup script has been reconstructed from
  the implemented schema and requires fresh-project
  installation verification.

## Future Improvements

- Email and scheduled follow-up reminders
- Cross-device notification synchronisation
- Application status history
- CSV import and export
- Interview scheduling
- Password recovery workflow

## AI Configuration

Additional environment variables:

| Variable | Purpose |
| --- | --- |
| AI_ENABLED | AI generation availability |
| GOOGLE_GENERATIVE_AI_API_KEY | Server-only Gemini credential |
| AI_MODEL | Configured Gemini model |
| SUPABASE_SECRET_KEY | Server-only privileged database credential |

Keep AI_ENABLED=false for the initial public deployment.

Never expose server credentials through NEXT_PUBLIC variables.

### Database Migrations

Apply these files in numerical order after the base schema:

1. supabase/migrations/001_ai_infrastructure.sql
2. supabase/migrations/002_ai_conversation_security.sql
3. supabase/migrations/003_ai_conversation_storage.sql

Do not reapply previously installed migrations blindly.

### AI Security and Privacy

- Explicit processing consent
- Authenticated API routes
- Server-only provider credentials
- Structured output validation
- Ownership-based conversation access
- Atomic usage reservation
- 20 daily requests per user
- 50 daily requests globally
- UTC midnight quota reset
- Browser-side PDF text extraction
- Optional conversation persistence

Submitted content may be processed by Google Gemini.
Avoid submitting confidential or unnecessary personal data.

Cancelled or failed requests may consume reserved quota.
Request limits do not guarantee a monetary spending limit.

### AI Limitations

- AI outputs require independent verification.
- Scanned PDF documents are not supported through OCR.
- Real PDF extraction and live AI accuracy retesting remain pending.
- Live cancellation behaviour requires further verification.
- Learning progress and most generated reports are temporary.
- Public AI generation remains disabled initially.
- Provider billing and applicable usage requirements require review.

## Author

**Yuvanth Veluru**

MSc Artificial Intelligence with Industrial Practice
at the University of Surrey, United Kingdom.

Developed as a full-stack software engineering portfolio
project demonstrating modern web development, secure
database design, authentication, responsive interfaces
and automated software testing.

---

JobTrack UK — Organise your applications. Track your
progress. Manage your next career opportunity.
