# ApplyTrail

A job and internship application tracker built with MongoDB, Express, React and Node.

**Live demo:** https://applytrail-fkyf.onrender.com (register a free account; the first visit can take about a minute while the server wakes up)

![Dashboard with totals, response rate, weekly activity and follow-ups](assets/screenshots/dashboard.png)

## The problem

Job and internship applications end up scattered across spreadsheets, mail threads and memory. It is easy to miss a follow-up, forget an interview or lose track of which companies replied. ApplyTrail keeps every application in one place, shows what needs attention, and only allows status changes that make sense.

## Features

- **Accounts:** register, sign in, silent session renewal, sign out, change name and password, delete account.
- **Applications:** add, edit, delete, archive and restore; search by company or role; filter, sort and paginate; export to CSV.
- **Board view:** drag a card to a new column; moves that are not allowed are refused.
- **Status rules:** every change is checked and recorded in a timeline.
- **Interviews:** adding one to an applied or screening application moves it to interviewing.
- **Dashboard:** totals by status, response rate, offer rate, applications per week, upcoming interviews and due follow-ups.
- **Interface:** light and dark themes, works on mobile, form errors shown next to each field.

## How it works

### Architecture

```mermaid
flowchart LR
    U["User"] --> C["React client<br/>Vite, React Router, TanStack Query"]
    C -->|"JSON over HTTP, cookies"| A["Express API<br/>/api/v1"]
    A -->|"Mongoose"| D[("MongoDB<br/>users, applications")]
```

### What happens to an API request

```mermaid
flowchart TD
    R["Request"] --> S["Security headers, CORS, CSRF header check"]
    S --> L["Rate limit"]
    L --> AU{"Signed in?"}
    AU -->|"No"| E["Error handler: one consistent error format"]
    AU -->|"Yes"| V{"Input valid? (Zod)"}
    V -->|"No"| E
    V -->|"Yes"| CT["Controller"]
    CT --> SV["Service: business rules"]
    SV --> M["Mongoose model"]
    M --> DB[("MongoDB")]
    SV -->|"Rule broken"| E
    CT --> OK["JSON response"]
```

Sign-up and sign-in routes skip the "signed in" check.

### Application status flow

```mermaid
flowchart LR
    W["Wishlist"] --> AP["Applied"]
    AP --> SC["Screening"]
    AP --> IN["Interviewing"]
    AP --> OF["Offer"]
    SC --> IN
    SC --> OF
    IN --> OF
    OF --> AC["Accepted"]
    AP --> RJ["Rejected"]
    SC --> RJ
    IN --> RJ
    OF --> RJ
    W --> WD["Withdrawn"]
    AP --> WD
    SC --> WD
    IN --> WD
    OF --> WD
    RJ -->|"reopen"| AP
    WD -->|"reopen"| AP
```

Accepted is final. Any move not drawn here is refused with `409 INVALID_TRANSITION`.

### Sign-in and session renewal

```mermaid
sequenceDiagram
    participant B as Browser
    participant A as API
    B->>A: Sign in with email and password
    A-->>B: Access and refresh tokens in HTTP-only cookies
    B->>A: Request after the access token expired
    A-->>B: 401
    B->>A: Refresh (once, shared by all waiting requests)
    A-->>B: New pair of tokens, old refresh token stops working
    B->>A: Repeat the original request
    A-->>B: Data
```

## Technologies

| Layer               | Used                                                                                              |
| ------------------- | ------------------------------------------------------------------------------------------------- |
| Frontend            | React 19, Vite, React Router, TanStack Query, React Hook Form, Zod, Tailwind CSS, Radix UI, Axios |
| Backend             | Node.js, Express 5, Mongoose, Zod, JSON Web Tokens, bcrypt, Helmet, express-rate-limit            |
| Database            | MongoDB                                                                                           |
| Testing and tooling | Vitest, Supertest, mongodb-memory-server, Testing Library, ESLint, Prettier, GitHub Actions       |

## Project structure

```text
client/src/   pages, features, components, hooks, lib, schemas, tests
server/src/   routes, controllers, services, models, schemas, middlewares, utils
server/tests/ API and model tests
```

Design decisions:

- **Tokens in HTTP-only cookies,** so page scripts cannot read them.
- **Business rules in services,** so controllers stay small.
- **No duplicate active applications:** a unique index covers user, company and role, only while the application is active. You can apply again after it closes.
- **Dates without times** (applied date, follow-up) are stored as UTC midnight, so they do not shift between time zones.

## Setup

You need Node.js 20.19 or newer and MongoDB (local, or a MongoDB Atlas connection string).

```bash
git clone https://github.com/Cancy-988/Applytrail-Frigga-.git applytrail
cd applytrail
npm run install:all
cp server/.env.example server/.env
```

In `server/.env`, set `MONGODB_URI` and replace both JWT secrets with two different random values. Run this twice to make them:

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

The client needs no `.env` file for local use.

## Run

```bash
npm run seed   # optional: demo data
npm run dev    # API on port 8000, client on port 5174
```

