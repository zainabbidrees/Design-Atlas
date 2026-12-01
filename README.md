# Atlas Design

This repository contains all the code related to the finalised design and its changes.

## About ATLAS

ATLAS is the tool that onboards a new country into Fintua's Comply VAT platform. AI research agents read a jurisdiction's tax-authority sources and propose the filing rules. A human tax expert confirms or corrects each finding, and a reviewer signs it off. The output is generated SQL and settings that Comply uses to file VAT returns.

This repository is a design prototype. All data is fixtures, and only Belgium is complete. See [`docs/product-and-market.md`](docs/product-and-market.md) for the full background.

## Tech stack

- [Next.js](https://nextjs.org) 16 (App Router) with React 19 and TypeScript
- Tailwind CSS 4
- UI components built on shadcn, Radix UI and Base UI, with Lucide icons
- Recharts for charts, Shiki for code highlighting, Sonner for toasts

## Getting started

Clone the repository:

```bash
git clone git@ssh.bitbucket.org:taxback-international/atlas-design.git
```

Install dependencies and start the development server:

```bash
npm install
npm run dev
```

Then open [http://localhost:3000](http://localhost:3000). The root route redirects to the sign-in screen.

### Scripts

| Command         | Description                     |
| --------------- | ------------------------------- |
| `npm run dev`   | Start the development server    |
| `npm run build` | Create a production build       |
| `npm start`     | Run the production build        |
| `npm run lint`  | Lint the code with ESLint       |

## Routes

| Route                              | Screen                                    |
| ---------------------------------- | ----------------------------------------- |
| `/login`                           | Sign in                                   |
| `/countries`                       | Countries dashboard                       |
| `/countries/new`                   | Start onboarding a new country            |
| `/countries/[code]/returns`        | Return types                              |
| `/countries/[code]/forms`          | Tax form retrieval                        |
| `/countries/[code]/rules`          | Form annotations and box mapping          |
| `/countries/[code]/build`          | Tax rules generation                      |
| `/countries/[code]/approval`       | Approval and publish                      |
| `/countries/[code]/progress`       | Approval progress                         |
| `/approvals`                       | Approvals                                 |
| `/settings/system-activity`        | System activity                           |
| `/states`                          | States catalog                            |
| `/styleguide`                      | Component style guide                     |

`[code]` is a lowercase ISO 3166 alpha-2 country code, for example `be`.

## Project structure

```
src/
  app/          Routes (Next.js App Router) and their view components
  components/   Shared components (sidebar, steppers, brand) and ui/ primitives
  hooks/        Shared React hooks
  lib/          Fixture data and helpers (countries, return types, approvals)
  fonts/        Local fonts
docs/           Product background, UX standards and audit reports
public/         Static assets
```

## Documentation

- [`docs/product-and-market.md`](docs/product-and-market.md): product, market and what makes ATLAS different
- [`docs/ux-standards-base.md`](docs/ux-standards-base.md): the UX standards (Nielsen's 10 heuristics and WCAG 2.2 AA) every screen is judged against
- [`docs/audit.md`](docs/audit.md): UX and UI audit of the onboarding flow
- [`docs/audit-step3.md`](docs/audit-step3.md): focused audit of the tax form retrieval screen
- [`docs/audit-plain-walkthrough.md`](docs/audit-plain-walkthrough.md): the audit in plain language
- [`docs/screens-study-steps-1-3.md`](docs/screens-study-steps-1-3.md): control-by-control study of steps 1 to 3