Open http://localhost:5174. After seeding you can sign in as `demo@applytrail.dev` with password `demo-pass-1`. This account is for local demos only.

## Deployment

`render.yaml` describes one Render web service: Express serves both the API and the built React app, so sign-in cookies stay on one address.

1. Create a free MongoDB Atlas cluster and a database user. Under Network Access, allow `0.0.0.0/0`, because the free Render service has no fixed address.
2. In Render, choose **New, then Blueprint**, and connect this repository.
3. Paste the Atlas connection string as `MONGODB_URI`. Render generates the two secrets.

## API

All paths start with `/api/v1`. Example requests are in [server/requests.http](server/requests.http).

| Method and path                                                         | Purpose            |
| ----------------------------------------------------------------------- | ------------------ |
| `POST /auth/register`, `/auth/login`, `/auth/refresh`, `/auth/logout`   | Session            |
| `GET`, `PATCH`, `DELETE /auth/me`; `PATCH /auth/password`               | Account            |
| `GET`, `POST /applications`                                             | List and create    |
| `GET`, `PATCH`, `DELETE /applications/:id`                              | Read, edit, delete |
| `POST /applications/:id/status`, `/archive`, `/restore`                 | Change state       |
| `POST /applications/:id/interviews`; `PATCH`, `DELETE .../:interviewId` | Interviews         |
| `GET /stats/overview`                                                   | Dashboard numbers  |
| `GET /health`                                                           | Health check       |

## Testing

```bash
npm test       # server and client tests
npm run lint
npm run build
```

The last full run had 267 server tests and 23 client tests passing. Server tests cover sign-in, validation, every pair of statuses, list filters, interviews and the dashboard numbers. They use an in-memory MongoDB, so your data is not touched.

### Bugs found and fixed

| Symptom                                                                | Cause                                                                  | Fix                                        |
| ---------------------------------------------------------------------- | ---------------------------------------------------------------------- | ------------------------------------------ |
| An invalid date erased the saved follow-up date                        | The date setter returned `undefined`, which Mongoose treats as "clear" | Bad input is now rejected                  |
| A wishlist item with an old follow-up date could not be marked applied | The new applied date made the old follow-up invalid                    | The outdated follow-up is cleared          |
| The status endpoint accepted a future applied date                     | It checked only the date format                                        | It now reuses the check used when creating |

## Screenshots

| List                                                          | Board                                                           |
| ------------------------------------------------------------- | --------------------------------------------------------------- |
| ![Application list with filters](assets/screenshots/list.png) | ![Board view with status columns](assets/screenshots/board.png) |

| Detail and timeline                                  | Form validation                                                  |
| ---------------------------------------------------- | ---------------------------------------------------------------- |
| ![Application detail](assets/screenshots/detail.png) | ![Form showing field errors](assets/screenshots/form-errors.png) |

| Dark theme                                                        | Mobile                                          |
| ----------------------------------------------------------------- | ----------------------------------------------- |
| ![Dashboard in dark theme](assets/screenshots/dashboard-dark.png) | ![Mobile layout](assets/screenshots/mobile.png) |

## Known limitations

- Search matches part of a company or role name. It does not rank results.
- One session at a time: signing in on a second device ends the first one when its access token expires.
- An access token stays valid until it expires (15 minutes by default), even after sign-out.
- Unsaved form input is lost if the page is reloaded.
- No email reminders and no import. English only.
- The client is built as one bundle of about 630 kB, with no code splitting.
- The live demo runs on a free plan, so it sleeps when unused.
- The server tests have twice failed on a first run and passed on reruns. The cause is not known yet.

## AI development experience

I used two AI tools. **Code0** was used for the four tasks below. **Claude Code** was also used: it wrote the dashboard statistics, the React screens, the board view and CSV export, fixed the date bug in the first task, reviewed Code0's output and helped write this README.

| #   | Task with Code0                          | What it produced                                                              | What was checked                                                                                                                          | Outcome                                           |
| --- | ---------------------------------------- | ----------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------- |
| 1   | Data model and indexes for applications  | Model, date helpers and 18 tests; it also fixed its own Mongoose 9 hook error | I ran the model tests (25 passed). A review found that an invalid date erased a saved follow-up                                           | Shipped, with the date fix written by Claude Code |
| 2   | Status rules, archive and restore        | Transition table, service methods, routes and table-driven tests              | I ran the transition tests (73 passed). A review found two missed cases                                                                   | Shipped; the two cases became task 3              |
| 3   | Debugging those two bugs                 | A test and a fix for each, reusing the existing date check                    | I ran the transition tests, which include both regression tests                                                                           | Both bugs fixed                                   |
| 4   | Understanding and testing the statistics | An explanation, a six-application data set and a test                         | A review found the data did not cover a withdrawn application that had already had a response. It was changed and all server tests passed | One more test for the dashboard numbers           |

**What I learned:** Code0 was quick at the data model, the status rules and their tests. It was also wrong in places: an invalid date erased data, two status cases were missed, and its first statistics data set did not test what it claimed. I now check that tests and test data really cover the rule they claim to.

## Licence

MIT. See [LICENSE](LICENSE).
